-- 009: the Twitch channel of a match is kept on the server (UI-SPECTATOR-VIDEO, decision 2026-12-17).
-- Who may set, change or remove it: the staff of the club (SCORER, COACH, ADMIN) and a TRUSTED SPECTATOR, that is an
-- account (not an anonymous session) subscribed to the club AND following the team of the match (a followable team).
-- A link holder without an account only reads it.
--   matches.video         { provider: 'TWITCH', channel, setAt } or null (removed); written only by set_match_video
--   matches.video_set_at  null: never set on the server, the channel of the match object (MATCH_UPDATED) is used
--   matches.video_set_by  the account that made the last change (never shown to a link holder)
-- The readers (shared_match, shared_club_match, supporter_match) add « video » once the server has one (even null:
-- removed); the last change wins, whoever made it. Additive: three columns, two new functions, three functions
-- replaced with the same signatures and grants.

alter table public.matches
  add column video jsonb check (video is null or (video ->> 'provider' = 'TWITCH' and video ->> 'channel' ~ '^[a-z0-9_]{4,25}$')),
  add column video_set_at timestamptz,
  add column video_set_by uuid references auth.users (id) on delete set null;

-- The account may set the video of this match: staff of the club, or trusted spectator.
create function public.can_set_match_video(p_match_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.current_account() is not null and exists (
    select 1 from public.matches m
    where m.id = p_match_id
      and (public.is_member(m.club_id, array['SCORER', 'COACH', 'ADMIN'])
           or exists (
             select 1 from public.club_teams t
               join public.team_follows f on f.team_id = t.id and f.user_id = public.current_account()
               join public.club_subscriptions s on s.club_id = t.club_id and s.user_id = public.current_account()
             where t.id = m.team_id and t.followable)))
$$;

-- For the Spectator View of a signed-in account: may it set the video; its own name, STAFF or SUPPORTER and the team of
-- the match (the line « Connecté : … »); who made the last change and when (only to an account that may change it).
create function public.match_video_rights(p_match_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_match public.matches%rowtype;
begin
  if not public.can_set_match_video(p_match_id) then return jsonb_build_object('canSet', false); end if;
  select * into v_match from public.matches where id = p_match_id;
  return jsonb_build_object('canSet', true,
    'me', (select p.display_name from public.profiles p where p.id = public.current_account()),
    'as', case when public.is_member(v_match.club_id, array['SCORER', 'COACH', 'ADMIN']) then 'STAFF' else 'SUPPORTER' end,
    'team', (select t.name from public.club_teams t where t.id = v_match.team_id),
    'video', v_match.video, 'setAt', v_match.video_set_at,
    'setBy', (select p.display_name from public.profiles p where p.id = v_match.video_set_by));
end $$;

-- Sets (p_channel = a channel name), changes or removes (p_channel null or empty) the video of the match.
-- Setting needs the confirmation « J'ai l'autorisation de filmer et de diffuser ce match » (p_consent).
create function public.set_match_video(p_match_id uuid, p_channel text, p_consent boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_channel text := lower(btrim(coalesce(p_channel, ''))); v_video jsonb;
begin
  if public.current_account() is null then raise exception 'UNAUTHENTICATED'; end if;
  if not public.can_set_match_video(p_match_id) then raise exception 'NOT_FOUND'; end if;   -- missing or forbidden
  if v_channel = '' then
    v_video := null;
  else
    if v_channel !~ '^[a-z0-9_]{4,25}$' then raise exception 'INVALID_CHANNEL'; end if;
    if not coalesce(p_consent, false) then raise exception 'CONSENT_REQUIRED'; end if;
    v_video := jsonb_build_object('provider', 'TWITCH', 'channel', v_channel, 'setAt', now());
  end if;
  update public.matches set video = v_video, video_set_at = now(), video_set_by = public.current_account()
    where id = p_match_id;
  return jsonb_build_object('video', v_video);
end $$;

-- The video for a reader: nothing while the server never had one, else { video: … } (null when removed).
create function public.video_of(p_match public.matches) returns jsonb
language sql stable set search_path = '' as $$
  select case when p_match.video_set_at is null then '{}'::jsonb else jsonb_build_object('video', p_match.video) end
$$;

create or replace function public.shared_match(p_token text, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_link public.share_links%rowtype; v_match public.matches%rowtype;
begin
  select * into v_link from public.share_links
    where token_hash = public.token_hash(coalesce(p_token, '')) and scope = 'MATCH' and revoked_at is null
      and (expires_at is null or expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into v_match from public.matches where id = v_link.match_id;
  return jsonb_build_object('matchId', v_match.id, 'title', v_match.title, 'status', v_match.status,
    'lastSequence', v_match.last_sequence, 'events', public.public_events(v_match.id, p_after)) || public.video_of(v_match);
end $$;

create or replace function public.shared_club_match(p_token text, p_match_id uuid, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_link public.share_links%rowtype; v_match public.matches%rowtype;
begin
  select * into v_link from public.share_links
    where token_hash = public.token_hash(coalesce(p_token, '')) and scope = 'CLUB_LIVE' and revoked_at is null
      and (expires_at is null or expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into v_match from public.matches
    where id = p_match_id and club_id = v_link.club_id
      and (status = 'LIVE' or (status = 'ENDED' and exists (
        select 1 from public.match_events e
        where e.match_id = p_match_id and e.event_type = 'MATCH_ENDED' and e.received_at > now() - interval '30 minutes')));
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('matchId', v_match.id, 'title', v_match.title, 'status', v_match.status,
    'lastSequence', v_match.last_sequence, 'events', public.public_events(v_match.id, p_after)) || public.video_of(v_match);
end $$;

create or replace function public.supporter_match(p_match_id uuid, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_match public.matches%rowtype;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select m.* into v_match from public.matches m
    join public.club_teams t on t.id = m.team_id and t.followable
    join public.team_follows f on f.team_id = t.id and f.user_id = v_user
    join public.club_subscriptions s on s.club_id = t.club_id and s.user_id = v_user
    where m.id = p_match_id
      and (m.status = 'LIVE' or (m.status = 'ENDED' and exists (
        select 1 from public.match_events e
        where e.match_id = m.id and e.event_type = 'MATCH_ENDED' and e.received_at > now() - interval '30 minutes')));
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('matchId', v_match.id, 'title', v_match.title, 'status', v_match.status,
    'lastSequence', v_match.last_sequence, 'events', public.public_events(v_match.id, p_after)) || public.video_of(v_match);
end $$;

-- ---------------------------------------------------------------------------------------------- privileges
-- The columns follow the policy of matches (club members only); link holders and supporters read them through the
-- functions above.
revoke all on function public.can_set_match_video(uuid), public.match_video_rights(uuid),
  public.set_match_video(uuid, text, boolean), public.video_of(public.matches) from public, anon, authenticated;
grant execute on function public.match_video_rights(uuid) to authenticated;
grant execute on function public.set_match_video(uuid, text, boolean) to authenticated;
