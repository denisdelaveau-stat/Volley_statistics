-- 043: a coach or a scorer is attached to his teams (UI-ADMIN-60, product owner 2026-12-26). Needs 001 to 042.
-- * The administrator gives each coach and each scorer the teams he works with, in the Staff list or already in the
--   invitation. An administrator (and the platform administrator) still sees every team.
-- * A coach or a scorer sees only his teams, the players of his teams and the players without any team (to add them);
--   the memberships of the other teams are not given. With no team he sees no team at all.
-- * The server refuses a change on a team that is not his: memberships (team, position, number) and planned matches.
--   The match list of the console gives only the matches of his teams.
-- * The app (capture, Coach View) comes in a second lot: team_planned_matches, link_planned_match and
--   team_follow_counts are unchanged here.
-- Additive: one table, one column, three helpers, functions replaced with the same signature, except
-- create_staff_invitation, which takes the teams (the old signature is dropped).

create table public.club_staff_teams (
  club_id uuid not null,
  user_id uuid not null,
  team_id uuid not null references public.club_teams (id) on delete cascade,
  primary key (user_id, team_id),
  foreign key (club_id, user_id) references public.club_members (club_id, user_id) on delete cascade
);
create index club_staff_teams_team_idx on public.club_staff_teams (team_id);
alter table public.club_staff_teams enable row level security;
revoke all on public.club_staff_teams from public, anon, authenticated;

alter table public.club_invitations add column team_ids uuid[] not null default '{}';

-- ---------------------------------------------------------------------------------------------- helpers

-- The caller sees the team: an administrator of its club, the platform administrator, or a member it is given to.
create function public.sees_team(p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.club_teams t
    where t.id = p_team
      and (public.can_manage_club(t.club_id)
           or exists (select 1 from public.club_staff_teams s
                      where s.team_id = t.id and s.club_id = t.club_id and s.user_id = public.current_account())))
$$;

-- The caller sees the player: an administrator of its club, or the player has no team, or one of his teams is seen.
create function public.sees_player(p_player uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.players p
    where p.id = p_player
      and (public.can_manage_club(p.club_id)
           or not exists (select 1 from public.team_memberships m where m.player_id = p.id)
           or exists (select 1 from public.team_memberships m where m.player_id = p.id and public.sees_team(m.team_id))))
$$;

-- The teams of a list that belong to the club (the others are dropped), without repeats.
create function public.club_team_ids(p_club uuid, p_teams uuid[]) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(t.id order by t.name), '{}')
  from public.club_teams t where t.club_id = p_club and t.id = any(coalesce(p_teams, '{}'))
$$;

-- ---------------------------------------------------------------------------------------------- the console

-- admin_club of 042: a coach or a scorer reads only his teams, their players and the players without team.
-- 'scope' tells the console which case it is: ALL (administrator) or TEAMS.
create or replace function public.admin_club(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_name text; v_logo text; v_all boolean;
begin
  select name, logo_path into v_name, v_logo from public.clubs where id = p_club and kind = 'CLUB';
  if v_name is null or not public.can_read_club(p_club) then raise exception 'NOT_FOUND'; end if;
  v_all := public.can_manage_club(p_club);
  return jsonb_build_object(
    'club', jsonb_build_object('id', p_club, 'name', v_name, 'logo_path', v_logo),
    'scope', case when v_all then 'ALL' else 'TEAMS' end,
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'photo_path', t.photo_path,
                'photo_consent_at', t.photo_consent_at) order by t.name), '[]'::jsonb)
              from public.club_teams t where t.club_id = p_club and (v_all or public.sees_team(t.id))),
    'players', (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', p.id, 'name', p.name, 'photo_path', p.photo_path, 'photo_consent_at', p.photo_consent_at,
                  'memberships', (select coalesce(jsonb_agg(jsonb_build_object('team_id', m.team_id, 'position', m.position, 'number', m.number) order by m.number), '[]'::jsonb)
                                  from public.team_memberships m
                                  where m.player_id = p.id and (v_all or public.sees_team(m.team_id)))
                ) order by p.name), '[]'::jsonb)
                from public.players p where p.club_id = p_club and (v_all or public.sees_player(p.id))));
end $$;

-- 042, with the teams: a coach changes a membership only in one of his teams, and only of a player he sees.
create or replace function public.admin_set_membership(p_team uuid, p_player uuid, p_position text, p_number integer) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_pclub uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  select club_id into v_pclub from public.players where id = p_player;
  if v_club is null or v_pclub is null or v_club <> v_pclub or not public.can_edit_roster(v_club)
     or not public.sees_team(p_team) or not public.sees_player(p_player) then
    raise exception 'NOT_FOUND';
  end if;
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
  if v_club is null or not public.can_edit_roster(v_club) or not public.sees_team(p_team) then raise exception 'NOT_FOUND'; end if;
  delete from public.team_memberships where team_id = p_team and player_id = p_player;
end $$;

-- 038, with the teams: a coach reads only the matches of his teams.
create or replace function public.club_match_list(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_all boolean;
begin
  if not (public.is_member(p_club, array['ADMIN', 'COACH']) or public.is_platform_admin()) then raise exception 'NOT_FOUND'; end if;
  v_all := public.can_manage_club(p_club);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id, 'title', m.title, 'status', m.status, 'created_at', m.created_at,
      'team', t.name, 'result', public.match_result(m.id)) order by m.created_at desc)
    from public.matches m left join public.club_teams t on t.id = m.team_id
    where m.club_id = p_club and (v_all or public.sees_team(m.team_id))), '[]'::jsonb);
end $$;

-- 020, with the teams: a coach plans, changes and deletes only the matches of his teams.
create or replace function public.save_planned_match(p_id uuid, p_team uuid, p_starts_at timestamptz, p_opponent text,
  p_home boolean, p_venue text, p_competition text, p_status text default 'SCHEDULED') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_id uuid;
  v_opp text := btrim(coalesce(p_opponent, ''));
  v_venue text := nullif(btrim(coalesce(p_venue, '')), '');
  v_comp text := nullif(btrim(coalesce(p_competition, '')), '');
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_plan_club(v_club) or not public.sees_team(p_team) then raise exception 'NOT_FOUND'; end if;
  if p_starts_at is null or length(v_opp) not between 1 and 80 or coalesce(length(v_venue), 0) > 120
     or coalesce(length(v_comp), 0) > 80 or coalesce(p_status, '') not in ('SCHEDULED', 'POSTPONED', 'CANCELLED') then
    raise exception 'INVALID_REQUEST';
  end if;
  if p_id is null then
    insert into public.planned_matches (club_id, team_id, starts_at, opponent, home, venue, competition, status)
    values (v_club, p_team, p_starts_at, v_opp, coalesce(p_home, true), v_venue, v_comp, p_status)
    returning id into v_id;
  else
    update public.planned_matches set team_id = p_team, starts_at = p_starts_at, opponent = v_opp,
      home = coalesce(p_home, true), venue = v_venue, competition = v_comp, status = p_status, updated_at = now()
    where id = p_id and club_id = v_club and public.sees_team(team_id)
    returning id into v_id;
    if v_id is null then raise exception 'NOT_FOUND'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.delete_planned_match(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_team uuid;
begin
  select club_id, team_id into v_club, v_team from public.planned_matches where id = p_id;
  if v_club is null or not public.can_plan_club(v_club) or not public.sees_team(v_team) then raise exception 'NOT_FOUND'; end if;
  delete from public.planned_matches where id = p_id;
end $$;

create or replace function public.club_planned_matches(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_all boolean;
begin
  if not public.can_plan_club(p_club) then raise exception 'NOT_FOUND'; end if;
  v_all := public.can_manage_club(p_club);
  return (select coalesce(jsonb_agg(public.planned_json(p) order by p.starts_at), '[]'::jsonb)
          from public.planned_matches p where p.club_id = p_club and (v_all or public.sees_team(p.team_id)));
end $$;

-- ---------------------------------------------------------------------------------------------- the staff

-- The administrator sets the teams of a member of the staff (the list replaces the old one; teams of another club
-- are refused). For an administrator the list is kept but changes nothing: he sees every team.
create function public.set_staff_teams(p_club uuid, p_user uuid, p_teams uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v_teams uuid[];
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.club_members where club_id = p_club and user_id = p_user) then
    raise exception 'NOT_FOUND';
  end if;
  v_teams := public.club_team_ids(p_club, p_teams);
  if cardinality(v_teams) <> (select count(distinct x) from unnest(coalesce(p_teams, '{}')) x) then
    raise exception 'INVALID_REQUEST';
  end if;
  delete from public.club_staff_teams where club_id = p_club and user_id = p_user;
  insert into public.club_staff_teams (club_id, user_id, team_id) select p_club, p_user, unnest(v_teams);
end $$;

-- 042, with the teams given to the person (a coach or a scorer; none for an administrator).
drop function public.create_staff_invitation(uuid, text, text, text, text);
create function public.create_staff_invitation(p_club uuid, p_role text, p_first_name text, p_last_name text,
  p_email text, p_teams uuid[] default '{}')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_token text; v_id uuid; v_first text := btrim(coalesce(p_first_name, ''));
        v_last text := btrim(coalesce(p_last_name, '')); v_email text := lower(btrim(coalesce(p_email, '')));
        v_teams uuid[];
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then raise exception 'FORBIDDEN'; end if;
  if p_role not in ('ADMIN', 'COACH', 'SCORER') or char_length(v_first) not between 1 and 60
     or char_length(v_last) not between 1 and 60 or char_length(v_email) > 254
     or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'INVALID_REQUEST';
  end if;
  v_teams := case when p_role = 'ADMIN' then '{}' else public.club_team_ids(p_club, p_teams) end;
  if exists (select 1 from public.club_members m join auth.users u on u.id = m.user_id
             where m.club_id = p_club and lower(u.email) = v_email) then
    raise exception 'ALREADY_MEMBER';
  end if;
  update public.club_invitations set revoked_at = now()
    where club_id = p_club and email = v_email and used_at is null and revoked_at is null;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.club_invitations (club_id, role, token_hash, created_by, first_name, last_name, email, team_ids)
    values (p_club, p_role, public.token_hash(v_token), public.current_account(), v_first, v_last, v_email, v_teams)
    returning id into v_id;
  return jsonb_build_object('id', v_id, 'token', v_token);
end $$;

-- 042, with the teams of the invitation: given when it is accepted (those still in the club).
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
  insert into public.club_staff_teams (club_id, user_id, team_id)
    select v_inv.club_id, v_user, unnest(public.club_team_ids(v_inv.club_id, v_inv.team_ids))
    on conflict do nothing;
  update public.club_invitations set used_by = v_user, used_at = now() where id = v_inv.id;
  return v_inv.club_id;
end $$;

-- 042, with the teams of each member and of each pending invitation (ids, in the order of the names).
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
                                          'since', m.created_at, 'me', m.user_id = v_me,
                                          'teams', (select coalesce(jsonb_agg(s.team_id order by t.name), '[]'::jsonb)
                                                    from public.club_staff_teams s
                                                    join public.club_teams t on t.id = s.team_id
                                                    where s.club_id = p_club and s.user_id = m.user_id))
                       order by case m.role when 'ADMIN' then 0 when 'COACH' then 1 else 2 end,
                                lower(coalesce(m.last_name, u.email)), lower(coalesce(m.first_name, '')))
      from public.club_members m join auth.users u on u.id = m.user_id
      where m.club_id = p_club), '[]'::jsonb),
    'invitations', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'role', i.role, 'first_name', i.first_name,
                                          'last_name', i.last_name, 'email', i.email, 'created_at', i.created_at,
                                          'expires_at', i.expires_at,
                                          'teams', to_jsonb(public.club_team_ids(p_club, i.team_ids)))
                       order by i.created_at desc)
      from public.club_invitations i
      where i.club_id = p_club and i.used_at is null and i.revoked_at is null and i.expires_at > now()), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------------------------- grants

revoke execute on function public.sees_team(uuid), public.sees_player(uuid), public.club_team_ids(uuid, uuid[]),
  public.set_staff_teams(uuid, uuid, uuid[]),
  public.create_staff_invitation(uuid, text, text, text, text, uuid[]) from public, anon;
revoke execute on function public.club_team_ids(uuid, uuid[]) from authenticated;
grant execute on function public.sees_team(uuid), public.sees_player(uuid), public.set_staff_teams(uuid, uuid, uuid[]),
  public.create_staff_invitation(uuid, text, text, text, text, uuid[]) to authenticated;
