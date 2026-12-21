-- pgTAP: migration 018 (a notification is claimed before it is sent; audit of 2026-12-19, lot A point 3). SYS-SHARE-42.
begin;
select plan(9);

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
  ('e018e018-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'c7-18@test.local'),
  ('e018e018-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 's7-18@test.local'),
  ('e018e018-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'x7-18@test.local');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated, service_role;

do $$ begin perform tests.act_as('e018e018-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', id::text from public.clubs where created_by = 'e018e018-0000-0000-0000-000000000001';
select public.create_match('18181818-0000-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'U18_vs_Nice');
select public.create_match('18181818-0000-0000-0000-00000000000b', (select v::uuid from t_ids where k = 'club'), 'U15_vs_Cannes');
insert into t_ids select 'team', public.register_match_team('18181818-0000-0000-0000-00000000000a', 'U18')::text;
select public.set_team_followable((select v::uuid from t_ids where k = 'team'), true);
insert into t_ids select 'link', public.create_subscription_link((select v::uuid from t_ids where k = 'club'));

do $$ begin perform tests.act_as('e018e018-0000-0000-0000-000000000002'); end $$;
select public.accept_subscription((select v from t_ids where k = 'link'));
select public.follow_team((select v::uuid from t_ids where k = 'team'), true);
select public.save_push_subscription('https://push.example/endpoint-18', 'p256dh-key-of-the-device-18', 'auth-key-18-0001');

do $$ begin perform tests.act_as('e018e018-0000-0000-0000-000000000001'); end $$;
select public.ingest_events('18181818-0000-0000-0000-00000000000a', 'dev-18', jsonb_build_array(
  tests.ev(1, 'n18a', 'MATCH_CREATED', '{"match":{"id":"x"}}'), tests.ev(2, 'n18b', 'MATCH_STARTED')));

do $$ begin perform set_config('role', 'service_role', true); end $$;
create temp table t_claims (n int, r jsonb);
insert into t_claims select 1, public.claim_notification('18181818-0000-0000-0000-00000000000a');
insert into t_claims select 2, public.claim_notification('18181818-0000-0000-0000-00000000000a');
select is((select r ->> 'claimed' from t_claims where n = 1), 'true', 'the first call claims the notification');
select is((select jsonb_array_length(r -> 'devices') from t_claims where n = 1), 1, 'with the device of the supporter');
select is((select r ->> 'title' from t_claims where n = 1), 'U18_vs_Nice', 'and the names of the match');
select is((select r ->> 'claimed' from t_claims where n = 2), 'false', 'a second call (webhook delivered twice) claims nothing');
select is((select jsonb_array_length(r -> 'devices') from t_claims where n = 2), 0, 'and gets no device to send to');
select is(public.notification_targets('18181818-0000-0000-0000-00000000000a') ->> 'title', null,
  'once claimed, the notification counts as sent');
select is(public.claim_notification('18181818-0000-0000-0000-00000000000b') ->> 'claimed', 'false',
  'a match never queued is never claimed');
select throws_ok($$select public.notification_content('18181818-0000-0000-0000-00000000000a')$$, '42501', null,
  'the content is internal: not even the sender reads it directly');

reset role; -- service_role has no access to the schema tests
do $$ begin perform tests.act_as('e018e018-0000-0000-0000-000000000002'); end $$;
select throws_ok($$select public.claim_notification('18181818-0000-0000-0000-00000000000a')$$, '42501', null,
  'an account cannot claim a notification');

select * from finish();
rollback;
