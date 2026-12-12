-- 007: start-of-match notification (slice D2, SYS-SHARE-42). A supporter who ticked a team and allowed notifications on a
-- device receives ONE Web Push when a match of that team starts. The sender is the Edge Function `notify-match-start`
-- (supabase/functions), woken by a database webhook on match_notifications; its VAPID private key lives only in the
-- secrets of the project. Nothing here is readable by a client: functions only.
--   push_subscriptions   one line per device of a supporter (endpoint and keys given by the browser)
--   match_notifications  the queue: one line per match, created at most once, when the match has started AND has a team

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (length(endpoint) between 20 and 2000),
  p256dh text not null check (length(p256dh) between 20 and 200),
  auth text not null check (length(auth) between 10 and 100),
  created_at timestamptz not null default now()
);
create table public.match_notifications (
  match_id uuid primary key references public.matches (id) on delete cascade,
  queued_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.push_subscriptions enable row level security;
alter table public.match_notifications enable row level security;
revoke all on public.push_subscriptions, public.match_notifications from anon, authenticated;

-- ---------------------------------------------------------------------------------------------- the supporter's device

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (v_user, p_endpoint, p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = v_user, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create function public.remove_push_subscription(p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = v_user;
end $$;

-- ---------------------------------------------------------------------------------------------- the queue

-- A match is queued once, when it has a team and its MATCH_STARTED was received less than 15 minutes ago (a match
-- synchronized late never wakes anyone).
create function public.queue_match_notification(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.match_notifications (match_id)
  select m.id from public.matches m
  where m.id = p_match and m.team_id is not null
    and exists (select 1 from public.match_events e
                where e.match_id = m.id and e.event_type = 'MATCH_STARTED' and e.received_at > now() - interval '15 minutes')
  on conflict (match_id) do nothing;
end $$;

create function public.match_started_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.queue_match_notification(new.match_id);
  return new;
end $$;
create trigger match_events_started after insert on public.match_events
  for each row when (new.event_type = 'MATCH_STARTED') execute function public.match_started_trigger();

-- The team can arrive after MATCH_STARTED (it is told by the capture device once the match exists): same rule.
create or replace function public.register_match_team(p_match_id uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_team uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  select club_id into v_club from public.matches where id = p_match_id;
  if v_club is null or not public.is_member(v_club, array['SCORER', 'COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  if length(v_name) not between 1 and 80 then raise exception 'INVALID_REQUEST'; end if;
  insert into public.club_teams (club_id, name) values (v_club, v_name)
    on conflict (club_id, name) do update set name = excluded.name
    returning id into v_team;
  update public.matches set team_id = v_team where id = p_match_id;
  perform public.queue_match_notification(p_match_id);
  return v_team;
end $$;

-- ---------------------------------------------------------------------------------------------- the sender (service role only)

-- What the Edge Function needs: the names of the match and the devices of the supporters who follow its team (followable
-- team, subscription to the club still there). Nothing else about the supporters.
create function public.notification_targets(p_match uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_title text; v_team uuid; v_sent timestamptz;
begin
  select m.title, m.team_id, n.sent_at into v_title, v_team, v_sent
    from public.matches m join public.match_notifications n on n.match_id = m.id where m.id = p_match;
  if v_title is null or v_sent is not null then return jsonb_build_object('title', null, 'devices', '[]'::jsonb); end if;
  return jsonb_build_object('title', v_title, 'devices', coalesce((
    select jsonb_agg(jsonb_build_object('endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth))
    from public.club_teams t
      join public.team_follows f on f.team_id = t.id
      join public.club_subscriptions s on s.club_id = t.club_id and s.user_id = f.user_id
      join public.push_subscriptions p on p.user_id = f.user_id
    where t.id = v_team and t.followable), '[]'::jsonb));
end $$;

create function public.mark_notification_sent(p_match uuid) returns void
language sql security definer set search_path = '' as $$
  update public.match_notifications set sent_at = now() where match_id = p_match and sent_at is null;
$$;

create function public.drop_push_endpoint(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint;
$$;

revoke execute on function public.save_push_subscription(text, text, text), public.remove_push_subscription(text),
  public.queue_match_notification(uuid), public.match_started_trigger(), public.notification_targets(uuid),
  public.mark_notification_sent(uuid), public.drop_push_endpoint(text) from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
grant execute on function public.remove_push_subscription(text) to authenticated;
grant execute on function public.notification_targets(uuid), public.mark_notification_sent(uuid),
  public.drop_push_endpoint(text) to service_role;
