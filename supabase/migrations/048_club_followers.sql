-- 048: the people who follow the club (product owner 2026-12-27: first name or display name and e-mail address, for the
-- administrator of the club only; the privacy page says so). Needs 001 to 047.
-- admin_club_followers(club) lists every account that follows the whole club or at least one of its teams: display name
-- (null when none), e-mail, since when, the whole club or the names of the teams. Read only.

create function public.admin_club_followers(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.can_manage_club(p_club) and exists (select 1 from public.clubs where id = p_club and kind = 'CLUB')) then
    raise exception 'NOT_FOUND';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('user_id', f.user_id, 'name', p.display_name, 'email', u.email, 'since', f.since,
                                        'all_teams', f.all_teams, 'teams', f.teams) order by f.since desc)
    from (
      select x.user_id, min(x.since) as since, bool_or(x.all_teams) as all_teams,
             coalesce(jsonb_agg(distinct x.team) filter (where x.team is not null), '[]'::jsonb) as teams
      from (
        select s.user_id, s.created_at as since, s.all_teams, null::text as team
          from public.club_subscriptions s where s.club_id = p_club
        union all
        select tf.user_id, tf.created_at, false, t.name
          from public.team_follows tf join public.club_teams t on t.id = tf.team_id where t.club_id = p_club
      ) x group by x.user_id
    ) f
    join auth.users u on u.id = f.user_id
    left join public.profiles p on p.id = f.user_id), '[]'::jsonb);
end $$;

revoke execute on function public.admin_club_followers(uuid) from public, anon;
grant execute on function public.admin_club_followers(uuid) to authenticated;
