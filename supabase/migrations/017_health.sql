-- 017: basic monitoring (TO_DO/RELEASE-1.0.md §2, SYS-SERVER-20; decided by the product owner on 2026-12-21).
-- One report of the state of the service, read by the platform administrator in the console (« Santé », UI-ADMIN-18)
-- and every night by GitHub Actions (supabase/health-check.mjs), which fails and e-mails the product owner when the
-- report holds an alert:
--   DB_SIZE              the database uses 80 % or more of the limit of the plan
--   CLUB_QUOTA           a club keeps 80 % or more of its match quota (015)
--   NOTIFICATION_STUCK   a match start was queued more than 10 minutes ago and never sent (007)
--   LIVE_SILENT          a LIVE match received nothing for 2 hours
--   SYNC_REJECTED        a device reported a refused event in the last 24 hours
-- Sync rejections are only known by the device: report_sync_rejection keeps the code, the match, the club and the
-- account, never the content of the event (privacy page, « Ce que voit l'éditeur »); kept 30 days.
-- Additive: one table, three functions.

create table public.sync_rejections (
  id bigint generated always as identity primary key,
  match_id uuid,                                           -- no foreign key: a match refused by create_match never existed
  club_id uuid references public.clubs (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  code text not null check (code in ('INVALID_REQUEST', 'INVALID_EVENT', 'EVENT_ID_PAYLOAD_MISMATCH', 'FORBIDDEN',
    'NOT_FOUND', 'QUOTA_REACHED', 'WRITER_CONFLICT', 'CLIENT_SEQUENCE_GAP', 'OTHER')),
  reported_at timestamptz not null default now()
);
create index sync_rejections_at_idx on public.sync_rejections (reported_at desc);
alter table public.sync_rejections enable row level security;
revoke all on public.sync_rejections from anon, authenticated;

-- A device reports an event the server refused for good (the outbox sets it aside as REJECTED or CONFLICT).
-- At most 50 reports per account and day: beyond, they are ignored. The club is the club of the match when it exists.
create function public.report_sync_rejection(p_match_id uuid, p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_code text := upper(coalesce(p_code, ''));
begin
  if public.current_account() is null then raise exception 'UNAUTHENTICATED'; end if;
  if v_code not in ('INVALID_REQUEST', 'INVALID_EVENT', 'EVENT_ID_PAYLOAD_MISMATCH', 'FORBIDDEN', 'NOT_FOUND',
                    'QUOTA_REACHED', 'WRITER_CONFLICT', 'CLIENT_SEQUENCE_GAP') then
    v_code := 'OTHER';
  end if;
  delete from public.sync_rejections where reported_at < now() - interval '30 days';
  if (select count(*) from public.sync_rejections
      where user_id = public.current_account() and reported_at > now() - interval '1 day') >= 50 then
    return;
  end if;
  insert into public.sync_rejections (match_id, club_id, user_id, code)
    values (p_match_id, (select club_id from public.matches where id = p_match_id), public.current_account(), v_code);
end $$;

-- The report. Called by the owner of the database (nightly check) or through admin_health (platform administrator).
-- p_db_limit_bytes: the database size of the plan (8 GB on the Pro plan).
create function public.health_report(p_db_limit_bytes bigint default 8589934592) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_db bigint := pg_database_size(current_database());
  v_clubs jsonb; v_stuck jsonb; v_silent jsonb; v_rej jsonb; v_rej_day integer; v_alerts jsonb := '[]'::jsonb;
begin
  select coalesce(jsonb_agg(x order by x ->> 'club'), '[]'::jsonb) into v_clubs from (
    select jsonb_build_object('clubId', c.id, 'club', c.name, 'used', count(m.id), 'quota', c.match_quota) as x
    from public.clubs c join public.matches m on m.club_id = c.id
    group by c.id
    having count(m.id) >= 0.8 * c.match_quota) q;

  select coalesce(jsonb_agg(x order by x ->> 'queuedAt'), '[]'::jsonb) into v_stuck from (
    select jsonb_build_object('matchId', m.id, 'title', m.title, 'club', c.name, 'queuedAt', n.queued_at) as x
    from public.match_notifications n join public.matches m on m.id = n.match_id join public.clubs c on c.id = m.club_id
    where n.sent_at is null and n.queued_at < now() - interval '10 minutes'
      and n.queued_at > now() - interval '7 days') q;

  select coalesce(jsonb_agg(x order by x ->> 'lastEventAt'), '[]'::jsonb) into v_silent from (
    select jsonb_build_object('matchId', m.id, 'title', m.title, 'club', c.name, 'lastEventAt', e.last_at) as x
    from public.matches m join public.clubs c on c.id = m.club_id
    cross join lateral (select max(received_at) as last_at from public.match_events where match_id = m.id) e
    where m.status = 'LIVE' and coalesce(e.last_at, m.created_at) < now() - interval '2 hours') q;

  select jsonb_build_object(
      'total', count(*),
      'byCode', coalesce((select jsonb_agg(jsonb_build_object('code', code, 'n', n) order by n desc, code)
                          from (select code, count(*) as n from public.sync_rejections
                                where reported_at > now() - interval '7 days' group by code) b), '[]'::jsonb),
      'recent', coalesce((select jsonb_agg(jsonb_build_object('code', r.code, 'matchId', r.match_id, 'title', m.title,
                                                              'club', c.name, 'at', r.reported_at) order by r.reported_at desc)
                          from (select * from public.sync_rejections where reported_at > now() - interval '7 days'
                                order by reported_at desc limit 20) r
                          left join public.matches m on m.id = r.match_id
                          left join public.clubs c on c.id = r.club_id), '[]'::jsonb))
    into v_rej
    from public.sync_rejections where reported_at > now() - interval '7 days';
  select count(*) into v_rej_day from public.sync_rejections where reported_at > now() - interval '1 day';

  if v_db >= 0.8 * p_db_limit_bytes then v_alerts := v_alerts || '"DB_SIZE"'; end if;
  if jsonb_array_length(v_clubs) > 0 then v_alerts := v_alerts || '"CLUB_QUOTA"'; end if;
  if jsonb_array_length(v_stuck) > 0 then v_alerts := v_alerts || '"NOTIFICATION_STUCK"'; end if;
  if jsonb_array_length(v_silent) > 0 then v_alerts := v_alerts || '"LIVE_SILENT"'; end if;
  if v_rej_day > 0 then v_alerts := v_alerts || '"SYNC_REJECTED"'; end if;

  return jsonb_build_object(
    'checkedAt', now(),
    'alerts', v_alerts,
    'db', jsonb_build_object('bytes', v_db, 'limitBytes', p_db_limit_bytes),
    'clubsNearQuota', v_clubs,
    'stuckNotifications', v_stuck,
    'silentLive', v_silent,
    'rejections', v_rej || jsonb_build_object('lastDay', v_rej_day),
    'activity', jsonb_build_object(
      'events24h', (select count(*) from public.match_events where received_at > now() - interval '1 day'),
      'notificationsSent7d', (select count(*) from public.match_notifications where sent_at > now() - interval '7 days'),
      'live', (select count(*) from public.matches where status = 'LIVE')));
end $$;

-- The console (« Santé »): the platform administrator only.
create function public.admin_health(p_db_limit_bytes bigint default 8589934592) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'FORBIDDEN'; end if;
  return public.health_report(p_db_limit_bytes);
end $$;

revoke all on function public.report_sync_rejection(uuid, text), public.health_report(bigint),
  public.admin_health(bigint) from public, anon, authenticated;
grant execute on function public.report_sync_rejection(uuid, text), public.admin_health(bigint) to authenticated;
