-- 011: « ÊTRE PRÉVENU » from the Spectator View (spectator onboarding, slice S1, SYS-SHARE-44).
-- A spectator who opened a match link (or a live match of a club link) may ask to be told when the team of that match
-- plays: once signed in, the account is subscribed to the club and follows the team, exactly as with a subscription
-- link (migration 006). Only for a team the club made followable; the club still sees a count, never who.
--   share_link_match(token, match)  internal: the match a link gives access to (match link, or club link + live match)
--   share_notify_target(token, match)  anyone with the link: the followable team of the match, or null
--   notify_from_share(token, match)    signed-in account: subscribe to the club and follow the team

create function public.share_link_match(p_token text, p_match_id uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_link public.share_links%rowtype; v_match uuid;
begin
  select * into v_link from public.share_links
    where token_hash = public.token_hash(coalesce(p_token, '')) and scope in ('MATCH', 'CLUB_LIVE') and revoked_at is null
      and (expires_at is null or expires_at > now());
  if not found then return null; end if;
  if v_link.scope = 'MATCH' then return v_link.match_id; end if;
  select id into v_match from public.matches where id = p_match_id and club_id = v_link.club_id and status = 'LIVE';
  return v_match;
end $$;

-- The team of the match when the club made it followable: { teamId, team, club, followed }, else null.
-- followed: the signed-in account already follows it (always false for a visitor without an account).
create function public.share_notify_target(p_token text, p_match_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_match uuid := public.share_link_match(p_token, p_match_id); v_user uuid := public.current_account();
  v_team public.club_teams%rowtype; v_club text;
begin
  if v_match is null then raise exception 'NOT_FOUND'; end if;
  select t.* into v_team from public.matches m join public.club_teams t on t.id = m.team_id
    where m.id = v_match and t.followable;
  if not found then return null; end if;
  select name into v_club from public.clubs where id = v_team.club_id;
  return jsonb_build_object('teamId', v_team.id, 'team', v_team.name, 'club', v_club,
    'followed', v_user is not null and exists (select 1 from public.team_follows f where f.user_id = v_user and f.team_id = v_team.id));
end $$;

create function public.notify_from_share(p_token text, p_match_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_match uuid; v_team public.club_teams%rowtype; v_club text;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  v_match := public.share_link_match(p_token, p_match_id);
  if v_match is null then raise exception 'NOT_FOUND'; end if;
  select t.* into v_team from public.matches m join public.club_teams t on t.id = m.team_id
    where m.id = v_match and t.followable;
  if not found then raise exception 'NOT_FOLLOWABLE'; end if;
  insert into public.club_subscriptions (user_id, club_id) values (v_user, v_team.club_id) on conflict do nothing;
  insert into public.team_follows (user_id, team_id) values (v_user, v_team.id) on conflict do nothing;
  select name into v_club from public.clubs where id = v_team.club_id;
  return jsonb_build_object('teamId', v_team.id, 'team', v_team.name, 'club', v_club, 'followed', true);
end $$;

revoke execute on function public.share_link_match(text, uuid) from public, anon, authenticated;
revoke execute on function public.share_notify_target(text, uuid) from public;
revoke execute on function public.notify_from_share(text, uuid) from public;
grant execute on function public.share_notify_target(text, uuid) to anon, authenticated;
grant execute on function public.notify_from_share(text, uuid) to authenticated;
