-- pgTAP: migration 007 (start-of-match notification, slice D2). SYS-SHARE-42.
begin;
select plan(14);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function tests.act_as_anonymous_account(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', true)::text, true);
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

-- C coach/admin, S supporter who follows the team, X supporter who does not
insert into auth.users (id, aud, role, email) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'c7@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 's7@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'x7@test.local');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated, service_role;

do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', id::text from public.clubs where created_by = 'eeeeeeee-0000-0000-0000-000000000001';
select public.create_match('77777777-0000-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'U18_vs_Nice');
select public.create_match('77777777-0000-0000-0000-00000000000b', (select v::uuid from t_ids where k = 'club'), 'U15_vs_Cannes');
insert into t_ids select 'team', public.register_match_team('77777777-0000-0000-0000-00000000000a', 'U18')::text;
select public.set_team_followable((select v::uuid from t_ids where k = 'team'), true);
insert into t_ids select 'link', public.create_subscription_link((select v::uuid from t_ids where k = 'club'));

do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select public.accept_subscription((select v from t_ids where k = 'link'));
select public.follow_team((select v::uuid from t_ids where k = 'team'), true);
select lives_ok($$select public.save_push_subscription('https://push.example/endpoint-of-s', 'p256dh-key-of-the-device-s', 'auth-key-s-0001')$$,
  'a supporter saves the push subscription of a device');
select throws_ok($$select * from public.push_subscriptions$$, '42501', null, 'and cannot read the table of subscriptions');
select throws_ok($$select public.notification_targets('77777777-0000-0000-0000-00000000000a')$$, '42501', null,
  'nor the list of the devices to notify');

do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000003'); end $$;
select public.save_push_subscription('https://push.example/endpoint-of-x', 'p256dh-key-of-the-device-x', 'auth-key-x-0001');
select public.remove_push_subscription('https://push.example/endpoint-of-s');

do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$select public.save_push_subscription('https://push.example/endpoint-anon', 'p256dh-key-of-the-device-a', 'auth-key-a-0001')$$,
  '42501', null, 'a visitor with no account cannot save a subscription');

do $$ begin perform set_config('role', 'postgres', true); end $$;
select is((select count(*)::int from public.push_subscriptions where endpoint like '%endpoint-of-s'), 1,
  'a supporter cannot remove the subscription of another');
-- Only the matches of this file: the TEST project also holds the queue lines of the end-to-end suite.
select is((select count(*)::int from public.match_notifications where match_id::text like '77777777-0000-0000-0000-%'), 0,
  'nothing is queued before the match starts');

do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
select public.ingest_events('77777777-0000-0000-0000-00000000000a', 'dev-7', jsonb_build_array(
  tests.ev(1, 'h1', 'MATCH_CREATED', '{"match":{"id":"x"}}'), tests.ev(2, 'h2', 'MATCH_STARTED')));
select public.ingest_events('77777777-0000-0000-0000-00000000000b', 'dev-7', jsonb_build_array(
  tests.ev(1, 'h3', 'MATCH_CREATED', '{"match":{"id":"y"}}'), tests.ev(2, 'h4', 'MATCH_STARTED')));
do $$ begin perform set_config('role', 'postgres', true); end $$;
select is((select count(*)::int from public.match_notifications where match_id = '77777777-0000-0000-0000-00000000000a'), 1,
  'the start of a match with a team is queued once');
select is((select count(*)::int from public.match_notifications where match_id = '77777777-0000-0000-0000-00000000000b'), 0,
  'a match with no team is not queued');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
select public.register_match_team('77777777-0000-0000-0000-00000000000b', 'U15');
do $$ begin perform set_config('role', 'postgres', true); end $$;
select is((select count(*)::int from public.match_notifications where match_id = '77777777-0000-0000-0000-00000000000b'), 1,
  'it is queued when the team arrives after the start');

do $$ begin perform set_config('role', 'service_role', true); end $$;
select is(jsonb_array_length(public.notification_targets('77777777-0000-0000-0000-00000000000a') -> 'devices'), 1,
  'the sender gets the device of the supporter who follows the team, not the one of the other account');
select is(public.notification_targets('77777777-0000-0000-0000-00000000000a') ->> 'title', 'U18_vs_Nice', 'with the names of the match');
select is(jsonb_array_length(public.notification_targets('77777777-0000-0000-0000-00000000000b') -> 'devices'), 0,
  'a team nobody follows has no device');
select public.mark_notification_sent('77777777-0000-0000-0000-00000000000a');
select is(public.notification_targets('77777777-0000-0000-0000-00000000000a') ->> 'title', null, 'a match already notified gives nothing again');
select public.drop_push_endpoint('https://push.example/endpoint-of-s');
do $$ begin perform set_config('role', 'postgres', true); end $$;
select is((select count(*)::int from public.push_subscriptions where endpoint like '%endpoint-of-s'), 0, 'a dead endpoint is dropped');

select * from finish();
rollback;
