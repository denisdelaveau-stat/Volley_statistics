-- 025: follow a club without choosing a team (public pages P7, TO_DO/PUBLIC-PAGES.md; decided by the product owner on
-- 2026-12-22: « toutes les équipes »). « 🔔 SUIVRE LE CLUB » on the page of a listed club subscribes the account to the
-- club and follows all its public teams, and also those made public later; the supporter can still drop a team in
-- his subscriptions (the club stays followed). The guest signs in first, as for a team (SYS-SHARE-48).
-- Additive: one column on club_subscriptions, one trigger on club_teams, two functions.

alter table public.club_subscriptions add column all_teams boolean not null default false;

-- Signed in: the subscription to a listed club with all its public teams.
create function public.follow_public_club(p_club uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_name text;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select name into v_name from public.clubs where id = p_club and listed and kind = 'CLUB';
  if v_name is null then raise exception 'NOT_FOUND'; end if;
  insert into public.club_subscriptions (user_id, club_id, source, all_teams) values (v_user, p_club, 'directory', true)
    on conflict (user_id, club_id) do update set all_teams = true;
  insert into public.team_follows (user_id, team_id)
    select v_user, t.id from public.club_teams t where t.club_id = p_club and t.is_public
    on conflict do nothing;
  return jsonb_build_object('clubId', p_club, 'club', v_name, 'followed', true);
end $$;

-- Signed in: whether the account follows the whole club (the button of the club page).
create function public.club_followed(p_club uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.club_subscriptions
                 where user_id = public.current_account() and club_id = p_club and all_teams)
$$;

-- A team made public is followed at once by the supporters of the whole club.
create function public.club_team_public_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.team_follows (user_id, team_id)
    select s.user_id, new.id from public.club_subscriptions s where s.club_id = new.club_id and s.all_teams
    on conflict do nothing;
  return new;
end $$;
create trigger club_teams_public_follow after insert or update of is_public on public.club_teams
  for each row when (new.is_public) execute function public.club_team_public_trigger();

revoke execute on function public.club_team_public_trigger() from public, anon, authenticated;
revoke execute on function public.follow_public_club(uuid) from public, anon;
revoke execute on function public.club_followed(uuid) from public, anon;
grant execute on function public.follow_public_club(uuid) to authenticated;
grant execute on function public.club_followed(uuid) to authenticated;
