-- 012: invitation kit (onboarding slice S3, SYS-SHARE-45, -46). Where the supporters come from, and a supporter who invites
-- a relative.
--   club_subscriptions.source  the channel of the FIRST subscription: qr, poster, insta (the club kit adds « &src= » to
--                              the subscription link), invite (a link made by a supporter), notify (« 🔔 ÊTRE PRÉVENU »
--                              in the Spectator View, migration 011), link (copied link, unknown channel); null before 012
--   share_links.scope          'CLUB_INVITE': a subscription link made by a SUPPORTER of the club (one month; 10 working
--                              links at most per supporter and club); accepted like 'CLUB_SUBSCRIBE'
--   create_invite_link(club)   a subscribed supporter (or a member of the club) makes one
--   subscription_sources(club) COACH / ADMIN: the number of subscribers per channel, never who they are
-- accept_subscription(token) gains the channel: accept_subscription(token, src).

alter table public.club_subscriptions add column source text
  check (source in ('qr', 'poster', 'insta', 'invite', 'notify', 'link'));

alter table public.share_links drop constraint share_links_scope_check;
alter table public.share_links add constraint share_links_scope_check
  check (scope in ('MATCH', 'CLUB_LIVE', 'CLUB_SUBSCRIBE', 'CLUB_INVITE'));

-- ---------------------------------------------------------------------------------------------- the link of a supporter

create function public.create_invite_link(p_club uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_token text;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists (select 1 from public.club_subscriptions where user_id = v_user and club_id = p_club)
     and not public.is_member(p_club, array['SCORER', 'COACH', 'ADMIN']) then
    raise exception 'NOT_FOUND';
  end if;
  if (select count(*) from public.share_links where club_id = p_club and created_by = v_user and scope = 'CLUB_INVITE'
        and revoked_at is null and expires_at > now()) >= 10 then
    raise exception 'TOO_MANY';
  end if;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.share_links (scope, match_id, club_id, token_hash, created_by, expires_at)
    values ('CLUB_INVITE', null, p_club, public.token_hash(v_token), v_user, now() + interval '1 month');
  return v_token;
end $$;

-- ---------------------------------------------------------------------------------------------- the landing page

create or replace function public.subscription_club(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_club public.clubs%rowtype;
begin
  select c.* into v_club from public.share_links l join public.clubs c on c.id = l.club_id
    where l.token_hash = public.token_hash(coalesce(p_token, '')) and l.scope in ('CLUB_SUBSCRIBE', 'CLUB_INVITE')
      and l.revoked_at is null and (l.expires_at is null or l.expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('name', v_club.name);
end $$;

drop function public.accept_subscription(text);
create function public.accept_subscription(p_token text, p_src text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_link public.share_links%rowtype; v_name text; v_source text;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_link from public.share_links
    where token_hash = public.token_hash(coalesce(p_token, '')) and scope in ('CLUB_SUBSCRIBE', 'CLUB_INVITE')
      and revoked_at is null and (expires_at is null or expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  -- The scope of the link wins over the address: an invitation stays an invitation.
  v_source := case when v_link.scope = 'CLUB_INVITE' then 'invite'
                   when p_src in ('qr', 'poster', 'insta') then p_src
                   else 'link' end;
  insert into public.club_subscriptions (user_id, club_id, source) values (v_user, v_link.club_id, v_source)
    on conflict do nothing;
  select name into v_name from public.clubs where id = v_link.club_id;
  return jsonb_build_object('clubId', v_link.club_id, 'name', v_name);
end $$;

-- « 🔔 ÊTRE PRÉVENU » (011) records its channel.
create or replace function public.notify_from_share(p_token text, p_match_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_match uuid; v_team public.club_teams%rowtype; v_club text;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  v_match := public.share_link_match(p_token, p_match_id);
  if v_match is null then raise exception 'NOT_FOUND'; end if;
  select t.* into v_team from public.matches m join public.club_teams t on t.id = m.team_id
    where m.id = v_match and t.followable;
  if not found then raise exception 'NOT_FOLLOWABLE'; end if;
  insert into public.club_subscriptions (user_id, club_id, source) values (v_user, v_team.club_id, 'notify')
    on conflict do nothing;
  insert into public.team_follows (user_id, team_id) values (v_user, v_team.id) on conflict do nothing;
  select name into v_club from public.clubs where id = v_team.club_id;
  return jsonb_build_object('teamId', v_team.id, 'team', v_team.name, 'club', v_club, 'followed', true);
end $$;

-- ---------------------------------------------------------------------------------------------- the club side

-- { total, sources: [{ source, n }] } in a fixed order; « link » also counts the subscriptions made before 012.
create function public.subscription_sources(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member(p_club, array['COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'total', (select count(*) from public.club_subscriptions where club_id = p_club),
    'sources', (select jsonb_agg(jsonb_build_object('source', k.source, 'n',
        (select count(*) from public.club_subscriptions s
          where s.club_id = p_club and coalesce(s.source, 'link') = k.source)) order by k.ord)
      from (values ('qr', 1), ('poster', 2), ('insta', 3), ('invite', 4), ('notify', 5), ('link', 6)) as k (source, ord)));
end $$;

-- ---------------------------------------------------------------------------------------------- privileges
revoke all on function public.create_invite_link(uuid), public.accept_subscription(text, text),
  public.subscription_sources(uuid) from public, anon, authenticated;
grant execute on function public.create_invite_link(uuid) to authenticated;
grant execute on function public.accept_subscription(text, text) to authenticated;
grant execute on function public.subscription_sources(uuid) to authenticated;
