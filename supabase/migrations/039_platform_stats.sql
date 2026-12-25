-- 039: the « Statistiques » page of the platform (UI-ADMIN-49): for each of the last p_days days (Paris time), the
-- number of clubs (kind CLUB), players, accounts and matches that exist at the end of that day, counted from their
-- creation date. A deleted row also leaves the past days: the curves give today's rows by creation date, not a history.
-- One more day is returned before the period, so the console shows the gain over the period. Platform administrator only.

create function public.admin_platform_stats(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 366);
  v_today date := (now() at time zone 'Europe/Paris')::date;
begin
  if not public.is_platform_admin() then raise exception 'NOT_FOUND'; end if;
  return (
    with d as (select generate_series(v_today - v_days, v_today, interval '1 day')::date as day)
    select jsonb_build_object(
      'days', jsonb_agg(to_char(d.day, 'YYYY-MM-DD') order by d.day),
      'clubs', jsonb_agg((select count(*) from public.clubs c
          where c.kind = 'CLUB' and (c.created_at at time zone 'Europe/Paris')::date <= d.day) order by d.day),
      'players', jsonb_agg((select count(*) from public.players p join public.clubs c on c.id = p.club_id
          where c.kind = 'CLUB' and (p.created_at at time zone 'Europe/Paris')::date <= d.day) order by d.day),
      'accounts', jsonb_agg((select count(*) from auth.users u
          where (u.created_at at time zone 'Europe/Paris')::date <= d.day) order by d.day),
      'matches', jsonb_agg((select count(*) from public.matches m
          where (m.created_at at time zone 'Europe/Paris')::date <= d.day) order by d.day))
    from d);
end $$;

revoke execute on function public.admin_platform_stats(integer) from public, anon;
grant execute on function public.admin_platform_stats(integer) to authenticated;
