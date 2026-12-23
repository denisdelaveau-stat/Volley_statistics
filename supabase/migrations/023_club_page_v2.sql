-- 023: the club page v2 (public pages P4, TO_DO/PUBLIC-PAGES.md; variant C « le hall du club » chosen by the product
-- owner on 2026-12-22). Anyone reads, for a listed club: its logo (the file only, from the private bucket of 019), the
-- next match of its public teams, the matches to come (planned in the console, 020; postponed and cancelled marked),
-- the latest results of the season (021, MVP in public form) and the next match of each public team.
-- Nothing of a team by link or not followable, nothing of an unlisted club. The team photos stay private (their consent
-- covers the MVP card only).
-- Additive: one storage policy, one function; club_public_page replaced with the same signature.

-- Anyone downloads the logo of a listed club, and nothing else of the bucket.
create policy club_media_public_logo on storage.objects for select to anon, authenticated
  using (bucket_id = 'club-media' and exists (
    select 1 from public.clubs c where c.logo_path = storage.objects.name and c.listed and c.kind = 'CLUB'));

-- The start of the current season: 1 August, Paris time (the same rule as team_public_results, 021).
create function public.season_start() returns timestamptz
language sql stable set search_path = '' as $$
  select make_date(extract(year from (now() at time zone 'Europe/Paris'))::int
    - case when extract(month from (now() at time zone 'Europe/Paris')) < 8 then 1 else 0 end, 8, 1)::timestamp
    at time zone 'Europe/Paris'
$$;

-- Same as 022 (slugs, teams, live match), with the logo, the number of public teams, the next match of the club and of
-- each team, the matches to come (from 3 hours ago to 60 days ahead, 12 at most) and the last 10 results of the season.
create or replace function public.club_public_page(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_club public.clubs%rowtype; v_user uuid := public.current_account(); v_upcoming jsonb;
begin
  select * into v_club from public.clubs where id = p_club and listed and kind = 'CLUB';
  if not found then raise exception 'NOT_FOUND'; end if;
  select coalesce(jsonb_agg(x.j order by x.starts_at), '[]'::jsonb) into v_upcoming from (
    select p.starts_at, jsonb_build_object('id', p.id, 'teamId', t.id, 'team', t.name, 'startsAt', p.starts_at,
      'timezone', p.timezone, 'opponent', p.opponent, 'home', p.home, 'venue', p.venue, 'competition', p.competition,
      'status', p.status) as j
    from public.planned_matches p join public.club_teams t on t.id = p.team_id and t.is_public
    where p.club_id = v_club.id and p.starts_at > now() - interval '3 hours' and p.starts_at < now() + interval '60 days'
      and (p.match_id is null or exists (select 1 from public.matches m where m.id = p.match_id and m.status <> 'ENDED'))
    order by p.starts_at limit 12) x;
  return jsonb_build_object('clubId', v_club.id, 'slug', v_club.slug, 'name', v_club.name, 'city', v_club.city,
    'logo', v_club.logo_path,
    'next', (select e from jsonb_array_elements(v_upcoming) e where e ->> 'status' <> 'CANCELLED' limit 1),
    'upcoming', v_upcoming,
    'results', coalesce((select jsonb_agg(r.j order by r.ended_at desc) from (
      select s.ended_at, jsonb_build_object('matchId', s.match_id, 'teamId', t.id, 'team', t.name, 'endedAt', s.ended_at,
        'opponent', s.opponent, 'setsA', s.sets_a, 'setsB', s.sets_b, 'sets', s.sets, 'won', s.sets_a > s.sets_b,
        'mvp', s.mvp) as j
      from public.match_summaries s join public.matches m on m.id = s.match_id
        join public.club_teams t on t.id = m.team_id and t.is_public
      where s.club_id = v_club.id and s.ended_at >= public.season_start()
      order by s.ended_at desc limit 10) r), '[]'::jsonb),
    'teams', coalesce((
    select jsonb_agg(jsonb_build_object('id', t.id, 'slug', t.slug, 'name', t.name,
      'followed', v_user is not null and exists (select 1 from public.team_follows f where f.team_id = t.id and f.user_id = v_user),
      'live', (select jsonb_build_object('matchId', m.id, 'title', m.title, 'score', public.match_score(m.id))
               from public.matches m where m.team_id = t.id and m.status = 'LIVE' order by m.created_at desc limit 1),
      'next', (select e from jsonb_array_elements(v_upcoming) e
               where e ->> 'teamId' = t.id::text and e ->> 'status' <> 'CANCELLED' limit 1))
      order by lower(t.name))
    from public.club_teams t where t.club_id = v_club.id and t.is_public), '[]'::jsonb));
end $$;

revoke execute on function public.season_start() from public, anon, authenticated;
