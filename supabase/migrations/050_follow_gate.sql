-- 050: the matches of a public club are shown only to the account that follows the club or the team (product owner,
-- 2026-12-29, variant A « une carte Suivre pour voir les matchs »). The directory, the list of the public clubs and of
-- their public teams stay open to everyone; the live matches, the matches to come and the results of a team are
-- returned only when the signed-in account follows that team (following a club follows all its public teams, 025).
-- A share link (shared_match, shared_club_live) is not touched: the link is the invitation.
-- Needs 001 to 049. Replaces club_directory, club_public_page, team_public_results and public_match.

-- Whether the signed-in account follows the team. Internal: the public functions below run as their owner.
create function public.follows_team(p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.current_account() is not null and exists (
    select 1 from public.team_follows f where f.team_id = p_team and f.user_id = public.current_account())
$$;
revoke all on function public.follows_team(uuid) from public, anon, authenticated;

-- The live matches of the directory: only those of the teams the account follows.
create or replace function public.club_directory() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('clubId', c.id, 'name', c.name, 'city', c.city,
      'publicTeams', (select count(*) from public.club_teams t where t.club_id = c.id and t.is_public),
      'live', coalesce((select jsonb_agg(jsonb_build_object('matchId', m.id, 'title', m.title, 'team', t.name,
            'score', public.match_score(m.id)) order by m.created_at desc)
          from public.matches m join public.club_teams t on t.id = m.team_id and t.is_public
          where t.club_id = c.id and m.status = 'LIVE' and public.follows_team(t.id)), '[]'::jsonb)) order by lower(c.name)), '[]'::jsonb)
  from public.clubs c where c.listed and c.kind = 'CLUB'
$$;

-- The page of a club: its teams stay listed; « live », « next », « upcoming » and « results » only for the followed
-- teams; « locked » on a team and « matchesLocked » on the page tell the screen to show the card « Suivre ».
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
        'mvp', public.public_summary_mvp(s)) as j
      from public.match_summaries s join public.matches m on m.id = s.match_id
        join public.club_teams t on t.id = m.team_id and t.is_public
      where s.club_id = v_club.id and s.ended_at >= public.season_start() and s.state = 'PUBLISHED'
        and public.follows_team(t.id)
      union all
      select o.ended_at, o.j from public.official_results(v_club.id, null) o
      where public.follows_team((o.j ->> 'teamId')::uuid)) u
      order by u.ended_at desc limit 10) r), '[]'::jsonb),
    'teams', coalesce((
    select jsonb_agg(jsonb_build_object('id', t.id, 'slug', t.slug, 'name', t.name,
      'followed', v_user is not null and exists (select 1 from public.team_follows f where f.team_id = t.id and f.user_id = v_user),
      'locked', not public.follows_team(t.id),
      'live', case when public.follows_team(t.id) then
              (select jsonb_build_object('matchId', m.id, 'title', m.title, 'score', public.match_score(m.id),
                 'video', m.video is not null)
               from public.matches m where m.team_id = t.id and m.status = 'LIVE' order by m.created_at desc limit 1) end,
      'next', (select e from jsonb_array_elements(v_upcoming) e
               where e ->> 'teamId' = t.id::text and e ->> 'status' <> 'CANCELLED' limit 1),
      'standings', exists (select 1 from public.official_sources s where s.team_id = t.id and s.state = 'VERIFIED'))
      order by lower(t.name))
    from public.club_teams t where t.club_id = v_club.id and t.is_public), '[]'::jsonb));
end $$;

-- The results of a team: FOLLOW_REQUIRED for an account that does not follow it (the screen shows the card « Suivre »).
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
        'won', s.sets_a > s.sets_b, 'mvp', public.public_summary_mvp(s)) as j
    from public.match_summaries s
    join public.matches m on m.id = s.match_id and m.team_id = p_team
    left join public.planned_matches p on p.match_id = s.match_id
    where s.ended_at >= public.season_start() and s.state = 'PUBLISHED'
    union all
    select o.ended_at, o.j from public.official_results(null, p_team) o) x), '[]'::jsonb);
end $$;

-- A public match opened by its id (live, or ended less than 30 minutes ago): only for an account that follows its team.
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
  if not found then raise exception 'NOT_FOUND'; end if;
  if not public.follows_team(v_match.team_id) then raise exception 'FOLLOW_REQUIRED'; end if;
  return jsonb_build_object('matchId', v_match.id, 'title', v_match.title, 'status', v_match.status,
    'lastSequence', v_match.last_sequence, 'events', public.public_events(v_match.id, p_after));
end $$;
