-- 033: the public page of a listed club tells, for each team playing live, whether the match has a video channel
-- (« video »: true or false only, never the channel; the match page opens the player). Used by the tab « En direct »
-- of the club page (UI-SPECTATOR-26). Additive: one function replaced, one key added to the « live » object.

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
    'logo', v_club.logo_path, 'fullName', v_club.full_name, 'website', v_club.website,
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
      'live', (select jsonb_build_object('matchId', m.id, 'title', m.title, 'score', public.match_score(m.id),
                 'video', m.video is not null)
               from public.matches m where m.team_id = t.id and m.status = 'LIVE' order by m.created_at desc limit 1),
      'next', (select e from jsonb_array_elements(v_upcoming) e
               where e ->> 'teamId' = t.id::text and e ->> 'status' <> 'CANCELLED' limit 1),
      'standings', exists (select 1 from public.official_sources s where s.team_id = t.id and s.state = 'VERIFIED'))
      order by lower(t.name))
    from public.club_teams t where t.club_id = v_club.id and t.is_public), '[]'::jsonb));
end $$;
