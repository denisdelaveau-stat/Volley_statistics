-- 046: the welcome page of a person who accepted an invitation (UI-ADMIN-65, product owner 2026-12-27). Needs 001 to 045.
-- invitation_welcome(club) tells a member what to welcome him with: the club (name, city), his role, his first name,
-- the person who invited him (name only, never an address) and, for a coach or a scorer, the names of his teams
-- (null for an administrator, who sees them all). Read only; only a member of a club (not a personal environment).

create function public.invitation_welcome(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := public.current_account(); v_role text; v_first text; v_by text;
begin
  if v_me is null then raise exception 'UNAUTHENTICATED'; end if;
  select m.role, m.first_name into v_role, v_first
    from public.club_members m join public.clubs c on c.id = m.club_id and c.kind = 'CLUB'
    where m.club_id = p_club and m.user_id = v_me;
  if v_role is null then raise exception 'NOT_FOUND'; end if;
  select nullif(btrim(coalesce(b.first_name, '') || ' ' || coalesce(b.last_name, '')), '') into v_by
    from public.club_invitations i
    join public.club_members b on b.club_id = i.club_id and b.user_id = i.created_by
    where i.club_id = p_club and i.used_by = v_me
    order by i.used_at desc limit 1;
  return (select jsonb_build_object('club', c.name, 'city', c.city, 'role', v_role, 'first_name', v_first, 'invited_by', v_by,
            'teams', case when v_role = 'ADMIN' then null
                          else coalesce((select jsonb_agg(t.name order by t.name)
                                         from public.club_staff_teams s join public.club_teams t on t.id = s.team_id
                                         where s.club_id = p_club and s.user_id = v_me), '[]'::jsonb) end)
          from public.clubs c where c.id = p_club);
end $$;

revoke execute on function public.invitation_welcome(uuid) from public, anon;
grant execute on function public.invitation_welcome(uuid) to authenticated;
