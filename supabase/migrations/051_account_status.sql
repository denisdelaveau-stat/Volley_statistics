-- 051: the platform administrator sees whether the address of an account is confirmed, and deletes an account (product
-- owner, 2026-12-30: « je veux voir le statut, je veux également pouvoir supprimer des comptes si besoin »).
-- * admin_accounts() returns « confirmedAt »: null while the person has not opened the link of the e-mail.
-- * admin_delete_account(): same rules as delete_my_account (010), with two differences: a real club is never erased with
--   an account (the only administrator of a club is refused, alone or not: another one is named, or the club is deleted
--   first, 036), and neither one's own account nor the account of a platform administrator can be deleted here.
-- Needs 001 to 050. Replaces admin_accounts.

create or replace function public.admin_accounts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'NOT_FOUND'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', u.id, 'email', u.email, 'name', p.display_name, 'createdAt', u.created_at,
      'confirmedAt', u.email_confirmed_at,
      'lastSignIn', u.last_sign_in_at, 'canCreateClub', coalesce(p.can_create_club, false),
      'platform', exists (select 1 from public.platform_admins a where a.user_id = u.id),
      'roles', coalesce((select jsonb_agg(jsonb_build_object('clubId', c.id, 'club', c.name, 'role', m.role) order by c.name)
          from public.club_members m join public.clubs c on c.id = m.club_id
          where m.user_id = u.id and c.kind = 'CLUB'), '[]'::jsonb),
      'subscriptions', (select count(*) from public.club_subscriptions s where s.user_id = u.id),
      'follows', (select count(*) from public.team_follows f where f.user_id = u.id),
      'devices', (select count(*) from public.push_subscriptions d where d.user_id = u.id)
    ) order by u.created_at desc)
    from auth.users u left join public.profiles p on p.id = u.id
    where not coalesce(u.is_anonymous, false)), '[]'::jsonb);
end $$;

-- What the deletion of an account would do: the clubs that prevent it, the matches erased and the matches kept.
create function public.admin_account_deletion_preview(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'blockingClubs', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name)
      from public.clubs c join public.club_members me on me.club_id = c.id and me.user_id = p_user and me.role = 'ADMIN'
      where c.kind = 'CLUB' and not exists (
        select 1 from public.club_members a where a.club_id = c.id and a.role = 'ADMIN' and a.user_id <> p_user)), '[]'::jsonb),
    'erasedMatches', (select count(*) from public.matches m join public.clubs c on c.id = m.club_id
      where c.kind = 'PERSONAL' and c.created_by = p_user),
    'keptMatches', (select count(*) from public.matches m join public.clubs c on c.id = m.club_id
      where c.kind = 'CLUB' and m.owner_id = p_user));
end $$;

create function public.admin_delete_account(p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_preview jsonb;
begin
  v_preview := public.admin_account_deletion_preview(p_user);
  if p_user = public.current_account() or exists (select 1 from public.platform_admins where user_id = p_user) then
    raise exception 'PLATFORM_ACCOUNT';
  end if;
  if jsonb_array_length(v_preview -> 'blockingClubs') > 0 then raise exception 'ONLY_ADMIN'; end if;

  -- Its matches in a real club stay there: handed to an administrator of the club.
  update public.matches m set owner_id = (
      select a.user_id from public.club_members a
      where a.club_id = m.club_id and a.role = 'ADMIN' and a.user_id <> p_user order by a.created_at limit 1)
    where m.owner_id = p_user and exists (select 1 from public.clubs c where c.id = m.club_id and c.kind = 'CLUB');

  -- Its personal space goes with its matches (the events are append-only: same switch as delete_match).
  perform set_config('volleylive.deleting_match', 'on', true);
  delete from public.clubs where kind = 'PERSONAL' and created_by = p_user;
  perform set_config('volleylive.deleting_match', 'off', true);

  -- Its profile, roles, subscriptions, follows and devices go with it (on delete cascade).
  delete from auth.users where id = p_user;
  return v_preview;
end $$;

revoke all on function public.admin_account_deletion_preview(uuid), public.admin_delete_account(uuid)
  from public, anon, authenticated;
grant execute on function public.admin_account_deletion_preview(uuid), public.admin_delete_account(uuid) to authenticated;
