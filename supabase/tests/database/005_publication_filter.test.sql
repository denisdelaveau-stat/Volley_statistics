-- pgTAP: migration 005 (publication filter of the public readers, slice A3c).
begin;
select plan(14);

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

insert into auth.users (id, aud, role, email) values
  ('cccccccc-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'f@test.local');
create temp table t_tok (kind text, token text);
grant all on t_tok to anon, authenticated;

do $$ begin perform tests.act_as('cccccccc-0000-0000-0000-000000000001'); end $$;
select public.create_match('55555555-0000-0000-0000-00000000000a',
  (select id from public.clubs where created_by = 'cccccccc-0000-0000-0000-000000000001'), 'Match F');
select public.ingest_events('55555555-0000-0000-0000-00000000000a', 'dev-f', jsonb_build_array(
  tests.ev(1, 'f1', 'MATCH_CREATED', '{"match":{"id":"x","note":"secret plan","team":{"name":"A"}}}'),
  tests.ev(2, 'f2', 'MATCH_STARTED'),
  tests.ev(3, 'f3', 'ACTION_RECORDED', '{"set":2,"scoreA":3,"scoreB":2,"note":"hidden","detail":{"reason":"bad call","keep":1},"list":[{"comment":"x","n":1}]}')));
insert into t_tok select 'match', public.create_share_link('55555555-0000-0000-0000-00000000000a');
insert into t_tok select 'club', public.create_club_link((select id from public.clubs where created_by = 'cccccccc-0000-0000-0000-000000000001'));

do $$ begin perform tests.act_as_anon(); end $$;
select is((select public.shared_match((select token from t_tok where kind = 'match')) -> 'events' -> 2 -> 'payload' ->> 'note'), null,
  'a link holder does not receive the private note of an event');
select is((select public.shared_match((select token from t_tok where kind = 'match')) -> 'events' -> 2 -> 'payload' -> 'detail' ->> 'reason'), null,
  'nor a reason, at any depth');
select is((select public.shared_match((select token from t_tok where kind = 'match')) -> 'events' -> 2 -> 'payload' -> 'list' -> 0)::text, '{"n": 1}',
  'nor a comment inside a list');
select is((select public.shared_match((select token from t_tok where kind = 'match')) -> 'events' -> 2 -> 'payload' ->> 'scoreA'), '3',
  'the score and the rest of the payload are kept');
select is((select public.shared_match((select token from t_tok where kind = 'match')) -> 'events' -> 0 -> 'payload' -> 'match' ->> 'note'), null,
  'the private note of the match definition is removed too');
select is((select (public.shared_match((select token from t_tok where kind = 'match')) -> 'events' -> 2) ? 'provenance'), false,
  'technical columns are not sent');
select is((select public.shared_match((select token from t_tok where kind = 'match')) ->> 'status'), 'LIVE', 'the status of the match is sent');
select is((select public.shared_club_match((select token from t_tok where kind = 'club'), '55555555-0000-0000-0000-00000000000a') -> 'events' -> 2 -> 'payload' ->> 'note'), null,
  'the club link filters the same way');
select is((select public.shared_club_live((select token from t_tok where kind = 'club')) -> 'matches' -> 0 -> 'score')::text,
  '{"a": 3, "b": 2, "set": 2}', 'the list of live matches carries the last score');

-- the match ends
reset role;
do $$ begin perform tests.act_as('cccccccc-0000-0000-0000-000000000001'); end $$;
select public.ingest_events('55555555-0000-0000-0000-00000000000a', 'dev-f', jsonb_build_array(tests.ev(4, 'f4', 'MATCH_ENDED')));
reset role;
do $$ begin perform tests.act_as_anon(); end $$;
select is(jsonb_array_length(public.shared_club_live((select token from t_tok where kind = 'club')) -> 'matches'), 0,
  'an ended match leaves the list of the club link');
select is((select public.shared_club_match((select token from t_tok where kind = 'club'), '55555555-0000-0000-0000-00000000000a') -> 'events' -> 3 ->> 'event_type'),
  'MATCH_ENDED', 'but a viewer still gets its last events, the end included');
reset role;
alter table public.match_events disable trigger match_events_append_only;
update public.match_events set received_at = now() - interval '2 hours' where event_type = 'MATCH_ENDED';
alter table public.match_events enable trigger match_events_append_only;
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$select public.shared_club_match((select token from t_tok where kind = 'club'), '55555555-0000-0000-0000-00000000000a')$$,
  'P0001', 'NOT_FOUND', 'and no longer 30 minutes after the end');

reset role;
select is(public.strip_private('{"a":[{"note":"x","b":1}],"reason":"y","c":{"comments":1,"d":2}}'::jsonb)::text, '{"a": [{"b": 1}], "c": {"d": 2}}',
  'strip_private removes the private keys inside objects and arrays');
select is(public.strip_private('"text"'::jsonb)::text, '"text"', 'and leaves a plain value as it is');

select * from finish();
rollback;
