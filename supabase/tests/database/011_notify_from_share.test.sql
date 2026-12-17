-- pgTAP: migration 011 (« ÊTRE PRÉVENU » from a share link). SYS-SHARE-44.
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

-- C coach/admin of his personal club; V a spectator account (no subscription yet)
insert into auth.users (id, aud, role, email) values
  ('dddddddd-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'c11@test.local'),
  ('dddddddd-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'v11@test.local');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', id::text from public.clubs where created_by = 'dddddddd-0000-0000-0000-000000000001';
-- match A: team U15 (made followable), live; match B: team Seniors (not followable)
select public.create_match('88888888-0000-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'U15_vs_Lyon');
insert into t_ids select 'team', public.register_match_team('88888888-0000-0000-0000-00000000000a', 'U15')::text;
select public.create_match('88888888-0000-0000-0000-00000000000b', (select v::uuid from t_ids where k = 'club'), 'Seniors_vs_Nice');
select public.register_match_team('88888888-0000-0000-0000-00000000000b', 'Seniors');
insert into t_ids select 'shareA', public.create_share_link('88888888-0000-0000-0000-00000000000a');
insert into t_ids select 'shareB', public.create_share_link('88888888-0000-0000-0000-00000000000b');
insert into t_ids select 'clubLink', public.create_club_link((select v::uuid from t_ids where k = 'club'));
select public.ingest_events('88888888-0000-0000-0000-00000000000a', 'dev-11', jsonb_build_array(
  tests.ev(1, 'n1', 'MATCH_CREATED', '{"match":{"id":"x"}}'),
  tests.ev(2, 'n2', 'MATCH_STARTED')));

-- Before the club makes the team followable: no target, and the follow is refused.
do $$ begin perform tests.act_as_anon(); end $$;
select is(public.share_notify_target((select v from t_ids where k = 'shareA')), null::jsonb, 'a team not followable: no button');
do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000002'); end $$;
select throws_ok(format('select public.notify_from_share(%L)', (select v from t_ids where k = 'shareA')), 'P0001', 'NOT_FOLLOWABLE',
  'a team not followable cannot be followed from the link');

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000001'); end $$;
select public.set_team_followable((select v::uuid from t_ids where k = 'team'), true);

-- A visitor with the link sees the team and the club, not followed.
do $$ begin perform tests.act_as_anon(); end $$;
select is(public.share_notify_target((select v from t_ids where k = 'shareA')) ->> 'team', 'U15', 'the link names the team');
select is((public.share_notify_target((select v from t_ids where k = 'shareA')) ->> 'followed')::boolean, false, 'a visitor never follows');
select is(public.share_notify_target((select v from t_ids where k = 'shareB')), null::jsonb, 'the other team stays without a button');
select throws_ok('select public.share_notify_target(''deadbeefdeadbeef'')', 'P0001', 'NOT_FOUND', 'a wrong token gives nothing');
select throws_ok(format('select public.notify_from_share(%L)', (select v from t_ids where k = 'shareA')), '42501', null,
  'a visitor without an account cannot follow');
select throws_ok(format('select public.share_link_match(%L, null)', (select v from t_ids where k = 'shareA')), '42501', null,
  'the internal resolver is not callable');

-- The spectator signs in and asks to be told.
do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000002'); end $$;
select is(public.notify_from_share((select v from t_ids where k = 'shareA')) ->> 'team', 'U15', 'the account follows the team');
select is((public.share_notify_target((select v from t_ids where k = 'shareA')) ->> 'followed')::boolean, true, 'then the button says it is followed');
select is((select count(*)::int from public.club_subscriptions where user_id = 'dddddddd-0000-0000-0000-000000000002'), 1, 'subscribed to the club');
select is(jsonb_array_length(public.my_live_matches()), 1, 'the live match of the team is in « Mes équipes »');
select lives_ok(format('select public.notify_from_share(%L)', (select v from t_ids where k = 'shareA')), 'asking twice is harmless');
select is((select count(*)::int from public.team_follows where user_id = 'dddddddd-0000-0000-0000-000000000002'), 1, 'still one follow');

-- From a club link: only a live match of that club.
select is(public.share_notify_target((select v from t_ids where k = 'clubLink'), '88888888-0000-0000-0000-00000000000a') ->> 'team', 'U15',
  'a club link names the team of its live match');
select throws_ok(format('select public.share_notify_target(%L, %L)', (select v from t_ids where k = 'clubLink'), '88888888-0000-0000-0000-00000000000b'),
  'P0001', 'NOT_FOUND', 'a club link does not open a match that is not live');

select * from finish();
rollback;
