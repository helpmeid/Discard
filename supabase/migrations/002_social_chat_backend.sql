create table if not exists public.discard_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  legacy_id text not null unique check (legacy_id ~ '^dsc-[a-z0-9]{6,16}$'),
  username text not null check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 32),
  avatar text check (
    avatar is null or (
      char_length(avatar) <= 300000
      and avatar ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.discard_friend_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.discard_profiles (user_id) on delete cascade,
  recipient_id uuid not null references public.discard_profiles (user_id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> recipient_id)
);

create unique index if not exists discard_friend_requests_pending_pair
  on public.discard_friend_requests (requester_id, recipient_id)
  where status = 'pending';
create index if not exists discard_friend_requests_recipient
  on public.discard_friend_requests (recipient_id, created_at desc);

create table if not exists public.discard_friendships (
  user_low uuid not null references public.discard_profiles (user_id) on delete cascade,
  user_high uuid not null references public.discard_profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_low, user_high),
  check (user_low < user_high)
);

create table if not exists public.discard_conversations (
  id uuid primary key default gen_random_uuid(),
  conversation_type text not null check (conversation_type in ('direct', 'group')),
  title text not null default '' check (char_length(title) <= 40),
  created_by uuid not null references public.discard_profiles (user_id) on delete cascade,
  direct_user_low uuid references public.discard_profiles (user_id) on delete cascade,
  direct_user_high uuid references public.discard_profiles (user_id) on delete cascade,
  group_avatar text check (
    group_avatar is null or (
      char_length(group_avatar) <= 300000
      and group_avatar ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
    )
  ),
  source_imported_by uuid references public.discard_profiles (user_id) on delete cascade,
  source_legacy_id text,
  source_owner_id uuid references public.discard_profiles (user_id) on delete set null,
  source_owner_legacy_id text check (
    source_owner_legacy_id is null or source_owner_legacy_id ~ '^dsc-[a-z0-9]{6,16}$'
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((source_imported_by is null) = (source_legacy_id is null)),
  check (
    (conversation_type = 'direct' and direct_user_low is not null and direct_user_high is not null
      and direct_user_low < direct_user_high)
    or (conversation_type = 'group' and direct_user_low is null and direct_user_high is null)
    or (source_imported_by is not null and direct_user_low is null and direct_user_high is null)
  )
);
alter table public.discard_conversations
  add column if not exists source_owner_legacy_id text;
do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conname = 'discard_conversations_source_owner_legacy_id_check'
      and conrelid = 'public.discard_conversations'::regclass
  ) then
    alter table public.discard_conversations
      add constraint discard_conversations_source_owner_legacy_id_check
      check (source_owner_legacy_id is null or source_owner_legacy_id ~ '^dsc-[a-z0-9]{6,16}$');
  end if;
end;
$$;

create unique index if not exists discard_conversations_import_source
  on public.discard_conversations (source_imported_by, source_legacy_id)
  where source_legacy_id is not null;
create unique index if not exists discard_conversations_direct_pair
  on public.discard_conversations (direct_user_low, direct_user_high)
  where conversation_type = 'direct' and direct_user_low is not null;

create unique index if not exists discard_profiles_username_lower
  on public.discard_profiles (lower(username));

alter table public.discard_account_migrations
  add column if not exists avatar text check (
    avatar is null or (
      char_length(avatar) <= 300000
      and avatar ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
    )
  );

create or replace function public.is_discard_official_alias(p_value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select position('discardofficial' in regexp_replace(lower(coalesce(p_value, '')), '[^a-z0-9]', '', 'g')) > 0;
$$;

create or replace function public.reject_discard_official_alias()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_discard_official_alias(new.username)
    or public.is_discard_official_alias(new.display_name) then
    raise exception 'That name is reserved for Discard Official.';
  end if;
  return new;
end;
$$;

drop trigger if exists discard_profiles_reject_official_alias on public.discard_profiles;
create trigger discard_profiles_reject_official_alias
before insert or update of username, display_name on public.discard_profiles
for each row execute function public.reject_discard_official_alias();

drop trigger if exists discard_account_migrations_reject_official_alias on public.discard_account_migrations;
create trigger discard_account_migrations_reject_official_alias
before insert or update of username, display_name on public.discard_account_migrations
for each row execute function public.reject_discard_official_alias();

create table if not exists public.discard_conversation_members (
  conversation_id uuid not null references public.discard_conversations (id) on delete cascade,
  user_id uuid not null references public.discard_profiles (user_id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists discard_conversation_members_user
  on public.discard_conversation_members (user_id, conversation_id);

create table if not exists public.discard_conversation_history_members (
  conversation_id uuid not null references public.discard_conversations (id) on delete cascade,
  legacy_id text not null check (legacy_id ~ '^dsc-[a-z0-9]{6,16}$'),
  primary key (conversation_id, legacy_id)
);

create table if not exists public.discard_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.discard_conversations (id) on delete cascade,
  sender_id uuid not null references public.discard_profiles (user_id) on delete restrict,
  body text not null check (char_length(body) <= 4000),
  sent_at timestamptz not null default now(),
  imported_sender_legacy_id text,
  source_imported_by uuid references public.discard_profiles (user_id) on delete cascade,
  source_chat_legacy_id text,
  source_legacy_id text,
  image jsonb,
  file jsonb,
  reply_to_legacy_id text,
  imported_reactions jsonb not null default '{}'::jsonb,
  imported_read_by text[] not null default '{}',
  check ((source_imported_by is null and source_chat_legacy_id is null and source_legacy_id is null)
      or (source_imported_by is not null and source_chat_legacy_id is not null and source_legacy_id is not null))
);
alter table public.discard_messages drop constraint if exists discard_messages_image_check;
alter table public.discard_messages add constraint discard_messages_image_check check (
  image is null or (
    jsonb_typeof(image) = 'object'
    and coalesce(image->>'type', '') in ('image/png', 'image/jpeg', 'image/gif', 'image/webp')
    and char_length(coalesce(image->>'url', '')) <= 4718592
    and octet_length(image::text) <= 4720000
    and (
      coalesce(image->>'url', '') ~ '^data:image/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$'
      or coalesce(image->>'url', '') ~ '^https://media[0-9]*[.](tenor|giphy)[.]com/[A-Za-z0-9_.%~/+-]+$'
    )
  )
);
alter table public.discard_messages drop constraint if exists discard_messages_file_check;
alter table public.discard_messages add constraint discard_messages_file_check check (
  file is null or (
    jsonb_typeof(file) = 'object'
    and coalesce(file->>'type', '') ~ '^[A-Za-z0-9.+-]+/[A-Za-z0-9.+-]+$'
    and char_length(file->>'type') <= 100
    and char_length(coalesce(file->>'name', '')) <= 100
    and char_length(coalesce(file->>'data', '')) <= 41943104
    and octet_length(file::text) <= 41944064
    and coalesce(file->>'data', '') ~ '^data:application/octet-stream;base64,[A-Za-z0-9+/=]*$'
    and coalesce((file->>'size')::bigint, -1) between 0 and 31457280
  )
);
alter table public.discard_messages drop constraint if exists discard_messages_imported_reactions_check;
alter table public.discard_messages add constraint discard_messages_imported_reactions_check check (
  jsonb_typeof(imported_reactions) = 'object'
  and octet_length(imported_reactions::text) <= 262144
);
alter table public.discard_messages drop constraint if exists discard_messages_imported_read_by_check;
alter table public.discard_messages add constraint discard_messages_imported_read_by_check check (
  cardinality(imported_read_by) <= 200
);
create unique index if not exists discard_messages_import_source
  on public.discard_messages (source_imported_by, source_chat_legacy_id, source_legacy_id)
  where source_legacy_id is not null;
create index if not exists discard_messages_history
  on public.discard_messages (conversation_id, sent_at desc, id);
create unique index if not exists discard_messages_conversation_id
  on public.discard_messages (conversation_id, id);

create table if not exists public.discard_message_reactions (
  message_id uuid not null references public.discard_messages (id) on delete cascade,
  user_id uuid not null references public.discard_profiles (user_id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 64),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists public.discard_message_attachments (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  message_id uuid not null,
  uploaded_by uuid not null references public.discard_profiles (user_id) on delete cascade,
  object_path text not null unique,
  mime_type text not null check (mime_type in (
    'image/png', 'image/jpeg', 'image/webp', 'image/gif',
    'application/pdf', 'application/octet-stream'
  )),
  byte_size integer not null check (byte_size between 1 and 31457280),
  created_at timestamptz not null default now(),
  foreign key (conversation_id, message_id)
    references public.discard_messages (conversation_id, id) on delete cascade
);
alter table public.discard_message_attachments
  drop constraint if exists discard_message_attachments_mime_type_check;
alter table public.discard_message_attachments
  add constraint discard_message_attachments_mime_type_check check (mime_type in (
    'image/png', 'image/jpeg', 'image/webp', 'image/gif',
    'application/pdf', 'application/octet-stream'
  ));

create table if not exists public.discard_read_state (
  conversation_id uuid not null,
  user_id uuid not null,
  last_read_message_id uuid,
  read_at timestamptz not null default now(),
  primary key (conversation_id, user_id),
  foreign key (conversation_id, user_id)
    references public.discard_conversation_members (conversation_id, user_id) on delete cascade,
  foreign key (last_read_message_id)
    references public.discard_messages (id) on delete set null
);

create table if not exists public.discard_presence (
  user_id uuid primary key references public.discard_profiles (user_id) on delete cascade,
  presence text not null default 'online' check (presence in ('online', 'away', 'offline')),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 minutes')
);

create table if not exists public.discard_typing (
  conversation_id uuid not null,
  user_id uuid not null,
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 seconds'),
  primary key (conversation_id, user_id),
  foreign key (conversation_id, user_id)
    references public.discard_conversation_members (conversation_id, user_id) on delete cascade
);

create table if not exists public.discard_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.discard_profiles (user_id) on delete cascade,
  actor_id uuid references public.discard_profiles (user_id) on delete set null,
  notification_type text not null check (notification_type in ('friend_request', 'message', 'game_invite')),
  reference_id uuid not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, notification_type, reference_id)
);
create index if not exists discard_notifications_inbox
  on public.discard_notifications (user_id, created_at desc);

create table if not exists public.discard_game_invites (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.discard_profiles (user_id) on delete cascade,
  recipient_id uuid not null references public.discard_profiles (user_id) on delete cascade,
  game_key text not null check (game_key ~ '^[A-Za-z0-9][A-Za-z0-9 _-]{0,39}$'),
  metadata jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  responded_at timestamptz,
  check (sender_id <> recipient_id),
  check (expires_at > created_at)
);
alter table public.discard_game_invites add column if not exists metadata jsonb not null default '{}'::jsonb;
create or replace function public.is_discard_game_invite_metadata(p_metadata jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    jsonb_typeof(p_metadata) = 'object'
    and octet_length(p_metadata::text) <= 8192
    and p_metadata ? 't'
    and p_metadata - array['t', 'gameId', 'chatId', 'kind', 'code', 'id', 'version', 'v', 'z'] = '{}'::jsonb
    and jsonb_typeof(p_metadata->'t') = 'string'
    and char_length(p_metadata->>'t') between 1 and 120
    and not exists (
      select 1
      from jsonb_each(p_metadata) item
      where case
        when item.key = 't' then jsonb_typeof(item.value) <> 'string'
          or char_length(item.value #>> '{}') > 120
        when jsonb_typeof(item.value) = 'string' then char_length(item.value #>> '{}') > 120
        when jsonb_typeof(item.value) = 'number' then
          (item.value #>> '{}')::numeric <> trunc((item.value #>> '{}')::numeric)
          or abs((item.value #>> '{}')::numeric) > 9007199254740991
        else true
      end
    ), false
  );
$$;
alter table public.discard_game_invites drop constraint if exists discard_game_invites_game_key_check;
alter table public.discard_game_invites add constraint discard_game_invites_game_key_check
  check (game_key ~ '^[A-Za-z0-9][A-Za-z0-9 _-]{0,39}$');
alter table public.discard_game_invites drop constraint if exists discard_game_invites_metadata_check;
alter table public.discard_game_invites add constraint discard_game_invites_metadata_check
  check (public.is_discard_game_invite_metadata(metadata));
create index if not exists discard_game_invites_recipient
  on public.discard_game_invites (recipient_id, created_at desc);

create table if not exists public.discard_local_social_migrations (
  user_id uuid primary key references public.discard_profiles (user_id) on delete cascade,
  legacy_id text not null unique,
  imported_at timestamptz not null default now(),
  chat_count integer not null default 0,
  message_count integer not null default 0
);

create table if not exists public.discard_local_friend_identities (
  owner_id uuid not null references public.discard_profiles (user_id) on delete cascade,
  legacy_id text not null check (legacy_id ~ '^dsc-[a-z0-9]{6,16}$'),
  username text not null check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 32),
  avatar text check (
    avatar is null or (
      char_length(avatar) <= 300000
      and avatar ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
    )
  ),
  friend_candidate boolean not null default false,
  request_direction text check (request_direction in ('incoming', 'outgoing')),
  imported_at timestamptz not null default now(),
  primary key (owner_id, legacy_id)
);

alter table public.discard_profiles enable row level security;
alter table public.discard_friend_requests enable row level security;
alter table public.discard_friendships enable row level security;
alter table public.discard_conversations enable row level security;
alter table public.discard_conversation_members enable row level security;
alter table public.discard_conversation_history_members enable row level security;
alter table public.discard_messages enable row level security;
alter table public.discard_message_reactions enable row level security;
alter table public.discard_message_attachments enable row level security;
alter table public.discard_read_state enable row level security;
alter table public.discard_presence enable row level security;
alter table public.discard_typing enable row level security;
alter table public.discard_notifications enable row level security;
alter table public.discard_game_invites enable row level security;
alter table public.discard_local_social_migrations enable row level security;
alter table public.discard_local_friend_identities enable row level security;

create or replace function public.is_discard_conversation_member(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.discard_conversation_members m
    where m.conversation_id = p_conversation_id
      and m.user_id = (select auth.uid())
  );
$$;

alter table public.discard_notifications replica identity full;
alter table public.discard_presence replica identity full;
alter table public.discard_typing replica identity full;
do $$
declare
  v_table text;
begin
  if exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
    foreach v_table in array array[
      'discard_profiles', 'discard_friend_requests', 'discard_friendships',
      'discard_conversations', 'discard_conversation_members', 'discard_messages',
      'discard_message_reactions', 'discard_message_attachments', 'discard_read_state',
      'discard_notifications', 'discard_presence', 'discard_typing', 'discard_game_invites'
    ]
    loop
      if not exists (
        select 1 from pg_catalog.pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
      ) then
        execute format('alter publication supabase_realtime add table public.%I', v_table);
      end if;
    end loop;
  end if;
end;
$$;

create or replace function public.reconcile_discard_imported_social()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_link record;
  v_request_id uuid;
  v_conversation_id uuid;
begin
  insert into public.discard_friendships (user_low, user_high)
  select least(local_link.owner_id, peer.user_id), greatest(local_link.owner_id, peer.user_id)
  from public.discard_local_friend_identities local_link
  join public.discard_profiles peer on peer.legacy_id = local_link.legacy_id
  join public.discard_profiles owner_profile on owner_profile.user_id = local_link.owner_id
  where local_link.friend_candidate
    and local_link.owner_id <> peer.user_id
    and exists (
      select 1 from public.discard_local_friend_identities reciprocal
      where reciprocal.owner_id = peer.user_id
        and reciprocal.legacy_id = owner_profile.legacy_id
        and reciprocal.friend_candidate
    )
  on conflict do nothing;

  for v_link in
    select local_link.owner_id, local_link.legacy_id,
           owner_profile.legacy_id as owner_legacy_id, peer.user_id as peer_id
    from public.discard_local_friend_identities local_link
    join public.discard_profiles owner_profile on owner_profile.user_id = local_link.owner_id
    join public.discard_profiles peer on peer.legacy_id = local_link.legacy_id
    where local_link.request_direction = 'outgoing'
      and local_link.owner_id <> peer.user_id
  loop
    if exists (
      select 1 from public.discard_friendships f
      where f.user_low = least(v_link.owner_id, v_link.peer_id)
        and f.user_high = greatest(v_link.owner_id, v_link.peer_id)
    ) then
      update public.discard_local_friend_identities
      set request_direction = null
      where owner_id = v_link.owner_id and legacy_id = v_link.legacy_id;
      continue;
    end if;

    select id into v_request_id
    from public.discard_friend_requests
    where requester_id = v_link.peer_id
      and recipient_id = v_link.owner_id
      and status = 'pending'
    for update;
    if v_request_id is not null then
      update public.discard_friend_requests
      set status = 'accepted', responded_at = now()
      where id = v_request_id;
      insert into public.discard_friendships (user_low, user_high)
      values (least(v_link.owner_id, v_link.peer_id), greatest(v_link.owner_id, v_link.peer_id))
      on conflict do nothing;
    else
      insert into public.discard_friend_requests (requester_id, recipient_id)
      values (v_link.owner_id, v_link.peer_id)
      on conflict (requester_id, recipient_id) where status = 'pending'
      do nothing
      returning id into v_request_id;
      if v_request_id is null then
        select id into v_request_id from public.discard_friend_requests
        where requester_id = v_link.owner_id
          and recipient_id = v_link.peer_id and status = 'pending';
      end if;
      insert into public.discard_notifications (user_id, actor_id, notification_type, reference_id)
      values (v_link.peer_id, v_link.owner_id, 'friend_request', v_request_id)
      on conflict do nothing;
    end if;
    update public.discard_local_friend_identities
    set request_direction = null
    where owner_id = v_link.owner_id and legacy_id = v_link.legacy_id;
  end loop;

  for v_link in
    select f.user_low, f.user_high, low_profile.legacy_id as low_legacy_id,
           high_profile.legacy_id as high_legacy_id,
           low_chat.id as low_chat_id, high_chat.id as high_chat_id
    from public.discard_friendships f
    join public.discard_profiles low_profile on low_profile.user_id = f.user_low
    join public.discard_profiles high_profile on high_profile.user_id = f.user_high
    left join public.discard_conversations low_chat
      on low_chat.source_imported_by = f.user_low and low_chat.conversation_type = 'direct'
      and low_chat.source_legacy_id =
        'dm:' || least(low_profile.legacy_id, high_profile.legacy_id)
          || ':' || greatest(low_profile.legacy_id, high_profile.legacy_id)
    left join public.discard_conversations high_chat
      on high_chat.source_imported_by = f.user_high
      and high_chat.conversation_type = 'direct'
      and high_chat.source_legacy_id =
        'dm:' || least(low_profile.legacy_id, high_profile.legacy_id)
          || ':' || greatest(low_profile.legacy_id, high_profile.legacy_id)
    where (low_chat.id is not null or high_chat.id is not null)
      and (low_chat.id is null or exists (
        select 1 from public.discard_conversation_history_members lm
        where lm.conversation_id = low_chat.id and lm.legacy_id = high_profile.legacy_id
      ))
      and (high_chat.id is null or exists (
        select 1 from public.discard_conversation_history_members hm
        where hm.conversation_id = high_chat.id and hm.legacy_id = low_profile.legacy_id
      ))
  loop
    insert into public.discard_conversations (
      conversation_type, created_by, direct_user_low, direct_user_high
    ) values ('direct', v_link.user_low, v_link.user_low, v_link.user_high)
    on conflict (direct_user_low, direct_user_high)
      where conversation_type = 'direct' and direct_user_low is not null
    do nothing
    returning id into v_conversation_id;
    if v_conversation_id is null then
      select id into v_conversation_id from public.discard_conversations
      where conversation_type = 'direct'
        and direct_user_low = v_link.user_low and direct_user_high = v_link.user_high;
    end if;
    insert into public.discard_conversation_members (conversation_id, user_id, member_role)
    values
      (v_conversation_id, v_link.user_low, 'owner'),
      (v_conversation_id, v_link.user_high, 'member')
    on conflict (conversation_id, user_id) do nothing;
    with imported as (
      select old.*, 1 as source_priority
      from public.discard_messages old
      where old.conversation_id = v_link.low_chat_id
        and old.source_imported_by = v_link.user_low and old.source_legacy_id is not null
      union all
      select old.*, 2 as source_priority
      from public.discard_messages old
      join public.discard_conversations archive on archive.id = old.conversation_id
      where archive.source_imported_by = v_link.user_high
        and archive.id = v_link.high_chat_id
        and archive.source_legacy_id = 'dm:' || least(v_link.low_legacy_id, v_link.high_legacy_id)
          || ':' || greatest(v_link.low_legacy_id, v_link.high_legacy_id)
        and old.source_imported_by = v_link.user_high and old.source_legacy_id is not null
    ),
    chosen as (
      select distinct on (source_legacy_id) *
      from imported order by source_legacy_id, source_priority
    )
    insert into public.discard_messages (
      conversation_id, sender_id, body, sent_at, imported_sender_legacy_id,
      source_imported_by, source_chat_legacy_id, source_legacy_id,
      image, file, reply_to_legacy_id, imported_reactions, imported_read_by
    )
    select v_conversation_id, v_link.user_low, imported_message.body, imported_message.sent_at,
           imported_message.imported_sender_legacy_id, v_link.user_low,
           'merged:' || imported_message.source_chat_legacy_id, imported_message.source_legacy_id,
           imported_message.image, imported_message.file, imported_message.reply_to_legacy_id,
           imported_message.imported_reactions, imported_message.imported_read_by
    from chosen imported_message
    on conflict (source_imported_by, source_chat_legacy_id, source_legacy_id)
      where source_legacy_id is not null do nothing;
    delete from public.discard_conversation_members
    where conversation_id = v_link.low_chat_id and user_id = v_link.user_low;
    delete from public.discard_conversation_members
    where conversation_id = v_link.high_chat_id and user_id = v_link.user_high;
  end loop;

  for v_link in
    select owner_chat.id as owner_chat_id, owner_chat.source_legacy_id,
           owner_chat.source_imported_by as owner_id,
           candidate_chat.id as candidate_chat_id, candidate.user_id as candidate_id,
           candidate.legacy_id as candidate_legacy_id
    from public.discard_conversations owner_chat
    join public.discard_profiles candidate_owner
      on candidate_owner.user_id = owner_chat.source_imported_by
    join public.discard_friendships f
      on f.user_low = owner_chat.source_imported_by
      or f.user_high = owner_chat.source_imported_by
    join public.discard_profiles candidate
      on candidate.user_id = case when f.user_low = owner_chat.source_imported_by
        then f.user_high else f.user_low end
    join public.discard_conversations candidate_chat
      on candidate_chat.source_imported_by = candidate.user_id
      and candidate_chat.source_legacy_id = owner_chat.source_legacy_id
      and candidate_chat.conversation_type = 'group'
    where owner_chat.conversation_type = 'group'
      and owner_chat.source_owner_id = owner_chat.source_imported_by
      and owner_chat.source_owner_legacy_id = candidate_owner.legacy_id
      and candidate.user_id <> owner_chat.source_imported_by
      and exists (
        select 1 from public.discard_conversation_history_members owner_history
        where owner_history.conversation_id = owner_chat.id
          and owner_history.legacy_id = candidate.legacy_id
      )
      and exists (
        select 1 from public.discard_conversation_history_members candidate_history
        where candidate_history.conversation_id = candidate_chat.id
          and candidate_history.legacy_id = candidate_owner.legacy_id
      )
  loop
    insert into public.discard_conversation_members (conversation_id, user_id, member_role)
    values (
      v_link.owner_chat_id,
      v_link.candidate_id,
      case when v_link.candidate_legacy_id = (
        select source_owner_legacy_id from public.discard_conversations
        where id = v_link.owner_chat_id
      ) then 'owner' else 'member' end
    )
    on conflict (conversation_id, user_id) do nothing;
    with imported as (
      select old.*
      from public.discard_messages old
      where old.conversation_id = v_link.candidate_chat_id
        and old.source_imported_by = v_link.candidate_id
        and old.source_legacy_id is not null
    )
    insert into public.discard_messages (
      conversation_id, sender_id, body, sent_at, imported_sender_legacy_id,
      source_imported_by, source_chat_legacy_id, source_legacy_id,
      image, file, reply_to_legacy_id, imported_reactions, imported_read_by
    )
    select v_link.owner_chat_id, v_link.candidate_id, imported_message.body,
           imported_message.sent_at, imported_message.imported_sender_legacy_id,
           v_link.candidate_id, 'group-merged:' || v_link.source_legacy_id,
           imported_message.source_legacy_id, imported_message.image, imported_message.file,
           imported_message.reply_to_legacy_id, imported_message.imported_reactions,
           imported_message.imported_read_by
    from imported imported_message
    where not exists (
      select 1 from public.discard_messages existing
      where existing.conversation_id = v_link.owner_chat_id
        and existing.source_legacy_id = imported_message.source_legacy_id
    )
    on conflict (source_imported_by, source_chat_legacy_id, source_legacy_id)
      where source_legacy_id is not null do nothing;
    delete from public.discard_conversation_members
    where conversation_id = v_link.candidate_chat_id and user_id = v_link.candidate_id;
  end loop;
end;
$$;

create or replace function public.ensure_discard_profile()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_migration public.discard_account_migrations%rowtype;
begin
  if v_user_id is null then
    raise exception 'Sign in is required.';
  end if;

  select * into v_migration
  from public.discard_account_migrations
  where user_id = v_user_id;
  if not found then
    raise exception 'Register the existing local Discard account before using social features.';
  end if;

  insert into public.discard_profiles (user_id, legacy_id, username, display_name, avatar)
  values (v_user_id, v_migration.legacy_id, v_migration.username, v_migration.display_name, v_migration.avatar)
  on conflict (user_id) do update
    set username = excluded.username,
        display_name = excluded.display_name,
        updated_at = now()
    where public.discard_profiles.legacy_id = excluded.legacy_id;

  if not found then
    raise exception 'This server account is already linked to a different local Discard account.';
  end if;
  perform public.reconcile_discard_imported_social();
  return v_user_id;
end;
$$;

create or replace function public.validate_discard_conversation_membership(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_discard_conversation_member(p_conversation_id);
$$;

create or replace function public.send_discard_friend_request(p_recipient_legacy_id text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requester uuid := public.ensure_discard_profile();
  v_recipient uuid;
  v_request_id uuid;
begin
  select user_id into v_recipient
  from public.discard_profiles
  where legacy_id = p_recipient_legacy_id
     or lower(username) = lower(p_recipient_legacy_id)
  order by case when legacy_id = p_recipient_legacy_id then 0 else 1 end
  limit 1;
  if v_recipient is null or v_recipient = v_requester then
    raise exception 'Choose another registered Discard account.';
  end if;

  if exists (
    select 1 from public.discard_friendships
    where user_low = least(v_requester, v_recipient)
      and user_high = greatest(v_requester, v_recipient)
  ) then
    raise exception 'You are already friends.';
  end if;

  select id into v_request_id
  from public.discard_friend_requests
  where requester_id = v_recipient and recipient_id = v_requester and status = 'pending'
  for update;
  if v_request_id is not null then
    update public.discard_friend_requests
    set status = 'accepted', responded_at = now()
    where id = v_request_id;
    insert into public.discard_friendships (user_low, user_high)
    values (least(v_requester, v_recipient), greatest(v_requester, v_recipient))
    on conflict do nothing;
    return v_request_id;
  end if;

  insert into public.discard_friend_requests (requester_id, recipient_id)
  values (v_requester, v_recipient)
  returning id into v_request_id;
  insert into public.discard_notifications (user_id, actor_id, notification_type, reference_id)
  values (v_recipient, v_requester, 'friend_request', v_request_id)
  on conflict do nothing;
  return v_request_id;
exception
  when unique_violation then
    select id into v_request_id
    from public.discard_friend_requests
    where requester_id = v_requester and recipient_id = v_recipient and status = 'pending';
    return v_request_id;
end;
$$;

create or replace function public.respond_discard_friend_request(p_request_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_request public.discard_friend_requests%rowtype;
begin
  select * into v_request
  from public.discard_friend_requests
  where id = p_request_id and recipient_id = v_user_id and status = 'pending'
  for update;
  if not found then
    raise exception 'Pending friend request not found.';
  end if;

  update public.discard_friend_requests
  set status = case when p_accept then 'accepted' else 'declined' end,
      responded_at = now()
  where id = p_request_id;

  if p_accept then
    insert into public.discard_friendships (user_low, user_high)
    values (least(v_request.requester_id, v_request.recipient_id),
            greatest(v_request.requester_id, v_request.recipient_id))
    on conflict do nothing;
  end if;
end;
$$;

drop function if exists public.create_discard_conversation(text[], boolean, text);
create or replace function public.create_discard_conversation(
  p_member_legacy_ids text[],
  p_is_group boolean default false,
  p_title text default '',
  p_avatar text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_user_legacy_id text;
  v_conversation_id uuid;
  v_count integer;
  v_member_ids uuid[];
  v_legacy_ids text[];
  v_direct_peer uuid;
  v_title text := coalesce(p_title, '');
begin
  if p_member_legacy_ids is null
    or cardinality(p_member_legacy_ids) < 1
    or cardinality(p_member_legacy_ids) > 50
    or char_length(v_title) > 40
    or (coalesce(p_is_group, false) and char_length(btrim(v_title)) < 1)
    or (p_avatar is not null and (
      not coalesce(p_is_group, false)
      or char_length(p_avatar) > 300000
      or p_avatar !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
    ))
    or (select count(distinct ids.member_id) from unnest(p_member_legacy_ids) as ids(member_id))
      <> cardinality(p_member_legacy_ids) then
    raise exception 'Invalid conversation members or title.';
  end if;
  select legacy_id into v_user_legacy_id
  from public.discard_profiles where user_id = v_user_id;
  if v_user_legacy_id = any(p_member_legacy_ids) then
    v_legacy_ids := p_member_legacy_ids;
  else
    v_legacy_ids := array_append(p_member_legacy_ids, v_user_legacy_id);
  end if;

  select count(*), array_agg(p.user_id order by p.user_id)
  into v_count, v_member_ids
  from public.discard_profiles p
  where p.legacy_id = any(v_legacy_ids);
  if v_count <> cardinality(v_legacy_ids) then
    raise exception 'Every conversation member must have a registered profile.';
  end if;
  if not coalesce(p_is_group, false) and cardinality(v_member_ids) <> 2 then
    raise exception 'Direct conversations must have exactly two members.';
  end if;
  if exists (
    select 1
    from unnest(v_member_ids) as target(user_id)
    where target.user_id <> v_user_id
      and not exists (
        select 1 from public.discard_friendships f
        where f.user_low = least(v_user_id, target.user_id)
          and f.user_high = greatest(v_user_id, target.user_id)
      )
  ) then
    raise exception 'You can only start conversations with confirmed friends.';
  end if;

  if coalesce(p_is_group, false) then
    insert into public.discard_conversations (conversation_type, title, created_by, group_avatar)
    values ('group', v_title, v_user_id, p_avatar)
    returning id into v_conversation_id;
  else
    select user_id into v_direct_peer
    from public.discard_profiles
    where legacy_id = any(v_legacy_ids) and user_id <> v_user_id;
    insert into public.discard_conversations (
      conversation_type, title, created_by, direct_user_low, direct_user_high
    )
    values (
      'direct', '', v_user_id, least(v_user_id, v_direct_peer), greatest(v_user_id, v_direct_peer)
    )
    on conflict (direct_user_low, direct_user_high)
      where conversation_type = 'direct' and direct_user_low is not null
    do nothing
    returning id into v_conversation_id;
    if v_conversation_id is null then
      select id into v_conversation_id from public.discard_conversations
      where direct_user_low = least(v_user_id, v_direct_peer)
        and direct_user_high = greatest(v_user_id, v_direct_peer)
        and conversation_type = 'direct';
    end if;
  end if;

  insert into public.discard_conversation_members (conversation_id, user_id, member_role)
  select v_conversation_id, member_id,
         case when member_id = v_user_id then 'owner' else 'member' end
  from unnest(v_member_ids) as members(member_id);
  return v_conversation_id;
end;
$$;

drop function if exists public.send_discard_message(uuid, text);
create or replace function public.send_discard_message(
  p_conversation_id uuid,
  p_body text,
  p_image jsonb default null,
  p_file jsonb default null,
  p_reply_to text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_message_id uuid;
begin
  if not public.is_discard_conversation_member(p_conversation_id) then
    raise exception 'Conversation membership is required.';
  end if;
  if char_length(coalesce(p_body, '')) > 4000
    or (btrim(coalesce(p_body, '')) = '' and p_image is null and p_file is null)
    or (p_image is not null and p_file is not null) then
    raise exception 'A message must contain text or one valid attachment.';
  end if;
  if p_image is not null and (
    jsonb_typeof(p_image) <> 'object'
    or coalesce(p_image->>'type', '') not in ('image/png', 'image/jpeg', 'image/gif', 'image/webp')
    or char_length(coalesce(p_image->>'url', '')) > 4718592
    or octet_length(p_image::text) > 4720000
    or not (
      coalesce(p_image->>'url', '') ~ '^data:image/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$'
      or coalesce(p_image->>'url', '') ~ '^https://media[0-9]*[.](tenor|giphy)[.]com/[A-Za-z0-9_.%~/+-]+$'
    )
  ) then
    raise exception 'Invalid image attachment.';
  end if;
  if p_file is not null and (
    jsonb_typeof(p_file) <> 'object'
    or coalesce(p_file->>'type', '') !~ '^[A-Za-z0-9.+-]+/[A-Za-z0-9.+-]+$'
    or char_length(coalesce(p_file->>'type', '')) > 100
    or char_length(coalesce(p_file->>'name', '')) > 100
    or char_length(coalesce(p_file->>'data', '')) > 41943104
    or octet_length(p_file::text) > 41944064
    or coalesce(p_file->>'data', '') !~ '^data:application/octet-stream;base64,[A-Za-z0-9+/=]*$'
    or coalesce((p_file->>'size')::bigint, -1) not between 0 and 31457280
  ) then
    raise exception 'Invalid file attachment.';
  end if;
  if p_reply_to is not null and (
    char_length(p_reply_to) > 64 or p_reply_to !~ '^[A-Za-z0-9_-]+$'
  ) then
    raise exception 'Invalid reply target.';
  end if;
  if p_reply_to is not null and not exists (
    select 1 from public.discard_messages m
    where m.conversation_id = p_conversation_id
      and (m.id::text = p_reply_to or m.source_legacy_id = p_reply_to)
  ) then
    raise exception 'Reply target is not in this conversation.';
  end if;

  insert into public.discard_messages (
    conversation_id, sender_id, body, image, file, reply_to_legacy_id
  )
  values (p_conversation_id, v_user_id, coalesce(p_body, ''), p_image, p_file, p_reply_to)
  returning id into v_message_id;
  insert into public.discard_notifications (user_id, actor_id, notification_type, reference_id)
  select m.user_id, v_user_id, 'message', v_message_id
  from public.discard_conversation_members m
  where m.conversation_id = p_conversation_id and m.user_id <> v_user_id
  on conflict do nothing;
  update public.discard_conversations set updated_at = now() where id = p_conversation_id;
  return v_message_id;
end;
$$;

create or replace function public.mark_discard_read(
  p_conversation_id uuid,
  p_message_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
begin
  if not public.is_discard_conversation_member(p_conversation_id)
    or not exists (
      select 1 from public.discard_messages
      where id = p_message_id and conversation_id = p_conversation_id
    ) then
    raise exception 'A message in one of your conversations is required.';
  end if;
  insert into public.discard_read_state (conversation_id, user_id, last_read_message_id, read_at)
  values (p_conversation_id, v_user_id, p_message_id, now())
  on conflict (conversation_id, user_id) do update
    set last_read_message_id = excluded.last_read_message_id,
        read_at = excluded.read_at;
end;
$$;

create or replace function public.set_discard_typing(p_conversation_id uuid, p_is_typing boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
begin
  if not public.is_discard_conversation_member(p_conversation_id) then
    raise exception 'Conversation membership is required.';
  end if;
  if p_is_typing then
    insert into public.discard_typing (conversation_id, user_id, updated_at, expires_at)
    values (p_conversation_id, v_user_id, now(), now() + interval '15 seconds')
    on conflict (conversation_id, user_id) do update
      set updated_at = excluded.updated_at, expires_at = excluded.expires_at;
  else
    delete from public.discard_typing
    where conversation_id = p_conversation_id and user_id = v_user_id;
  end if;
end;
$$;

create or replace function public.set_discard_presence(p_presence text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
begin
  if p_presence not in ('online', 'away', 'offline') then
    raise exception 'Invalid presence state.';
  end if;
  insert into public.discard_presence (user_id, presence, last_seen_at, expires_at)
  values (v_user_id, p_presence, now(),
          case when p_presence = 'offline' then now() else now() + interval '2 minutes' end)
  on conflict (user_id) do update
    set presence = excluded.presence,
        last_seen_at = excluded.last_seen_at,
        expires_at = excluded.expires_at;
end;
$$;

drop function if exists public.create_discard_game_invite(text, text);
create or replace function public.create_discard_game_invite(
  p_recipient_legacy_id text,
  p_game_key text,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender uuid := public.ensure_discard_profile();
  v_recipient uuid;
  v_invite_id uuid;
begin
  if p_game_key is null or p_game_key !~ '^[A-Za-z0-9][A-Za-z0-9 _-]{0,39}$'
    or not public.is_discard_game_invite_metadata(p_metadata) then
    raise exception 'Invalid game identifier.';
  end if;
  select user_id into v_recipient
  from public.discard_profiles
  where legacy_id = p_recipient_legacy_id;
  if v_recipient is null or v_recipient = v_sender or not exists (
    select 1 from public.discard_friendships f
    where f.user_low = least(v_sender, v_recipient)
      and f.user_high = greatest(v_sender, v_recipient)
  ) then
    raise exception 'Game invitations can only be sent to a confirmed friend.';
  end if;

  insert into public.discard_game_invites (sender_id, recipient_id, game_key, metadata)
  values (v_sender, v_recipient, p_game_key, p_metadata)
  returning id into v_invite_id;
  insert into public.discard_notifications (user_id, actor_id, notification_type, reference_id)
  values (v_recipient, v_sender, 'game_invite', v_invite_id)
  on conflict do nothing;
  return v_invite_id;
end;
$$;

create or replace function public.respond_discard_game_invite(p_invite_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_invite public.discard_game_invites%rowtype;
begin
  select * into v_invite
  from public.discard_game_invites
  where id = p_invite_id and recipient_id = v_user_id and status = 'pending'
  for update;
  if not found then
    raise exception 'Pending game invitation not found.';
  end if;
  if v_invite.expires_at <= now() then
    update public.discard_game_invites set status = 'expired', responded_at = now()
    where id = p_invite_id;
    return;
  end if;
  update public.discard_game_invites
  set status = case when p_accept then 'accepted' else 'declined' end,
      responded_at = now()
  where id = p_invite_id;
end;
$$;

create or replace function public.mark_discard_notification_read(p_notification_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
begin
  update public.discard_notifications
  set read_at = coalesce(read_at, now())
  where id = p_notification_id and user_id = v_user_id;
end;
$$;

create or replace function public.resolve_discard_message(p_conversation_id uuid, p_reference text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_message_id uuid;
begin
  begin
    v_message_id := p_reference::uuid;
  exception when invalid_text_representation then
    v_message_id := null;
  end;
  if v_message_id is not null and exists (
    select 1 from public.discard_messages m
    where m.id = v_message_id and m.conversation_id = p_conversation_id
  ) then
    return v_message_id;
  end if;
  select id into v_message_id
  from public.discard_messages
  where conversation_id = p_conversation_id
    and source_legacy_id = p_reference
  limit 1;
  return v_message_id;
end;
$$;

create or replace function public.delete_discard_message(p_conversation_id uuid, p_message_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_legacy_id text;
begin
  select legacy_id into v_legacy_id from public.discard_profiles where user_id = v_user_id;
  delete from public.discard_notifications n
  where n.notification_type = 'message' and n.reference_id = p_message_id;
  delete from public.discard_messages m
  where m.id = p_message_id and m.conversation_id = p_conversation_id
    and coalesce(m.imported_sender_legacy_id, v_legacy_id) = v_legacy_id
    and public.is_discard_conversation_member(m.conversation_id);
  if not found then raise exception 'You can only delete your own message.'; end if;
end;
$$;

create or replace function public.toggle_discard_message_reaction(
  p_conversation_id uuid,
  p_message_id uuid,
  p_emoji text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_exists boolean;
begin
  if not public.is_discard_conversation_member(p_conversation_id)
    or not exists (
      select 1 from public.discard_messages
      where id = p_message_id and conversation_id = p_conversation_id
    )
    or p_emoji is null or char_length(p_emoji) not between 1 and 11
    or p_emoji ~ '[[:cntrl:]]' then
    raise exception 'Invalid message reaction.';
  end if;
  select exists (
    select 1 from public.discard_message_reactions
    where message_id = p_message_id and user_id = v_user_id and emoji = p_emoji
  ) into v_exists;
  if v_exists then
    delete from public.discard_message_reactions
    where message_id = p_message_id and user_id = v_user_id and emoji = p_emoji;
    return false;
  end if;
  if (
    select count(distinct emoji) from public.discard_message_reactions
    where message_id = p_message_id
  ) >= 24 and not exists (
    select 1 from public.discard_message_reactions
    where message_id = p_message_id and emoji = p_emoji
  ) then
    raise exception 'This message already has the maximum number of reaction types.';
  end if;
  insert into public.discard_message_reactions (message_id, user_id, emoji)
  values (p_message_id, v_user_id, p_emoji)
  on conflict do nothing;
  return true;
end;
$$;

create or replace function public.discard_group_owner_user_id(p_conversation_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    c.source_owner_id,
    source_owner.user_id,
    case when c.source_owner_legacy_id is null then c.created_by end
  )
  from public.discard_conversations c
  left join public.discard_profiles source_owner
    on source_owner.legacy_id = c.source_owner_legacy_id
  where c.id = p_conversation_id and c.conversation_type = 'group';
$$;

create or replace function public.leave_discard_group(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_owner_id uuid;
begin
  select public.discard_group_owner_user_id(id) into v_owner_id
  from public.discard_conversations
  where id = p_conversation_id and conversation_type = 'group'
  for update;
  if not found or not public.is_discard_conversation_member(p_conversation_id) then
    raise exception 'Group membership not found.';
  end if;
  if v_owner_id = v_user_id then
    raise exception 'Transfer ownership before leaving the group.';
  end if;
  delete from public.discard_conversation_members
  where conversation_id = p_conversation_id and user_id = v_user_id;
end;
$$;

create or replace function public.delete_discard_group(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
begin
  if not exists (
    select 1 from public.discard_conversations
    where id = p_conversation_id and conversation_type = 'group'
      and public.discard_group_owner_user_id(id) = v_user_id
    for update
  ) then
    raise exception 'Only the group owner can delete the group.';
  end if;
  delete from public.discard_notifications
  where notification_type = 'message'
    and reference_id in (select id from public.discard_messages where conversation_id = p_conversation_id);
  delete from public.discard_conversations where id = p_conversation_id;
end;
$$;

create or replace function public.transfer_discard_group(p_conversation_id uuid, p_member_legacy_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_member_id uuid;
begin
  select user_id into v_member_id from public.discard_profiles
  where legacy_id = p_member_legacy_id;
  if v_member_id is null or v_member_id = v_user_id
    or not exists (
      select 1 from public.discard_conversations c
      join public.discard_conversation_members m on m.conversation_id = c.id
      where c.id = p_conversation_id and c.conversation_type = 'group'
        and public.discard_group_owner_user_id(c.id) = v_user_id
        and m.user_id = v_member_id
      for update of c
    ) then
    raise exception 'Transfer ownership to a current group member.';
  end if;
  update public.discard_conversations
  set created_by = v_member_id,
      source_owner_id = v_member_id,
      source_owner_legacy_id = p_member_legacy_id,
      updated_at = now()
  where id = p_conversation_id;
  update public.discard_conversation_members
  set member_role = case when user_id = v_member_id then 'owner' else 'member' end
  where conversation_id = p_conversation_id;
end;
$$;

create or replace function public.set_discard_group_avatar(p_conversation_id uuid, p_avatar text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
begin
  if p_avatar is not null and (
    char_length(p_avatar) > 300000
    or p_avatar !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
  ) then
    raise exception 'Group picture must be a small PNG, JPEG, or WebP image.';
  end if;
  update public.discard_conversations
  set group_avatar = p_avatar, updated_at = now()
  where id = p_conversation_id and conversation_type = 'group'
    and public.discard_group_owner_user_id(id) = v_user_id;
  if not found then raise exception 'Only the group owner can change its picture.'; end if;
end;
$$;

create or replace function public.migrate_discard_local_social_data(
  p_legacy_id text,
  p_local_data jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_self_legacy_id text;
  v_chat jsonb;
  v_message jsonb;
  v_chat_id text;
  v_chat_uuid uuid;
  v_members text[];
  v_member_count integer;
  v_owner_id uuid;
  v_owner_legacy_id text;
  v_message_count integer := 0;
  v_chat_count integer := 0;
  v_source_message_id text;
  v_sender_legacy_id text;
  v_created_at timestamptz;
  v_body text;
  v_image jsonb;
  v_file jsonb;
  v_reactions jsonb;
  v_reaction_ids jsonb;
  v_reaction record;
  v_reaction_id text;
  v_read_by text[];
  v_reply_to text;
  v_contact jsonb;
  v_contact_id text;
  v_contact_username text;
  v_contact_display_name text;
  v_contact_avatar text;
  v_request_direction text;
  v_profile_avatar text;
  v_read_at timestamptz;
  v_read_message_id uuid;
  v_chat_created_at timestamptz;
begin
  select legacy_id into v_self_legacy_id
  from public.discard_profiles where user_id = v_user_id;
  if p_legacy_id is distinct from v_self_legacy_id
    or p_local_data is null
    or octet_length(p_local_data::text) > 52428800
    or p_local_data->>'format' is distinct from 'discard-backup'
    or p_local_data->>'version' is distinct from '1'
    or p_local_data #>> '{meta,me,id}' is distinct from v_self_legacy_id
    or jsonb_typeof(p_local_data->'chats') is distinct from 'array' then
    raise exception 'Expected this account''s version 1 Discard backup (maximum 50 MiB).';
  end if;
  if jsonb_array_length(p_local_data->'chats') > 100 then
    raise exception 'A backup may contain at most 100 chats.';
  end if;
  if jsonb_typeof(coalesce(p_local_data #> '{meta,friends}', '{}'::jsonb)) <> 'object'
    or jsonb_typeof(coalesce(p_local_data #> '{meta,requests}', '[]'::jsonb)) <> 'array' then
    raise exception 'Invalid friend data in local backup.';
  end if;

  v_profile_avatar := p_local_data #>> '{meta,me,avatar}';
  if v_profile_avatar !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
    or char_length(v_profile_avatar) > 300000 then
    v_profile_avatar := null;
  end if;
  update public.discard_account_migrations
  set avatar = v_profile_avatar
  where user_id = v_user_id;
  update public.discard_profiles
  set avatar = v_profile_avatar, updated_at = now()
  where user_id = v_user_id;

  for v_contact_id, v_contact in
    select key, value from jsonb_each(coalesce(p_local_data #> '{meta,friends}', '{}'::jsonb))
  loop
    if v_contact_id !~ '^dsc-[a-z0-9]{6,16}$' or v_contact_id = v_self_legacy_id then
      continue;
    end if;
    v_contact_username := v_contact->>'username';
    if v_contact_username is null
      or v_contact_username !~ '^[A-Za-z0-9_]{3,24}$'
      or public.is_discard_official_alias(v_contact_username) then
      v_contact_username := 'pending';
    end if;
    v_contact_display_name := coalesce(nullif(left(btrim(v_contact->>'displayName'), 32), ''), v_contact_username);
    if public.is_discard_official_alias(v_contact_display_name) then
      v_contact_display_name := 'Friend';
    end if;
    v_contact_avatar := v_contact->>'avatar';
    if v_contact_avatar !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
      or char_length(v_contact_avatar) > 300000 then
      v_contact_avatar := null;
    end if;
    insert into public.discard_local_friend_identities (
      owner_id, legacy_id, username, display_name, avatar, friend_candidate
    ) values (
      v_user_id, v_contact_id, v_contact_username, v_contact_display_name, v_contact_avatar, true
    )
    on conflict (owner_id, legacy_id) do update
      set username = excluded.username,
          display_name = excluded.display_name,
          avatar = excluded.avatar,
          friend_candidate = true;
  end loop;

  for v_contact in
    select value from jsonb_array_elements(coalesce(p_local_data #> '{meta,requests}', '[]'::jsonb))
  loop
    v_contact_id := v_contact->>'id';
    v_request_direction := v_contact->>'direction';
    if v_contact_id is null or v_contact_id !~ '^dsc-[a-z0-9]{6,16}$'
      or v_contact_id = v_self_legacy_id
      or v_request_direction is null
      or v_request_direction not in ('incoming', 'outgoing') then
      continue;
    end if;
    v_contact_username := v_contact #>> '{user,username}';
    if v_contact_username is null
      or v_contact_username !~ '^[A-Za-z0-9_]{3,24}$'
      or public.is_discard_official_alias(v_contact_username) then
      v_contact_username := 'pending';
    end if;
    v_contact_display_name := coalesce(nullif(left(btrim(v_contact #>> '{user,displayName}'), 32), ''), v_contact_username);
    if public.is_discard_official_alias(v_contact_display_name) then
      v_contact_display_name := 'Friend';
    end if;
    v_contact_avatar := v_contact #>> '{user,avatar}';
    if v_contact_avatar !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
      or char_length(v_contact_avatar) > 300000 then
      v_contact_avatar := null;
    end if;
    insert into public.discard_local_friend_identities (
      owner_id, legacy_id, username, display_name, avatar, request_direction
    ) values (
      v_user_id, v_contact_id, v_contact_username, v_contact_display_name, v_contact_avatar, v_request_direction
    )
    on conflict (owner_id, legacy_id) do update
      set username = excluded.username,
          display_name = excluded.display_name,
          avatar = coalesce(excluded.avatar, public.discard_local_friend_identities.avatar),
          request_direction = excluded.request_direction;
  end loop;
  perform public.reconcile_discard_imported_social();

  for v_chat in select value from jsonb_array_elements(p_local_data->'chats')
  loop
    v_chat_id := v_chat->>'id';
    if jsonb_typeof(v_chat) is distinct from 'object'
      or v_chat_id is null or char_length(v_chat_id) > 200
      or jsonb_typeof(v_chat->'members') is distinct from 'array'
      or jsonb_typeof(coalesce(v_chat->'messages', '[]'::jsonb)) is distinct from 'array' then
      raise exception 'Invalid chat data in local backup.';
    end if;
    select array_agg(member_id order by member_id), count(*)
    into v_members, v_member_count
    from (
      select distinct value as member_id
      from jsonb_array_elements_text(v_chat->'members')
    ) members;
    if v_members is null or v_member_count < 1 or v_member_count > 50
      or not (v_self_legacy_id = any(v_members)) then
      raise exception 'Imported chats must include this account and contain at most 50 members.';
    end if;
    if not coalesce((v_chat->>'isGroup')::boolean, false) and v_member_count <> 2 then
      raise exception 'Imported direct chats must contain exactly two members.';
    end if;
    v_owner_legacy_id := coalesce(v_chat->>'ownerId', v_self_legacy_id);
    if v_owner_legacy_id !~ '^dsc-[a-z0-9]{6,16}$'
      or not (v_owner_legacy_id = any(v_members)) then
      v_owner_legacy_id := v_self_legacy_id;
    end if;
    select p.user_id into v_owner_id
    from public.discard_profiles p
    where p.legacy_id = v_owner_legacy_id;
    v_chat_created_at := now();
    if coalesce(v_chat->>'createdAt', '') ~ '^[0-9]{1,13}$'
      and (v_chat->>'createdAt')::numeric between 946684800000 and 4102444800000 then
      v_chat_created_at := to_timestamp((v_chat->>'createdAt')::numeric / 1000);
    end if;

    insert into public.discard_conversations (
      conversation_type, title, created_by, group_avatar, source_imported_by,
      source_legacy_id, source_owner_id, source_owner_legacy_id, created_at, updated_at
    )
    values (
      case when coalesce((v_chat->>'isGroup')::boolean, false) then 'group' else 'direct' end,
      case when coalesce((v_chat->>'isGroup')::boolean, false)
        then left(coalesce(v_chat->>'name', ''), 40) else '' end,
      coalesce(v_owner_id, v_user_id),
      case when coalesce((v_chat->>'isGroup')::boolean, false)
        and (v_chat->>'avatar') ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
        and char_length(v_chat->>'avatar') <= 300000 then v_chat->>'avatar' else null end,
      v_user_id, v_chat_id,
      case when coalesce((v_chat->>'isGroup')::boolean, false) then v_owner_id else null end,
      case when coalesce((v_chat->>'isGroup')::boolean, false) then v_owner_legacy_id else null end,
      v_chat_created_at, v_chat_created_at
    )
    on conflict (source_imported_by, source_legacy_id) where source_legacy_id is not null
    do update set
      conversation_type = excluded.conversation_type,
      title = excluded.title,
      group_avatar = excluded.group_avatar,
      created_by = coalesce(excluded.source_owner_id, public.discard_conversations.created_by),
      source_owner_id = excluded.source_owner_id,
      source_owner_legacy_id = excluded.source_owner_legacy_id,
      updated_at = now()
    returning id into v_chat_uuid;
    v_chat_count := v_chat_count + 1;

    insert into public.discard_conversation_members (conversation_id, user_id, member_role)
    values (
      v_chat_uuid, v_user_id,
      case when v_owner_legacy_id = v_self_legacy_id then 'owner' else 'member' end
    )
    on conflict do nothing;
    insert into public.discard_conversation_history_members (conversation_id, legacy_id)
    select v_chat_uuid, member_id
    from unnest(v_members) as members(member_id)
    on conflict do nothing;

    for v_message in select value from jsonb_array_elements(coalesce(v_chat->'messages', '[]'::jsonb))
    loop
      if jsonb_typeof(v_message) is distinct from 'object' then
        raise exception 'Invalid message in local backup.';
      end if;
      v_source_message_id := v_message->>'id';
      v_sender_legacy_id := v_message->>'sender';
      v_body := coalesce(v_message->>'text', '');
      v_image := case when jsonb_typeof(v_message->'image') = 'null' then null else v_message->'image' end;
      v_file := case when jsonb_typeof(v_message->'file') = 'null' then null else v_message->'file' end;
      if v_source_message_id is null or char_length(v_source_message_id) > 64
        or v_sender_legacy_id is null
        or v_sender_legacy_id !~ '^dsc-[a-z0-9]{6,16}$'
        or char_length(v_body) > 4000 then
        raise exception 'Invalid message in local backup.';
      end if;
      if v_image is not null and (
        jsonb_typeof(v_image) <> 'object'
        or v_image->>'type' not in ('image/png', 'image/jpeg', 'image/gif', 'image/webp')
        or char_length(coalesce(v_image->>'url', '')) > 4718592
        or not (
          coalesce(v_image->>'url', '') ~ '^data:image/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$'
          or coalesce(v_image->>'url', '') ~ '^https://media[0-9]*[.](tenor|giphy)[.]com/'
        )
      ) then
        raise exception 'Invalid image attachment in local backup.';
      end if;
      if v_file is not null and (
        jsonb_typeof(v_file) <> 'object'
        or coalesce(v_file->>'type', '') !~ '^[A-Za-z0-9.+-]+/[A-Za-z0-9.+-]+$'
        or char_length(coalesce(v_file->>'type', '')) > 100
        or char_length(coalesce(v_file->>'name', '')) > 100
        or char_length(coalesce(v_file->>'data', '')) > 41943104
        or octet_length(v_file::text) > 41944064
        or coalesce((v_file->>'size')::bigint, -1) not between 0 and 31457280
        or coalesce(v_file->>'data', '') !~ '^data:application/octet-stream;base64,[A-Za-z0-9+/=]*$'
      ) then
        raise exception 'Invalid file attachment in local backup.';
      end if;
      if btrim(v_body) = '' and v_image is null and v_file is null then
        raise exception 'A message must contain text or an attachment.';
      end if;

      v_created_at := now();
      if coalesce(v_message->>'createdAt', '') ~ '^[0-9]{1,13}$'
        and (v_message->>'createdAt')::numeric between 946684800000 and 4102444800000 then
        v_created_at := to_timestamp((v_message->>'createdAt')::numeric / 1000);
      end if;
      v_reply_to := case
        when coalesce(v_message->>'replyTo', '') ~ '^[A-Za-z0-9_-]{1,64}$'
          then v_message->>'replyTo'
        else null
      end;
      v_read_by := '{}';
      if jsonb_typeof(v_message->'readBy') = 'array' then
        select coalesce(array_agg(read_id), '{}') into v_read_by
        from (
          select distinct value as read_id
          from jsonb_array_elements_text(v_message->'readBy')
          where value ~ '^dsc-[a-z0-9]{6,16}$' and value = any(v_members)
          limit 200
        ) readable;
      end if;
      v_reactions := '{}'::jsonb;
      if jsonb_typeof(v_message->'reactions') = 'object' then
        for v_reaction in
          select key, value from jsonb_each(v_message->'reactions') limit 24
        loop
          if char_length(v_reaction.key) between 1 and 64
            and jsonb_typeof(v_reaction.value) = 'array' then
            select jsonb_agg(to_jsonb(reaction_id)) into v_reaction_ids
            from (
              select distinct value as reaction_id
              from jsonb_array_elements_text(v_reaction.value)
              where value ~ '^dsc-[a-z0-9]{6,16}$' and value = any(v_members)
              limit 200
            ) reaction_members;
            if v_reaction_ids is not null then
              v_reactions := v_reactions || jsonb_build_object(v_reaction.key, v_reaction_ids);
            end if;
          end if;
        end loop;
      end if;
      insert into public.discard_messages (
        conversation_id, sender_id, body, sent_at, imported_sender_legacy_id,
        source_imported_by, source_chat_legacy_id, source_legacy_id,
        image, file, reply_to_legacy_id, imported_reactions, imported_read_by
      )
      values (
        v_chat_uuid, v_user_id, v_body, v_created_at, v_sender_legacy_id,
        v_user_id, v_chat_id, v_source_message_id,
        v_image, v_file, v_reply_to, v_reactions, v_read_by
      )
      on conflict (source_imported_by, source_chat_legacy_id, source_legacy_id)
        where source_legacy_id is not null do update set
          body = excluded.body,
          sent_at = excluded.sent_at,
          imported_sender_legacy_id = excluded.imported_sender_legacy_id,
          image = excluded.image,
          file = excluded.file,
          reply_to_legacy_id = excluded.reply_to_legacy_id,
          imported_reactions = excluded.imported_reactions,
          imported_read_by = excluded.imported_read_by;
      v_message_count := v_message_count + 1;
    end loop;

    v_read_at := null;
    if jsonb_typeof(p_local_data #> '{meta,reads}') = 'object'
      and coalesce(p_local_data #>> array['meta', 'reads', v_chat_id], '') ~ '^[0-9]{1,13}$'
      and (p_local_data #>> array['meta', 'reads', v_chat_id])::numeric between 946684800000 and 4102444800000 then
      v_read_at := to_timestamp((p_local_data #>> array['meta', 'reads', v_chat_id])::numeric / 1000);
    elsif coalesce(p_local_data #>> '{meta,readInit}', '') ~ '^[0-9]{1,13}$'
      and (p_local_data #>> '{meta,readInit}')::numeric between 946684800000 and 4102444800000 then
      v_read_at := to_timestamp((p_local_data #>> '{meta,readInit}')::numeric / 1000);
    end if;
    if v_read_at is not null then
      select id into v_read_message_id
      from public.discard_messages
      where conversation_id = v_chat_uuid and sent_at <= v_read_at
      order by sent_at desc, id desc limit 1;
      if v_read_message_id is not null then
        insert into public.discard_read_state (
          conversation_id, user_id, last_read_message_id, read_at
        ) values (v_chat_uuid, v_user_id, v_read_message_id, v_read_at)
        on conflict (conversation_id, user_id) do update
          set last_read_message_id = excluded.last_read_message_id,
              read_at = excluded.read_at
          where public.discard_read_state.read_at < excluded.read_at;
      end if;
    end if;
  end loop;

  perform public.reconcile_discard_imported_social();

  insert into public.discard_local_social_migrations (user_id, legacy_id, chat_count, message_count)
  values (v_user_id, v_self_legacy_id, v_chat_count, v_message_count)
  on conflict (user_id) do update
    set imported_at = now(),
        chat_count = excluded.chat_count,
        message_count = excluded.message_count;

  return jsonb_build_object(
    'importedChats', v_chat_count,
    'importedMessages', v_message_count,
    'sourcePreserved', true
  );
end;
$$;

drop policy if exists "Authenticated users can read Discard profiles" on public.discard_profiles;
create policy "Authenticated users can read Discard profiles"
  on public.discard_profiles for select to authenticated using (true);

drop policy if exists "Participants can read friend requests" on public.discard_friend_requests;
create policy "Participants can read friend requests"
  on public.discard_friend_requests for select to authenticated
  using (requester_id = (select auth.uid()) or recipient_id = (select auth.uid()));

drop policy if exists "Friends can read their friendship" on public.discard_friendships;
create policy "Friends can read their friendship"
  on public.discard_friendships for select to authenticated
  using (user_low = (select auth.uid()) or user_high = (select auth.uid()));

drop policy if exists "Members can read conversations" on public.discard_conversations;
create policy "Members can read conversations"
  on public.discard_conversations for select to authenticated
  using (public.is_discard_conversation_member(id));

drop policy if exists "Members can read conversation membership" on public.discard_conversation_members;
create policy "Members can read conversation membership"
  on public.discard_conversation_members for select to authenticated
  using (public.is_discard_conversation_member(conversation_id));

drop policy if exists "Members can read historical conversation members" on public.discard_conversation_history_members;
create policy "Members can read historical conversation members"
  on public.discard_conversation_history_members for select to authenticated
  using (public.is_discard_conversation_member(conversation_id));

drop policy if exists "Members can read message history" on public.discard_messages;
create policy "Members can read message history"
  on public.discard_messages for select to authenticated
  using (public.is_discard_conversation_member(conversation_id));

drop policy if exists "Members can read message attachments" on public.discard_message_attachments;
create policy "Members can read message attachments"
  on public.discard_message_attachments for select to authenticated
  using (public.is_discard_conversation_member(conversation_id));

drop policy if exists "Members can read message reactions" on public.discard_message_reactions;
create policy "Members can read message reactions"
  on public.discard_message_reactions for select to authenticated
  using (exists (
    select 1 from public.discard_messages m
    where m.id = message_id and public.is_discard_conversation_member(m.conversation_id)
  ));

drop policy if exists "Users can read their imported local contacts" on public.discard_local_friend_identities;
create policy "Users can read their imported local contacts"
  on public.discard_local_friend_identities for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Members can read conversation read state" on public.discard_read_state;
create policy "Members can read conversation read state"
  on public.discard_read_state for select to authenticated
  using (public.is_discard_conversation_member(conversation_id));

drop policy if exists "Friends can read presence" on public.discard_presence;
drop policy if exists "Users can read their own presence" on public.discard_presence;
create policy "Friends and conversation members can read presence"
  on public.discard_presence for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.discard_friendships f
      where (f.user_low = (select auth.uid()) and f.user_high = discard_presence.user_id)
        or (f.user_high = (select auth.uid()) and f.user_low = discard_presence.user_id)
    )
    or exists (
      select 1 from public.discard_conversation_members mine
      join public.discard_conversation_members other
        on other.conversation_id = mine.conversation_id
      where mine.user_id = (select auth.uid()) and other.user_id = discard_presence.user_id
    )
  );

drop policy if exists "Members can read typing indicators" on public.discard_typing;
drop policy if exists "Users can read their own typing rows" on public.discard_typing;
create policy "Conversation members can read typing indicators"
  on public.discard_typing for select to authenticated
  using (public.is_discard_conversation_member(conversation_id));

drop policy if exists "Users can read their notifications" on public.discard_notifications;
create policy "Users can read their notifications"
  on public.discard_notifications for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Invite participants can read game invitations" on public.discard_game_invites;
create policy "Invite participants can read game invitations"
  on public.discard_game_invites for select to authenticated
  using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));

drop policy if exists "Users can read their local social migration status" on public.discard_local_social_migrations;
create policy "Users can read their local social migration status"
  on public.discard_local_social_migrations for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.discard_profiles, public.discard_friend_requests, public.discard_friendships,
  public.discard_conversations, public.discard_conversation_members,
  public.discard_conversation_history_members, public.discard_messages,
  public.discard_message_reactions, public.discard_message_attachments,
  public.discard_read_state, public.discard_presence, public.discard_typing,
  public.discard_notifications, public.discard_game_invites, public.discard_local_social_migrations,
  public.discard_local_friend_identities
from anon, authenticated;
grant select on public.discard_profiles, public.discard_friend_requests, public.discard_friendships,
  public.discard_conversations, public.discard_conversation_members,
  public.discard_conversation_history_members, public.discard_messages,
  public.discard_message_reactions, public.discard_message_attachments,
  public.discard_read_state, public.discard_presence, public.discard_typing,
  public.discard_notifications, public.discard_game_invites, public.discard_local_social_migrations,
  public.discard_local_friend_identities
to authenticated;

revoke all on function public.is_discard_conversation_member(uuid) from public, anon;
revoke all on function public.ensure_discard_profile() from public, anon;
revoke all on function public.validate_discard_conversation_membership(uuid) from public, anon;
revoke all on function public.send_discard_friend_request(text) from public, anon;
revoke all on function public.respond_discard_friend_request(uuid, boolean) from public, anon;
revoke all on function public.create_discard_conversation(text[], boolean, text, text) from public, anon;
revoke all on function public.send_discard_message(uuid, text, jsonb, jsonb, text) from public, anon;
revoke all on function public.mark_discard_read(uuid, uuid) from public, anon;
revoke all on function public.set_discard_typing(uuid, boolean) from public, anon;
revoke all on function public.set_discard_presence(text) from public, anon;
revoke all on function public.create_discard_game_invite(text, text, jsonb) from public, anon;
revoke all on function public.respond_discard_game_invite(uuid, boolean) from public, anon;
revoke all on function public.mark_discard_notification_read(uuid) from public, anon;
revoke all on function public.migrate_discard_local_social_data(text, jsonb) from public, anon;

grant execute on function public.is_discard_conversation_member(uuid) to authenticated;
grant execute on function public.validate_discard_conversation_membership(uuid) to authenticated;
grant execute on function public.ensure_discard_profile() to authenticated;
grant execute on function public.send_discard_friend_request(text) to authenticated;
grant execute on function public.respond_discard_friend_request(uuid, boolean) to authenticated;
grant execute on function public.create_discard_conversation(text[], boolean, text, text) to authenticated;
grant execute on function public.send_discard_message(uuid, text, jsonb, jsonb, text) to authenticated;
grant execute on function public.mark_discard_read(uuid, uuid) to authenticated;
grant execute on function public.set_discard_typing(uuid, boolean) to authenticated;
grant execute on function public.set_discard_presence(text) to authenticated;
grant execute on function public.create_discard_game_invite(text, text, jsonb) to authenticated;
grant execute on function public.respond_discard_game_invite(uuid, boolean) to authenticated;
grant execute on function public.mark_discard_notification_read(uuid) to authenticated;
grant execute on function public.migrate_discard_local_social_data(text, jsonb) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'discard-chat-attachments',
  'discard-chat-attachments',
  false,
  31457280,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf', 'application/octet-stream']
)
on conflict (id) do update
set public = false,
    file_size_limit = 31457280,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Conversation members can read private Discard attachments" on storage.objects;
create policy "Conversation members can read private Discard attachments"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'discard-chat-attachments'
    and exists (
      select 1
      from public.discard_conversation_members m
      where m.conversation_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "Members can upload private Discard attachments" on storage.objects;
create policy "Members can upload private Discard attachments"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'discard-chat-attachments'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and exists (
      select 1
      from public.discard_conversation_members m
      where m.conversation_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can replace private Discard attachments" on storage.objects;
create policy "Owners can replace private Discard attachments"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'discard-chat-attachments'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and exists (
      select 1 from public.discard_conversation_members m
      where m.conversation_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'discard-chat-attachments'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and exists (
      select 1 from public.discard_conversation_members m
      where m.conversation_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can delete private Discard attachments" on storage.objects;
create policy "Owners can delete private Discard attachments"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'discard-chat-attachments'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and exists (
      select 1 from public.discard_conversation_members m
      where m.conversation_id::text = (storage.foldername(name))[1]
        and m.user_id = (select auth.uid())
    )
  );

create or replace function public.discard_migrate_local_account(
  p_legacy_id text,
  p_local_data jsonb
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select public.migrate_discard_local_social_data(p_legacy_id, p_local_data);
$$;

create or replace function public.discard_server_action(p_action text, p_payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
  v_id uuid;
  v_conversation_id uuid;
  v_message_id uuid;
  v_accept boolean;
  v_user_id uuid;
  v_image jsonb;
  v_file jsonb;
  v_reply_to text;
  v_member_legacy_id text;
  v_broadcast record;
  v_sent integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Sign in is required.';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Action payload must be a JSON object.';
  end if;

  case p_action
    when 'bootstrap' then
      if p_payload <> '{}'::jsonb then raise exception 'bootstrap takes no payload.'; end if;
      v_user_id := public.ensure_discard_profile();
      select jsonb_build_object(
        'user', jsonb_build_object(
          'id', legacy_id, 'username', username, 'displayName', display_name, 'avatar', avatar
        )
      ) into v_result
      from public.discard_profiles where user_id = v_user_id;

    when 'friend.request' then
      if p_payload - array['recipientId'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'recipientId') <> 'string' then
        raise exception 'friend.request requires only recipientId.';
      end if;
      v_id := public.send_discard_friend_request(p_payload->>'recipientId');
      v_result := jsonb_build_object('requestId', v_id);

    when 'friend.retry' then
      if p_payload - array['friendId'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'friendId') <> 'string' then
        raise exception 'friend.retry requires friendId only.';
      end if;
      v_id := public.send_discard_friend_request(p_payload->>'friendId');
      v_result := jsonb_build_object('requestId', v_id);

    when 'friend.cancel' then
      if p_payload - array['friendId'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'friendId') <> 'string' then
        raise exception 'friend.cancel requires friendId only.';
      end if;
      v_user_id := public.ensure_discard_profile();
      update public.discard_friend_requests request
      set status = 'cancelled', responded_at = now()
      where request.requester_id = v_user_id and request.status = 'pending'
        and request.recipient_id = (
          select p.user_id from public.discard_profiles p
          where p.legacy_id = p_payload->>'friendId'
        );
      update public.discard_local_friend_identities
      set request_direction = null
      where owner_id = v_user_id and legacy_id = p_payload->>'friendId';
      v_result := jsonb_build_object('ok', true);

    when 'friend.respond' then
      if p_payload - array['requestId', 'accept'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'requestId') <> 'string'
        or jsonb_typeof(p_payload->'accept') <> 'boolean' then
        raise exception 'friend.respond requires requestId and boolean accept only.';
      end if;
      perform public.respond_discard_friend_request(
        (p_payload->>'requestId')::uuid, (p_payload->>'accept')::boolean
      );
      v_result := jsonb_build_object('ok', true);

    when 'friend.remove' then
      if p_payload - array['friendId'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'friendId') <> 'string' then
        raise exception 'friend.remove requires friendId only.';
      end if;
      if exists (select 1 from public.discard_profiles where legacy_id = p_payload->>'friendId') then
        perform public.remove_discard_friend(p_payload->>'friendId');
      else
        v_user_id := public.ensure_discard_profile();
        delete from public.discard_conversations conversation
        where conversation.source_imported_by = v_user_id
          and conversation.source_legacy_id = (
            select 'dm:' || least(me.legacy_id, p_payload->>'friendId') || ':' ||
              greatest(me.legacy_id, p_payload->>'friendId')
            from public.discard_profiles me where me.user_id = v_user_id
          );
        delete from public.discard_local_friend_identities
        where owner_id = v_user_id and legacy_id = p_payload->>'friendId';
      end if;
      v_result := jsonb_build_object('ok', true);

    when 'profile.update' then
      if p_payload - array['displayName', 'avatar'] <> '{}'::jsonb
        or (p_payload ? 'displayName' and jsonb_typeof(p_payload->'displayName') <> 'string')
        or (p_payload ? 'avatar' and jsonb_typeof(p_payload->'avatar') not in ('string', 'null')) then
        raise exception 'profile.update accepts displayName and avatar only.';
      end if;
      v_user_id := public.ensure_discard_profile();
      if p_payload ? 'displayName' then
        if char_length(btrim(p_payload->>'displayName')) > 32 then
          raise exception 'Display name can be at most 32 characters.';
        end if;
        update public.discard_profiles
        set display_name = coalesce(nullif(btrim(p_payload->>'displayName'), ''), username),
            updated_at = now()
        where user_id = v_user_id;
        update public.discard_account_migrations migration
        set display_name = profile.display_name
        from public.discard_profiles profile
        where migration.user_id = v_user_id and profile.user_id = v_user_id;
      end if;
      if p_payload ? 'avatar' then
        if jsonb_typeof(p_payload->'avatar') = 'string'
          and (char_length(p_payload->>'avatar') > 300000
            or p_payload->>'avatar' !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$') then
          raise exception 'Profile picture must be a small PNG, JPEG, or WebP image.';
        end if;
        update public.discard_profiles
        set avatar = case when jsonb_typeof(p_payload->'avatar') = 'string'
          then p_payload->>'avatar' else null end, updated_at = now()
        where user_id = v_user_id;
        update public.discard_account_migrations
        set avatar = case when jsonb_typeof(p_payload->'avatar') = 'string'
          then p_payload->>'avatar' else null end
        where user_id = v_user_id;
      end if;
      select jsonb_build_object('user', jsonb_build_object(
        'id', legacy_id, 'username', username, 'displayName', display_name, 'avatar', avatar
      )) into v_result
      from public.discard_profiles where user_id = v_user_id;

    when 'chat.create', 'group.create' then
      if p_payload - array['memberIds', 'title', 'isGroup', 'avatar'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'memberIds') <> 'array'
        or (p_payload ? 'title' and jsonb_typeof(p_payload->'title') <> 'string')
        or (p_payload ? 'isGroup' and jsonb_typeof(p_payload->'isGroup') <> 'boolean')
        or (p_payload ? 'avatar' and jsonb_typeof(p_payload->'avatar') not in ('string', 'null')) then
        raise exception 'chat.create requires memberIds and accepts only title, isGroup, and avatar.';
      end if;
      if p_action = 'group.create' and p_payload ? 'isGroup' and (p_payload->>'isGroup')::boolean is false then
        raise exception 'group.create must create a group.';
      end if;
      v_id := public.create_discard_conversation(
        array(select jsonb_array_elements_text(p_payload->'memberIds')),
        p_action = 'group.create' or coalesce((p_payload->>'isGroup')::boolean, false),
        coalesce(p_payload->>'title', ''),
        case when jsonb_typeof(p_payload->'avatar') = 'string' then p_payload->>'avatar' end
      );
      v_result := jsonb_build_object('conversationId', v_id);

    when 'group.add_member' then
      if p_payload - array['conversationId', 'memberId', 'memberIds'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'conversationId') <> 'string'
        or (p_payload ? 'memberId' and jsonb_typeof(p_payload->'memberId') <> 'string')
        or (p_payload ? 'memberIds' and jsonb_typeof(p_payload->'memberIds') <> 'array')
        or not (p_payload ? 'memberId' or p_payload ? 'memberIds') then
        raise exception 'group.add_member requires conversationId and memberId or memberIds.';
      end if;
      v_conversation_id := public.resolve_discard_conversation(p_payload->>'conversationId');
      if v_conversation_id is null then
        raise exception 'Conversation not found.';
      end if;
      if p_payload ? 'memberId' then
        perform public.add_discard_group_member(v_conversation_id, p_payload->>'memberId');
      else
        if jsonb_array_length(p_payload->'memberIds') not between 1 and 50
          or exists (select 1 from jsonb_array_elements(p_payload->'memberIds') array_item(value)
            where jsonb_typeof(array_item.value) <> 'string') then
          raise exception 'memberIds must contain one to 50 legacy account ids.';
        end if;
        for v_member_legacy_id in
          select jsonb_array_elements_text(p_payload->'memberIds')
        loop
          perform public.add_discard_group_member(v_conversation_id, v_member_legacy_id);
        end loop;
      end if;
      v_result := jsonb_build_object('ok', true);

    when 'group.remove_member' then
      if p_payload - array['conversationId', 'memberId'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'conversationId') <> 'string'
        or jsonb_typeof(p_payload->'memberId') <> 'string' then
        raise exception 'group.remove_member requires conversationId and memberId only.';
      end if;
      v_conversation_id := public.resolve_discard_conversation(p_payload->>'conversationId');
      if v_conversation_id is null then raise exception 'Conversation not found.'; end if;
      perform public.remove_discard_group_member(v_conversation_id, p_payload->>'memberId');
      v_result := jsonb_build_object('ok', true);

    when 'group.transfer_owner' then
      if p_payload - array['conversationId', 'memberId'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'conversationId') <> 'string'
        or jsonb_typeof(p_payload->'memberId') <> 'string' then
        raise exception 'group.transfer_owner requires conversationId and memberId.';
      end if;
      v_conversation_id := public.resolve_discard_conversation(p_payload->>'conversationId');
      if v_conversation_id is null then raise exception 'Conversation not found.'; end if;
      perform public.transfer_discard_group(v_conversation_id, p_payload->>'memberId');
      v_result := jsonb_build_object('ok', true);

    when 'group.leave', 'group.delete' then
      if p_payload - array['conversationId'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'conversationId') <> 'string' then
        raise exception 'Group action requires conversationId only.';
      end if;
      v_conversation_id := public.resolve_discard_conversation(p_payload->>'conversationId');
      if v_conversation_id is null then raise exception 'Conversation not found.'; end if;
      if p_action = 'group.leave' then
        perform public.leave_discard_group(v_conversation_id);
      else
        perform public.delete_discard_group(v_conversation_id);
      end if;
      v_result := jsonb_build_object('ok', true);

    when 'group.avatar' then
      if p_payload - array['conversationId', 'avatar'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'conversationId') <> 'string'
        or (p_payload ? 'avatar' and jsonb_typeof(p_payload->'avatar') not in ('string', 'null')) then
        raise exception 'group.avatar requires conversationId and optional avatar.';
      end if;
      v_conversation_id := public.resolve_discard_conversation(p_payload->>'conversationId');
      if v_conversation_id is null then raise exception 'Conversation not found.'; end if;
      perform public.set_discard_group_avatar(
        v_conversation_id,
        case when jsonb_typeof(p_payload->'avatar') = 'string' then p_payload->>'avatar' end
      );
      v_result := jsonb_build_object('ok', true);

    when 'message.send' then
      if p_payload - array['conversationId', 'text', 'replyTo', 'image', 'file', 'gifUrl', 'gif'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'conversationId') <> 'string'
        or (p_payload ? 'text' and jsonb_typeof(p_payload->'text') <> 'string')
        or (p_payload ? 'replyTo' and jsonb_typeof(p_payload->'replyTo') not in ('string', 'null'))
        or (p_payload ? 'image' and jsonb_typeof(p_payload->'image') not in ('string', 'object', 'null'))
        or (p_payload ? 'file' and jsonb_typeof(p_payload->'file') not in ('object', 'null'))
        or (p_payload ? 'gifUrl' and jsonb_typeof(p_payload->'gifUrl') not in ('string', 'null'))
        or (p_payload ? 'gif' and jsonb_typeof(p_payload->'gif') not in ('object', 'null')) then
        raise exception 'message.send accepts conversationId, text, replyTo, image, file, gifUrl, and gif.';
      end if;
      if (p_payload ? 'image' and jsonb_typeof(p_payload->'image') <> 'null')
        and ((p_payload ? 'gifUrl' and jsonb_typeof(p_payload->'gifUrl') <> 'null')
          or (p_payload ? 'gif' and jsonb_typeof(p_payload->'gif') <> 'null')) then
        raise exception 'Specify only one image or GIF source.';
      end if;
      if p_payload ? 'gifUrl' and jsonb_typeof(p_payload->'gifUrl') <> 'null'
        and p_payload ? 'gif' and jsonb_typeof(p_payload->'gif') <> 'null' then
        raise exception 'Specify only one GIF source.';
      end if;
      v_image := null;
      if p_payload ? 'gifUrl' and jsonb_typeof(p_payload->'gifUrl') = 'string' then
        if p_payload->>'gifUrl' !~ '^https://media[0-9]*[.](tenor|giphy)[.]com/[A-Za-z0-9_.%~/+-]+$' then
          raise exception 'Invalid GIF URL.';
        end if;
        v_image := jsonb_build_object(
          'id', md5(p_payload->>'gifUrl'), 'url', p_payload->>'gifUrl', 'type', 'image/gif'
        );
      elsif p_payload ? 'gif' and jsonb_typeof(p_payload->'gif') = 'object' then
        v_image := p_payload->'gif';
      elsif p_payload ? 'image' and jsonb_typeof(p_payload->'image') = 'string' then
        v_image := jsonb_build_object(
          'id', md5(p_payload->>'image'), 'url', p_payload->>'image',
          'type', case when p_payload->>'image' ~ '^https://media[0-9]*[.](tenor|giphy)[.]com/'
            then 'image/gif' else substring(p_payload->>'image' from '^data:(image/(png|jpeg|gif|webp));') end
        );
      elsif p_payload ? 'image' and jsonb_typeof(p_payload->'image') = 'object' then
        v_image := p_payload->'image';
      end if;
      v_file := case when jsonb_typeof(p_payload->'file') = 'object' then p_payload->'file' end;
      v_reply_to := case when jsonb_typeof(p_payload->'replyTo') = 'string'
        then p_payload->>'replyTo' end;
      v_conversation_id := public.resolve_discard_conversation(p_payload->>'conversationId');
      if v_conversation_id is null then raise exception 'Conversation not found.'; end if;
      v_id := public.send_discard_message(
        v_conversation_id, coalesce(p_payload->>'text', ''), v_image, v_file, v_reply_to
      );
      v_result := jsonb_build_object('messageId', v_id);

    when 'message.delete', 'message.react' then
      if p_payload - array['conversationId', 'messageId', 'emoji'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'conversationId') <> 'string'
        or jsonb_typeof(p_payload->'messageId') <> 'string'
        or (p_action = 'message.react' and jsonb_typeof(p_payload->'emoji') <> 'string')
        or (p_action = 'message.delete' and p_payload ? 'emoji') then
        raise exception 'Message action requires conversationId and messageId, plus emoji for reactions.';
      end if;
      v_conversation_id := public.resolve_discard_conversation(p_payload->>'conversationId');
      if v_conversation_id is null then raise exception 'Conversation not found.'; end if;
      v_message_id := public.resolve_discard_message(v_conversation_id, p_payload->>'messageId');
      if v_message_id is null then raise exception 'Message not found.'; end if;
      if p_action = 'message.delete' then
        perform public.delete_discard_message(v_conversation_id, v_message_id);
        v_result := jsonb_build_object('ok', true);
      else
        v_accept := public.toggle_discard_message_reaction(
          v_conversation_id, v_message_id, p_payload->>'emoji'
        );
        v_result := jsonb_build_object('ok', true, 'on', v_accept);
      end if;

    when 'attachment.register' then
      if p_payload - array['conversationId', 'messageId', 'objectPath'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'conversationId') <> 'string'
        or jsonb_typeof(p_payload->'messageId') <> 'string'
        or jsonb_typeof(p_payload->'objectPath') <> 'string' then
        raise exception 'attachment.register requires conversationId, messageId, and objectPath only.';
      end if;
      v_conversation_id := public.resolve_discard_conversation(p_payload->>'conversationId');
      begin
        v_message_id := (p_payload->>'messageId')::uuid;
      exception when invalid_text_representation then
        v_message_id := null;
      end;
      if v_conversation_id is null or v_message_id is null then
        raise exception 'Conversation or message not found.';
      end if;
      v_id := public.register_discard_message_attachment(
        v_conversation_id, v_message_id, p_payload->>'objectPath'
      );
      v_result := jsonb_build_object('attachmentId', v_id);

    when 'read.mark' then
      if p_payload - array['conversationId', 'messageId'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'conversationId') <> 'string'
        or jsonb_typeof(p_payload->'messageId') <> 'string' then
        raise exception 'read.mark requires conversationId and messageId only.';
      end if;
      v_conversation_id := public.resolve_discard_conversation(p_payload->>'conversationId');
      begin
        v_message_id := (p_payload->>'messageId')::uuid;
      exception when invalid_text_representation then
        v_message_id := null;
      end;
      if v_message_id is null then
        v_message_id := public.resolve_discard_message(
          v_conversation_id, p_payload->>'messageId'
        );
      end if;
      if v_conversation_id is null or v_message_id is null then
        raise exception 'Conversation or message not found.';
      end if;
      perform public.mark_discard_read(v_conversation_id, v_message_id);
      v_result := jsonb_build_object('ok', true);

    when 'typing.set' then
      if p_payload - array['conversationId', 'typing'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'conversationId') <> 'string'
        or jsonb_typeof(p_payload->'typing') <> 'boolean' then
        raise exception 'typing.set requires conversationId and boolean typing only.';
      end if;
      v_conversation_id := public.resolve_discard_conversation(p_payload->>'conversationId');
      if v_conversation_id is null then raise exception 'Conversation not found.'; end if;
      perform public.set_discard_typing(v_conversation_id, (p_payload->>'typing')::boolean);
      v_result := jsonb_build_object('ok', true);

    when 'presence.set' then
      if p_payload - array['presence'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'presence') <> 'string' then
        raise exception 'presence.set requires presence only.';
      end if;
      perform public.set_discard_presence(p_payload->>'presence');
      v_result := jsonb_build_object('ok', true);

    when 'game.invite' then
      if p_payload - array['recipientId', 'game', 'metadata'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'recipientId') <> 'string'
        or jsonb_typeof(p_payload->'game') <> 'string'
        or (p_payload ? 'metadata' and jsonb_typeof(p_payload->'metadata') not in ('object', 'null'))
        or octet_length(coalesce(p_payload->'metadata', '{}'::jsonb)::text) > 8192 then
        raise exception 'game.invite requires recipientId, game, and optional bounded metadata.';
      end if;
      v_id := public.create_discard_game_invite(
        p_payload->>'recipientId', p_payload->>'game',
        case when jsonb_typeof(p_payload->'metadata') = 'object'
          then p_payload->'metadata' else '{}'::jsonb end
      );
      v_result := jsonb_build_object('inviteId', v_id);

    when 'game.invite.respond' then
      if p_payload - array['inviteId', 'accept'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'inviteId') <> 'string'
        or jsonb_typeof(p_payload->'accept') <> 'boolean' then
        raise exception 'game.invite.respond requires inviteId and boolean accept only.';
      end if;
      perform public.respond_discard_game_invite(
        (p_payload->>'inviteId')::uuid, (p_payload->>'accept')::boolean
      );
      v_result := jsonb_build_object('ok', true);

    when 'notification.read' then
      if p_payload - array['notificationId'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'notificationId') <> 'string' then
        raise exception 'notification.read requires notificationId only.';
      end if;
      perform public.mark_discard_notification_read((p_payload->>'notificationId')::uuid);
      v_result := jsonb_build_object('ok', true);

    when 'message.broadcast' then
      if p_payload - array['text'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'text') <> 'string'
        or char_length(btrim(p_payload->>'text')) not between 1 and 2000 then
        raise exception 'message.broadcast requires non-empty text of at most 2,000 characters.';
      end if;
      v_user_id := public.ensure_discard_profile();
      if not exists (
        select 1 from public.discard_profiles
        where user_id = v_user_id and legacy_id = 'dsc-discardofficial1'
      ) then
        raise exception 'Only Discard Official can broadcast.';
      end if;
      for v_broadcast in
        select p.legacy_id
        from public.discard_friendships f
        join public.discard_profiles p
          on p.user_id = case when f.user_low = v_user_id then f.user_high else f.user_low end
        where f.user_low = v_user_id or f.user_high = v_user_id
      loop
        v_conversation_id := public.create_discard_conversation(
          array[v_broadcast.legacy_id], false, '', null
        );
        perform public.send_discard_message(
          v_conversation_id, btrim(p_payload->>'text'), null, null, null
        );
        v_sent := v_sent + 1;
      end loop;
      v_result := jsonb_build_object('sent', v_sent);

    when 'local.import' then
      if p_payload - array['legacyId', 'backup'] <> '{}'::jsonb
        or jsonb_typeof(p_payload->'legacyId') <> 'string'
        or jsonb_typeof(p_payload->'backup') <> 'object' then
        raise exception 'local.import requires legacyId and backup only.';
      end if;
      v_result := public.discard_migrate_local_account(
        p_payload->>'legacyId', p_payload->'backup'
      );

    else
      raise exception 'Unsupported Discard server action.';
  end case;
  return v_result;
end;
$$;

create or replace function public.discard_server_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_snapshot jsonb;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Sign in is required.';
  end if;
  perform public.ensure_discard_profile();

  with me as (
    select user_id, legacy_id, username, display_name, avatar
    from public.discard_profiles where user_id = v_user_id
  ),
  friend_rows as (
    select p.user_id, p.legacy_id, p.username, p.display_name, p.avatar,
           false as pending_migration, false as pending_confirmation
    from public.discard_friendships f
    join public.discard_profiles p
      on p.user_id = case when f.user_low = v_user_id then f.user_high else f.user_low end
    where f.user_low = v_user_id or f.user_high = v_user_id
    union all
    select p.user_id, local_friend.legacy_id,
           coalesce(p.username, local_friend.username),
           coalesce(p.display_name, local_friend.display_name),
           coalesce(p.avatar, local_friend.avatar),
           p.user_id is null, true
    from public.discard_local_friend_identities local_friend
    left join public.discard_profiles p on p.legacy_id = local_friend.legacy_id
    where local_friend.owner_id = v_user_id
      and local_friend.friend_candidate
      and not exists (
        select 1 from public.discard_friendships f
        where f.user_low = least(v_user_id, p.user_id)
          and f.user_high = greatest(v_user_id, p.user_id)
      )
  ),
  request_rows as (
    select r.id::text as id,
           case when r.requester_id = v_user_id then 'outgoing' else 'incoming' end as direction,
           p.legacy_id, p.username, p.display_name, true as delivered,
           false as pending_migration
    from public.discard_friend_requests r
    join public.discard_profiles p
      on p.user_id = case when r.requester_id = v_user_id then r.recipient_id else r.requester_id end
    where (r.requester_id = v_user_id or r.recipient_id = v_user_id)
      and r.status = 'pending'
    union all
    select 'local:' || local_contact.legacy_id, local_contact.request_direction,
           local_contact.legacy_id, coalesce(p.username, local_contact.username),
           coalesce(p.display_name, local_contact.display_name), false,
           p.user_id is null
    from public.discard_local_friend_identities local_contact
    left join public.discard_profiles p on p.legacy_id = local_contact.legacy_id
    where local_contact.owner_id = v_user_id
      and local_contact.request_direction is not null
      and not exists (
        select 1 from public.discard_friend_requests r
        where r.status = 'pending'
          and (
            (local_contact.request_direction = 'outgoing'
              and r.requester_id = v_user_id and r.recipient_id = p.user_id)
            or (local_contact.request_direction = 'incoming'
              and r.recipient_id = v_user_id and r.requester_id = p.user_id)
          )
      )
  ),
  conversation_rows as (
    select c.id, c.conversation_type, c.title, c.group_avatar, c.created_at, c.source_legacy_id,
           c.created_by, c.source_owner_id, c.source_owner_legacy_id,
           coalesce((
             select jsonb_agg(jsonb_build_object(
               'id', listed.legacy_id, 'username', coalesce(p.username, local_identity.username, 'pending'),
               'displayName', coalesce(p.display_name, local_identity.display_name, 'Former member'),
               'avatar', coalesce(p.avatar, local_identity.avatar), 'online', coalesce(
                 pr.presence = 'online' and pr.expires_at > now() and (
                   exists (
                     select 1 from public.discard_friendships f
                     where f.user_low = least(v_user_id, p.user_id)
                       and f.user_high = greatest(v_user_id, p.user_id)
                   )
                   or exists (
                     select 1 from public.discard_conversation_members active_member
                     where active_member.conversation_id = c.id and active_member.user_id = p.user_id
                   )
                 ), false
               ),
               'typing', coalesce(exists (
                 select 1 from public.discard_typing t
                 where t.conversation_id = c.id and t.user_id = p.user_id
                   and t.expires_at > now()
               ), false),
               'pendingMigration', p.user_id is null
             ) order by p.display_name)
             from (
               select cm.user_id, p.legacy_id
               from public.discard_conversation_members cm
               join public.discard_profiles p on p.user_id = cm.user_id
               where cm.conversation_id = c.id
               union
               select p.user_id, hm.legacy_id
               from public.discard_conversation_history_members hm
               left join public.discard_profiles p on p.legacy_id = hm.legacy_id
               where hm.conversation_id = c.id
             ) listed
             left join public.discard_profiles p on p.user_id = listed.user_id
             left join public.discard_local_friend_identities local_identity
               on local_identity.owner_id = v_user_id and local_identity.legacy_id = listed.legacy_id
             left join public.discard_presence pr on pr.user_id = p.user_id
           ), '[]'::jsonb) as members,
           coalesce((
             select jsonb_agg(jsonb_build_object(
               'id', coalesce(msg.source_legacy_id, msg.id::text),
               'serverId', msg.id::text,
               'sender', coalesce(msg.imported_sender_legacy_id, sender.legacy_id),
               'text', msg.body,
               'createdAt', floor(extract(epoch from msg.sent_at) * 1000)::bigint,
               'pending', '[]'::jsonb,
               'image', msg.image,
               'file', msg.file,
               'replyTo', msg.reply_to_legacy_id,
               'readBy', coalesce((
                 select jsonb_agg(readers.legacy_id order by readers.legacy_id)
                 from (
                   select unnest(msg.imported_read_by) as legacy_id
                   union
                   select reader_profile.legacy_id
                   from public.discard_read_state rs
                   join public.discard_profiles reader_profile on reader_profile.user_id = rs.user_id
                   where rs.conversation_id = msg.conversation_id
                     and rs.read_at >= msg.sent_at
                     and rs.user_id <> msg.sender_id
                 ) readers
               ), '[]'::jsonb),
               'reactions', coalesce((
                 select jsonb_object_agg(reaction_groups.emoji, reaction_groups.user_ids)
                 from (
                   select reactions.emoji,
                     jsonb_agg(distinct reactions.legacy_id order by reactions.legacy_id) as user_ids
                   from (
                     select imported_reaction.key as emoji, imported_user_id.legacy_id
                     from jsonb_each(msg.imported_reactions) imported_reaction
                     cross join lateral jsonb_array_elements_text(imported_reaction.value)
                       imported_user_id(legacy_id)
                     union all
                     select live_reaction.emoji, reacting_profile.legacy_id
                     from public.discard_message_reactions live_reaction
                     join public.discard_profiles reacting_profile
                       on reacting_profile.user_id = live_reaction.user_id
                     where live_reaction.message_id = msg.id
                   ) reactions
                   group by reactions.emoji
                 ) reaction_groups
               ), '{}'::jsonb),
               'attachments', coalesce((
                 select jsonb_agg(jsonb_build_object(
                   'id', a.id,
                   'objectPath', a.object_path,
                   'mimeType', a.mime_type,
                   'size', a.byte_size
                 ) order by a.created_at)
                 from public.discard_message_attachments a where a.message_id = msg.id
               ), '[]'::jsonb)
             ) order by msg.sent_at, msg.id)
             from public.discard_messages msg
             join public.discard_profiles sender on sender.user_id = msg.sender_id
             where msg.conversation_id = c.id
           ), '[]'::jsonb) as messages,
           coalesce((
             select jsonb_agg(jsonb_build_object(
               'id', typing_profile.legacy_id,
               'expiresAt', floor(extract(epoch from t.expires_at) * 1000)::bigint
             )
               order by typing_profile.legacy_id)
             from public.discard_typing t
             join public.discard_profiles typing_profile on typing_profile.user_id = t.user_id
             where t.conversation_id = c.id and t.user_id <> v_user_id and t.expires_at > now()
           ), '[]'::jsonb) as typing,
           coalesce((
             select count(*)::integer
             from public.discard_messages unread
             where unread.conversation_id = c.id
               and coalesce(unread.imported_sender_legacy_id, (
                 select p.legacy_id from public.discard_profiles p where p.user_id = unread.sender_id
               )) <> (select me.legacy_id from public.discard_profiles me where me.user_id = v_user_id)
               and not ((select me.legacy_id from public.discard_profiles me where me.user_id = v_user_id)
                 = any(unread.imported_read_by))
               and unread.sent_at > coalesce((
                 select rs.read_at from public.discard_read_state rs
                 where rs.conversation_id = c.id and rs.user_id = v_user_id
               ), '-infinity'::timestamptz)
           ), 0) as unread,
           coalesce((
             select listed.legacy_id
             from (
               select p.legacy_id from public.discard_conversation_members cm
               join public.discard_profiles p on p.user_id = cm.user_id
               where cm.conversation_id = c.id
               union
               select hm.legacy_id from public.discard_conversation_history_members hm
               where hm.conversation_id = c.id
             ) listed
             where listed.legacy_id <> (select me.legacy_id from public.discard_profiles me where me.user_id = v_user_id)
             order by listed.legacy_id limit 1
           ), null) as other_legacy_id
    from public.discard_conversations c
    where exists (
      select 1 from public.discard_conversation_members cm
      where cm.conversation_id = c.id and cm.user_id = v_user_id
    )
  )
  select jsonb_build_object(
    'user', (select jsonb_build_object(
      'id', legacy_id, 'username', username, 'displayName', display_name, 'avatar', avatar
    ) from me),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', legacy_id, 'username', username, 'displayName', display_name,
        'avatar', f.avatar, 'online', coalesce(pr.presence = 'online' and pr.expires_at > now(), false),
        'game', null, 'pendingMigration', f.pending_migration,
        'pendingConfirmation', f.pending_confirmation
      ) order by display_name)
      from friend_rows f
      left join public.discard_presence pr on pr.user_id = f.user_id
    ), '[]'::jsonb),
    'requests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', legacy_id, 'direction', direction,
        'serverId', case when left(request_rows.id, 6) = 'local:' then null else request_rows.id end,
        'user', jsonb_build_object('id', legacy_id, 'username', username, 'displayName', display_name),
        'delivered', request_rows.delivered,
        'pendingMigration', request_rows.pending_migration
      ) order by id)
      from request_rows
    ), '[]'::jsonb),
    'notifications', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', n.id::text, 'type', n.notification_type,
        'actorId', actor.legacy_id, 'referenceId', n.reference_id::text,
        'createdAt', floor(extract(epoch from n.created_at) * 1000)::bigint
      ) order by n.created_at desc)
      from public.discard_notifications n
      left join public.discard_profiles actor on actor.user_id = n.actor_id
      where n.user_id = v_user_id and n.read_at is null
    ), '[]'::jsonb),
    'gameInvites', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', invite.id::text, 'senderId', sender.legacy_id,
        'game', invite.game_key, 'metadata', invite.metadata
      ) order by invite.created_at desc)
      from public.discard_game_invites invite
      join public.discard_profiles sender on sender.user_id = invite.sender_id
      where invite.recipient_id = v_user_id
        and invite.status = 'pending' and invite.expires_at > now()
    ), '[]'::jsonb),
    'chats', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', coalesce(c.source_legacy_id,
          case when c.conversation_type = 'direct' and c.other_legacy_id is not null
            then 'dm:' || least(me.legacy_id, c.other_legacy_id) || ':' || greatest(me.legacy_id, c.other_legacy_id)
            else c.id::text end),
        'serverId', c.id::text,
        'legacyId', c.source_legacy_id,
        'name', case when c.conversation_type = 'group' then c.title
          else coalesce(
            (select p.display_name from public.discard_profiles p where p.legacy_id = c.other_legacy_id),
            (select local_friend.display_name from public.discard_local_friend_identities local_friend
             where local_friend.owner_id = v_user_id and local_friend.legacy_id = c.other_legacy_id),
            ''
          ) end,
        'avatar', case when c.conversation_type = 'group' then c.group_avatar else coalesce(
          (select p.avatar from public.discard_profiles p where p.legacy_id = c.other_legacy_id),
          (select local_friend.avatar from public.discard_local_friend_identities local_friend
           where local_friend.owner_id = v_user_id and local_friend.legacy_id = c.other_legacy_id)
        ) end,
        'username', coalesce(
          (select p.username from public.discard_profiles p where p.legacy_id = c.other_legacy_id),
          (select local_friend.username from public.discard_local_friend_identities local_friend
           where local_friend.owner_id = v_user_id and local_friend.legacy_id = c.other_legacy_id)
        ),
        'isGroup', c.conversation_type = 'group',
        'ownerId', case when c.conversation_type = 'group' then coalesce(c.source_owner_legacy_id, (
          select p.legacy_id from public.discard_profiles p
          where p.user_id = c.created_by
        ), (
          select p.legacy_id from public.discard_profiles p
          where p.user_id = c.source_owner_id
        ), (
          select p.legacy_id from public.discard_conversation_members cm
          join public.discard_profiles p on p.user_id = cm.user_id
          where cm.conversation_id = c.id and cm.member_role = 'owner' limit 1
        )) else null end,
        'online', case when c.conversation_type = 'direct' then coalesce((
          select pr.presence = 'online' and pr.expires_at > now()
          from public.discard_profiles p left join public.discard_presence pr on pr.user_id = p.user_id
          where p.legacy_id = c.other_legacy_id
            and (
              exists (
                select 1 from public.discard_friendships f
                where f.user_low = least(me.user_id, p.user_id)
                  and f.user_high = greatest(me.user_id, p.user_id)
              )
              or exists (
                select 1 from public.discard_conversation_members active_member
                where active_member.conversation_id = c.id and active_member.user_id = p.user_id
              )
            )
        ), false) else null end,
        'members', c.members,
        'messages', c.messages,
        'typing', c.typing,
        'unread', c.unread,
        'pinned', false,
        'rev', 0
      ) order by c.created_at desc)
      from conversation_rows c
      cross join me
    ), '[]'::jsonb)
  ) into v_snapshot;
  return v_snapshot;
end;
$$;

create or replace function public.discard_migrate_local_account(
  p_legacy_id text,
  p_username text,
  p_display_name text,
  p_avatar jsonb,
  p_snapshot jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_migration public.discard_account_migrations%rowtype;
  v_avatar text;
begin
  if auth.uid() is null then
    raise exception 'Sign in is required.';
  end if;
  select * into v_migration
  from public.discard_account_migrations
  where user_id = auth.uid();
  if not found
    or v_migration.legacy_id is distinct from p_legacy_id
    or v_migration.username is distinct from p_username
    or v_migration.display_name is distinct from p_display_name then
    raise exception 'The supplied profile does not match the registered local account.';
  end if;
  if p_avatar is not null and jsonb_typeof(p_avatar) <> 'null' then
    if jsonb_typeof(p_avatar) <> 'string' then
      raise exception 'Profile avatar must be a PNG, JPEG, or WebP data URL.';
    end if;
    v_avatar := p_avatar #>> '{}';
    if char_length(v_avatar) > 300000
      or v_avatar !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$' then
      raise exception 'Profile avatar must be a small PNG, JPEG, or WebP image.';
    end if;
  end if;
  perform public.ensure_discard_profile();
  update public.discard_account_migrations set avatar = v_avatar where user_id = auth.uid();
  update public.discard_profiles set avatar = v_avatar, updated_at = now() where user_id = auth.uid();
  return public.migrate_discard_local_social_data(p_legacy_id, p_snapshot);
end;
$$;

create or replace function public.remove_discard_friend(p_friend_legacy_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_friend_id uuid;
  v_self_legacy_id text;
  v_friend_legacy_id text;
begin
  select legacy_id into v_self_legacy_id from public.discard_profiles
  where user_id = v_user_id;
  select user_id, legacy_id into v_friend_id, v_friend_legacy_id from public.discard_profiles
  where legacy_id = p_friend_legacy_id;
  if v_friend_id is null or v_friend_id = v_user_id then
    raise exception 'Friend profile not found.';
  end if;
  delete from public.discard_notifications n
  where n.reference_id in (
    select request.id from public.discard_friend_requests request
    where request.status = 'pending'
      and ((request.requester_id = v_user_id and request.recipient_id = v_friend_id)
        or (request.requester_id = v_friend_id and request.recipient_id = v_user_id))
  );
  update public.discard_friend_requests request
  set status = 'cancelled', responded_at = now()
  where request.status = 'pending'
    and ((request.requester_id = v_user_id and request.recipient_id = v_friend_id)
      or (request.requester_id = v_friend_id and request.recipient_id = v_user_id));
  delete from public.discard_notifications n
  where n.notification_type = 'message'
    and n.reference_id in (
      select message.id
      from public.discard_messages message
      join public.discard_conversations conversation on conversation.id = message.conversation_id
      where conversation.conversation_type = 'direct'
        and (
          (conversation.direct_user_low = least(v_user_id, v_friend_id)
            and conversation.direct_user_high = greatest(v_user_id, v_friend_id))
          or (conversation.source_legacy_id =
            'dm:' || least(v_self_legacy_id, v_friend_legacy_id) || ':' ||
              greatest(v_self_legacy_id, v_friend_legacy_id)
            and conversation.source_imported_by in (v_user_id, v_friend_id))
        )
    );
  delete from public.discard_conversations conversation
  where conversation.conversation_type = 'direct'
    and (
      (conversation.direct_user_low = least(v_user_id, v_friend_id)
        and conversation.direct_user_high = greatest(v_user_id, v_friend_id))
      or (conversation.source_legacy_id =
        'dm:' || least(v_self_legacy_id, v_friend_legacy_id) || ':' ||
          greatest(v_self_legacy_id, v_friend_legacy_id)
        and conversation.source_imported_by in (v_user_id, v_friend_id))
    );
  delete from public.discard_friendships
  where user_low = least(v_user_id, v_friend_id)
    and user_high = greatest(v_user_id, v_friend_id);
  update public.discard_local_friend_identities
  set friend_candidate = false, request_direction = null
  where owner_id in (v_user_id, v_friend_id)
    and legacy_id in (v_self_legacy_id, v_friend_legacy_id);
end;
$$;

create or replace function public.add_discard_group_member(
  p_conversation_id uuid,
  p_member_legacy_id text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_member_id uuid;
  v_locked_conversation_id uuid;
begin
  select c.id into v_locked_conversation_id
  from public.discard_conversations c
    join public.discard_conversation_members m on m.conversation_id = c.id
  where c.id = p_conversation_id
    and c.conversation_type = 'group'
    and m.user_id = v_user_id
    and public.discard_group_owner_user_id(c.id) = v_user_id
  for update of c;
  if not found then
    raise exception 'Only a group owner can add members.';
  end if;
  select user_id into v_member_id from public.discard_profiles
  where legacy_id = p_member_legacy_id;
  if v_member_id is null or v_member_id = v_user_id then
    raise exception 'Choose another registered profile.';
  end if;
  if not exists (
    select 1 from public.discard_friendships f
    where f.user_low = least(v_user_id, v_member_id)
      and f.user_high = greatest(v_user_id, v_member_id)
  ) then
    raise exception 'Group members must be confirmed friends of the owner.';
  end if;
  if not exists (
    select 1 from public.discard_conversation_members
    where conversation_id = p_conversation_id and user_id = v_member_id
  ) and (
    select count(*) from public.discard_conversation_members
    where conversation_id = p_conversation_id
  ) >= 50 then
    raise exception 'Groups may have at most 50 members.';
  end if;
  insert into public.discard_conversation_members (conversation_id, user_id)
  values (p_conversation_id, v_member_id)
  on conflict do nothing;
end;
$$;

create or replace function public.remove_discard_group_member(
  p_conversation_id uuid,
  p_member_legacy_id text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_member_id uuid;
  v_owner_id uuid;
begin
  select public.discard_group_owner_user_id(c.id) into v_owner_id
  from public.discard_conversations c
  where c.id = p_conversation_id and c.conversation_type = 'group'
  for update;
  if not found then raise exception 'Group conversation not found.'; end if;

  select user_id into v_member_id from public.discard_profiles
  where legacy_id = p_member_legacy_id;
  if v_member_id is null or not exists (
    select 1 from public.discard_conversation_members
    where conversation_id = p_conversation_id and user_id = v_member_id
  ) then
    raise exception 'Group member not found.';
  end if;
  if v_member_id <> v_user_id and v_user_id <> v_owner_id then
    raise exception 'Only the group owner can remove another member.';
  end if;
  if v_member_id = v_owner_id then
    raise exception 'The group owner must transfer ownership before leaving.';
  end if;
  delete from public.discard_conversation_members
  where conversation_id = p_conversation_id and user_id = v_member_id;
end;
$$;

create or replace function public.resolve_discard_conversation(p_reference text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conversation_id uuid;
begin
  begin
    v_conversation_id := p_reference::uuid;
  exception when invalid_text_representation then
    v_conversation_id := null;
  end;
  if v_conversation_id is not null and exists (
    select 1 from public.discard_conversation_members m
    where m.conversation_id = v_conversation_id and m.user_id = auth.uid()
  ) then
    return v_conversation_id;
  end if;

  select c.id into v_conversation_id
  from public.discard_conversations c
  join public.discard_conversation_members mine on mine.conversation_id = c.id
  where mine.user_id = auth.uid()
    and (
      (c.source_imported_by = auth.uid() and c.source_legacy_id = p_reference)
      or (
        c.conversation_type = 'direct'
        and exists (
          select 1
          from public.discard_conversation_members other
          join public.discard_profiles me on me.user_id = auth.uid()
          join public.discard_profiles peer on peer.user_id = other.user_id
          where other.conversation_id = c.id
            and other.user_id <> auth.uid()
            and 'dm:' || least(me.legacy_id, peer.legacy_id) || ':' ||
              greatest(me.legacy_id, peer.legacy_id) = p_reference
        )
      )
    )
  limit 1;
  return v_conversation_id;
end;
$$;

create or replace function public.register_discard_message_attachment(
  p_conversation_id uuid,
  p_message_id uuid,
  p_object_path text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.ensure_discard_profile();
  v_metadata jsonb;
  v_mime_type text;
  v_byte_size bigint;
  v_attachment_id uuid;
begin
  if p_object_path !~ (
    '^' || p_conversation_id::text || '/' || v_user_id::text || '/[A-Za-z0-9._-]{1,120}$'
  ) then
    raise exception 'Attachment path must belong to this conversation and account.';
  end if;
  if not exists (
    select 1 from public.discard_messages m
    where m.id = p_message_id and m.conversation_id = p_conversation_id
      and m.sender_id = v_user_id and m.source_imported_by is null
  ) then
    raise exception 'Attach files only to your newly sent messages.';
  end if;

  select o.metadata into v_metadata
  from storage.objects o
  where o.bucket_id = 'discard-chat-attachments' and o.name = p_object_path;
  if not found then raise exception 'Upload the private attachment before registering it.'; end if;

  v_mime_type := coalesce(v_metadata->>'mimetype', v_metadata->>'contentType');
  v_byte_size := coalesce(
    nullif(v_metadata->>'size', '')::bigint,
    nullif(v_metadata->>'contentLength', '')::bigint
  );
  if v_mime_type not in ('image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf', 'application/octet-stream')
    or v_byte_size is null or v_byte_size not between 1 and 31457280 then
    raise exception 'Attachment type or size is not allowed.';
  end if;

  insert into public.discard_message_attachments (
    conversation_id, message_id, uploaded_by, object_path, mime_type, byte_size
  ) values (
    p_conversation_id, p_message_id, v_user_id, p_object_path, v_mime_type, v_byte_size::integer
  )
  on conflict (object_path) do update
    set message_id = excluded.message_id,
        mime_type = excluded.mime_type,
        byte_size = excluded.byte_size
    where public.discard_message_attachments.uploaded_by = v_user_id
  returning id into v_attachment_id;
  if v_attachment_id is null then raise exception 'Attachment is already linked to another account.'; end if;
  return v_attachment_id;
end;
$$;

create or replace function public.discard_server_snapshot(p_legacy_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.discard_profiles
    where user_id = auth.uid() and legacy_id = p_legacy_id
  ) then
    raise exception 'The legacy account is not linked to the signed-in user.';
  end if;
  return public.discard_server_snapshot();
end;
$$;

create or replace function public.discard_server_action(
  p_legacy_id text,
  p_action text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.discard_profiles
    where user_id = auth.uid() and legacy_id = p_legacy_id
  ) then
    raise exception 'The legacy account is not linked to the signed-in user.';
  end if;
  return public.discard_server_action(p_action, p_payload);
end;
$$;

revoke all on function public.migrate_discard_local_social_data(text, jsonb) from public, anon, authenticated;
revoke all on function public.is_discard_game_invite_metadata(jsonb) from public, anon, authenticated;
revoke all on function public.reconcile_discard_imported_social() from public, anon, authenticated;
revoke all on function public.remove_discard_friend(text) from public, anon, authenticated;
revoke all on function public.add_discard_group_member(uuid, text) from public, anon, authenticated;
revoke all on function public.remove_discard_group_member(uuid, text) from public, anon, authenticated;
revoke all on function public.resolve_discard_conversation(text) from public, anon, authenticated;
revoke all on function public.resolve_discard_message(uuid, text) from public, anon, authenticated;
revoke all on function public.delete_discard_message(uuid, uuid) from public, anon, authenticated;
revoke all on function public.toggle_discard_message_reaction(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.leave_discard_group(uuid) from public, anon, authenticated;
revoke all on function public.delete_discard_group(uuid) from public, anon, authenticated;
revoke all on function public.transfer_discard_group(uuid, text) from public, anon, authenticated;
revoke all on function public.set_discard_group_avatar(uuid, text) from public, anon, authenticated;
revoke all on function public.discard_group_owner_user_id(uuid) from public, anon, authenticated;
revoke all on function public.register_discard_message_attachment(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.discard_migrate_local_account(text, jsonb) from public, anon;
revoke all on function public.discard_migrate_local_account(text, text, text, jsonb, jsonb) from public, anon;
revoke all on function public.discard_server_action(text, jsonb) from public, anon;
revoke all on function public.discard_server_action(text, text, jsonb) from public, anon;
revoke all on function public.discard_server_snapshot() from public, anon;
revoke all on function public.discard_server_snapshot(text) from public, anon;
revoke all on function public.ensure_discard_profile() from authenticated;
revoke all on function public.send_discard_friend_request(text) from authenticated;
revoke all on function public.respond_discard_friend_request(uuid, boolean) from authenticated;
revoke all on function public.create_discard_conversation(text[], boolean, text, text) from authenticated;
revoke all on function public.send_discard_message(uuid, text, jsonb, jsonb, text) from authenticated;
revoke all on function public.mark_discard_read(uuid, uuid) from authenticated;
revoke all on function public.set_discard_typing(uuid, boolean) from authenticated;
revoke all on function public.set_discard_presence(text) from authenticated;
revoke all on function public.create_discard_game_invite(text, text, jsonb) from authenticated;
revoke all on function public.respond_discard_game_invite(uuid, boolean) from authenticated;
revoke all on function public.mark_discard_notification_read(uuid) from authenticated;
revoke all on function public.is_discard_conversation_member(uuid) from authenticated;
revoke all on function public.validate_discard_conversation_membership(uuid) from authenticated;
grant execute on function public.discard_migrate_local_account(text, jsonb) to authenticated;
grant execute on function public.discard_migrate_local_account(text, text, text, jsonb, jsonb) to authenticated;
grant execute on function public.discard_server_action(text, jsonb) to authenticated;
grant execute on function public.discard_server_action(text, text, jsonb) to authenticated;
grant execute on function public.discard_server_snapshot() to authenticated;
grant execute on function public.discard_server_snapshot(text) to authenticated;
grant execute on function public.is_discard_conversation_member(uuid) to authenticated;
grant execute on function public.validate_discard_conversation_membership(uuid) to authenticated;
