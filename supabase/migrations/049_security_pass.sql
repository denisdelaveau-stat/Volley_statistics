-- 049: security pass of the audit of 2026-12-27 (lot G, Backlog/AUDIT-PLAN.md). Needs 001 to 048.
-- 1. register_match_team: a coach or a scorer only names the team of a match he sees (sees_match, 044). Before, the
--    coach of team T1 could move a match of team T2 into T1 and then read it (and the staff of T2 lost it).
-- 2. link_planned_match: the match linked to a planned match must be one the caller sees (same reason).
-- 3. set_member changes the role of a member only; it never adds an account to the staff. A person joins the staff
--    only by accepting an invitation sent to his address (042), as the product owner decided on 2026-12-27
--    (« que des e-mails avec confirmation »).
-- 4. The invitation of 002 without an address (create_invitation) is no longer callable, and an invitation without an
--    address is not accepted (WRONG_ACCOUNT): only the account of the invited address answers.
-- 5. The address of the account must be confirmed (auth.users.email_confirmed_at) to read, accept or refuse an
--    invitation, whatever the setting of e-mail confirmation of the project.

create or replace function public.register_match_team(p_match_id uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_team uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  select club_id into v_club from public.matches where id = p_match_id;
  if v_club is null or not public.is_member(v_club, array['SCORER', 'COACH', 'ADMIN'])
     or not public.sees_match(p_match_id) then raise exception 'NOT_FOUND'; end if;
  if length(v_name) not between 1 and 80 then raise exception 'INVALID_REQUEST'; end if;
  if public.can_manage_club(v_club) then
    insert into public.club_teams (club_id, name) values (v_club, v_name)
      on conflict (club_id, name) do update set name = excluded.name
      returning id into v_team;
  else
    select id into v_team from public.club_teams where club_id = v_club and name = v_name;
    if v_team is null or not public.sees_team(v_team) then raise exception 'TEAM_NOT_GIVEN'; end if;
  end if;
  update public.matches set team_id = v_team where id = p_match_id;
  perform public.queue_match_notification(p_match_id);
  return v_team;
end $$;

create or replace function public.link_planned_match(p_planned uuid, p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_team uuid;
begin
  select club_id, team_id into v_club, v_team from public.planned_matches where id = p_planned;
  if v_club is null or not (public.is_member(v_club, array['SCORER', 'COACH', 'ADMIN']) or public.is_platform_admin())
     or not public.sees_team(v_team)
     or not exists (select 1 from public.matches where id = p_match and club_id = v_club and public.sees_match(p_match)) then
    raise exception 'NOT_FOUND';
  end if;
  update public.planned_matches set match_id = p_match, updated_at = now()
  where id = p_planned and (match_id is null or match_id = p_match);
  if not found then raise exception 'ALREADY_LINKED'; end if;
end $$;

-- 045, a role change of a member only (NOT_FOUND for an account that is not in the staff).
create or replace function public.set_member(p_club uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then raise exception 'FORBIDDEN'; end if;
  if p_role not in ('ADMIN', 'COACH', 'SCORER') then raise exception 'INVALID_REQUEST'; end if;
  if not exists (select 1 from public.club_members where club_id = p_club and user_id = p_user) then
    raise exception 'NOT_FOUND';
  end if;
  if p_role <> 'ADMIN'
     and (select count(*) from public.club_members where club_id = p_club and role = 'ADMIN' and user_id <> p_user) = 0 then
    raise exception 'LAST_ADMIN';
  end if;
  if p_role <> 'ADMIN' and exists (select 1 from public.clubs where id = p_club and owner_id = p_user) then
    raise exception 'OWNER_PROTECTED';
  end if;
  update public.club_members set role = p_role where club_id = p_club and user_id = p_user;
end $$;

revoke execute on function public.create_invitation(uuid, text) from public, anon, authenticated;

-- 047, the confirmed address of the account, and never an invitation without an address.
create or replace function public.invitation_preview(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := public.current_account(); v_inv public.club_invitations%rowtype; v_email text; v_by text;
begin
  if v_me is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_inv from public.club_invitations
    where token_hash = public.token_hash(coalesce(p_token, '')) and used_at is null and revoked_at is null
      and declined_at is null and expires_at > now();
  if not found then raise exception 'NOT_FOUND'; end if;
  select lower(email) into v_email from auth.users where id = v_me and email_confirmed_at is not null;
  if v_inv.email is null or v_email is distinct from v_inv.email then raise exception 'WRONG_ACCOUNT'; end if;
  select nullif(btrim(coalesce(b.first_name, '') || ' ' || coalesce(b.last_name, '')), '') into v_by
    from public.club_members b where b.club_id = v_inv.club_id and b.user_id = v_inv.created_by;
  return (select jsonb_build_object('club', c.name, 'city', c.city, 'role', v_inv.role, 'first_name', v_inv.first_name,
            'invited_by', v_by,
            'teams', case when v_inv.role = 'ADMIN' then null
                          else coalesce((select jsonb_agg(t.name order by t.name) from public.club_teams t
                                         where t.club_id = v_inv.club_id and t.id = any(v_inv.team_ids)), '[]'::jsonb) end)
          from public.clubs c where c.id = v_inv.club_id);
end $$;

create or replace function public.decline_invitation(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_account(); v_inv public.club_invitations%rowtype; v_email text;
begin
  if v_me is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_inv from public.club_invitations
    where token_hash = public.token_hash(coalesce(p_token, '')) and used_at is null and revoked_at is null
      and declined_at is null and expires_at > now() for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select lower(email) into v_email from auth.users where id = v_me and email_confirmed_at is not null;
  if v_inv.email is null or v_email is distinct from v_inv.email then raise exception 'WRONG_ACCOUNT'; end if;
  update public.club_invitations set declined_at = now() where id = v_inv.id;
end $$;

create or replace function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_inv public.club_invitations%rowtype; v_email text;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_inv from public.club_invitations
    where token_hash = public.token_hash(coalesce(p_token, '')) and used_at is null and revoked_at is null and declined_at is null
      and expires_at > now() for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select lower(email) into v_email from auth.users where id = v_user and email_confirmed_at is not null;
  if v_inv.email is null or v_email is distinct from v_inv.email then raise exception 'WRONG_ACCOUNT'; end if;
  insert into public.club_members (club_id, user_id, role, first_name, last_name)
    values (v_inv.club_id, v_user, v_inv.role, v_inv.first_name, v_inv.last_name)
    on conflict (club_id, user_id) do update
      set role = case when excluded.role = 'ADMIN' then 'ADMIN' else public.club_members.role end,
          first_name = coalesce(public.club_members.first_name, excluded.first_name),
          last_name = coalesce(public.club_members.last_name, excluded.last_name);
  insert into public.club_staff_teams (club_id, user_id, team_id)
    select v_inv.club_id, v_user, unnest(public.club_team_ids(v_inv.club_id, v_inv.team_ids))
    on conflict do nothing;
  update public.club_invitations set used_by = v_user, used_at = now() where id = v_inv.id;
  return v_inv.club_id;
end $$;
