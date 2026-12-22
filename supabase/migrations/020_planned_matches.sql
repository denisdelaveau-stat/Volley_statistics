-- 020: planned matches (public pages P1, TO_DO/PUBLIC-PAGES.md; decided by the product owner on 2026-12-22: console page
-- « Calendrier » + next match in the team sheet, variants B + C; in the app the match of the day is chosen, variant 2).
-- A club plans the matches of its teams ahead: date and time, opponent, home or away, gym, competition, state. When the
-- capture of a planned match starts, the app links the server match to it (link_planned_match). The public pages (P4,
-- P5) will read them later; nothing is public in this migration.
-- Additive: one table (no grant to the accounts: everything goes through functions), five functions.

create table public.planned_matches (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  team_id uuid not null references public.club_teams (id) on delete cascade,
  starts_at timestamptz not null,
  timezone text not null default 'Europe/Paris' check (char_length(timezone) between 1 and 60),
  opponent text not null check (char_length(btrim(opponent)) between 1 and 80),
  home boolean not null default true,
  venue text check (venue is null or char_length(venue) <= 120),
  competition text check (competition is null or char_length(competition) <= 80),
  status text not null default 'SCHEDULED' check (status in ('SCHEDULED', 'POSTPONED', 'CANCELLED')),
  match_id uuid references public.matches (id) on delete set null,
  created_by uuid default public.current_account(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index planned_matches_club_starts on public.planned_matches (club_id, starts_at);
create index planned_matches_team_starts on public.planned_matches (team_id, starts_at);
alter table public.planned_matches enable row level security;
revoke all on public.planned_matches from public, anon, authenticated;

-- Who plans: the coach and the administrator of the club, or a platform administrator.
create function public.can_plan_club(p_club uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_platform_admin() or public.is_member(p_club, array['COACH', 'ADMIN'])
$$;

create function public.planned_json(p public.planned_matches) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'teamId', p.team_id,
    'team', (select name from public.club_teams where id = p.team_id),
    'startsAt', p.starts_at, 'timezone', p.timezone, 'opponent', p.opponent, 'home', p.home, 'venue', p.venue,
    'competition', p.competition, 'status', p.status, 'matchId', p.match_id)
$$;

-- Creates (p_id null) or changes a planned match; returns its id. The team must belong to the club.
create function public.save_planned_match(p_id uuid, p_team uuid, p_starts_at timestamptz, p_opponent text,
  p_home boolean, p_venue text, p_competition text, p_status text default 'SCHEDULED') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_id uuid;
  v_opp text := btrim(coalesce(p_opponent, ''));
  v_venue text := nullif(btrim(coalesce(p_venue, '')), '');
  v_comp text := nullif(btrim(coalesce(p_competition, '')), '');
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_plan_club(v_club) then raise exception 'NOT_FOUND'; end if;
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
    where id = p_id and club_id = v_club
    returning id into v_id;
    if v_id is null then raise exception 'NOT_FOUND'; end if;
  end if;
  return v_id;
end $$;

create function public.delete_planned_match(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.planned_matches where id = p_id;
  if v_club is null or not public.can_plan_club(v_club) then raise exception 'NOT_FOUND'; end if;
  delete from public.planned_matches where id = p_id;
end $$;

-- The console: every planned match of the club, by date.
create function public.club_planned_matches(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_plan_club(p_club) then raise exception 'NOT_FOUND'; end if;
  return (select coalesce(jsonb_agg(public.planned_json(p) order by p.starts_at), '[]'::jsonb)
          from public.planned_matches p where p.club_id = p_club);
end $$;

-- The app (scorer, coach, administrator of the club): the planned matches of one team, found by its name as in the
-- match, from 12 hours ago to 14 days ahead, not cancelled and not yet captured, by date.
create function public.team_planned_matches(p_club uuid, p_team_name text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_member(p_club) or public.is_platform_admin()) then raise exception 'NOT_FOUND'; end if;
  return (select coalesce(jsonb_agg(public.planned_json(p) order by p.starts_at), '[]'::jsonb)
          from public.planned_matches p join public.club_teams t on t.id = p.team_id
          where p.club_id = p_club and t.name = p_team_name and p.status <> 'CANCELLED' and p.match_id is null
            and p.starts_at between now() - interval '12 hours' and now() + interval '14 days');
end $$;

-- The capture of a planned match started: its server match is linked to it (once; the match must be of the same club).
create function public.link_planned_match(p_planned uuid, p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.planned_matches where id = p_planned;
  if v_club is null or not (public.is_member(v_club, array['SCORER', 'COACH', 'ADMIN']) or public.is_platform_admin())
     or not exists (select 1 from public.matches where id = p_match and club_id = v_club) then
    raise exception 'NOT_FOUND';
  end if;
  update public.planned_matches set match_id = p_match, updated_at = now()
  where id = p_planned and (match_id is null or match_id = p_match);
  if not found then raise exception 'ALREADY_LINKED'; end if;
end $$;

revoke execute on function public.can_plan_club(uuid) from public, anon;
revoke execute on function public.planned_json(public.planned_matches) from public, anon, authenticated;
revoke execute on function public.save_planned_match(uuid, uuid, timestamptz, text, boolean, text, text, text) from public, anon;
revoke execute on function public.delete_planned_match(uuid) from public, anon;
revoke execute on function public.club_planned_matches(uuid) from public, anon;
revoke execute on function public.team_planned_matches(uuid, text) from public, anon;
revoke execute on function public.link_planned_match(uuid, uuid) from public, anon;
grant execute on function public.can_plan_club(uuid) to authenticated;
grant execute on function public.save_planned_match(uuid, uuid, timestamptz, text, boolean, text, text, text) to authenticated;
grant execute on function public.delete_planned_match(uuid) to authenticated;
grant execute on function public.club_planned_matches(uuid) to authenticated;
grant execute on function public.team_planned_matches(uuid, text) to authenticated;
grant execute on function public.link_planned_match(uuid, uuid) to authenticated;
