-- 042: the staff of a club (UI-ADMIN-57 to -59, product owner 2026-12-26). Needs 001 to 041.
-- * An administrator invites a person by first name, last name, e-mail address and role (Administrateur, Coach or
--   Marqueur). The invitation is accepted only by an account with that address; the person then joins the staff with
--   that name and role. A pending invitation can be sent again (a new link, the old one stops working) or cancelled.
-- * Rights: an administrator does everything (unchanged, can_manage_club). A coach reads the club and changes the
--   memberships of the players (team, position, number), never creates, renames or deletes a team or a player. A
--   scorer reads the club only. Every other admin_* function keeps can_manage_club.
-- Additive: columns, two helpers, functions replaced with the same signature, new functions.

alter table public.club_invitations
  add column first_name text check (char_length(first_name) between 1 and 60),
  add column last_name text check (char_length(last_name) between 1 and 60),
  add column email text check (email = lower(email) and char_length(email) <= 254);
alter table public.club_invitations drop constraint club_invitations_role_check;
alter table public.club_invitations add constraint club_invitations_role_check check (role in ('ADMIN', 'COACH', 'SCORER'));
alter table public.club_members
  add column first_name text check (char_length(first_name) between 1 and 60),
  add column last_name text check (char_length(last_name) between 1 and 60);

-- ---------------------------------------------------------------------------------------------- rights

-- Reads the console of the club: every member of its staff, and the platform administrator.
create function public.can_read_club(p_club uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_manage_club(p_club) or public.is_member(p_club, array['COACH', 'SCORER'])
$$;

-- Changes the memberships of the players (team, position, number): the administrators and the coaches.
create function public.can_edit_roster(p_club uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_manage_club(p_club) or public.is_member(p_club, array['COACH'])
$$;

-- The clubs of the console, with the role of the caller in each (ADMIN for the platform administrator).
create or replace function public.admin_clubs() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
           'role', case when public.can_manage_club(c.id) then 'ADMIN'
                        else (select m.role from public.club_members m
                              where m.club_id = c.id and m.user_id = public.current_account()) end)
         order by c.name), '[]'::jsonb)
  from public.clubs c
  where c.kind = 'CLUB' and public.can_read_club(c.id)
$$;

-- admin_club of 019, read by the whole staff.
create or replace function public.admin_club(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_name text; v_logo text;
begin
  select name, logo_path into v_name, v_logo from public.clubs where id = p_club and kind = 'CLUB';
  if v_name is null or not public.can_read_club(p_club) then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'club', jsonb_build_object('id', p_club, 'name', v_name, 'logo_path', v_logo),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'photo_path', t.photo_path,
                'photo_consent_at', t.photo_consent_at) order by t.name), '[]'::jsonb)
              from public.club_teams t where t.club_id = p_club),
    'players', (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', p.id, 'name', p.name, 'photo_path', p.photo_path, 'photo_consent_at', p.photo_consent_at,
                  'memberships', (select coalesce(jsonb_agg(jsonb_build_object('team_id', m.team_id, 'position', m.position, 'number', m.number) order by m.number), '[]'::jsonb)
                                  from public.team_memberships m where m.player_id = p.id)
                ) order by p.name), '[]'::jsonb)
                from public.players p where p.club_id = p_club));
end $$;

-- 008, with can_edit_roster: a coach moves a player to a team and sets his position and number.
create or replace function public.admin_set_membership(p_team uuid, p_player uuid, p_position text, p_number integer) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_pclub uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  select club_id into v_pclub from public.players where id = p_player;
  if v_club is null or v_pclub is null or v_club <> v_pclub or not public.can_edit_roster(v_club) then raise exception 'NOT_FOUND'; end if;
  if p_position not in ('oh', 'opp', 'mb', 'setter', 'libero') or p_number is null or p_number not between 0 and 99 then raise exception 'INVALID_REQUEST'; end if;
  if exists (select 1 from public.team_memberships where team_id = p_team and number = p_number and player_id <> p_player) then raise exception 'NUMBER_TAKEN'; end if;
  insert into public.team_memberships (team_id, player_id, position, number) values (p_team, p_player, p_position, p_number)
    on conflict (team_id, player_id) do update set position = excluded.position, number = excluded.number;
end $$;

create or replace function public.admin_remove_membership(p_team uuid, p_player uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_edit_roster(v_club) then raise exception 'NOT_FOUND'; end if;
  delete from public.team_memberships where team_id = p_team and player_id = p_player;
end $$;

-- ---------------------------------------------------------------------------------------------- invitations

-- The administrator invites a person: gives back the id of the invitation and its secret token (single use, 7 days).
-- A pending invitation to the same address in the club is cancelled first; a member with that address is refused.
create function public.create_staff_invitation(p_club uuid, p_role text, p_first_name text, p_last_name text, p_email text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_token text; v_id uuid; v_first text := btrim(coalesce(p_first_name, ''));
        v_last text := btrim(coalesce(p_last_name, '')); v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then raise exception 'FORBIDDEN'; end if;
  if p_role not in ('ADMIN', 'COACH', 'SCORER') or char_length(v_first) not between 1 and 60
     or char_length(v_last) not between 1 and 60 or char_length(v_email) > 254
     or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'INVALID_REQUEST';
  end if;
  if exists (select 1 from public.club_members m join auth.users u on u.id = m.user_id
             where m.club_id = p_club and lower(u.email) = v_email) then
    raise exception 'ALREADY_MEMBER';
  end if;
  update public.club_invitations set revoked_at = now()
    where club_id = p_club and email = v_email and used_at is null and revoked_at is null;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.club_invitations (club_id, role, token_hash, created_by, first_name, last_name, email)
    values (p_club, p_role, public.token_hash(v_token), public.current_account(), v_first, v_last, v_email)
    returning id into v_id;
  return jsonb_build_object('id', v_id, 'token', v_token);
end $$;

-- « Renvoyer l'e-mail » / « Copier le lien » of a pending invitation: a new token (the old link stops working) and 7
-- days again. Gives back the token and the address.
create function public.renew_staff_invitation(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_inv public.club_invitations%rowtype; v_token text;
begin
  select * into v_inv from public.club_invitations where id = p_id for update;
  if not found or not public.can_manage_club(v_inv.club_id) then raise exception 'NOT_FOUND'; end if;
  if v_inv.used_at is not null or v_inv.revoked_at is not null then raise exception 'NOT_FOUND'; end if;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  update public.club_invitations set token_hash = public.token_hash(v_token), expires_at = now() + interval '7 days'
    where id = p_id;
  return jsonb_build_object('id', p_id, 'token', v_token, 'email', v_inv.email);
end $$;

-- 002, with the address check and the name: an invitation with an address is accepted only by an account with that
-- address (WRONG_ACCOUNT otherwise). An existing member keeps his role, except that an invitation as administrator
-- promotes him; his name is filled when he had none.
create or replace function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_inv public.club_invitations%rowtype; v_email text;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_inv from public.club_invitations
    where token_hash = public.token_hash(coalesce(p_token, '')) and used_at is null and revoked_at is null
      and expires_at > now() for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select lower(email) into v_email from auth.users where id = v_user;
  if v_inv.email is not null and v_email is distinct from v_inv.email then raise exception 'WRONG_ACCOUNT'; end if;
  insert into public.club_members (club_id, user_id, role, first_name, last_name)
    values (v_inv.club_id, v_user, v_inv.role, v_inv.first_name, v_inv.last_name)
    on conflict (club_id, user_id) do update
      set role = case when excluded.role = 'ADMIN' then 'ADMIN' else public.club_members.role end,
          first_name = coalesce(public.club_members.first_name, excluded.first_name),
          last_name = coalesce(public.club_members.last_name, excluded.last_name);
  update public.club_invitations set used_by = v_user, used_at = now() where id = v_inv.id;
  return v_inv.club_id;
end $$;

-- 037, with the invited person: the page of the link greets her by her first name and tells the address expected.
create or replace function public.invitation_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_inv public.club_invitations%rowtype; v_name text;
begin
  select * into v_inv from public.club_invitations where token_hash = public.token_hash(coalesce(p_token, ''));
  if not found then raise exception 'NOT_FOUND'; end if;
  select name into v_name from public.clubs where id = v_inv.club_id;
  return jsonb_build_object('club', v_name, 'role', v_inv.role, 'first_name', v_inv.first_name, 'email', v_inv.email,
    'state',
    case when v_inv.used_at is not null then 'USED'
         when v_inv.revoked_at is not null then 'REVOKED'
         when v_inv.expires_at <= now() then 'EXPIRED'
         else 'VALID' end);
end $$;

-- 037, with the names: the members and the pending invitations (name, address, role) in one list of the console.
create or replace function public.admin_club_members(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := public.current_account();
begin
  if not (public.is_member(p_club, array['ADMIN']) or public.is_platform_admin()) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'email', u.email, 'role', m.role,
                                          'first_name', m.first_name, 'last_name', m.last_name,
                                          'since', m.created_at, 'me', m.user_id = v_me)
                       order by case m.role when 'ADMIN' then 0 when 'COACH' then 1 else 2 end,
                                lower(coalesce(m.last_name, u.email)), lower(coalesce(m.first_name, '')))
      from public.club_members m join auth.users u on u.id = m.user_id
      where m.club_id = p_club), '[]'::jsonb),
    'invitations', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'role', i.role, 'first_name', i.first_name,
                                          'last_name', i.last_name, 'email', i.email, 'created_at', i.created_at,
                                          'expires_at', i.expires_at) order by i.created_at desc)
      from public.club_invitations i
      where i.club_id = p_club and i.used_at is null and i.revoked_at is null and i.expires_at > now()), '[]'::jsonb));
end $$;

-- The name of a member: the administrators of the club, or the member himself (the creator of the club has none).
create function public.set_member_name(p_club uuid, p_user uuid, p_first_name text, p_last_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_first text := btrim(coalesce(p_first_name, '')); v_last text := btrim(coalesce(p_last_name, ''));
begin
  if not (public.can_manage_club(p_club) or (p_user = public.current_account() and public.is_member(p_club))) then
    raise exception 'NOT_FOUND';
  end if;
  if char_length(v_first) not between 1 and 60 or char_length(v_last) not between 1 and 60 then
    raise exception 'INVALID_REQUEST';
  end if;
  update public.club_members set first_name = v_first, last_name = v_last where club_id = p_club and user_id = p_user;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

-- ---------------------------------------------------------------------------------------------- grants

revoke execute on function public.can_read_club(uuid), public.can_edit_roster(uuid),
  public.create_staff_invitation(uuid, text, text, text, text), public.renew_staff_invitation(uuid),
  public.set_member_name(uuid, uuid, text, text) from public, anon;
grant execute on function public.can_read_club(uuid), public.can_edit_roster(uuid),
  public.create_staff_invitation(uuid, text, text, text, text), public.renew_staff_invitation(uuid),
  public.set_member_name(uuid, uuid, text, text) to authenticated;
