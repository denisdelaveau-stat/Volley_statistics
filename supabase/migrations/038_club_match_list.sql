-- 038: the « Matchs » page of the console (UI-ADMIN-48): the matches of a club with their team, state and result in one
-- read. For the administrators and the coaches of the club, and the platform administrator; a scorer has no console.
-- The result is the one of match_result (sets won by each side, from the last recorded score of each set).

create function public.club_match_list(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_member(p_club, array['ADMIN', 'COACH']) or public.is_platform_admin()) then raise exception 'NOT_FOUND'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id, 'title', m.title, 'status', m.status, 'created_at', m.created_at,
      'team', t.name, 'result', public.match_result(m.id)) order by m.created_at desc)
    from public.matches m left join public.club_teams t on t.id = m.team_id
    where m.club_id = p_club), '[]'::jsonb);
end $$;

revoke execute on function public.club_match_list(uuid) from public, anon;
grant execute on function public.club_match_list(uuid) to authenticated;
