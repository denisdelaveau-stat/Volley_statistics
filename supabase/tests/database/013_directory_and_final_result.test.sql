-- pgTAP: migration 013 (club directory, public teams, final result notification, choices per followed team).
-- SYS-SHARE-47, -48, -49.
begin;
select plan(30);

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
-- Past the row security: the club in the directory, the source of a subscription, the queue.
create function tests.dir_club(p_club uuid) returns jsonb language sql security definer as $$
  select e from jsonb_array_elements(public.club_directory()) e where e ->> 'clubId' = p_club::text
$$;
create function tests.src(p_user uuid, p_club uuid) returns text language sql security definer as $$
  select source from public.club_subscriptions where user_id = p_user and club_id = p_club
$$;
create function tests.queued(p_match uuid, p_kind text) returns int language sql security definer as $$
  select count(*)::int from public.match_notifications where match_id = p_match and kind = p_kind
$$;
create function tests.targets(p_match uuid, p_kind text) returns jsonb language sql security definer as $$
  select public.notification_targets(p_match, p_kind)
$$;
create function tests.add_device(p_user uuid, p_endpoint text) returns void language sql security definer as $$
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (p_user, p_endpoint, repeat('k', 40), repeat('a', 20))
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- A admin of a real club « Biot » (U15 public, Seniors by link, M13 not followable); F a fan; P a lone user (personal club)
insert into auth.users (id, aud, role, email) values
  ('abababab-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a13@test.local'),
  ('abababab-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'f13@test.local'),
  ('abababab-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'p13@test.local');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;
update public.profiles set can_create_club = true where id = 'abababab-0000-0000-0000-000000000001';

do $$ begin perform tests.act_as('abababab-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Biot Volley 13')::text;
select public.create_match('acacacac-0000-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'Biot U15_vs_Nice');
insert into t_ids select 'u15', public.register_match_team('acacacac-0000-0000-0000-00000000000a', 'Biot U15')::text;
select public.create_match('acacacac-0000-0000-0000-00000000000b', (select v::uuid from t_ids where k = 'club'), 'Biot Seniors_vs_Cannes');
insert into t_ids select 'sen', public.register_match_team('acacacac-0000-0000-0000-00000000000b', 'Biot Seniors')::text;
select public.create_match('acacacac-0000-0000-0000-00000000000c', (select v::uuid from t_ids where k = 'club'), 'Biot M13_vs_Grasse');
insert into t_ids select 'm13', public.register_match_team('acacacac-0000-0000-0000-00000000000c', 'Biot M13')::text;
select public.ingest_events('acacacac-0000-0000-0000-00000000000a', 'dev-13', jsonb_build_array(
  tests.ev(1, 'd1', 'MATCH_CREATED', '{"match":{"id":"x"}}'), tests.ev(2, 'd2', 'MATCH_STARTED'),
  tests.ev(3, 'd3', 'ACTION_RECORDED', '{"set":1,"scoreA":25,"scoreB":21}')));
select public.ingest_events('acacacac-0000-0000-0000-00000000000b', 'dev-13b', jsonb_build_array(
  tests.ev(1, 'e1', 'MATCH_CREATED', '{"match":{"id":"y"}}'), tests.ev(2, 'e2', 'MATCH_STARTED')));

-- Team levels: NONE, LINK, PUBLIC; a bad level is refused; only the admin decides.
select public.set_team_visibility((select v::uuid from t_ids where k = 'u15'), 'PUBLIC');
select public.set_team_visibility((select v::uuid from t_ids where k = 'sen'), 'LINK');
select throws_ok(format('select public.set_team_visibility(%L, %L)', (select v from t_ids where k = 'm13'), 'OPEN'), 'P0001',
  'INVALID_REQUEST', 'an unknown level is refused');
select is((select count(*)::int from jsonb_array_elements(public.team_follow_counts((select v::uuid from t_ids where k = 'club')))
  e where (e ->> 'public')::boolean), 1, 'one public team');
do $$ begin perform tests.act_as('abababab-0000-0000-0000-000000000002'); end $$;
select throws_ok(format('select public.set_team_visibility(%L, %L)', (select v from t_ids where k = 'm13'), 'PUBLIC'), 'P0001',
  'NOT_FOUND', 'a fan cannot change a team');

-- Not in the directory until the admin turns it on, with a city; a personal club never.
do $$ begin perform tests.act_as_anon(); end $$;
select is(tests.dir_club((select v::uuid from t_ids where k = 'club')), null::jsonb, 'a club is not listed by default');
select throws_ok(format('select public.club_public_page(%L)', (select v from t_ids where k = 'club')), 'P0001', 'NOT_FOUND',
  'nor its page');
do $$ begin perform tests.act_as('abababab-0000-0000-0000-000000000001'); end $$;
select throws_ok(format('select public.set_club_directory(%L, true, null)', (select v from t_ids where k = 'club')), 'P0001',
  'CITY_NEEDED', 'listing needs a city');
select lives_ok(format('select public.set_club_directory(%L, true, %L)', (select v from t_ids where k = 'club'), ' Biot '),
  'the admin lists the club');
select is(public.club_directory_settings((select v::uuid from t_ids where k = 'club')) ->> 'city', 'Biot', 'the city is trimmed');
do $$ begin perform tests.act_as('abababab-0000-0000-0000-000000000003'); end $$;
-- Read as P: the club of another account is hidden from A.
insert into t_ids select 'personal', id::text from public.clubs
  where created_by = 'abababab-0000-0000-0000-000000000003' and kind = 'PERSONAL';
select throws_ok(format('select public.set_club_directory(%L, true, %L)', (select v from t_ids where k = 'personal'), 'Nice'),
  'P0001', 'PERSONAL', 'a personal club is never listed');

-- What anyone sees: the club, one public team, the live match of the public team only.
do $$ begin perform tests.act_as_anon(); end $$;
select is(tests.dir_club((select v::uuid from t_ids where k = 'club')) ->> 'city', 'Biot', 'the club is in the directory');
select is((tests.dir_club((select v::uuid from t_ids where k = 'club')) ->> 'publicTeams')::int, 1, 'with one public team');
select is(jsonb_array_length(tests.dir_club((select v::uuid from t_ids where k = 'club')) -> 'live'), 0,
  'a visitor who follows nothing sees none of its live matches (050)');
select throws_ok($$select public.public_match('acacacac-0000-0000-0000-00000000000a')$$, 'P0001', 'FOLLOW_REQUIRED',
  'nor opens a match by its id without following its team (050)');
select is(jsonb_array_length(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'teams'), 1,
  'the page shows the public team only');
select is((public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'teams' -> 0 ->> 'followed')::boolean, false,
  'a visitor follows nothing');
select is(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'teams' -> 0 -> 'live', 'null'::jsonb,
  'the public page gives no live match to a visitor (050)');
select is(public.public_notify_target('acacacac-0000-0000-0000-00000000000a') ->> 'team', 'Biot U15',
  'the public match names its team, to follow it');
select throws_ok($$select public.public_match('acacacac-0000-0000-0000-00000000000b')$$, 'P0001', 'NOT_FOUND',
  'a team by link is not watched without its link');
select throws_ok($$select public.follow_public_team('acacacac-0000-0000-0000-00000000000a')$$, '42501', null,
  'a visitor cannot follow');

-- A fan follows the public team from the directory: subscribed with the channel « directory ».
do $$ begin perform tests.act_as('abababab-0000-0000-0000-000000000002'); end $$;
select is(public.follow_public_team((select v::uuid from t_ids where k = 'u15')) ->> 'team', 'Biot U15', 'the fan follows the team');
select is(tests.src('abababab-0000-0000-0000-000000000002', (select v::uuid from t_ids where k = 'club')), 'directory',
  'counted as « directory »');
select throws_ok(format('select public.follow_public_team(%L)', (select v from t_ids where k = 'sen')), 'P0001', 'NOT_FOUND',
  'a team by link is not followed from the directory');
select is(public.my_subscriptions() -> 0 -> 'teams' -> 1 ->> 'notifyEnd', 'true', 'the final result is on by default');

-- Choices per team: the start off, the end kept.
select lives_ok(format('select public.set_follow_notify(%L, false, null)', (select v from t_ids where k = 'u15')),
  'the fan turns the start off');
select throws_ok(format('select public.set_follow_notify(%L, true, true)', (select v from t_ids where k = 'm13')), 'P0001',
  'NOT_FOUND', 'only a followed team has choices');
select tests.add_device('abababab-0000-0000-0000-000000000002', 'https://push.example/fan-device-13');
select is(jsonb_array_length(tests.targets('acacacac-0000-0000-0000-00000000000a', 'START') -> 'devices'), 0,
  'start turned off: no device for the start');

-- The end of the match: queued once, with the result, to the fan who kept it.
do $$ begin perform tests.act_as('abababab-0000-0000-0000-000000000001'); end $$;
select public.ingest_events('acacacac-0000-0000-0000-00000000000a', 'dev-13', jsonb_build_array(
  tests.ev(4, 'd4', 'ACTION_RECORDED', '{"set":2,"scoreA":22,"scoreB":25}'),
  tests.ev(5, 'd5', 'ACTION_RECORDED', '{"set":3,"scoreA":25,"scoreB":18}'),
  tests.ev(6, 'd6', 'ACTION_RECORDED', '{"set":4,"scoreA":25,"scoreB":20}'),
  tests.ev(7, 'd7', 'MATCH_ENDED')));
select is(tests.queued('acacacac-0000-0000-0000-00000000000a', 'END'), 1, 'the end is queued once');
select is(tests.queued('acacacac-0000-0000-0000-00000000000a', 'START'), 1, 'the start stays queued apart');
select is(tests.targets('acacacac-0000-0000-0000-00000000000a', 'END') -> 'result', '{"sets": [{"a": 25, "b": 21}, {"a": 22, "b": 25}, {"a": 25, "b": 18}, {"a": 25, "b": 20}], "setsA": 3, "setsB": 1}'::jsonb,
  'the result: 3 sets to 1 with the points of each set');
select is(jsonb_array_length(tests.targets('acacacac-0000-0000-0000-00000000000a', 'END') -> 'devices'), 1,
  'the fan who kept the final result gets it');

select * from finish();
rollback;
