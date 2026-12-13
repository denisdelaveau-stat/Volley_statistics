-- Slice B1: players, memberships of the teams, and the administration functions (SYS-DATABASE chapter 12, UI-ADMIN).
-- The model (decided 2026-12-13): the PLAYER is the base element; he is attached to one or more TEAMS, and in each team the
-- membership carries the position and the number (one current value, no history); the teams belong to a club.
-- Nothing is migrated from the rosters embedded in the matches: the model is new.
-- Reads and writes go through functions only (no direct grant on the tables), like the supporters tables of 006.

create function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = public.current_account())
$$;

-- The administrator of the platform manages every club; the ADMIN of a club manages his club.
create function public.can_manage_club(p_club uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_platform_admin() or public.is_member(p_club, array['ADMIN'])
$$;

create table public.players (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now()
);
create index players_club_idx on public.players (club_id);

create table public.team_memberships (
  team_id uuid not null references public.club_teams (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  position text not null check (position in ('oh', 'opp', 'mb', 'setter', 'libero')),
  number integer not null check (number between 0 and 99),
  created_at timestamptz not null default now(),
  primary key (team_id, player_id),
  unique (team_id, number)
);
create index team_memberships_player_idx on public.team_memberships (player_id);

alter table public.players enable row level security;
alter table public.team_memberships enable row level security;
revoke all on public.players, public.team_memberships from anon, authenticated;

-- ---------------------------------------------------------------------------------------------- reading

-- The clubs the caller can administer (all the real clubs for the administrator of the platform).
create function public.admin_clubs() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name), '[]'::jsonb)
  from public.clubs c
  where c.kind = 'CLUB' and public.can_manage_club(c.id)
$$;

-- One club with its teams and its players, each player with his memberships.
create function public.admin_club(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_name text;
begin
  select name into v_name from public.clubs where id = p_club and kind = 'CLUB';
  if v_name is null or not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'club', jsonb_build_object('id', p_club, 'name', v_name),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name), '[]'::jsonb)
              from public.club_teams t where t.club_id = p_club),
    'players', (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', p.id, 'name', p.name,
                  'memberships', (select coalesce(jsonb_agg(jsonb_build_object('team_id', m.team_id, 'position', m.position, 'number', m.number) order by m.number), '[]'::jsonb)
                                  from public.team_memberships m where m.player_id = p.id)
                ) order by p.name), '[]'::jsonb)
                from public.players p where p.club_id = p_club));
end $$;

-- ---------------------------------------------------------------------------------------------- teams

create function public.admin_create_team(p_club uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') or not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  if char_length(v_name) not between 1 and 80 then raise exception 'INVALID_REQUEST'; end if;
  if exists (select 1 from public.club_teams where club_id = p_club and name = v_name) then raise exception 'NAME_TAKEN'; end if;
  insert into public.club_teams (club_id, name) values (p_club, v_name) returning id into v_id;
  return v_id;
end $$;

create function public.admin_rename_team(p_team uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  if char_length(v_name) not between 1 and 80 then raise exception 'INVALID_REQUEST'; end if;
  if exists (select 1 from public.club_teams where club_id = v_club and name = v_name and id <> p_team) then raise exception 'NAME_TAKEN'; end if;
  update public.club_teams set name = v_name where id = p_team;
end $$;

-- Deleting a team removes its memberships (the players stay) and detaches its matches (team_id set null, 006).
create function public.admin_delete_team(p_team uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  delete from public.club_teams where id = p_team;
end $$;

-- ---------------------------------------------------------------------------------------------- players

create function public.admin_create_player(p_club uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') or not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  if char_length(v_name) not between 1 and 120 then raise exception 'INVALID_REQUEST'; end if;
  insert into public.players (club_id, name) values (p_club, v_name) returning id into v_id;
  return v_id;
end $$;

create function public.admin_rename_player(p_player uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  select club_id into v_club from public.players where id = p_player;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  if char_length(v_name) not between 1 and 120 then raise exception 'INVALID_REQUEST'; end if;
  update public.players set name = v_name where id = p_player;
end $$;

create function public.admin_delete_player(p_player uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.players where id = p_player;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  delete from public.players where id = p_player;
end $$;

-- ---------------------------------------------------------------------------------------------- memberships

-- Adds the player to the team, or changes his position and number in it (one current value).
create function public.admin_set_membership(p_team uuid, p_player uuid, p_position text, p_number integer) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_pclub uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  select club_id into v_pclub from public.players where id = p_player;
  if v_club is null or v_pclub is null or v_club <> v_pclub or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  if p_position not in ('oh', 'opp', 'mb', 'setter', 'libero') or p_number is null or p_number not between 0 and 99 then raise exception 'INVALID_REQUEST'; end if;
  if exists (select 1 from public.team_memberships where team_id = p_team and number = p_number and player_id <> p_player) then raise exception 'NUMBER_TAKEN'; end if;
  insert into public.team_memberships (team_id, player_id, position, number) values (p_team, p_player, p_position, p_number)
    on conflict (team_id, player_id) do update set position = excluded.position, number = excluded.number;
end $$;

create function public.admin_remove_membership(p_team uuid, p_player uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  delete from public.team_memberships where team_id = p_team and player_id = p_player;
end $$;

-- ---------------------------------------------------------------------------------------------- grants

revoke all on function public.is_platform_admin(), public.can_manage_club(uuid),
  public.admin_clubs(), public.admin_club(uuid),
  public.admin_create_team(uuid, text), public.admin_rename_team(uuid, text), public.admin_delete_team(uuid),
  public.admin_create_player(uuid, text), public.admin_rename_player(uuid, text), public.admin_delete_player(uuid),
  public.admin_set_membership(uuid, uuid, text, integer), public.admin_remove_membership(uuid, uuid)
  from public, anon;
grant execute on function public.is_platform_admin(), public.can_manage_club(uuid),
  public.admin_clubs(), public.admin_club(uuid),
  public.admin_create_team(uuid, text), public.admin_rename_team(uuid, text), public.admin_delete_team(uuid),
  public.admin_create_player(uuid, text), public.admin_rename_player(uuid, text), public.admin_delete_player(uuid),
  public.admin_set_membership(uuid, uuid, text, integer), public.admin_remove_membership(uuid, uuid)
  to authenticated;
