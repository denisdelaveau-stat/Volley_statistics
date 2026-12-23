-- 027: the official FFVolley calendar and standings (docs/specs/SYS-OFFICIAL.md; decisions D1–D8 of the product owner,
-- 2026-12-23; standings board « feuille imprimée punaisée », variant B).
-- The administrator of a club pastes the address of the official calendar page of a team in the console. A server job
-- (supabase/official-sync.mjs, never the browser) reads the page, proposes the teams of the pool, the administrator
-- confirms which one is the club team, then the job imports the matches of that team into planned_matches (one row per
-- official code, never deleted when a match is missing once) and keeps a snapshot of the standings in the official
-- order. Referees and players of the federation page are never stored (D8). Nothing is public before the confirmation.
-- The job is switched off until the FFVB gives its written consent (SYS-OFFICIAL-01).
-- Additive: two tables (no grant to the accounts: everything goes through functions), three columns of planned_matches,
-- functions; club_public_page replaced with the same signature (two keys more per match to come).

create table public.official_sources (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  team_id uuid not null unique references public.club_teams (id) on delete cascade,
  url text not null check (char_length(url) <= 2048
    and url ~ '^https://www\.ffvbbeach\.org/ffvbapp/resu/vbspo_calendrier\.php\?'),
  season text not null check (season ~ '^\d{4}/\d{4}$'),
  pool text not null check (pool ~ '^[A-Z0-9]{1,8}$'),
  -- PENDING: waiting for the first reading; TO_CONFIRM: the teams of the pool are known, the administrator chooses;
  -- VERIFIED: imported; ERROR: the first reading failed.
  state text not null default 'PENDING' check (state in ('PENDING', 'TO_CONFIRM', 'VERIFIED', 'ERROR')),
  preview jsonb,                       -- { poolLabel, teams: [names] } from the last reading
  official_team_name text check (official_team_name is null or char_length(official_team_name) <= 120),
  pool_label text check (pool_label is null or char_length(pool_label) <= 160),
  sync_requested_at timestamptz,
  last_sync_at timestamptz,
  last_success_at timestamptz,
  last_error text check (last_error is null or char_length(last_error) <= 60),
  created_by uuid default public.current_account(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index official_sources_club on public.official_sources (club_id);
alter table public.official_sources enable row level security;
revoke all on public.official_sources from public, anon, authenticated;

create table public.official_standings (
  source_id uuid not null references public.official_sources (id) on delete cascade,
  position int not null check (position between 1 and 40),
  team_name text not null check (char_length(team_name) between 1 and 120),
  points int, played int, won int, lost int,
  retrieved_at timestamptz not null default now(),
  primary key (source_id, position)
);
alter table public.official_standings enable row level security;
revoke all on public.official_standings from public, anon, authenticated;

alter table public.planned_matches add column source_id uuid references public.official_sources (id) on delete set null;
alter table public.planned_matches add column official_code text check (official_code is null or official_code ~ '^[A-Z0-9]{2,6}[AR]\d{3}$');
alter table public.planned_matches add column time_tbc boolean not null default false;
-- The score in sets of a played official match, as read on the federation page (SYS-OFFICIAL-15): shown in the results
-- of the team when the match was not captured in the app.
alter table public.planned_matches add column official_sets_for smallint check (official_sets_for between 0 and 5);
alter table public.planned_matches add column official_sets_against smallint check (official_sets_against between 0 and 5);
create unique index planned_matches_official on public.planned_matches (source_id, official_code) where source_id is not null;

create function public.official_source_json(s public.official_sources) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'teamId', s.team_id,
    'team', (select name from public.club_teams where id = s.team_id), 'url', s.url, 'season', s.season, 'pool', s.pool,
    'state', s.state, 'teams', coalesce(s.preview -> 'teams', '[]'::jsonb),
    'poolLabel', coalesce(s.pool_label, s.preview ->> 'poolLabel'), 'officialTeam', s.official_team_name,
    'requestedAt', s.sync_requested_at, 'lastSyncAt', s.last_sync_at, 'lastSuccessAt', s.last_success_at,
    'error', s.last_error,
    'matches', (select count(*) from public.planned_matches p where p.source_id = s.id),
    'standings', (select count(*) from public.official_standings o where o.source_id = s.id))
$$;

-- ------------------------------------------------------------------------------------------- the console

-- Adds or replaces the official page of a team (the address checked by the console with VolleyFfv.checkUrl and again
-- here); a new address starts again from PENDING and asks for a reading. Returns the source.
create function public.save_official_source(p_team uuid, p_url text, p_season text, p_pool text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_src public.official_sources;
  v_url text := btrim(coalesce(p_url, ''));
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  if char_length(v_url) > 2048 or v_url !~ '^https://www\.ffvbbeach\.org/ffvbapp/resu/vbspo_calendrier\.php\?'
     or coalesce(p_season, '') !~ '^\d{4}/\d{4}$' or coalesce(p_pool, '') !~ '^[A-Z0-9]{1,8}$' then
    raise exception 'INVALID_REQUEST';
  end if;
  insert into public.official_sources as o (club_id, team_id, url, season, pool, sync_requested_at)
  values (v_club, p_team, v_url, p_season, p_pool, now())
  on conflict (team_id) do update set
    url = excluded.url, season = excluded.season, pool = excluded.pool,
    state = case when o.url = excluded.url then o.state else 'PENDING' end,
    preview = case when o.url = excluded.url then o.preview end,
    official_team_name = case when o.url = excluded.url then o.official_team_name end,
    sync_requested_at = now(), updated_at = now()
  returning * into v_src;
  if v_src.state = 'PENDING' then
    delete from public.official_standings where source_id = v_src.id;
  end if;
  return public.official_source_json(v_src);
end $$;

-- Removes the official page of a team: the standings go, the imported matches stay as ordinary planned matches.
create function public.remove_official_source(p_team uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  update public.planned_matches set official_code = null, time_tbc = false, official_sets_for = null,
    official_sets_against = null, updated_at = now()
  where source_id in (select id from public.official_sources where team_id = p_team);
  delete from public.official_sources where team_id = p_team;
end $$;

-- The administrator says which team of the pool is the club team (a name read on the page): the import can start.
create function public.confirm_official_team(p_team uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_src public.official_sources;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  select * into v_src from public.official_sources where team_id = p_team;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_src.state not in ('TO_CONFIRM', 'VERIFIED')
     or not coalesce(v_src.preview -> 'teams', '[]'::jsonb) ? coalesce(p_name, '') then
    raise exception 'INVALID_REQUEST';
  end if;
  update public.official_sources set official_team_name = p_name, state = 'VERIFIED', sync_requested_at = now(),
    updated_at = now()
  where id = v_src.id returning * into v_src;
  return public.official_source_json(v_src);
end $$;

-- « Mettre à jour » (D4): once every 10 minutes at most.
create function public.request_official_sync(p_team uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_src public.official_sources;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  select * into v_src from public.official_sources where team_id = p_team;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_src.sync_requested_at > now() - interval '10 minutes' or v_src.last_sync_at > now() - interval '10 minutes' then
    raise exception 'TOO_SOON';
  end if;
  update public.official_sources set sync_requested_at = now(), updated_at = now() where id = v_src.id
  returning * into v_src;
  return public.official_source_json(v_src);
end $$;

create function public.club_official_sources(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  return (select coalesce(jsonb_agg(public.official_source_json(s) order by s.created_at), '[]'::jsonb)
          from public.official_sources s where s.club_id = p_club);
end $$;

-- ------------------------------------------------------------------------------------- the sync job only
-- (no grant: run by the database owner from supabase/official-sync.mjs)

-- The sources to read now: asked for, or not read for 20 hours (once a day, D4).
create function public.official_sources_due() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'url', s.url, 'state', s.state,
    'officialTeam', s.official_team_name) order by s.sync_requested_at nulls last), '[]'::jsonb)
  from public.official_sources s
  where s.sync_requested_at is not null or s.last_sync_at is null or s.last_sync_at < now() - interval '20 hours'
$$;

-- A reading of a page not confirmed yet: the teams of the pool for the administrator to choose.
create function public.official_record_preview(p_source uuid, p_pool_label text, p_teams jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(p_teams) <> 'array' or jsonb_array_length(p_teams) > 40 then raise exception 'INVALID_REQUEST'; end if;
  update public.official_sources set
    preview = jsonb_build_object('poolLabel', left(p_pool_label, 160), 'teams', p_teams),
    pool_label = left(p_pool_label, 160),
    state = case when state in ('PENDING', 'ERROR') then 'TO_CONFIRM' else state end,
    sync_requested_at = null, last_sync_at = now(), last_success_at = now(), last_error = null, updated_at = now()
  where id = p_source;
end $$;

-- A reading of a confirmed page: the matches of the team (by official code; a match missing this time is kept) and the
-- standings (replaced, official order kept). A match already captured keeps its link and is not changed.
create function public.official_apply(p_source uuid, p_pool_label text, p_teams jsonb, p_fixtures jsonb, p_standings jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_src public.official_sources; f jsonb; v_added int := 0; v_changed int := 0; v_starts timestamptz;
  v_status text; v_competition text; v_comp text; v_for smallint; v_against smallint;
begin
  select * into v_src from public.official_sources where id = p_source for update;
  if not found or v_src.state <> 'VERIFIED' then raise exception 'NOT_FOUND'; end if;
  if jsonb_typeof(p_fixtures) <> 'array' or jsonb_typeof(p_standings) <> 'array'
     or jsonb_array_length(p_fixtures) > 200 or jsonb_array_length(p_standings) > 40 then
    raise exception 'INVALID_REQUEST';
  end if;
  v_competition := left(coalesce(nullif(btrim(p_pool_label), ''), v_src.pool), 80);
  for f in select * from jsonb_array_elements(p_fixtures) loop
    v_starts := ((f ->> 'date') || ' ' || coalesce(f ->> 'time', '00:00'))::timestamp at time zone 'Europe/Paris';
    v_status := case f ->> 'status' when 'POSTPONED' then 'POSTPONED' when 'CANCELLED' then 'CANCELLED' else 'SCHEDULED' end;
    -- The short name of the pool given by the reader (« Pré-Nationale M · Poule A », SYS-OFFICIAL-13), else the label.
    v_comp := left(coalesce(nullif(btrim(f ->> 'competition'), ''), v_competition), 80);
    v_for := case when f ->> 'status' = 'PLAYED' and (f ->> 'setsFor') ~ '^[0-5]$' and (f ->> 'setsAgainst') ~ '^[0-5]$'
                  then (f ->> 'setsFor')::smallint end;
    v_against := case when v_for is not null then (f ->> 'setsAgainst')::smallint end;
    update public.planned_matches set starts_at = v_starts, opponent = left(f ->> 'opponent', 80),
      home = (f ->> 'home')::boolean, venue = coalesce(left(f ->> 'venue', 120), venue), competition = v_comp,
      status = v_status, time_tbc = coalesce((f ->> 'timeTbc')::boolean, false),
      official_sets_for = v_for, official_sets_against = v_against, updated_at = now()
    where source_id = p_source and official_code = f ->> 'code' and match_id is null
      and (starts_at, opponent, home, coalesce(venue, ''), coalesce(competition, ''), status, time_tbc,
           official_sets_for, official_sets_against) is distinct from
          (v_starts, left(f ->> 'opponent', 80), (f ->> 'home')::boolean, coalesce(left(f ->> 'venue', 120), venue, ''),
           v_comp, v_status, coalesce((f ->> 'timeTbc')::boolean, false), v_for, v_against);
    if found then v_changed := v_changed + 1; end if;
    if not exists (select 1 from public.planned_matches where source_id = p_source and official_code = f ->> 'code') then
      insert into public.planned_matches (club_id, team_id, starts_at, opponent, home, venue, competition, status,
        source_id, official_code, time_tbc, official_sets_for, official_sets_against, created_by)
      values (v_src.club_id, v_src.team_id, v_starts, left(f ->> 'opponent', 80), (f ->> 'home')::boolean,
        left(f ->> 'venue', 120), v_comp, v_status, p_source, f ->> 'code',
        coalesce((f ->> 'timeTbc')::boolean, false), v_for, v_against, null);
      v_added := v_added + 1;
    end if;
  end loop;
  if jsonb_array_length(p_standings) > 0 then
    delete from public.official_standings where source_id = p_source;
    insert into public.official_standings (source_id, position, team_name, points, played, won, lost)
    select p_source, (s ->> 'position')::int, left(s ->> 'team', 120), (s ->> 'points')::int, (s ->> 'played')::int,
      (s ->> 'won')::int, (s ->> 'lost')::int
    from jsonb_array_elements(p_standings) s;
  end if;
  update public.official_sources set
    preview = jsonb_build_object('poolLabel', left(p_pool_label, 160), 'teams', coalesce(p_teams, '[]'::jsonb)),
    pool_label = left(p_pool_label, 160), sync_requested_at = null, last_sync_at = now(), last_success_at = now(),
    last_error = null, updated_at = now()
  where id = p_source;
  return jsonb_build_object('added', v_added, 'changed', v_changed);
end $$;

-- A failed reading: the code only (never the page text); a first reading that fails puts the source in ERROR.
create function public.official_record_error(p_source uuid, p_error text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.official_sources set last_error = left(p_error, 60), last_sync_at = now(), sync_requested_at = null,
    state = case when state = 'PENDING' then 'ERROR' else state end, updated_at = now()
  where id = p_source;
end $$;

-- ----------------------------------------------------------------------------------------------- public

-- The standings of a public team of a listed club, when its official page is confirmed; null otherwise (« Classement
-- indisponible », never invented ranks). Every row, in the official order; the club team marked.
create function public.team_public_standings(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_src public.official_sources;
begin
  select s.* into v_src from public.official_sources s
    join public.club_teams t on t.id = s.team_id and t.is_public
    join public.clubs c on c.id = s.club_id and c.listed and c.kind = 'CLUB'
  where s.team_id = p_team and s.state = 'VERIFIED';
  if not found or not exists (select 1 from public.official_standings where source_id = v_src.id) then return null; end if;
  return jsonb_build_object('poolLabel', v_src.pool_label, 'season', v_src.season, 'source', 'FFVolley',
    'retrievedAt', (select max(retrieved_at) from public.official_standings where source_id = v_src.id),
    'stale', v_src.last_success_at < now() - interval '3 days',
    'url', v_src.url,
    'rows', (select jsonb_agg(jsonb_build_object('position', o.position, 'team', o.team_name, 'points', o.points,
               'played', o.played, 'won', o.won, 'lost', o.lost,
               'me', lower(o.team_name) = lower(v_src.official_team_name)) order by o.position)
             from public.official_standings o where o.source_id = v_src.id));
end $$;

-- The official results of the season (SYS-OFFICIAL-15): the played official matches of the public teams of a club (or
-- of one team) with their score in sets, when the match was not captured in the app (no link, and no published result of
-- the same team on the same day). No sets detail nor MVP: the federation page does not give them.
create function public.official_results(p_club uuid, p_team uuid) returns table (ended_at timestamptz, j jsonb)
language sql stable security definer set search_path = '' as $$
  select p.starts_at, jsonb_build_object('matchId', null, 'official', true, 'teamId', t.id, 'team', t.name,
      'endedAt', p.starts_at, 'opponent', p.opponent, 'home', p.home, 'competition', p.competition,
      'setsA', p.official_sets_for, 'setsB', p.official_sets_against, 'sets', '[]'::jsonb,
      'won', p.official_sets_for > p.official_sets_against, 'mvp', null)
  from public.planned_matches p
    join public.official_sources s on s.id = p.source_id and s.state = 'VERIFIED'
    join public.club_teams t on t.id = p.team_id and t.is_public
  where (p_club is null or p.club_id = p_club) and (p_team is null or p.team_id = p_team)
    and p.official_sets_for is not null and p.match_id is null and p.starts_at >= public.season_start()
    and not exists (select 1 from public.match_summaries ms join public.matches m on m.id = ms.match_id
                    where m.team_id = p.team_id and ms.state = 'PUBLISHED'
                      and (ms.ended_at at time zone 'Europe/Paris')::date = (p.starts_at at time zone 'Europe/Paris')::date)
$$;

-- Same as 024, with the official results of the season mixed in, newest first (SYS-OFFICIAL-15).
create or replace function public.team_public_results(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.club_teams t join public.clubs c on c.id = t.club_id and c.listed and c.kind = 'CLUB'
                 where t.id = p_team and t.is_public) then
    raise exception 'NOT_FOUND';
  end if;
  return coalesce((select jsonb_agg(x.j order by x.ended_at desc) from (
    select s.ended_at, jsonb_build_object('matchId', s.match_id, 'endedAt', s.ended_at, 'opponent', s.opponent,
        'home', p.home, 'competition', p.competition, 'setsA', s.sets_a, 'setsB', s.sets_b, 'sets', s.sets,
        'won', s.sets_a > s.sets_b, 'mvp', public.public_summary_mvp(s)) as j
    from public.match_summaries s
    join public.matches m on m.id = s.match_id and m.team_id = p_team
    left join public.planned_matches p on p.match_id = s.match_id
    where s.ended_at >= public.season_start() and s.state = 'PUBLISHED'
    union all
    select o.ended_at, o.j from public.official_results(null, p_team) o) x), '[]'::jsonb);
end $$;

-- Same as 024, with « timeTbc » and « official » for each match to come, and the official results (SYS-OFFICIAL-15).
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
      and (p.source_id is null or s.state = 'VERIFIED')
      and (p.match_id is null or exists (select 1 from public.matches m where m.id = p.match_id and m.status <> 'ENDED'))
    order by p.starts_at limit 12) x;
  return jsonb_build_object('clubId', v_club.id, 'slug', v_club.slug, 'name', v_club.name, 'city', v_club.city,
    'logo', v_club.logo_path,
    'next', (select e from jsonb_array_elements(v_upcoming) e where e ->> 'status' <> 'CANCELLED' limit 1),
    'upcoming', v_upcoming,
    'results', coalesce((select jsonb_agg(r.j order by r.ended_at desc) from (
      select * from (
      select s.ended_at, jsonb_build_object('matchId', s.match_id, 'teamId', t.id, 'team', t.name, 'endedAt', s.ended_at,
        'opponent', s.opponent, 'setsA', s.sets_a, 'setsB', s.sets_b, 'sets', s.sets, 'won', s.sets_a > s.sets_b,
        'mvp', public.public_summary_mvp(s)) as j
      from public.match_summaries s join public.matches m on m.id = s.match_id
        join public.club_teams t on t.id = m.team_id and t.is_public
      where s.club_id = v_club.id and s.ended_at >= public.season_start() and s.state = 'PUBLISHED'
      union all
      select o.ended_at, o.j from public.official_results(v_club.id, null) o) u
      order by u.ended_at desc limit 10) r), '[]'::jsonb),
    'teams', coalesce((
    select jsonb_agg(jsonb_build_object('id', t.id, 'slug', t.slug, 'name', t.name,
      'followed', v_user is not null and exists (select 1 from public.team_follows f where f.team_id = t.id and f.user_id = v_user),
      'live', (select jsonb_build_object('matchId', m.id, 'title', m.title, 'score', public.match_score(m.id))
               from public.matches m where m.team_id = t.id and m.status = 'LIVE' order by m.created_at desc limit 1),
      'next', (select e from jsonb_array_elements(v_upcoming) e
               where e ->> 'teamId' = t.id::text and e ->> 'status' <> 'CANCELLED' limit 1),
      'standings', exists (select 1 from public.official_sources s where s.team_id = t.id and s.state = 'VERIFIED'))
      order by lower(t.name))
    from public.club_teams t where t.club_id = v_club.id and t.is_public), '[]'::jsonb));
end $$;

revoke execute on function public.official_source_json(public.official_sources) from public, anon, authenticated;
revoke execute on function public.save_official_source(uuid, text, text, text) from public, anon;
revoke execute on function public.remove_official_source(uuid) from public, anon;
revoke execute on function public.confirm_official_team(uuid, text) from public, anon;
revoke execute on function public.request_official_sync(uuid) from public, anon;
revoke execute on function public.club_official_sources(uuid) from public, anon;
revoke execute on function public.official_sources_due() from public, anon, authenticated;
revoke execute on function public.official_record_preview(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.official_apply(uuid, text, jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.official_record_error(uuid, text) from public, anon, authenticated;
revoke execute on function public.team_public_standings(uuid) from public;
revoke execute on function public.official_results(uuid, uuid) from public, anon, authenticated;
grant execute on function public.save_official_source(uuid, text, text, text) to authenticated;
grant execute on function public.remove_official_source(uuid) to authenticated;
grant execute on function public.confirm_official_team(uuid, text) to authenticated;
grant execute on function public.request_official_sync(uuid) to authenticated;
grant execute on function public.club_official_sources(uuid) to authenticated;
grant execute on function public.team_public_standings(uuid) to anon, authenticated;
