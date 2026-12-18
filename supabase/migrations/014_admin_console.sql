-- 014: administration console, slice C1 (TO_DO/ADMIN-CONSOLE.md). The platform administrator (table platform_admins,
-- 001) reads everything and manages every club; a club never sees who its subscribers are (privacy decisions of
-- 2026-12-17, unchanged).
--   admin_me()                 signed in: { platform } — the console shows the platform screens only when true
--   team_follow_counts, subscription_sources, club_directory_settings    also for the platform administrator
--   set_team_visibility, set_club_directory, set_team_followable         also for the platform administrator
--   admin_accounts()           platform: every account with its e-mail, roles, subscriptions, follows and devices
--   admin_subscriptions()      platform: every subscription (account, club, channel, followed teams)
--   admin_all_matches()        platform: every match of the server (club, team, state, events, result once ended)
--   admin_share_links()        platform: every share link (scope, club, match, author, state), never its token

-- ---------------------------------------------------------------------------------------------- who am I

create function public.admin_me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('platform', public.is_platform_admin())
$$;

-- ---------------------------------------------------------------------------------------------- club reads and writes

create or replace function public.team_follow_counts(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_member(p_club, array['COACH', 'ADMIN']) or public.is_platform_admin()) then
    raise exception 'NOT_FOUND';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'followable', t.followable,
      'public', t.is_public, 'followers', (select count(*) from public.team_follows f where f.team_id = t.id)) order by t.name)
    from public.club_teams t where t.club_id = p_club), '[]'::jsonb);
end $$;

create or replace function public.subscription_sources(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_member(p_club, array['COACH', 'ADMIN']) or public.is_platform_admin()) then
    raise exception 'NOT_FOUND';
  end if;
  return jsonb_build_object(
    'total', (select count(*) from public.club_subscriptions where club_id = p_club),
    'sources', (select jsonb_agg(jsonb_build_object('source', k.source, 'n',
        (select count(*) from public.club_subscriptions s
          where s.club_id = p_club and coalesce(s.source, 'link') = k.source)) order by k.ord)
      from (values ('qr', 1), ('poster', 2), ('insta', 3), ('invite', 4), ('notify', 5), ('directory', 6), ('link', 7))
        as k (source, ord)));
end $$;

create or replace function public.club_directory_settings(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_club public.clubs%rowtype;
begin
  if not (public.is_member(p_club, array['COACH', 'ADMIN']) or public.is_platform_admin()) then
    raise exception 'NOT_FOUND';
  end if;
  select * into v_club from public.clubs where id = p_club;
  if v_club.id is null then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('listed', v_club.listed, 'city', v_club.city, 'personal', v_club.kind = 'PERSONAL');
end $$;

create or replace function public.set_team_followable(p_team uuid, p_followable boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  update public.club_teams set followable = coalesce(p_followable, false), is_public = is_public and coalesce(p_followable, false)
    where id = p_team;
  if not coalesce(p_followable, false) then delete from public.team_follows where team_id = p_team; end if;
end $$;

create or replace function public.set_team_visibility(p_team uuid, p_level text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  if p_level is null or p_level not in ('NONE', 'LINK', 'PUBLIC') then raise exception 'INVALID_REQUEST'; end if;
  update public.club_teams set followable = p_level <> 'NONE', is_public = p_level = 'PUBLIC' where id = p_team;
  if p_level = 'NONE' then delete from public.team_follows where team_id = p_team; end if;
end $$;

create or replace function public.set_club_directory(p_club uuid, p_listed boolean, p_city text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_city text := nullif(btrim(coalesce(p_city, '')), ''); v_kind text;
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  select kind into v_kind from public.clubs where id = p_club;
  if v_kind is null then raise exception 'NOT_FOUND'; end if;
  if coalesce(p_listed, false) and v_kind = 'PERSONAL' then raise exception 'PERSONAL'; end if;
  if coalesce(p_listed, false) and v_city is null then raise exception 'CITY_NEEDED'; end if;
  if v_city is not null and length(v_city) > 80 then raise exception 'INVALID_REQUEST'; end if;
  update public.clubs set listed = coalesce(p_listed, false), city = v_city where id = p_club;
end $$;

-- ---------------------------------------------------------------------------------------------- platform reads

create function public.admin_accounts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'NOT_FOUND'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', u.id, 'email', u.email, 'name', p.display_name, 'createdAt', u.created_at,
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

create function public.admin_subscriptions() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'NOT_FOUND'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'userId', s.user_id, 'email', u.email, 'clubId', s.club_id, 'club', c.name,
      'source', coalesce(s.source, 'link'), 'createdAt', s.created_at,
      'teams', coalesce((select jsonb_agg(t.name order by t.name) from public.team_follows f
          join public.club_teams t on t.id = f.team_id where f.user_id = s.user_id and t.club_id = s.club_id), '[]'::jsonb)
    ) order by s.created_at desc)
    from public.club_subscriptions s join public.clubs c on c.id = s.club_id
    left join auth.users u on u.id = s.user_id), '[]'::jsonb);
end $$;

create function public.admin_all_matches() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'NOT_FOUND'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', m.id, 'clubId', m.club_id, 'club', c.name, 'team', t.name, 'title', m.title, 'status', m.status,
      'createdAt', m.created_at, 'events', m.last_sequence, 'owner', u.email,
      'score', case when m.status = 'LIVE' then public.match_score(m.id) end,
      'result', case when m.status = 'ENDED' then public.match_result(m.id) end
    ) order by m.created_at desc)
    from public.matches m join public.clubs c on c.id = m.club_id
    left join public.club_teams t on t.id = m.team_id
    left join auth.users u on u.id = m.owner_id), '[]'::jsonb);
end $$;

create function public.admin_share_links() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'NOT_FOUND'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', l.id, 'scope', l.scope, 'clubId', l.club_id, 'club', c.name, 'match', m.title,
      'author', u.email, 'createdAt', l.created_at, 'expiresAt', l.expires_at, 'revokedAt', l.revoked_at,
      'state', case when l.revoked_at is not null then 'REVOKED'
                    when l.expires_at is not null and l.expires_at < now() then 'EXPIRED' else 'ACTIVE' end
    ) order by l.created_at desc)
    from public.share_links l join public.clubs c on c.id = l.club_id
    left join public.matches m on m.id = l.match_id
    left join auth.users u on u.id = l.created_by), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------------------------- rights

revoke all on function public.admin_me(), public.admin_accounts(), public.admin_subscriptions(),
  public.admin_all_matches(), public.admin_share_links() from public, anon;
grant execute on function public.admin_me(), public.admin_accounts(), public.admin_subscriptions(),
  public.admin_all_matches(), public.admin_share_links() to authenticated;
