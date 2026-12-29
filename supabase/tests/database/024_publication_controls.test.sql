-- pgTAP: migration 024 (publication controls and log, public pages P6): the rule of the club (published at the end, or
-- after the approval of the ADMIN), a waiting result kept off the public pages until published, a result or only its MVP
-- withdrawn and put back, every change in the log (author, object, action, before → after), kept 12 months, and only
-- the administrator of the club uses the console functions.
begin;
select plan(19);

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
create function tests.def(p_opp text, p_mvp jsonb) returns jsonb language sql as $$
  select jsonb_build_object('match', jsonb_strip_nulls(jsonb_build_object('team', jsonb_build_object('name', 'Seniors F'),
    'opponent', jsonb_build_object('name', p_opp), 'mvp', p_mvp)))
$$;
-- A whole match: created with its MVP, one set won 25-18, ended.
create function tests.play(p_match uuid, p_dev text, p_opp text, p_mvp jsonb) returns void language sql as $$
  select public.ingest_events(p_match, p_dev, jsonb_build_array(
    tests.ev(1, p_dev || '1', 'MATCH_CREATED', tests.def(p_opp, p_mvp)), tests.ev(2, p_dev || '2', 'MATCH_STARTED'),
    tests.ev(3, p_dev || '3', 'ACTION_RECORDED', '{"set":1,"scoreA":25,"scoreB":18}'), tests.ev(4, p_dev || '4', 'MATCH_ENDED')));
$$;
create function tests.add_follower(p_user uuid, p_team uuid) returns void language plpgsql security definer as $$
begin
  insert into auth.users (id, aud, role, email) values (p_user, 'authenticated', 'authenticated', 'f' || p_user || '@test.local')
    on conflict do nothing;
  insert into public.team_follows (user_id, team_id) values (p_user, p_team) on conflict do nothing;
end $$;
grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, aud, role, email) values
  ('24242424-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a24@test.local'),
  ('24242424-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'other24@test.local');
update public.profiles set can_create_club = true, display_name = 'Camille' where id = '24242424-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('24242424-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Atlantique Volley 24')::text;
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nantes');
select public.create_match('24242424-aaaa-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'Seniors F_vs_Les Mouettes');
insert into t_ids select 'sen', public.register_match_team('24242424-aaaa-0000-0000-00000000000a', 'Seniors F')::text;
select public.set_team_visibility((select v::uuid from t_ids where k = 'sen'), 'PUBLIC');
select public.create_match('24242424-aaaa-0000-0000-00000000000b', (select v::uuid from t_ids where k = 'club'), 'Seniors F_vs_Les Albatros');
select public.register_match_team('24242424-aaaa-0000-0000-00000000000b', 'Seniors F');

-- Rule « published at the end » (the default): the end publishes, the log says « Système ».
select tests.play('24242424-aaaa-0000-0000-00000000000a', 'a', 'Les Mouettes', '{"type":"PLAYER","number":9,"name":"Lina Hamon"}');
reset role;
select is((select state from public.match_summaries where match_id = '24242424-aaaa-0000-0000-00000000000a'), 'PUBLISHED',
  'by default a finished result is published at once');
select is((select jsonb_build_object('author', author, 'object', object, 'action', action, 'after', after)
  from public.publication_log where match_id = '24242424-aaaa-0000-0000-00000000000a'),
  '{"author": "Système", "object": "Seniors F – Les Mouettes", "action": "PUBLISHED", "after": "1–0, MVP #9 Lina"}'::jsonb,
  'the log keeps the automatic publication with its author, object and content');

-- The ADMIN asks for approval: the next result waits, off the public pages.
do $$ begin perform tests.act_as('24242424-0000-0000-0000-000000000001'); end $$;
select public.set_results_policy((select v::uuid from t_ids where k = 'club'), 'APPROVAL');
select tests.play('24242424-aaaa-0000-0000-00000000000b', 'b', 'Les Albatros', '{"type":"TEAM"}');
reset role;
select is((select jsonb_build_object('author', author, 'action', action, 'before', before, 'after', after)
  from public.publication_log where action = 'RULE' and club_id = (select v::uuid from t_ids where k = 'club')),
  '{"author": "Camille", "action": "RULE", "before": "AUTO", "after": "APPROVAL"}'::jsonb,
  'the change of rule is logged with the name of the ADMIN');
select is((select state from public.match_summaries where match_id = '24242424-aaaa-0000-0000-00000000000b'), 'PENDING',
  'after approval: the new result waits');
do $$ begin perform tests.add_follower('24242424-0000-0000-0000-0000000000f1', (select v::uuid from t_ids where k = 'sen')); perform tests.act_as('24242424-0000-0000-0000-0000000000f1'); end $$;
select is((select jsonb_agg(r ->> 'opponent') from jsonb_array_elements(public.team_public_results((select v::uuid from t_ids where k = 'sen'))) r),
  '["Les Mouettes"]'::jsonb, 'a waiting result is not on the team page');
select is(jsonb_array_length(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'results'), 1,
  'nor on the club page');

-- The ADMIN publishes it.
do $$ begin perform tests.act_as('24242424-0000-0000-0000-000000000001'); end $$;
select public.set_result_publication('24242424-aaaa-0000-0000-00000000000b', 'PUBLISH');
do $$ begin perform tests.add_follower('24242424-0000-0000-0000-0000000000f1', (select v::uuid from t_ids where k = 'sen')); perform tests.act_as('24242424-0000-0000-0000-0000000000f1'); end $$;
select is(jsonb_array_length(public.team_public_results((select v::uuid from t_ids where k = 'sen'))), 2,
  'published, the result is on the team page');

-- Only the MVP withdrawn: the result stays, its MVP is gone (as if not decided); the console still sees it.
do $$ begin perform tests.act_as('24242424-0000-0000-0000-000000000001'); end $$;
select public.set_result_publication('24242424-aaaa-0000-0000-00000000000a', 'HIDE_MVP');
do $$ begin perform tests.add_follower('24242424-0000-0000-0000-0000000000f1', (select v::uuid from t_ids where k = 'sen')); perform tests.act_as('24242424-0000-0000-0000-0000000000f1'); end $$;
select is((select r -> 'mvp' from jsonb_array_elements(public.team_public_results((select v::uuid from t_ids where k = 'sen'))) r
  where r ->> 'opponent' = 'Les Mouettes'), 'null'::jsonb, 'a withdrawn MVP is not shown');
select is((select r -> 'mvp' from jsonb_array_elements(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'results') r
  where r ->> 'opponent' = 'Les Mouettes'), 'null'::jsonb, 'nor on the club page');
do $$ begin perform tests.act_as('24242424-0000-0000-0000-000000000001'); end $$;
select is((select jsonb_build_object('mvp', r -> 'mvp' ->> 'name', 'hidden', r -> 'mvpHidden', 'state', r ->> 'state')
  from jsonb_array_elements(public.admin_publication((select v::uuid from t_ids where k = 'club')) -> 'results') r
  where r ->> 'opponent' = 'Les Mouettes'), '{"mvp": "Lina", "hidden": true, "state": "PUBLISHED"}'::jsonb,
  'the console sees the withdrawn MVP and the state');

-- The result withdrawn: gone from the pages; put back with its MVP.
select public.set_result_publication('24242424-aaaa-0000-0000-00000000000b', 'HIDE');
do $$ begin perform tests.add_follower('24242424-0000-0000-0000-0000000000f1', (select v::uuid from t_ids where k = 'sen')); perform tests.act_as('24242424-0000-0000-0000-0000000000f1'); end $$;
select is((select jsonb_agg(r ->> 'opponent') from jsonb_array_elements(public.team_public_results((select v::uuid from t_ids where k = 'sen'))) r),
  '["Les Mouettes"]'::jsonb, 'a withdrawn result is not on the pages');
do $$ begin perform tests.act_as('24242424-0000-0000-0000-000000000001'); end $$;
select public.set_result_publication('24242424-aaaa-0000-0000-00000000000a', 'SHOW_MVP');
select public.set_result_publication('24242424-aaaa-0000-0000-00000000000a', 'SHOW_MVP');
select is((select jsonb_agg(l ->> 'action') from jsonb_array_elements(public.admin_publication((select v::uuid from t_ids where k = 'club')) -> 'log') l),
  '["MVP_SHOWN", "HIDDEN", "MVP_HIDDEN", "PUBLISHED", "PENDING", "RULE", "PUBLISHED"]'::jsonb,
  'the log, latest first: one line per change, nothing when nothing changes');
select is((select l ->> 'before' from jsonb_array_elements(public.admin_publication((select v::uuid from t_ids where k = 'club')) -> 'log') l
  where l ->> 'action' = 'HIDDEN'), 'PUBLISHED', 'before → after: the state the result had');
select throws_ok($$ select public.set_result_publication('24242424-aaaa-0000-0000-00000000000a', 'DELETE') $$,
  'INVALID_REQUEST', 'an unknown action is refused');
select throws_ok($$ select public.set_results_policy((select v::uuid from t_ids where k = 'club'), 'NEVER') $$,
  'INVALID_REQUEST', 'an unknown rule is refused');

-- Another account, and a visitor without one: no console.
do $$ begin perform tests.act_as('24242424-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.admin_publication((select v::uuid from t_ids where k = 'club')) $$, 'NOT_FOUND',
  'another account does not read the console of the club');
select throws_ok($$ select public.set_result_publication('24242424-aaaa-0000-0000-00000000000b', 'PUBLISH') $$, 'NOT_FOUND',
  'nor publishes its results');
select throws_ok($$ select count(*) from public.publication_log $$, '42501', 'permission denied for table publication_log',
  'the log is not readable directly');

-- 12 months: an older line is forgotten at the next change.
reset role;
insert into public.publication_log (club_id, at, author, object, action)
  values ((select v::uuid from t_ids where k = 'club'), now() - interval '13 months', 'Camille', 'Ancien', 'RULE');
do $$ begin perform tests.act_as('24242424-0000-0000-0000-000000000001'); end $$;
select public.set_results_policy((select v::uuid from t_ids where k = 'club'), 'AUTO');
reset role;
select is((select count(*)::int from public.publication_log where object = 'Ancien'), 0, 'a line older than 12 months is forgotten');

select * from finish();
rollback;
