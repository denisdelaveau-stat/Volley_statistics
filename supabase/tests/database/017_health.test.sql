-- pgTAP: migration 017 (basic monitoring, SYS-SERVER-20): devices report refused events (code only), the platform reads
-- the health report, the alerts name what crosses a threshold. The test project holds other data: the checks look
-- for the rows of this test, never for an empty report.
begin;
select plan(16);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function tests.act_as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon', 'is_anonymous', true)::text, true);
  perform set_config('role', 'anon', true);
end $$;
create function tests.ev(p_n int, p_id text, p_type text, p_payload jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object('eventId', p_id, 'eventType', p_type, 'schemaVersion', '3.0.0', 'correlationId', 'c-' || p_id,
    'provenance', 'LIVE_CAPTURE', 'clientSequence', p_n, 'payload', p_payload)
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- A admin of the club « Santé 17 »; P the platform administrator.
insert into auth.users (id, aud, role, email) values
  ('17171717-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a17@test.local'),
  ('17171717-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'p17@test.local');
insert into public.platform_admins (user_id) values ('17171717-0000-0000-0000-000000000003');
update public.profiles set can_create_club = true where id = '17171717-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('17171717-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Santé Volley 17')::text;
select public.create_match('17171717-0000-0000-0000-0000000000a1', (select v::uuid from t_ids where k = 'club'), 'Santé_vs_Nice');
select public.create_match('17171717-0000-0000-0000-0000000000a2', (select v::uuid from t_ids where k = 'club'), 'Santé_vs_Cannes');
select public.create_match('17171717-0000-0000-0000-0000000000a3', (select v::uuid from t_ids where k = 'club'), 'Santé_vs_Antibes');
select public.ingest_events('17171717-0000-0000-0000-0000000000a1', 'dev-17', jsonb_build_array(
  tests.ev(1, 'h1', 'MATCH_CREATED', '{"match":{"id":"x"}}'),
  tests.ev(2, 'h2', 'MATCH_STARTED')));

-- A device reports refused events: the code, the match and the club are kept, nothing of the event.
select lives_ok($$select public.report_sync_rejection('17171717-0000-0000-0000-0000000000a1', 'QUOTA_REACHED')$$,
  'a device reports a refused event');
select lives_ok($$select public.report_sync_rejection(null, 'something new')$$, 'an unknown code is accepted');
reset role;
select is((select club_id::text from public.sync_rejections where match_id = '17171717-0000-0000-0000-0000000000a1'),
  (select v from t_ids where k = 'club'), 'the report names the club of the match');
select is((select code from public.sync_rejections where user_id = '17171717-0000-0000-0000-000000000001' and match_id is null),
  'OTHER', 'an unknown code is kept as OTHER');
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'sync_rejections'),
  6, 'six columns: no payload, no event content');

-- At most 50 reports per account and day.
do $$ begin perform tests.act_as('17171717-0000-0000-0000-000000000001'); end $$;
do $$ begin for i in 1..60 loop perform public.report_sync_rejection(null, 'NOT_FOUND'); end loop; end $$;
reset role;
select is((select count(*)::int from public.sync_rejections where user_id = '17171717-0000-0000-0000-000000000001'), 50,
  'a device cannot fill the table: 50 reports a day at most');

do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$select public.report_sync_rejection(null, 'NOT_FOUND')$$, '42501', null, 'a visitor cannot report');
select throws_ok($$select public.admin_health()$$, '42501', null, 'a visitor cannot read the report');

do $$ begin perform tests.act_as('17171717-0000-0000-0000-000000000001'); end $$;
select throws_ok($$select public.admin_health()$$, 'P0001', 'FORBIDDEN', 'a club admin does not read the report');
select throws_ok($$select public.health_report()$$, '42501', null, 'nor the internal report');

-- The thresholds: the club at its quota, a notification stuck, a live match silent for 3 hours. Events are append only
-- (001): the silent match is a LIVE match with no event, created 3 hours ago.
reset role;
update public.clubs set match_quota = 3 where id = (select v::uuid from t_ids where k = 'club');
update public.matches set status = 'LIVE', created_at = now() - interval '3 hours'
  where id = '17171717-0000-0000-0000-0000000000a3';
delete from public.match_notifications where match_id = '17171717-0000-0000-0000-0000000000a1';
insert into public.match_notifications (match_id, queued_at) values ('17171717-0000-0000-0000-0000000000a1', now() - interval '20 minutes');

do $$ begin perform tests.act_as('17171717-0000-0000-0000-000000000003'); end $$;
create temp table t_report as select public.admin_health() as r;
select ok((select r -> 'alerts' from t_report) @> '["CLUB_QUOTA", "NOTIFICATION_STUCK", "LIVE_SILENT", "SYNC_REJECTED"]',
  'the platform reads the report and its alerts');
select ok((select r -> 'clubsNearQuota' from t_report) @> '[{"club": "Santé Volley 17", "used": 3, "quota": 3}]',
  'the club at its quota is named');
select ok((select r -> 'stuckNotifications' from t_report) @> '[{"title": "Santé_vs_Nice"}]', 'the stuck notification is named');
select ok((select r -> 'silentLive' from t_report) @> '[{"title": "Santé_vs_Antibes"}]', 'the silent live match is named');

select ok((select (r -> 'rejections' -> 'byCode') @> '[{"code": "QUOTA_REACHED"}]' from t_report), 'the refusals are counted by code');

-- The nightly check calls the report as the owner of the database, with the size of the plan.
reset role;
select ok(public.health_report(1) -> 'alerts' @> '["DB_SIZE"]', 'a database over 80 % of the plan raises DB_SIZE');

select * from finish();
rollback;
