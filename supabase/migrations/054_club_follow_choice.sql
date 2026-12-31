-- 054: follow a club by choosing its teams (club page, UI-SPECTATOR-23; product owner, 2026-12-31: « au moment où l'on
-- sélectionne suivre le club on choisit quelles équipes on suit », then « CLUB SUIVI ✓ » changes the teams or stops).
-- « 🔔 SUIVRE LE CLUB » opens a sheet: « Toutes les équipes (et les futures) » follows the club as 025 does (all_teams,
-- and the teams made public later), a choice follows only the ticked public teams and no future one. Saving a new choice
-- drops the follows of the other teams of that club; « NE PLUS SUIVRE LE CLUB » is leave_club (006).
-- Additive: one function. Needs 001 to 053.

-- Signed in: p_teams null = the whole club; otherwise the public teams of this club to follow (at least one).
create function public.set_club_follow(p_club uuid, p_teams uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_name text; v_keep uuid[];
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select name into v_name from public.clubs where id = p_club and listed and kind = 'CLUB';
  if v_name is null then raise exception 'NOT_FOUND'; end if;
  if p_teams is null then
    insert into public.club_subscriptions (user_id, club_id, source, all_teams) values (v_user, p_club, 'directory', true)
      on conflict (user_id, club_id) do update set all_teams = true;
    insert into public.team_follows (user_id, team_id)
      select v_user, t.id from public.club_teams t where t.club_id = p_club and t.is_public
      on conflict do nothing;
    return jsonb_build_object('clubId', p_club, 'club', v_name, 'followed', true, 'all', true);
  end if;
  -- Only the public teams of this club: an id of another club, or of a team not public, is ignored.
  select coalesce(array_agg(t.id), '{}') into v_keep from public.club_teams t
    where t.club_id = p_club and t.is_public and t.id = any (p_teams);
  if cardinality(v_keep) = 0 then raise exception 'NO_TEAM'; end if;
  insert into public.club_subscriptions (user_id, club_id, source, all_teams) values (v_user, p_club, 'directory', false)
    on conflict (user_id, club_id) do update set all_teams = false;
  delete from public.team_follows f using public.club_teams t
    where f.user_id = v_user and t.id = f.team_id and t.club_id = p_club and not (t.id = any (v_keep));
  insert into public.team_follows (user_id, team_id) select v_user, k from unnest(v_keep) k on conflict do nothing;
  return jsonb_build_object('clubId', p_club, 'club', v_name, 'followed', true, 'all', false, 'teams', cardinality(v_keep));
end $$;

revoke execute on function public.set_club_follow(uuid, uuid[]) from public, anon;
grant execute on function public.set_club_follow(uuid, uuid[]) to authenticated;
