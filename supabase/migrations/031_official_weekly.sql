-- 031: the official FFVolley pages are read once a week, on Sunday evening (decision of the product owner, 2026-12-23),
-- and once when a page is linked (the first reading, run by hand from the workflow, gives real data).
-- A source is now due when asked for, never read, or not read for 6 days; the standings are « stale » after 8 days
-- (a week plus a day of margin) instead of 3, otherwise they would be flagged old most of the week.
-- Additive: two functions replaced, nothing changes in the tables.

create or replace function public.official_sources_due() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'url', s.url, 'state', s.state,
    'officialTeam', s.official_team_name) order by s.sync_requested_at nulls last), '[]'::jsonb)
  from public.official_sources s
  where s.sync_requested_at is not null or s.last_sync_at is null or s.last_sync_at < now() - interval '6 days'
$$;

create or replace function public.team_public_standings(p_team uuid) returns jsonb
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
    'stale', v_src.last_success_at < now() - interval '8 days',
    'url', v_src.url,
    'rows', (select jsonb_agg(jsonb_build_object('position', o.position, 'team', o.team_name, 'points', o.points,
               'played', o.played, 'won', o.won, 'lost', o.lost,
               'me', lower(o.team_name) = lower(v_src.official_team_name)) order by o.position)
             from public.official_standings o where o.source_id = v_src.id));
end $$;
