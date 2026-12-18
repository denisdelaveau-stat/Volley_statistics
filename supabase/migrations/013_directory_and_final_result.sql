-- 013: club directory and public teams (spectator onboarding S4, SYS-SHARE-47, -48), final result notification and
-- notification choices per followed team (S5, SYS-SHARE-49).
--   clubs.listed, clubs.city     the club appears in the directory « Clubs » only when its ADMIN turns it on, with a
--                                city; a personal club never does (default: not listed)
--   club_teams.is_public          three levels per team: not followable / by link (followable, as before) / public
--                                (followable AND public: shown on the club page, its live matches watched without link)
--   club_directory()             anyone: the listed clubs, their number of public teams, the live matches of these teams
--   club_public_page(club)       anyone: a listed club and its public teams (followed: for the signed-in account)
--   public_match(match, after)   anyone: a match of a public team of a listed club, live or ended < 30 minutes ago
--   public_notify_target(match)  anyone: the team of that match, to follow it from the Spectator View
--   follow_public_team(team)     signed in: subscribes to the club (channel « directory ») and follows the team
--   team_follows.notify_start, notify_end   what the follower wants, per team (both on by default)
--   match_notifications.kind     START (007) or END (MATCH_ENDED received); notification_targets(match, kind)

-- ---------------------------------------------------------------------------------------------- data

alter table public.clubs add column listed boolean not null default false;
alter table public.clubs add column city text check (city is null or length(btrim(city)) between 1 and 80);
alter table public.club_teams add column is_public boolean not null default false;
alter table public.club_teams add constraint club_teams_public_is_followable check (not is_public or followable);
grant select (id, club_id, name, followable, is_public) on public.club_teams to authenticated;

alter table public.club_subscriptions drop constraint club_subscriptions_source_check;
alter table public.club_subscriptions add constraint club_subscriptions_source_check
  check (source in ('qr', 'poster', 'insta', 'invite', 'notify', 'directory', 'link'));

alter table public.team_follows add column notify_start boolean not null default true;
alter table public.team_follows add column notify_end boolean not null default true;

alter table public.match_notifications add column kind text not null default 'START' check (kind in ('START', 'END'));
alter table public.match_notifications drop constraint match_notifications_pkey;
alter table public.match_notifications add primary key (match_id, kind);

-- ---------------------------------------------------------------------------------------------- the club side

-- Turning a team off also takes it out of the directory (a public team is followable).
create or replace function public.set_team_followable(p_team uuid, p_followable boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.is_member(v_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  update public.club_teams set followable = coalesce(p_followable, false), is_public = is_public and coalesce(p_followable, false)
    where id = p_team;
  if not coalesce(p_followable, false) then delete from public.team_follows where team_id = p_team; end if;
end $$;

-- NONE (not followable), LINK (followable, by link only), PUBLIC (followable and on the club page).
create function public.set_team_visibility(p_team uuid, p_level text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.club_teams where id = p_team;
  if v_club is null or not public.is_member(v_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  if p_level is null or p_level not in ('NONE', 'LINK', 'PUBLIC') then raise exception 'INVALID_REQUEST'; end if;
  update public.club_teams set followable = p_level <> 'NONE', is_public = p_level = 'PUBLIC' where id = p_team;
  if p_level = 'NONE' then delete from public.team_follows where team_id = p_team; end if;
end $$;

create or replace function public.team_follow_counts(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member(p_club, array['COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'followable', t.followable,
      'public', t.is_public, 'followers', (select count(*) from public.team_follows f where f.team_id = t.id)) order by t.name)
    from public.club_teams t where t.club_id = p_club), '[]'::jsonb);
end $$;

-- The directory settings of the club: { listed, city, personal }.
create function public.club_directory_settings(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_club public.clubs%rowtype;
begin
  if not public.is_member(p_club, array['COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  select * into v_club from public.clubs where id = p_club;
  return jsonb_build_object('listed', v_club.listed, 'city', v_club.city, 'personal', v_club.kind = 'PERSONAL');
end $$;

create function public.set_club_directory(p_club uuid, p_listed boolean, p_city text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_city text := nullif(btrim(coalesce(p_city, '')), ''); v_kind text;
begin
  if not public.is_member(p_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  select kind into v_kind from public.clubs where id = p_club;
  if coalesce(p_listed, false) and v_kind = 'PERSONAL' then raise exception 'PERSONAL'; end if;
  if coalesce(p_listed, false) and v_city is null then raise exception 'CITY_NEEDED'; end if;
  if v_city is not null and length(v_city) > 80 then raise exception 'INVALID_REQUEST'; end if;
  update public.clubs set listed = coalesce(p_listed, false), city = v_city where id = p_club;
end $$;

-- ---------------------------------------------------------------------------------------------- anyone

-- The score of a match, like the club list (last ACTION_RECORDED).
create function public.match_score(p_match uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('set', a.payload -> 'set', 'a', a.payload -> 'scoreA', 'b', a.payload -> 'scoreB')
  from public.match_events a where a.match_id = p_match and a.event_type = 'ACTION_RECORDED'
  order by a.server_sequence desc limit 1
$$;

create function public.club_directory() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('clubId', c.id, 'name', c.name, 'city', c.city,
      'publicTeams', (select count(*) from public.club_teams t where t.club_id = c.id and t.is_public),
      'live', coalesce((select jsonb_agg(jsonb_build_object('matchId', m.id, 'title', m.title, 'team', t.name,
            'score', public.match_score(m.id)) order by m.created_at desc)
          from public.matches m join public.club_teams t on t.id = m.team_id and t.is_public
          where t.club_id = c.id and m.status = 'LIVE'), '[]'::jsonb)) order by lower(c.name)), '[]'::jsonb)
  from public.clubs c where c.listed and c.kind = 'CLUB'
$$;

create function public.club_public_page(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_club public.clubs%rowtype; v_user uuid := public.current_account();
begin
  select * into v_club from public.clubs where id = p_club and listed and kind = 'CLUB';
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('clubId', v_club.id, 'name', v_club.name, 'city', v_club.city, 'teams', coalesce((
    select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name,
      'followed', v_user is not null and exists (select 1 from public.team_follows f where f.team_id = t.id and f.user_id = v_user),
      'live', (select jsonb_build_object('matchId', m.id, 'title', m.title, 'score', public.match_score(m.id))
               from public.matches m where m.team_id = t.id and m.status = 'LIVE' order by m.created_at desc limit 1))
      order by lower(t.name))
    from public.club_teams t where t.club_id = v_club.id and t.is_public), '[]'::jsonb));
end $$;

-- Same shape as shared_match / supporter_match, filtered like every public reader.
create function public.public_match(p_match_id uuid, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_match public.matches%rowtype;
begin
  select m.* into v_match from public.matches m
    join public.club_teams t on t.id = m.team_id and t.is_public
    join public.clubs c on c.id = t.club_id and c.listed and c.kind = 'CLUB'
    where m.id = p_match_id
      and (m.status = 'LIVE' or (m.status = 'ENDED' and exists (
        select 1 from public.match_events e
        where e.match_id = m.id and e.event_type = 'MATCH_ENDED' and e.received_at > now() - interval '30 minutes')));
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('matchId', v_match.id, 'title', v_match.title, 'status', v_match.status,
    'lastSequence', v_match.last_sequence, 'events', public.public_events(v_match.id, p_after));
end $$;

-- The team of a public match, for « 🔔 ÊTRE PRÉVENU » in the Spectator View: { teamId, team, club, followed }.
create function public.public_notify_target(p_match_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_team public.club_teams%rowtype; v_club text;
begin
  select t.* into v_team from public.matches m
    join public.club_teams t on t.id = m.team_id and t.is_public
    join public.clubs c on c.id = t.club_id and c.listed and c.kind = 'CLUB'
    where m.id = p_match_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  select name into v_club from public.clubs where id = v_team.club_id;
  return jsonb_build_object('teamId', v_team.id, 'team', v_team.name, 'club', v_club,
    'followed', v_user is not null and exists (select 1 from public.team_follows f where f.user_id = v_user and f.team_id = v_team.id));
end $$;

create function public.follow_public_team(p_team uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_team public.club_teams%rowtype; v_club text;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select t.* into v_team from public.club_teams t join public.clubs c on c.id = t.club_id and c.listed and c.kind = 'CLUB'
    where t.id = p_team and t.is_public;
  if not found then raise exception 'NOT_FOUND'; end if;
  insert into public.club_subscriptions (user_id, club_id, source) values (v_user, v_team.club_id, 'directory')
    on conflict do nothing;
  insert into public.team_follows (user_id, team_id) values (v_user, v_team.id) on conflict do nothing;
  select name into v_club from public.clubs where id = v_team.club_id;
  return jsonb_build_object('teamId', v_team.id, 'team', v_team.name, 'club', v_club, 'followed', true);
end $$;

create or replace function public.subscription_sources(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member(p_club, array['COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'total', (select count(*) from public.club_subscriptions where club_id = p_club),
    'sources', (select jsonb_agg(jsonb_build_object('source', k.source, 'n',
        (select count(*) from public.club_subscriptions s
          where s.club_id = p_club and coalesce(s.source, 'link') = k.source)) order by k.ord)
      from (values ('qr', 1), ('poster', 2), ('insta', 3), ('invite', 4), ('notify', 5), ('directory', 6), ('link', 7))
        as k (source, ord)));
end $$;

-- ---------------------------------------------------------------------------------------------- the follower's choices

create function public.set_follow_notify(p_team uuid, p_start boolean, p_end boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  update public.team_follows set notify_start = coalesce(p_start, notify_start), notify_end = coalesce(p_end, notify_end)
    where user_id = v_user and team_id = p_team;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

create or replace function public.my_subscriptions() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('clubId', c.id, 'name', c.name, 'teams', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'followed', f.user_id is not null,
        'notifyStart', coalesce(f.notify_start, true), 'notifyEnd', coalesce(f.notify_end, true)) order by t.name)
      from public.club_teams t left join public.team_follows f on f.team_id = t.id and f.user_id = v_user
      where t.club_id = c.id and t.followable), '[]'::jsonb)) order by c.name)
    from public.club_subscriptions s join public.clubs c on c.id = s.club_id where s.user_id = v_user), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------------------------- the queue

create or replace function public.queue_match_notification(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.match_notifications (match_id, kind)
  select m.id, 'START' from public.matches m
  where m.id = p_match and m.team_id is not null
    and exists (select 1 from public.match_events e
                where e.match_id = m.id and e.event_type = 'MATCH_STARTED' and e.received_at > now() - interval '15 minutes')
  on conflict (match_id, kind) do nothing;
end $$;

-- The end of a match with a team: queued once, when MATCH_ENDED arrives (a match sent late never wakes anyone).
create function public.match_ended_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.match_notifications (match_id, kind)
  select m.id, 'END' from public.matches m where m.id = new.match_id and m.team_id is not null
    and new.received_at > now() - interval '15 minutes'
  on conflict (match_id, kind) do nothing;
  return new;
end $$;
create trigger match_events_ended after insert on public.match_events
  for each row when (new.event_type = 'MATCH_ENDED') execute function public.match_ended_trigger();

-- The sets of a match: the last ACTION_RECORDED of each set; { setsA, setsB, sets: [{ a, b }] }.
create function public.match_result(p_match uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with last as (
    select distinct on ((a.payload ->> 'set')) (a.payload ->> 'set')::int as s,
      (a.payload ->> 'scoreA')::int as a, (a.payload ->> 'scoreB')::int as b
    from public.match_events a
    where a.match_id = p_match and a.event_type = 'ACTION_RECORDED' and a.payload ->> 'set' ~ '^\d+$'
      and a.payload ->> 'scoreA' ~ '^\d+$' and a.payload ->> 'scoreB' ~ '^\d+$'
    order by (a.payload ->> 'set'), a.server_sequence desc)
  select jsonb_build_object('setsA', count(*) filter (where a > b), 'setsB', count(*) filter (where b > a),
    'sets', coalesce(jsonb_agg(jsonb_build_object('a', a, 'b', b) order by s), '[]'::jsonb))
  from last
$$;

drop function public.notification_targets(uuid);
create function public.notification_targets(p_match uuid, p_kind text default 'START') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_title text; v_team uuid; v_sent timestamptz; v_kind text := coalesce(p_kind, 'START');
begin
  select m.title, m.team_id, n.sent_at into v_title, v_team, v_sent
    from public.matches m join public.match_notifications n on n.match_id = m.id and n.kind = v_kind where m.id = p_match;
  if v_title is null or v_sent is not null then return jsonb_build_object('title', null, 'devices', '[]'::jsonb); end if;
  return jsonb_build_object('title', v_title, 'kind', v_kind,
    'result', case when v_kind = 'END' then public.match_result(p_match) end,
    'devices', coalesce((
    select jsonb_agg(jsonb_build_object('endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth))
    from public.club_teams t
      join public.team_follows f on f.team_id = t.id
        and (case when v_kind = 'END' then f.notify_end else f.notify_start end)
      join public.club_subscriptions s on s.club_id = t.club_id and s.user_id = f.user_id
      join public.push_subscriptions p on p.user_id = f.user_id
    where t.id = v_team and t.followable), '[]'::jsonb));
end $$;

drop function public.mark_notification_sent(uuid);
create function public.mark_notification_sent(p_match uuid, p_kind text default 'START') returns void
language sql security definer set search_path = '' as $$
  update public.match_notifications set sent_at = now()
  where match_id = p_match and kind = coalesce(p_kind, 'START') and sent_at is null;
$$;

-- ---------------------------------------------------------------------------------------------- privileges
revoke all on function public.set_team_visibility(uuid, text), public.club_directory_settings(uuid),
  public.set_club_directory(uuid, boolean, text), public.match_score(uuid), public.club_directory(),
  public.club_public_page(uuid), public.public_match(uuid, bigint), public.public_notify_target(uuid),
  public.follow_public_team(uuid),
  public.set_follow_notify(uuid, boolean, boolean), public.match_ended_trigger(), public.match_result(uuid),
  public.notification_targets(uuid, text), public.mark_notification_sent(uuid, text) from public, anon, authenticated;
grant execute on function public.set_team_visibility(uuid, text), public.club_directory_settings(uuid),
  public.set_club_directory(uuid, boolean, text), public.follow_public_team(uuid),
  public.set_follow_notify(uuid, boolean, boolean) to authenticated;
grant execute on function public.club_directory(), public.club_public_page(uuid), public.public_match(uuid, bigint),
  public.public_notify_target(uuid) to anon, authenticated;
grant execute on function public.notification_targets(uuid, text), public.mark_notification_sent(uuid, text)
  to service_role;
