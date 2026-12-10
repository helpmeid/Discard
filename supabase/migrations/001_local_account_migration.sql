create table if not exists public.discard_account_migrations (
  user_id uuid primary key references auth.users (id) on delete cascade,
  legacy_id text not null unique check (legacy_id ~ '^dsc-[a-z0-9]{6,16}$'),
  username text not null check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 32),
  backup_path text not null,
  backup_version integer not null check (backup_version = 1),
  migrated_at timestamptz not null default now()
);

create unique index if not exists discard_account_migrations_username_lower
  on public.discard_account_migrations (lower(username));

alter table public.discard_account_migrations enable row level security;

drop policy if exists "Users can read their own Discard migration" on public.discard_account_migrations;
create policy "Users can read their own Discard migration"
  on public.discard_account_migrations for select
  to authenticated
  using (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('discard-account-migrations', 'discard-account-migrations', false, 52428800, array['application/json'])
on conflict (id) do update
set public = false,
    file_size_limit = 52428800,
    allowed_mime_types = array['application/json'];

drop policy if exists "Users can read their own Discard migration backup" on storage.objects;
create policy "Users can read their own Discard migration backup"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'discard-account-migrations'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ ('^' || (select auth.uid())::text || '/dsc-[a-z0-9]{6,16}/account-v1[.]json$')
  );

drop policy if exists "Users can upload their own Discard migration backup" on storage.objects;
create policy "Users can upload their own Discard migration backup"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'discard-account-migrations'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ ('^' || (select auth.uid())::text || '/dsc-[a-z0-9]{6,16}/account-v1[.]json$')
  );

drop policy if exists "Users can replace their own Discard migration backup" on storage.objects;
create policy "Users can replace their own Discard migration backup"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'discard-account-migrations'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ ('^' || (select auth.uid())::text || '/dsc-[a-z0-9]{6,16}/account-v1[.]json$')
  )
  with check (
    bucket_id = 'discard-account-migrations'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ ('^' || (select auth.uid())::text || '/dsc-[a-z0-9]{6,16}/account-v1[.]json$')
  );

create or replace function public.register_discard_account_migration(
  p_legacy_id text,
  p_username text,
  p_display_name text,
  p_backup_path text,
  p_version integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Sign in is required.';
  end if;
  if p_legacy_id is null
    or p_username is null
    or p_display_name is null
    or p_backup_path is null
    or p_version is null
    or p_legacy_id !~ '^dsc-[a-z0-9]{6,16}$'
    or p_username !~ '^[A-Za-z0-9_]{3,24}$'
    or char_length(p_display_name) not between 1 and 32
    or p_backup_path <> (current_user_id::text || '/' || p_legacy_id || '/account-v1.json')
    or p_version <> 1 then
    raise exception 'Invalid Discard migration details.';
  end if;
  if not exists (
    select 1
    from storage.objects
    where bucket_id = 'discard-account-migrations'
      and name = p_backup_path
      and owner_id = current_user_id::text
  ) then
    raise exception 'Upload the private account backup before registering this migration.';
  end if;

  insert into public.discard_account_migrations (user_id, legacy_id, username, display_name, backup_path, backup_version)
  values (current_user_id, p_legacy_id, p_username, p_display_name, p_backup_path, p_version)
  on conflict (user_id) do update
    set username = excluded.username,
        display_name = excluded.display_name,
    backup_path = excluded.backup_path,
        backup_version = excluded.backup_version,
        migrated_at = now()
    where public.discard_account_migrations.legacy_id = excluded.legacy_id;

  if not found then
    raise exception 'This server login is already linked to a different local Discard account.';
  end if;
end;
$$;

revoke all on function public.register_discard_account_migration(text, text, text, text, integer) from public;
grant execute on function public.register_discard_account_migration(text, text, text, text, integer) to authenticated;
