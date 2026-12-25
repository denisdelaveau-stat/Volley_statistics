-- 037: members and invitations of a club in the console (UI-ADMIN-46), and the page that accepts an invitation link
-- (UI-ADMIN-47).
-- admin_club_members: the administrator of the club (or the platform administrator) reads the members, with their
-- e-mail address and role, and the invitations not used, not revoked and not expired. The e-mail address of a member is
-- shown to the administrators of the club only (privacy page: the club knows who has a role in it).
-- invitation_info: what an invitation link gives before it is accepted (name of the club, role, state), read with the
-- secret token itself; it reveals nothing without the token.

create function public.admin_club_members(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := public.current_account();
begin
  if not (public.is_member(p_club, array['ADMIN']) or public.is_platform_admin()) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'email', u.email, 'role', m.role,
                                          'since', m.created_at, 'me', m.user_id = v_me)
                       order by case m.role when 'ADMIN' then 0 when 'COACH' then 1 else 2 end, lower(u.email))
      from public.club_members m join auth.users u on u.id = m.user_id
      where m.club_id = p_club), '[]'::jsonb),
    'invitations', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'role', i.role, 'created_at', i.created_at,
                                          'expires_at', i.expires_at) order by i.created_at desc)
      from public.club_invitations i
      where i.club_id = p_club and i.used_at is null and i.revoked_at is null and i.expires_at > now()), '[]'::jsonb));
end $$;

create function public.invitation_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_inv public.club_invitations%rowtype; v_name text;
begin
  select * into v_inv from public.club_invitations where token_hash = public.token_hash(coalesce(p_token, ''));
  if not found then raise exception 'NOT_FOUND'; end if;
  select name into v_name from public.clubs where id = v_inv.club_id;
  return jsonb_build_object('club', v_name, 'role', v_inv.role, 'state',
    case when v_inv.used_at is not null then 'USED'
         when v_inv.revoked_at is not null then 'REVOKED'
         when v_inv.expires_at <= now() then 'EXPIRED'
         else 'VALID' end);
end $$;

revoke execute on function public.admin_club_members(uuid) from public, anon;
grant execute on function public.admin_club_members(uuid) to authenticated;
revoke execute on function public.invitation_info(text) from public;
grant execute on function public.invitation_info(text) to anon, authenticated;
