-- VolleyLive -- 001 core: accounts, personal environment, matches, events, share links (slice A). Applied to the throw-away project volleylive-test on 2026-12-11.
-- Clubs, roles and their management functions are in 002_clubs_and_roles.sql (slice B).
-- Specs: TO_DO/SYS-SERVER.md (6.2), SYS-SHARE.md (-07, -08, -23 to -36), SYS-SYNC.md (S4, S12).
--
-- Principles
--   * Deny by default: row-level security (RLS) on every table; no direct write by any client.
--   * Every write goes through a function (security definer, empty search_path) that checks the account and its role.
--   * Every row of club data carries club_id; access is the membership of the club (indexed function is_member).
--   * Anonymous sessions (share-link viewers) are never members: they read one match through shared_match() only.
--   * Events are append-only (trigger), unique by event_id, numbered by the server (server_sequence).
--   * The service-role key and the database password are never used by clients.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------------------------- tables

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  can_create_club boolean not null default false,        -- set by the platform administrator only (SYS-SHARE-36)
  created_at timestamptz not null default now()
);

create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('CLUB', 'PERSONAL')),  -- PERSONAL: environment of an individual profile
  name text not null check (char_length(name) between 1 and 120),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);
create unique index clubs_one_personal_per_user on public.clubs (created_by) where kind = 'PERSONAL';

create table public.club_members (
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('ADMIN', 'COACH', 'SCORER')),
  created_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index club_members_user_idx on public.club_members (user_id);

create table public.matches (
  id uuid primary key,
  club_id uuid not null references public.clubs (id) on delete cascade,
  owner_id uuid not null references auth.users (id),
  title text,
  status text not null default 'SCHEDULED' check (status in ('SCHEDULED', 'LIVE', 'ENDED')),   -- set by MATCH_STARTED / MATCH_ENDED
  match_revision bigint not null default 0,
  last_sequence bigint not null default 0,
  writer_client_id text,                                   -- the one writer (SYS-SHARE-07)
  writer_last_client_sequence bigint not null default 0,
  created_at timestamptz not null default now()
);
create index matches_club_idx on public.matches (club_id, created_at desc);

create table public.match_events (
  match_id uuid not null references public.matches (id) on delete cascade,
  server_sequence bigint not null,
  club_id uuid not null references public.clubs (id) on delete cascade,
  event_id text not null,
  event_type text not null check (event_type in (
    'MATCH_CREATED', 'MATCH_STARTED', 'ACQUISITION_MODE_CHANGED', 'PLAYER_REGISTERED', 'SET_STARTED',
    'RALLY_STARTED', 'ACTION_RECORDED', 'RALLY_ENDED', 'LINEUP_CHANGED', 'TIMEOUT_RECORDED', 'SET_ENDED',
    'MATCH_PAUSED', 'MATCH_RESUMED', 'MATCH_ENDED', 'EVENT_CORRECTED', 'EVENT_VOIDED')),
  schema_version text not null,
  match_revision bigint not null,
  client_id text,
  client_sequence bigint,
  origin_dedupe_key text,
  correlation_id text not null,
  causation_id text,
  provenance text not null check (provenance in (
    'LIVE_CAPTURE', 'GAMEPAD', 'IMPORT', 'PROVIDER_LIVE', 'SYSTEM', 'CORRECTION')),
  occurred_at timestamptz,
  recorded_at timestamptz,
  received_at timestamptz not null default now(),
  payload jsonb not null check (octet_length(payload::text) <= 65536),
  payload_sha256 text not null,
  primary key (match_id, server_sequence),
  unique (event_id),
  unique (match_id, origin_dedupe_key)
);
create index match_events_club_idx on public.match_events (club_id);

create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  scope text not null default 'MATCH' check (scope in ('MATCH', 'CLUB_LIVE')),
  match_id uuid references public.matches (id) on delete cascade,     -- null for a club link
  club_id uuid not null references public.clubs (id) on delete cascade,
  token_hash text not null unique,                         -- only the hash is stored
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz default now() + interval '1 month',          -- SYS-SHARE-11; null: no expiry (club link)
  revoked_at timestamptz,
  check ((scope = 'MATCH') = (match_id is not null))
);
create index share_links_match_idx on public.share_links (match_id);

alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;     -- no policy: unreadable by clients
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.matches enable row level security;
alter table public.match_events enable row level security;
alter table public.share_links enable row level security;

-- Events are never edited or deleted, except by the deletion of the whole match (SYS-SHARE-14).
create function public.prevent_event_mutation() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('volleylive.deleting_match', true), '') = 'on' then
    return old;
  end if;
  raise exception 'EVENTS_ARE_APPEND_ONLY';
end $$;
create trigger match_events_append_only before update or delete on public.match_events
  for each row execute function public.prevent_event_mutation();

-- ---------------------------------------------------------------------------------------------- helpers

-- The signed-in, non-anonymous account of the request, or null.
create function public.current_account() returns uuid
language sql stable security definer set search_path = '' as $$
  select case when coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then null else auth.uid() end
$$;

-- Membership of a club, optionally with one of the given roles. Used by every policy.
create function public.is_member(p_club uuid, p_roles text[] default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.club_members m
    where m.club_id = p_club
      and m.user_id = public.current_account()
      and (p_roles is null or m.role = any (p_roles))
  )
$$;

create function public.token_hash(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

-- ---------------------------------------------------------------------------------------------- accounts and clubs

-- Every non-anonymous account gets a profile and its personal environment (SYS-SHARE-33, -34).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  if coalesce(new.is_anonymous, false) then return new; end if;
  insert into public.profiles (id, display_name)
    values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1)));
  insert into public.clubs (kind, name, created_by) values ('PERSONAL', 'Personal', new.id) returning id into v_club;
  insert into public.club_members (club_id, user_id, role) values (v_club, new.id, 'ADMIN');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------------------------- matches and events

create function public.create_match(p_id uuid, p_club uuid, p_title text) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_club, array['COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  insert into public.matches (id, club_id, owner_id, title) values (p_id, p_club, public.current_account(), p_title);
  return p_id;
end $$;

-- The only way to write events (SYS-SERVER-03 to -06): one transaction, all or nothing.
-- p_events: array of canonical events (SYS-SYNC S4.4), in clientSequence order.
-- Returns { acks: [ACK of SYS-SYNC S12.2], acceptedUpTo }.
create function public.ingest_events(p_match_id uuid, p_client_id text, p_events jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.current_account();
  v_match public.matches%rowtype;
  v_role text;
  v_e jsonb;
  v_acks jsonb := '[]'::jsonb;
  v_hash text;
  v_existing public.match_events%rowtype;
  v_csn bigint;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  if p_client_id is null or p_events is null or jsonb_typeof(p_events) <> 'array' then
    raise exception 'INVALID_REQUEST';
  end if;
  select * into v_match from public.matches where id = p_match_id for update;      -- serializes writers of one match
  select m.role into v_role from public.club_members m
    where m.club_id = v_match.club_id and m.user_id = v_user and m.role in ('SCORER', 'COACH', 'ADMIN');
  if v_match.id is null or v_role is null then raise exception 'NOT_FOUND'; end if;  -- same answer: missing or forbidden
  if v_match.writer_client_id is null then
    v_match.writer_client_id := p_client_id;
  elsif v_match.writer_client_id <> p_client_id then
    raise exception 'WRITER_CONFLICT';                                              -- one writer per match
  end if;

  for v_e in select value from jsonb_array_elements(p_events) loop
    if v_e ->> 'eventId' is null or v_e ->> 'eventType' is null or v_e ->> 'schemaVersion' is null
       or v_e ->> 'correlationId' is null or v_e ->> 'provenance' is null or v_e -> 'payload' is null
       or v_e ->> 'clientSequence' is null then
      raise exception 'INVALID_EVENT';
    end if;
    if v_e ->> 'eventType' = 'EVENT_CORRECTED' and v_role not in ('COACH', 'ADMIN') then
      raise exception 'FORBIDDEN';
    end if;
    v_hash := encode(sha256(convert_to((v_e -> 'payload')::text, 'UTF8')), 'hex');

    select * into v_existing from public.match_events where event_id = v_e ->> 'eventId';
    if found then
      if v_existing.match_id <> p_match_id or v_existing.payload_sha256 <> v_hash then
        raise exception 'EVENT_ID_PAYLOAD_MISMATCH';
      end if;
      v_acks := v_acks || jsonb_build_object(
        'eventId', v_existing.event_id, 'status', 'ACKNOWLEDGED', 'serverSequence', v_existing.server_sequence,
        'matchRevision', v_existing.match_revision, 'idempotentReplay', true, 'receivedAt', v_existing.received_at);
      continue;
    end if;

    v_csn := (v_e ->> 'clientSequence')::bigint;
    if v_csn <> v_match.writer_last_client_sequence + 1 then
      raise exception 'CLIENT_SEQUENCE_GAP' using detail = 'expected ' || (v_match.writer_last_client_sequence + 1);
    end if;
    v_match.last_sequence := v_match.last_sequence + 1;
    v_match.match_revision := v_match.match_revision + 1;
    v_match.writer_last_client_sequence := v_csn;
    if v_e ->> 'eventType' = 'MATCH_STARTED' then v_match.status := 'LIVE'; end if;
    if v_e ->> 'eventType' = 'MATCH_ENDED' then v_match.status := 'ENDED'; end if;

    insert into public.match_events (
      match_id, server_sequence, club_id, event_id, event_type, schema_version, match_revision, client_id,
      client_sequence, origin_dedupe_key, correlation_id, causation_id, provenance, occurred_at, recorded_at,
      payload, payload_sha256)
    values (
      p_match_id, v_match.last_sequence, v_match.club_id, v_e ->> 'eventId', v_e ->> 'eventType',
      v_e ->> 'schemaVersion', v_match.match_revision, p_client_id, v_csn, v_e ->> 'originDedupeKey',
      v_e ->> 'correlationId', v_e ->> 'causationId', v_e ->> 'provenance',
      (v_e ->> 'occurredAt')::timestamptz, (v_e ->> 'recordedAt')::timestamptz, v_e -> 'payload', v_hash);

    v_acks := v_acks || jsonb_build_object(
      'eventId', v_e ->> 'eventId', 'status', 'ACKNOWLEDGED', 'serverSequence', v_match.last_sequence,
      'matchRevision', v_match.match_revision, 'idempotentReplay', false, 'receivedAt', now());
  end loop;

  update public.matches set last_sequence = v_match.last_sequence, match_revision = v_match.match_revision, status = v_match.status,
    writer_client_id = v_match.writer_client_id, writer_last_client_sequence = v_match.writer_last_client_sequence
    where id = p_match_id;
  return jsonb_build_object('acks', v_acks, 'acceptedUpTo', v_match.last_sequence);
end $$;

-- Deletion of a match and its events (SYS-SHARE-14): club admin only.
create function public.delete_match(p_match_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.matches where id = p_match_id;
  if v_club is null or not public.is_member(v_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  perform set_config('volleylive.deleting_match', 'on', true);
  delete from public.matches where id = p_match_id;
  perform set_config('volleylive.deleting_match', 'off', true);
end $$;

-- ---------------------------------------------------------------------------------------------- share links

-- Returns the token once; only its hash is stored (SYS-SHARE-11, -08).
create function public.create_share_link(p_match_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_token text;
begin
  select club_id into v_club from public.matches where id = p_match_id;
  if v_club is null or not public.is_member(v_club, array['COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.share_links (match_id, club_id, token_hash, created_by)
    values (p_match_id, v_club, public.token_hash(v_token), public.current_account());
  return v_token;
end $$;

create function public.revoke_share_link(p_link_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.share_links where id = p_link_id;
  if v_club is null or not public.is_member(v_club, array['COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  update public.share_links set revoked_at = now() where id = p_link_id and revoked_at is null;
end $$;

-- Read-only access of a link holder (anonymous or not) to the ONE match of the link.
-- TO DO (P4): publication filter (no private notes, no correction reasons: SYS-SYNC S11.2).
create function public.shared_match(p_token text, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_link public.share_links%rowtype; v_match public.matches%rowtype;
begin
  select * into v_link from public.share_links
    where token_hash = public.token_hash(coalesce(p_token, '')) and scope = 'MATCH' and revoked_at is null
      and (expires_at is null or expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into v_match from public.matches where id = v_link.match_id;
  return jsonb_build_object(
    'matchId', v_match.id, 'title', v_match.title, 'lastSequence', v_match.last_sequence,
    'events', coalesce((
      select jsonb_agg(to_jsonb(e) - 'club_id' - 'payload_sha256' order by e.server_sequence)
      from public.match_events e where e.match_id = v_match.id and e.server_sequence > coalesce(p_after, 0)), '[]'::jsonb));
end $$;

-- One link per club: the spectators see the matches of the club that are live now (SYS-SHARE-38). No expiry by
-- default; revoke it with revoke_share_link() and issue another.
create function public.create_club_link(p_club uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text;
begin
  if not public.is_member(p_club, array['COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.share_links (scope, match_id, club_id, token_hash, created_by, expires_at)
    values ('CLUB_LIVE', null, p_club, public.token_hash(v_token), public.current_account(), null);
  return v_token;
end $$;

create function public.shared_club_live(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_link public.share_links%rowtype;
begin
  select * into v_link from public.share_links
    where token_hash = public.token_hash(coalesce(p_token, '')) and scope = 'CLUB_LIVE' and revoked_at is null
      and (expires_at is null or expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('matches', coalesce((
    select jsonb_agg(jsonb_build_object('matchId', m.id, 'title', m.title, 'lastSequence', m.last_sequence)
      order by m.created_at desc)
    from public.matches m where m.club_id = v_link.club_id and m.status = 'LIVE'), '[]'::jsonb));
end $$;

-- A match of the club link, only while it is live.
create function public.shared_club_match(p_token text, p_match_id uuid, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_link public.share_links%rowtype; v_match public.matches%rowtype;
begin
  select * into v_link from public.share_links
    where token_hash = public.token_hash(coalesce(p_token, '')) and scope = 'CLUB_LIVE' and revoked_at is null
      and (expires_at is null or expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into v_match from public.matches where id = p_match_id and club_id = v_link.club_id and status = 'LIVE';
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'matchId', v_match.id, 'title', v_match.title, 'lastSequence', v_match.last_sequence,
    'events', coalesce((
      select jsonb_agg(to_jsonb(e) - 'club_id' - 'payload_sha256' order by e.server_sequence)
      from public.match_events e where e.match_id = v_match.id and e.server_sequence > coalesce(p_after, 0)), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------------------------- policies (read only)

create policy profiles_select_own on public.profiles for select to authenticated
  using (id = public.current_account());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = public.current_account()) with check (id = public.current_account());
create policy clubs_select on public.clubs for select to authenticated
  using (public.is_member(id));
create policy club_members_select on public.club_members for select to authenticated
  using (public.is_member(club_id));
create policy matches_select on public.matches for select to authenticated
  using (public.is_member(club_id));
-- Events: Coach View data. A SCORER records from the device and does not read them (SYS-SHARE 6.4, open point 1).
create policy match_events_select on public.match_events for select to authenticated
  using (public.is_member(club_id, array['COACH', 'ADMIN']));
create policy share_links_select on public.share_links for select to authenticated
  using (public.is_member(club_id, array['COACH', 'ADMIN']));

-- ---------------------------------------------------------------------------------------------- privileges (deny by default)

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant select (id, display_name, can_create_club, created_at) on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;           -- never can_create_club
grant select on public.clubs, public.club_members, public.matches, public.match_events to authenticated;
grant select (id, scope, match_id, club_id, created_by, created_at, expires_at, revoked_at) on public.share_links to authenticated;

grant execute on function public.current_account() to authenticated;
grant execute on function public.is_member(uuid, text[]) to authenticated;
grant execute on function public.create_match(uuid, uuid, text) to authenticated;
grant execute on function public.ingest_events(uuid, text, jsonb) to authenticated;
grant execute on function public.delete_match(uuid) to authenticated;
grant execute on function public.create_share_link(uuid) to authenticated;
grant execute on function public.revoke_share_link(uuid) to authenticated;
grant execute on function public.shared_match(text, bigint) to anon, authenticated;
grant execute on function public.create_club_link(uuid) to authenticated;
grant execute on function public.shared_club_live(text) to anon, authenticated;
grant execute on function public.shared_club_match(text, uuid, bigint) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------- realtime

-- Postgres changes respect the RLS of the subscriber: only COACH and ADMIN of the club receive the events.
-- Link holders poll shared_match(); a token-authorized channel for them is a P1 spike item.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.match_events;
  end if;
end $$;
