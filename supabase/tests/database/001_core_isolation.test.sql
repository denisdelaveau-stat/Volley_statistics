-- pgTAP: isolation tests of 001_core.sql (slice A). Not run yet: needs a Postgres with the Supabase auth schema
-- (`supabase test db` on a local stack or a throw-away project). SYS-SERVER-15, -17; SYS-SHARE-08, -23, -28.
begin;
select plan(33);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid, p_anonymous boolean default false) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', p_anonymous)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function tests.act_as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end $$;
create function tests.ev(p_n int, p_id text, p_payload jsonb default '{}'::jsonb, p_type text default 'ACTION_RECORDED')
returns jsonb language sql as $$
  select jsonb_build_object('eventId', p_id, 'eventType', p_type, 'schemaVersion', '3.0.0', 'correlationId', 'c-' || p_id,
    'provenance', 'LIVE_CAPTURE', 'clientSequence', p_n, 'payload', p_payload)
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- users A and B (individual profiles) and one anonymous link viewer V
insert into auth.users (id, aud, role, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a@test.local'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'b@test.local');
insert into auth.users (id, aud, role, email, is_anonymous) values
  ('cccccccc-0000-0000-0000-000000000003', 'authenticated', 'authenticated', null, true);

select is((select count(*)::int from public.clubs where kind = 'PERSONAL' and created_by in (
  'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'cccccccc-0000-0000-0000-000000000003')), 2,
  'each individual account gets a personal environment, the anonymous one gets none');

do $$ begin perform tests.act_as('aaaaaaaa-0000-0000-0000-000000000001'); end $$;
select lives_ok($$select public.create_match('11111111-0000-0000-0000-00000000000a',
  (select id from public.clubs where created_by = 'aaaaaaaa-0000-0000-0000-000000000001'), 'Match A')$$,
  'A creates a match in the personal environment');
select is((select public.ingest_events('11111111-0000-0000-0000-00000000000a', 'dev-a',
  jsonb_build_array(tests.ev(1, 'e1'), tests.ev(2, 'e2')))) ->> 'acceptedUpTo', '2', 'two events accepted, numbered by the server');
select is((select public.ingest_events('11111111-0000-0000-0000-00000000000a', 'dev-a',
  jsonb_build_array(tests.ev(1, 'e1')))) -> 'acks' -> 0 ->> 'idempotentReplay', 'true', 'a re-sent event is acknowledged, not duplicated');
select throws_ok($$select public.ingest_events('11111111-0000-0000-0000-00000000000a', 'dev-a',
  jsonb_build_array(tests.ev(1, 'e1', '{"x":1}')))$$, 'P0001', 'EVENT_ID_PAYLOAD_MISMATCH', 'same id, other content: refused');
select throws_ok($$select public.ingest_events('11111111-0000-0000-0000-00000000000a', 'dev-a',
  jsonb_build_array(tests.ev(9, 'e9')))$$, 'P0001', 'CLIENT_SEQUENCE_GAP', 'a gap in clientSequence is refused');
select throws_ok($$select public.ingest_events('11111111-0000-0000-0000-00000000000a', 'dev-other',
  jsonb_build_array(tests.ev(3, 'e3')))$$, 'P0001', 'WRITER_CONFLICT', 'a second device cannot write');
select is((select count(*)::int from public.match_events), 2, 'A reads its own events');
select throws_ok($$insert into public.match_events (match_id, server_sequence, club_id, event_id, event_type, schema_version,
  match_revision, correlation_id, provenance, payload, payload_sha256) values
  ('11111111-0000-0000-0000-00000000000a', 99, (select club_id from public.matches limit 1), 'x', 'ACTION_RECORDED', '3', 99, 'c',
  'LIVE_CAPTURE', '{}', 'h')$$, '42501', null, 'no direct insert of events');
select throws_ok($$insert into public.matches (id, club_id, owner_id) values (gen_random_uuid(),
  (select club_id from public.matches limit 1), 'aaaaaaaa-0000-0000-0000-000000000001')$$, '42501', null, 'no direct insert of a match');
select throws_ok($$update public.profiles set can_create_club = true where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$,
  '42501', null, 'a user cannot grant themselves the right to create a club');
select throws_ok($$select * from public.platform_admins$$, '42501', null, 'platform administrators are not readable');
create temp table t_token (token text);
grant all on t_token to anon, authenticated;
insert into t_token select public.create_share_link('11111111-0000-0000-0000-00000000000a');

-- B sees nothing of A
do $$ begin perform tests.act_as('bbbbbbbb-0000-0000-0000-000000000002'); end $$;
select is((select count(*)::int from public.matches), 0, 'B sees no match of A');
select is((select count(*)::int from public.match_events), 0, 'B sees no event of A');
select is((select count(*)::int from public.clubs where created_by = 'aaaaaaaa-0000-0000-0000-000000000001'), 0, 'B does not see the environment of A');
select throws_ok($$select public.ingest_events('11111111-0000-0000-0000-00000000000a', 'dev-b',
  jsonb_build_array(tests.ev(3, 'b3')))$$, 'P0001', 'NOT_FOUND', 'B cannot write to the match of A (same answer as a missing match)');
select throws_ok($$select public.delete_match('11111111-0000-0000-0000-00000000000a')$$, 'P0001', 'NOT_FOUND', 'B cannot delete the match of A');
select throws_ok($$select public.create_share_link('11111111-0000-0000-0000-00000000000a')$$, 'P0001', 'NOT_FOUND', 'B cannot make a link to the match of A');

-- an anonymous session and a visitor without session: the link only
do $$ begin perform tests.act_as('cccccccc-0000-0000-0000-000000000003', true); end $$;
select is((select count(*)::int from public.matches), 0, 'an anonymous session reads no table');
select throws_ok($$select public.ingest_events('11111111-0000-0000-0000-00000000000a', 'dev-c',
  jsonb_build_array(tests.ev(3, 'c3')))$$, 'P0001', 'UNAUTHENTICATED', 'an anonymous session cannot write');
reset role;
do $$ begin perform tests.act_as_anon(); end $$;
select is((select public.shared_match((select token from t_token)) ->> 'lastSequence'), '2', 'the link opens its match');

-- one link per club: the live matches only (SYS-SHARE-38)
reset role;
do $$ begin perform tests.act_as('aaaaaaaa-0000-0000-0000-000000000001'); end $$;
select lives_ok($$select public.ingest_events('11111111-0000-0000-0000-00000000000a', 'dev-a',
  jsonb_build_array(tests.ev(3, 'e3', '{}'::jsonb, 'MATCH_STARTED')))$$, 'the match starts');
create temp table t_ctoken (token text);
grant all on t_ctoken to anon, authenticated;
insert into t_ctoken select public.create_club_link((select id from public.clubs where created_by = 'aaaaaaaa-0000-0000-0000-000000000001'));
reset role;
do $$ begin perform tests.act_as_anon(); end $$;
select is((select jsonb_array_length(public.shared_club_live((select token from t_ctoken)) -> 'matches')), 1, 'the club link lists the live match');
select is((select public.shared_club_match((select token from t_ctoken), '11111111-0000-0000-0000-00000000000a') ->> 'lastSequence'), '3',
  'and opens it');
select throws_ok($$select public.shared_club_live((select token from t_token))$$, 'P0001', 'NOT_FOUND', 'a match link is not a club link');
select throws_ok($$select public.shared_match((select token from t_ctoken))$$, 'P0001', 'NOT_FOUND', 'a club link is not a match link');
reset role;
do $$ begin perform tests.act_as('aaaaaaaa-0000-0000-0000-000000000001'); end $$;
select lives_ok($$select public.ingest_events('11111111-0000-0000-0000-00000000000a', 'dev-a',
  jsonb_build_array(tests.ev(4, 'e4', '{}'::jsonb, 'MATCH_ENDED')))$$, 'the match ends');
reset role;
do $$ begin perform tests.act_as_anon(); end $$;
select is((select jsonb_array_length(public.shared_club_live((select token from t_ctoken)) -> 'matches')), 0, 'an ended match leaves the club link');
-- since migration 005 a match that has just ended can still be opened by the club link (final score); the 30 minute
-- limit is tested in 005_publication_filter.test.sql
select lives_ok($$select public.shared_club_match((select token from t_ctoken), '11111111-0000-0000-0000-00000000000a')$$,
  'but can still be opened for a short time, to keep its final score');

-- revocation, expiry, deletion
reset role;
update public.share_links set expires_at = now() - interval '1 day';
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$select public.shared_match((select token from t_token))$$, 'P0001', 'NOT_FOUND', 'an expired link no longer opens');
reset role;
select throws_ok($$delete from public.match_events$$, 'P0001', 'EVENTS_ARE_APPEND_ONLY', 'events cannot be deleted');
do $$ begin perform tests.act_as('aaaaaaaa-0000-0000-0000-000000000001'); end $$;
select lives_ok($$select public.delete_match('11111111-0000-0000-0000-00000000000a')$$, 'A deletes its match');
reset role;
select is((select count(*)::int from public.match_events where match_id = '11111111-0000-0000-0000-00000000000a'), 0,
  'its events are deleted with it');

select * from finish();
rollback;
