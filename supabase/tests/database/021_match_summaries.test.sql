-- pgTAP: migration 021 (public summary of a finished match): the end of a match keeps its summary (opponent, sets, MVP
-- in public form), a later MVP choice or change updates it, anyone reads the results of a public team of a listed club,
-- and nothing of a team by link, of an unlisted club or of a match still in progress.
begin;
select plan(15);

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
-- The definition of a match against Les Mouettes, with an MVP (or none).
create function tests.def(p_mvp jsonb) returns jsonb language sql as $$
  select jsonb_build_object('match', jsonb_strip_nulls(jsonb_build_object('id', 'm21', 'team', jsonb_build_object('name', 'Seniors F'),
    'opponent', jsonb_build_object('name', '  Les Mouettes '), 'mvp', p_mvp)))
$$;
create function tests.results(p_team uuid) returns jsonb language sql as $$ select public.team_public_results(p_team) $$;
create function tests.add_follower(p_user uuid, p_team uuid) returns void language plpgsql security definer as $$
begin
  insert into auth.users (id, aud, role, email) values (p_user, 'authenticated', 'authenticated', 'f' || p_user || '@test.local')
    on conflict do nothing;
  insert into public.team_follows (user_id, team_id) values (p_user, p_team) on conflict do nothing;
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- A admin of the club « Atlantique 21 » (Seniors F public, U18 by link).
insert into auth.users (id, aud, role, email) values
  ('21212121-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a21@test.local');
update public.profiles set can_create_club = true where id = '21212121-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('21212121-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Atlantique Volley 21')::text;
select public.create_match('21212121-aaaa-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'Seniors F_vs_Les Mouettes');
insert into t_ids select 'sen', public.register_match_team('21212121-aaaa-0000-0000-00000000000a', 'Seniors F')::text;
select public.create_match('21212121-aaaa-0000-0000-00000000000b', (select v::uuid from t_ids where k = 'club'), 'Seniors F_vs_Les Albatros');
select public.register_match_team('21212121-aaaa-0000-0000-00000000000b', 'Seniors F');
select public.create_match('21212121-aaaa-0000-0000-00000000000c', (select v::uuid from t_ids where k = 'club'), 'U18 F_vs_Estuaire');
insert into t_ids select 'u18', public.register_match_team('21212121-aaaa-0000-0000-00000000000c', 'U18 F')::text;
select public.set_team_visibility((select v::uuid from t_ids where k = 'sen'), 'PUBLIC');
select public.set_team_visibility((select v::uuid from t_ids where k = 'u18'), 'LINK');

-- Match a: 3 sets to 1, ended, no MVP yet. Match b: in progress. Match c (team by link): ended.
select public.ingest_events('21212121-aaaa-0000-0000-00000000000a', 'dev-21a', jsonb_build_array(
  tests.ev(1, 'a1', 'MATCH_CREATED', tests.def(null)), tests.ev(2, 'a2', 'MATCH_STARTED'),
  tests.ev(3, 'a3', 'ACTION_RECORDED', '{"set":1,"scoreA":25,"scoreB":18}'),
  tests.ev(4, 'a4', 'ACTION_RECORDED', '{"set":2,"scoreA":21,"scoreB":25}'),
  tests.ev(5, 'a5', 'ACTION_RECORDED', '{"set":3,"scoreA":25,"scoreB":19}')));
reset role;
select is((select count(*)::int from public.match_summaries where match_id = '21212121-aaaa-0000-0000-00000000000a'), 0,
  'no summary while the match is in progress');
do $$ begin perform tests.act_as('21212121-0000-0000-0000-000000000001'); end $$;
select public.ingest_events('21212121-aaaa-0000-0000-00000000000a', 'dev-21a', jsonb_build_array(
  tests.ev(6, 'a6', 'ACTION_RECORDED', '{"set":4,"scoreA":25,"scoreB":22}'), tests.ev(7, 'a7', 'MATCH_ENDED')));
select public.ingest_events('21212121-aaaa-0000-0000-00000000000b', 'dev-21b', jsonb_build_array(
  tests.ev(1, 'b1', 'MATCH_CREATED', tests.def(null)), tests.ev(2, 'b2', 'MATCH_STARTED'),
  tests.ev(3, 'b3', 'ACTION_RECORDED', '{"set":1,"scoreA":10,"scoreB":8}')));
select public.ingest_events('21212121-aaaa-0000-0000-00000000000c', 'dev-21c', jsonb_build_array(
  tests.ev(1, 'c1', 'MATCH_CREATED', tests.def('{"type":"TEAM"}')), tests.ev(2, 'c2', 'MATCH_STARTED'),
  tests.ev(3, 'c3', 'ACTION_RECORDED', '{"set":1,"scoreA":25,"scoreB":10}'), tests.ev(4, 'c4', 'MATCH_ENDED')));

reset role;
select is((select jsonb_build_object('opp', opponent, 'a', sets_a, 'b', sets_b, 'n', jsonb_array_length(sets), 'mvp', mvp)
  from public.match_summaries where match_id = '21212121-aaaa-0000-0000-00000000000a'),
  '{"opp": "Les Mouettes", "a": 3, "b": 1, "n": 4, "mvp": null}'::jsonb,
  'the end keeps the summary: opponent trimmed, 3 sets to 1, four sets, MVP not decided');

-- The coach chooses an MVP after the end: the new version of the match updates the summary, first name only.
do $$ begin perform tests.act_as('21212121-0000-0000-0000-000000000001'); end $$;
select public.ingest_events('21212121-aaaa-0000-0000-00000000000a', 'dev-21a', jsonb_build_array(
  tests.ev(8, 'a8', 'MATCH_UPDATED', tests.def('{"type":"PLAYER","number":9,"name":"Lina Hamon","source":"RECOMMENDED"}'))));
reset role;
select is((select mvp from public.match_summaries where match_id = '21212121-aaaa-0000-0000-00000000000a'),
  '{"type": "PLAYER", "number": 9, "name": "Lina"}'::jsonb, 'the MVP chosen after the end: number and first name only');

-- The coach changes it to the whole team, then to « Pas de MVP ».
do $$ begin perform tests.act_as('21212121-0000-0000-0000-000000000001'); end $$;
select public.ingest_events('21212121-aaaa-0000-0000-00000000000a', 'dev-21a', jsonb_build_array(
  tests.ev(9, 'a9', 'MATCH_UPDATED', tests.def('{"type":"TEAM","source":"TEAM"}'))));
reset role;
select is((select mvp from public.match_summaries where match_id = '21212121-aaaa-0000-0000-00000000000a'),
  '{"type": "TEAM"}'::jsonb, 'the MVP changed to the whole team');
do $$ begin perform tests.act_as('21212121-0000-0000-0000-000000000001'); end $$;
select public.ingest_events('21212121-aaaa-0000-0000-00000000000a', 'dev-21a', jsonb_build_array(
  tests.ev(10, 'a10', 'MATCH_UPDATED', tests.def('{"type":"NONE","source":"NONE"}'))));
reset role;
select is((select mvp from public.match_summaries where match_id = '21212121-aaaa-0000-0000-00000000000a'),
  '{"type": "NONE"}'::jsonb, 'then to « Pas de MVP »');

-- The public form of an MVP: unknown or incomplete choices give nothing.
select is(public.public_mvp('{"type":"PLAYER","name":"Lina"}'), null, 'a player without a number is not shown');
select is(public.public_mvp('{"type":"OTHER"}'), null, 'an unknown type is not shown');

-- The accounts read nothing of the table itself.
do $$ begin perform tests.act_as('21212121-0000-0000-0000-000000000001'); end $$;
select throws_ok('select count(*) from public.match_summaries', '42501', null, 'no account reads the table');
select throws_ok(format('select public.refresh_match_summary(%L)', '21212121-aaaa-0000-0000-00000000000a'), '42501', null,
  'no account rebuilds a summary');

-- Unlisted club: nothing public yet.
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok(format('select tests.results(%L)', (select v from t_ids where k = 'sen')), 'P0001', 'NOT_FOUND',
  'the club is not listed: no results');

-- Listed club: anyone reads the results of the public team, the ended match only.
do $$ begin perform tests.act_as('21212121-0000-0000-0000-000000000001'); end $$;
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nantes');
do $$ begin perform tests.add_follower('21212121-0000-0000-0000-0000000000f1', (select v::uuid from t_ids where k = 'sen')); perform tests.act_as('21212121-0000-0000-0000-0000000000f1'); end $$;
select is(jsonb_array_length(tests.results((select v::uuid from t_ids where k = 'sen'))), 1,
  'one result: the match in progress is left out');
select is(((tests.results((select v::uuid from t_ids where k = 'sen')) -> 0) - 'endedAt') - 'matchId',
  '{"home": null, "competition": null, "opponent": "Les Mouettes", "setsA": 3, "setsB": 1, "won": true, "certified": true, "mvp": {"type": "NONE"},
    "sets": [{"a": 25, "b": 18}, {"a": 21, "b": 25}, {"a": 25, "b": 19}, {"a": 25, "b": 22}]}'::jsonb,
  'the public result: opponent, sets, won, MVP');
select throws_ok(format('select tests.results(%L)', (select v from t_ids where k = 'u18')), 'P0001', 'NOT_FOUND',
  'a team by link has no public results');

-- A planned match linked to the result gives home and competition.
reset role;
insert into public.planned_matches (club_id, team_id, starts_at, opponent, home, competition, match_id)
values ((select v::uuid from t_ids where k = 'club'), (select v::uuid from t_ids where k = 'sen'), now() - interval '3 hours',
  'Les Mouettes', false, 'Régionale 2', '21212121-aaaa-0000-0000-00000000000a');
do $$ begin perform tests.add_follower('21212121-0000-0000-0000-0000000000f1', (select v::uuid from t_ids where k = 'sen')); perform tests.act_as('21212121-0000-0000-0000-0000000000f1'); end $$;
select is(tests.results((select v::uuid from t_ids where k = 'sen')) -> 0 ->> 'competition', 'Régionale 2',
  'the competition of the linked planned match');
select is(tests.results((select v::uuid from t_ids where k = 'sen')) -> 0 ->> 'home', 'false', 'played away');

select * from finish();
rollback;
