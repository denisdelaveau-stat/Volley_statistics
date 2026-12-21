-- pgTAP: migration 016 (the version of the filming authorization text is kept on the server). UI-SPECTATOR-VIDEO-24.
begin;
select plan(8);

create schema tests;
grant usage on schema tests to anon, authenticated;
-- Created before any act_as: an account may not create in the schema tests.
-- Reads the column whatever the role (owned by the test runner).
create function tests.consent_version() returns integer language sql stable security definer as $$
  select video_consent_version from public.matches where id = '16161616-0000-0000-0000-00000000000a'
$$;
grant execute on function tests.consent_version() to anon, authenticated;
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

-- C coach/admin of his personal club, T trusted spectator (subscribed, follows the team), S subscribed without following,
-- X another account
insert into auth.users (id, aud, role, email) values
  ('e016e016-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'c9-16@test.local'),
  ('e016e016-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 't9-16@test.local'),
  ('e016e016-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 's9-16@test.local'),
  ('e016e016-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'x9-16@test.local');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('e016e016-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', id::text from public.clubs where created_by = 'e016e016-0000-0000-0000-000000000001';
select public.create_match('16161616-0000-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'U15_vs_Lyon');
insert into t_ids select 'team', public.register_match_team('16161616-0000-0000-0000-00000000000a', 'U15')::text;
select public.set_team_followable((select v::uuid from t_ids where k = 'team'), true);
insert into t_ids select 'sub', public.create_subscription_link((select v::uuid from t_ids where k = 'club'));
insert into t_ids select 'share', public.create_share_link('16161616-0000-0000-0000-00000000000a');
select public.ingest_events('16161616-0000-0000-0000-00000000000a', 'dev-16', jsonb_build_array(
  tests.ev(1, 'w1', 'MATCH_CREATED', '{"match":{"id":"x"}}'),
  tests.ev(2, 'w2', 'MATCH_STARTED')));

do $$ begin perform tests.act_as('e016e016-0000-0000-0000-000000000002'); end $$;
select public.accept_subscription((select v from t_ids where k = 'sub'));
select public.follow_team((select v::uuid from t_ids where k = 'team'), true);
do $$ begin perform tests.act_as('e016e016-0000-0000-0000-000000000003'); end $$;
select public.accept_subscription((select v from t_ids where k = 'sub'));


-- The staff ticks the text of version 2.
do $$ begin perform tests.act_as('e016e016-0000-0000-0000-000000000001'); end $$;
select public.set_match_video('16161616-0000-0000-0000-00000000000a', 'club_16', true, 2);
select is(tests.consent_version(), 2, 'the staff: the version ticked is kept');

-- An application not yet updated sends no version: still accepted, no version kept.
do $$ begin perform tests.act_as('e016e016-0000-0000-0000-000000000001'); end $$;
select public.set_match_video('16161616-0000-0000-0000-00000000000a', 'club_16', true);
select is(tests.consent_version(), null::integer, 'without a version (application before 016): accepted, version unknown');

-- A trusted spectator ticks the same text.
do $$ begin perform tests.act_as('e016e016-0000-0000-0000-000000000002'); end $$;
select public.set_match_video('16161616-0000-0000-0000-00000000000a', 'fan_cam16', true, 2);
select is(tests.consent_version(), 2, 'a trusted spectator: the version ticked is kept');

do $$ begin perform tests.act_as('e016e016-0000-0000-0000-000000000002'); end $$;
select throws_ok($$select public.set_match_video('16161616-0000-0000-0000-00000000000a', 'fan_cam16', false, 2)$$, 'P0001', 'CONSENT_REQUIRED',
  'a version alone is not a confirmation');
select throws_ok($$select public.set_match_video('16161616-0000-0000-0000-00000000000a', 'fan_cam16', true, 0)$$, 'P0001', 'INVALID_CONSENT_VERSION',
  'an impossible version is refused');

-- Removed: no channel, no version.
select public.set_match_video('16161616-0000-0000-0000-00000000000a', '', false, 2);
select is(tests.consent_version(), null::integer, 'removed: no version kept');

select hasnt_function('public', 'set_match_video', array['uuid', 'text', 'boolean'],
  'the function with three arguments is replaced');
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$select public.set_match_video('16161616-0000-0000-0000-00000000000a', 'club_16', true, 2)$$, '42501', null,
  'a visitor cannot call it');

select * from finish();
rollback;
