-- 055: the live of a supporter on the page of a club, lot SL1 (Backlog/SUPPORTER-LIVE.md; decisions of the product owner,
-- 2026-12-31: 1C refused until the club accepts, 2A any account that follows the team, 3A « Partagé par un particulier »
-- alone, 4B the result stays only when an administrator validates it, 6 no import of the statistics).
-- A person who enters a match in his own space may show its SCORE on the page of a club he follows. The match stays his:
-- nothing is written in the matches, the teams or the players of the club, and the club reads nothing else of his space.
--   * score alone: the events sent to the followers are rebuilt here from checked numbers; no name, no note, no text of
--     the supporter leaves, except the name of the opponent (60 characters);
--   * the live of the staff goes first: while it runs, the one of the supporter is not shown;
--   * one supporter's live per team, one per account, 10 a day; a live forgotten for 6 hours no longer counts;
--   * the administrator of the club hides, puts back, blocks an account and validates a result, which is then frozen.
-- « certified: true » marks what the staff of the club entered, « byIndividual: true » what a supporter shares.
-- The two tables are closed to every account: only the functions below read them.
-- Needs 001 to 054. Replaces club_directory, club_public_page, team_public_results, public_match (050),
-- my_live_matches (006) and supporter_match (009), same signatures.

alter table public.clubs add column supporter_lives boolean not null default false;

create table public.supporter_broadcasts (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references public.matches (id) on delete cascade,
  club_id uuid not null references public.clubs (id) on delete cascade,
  team_id uuid not null references public.club_teams (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  state text not null default 'LIVE' check (state in ('LIVE', 'HIDDEN', 'ENDED')),
  -- The result of the finished match: NONE (stopped before the end), PENDING (waits for the club), PUBLISHED, IGNORED.
  result_state text not null default 'NONE' check (result_state in ('NONE', 'PENDING', 'PUBLISHED', 'IGNORED')),
  result jsonb,                                            -- frozen when the club validates it
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create unique index supporter_broadcasts_one_per_team on public.supporter_broadcasts (team_id) where state = 'LIVE';
create unique index supporter_broadcasts_one_per_owner on public.supporter_broadcasts (owner_id) where state = 'LIVE';
create index supporter_broadcasts_club on public.supporter_broadcasts (club_id, started_at desc);
create index supporter_broadcasts_owner on public.supporter_broadcasts (owner_id, started_at desc);

create table public.supporter_blocks (
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index supporter_blocks_user on public.supporter_blocks (user_id);

alter table public.supporter_broadcasts enable row level security;
alter table public.supporter_blocks enable row level security;
revoke all on public.supporter_broadcasts, public.supporter_blocks from public, anon, authenticated;

alter table public.publication_log drop constraint publication_log_action_check;
alter table public.publication_log add constraint publication_log_action_check check (action in (
  'PUBLISHED', 'PENDING', 'HIDDEN', 'MVP_HIDDEN', 'MVP_SHOWN', 'RULE',
  'SUPPORTER_RULE', 'SUPPORTER_LIVE', 'SUPPORTER_HIDDEN', 'SUPPORTER_SHOWN', 'SUPPORTER_PUBLISHED', 'SUPPORTER_IGNORED',
  'SUPPORTER_BLOCKED', 'SUPPORTER_UNBLOCKED'));

-- ------------------------------------------------------------------------------------ the score alone (internal)

-- A set or a score written by the supporter: 0 to 99, anything else is null.
create function public.small_number(p text) returns int
language sql immutable set search_path = '' as $$
  select case when p ~ '^\d{1,2}$' then p::int end
$$;

-- The name of the opponent: one line, 60 characters.
create function public.supporter_opponent(p_match uuid) returns text
language sql stable security definer set search_path = '' as $$
  select nullif(left(btrim(regexp_replace(coalesce(e.payload -> 'match' -> 'opponent' ->> 'name', ''), '[[:cntrl:][:space:]]+', ' ', 'g')), 60), '')
  from public.match_events e
  where e.match_id = p_match and e.event_type in ('MATCH_CREATED', 'MATCH_UPDATED')
    and jsonb_typeof(e.payload -> 'match') = 'object'
  order by e.server_sequence desc limit 1
$$;

-- « Team_vs_Opponent_2026-12-31 », the form of every title; the team is the one of the club, never the supporter's text.
create function public.supporter_title(b public.supporter_broadcasts) returns text
language sql stable security definer set search_path = '' as $$
  select t.name || '_vs_' || coalesce(public.supporter_opponent(b.match_id), 'Adversaire') || '_'
    || to_char(b.started_at at time zone 'Europe/Paris', 'YYYY-MM-DD')
  from public.club_teams t where t.id = b.team_id
$$;

-- The score after the last point that was not cancelled; a point with a crafted value is passed over.
create function public.supporter_score(p_match uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('set', public.small_number(a.payload ->> 'set'), 'a', public.small_number(a.payload ->> 'scoreA'),
    'b', public.small_number(a.payload ->> 'scoreB'))
  from public.match_events a
  where a.match_id = p_match and a.event_type = 'ACTION_RECORDED'
    and not exists (select 1 from public.match_events v where v.match_id = p_match and v.event_type = 'EVENT_VOIDED'
                    and v.payload ->> 'voids' = a.event_id)
    and public.small_number(a.payload ->> 'set') between 1 and 5 and public.small_number(a.payload ->> 'scoreA') is not null
    and public.small_number(a.payload ->> 'scoreB') is not null
  order by a.server_sequence desc limit 1
$$;

-- The sets of the match, the points that were cancelled left out.
create function public.supporter_sets(p_match uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with last as (
    select distinct on (x.s) x.s, x.a, x.b from (
      select public.small_number(a.payload ->> 'set') as s, public.small_number(a.payload ->> 'scoreA') as a,
        public.small_number(a.payload ->> 'scoreB') as b, a.server_sequence as n
      from public.match_events a
      where a.match_id = p_match and a.event_type = 'ACTION_RECORDED'
        and not exists (select 1 from public.match_events v where v.match_id = p_match and v.event_type = 'EVENT_VOIDED'
                        and v.payload ->> 'voids' = a.event_id)) x
    where x.s between 1 and 5 and x.a is not null and x.b is not null
    order by x.s, x.n desc)
  select jsonb_build_object('setsA', count(*) filter (where a > b), 'setsB', count(*) filter (where b > a),
    'sets', coalesce(jsonb_agg(jsonb_build_object('a', a, 'b', b) order by s), '[]'::jsonb))
  from last
$$;

-- The events for the followers, rebuilt: the match with the name of the team and of the opponent, the points with their
-- set, their score and the side that wins, the cancelled points, the start and the end. Ids are the sequence numbers.
create function public.supporter_events(b public.supporter_broadcasts, p_after bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('server_sequence', e.server_sequence, 'event_type', e.event_type,
      'event_id', 's' || e.server_sequence, 'occurred_at', e.received_at, 'payload', case
        when e.event_type in ('MATCH_CREATED', 'MATCH_UPDATED') then jsonb_build_object('match', jsonb_build_object(
          'name', public.supporter_title(b), 'detailLevel', 'basic', 'entryMode', 'SCORE',
          'team', jsonb_build_object('name', (select t.name from public.club_teams t where t.id = b.team_id), 'roster', '[]'::jsonb),
          'opponent', jsonb_build_object('name', coalesce(public.supporter_opponent(b.match_id), 'Adversaire')),
          'currentSet', coalesce(public.small_number(e.payload -> 'match' ->> 'currentSet'), 1),
          'format', jsonb_build_object(
            'setsToWin', case when e.payload -> 'match' -> 'format' ->> 'setsToWin' = '2' then 2 else 3 end,
            'setPoints', coalesce(public.small_number(e.payload -> 'match' -> 'format' ->> 'setPoints'), 25),
            'decidingSetPoints', coalesce(public.small_number(e.payload -> 'match' -> 'format' ->> 'decidingSetPoints'), 15)),
          'firstRally', jsonb_build_object('antibesState',
            case when e.payload -> 'match' -> 'firstRally' ->> 'antibesState' = 'service' then 'service' else 'reception' end)))
        when e.event_type = 'ACTION_RECORDED' then jsonb_build_object('id', e.server_sequence, 'eventId', 's' || e.server_sequence,
          'set', coalesce(public.small_number(e.payload ->> 'set'), 1), 'timestamp', e.received_at,
          'scoreA', coalesce(public.small_number(e.payload ->> 'scoreA'), 0),
          'scoreB', coalesce(public.small_number(e.payload ->> 'scoreB'), 0),
          'winningTeam', case when e.payload ->> 'winningTeam' in ('team1', 'team2') then e.payload ->> 'winningTeam' end,
          'player', 'T', 'action', 'generic', 'result', 'point')
        when e.event_type = 'EVENT_VOIDED' then jsonb_build_object('voids', (select 's' || o.server_sequence
          from public.match_events o where o.match_id = b.match_id and o.event_id = e.payload ->> 'voids'))
        else '{}'::jsonb end) order by e.server_sequence), '[]'::jsonb)
  from public.match_events e
  where e.match_id = b.match_id and e.server_sequence > coalesce(p_after, 0)
    and e.event_type in ('MATCH_CREATED', 'MATCH_UPDATED', 'MATCH_STARTED', 'ACTION_RECORDED', 'EVENT_VOIDED', 'MATCH_ENDED')
    and (e.event_type <> 'ACTION_RECORDED' or e.payload ->> 'winningTeam' in ('team1', 'team2'))
$$;

-- Whether the staff of the club is entering a match of this team now.
create function public.official_live(p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.matches m where m.team_id = p_team and m.status = 'LIVE')
$$;

-- The supporter's live shown for a team, or null: public team of a listed club that accepts them, match under way, less
-- than 6 hours old and 5000 events (a real match stays under 3000), and no live of the staff. The caller checks the follow.
create function public.supporter_live(p_team uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('matchId', b.match_id, 'title', public.supporter_title(b), 'lastSequence', m.last_sequence,
    'score', public.supporter_score(b.match_id), 'video', false, 'certified', false, 'byIndividual', true)
  from public.supporter_broadcasts b join public.matches m on m.id = b.match_id and m.status = 'LIVE'
    join public.club_teams t on t.id = b.team_id and t.is_public
    join public.clubs c on c.id = b.club_id and c.listed and c.kind = 'CLUB' and c.supporter_lives
  where b.team_id = p_team and b.state = 'LIVE' and b.started_at > now() - interval '6 hours'
    and m.last_sequence <= 5000 and not public.official_live(p_team)
$$;

-- The results of supporters validated by the club, in the form of official_results (027), this season.
-- A result of the staff or of the federation for the same team on the same day goes first.
create function public.supporter_results(p_club uuid, p_team uuid) returns table (ended_at timestamptz, j jsonb)
language sql stable security definer set search_path = '' as $$
  select b.ended_at, b.result || jsonb_build_object('matchId', b.match_id, 'teamId', t.id, 'team', t.name,
      'endedAt', b.ended_at, 'mvp', null, 'certified', false, 'byIndividual', true)
  from public.supporter_broadcasts b join public.club_teams t on t.id = b.team_id and t.is_public
  where (p_club is null or b.club_id = p_club) and (p_team is null or b.team_id = p_team)
    and b.state = 'ENDED' and b.result_state = 'PUBLISHED' and b.ended_at >= public.season_start()
    and not exists (select 1 from public.match_summaries ms join public.matches m on m.id = ms.match_id
                    where m.team_id = b.team_id and ms.state = 'PUBLISHED'
                      and (ms.ended_at at time zone 'Europe/Paris')::date = (b.ended_at at time zone 'Europe/Paris')::date)
    and not exists (select 1 from public.official_results(b.club_id, b.team_id) o
                    where (o.ended_at at time zone 'Europe/Paris')::date = (b.ended_at at time zone 'Europe/Paris')::date)
$$;

-- A supporter's match opened by a follower: shown now, or finished less than 30 minutes ago (as 050 for the staff).
create function public.supporter_public_match(p_match uuid, p_after bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare b public.supporter_broadcasts%rowtype; v_match public.matches%rowtype;
begin
  select x.* into b from public.supporter_broadcasts x
    join public.club_teams t on t.id = x.team_id and t.is_public
    join public.clubs c on c.id = x.club_id and c.listed and c.kind = 'CLUB' and c.supporter_lives
    where x.match_id = p_match;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into v_match from public.matches where id = p_match;
  if not (coalesce(public.supporter_live(b.team_id) ->> 'matchId' = p_match::text, false)
          or (v_match.status = 'ENDED' and b.state = 'ENDED' and b.result_state in ('PENDING', 'PUBLISHED')
              and b.ended_at > now() - interval '30 minutes')) then
    raise exception 'NOT_FOUND';
  end if;
  if not public.follows_team(b.team_id) then raise exception 'FOLLOW_REQUIRED'; end if;
  return jsonb_build_object('matchId', p_match, 'title', public.supporter_title(b), 'status', v_match.status,
    'lastSequence', v_match.last_sequence, 'events', public.supporter_events(b, p_after),
    'certified', false, 'byIndividual', true);
end $$;

-- The match ends: its live ends with it and its result waits for the club (a hidden live stays hidden).
create function public.supporter_match_ended_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.supporter_broadcasts set state = 'ENDED', ended_at = now(), result_state = 'PENDING'
    where match_id = new.id and state = 'LIVE';
  return new;
end $$;
create trigger matches_supporter_ended after update of status on public.matches
  for each row when (new.status = 'ENDED' and old.status <> 'ENDED') execute function public.supporter_match_ended_trigger();

-- ------------------------------------------------------------------------------------ the supporter

-- The teams the account may share a live with: public teams it follows, of the listed clubs that accept the lives.
create function public.supporter_broadcast_teams() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('teamId', t.id, 'team', t.name, 'clubId', c.id, 'club', c.name)
      order by lower(c.name), lower(t.name))
    from public.team_follows f join public.club_teams t on t.id = f.team_id and t.is_public
      join public.clubs c on c.id = t.club_id and c.listed and c.kind = 'CLUB' and c.supporter_lives
    where f.user_id = v_user
      and not exists (select 1 from public.supporter_blocks k where k.club_id = c.id and k.user_id = v_user)), '[]'::jsonb);
end $$;

-- What the supporter sees of his own live (the banner of the capture): null when the match is not shared.
-- « official »: the staff took over, the page shows its live.
create function public.my_supporter_broadcast(p_match uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  return (select jsonb_build_object('matchId', b.match_id, 'teamId', t.id, 'team', t.name, 'clubId', c.id, 'club', c.name,
      'state', b.state, 'official', b.state = 'LIVE' and public.official_live(b.team_id),
      'shown', coalesce(public.supporter_live(b.team_id) ->> 'matchId' = b.match_id::text, false))
    from public.supporter_broadcasts b join public.club_teams t on t.id = b.team_id join public.clubs c on c.id = b.club_id
    where b.match_id = p_match and b.owner_id = v_user);
end $$;

-- Shares the score of a match of the personal space of the account on the page of the club of p_team.
-- FOLLOW_REQUIRED, CLUB_REFUSES (also the answer to a blocked account), TEAM_BUSY, ALREADY_LIVE, ALREADY_SHARED,
-- DAILY_LIMIT, HIDDEN, MATCH_ENDED.
create function public.start_supporter_broadcast(p_match uuid, p_team uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_club public.clubs%rowtype; v_old public.supporter_broadcasts%rowtype;
  v_status text; v_name text; v_index text;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select m.status into v_status from public.matches m join public.clubs p on p.id = m.club_id and p.kind = 'PERSONAL'
    where m.id = p_match and m.owner_id = v_user and p.created_by = v_user;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_status = 'ENDED' then raise exception 'MATCH_ENDED'; end if;
  select c.* into v_club from public.club_teams t join public.clubs c on c.id = t.club_id and c.listed and c.kind = 'CLUB'
    where t.id = p_team and t.is_public;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not public.follows_team(p_team) then raise exception 'FOLLOW_REQUIRED'; end if;
  if not v_club.supporter_lives
     or exists (select 1 from public.supporter_blocks k where k.club_id = v_club.id and k.user_id = v_user) then
    raise exception 'CLUB_REFUSES';
  end if;
  -- A live forgotten (6 hours) leaves its place, on this team and for this account.
  update public.supporter_broadcasts set state = 'ENDED', ended_at = now()
    where state = 'LIVE' and (team_id = p_team or owner_id = v_user) and started_at <= now() - interval '6 hours';
  select * into v_old from public.supporter_broadcasts where match_id = p_match for update;
  if v_old.state = 'HIDDEN' then raise exception 'HIDDEN'; end if;  -- hidden by a club: that match is not shared again
  if v_old.state = 'LIVE' and v_old.team_id = p_team then return public.my_supporter_broadcast(p_match); end if;
  -- A match shared with a club stays with it, so that its administrator keeps the line and can act on it.
  if v_old.club_id <> v_club.id then raise exception 'ALREADY_SHARED'; end if;
  if v_old.id is null and (select count(*) from public.supporter_broadcasts
                           where owner_id = v_user and started_at > now() - interval '24 hours') >= 10 then
    raise exception 'DAILY_LIMIT';
  end if;
  begin
    insert into public.supporter_broadcasts (match_id, club_id, team_id, owner_id) values (p_match, v_club.id, p_team, v_user)
      on conflict (match_id) do update set club_id = excluded.club_id, team_id = excluded.team_id, state = 'LIVE',
        result_state = 'NONE', result = null, started_at = now(), ended_at = null;
  exception when unique_violation then
    get stacked diagnostics v_index = constraint_name;
    if v_index = 'supporter_broadcasts_one_per_owner' then raise exception 'ALREADY_LIVE'; end if;
    raise exception 'TEAM_BUSY';
  end;
  if v_old.team_id = p_team then return public.my_supporter_broadcast(p_match); end if;  -- started again: one line in the log
  select name into v_name from public.club_teams where id = p_team;
  perform public.write_publication_log(v_club.id, null, v_name, 'SUPPORTER_LIVE', null, null, 'Un particulier');
  return public.my_supporter_broadcast(p_match);
end $$;

-- The supporter stops at any time: the match leaves the page and goes on in his own space; no result is proposed.
create function public.stop_supporter_broadcast(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists (select 1 from public.supporter_broadcasts where match_id = p_match and owner_id = v_user) then
    raise exception 'NOT_FOUND';
  end if;
  update public.supporter_broadcasts set state = 'ENDED', ended_at = now(), result_state = 'NONE', result = null
    where match_id = p_match and owner_id = v_user and state = 'LIVE';
end $$;

-- ------------------------------------------------------------------------------------ the administrator of the club

create function public.set_supporter_lives(p_club uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_old boolean;
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  if p_accept is null then raise exception 'INVALID_REQUEST'; end if;
  select supporter_lives into v_old from public.clubs where id = p_club and kind = 'CLUB';
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_old = p_accept then return; end if;
  update public.clubs set supporter_lives = p_accept where id = p_club;
  perform public.write_publication_log(p_club, null, 'Directs des supporters', 'SUPPORTER_RULE',
    case when v_old then 'ACCEPTED' else 'REFUSED' end, case when p_accept then 'ACCEPTED' else 'REFUSED' end);
end $$;

-- The lives of the last 30 days with the address of the account (to block or to contact it), and the blocked accounts.
create function public.club_supporter_broadcasts(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'accepted', (select supporter_lives from public.clubs where id = p_club),
    'broadcasts', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'teamId', t.id, 'team', t.name,
        'title', public.supporter_title(b), 'startedAt', b.started_at, 'endedAt', b.ended_at, 'userId', b.owner_id,
        'email', u.email, 'state', b.state, 'resultState', b.result_state,
        'shown', coalesce(public.supporter_live(b.team_id) ->> 'matchId' = b.match_id::text, false),
        'score', coalesce(b.result, public.supporter_sets(b.match_id)),
        'blocked', exists (select 1 from public.supporter_blocks k where k.club_id = p_club and k.user_id = b.owner_id))
        order by b.started_at desc)
      from public.supporter_broadcasts b join public.club_teams t on t.id = b.team_id join auth.users u on u.id = b.owner_id
      where b.club_id = p_club and b.started_at > now() - interval '30 days'), '[]'::jsonb),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('userId', k.user_id, 'email', u.email, 'at', k.created_at)
        order by k.created_at desc)
      from public.supporter_blocks k join auth.users u on u.id = k.user_id where k.club_id = p_club), '[]'::jsonb));
end $$;

-- HIDE a live, SHOW it again, PUBLISH the result of a finished match (frozen then) or IGNORE it (also after PUBLISH).
create function public.moderate_supporter_broadcast(p_id uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.supporter_broadcasts%rowtype; v_status text; v_label text; v_log text;
begin
  select * into b from public.supporter_broadcasts where id = p_id for update;
  if not found or not public.can_manage_club(b.club_id) then raise exception 'NOT_FOUND'; end if;
  select status into v_status from public.matches where id = b.match_id;
  if p_action = 'HIDE' and b.state <> 'HIDDEN' then
    update public.supporter_broadcasts set state = 'HIDDEN', result_state = 'NONE', result = null,
      ended_at = coalesce(ended_at, now()) where id = p_id;
    v_log := 'SUPPORTER_HIDDEN';
  elsif p_action = 'SHOW' and b.state = 'HIDDEN' then
    if exists (select 1 from public.supporter_blocks k where k.club_id = b.club_id and k.user_id = b.owner_id) then
      raise exception 'BLOCKED';
    end if;
    begin
      if v_status = 'ENDED' then
        update public.supporter_broadcasts set state = 'ENDED', result_state = 'PENDING' where id = p_id;
      else
        update public.supporter_broadcasts set state = 'LIVE', ended_at = null where id = p_id;
      end if;
    exception when unique_violation then raise exception 'TEAM_BUSY';
    end;
    v_log := 'SUPPORTER_SHOWN';
  elsif p_action = 'PUBLISH' and b.state = 'ENDED' and b.result_state in ('PENDING', 'IGNORED') then
    update public.supporter_broadcasts set result_state = 'PUBLISHED',
      result = r.s || jsonb_build_object('opponent', coalesce(public.supporter_opponent(b.match_id), 'Adversaire'),
        'won', (r.s ->> 'setsA')::int > (r.s ->> 'setsB')::int)
      from (select public.supporter_sets(b.match_id) as s) r where id = p_id;
    v_log := 'SUPPORTER_PUBLISHED';
  elsif p_action = 'IGNORE' and b.state = 'ENDED' and b.result_state in ('PENDING', 'PUBLISHED') then
    update public.supporter_broadcasts set result_state = 'IGNORED', result = null where id = p_id;
    v_log := 'SUPPORTER_IGNORED';
  else
    raise exception 'INVALID_REQUEST';
  end if;
  select t.name || ' – ' || coalesce(public.supporter_opponent(b.match_id), 'Adversaire') into v_label
    from public.club_teams t where t.id = b.team_id;
  perform public.write_publication_log(b.club_id, null, v_label, v_log, null, null);
end $$;

-- Blocks an account for this club (its live is hidden at once) or lifts the block. Only an account that shared a live
-- with this club: any other id is NOT_FOUND, so that the function says nothing of the other accounts.
create function public.block_supporter(p_club uuid, p_user uuid, p_blocked boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  if p_blocked is null then raise exception 'INVALID_REQUEST'; end if;
  if not exists (select 1 from public.supporter_broadcasts where club_id = p_club and owner_id = p_user)
     and not exists (select 1 from public.supporter_blocks where club_id = p_club and user_id = p_user) then
    raise exception 'NOT_FOUND';
  end if;
  if p_blocked then
    insert into public.supporter_blocks (club_id, user_id) values (p_club, p_user) on conflict do nothing;
    if not found then return; end if;
    update public.supporter_broadcasts set state = 'HIDDEN', ended_at = now() where club_id = p_club and owner_id = p_user and state = 'LIVE';
  else
    delete from public.supporter_blocks where club_id = p_club and user_id = p_user;
    if not found then return; end if;
  end if;
  perform public.write_publication_log(p_club, null, 'Un particulier',
    case when p_blocked then 'SUPPORTER_BLOCKED' else 'SUPPORTER_UNBLOCKED' end, null, null);
end $$;

-- ------------------------------------------------------------------------------------ the public pages

create or replace function public.club_directory() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('clubId', c.id, 'name', c.name, 'city', c.city,
      'publicTeams', (select count(*) from public.club_teams t where t.club_id = c.id and t.is_public),
      'live', coalesce((select jsonb_agg(l.j order by l.official desc, l.at desc) from (
          select true as official, m.created_at as at, jsonb_build_object('matchId', m.id, 'title', m.title, 'team', t.name,
            'score', public.match_score(m.id), 'certified', true) as j
          from public.matches m join public.club_teams t on t.id = m.team_id and t.is_public
          where t.club_id = c.id and m.status = 'LIVE' and public.follows_team(t.id)
          union all
          select false, now(), public.supporter_live(t.id) || jsonb_build_object('team', t.name)
          from public.club_teams t where t.club_id = c.id and t.is_public and public.follows_team(t.id)
            and public.supporter_live(t.id) is not null) l), '[]'::jsonb)) order by lower(c.name)), '[]'::jsonb)
  from public.clubs c where c.listed and c.kind = 'CLUB'
$$;

create or replace function public.club_public_page(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_club public.clubs%rowtype; v_user uuid := public.current_account(); v_upcoming jsonb;
begin
  select * into v_club from public.clubs where id = p_club and listed and kind = 'CLUB';
  if not found then raise exception 'NOT_FOUND'; end if;
  select coalesce(jsonb_agg(x.j order by x.starts_at), '[]'::jsonb) into v_upcoming from (
    select p.starts_at, jsonb_build_object('id', p.id, 'teamId', t.id, 'team', t.name, 'startsAt', p.starts_at,
      'timezone', p.timezone, 'opponent', p.opponent, 'home', p.home, 'venue', p.venue, 'competition', p.competition,
      'status', p.status, 'timeTbc', p.time_tbc, 'official', p.source_id is not null) as j
    from public.planned_matches p join public.club_teams t on t.id = p.team_id and t.is_public
      left join public.official_sources s on s.id = p.source_id
    where p.club_id = v_club.id and p.starts_at > now() - interval '3 hours' and p.starts_at < now() + interval '60 days'
      and public.follows_team(t.id)
      and (p.source_id is null or s.state = 'VERIFIED')
      and (p.match_id is null or exists (select 1 from public.matches m where m.id = p.match_id and m.status <> 'ENDED'))
    order by p.starts_at limit 12) x;
  return jsonb_build_object('clubId', v_club.id, 'slug', v_club.slug, 'name', v_club.name, 'city', v_club.city,
    'logo', v_club.logo_path, 'fullName', v_club.full_name, 'website', v_club.website,
    'matchesLocked', not exists (select 1 from public.club_teams t
                                 where t.club_id = v_club.id and t.is_public and public.follows_team(t.id)),
    'next', (select e from jsonb_array_elements(v_upcoming) e where e ->> 'status' <> 'CANCELLED' limit 1),
    'upcoming', v_upcoming,
    'results', coalesce((select jsonb_agg(r.j order by r.ended_at desc) from (
      select * from (
      select s.ended_at, jsonb_build_object('matchId', s.match_id, 'teamId', t.id, 'team', t.name, 'endedAt', s.ended_at,
        'opponent', s.opponent, 'setsA', s.sets_a, 'setsB', s.sets_b, 'sets', s.sets, 'won', s.sets_a > s.sets_b,
        'mvp', public.public_summary_mvp(s), 'certified', true) as j
      from public.match_summaries s join public.matches m on m.id = s.match_id
        join public.club_teams t on t.id = m.team_id and t.is_public
      where s.club_id = v_club.id and s.ended_at >= public.season_start() and s.state = 'PUBLISHED'
        and public.follows_team(t.id)
      union all
      select o.ended_at, o.j from public.official_results(v_club.id, null) o
      where public.follows_team((o.j ->> 'teamId')::uuid)
      union all
      select r.ended_at, r.j from public.supporter_results(v_club.id, null) r
      where public.follows_team((r.j ->> 'teamId')::uuid)) u
      order by u.ended_at desc limit 10) r), '[]'::jsonb),
    'teams', coalesce((
    select jsonb_agg(jsonb_build_object('id', t.id, 'slug', t.slug, 'name', t.name,
      'followed', v_user is not null and exists (select 1 from public.team_follows f where f.team_id = t.id and f.user_id = v_user),
      'locked', not public.follows_team(t.id),
      'live', case when public.follows_team(t.id) then
              coalesce((select jsonb_build_object('matchId', m.id, 'title', m.title, 'score', public.match_score(m.id),
                 'video', m.video is not null, 'certified', true)
               from public.matches m where m.team_id = t.id and m.status = 'LIVE' order by m.created_at desc limit 1),
               public.supporter_live(t.id)) end,
      'next', (select e from jsonb_array_elements(v_upcoming) e
               where e ->> 'teamId' = t.id::text and e ->> 'status' <> 'CANCELLED' limit 1),
      'standings', exists (select 1 from public.official_sources s where s.team_id = t.id and s.state = 'VERIFIED'))
      order by lower(t.name))
    from public.club_teams t where t.club_id = v_club.id and t.is_public), '[]'::jsonb));
end $$;

create or replace function public.team_public_results(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.club_teams t join public.clubs c on c.id = t.club_id and c.listed and c.kind = 'CLUB'
                 where t.id = p_team and t.is_public) then
    raise exception 'NOT_FOUND';
  end if;
  if not public.follows_team(p_team) then raise exception 'FOLLOW_REQUIRED'; end if;
  return coalesce((select jsonb_agg(x.j order by x.ended_at desc) from (
    select s.ended_at, jsonb_build_object('matchId', s.match_id, 'endedAt', s.ended_at, 'opponent', s.opponent,
        'home', p.home, 'competition', p.competition, 'setsA', s.sets_a, 'setsB', s.sets_b, 'sets', s.sets,
        'won', s.sets_a > s.sets_b, 'mvp', public.public_summary_mvp(s),
        'certified', true) as j
    from public.match_summaries s
    join public.matches m on m.id = s.match_id and m.team_id = p_team
    left join public.planned_matches p on p.match_id = s.match_id
    where s.ended_at >= public.season_start() and s.state = 'PUBLISHED'
    union all
    select o.ended_at, o.j from public.official_results(null, p_team) o
    union all
    select b.ended_at, b.j from public.supporter_results(null, p_team) b) x), '[]'::jsonb);
end $$;

create or replace function public.public_match(p_match_id uuid, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_match public.matches%rowtype;
begin
  select m.* into v_match from public.matches m
    join public.club_teams t on t.id = m.team_id and t.is_public
    join public.clubs c on c.id = t.club_id and c.listed and c.kind = 'CLUB'
    where m.id = p_match_id
      and (m.status = 'LIVE' or (m.status = 'ENDED' and exists (
        select 1 from public.match_events e
        where e.match_id = m.id and e.event_type = 'MATCH_ENDED' and e.received_at > now() - interval '30 minutes')));
  if not found then
    return public.supporter_public_match(p_match_id, p_after);  -- a supporter's live, else NOT_FOUND
  end if;
  if not public.follows_team(v_match.team_id) then raise exception 'FOLLOW_REQUIRED'; end if;
  return jsonb_build_object('matchId', v_match.id, 'title', v_match.title, 'status', v_match.status,
    'lastSequence', v_match.last_sequence, 'events', public.public_events(v_match.id, p_after), 'certified', true);
end $$;

-- The live matches of the library, for the followed teams.
create or replace function public.my_live_matches() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  return coalesce((
    select jsonb_agg(l.j order by l.official desc, l.at desc) from (
    select true as official, m.created_at as at, jsonb_build_object('matchId', m.id, 'title', m.title,
      'lastSequence', m.last_sequence, 'team', t.name, 'certified', true,
      'score', (select jsonb_build_object('set', a.payload -> 'set', 'a', a.payload -> 'scoreA', 'b', a.payload -> 'scoreB')
                from public.match_events a where a.match_id = m.id and a.event_type = 'ACTION_RECORDED'
                order by a.server_sequence desc limit 1)) as j
    from public.matches m
      join public.club_teams t on t.id = m.team_id and t.followable
      join public.team_follows f on f.team_id = t.id and f.user_id = v_user
      join public.club_subscriptions s on s.club_id = t.club_id and s.user_id = v_user
    where m.status = 'LIVE'
    union all
    select false, now(), public.supporter_live(t.id) || jsonb_build_object('team', t.name)
    from public.club_teams t
      join public.team_follows f on f.team_id = t.id and f.user_id = v_user
      join public.club_subscriptions s on s.club_id = t.club_id and s.user_id = v_user
    where public.supporter_live(t.id) is not null) l), '[]'::jsonb);
end $$;

create or replace function public.supporter_match(p_match_id uuid, p_after bigint default 0) returns jsonb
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
  if not found then
    return public.supporter_public_match(p_match_id, p_after);  -- a supporter's live, else NOT_FOUND
  end if;
  return jsonb_build_object('matchId', v_match.id, 'title', v_match.title, 'status', v_match.status,
    'lastSequence', v_match.last_sequence, 'events', public.public_events(v_match.id, p_after), 'certified', true) || public.video_of(v_match);
end $$;

-- ------------------------------------------------------------------------------------ rights

revoke all on function public.small_number(text), public.supporter_opponent(uuid),
  public.supporter_title(public.supporter_broadcasts), public.supporter_score(uuid), public.supporter_sets(uuid),
  public.supporter_events(public.supporter_broadcasts, bigint), public.official_live(uuid), public.supporter_live(uuid),
  public.supporter_results(uuid, uuid), public.supporter_public_match(uuid, bigint),
  public.supporter_match_ended_trigger() from public, anon, authenticated;
revoke all on function public.supporter_broadcast_teams(), public.my_supporter_broadcast(uuid),
  public.start_supporter_broadcast(uuid, uuid), public.stop_supporter_broadcast(uuid),
  public.set_supporter_lives(uuid, boolean), public.club_supporter_broadcasts(uuid),
  public.moderate_supporter_broadcast(uuid, text), public.block_supporter(uuid, uuid, boolean) from public, anon;
grant execute on function public.supporter_broadcast_teams(), public.my_supporter_broadcast(uuid),
  public.start_supporter_broadcast(uuid, uuid), public.stop_supporter_broadcast(uuid),
  public.set_supporter_lives(uuid, boolean), public.club_supporter_broadcasts(uuid),
  public.moderate_supporter_broadcast(uuid, text), public.block_supporter(uuid, uuid, boolean) to authenticated;
