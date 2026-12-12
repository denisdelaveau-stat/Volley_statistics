-- 006: supporters (slice D1, SYS-SHARE-40, -41). A supporter is an account with NO role in the club: it subscribes to a
-- club by a subscription link, ticks the followable teams of that club, and reads the live matches of those teams (and
-- only those) through functions, never through the tables. The club decides which teams are followable (default: none);
-- it sees a COUNT of followers per team, never who they are.
--   club_teams          the teams of a club, filled by register_match_team() when a synchronized match is created
--   matches.team_id     the team of a match (null: never visible to a supporter)
--   club_subscriptions  (supporter, club);  team_follows  (supporter, team)
--   share_links.scope   'CLUB_SUBSCRIBE': the subscription link (created and revoked like the club link)

create table public.club_teams (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  followable boolean not null default false,
  created_at timestamptz not null default now(),
  unique (club_id, name)
);
alter table public.matches add column team_id uuid references public.club_teams (id) on delete set null;

create table public.club_subscriptions (
  user_id uuid not null references auth.users (id) on delete cascade,
  club_id uuid not null references public.clubs (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, club_id)
);
create table public.team_follows (
  user_id uuid not null references auth.users (id) on delete cascade,
  team_id uuid not null references public.club_teams (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, team_id)
);

alter table public.share_links drop constraint share_links_scope_check;
alter table public.share_links add constraint share_links_scope_check check (scope in ('MATCH', 'CLUB_LIVE', 'CLUB_SUBSCRIBE'));

alter table public.club_teams enable row level security;
alter table public.club_subscriptions enable row level security;
alter table public.team_follows enable row level security;
revoke all on public.club_teams, public.club_subscriptions, public.team_follows from anon, authenticated;
-- A supporter reads nothing of club_teams (functions only); the club staff reads its own teams; each account reads its own lines.
grant select (id, club_id, name, followable) on public.club_teams to authenticated;
grant select on public.club_subscriptions, public.team_follows to authenticated;
create policy club_teams_select on public.club_teams for select to authenticated
  using (public.is_member(club_id, array['COACH', 'ADMIN']));
create policy club_subscriptions_select on public.club_subscriptions for select to authenticated
  using (user_id = public.current_account());
create policy team_follows_select on public.team_follows for select to authenticated
  using (user_id = public.current_account());

-- ---------------------------------------------------------------------------------------------- the club side

-- Called when a synchronized match is created: the team of the match, by name, created if new (not followable).
create function public.register_match_team(p_match_id uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_team uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  select club_id into v_club from public.matches where id = p_match_id;
  if v_club is null or not public.is_member(v_club, array['SCORER', 'COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  if length(v_name) not between 1 and 80 then raise exception 'INVALID_REQUEST'; end if;
  insert into public.club_teams (club_id, name) values (v_club, v_name)
    on conflict (club_id, name) do update set name = excluded.name
    returning id into v_team;
  update public.matches set team_id = v_team where id = p_match_id;
  return v_team;
end $$;

create function public.set_team_followable(p_team uuid, p_followable boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.is_member(v_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  update public.club_teams set followable = coalesce(p_followable, false) where id = p_team;
  if not coalesce(p_followable, false) then delete from public.team_follows where team_id = p_team; end if;
end $$;

-- The teams of the club with their number of followers (never the followers).
create function public.team_follow_counts(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member(p_club, array['COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'followable', t.followable,
      'followers', (select count(*) from public.team_follows f where f.team_id = t.id)) order by t.name)
    from public.club_teams t where t.club_id = p_club), '[]'::jsonb);
end $$;

create function public.create_subscription_link(p_club uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text;
begin
  if not public.is_member(p_club, array['COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.share_links (scope, match_id, club_id, token_hash, created_by, expires_at)
    values ('CLUB_SUBSCRIBE', null, p_club, public.token_hash(v_token), public.current_account(), null);
  return v_token;
end $$;

-- ---------------------------------------------------------------------------------------------- the supporter side

-- The name of the club of a subscription link, for the landing page (no account needed to read it).
create function public.subscription_club(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_club public.clubs%rowtype;
begin
  select c.* into v_club from public.share_links l join public.clubs c on c.id = l.club_id
    where l.token_hash = public.token_hash(coalesce(p_token, '')) and l.scope = 'CLUB_SUBSCRIBE' and l.revoked_at is null
      and (l.expires_at is null or l.expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('name', v_club.name);
end $$;

create function public.accept_subscription(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_link public.share_links%rowtype; v_name text;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_link from public.share_links
    where token_hash = public.token_hash(coalesce(p_token, '')) and scope = 'CLUB_SUBSCRIBE' and revoked_at is null
      and (expires_at is null or expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  insert into public.club_subscriptions (user_id, club_id) values (v_user, v_link.club_id) on conflict do nothing;
  select name into v_name from public.clubs where id = v_link.club_id;
  return jsonb_build_object('clubId', v_link.club_id, 'name', v_name);
end $$;

-- The clubs the supporter subscribed to, with their FOLLOWABLE teams and whether each is ticked.
create function public.my_subscriptions() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('clubId', c.id, 'name', c.name, 'teams', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name,
        'followed', exists (select 1 from public.team_follows f where f.user_id = v_user and f.team_id = t.id)) order by t.name)
      from public.club_teams t where t.club_id = c.id and t.followable), '[]'::jsonb)) order by c.name)
    from public.club_subscriptions s join public.clubs c on c.id = s.club_id where s.user_id = v_user), '[]'::jsonb);
end $$;

create function public.follow_team(p_team uuid, p_follow boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_club uuid;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select club_id into v_club from public.club_teams where id = p_team and followable;
  if v_club is null or not exists (select 1 from public.club_subscriptions where user_id = v_user and club_id = v_club) then
    raise exception 'NOT_FOUND';
  end if;
  if coalesce(p_follow, false) then
    insert into public.team_follows (user_id, team_id) values (v_user, p_team) on conflict do nothing;
  else
    delete from public.team_follows where user_id = v_user and team_id = p_team;
  end if;
end $$;

create function public.leave_club(p_club uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  delete from public.team_follows where user_id = v_user and team_id in (select id from public.club_teams where club_id = p_club);
  delete from public.club_subscriptions where user_id = v_user and club_id = p_club;
end $$;

-- The live matches of the teams the supporter ticked (and that are still followable): same shape as the club list.
create function public.my_live_matches() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('matchId', m.id, 'title', m.title, 'lastSequence', m.last_sequence, 'team', t.name,
      'score', (select jsonb_build_object('set', a.payload -> 'set', 'a', a.payload -> 'scoreA', 'b', a.payload -> 'scoreB')
                from public.match_events a where a.match_id = m.id and a.event_type = 'ACTION_RECORDED'
                order by a.server_sequence desc limit 1)) order by m.created_at desc)
    from public.matches m
      join public.club_teams t on t.id = m.team_id and t.followable
      join public.team_follows f on f.team_id = t.id and f.user_id = v_user
      join public.club_subscriptions s on s.club_id = t.club_id and s.user_id = v_user
    where m.status = 'LIVE'), '[]'::jsonb);
end $$;

-- One match of a ticked team, filtered like the public readers; a match that ended less than 30 minutes ago still opens.
create function public.supporter_match(p_match_id uuid, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_match public.matches%rowtype;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select m.* into v_match from public.matches m
    join public.club_teams t on t.id = m.team_id and t.followable
    join public.team_follows f on f.team_id = t.id and f.user_id = v_user
    join public.club_subscriptions s on s.club_id = t.club_id and s.user_id = v_user
    where m.id = p_match_id
      and (m.status = 'LIVE' or (m.status = 'ENDED' and exists (
        select 1 from public.match_events e
        where e.match_id = m.id and e.event_type = 'MATCH_ENDED' and e.received_at > now() - interval '30 minutes')));
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('matchId', v_match.id, 'title', v_match.title, 'status', v_match.status,
    'lastSequence', v_match.last_sequence, 'events', public.public_events(v_match.id, p_after));
end $$;

-- ---------------------------------------------------------------------------------------------- privileges
revoke all on function public.register_match_team(uuid, text), public.set_team_followable(uuid, boolean),
  public.team_follow_counts(uuid), public.create_subscription_link(uuid), public.subscription_club(text),
  public.accept_subscription(text), public.my_subscriptions(), public.follow_team(uuid, boolean), public.leave_club(uuid),
  public.my_live_matches(), public.supporter_match(uuid, bigint) from public, anon, authenticated;
grant execute on function public.register_match_team(uuid, text) to authenticated;
grant execute on function public.set_team_followable(uuid, boolean) to authenticated;
grant execute on function public.team_follow_counts(uuid) to authenticated;
grant execute on function public.create_subscription_link(uuid) to authenticated;
grant execute on function public.subscription_club(text) to anon, authenticated;
grant execute on function public.accept_subscription(text) to authenticated;
grant execute on function public.my_subscriptions() to authenticated;
grant execute on function public.follow_team(uuid, boolean) to authenticated;
grant execute on function public.leave_club(uuid) to authenticated;
grant execute on function public.my_live_matches() to authenticated;
grant execute on function public.supporter_match(uuid, bigint) to authenticated;
