-- 044: the app follows the teams of the staff (second lot of UI-ADMIN-60, product owner 2026-12-26). Needs 001 to 043.
-- * A coach or a scorer reads in the app the matches of his teams and the matches he recorded himself (the policies
--   of matches and match_events); an administrator still reads every match of the club. The console list of the
--   matches follows the same rule.
-- * The team of a match recorded by a coach or a scorer must be one of his teams: a team that is not his, or a name
--   that is no team of the club, is refused (TEAM_NOT_GIVEN) and the match stays without team. Only an administrator
--   still creates a team by naming it in a match.
-- * The planned matches of the app (match of the day, link of the capture) are those of his teams.
-- Additive: one helper, two policies replaced, functions replaced with the same signature.

-- The caller reads the match: an administrator of its club (or the platform administrator), its author while member,
-- or a member to whom its team is given.
create function public.sees_match(p_match uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.matches m
    where m.id = p_match
      and (public.can_manage_club(m.club_id)
           or (public.is_member(m.club_id)
               and (m.owner_id = public.current_account() or (m.team_id is not null and public.sees_team(m.team_id))))))
$$;

drop policy matches_select on public.matches;
create policy matches_select on public.matches for select to authenticated
  using (public.is_member(club_id)
         and (public.can_manage_club(club_id) or owner_id = public.current_account()
              or (team_id is not null and public.sees_team(team_id))));

-- Events: Coach View data, for a coach or an administrator (a scorer does not read them, 001), of a match he reads.
drop policy match_events_select on public.match_events;
create policy match_events_select on public.match_events for select to authenticated
  using (public.is_member(club_id, array['COACH', 'ADMIN']) and public.sees_match(match_id));

-- 043, with the matches he recorded himself.
create or replace function public.club_match_list(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_all boolean; v_me uuid := public.current_account();
begin
  if not (public.is_member(p_club, array['ADMIN', 'COACH']) or public.is_platform_admin()) then raise exception 'NOT_FOUND'; end if;
  v_all := public.can_manage_club(p_club);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id, 'title', m.title, 'status', m.status, 'created_at', m.created_at,
      'team', t.name, 'result', public.match_result(m.id)) order by m.created_at desc)
    from public.matches m left join public.club_teams t on t.id = m.team_id
    where m.club_id = p_club and (v_all or m.owner_id = v_me or public.sees_team(m.team_id))), '[]'::jsonb);
end $$;

-- 007, with the teams of the staff: an administrator names any team (created when new); a coach or a scorer only one
-- of his teams (TEAM_NOT_GIVEN otherwise, the match keeps no team).
create or replace function public.register_match_team(p_match_id uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_team uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  select club_id into v_club from public.matches where id = p_match_id;
  if v_club is null or not public.is_member(v_club, array['SCORER', 'COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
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

-- 020, with the teams of the staff: the planned matches of a team he is given.
create or replace function public.team_planned_matches(p_club uuid, p_team_name text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_member(p_club) or public.is_platform_admin()) then raise exception 'NOT_FOUND'; end if;
  return (select coalesce(jsonb_agg(public.planned_json(p) order by p.starts_at), '[]'::jsonb)
          from public.planned_matches p join public.club_teams t on t.id = p.team_id
          where p.club_id = p_club and t.name = p_team_name and p.status <> 'CANCELLED' and p.match_id is null
            and p.starts_at between now() - interval '12 hours' and now() + interval '14 days'
            and public.sees_team(t.id));
end $$;

create or replace function public.link_planned_match(p_planned uuid, p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_team uuid;
begin
  select club_id, team_id into v_club, v_team from public.planned_matches where id = p_planned;
  if v_club is null or not (public.is_member(v_club, array['SCORER', 'COACH', 'ADMIN']) or public.is_platform_admin())
     or not public.sees_team(v_team)
     or not exists (select 1 from public.matches where id = p_match and club_id = v_club) then
    raise exception 'NOT_FOUND';
  end if;
  update public.planned_matches set match_id = p_match, updated_at = now()
  where id = p_planned and (match_id is null or match_id = p_match);
  if not found then raise exception 'ALREADY_LINKED'; end if;
end $$;

revoke execute on function public.sees_match(uuid) from public, anon;
grant execute on function public.sees_match(uuid) to authenticated;
