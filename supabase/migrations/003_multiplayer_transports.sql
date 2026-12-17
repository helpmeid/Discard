-- Discard alternate multiplayer transports.
-- Apply this migration to the same Supabase project used by Server Sync.
create table if not exists public.discard_multiplayer_packets (
  id bigint generated always as identity primary key,
  sender_id uuid not null references public.discard_profiles(user_id) on delete cascade,
  recipient_id uuid not null references public.discard_profiles(user_id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  check (sender_id <> recipient_id), check (jsonb_typeof(payload) = 'object')
);
create index if not exists discard_multiplayer_packets_recipient on public.discard_multiplayer_packets (recipient_id, id);
alter table public.discard_multiplayer_packets enable row level security;
drop policy if exists "Discard multiplayer recipients read packets" on public.discard_multiplayer_packets;
create policy "Discard multiplayer recipients read packets" on public.discard_multiplayer_packets for select to authenticated using (recipient_id = auth.uid());
grant select on public.discard_multiplayer_packets to authenticated;

create or replace function public.discard_send_multiplayer_packet(p_recipient_legacy_id text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_sender uuid; v_recipient uuid; v_packet_id bigint;
begin
  if auth.uid() is null then raise exception 'Sign in is required.'; end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or octet_length(p_payload::text) > 32768
    or jsonb_typeof(p_payload->'t') <> 'string' or char_length(p_payload->>'t') not between 1 and 120 then
    raise exception 'Invalid multiplayer packet.';
  end if;
  if p_recipient_legacy_id is null or p_recipient_legacy_id !~ '^dsc-[a-z0-9]{6,16}$' then raise exception 'Invalid recipient.'; end if;
  v_sender := public.ensure_discard_profile();
  select user_id into v_recipient from public.discard_profiles where legacy_id = p_recipient_legacy_id;
  if v_recipient is null or v_recipient = v_sender then raise exception 'Recipient not found.'; end if;
  if not exists (select 1 from public.discard_friendships f where f.user_low = least(v_sender, v_recipient) and f.user_high = greatest(v_sender, v_recipient))
    and not exists (select 1 from public.discard_friend_requests r where r.status = 'pending'
      and ((r.requester_id = v_sender and r.recipient_id = v_recipient) or (r.requester_id = v_recipient and r.recipient_id = v_sender))) then
    raise exception 'Multiplayer packets are limited to friends and pending friend requests.';
  end if;
  insert into public.discard_multiplayer_packets(sender_id, recipient_id, payload) values (v_sender, v_recipient, p_payload) returning id into v_packet_id;
  return jsonb_build_object('id', v_packet_id);
end;
$$;

create or replace function public.discard_poll_multiplayer_packets()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in is required.'; end if;
  delete from public.discard_multiplayer_packets where recipient_id = auth.uid() and expires_at <= now();
  with taken as (
    delete from public.discard_multiplayer_packets p
    where p.id in (select id from public.discard_multiplayer_packets where recipient_id = auth.uid() and expires_at > now() order by id limit 200 for update skip locked)
    returning p.id, p.sender_id, p.payload, p.created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', taken.id, 'senderId', sender.legacy_id, 'payload', taken.payload, 'createdAt', taken.created_at) order by taken.id), '[]'::jsonb)
  into v_result from taken join public.discard_profiles sender on sender.user_id = taken.sender_id;
  return v_result;
end;
$$;
revoke all on function public.discard_send_multiplayer_packet(text, jsonb) from public;
revoke all on function public.discard_poll_multiplayer_packets() from public;
grant execute on function public.discard_send_multiplayer_packet(text, jsonb) to authenticated;
grant execute on function public.discard_poll_multiplayer_packets() to authenticated;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'discard_multiplayer_packets') then
    alter publication supabase_realtime add table public.discard_multiplayer_packets;
  end if;
end;
$$;
