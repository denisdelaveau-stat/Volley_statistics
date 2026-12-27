-- pgTAP: migration 010 (privacy: first names for public readers, deleting one's account). Backlog/PRIVACY-REVIEW.md.
begin;
select plan(22);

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

-- A admin of a real club (with B coach), B coach who owns a match there, L alone, S supporter
insert into auth.users (id, aud, role, email) values
  ('ffffffff-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a10@test.local'),
  ('ffffffff-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'b10@test.local'),
  ('ffffffff-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'l10@test.local');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;
update public.profiles set can_create_club = true where id = 'ffffffff-0000-0000-0000-000000000001';

-- ------------------------------------------------------------------ 1. first names for public readers
do $$ begin perform tests.act_as('ffffffff-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'pclubA', id::text from public.clubs where created_by = 'ffffffff-0000-0000-0000-000000000001' and kind = 'PERSONAL';
select public.create_match('10101010-0000-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'pclubA'), 'Names');
select public.ingest_events('10101010-0000-0000-0000-00000000000a', 'dev-10', jsonb_build_array(
  tests.ev(1, 'n1', 'MATCH_CREATED', '{"match":{"id":"x","team":{"name":"HOME","roster":[{"number":12,"name":"  Sam   Delaveau ","position":"oh"},{"number":7,"name":""},{"number":3}]}}}'),
  tests.ev(2, 'n2', 'PLAYER_REGISTERED', '{"number":9,"name":"Marie Dupont"}'),
  tests.ev(3, 'n3', 'MATCH_UPDATED', '{"match":{"id":"x","players":[{"playerId":"p1","name":"Léa Martin-Roux"}]}}')));
insert into t_ids select 'link', public.create_share_link('10101010-0000-0000-0000-00000000000a');

reset role;  -- first_name is internal: no client may call it
select is(public.first_name('  Sam   Delaveau '), 'Sam', 'the first word of a name');
select is(public.first_name(''), '', 'an empty name stays empty');
do $$ begin perform tests.act_as_anon(); end $$;
create temp table t_pub as select public.shared_match((select v from t_ids where k = 'link')) as d;
grant select on t_pub to anon, authenticated;
select is((select d -> 'events' -> 0 -> 'payload' -> 'match' -> 'team' -> 'roster' -> 0 ->> 'name' from t_pub), 'Sam',
  'a link holder gets the first name of a roster player');
select is((select d -> 'events' -> 0 -> 'payload' -> 'match' -> 'team' -> 'roster' -> 0 ->> 'number' from t_pub), '12', 'and the number');
select is((select d -> 'events' -> 0 -> 'payload' -> 'match' -> 'team' ->> 'name' from t_pub), 'HOME', 'team names are not cut');
select is((select d -> 'events' -> 0 -> 'payload' -> 'match' -> 'team' -> 'roster' -> 2 ? 'name' from t_pub), false,
  'a player without a name gets none');
select is((select d -> 'events' -> 1 -> 'payload' ->> 'name' from t_pub), 'Marie', 'PLAYER_REGISTERED carries the first name');
select is((select d -> 'events' -> 2 -> 'payload' -> 'match' -> 'players' -> 0 ->> 'name' from t_pub), 'Léa', 'so does a « players » list');
select is((select position('Delaveau' in d::text) + position('Dupont' in d::text) + position('Martin' in d::text) from t_pub), 0,
  'no family name reaches a link holder');
do $$ begin perform tests.act_as('ffffffff-0000-0000-0000-000000000001'); end $$;
select is((select payload -> 'match' -> 'team' -> 'roster' -> 0 ->> 'name' from public.match_events
  where match_id = '10101010-0000-0000-0000-00000000000a' and server_sequence = 1), '  Sam   Delaveau ', 'the club still reads the full name');

-- ------------------------------------------------------------------ 2. deleting an account
-- A makes a real club, B joins it as COACH and records a match there.
insert into t_ids select 'club', public.create_club('Volley Club 10')::text;
reset role; -- the staff joins by an invitation (049: set_member only changes a role)
insert into public.club_members (club_id, user_id, role) values ((select v::uuid from t_ids where k = 'club'), 'ffffffff-0000-0000-0000-000000000002', 'COACH');
do $$ begin perform tests.act_as('ffffffff-0000-0000-0000-000000000001'); end $$;
do $$ begin perform tests.act_as('ffffffff-0000-0000-0000-000000000002'); end $$;
select public.create_match('10101010-0000-0000-0000-00000000000b', (select v::uuid from t_ids where k = 'club'), 'Club match');

-- A is the only ADMIN of a club with another member: refused.
do $$ begin perform tests.act_as('ffffffff-0000-0000-0000-000000000001'); end $$;
select is(public.account_deletion_preview() -> 'blockingClubs' -> 0 ->> 'name', 'Volley Club 10', 'the preview names the blocking club');
select throws_ok($$select public.delete_my_account()$$, 'P0001', 'LAST_ADMIN', 'the last admin of a club with members is refused');

-- B (coach) deletes his account: his club match stays with the club, handed to A; his personal space goes.
do $$ begin perform tests.act_as('ffffffff-0000-0000-0000-000000000002'); end $$;
select is((public.account_deletion_preview() ->> 'keptMatches')::int, 1, 'the preview counts the match kept by the club');
select lives_ok($$select public.delete_my_account()$$, 'a coach deletes his account');
reset role;
select is((select count(*)::int from auth.users where id = 'ffffffff-0000-0000-0000-000000000002'), 0, 'the account is gone');
select is((select owner_id::text from public.matches where id = '10101010-0000-0000-0000-00000000000b'),
  'ffffffff-0000-0000-0000-000000000001', 'his club match now belongs to the admin of the club');
select is((select count(*)::int from public.clubs where created_by = 'ffffffff-0000-0000-0000-000000000002'), 0,
  'his personal space is erased');
select is((select count(*)::int from public.club_members where user_id = 'ffffffff-0000-0000-0000-000000000002'), 0,
  'his memberships are gone');

-- A, now alone in the club, deletes the account: the club and every match of A are erased, events included.
do $$ begin perform tests.act_as('ffffffff-0000-0000-0000-000000000001'); end $$;
select is((public.account_deletion_preview() ->> 'erasedMatches')::int, 2, 'the preview counts the matches erased with it');
select lives_ok($$select public.delete_my_account()$$, 'an admin alone in his club deletes his account');
reset role;
select is((select count(*)::int from public.matches where id in ('10101010-0000-0000-0000-00000000000a', '10101010-0000-0000-0000-00000000000b'))
  + (select count(*)::int from public.match_events where match_id in ('10101010-0000-0000-0000-00000000000a', '10101010-0000-0000-0000-00000000000b')),
  0, 'his matches and their events are erased');

-- Without an account, nothing.
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$select public.delete_my_account()$$, '42501', null, 'a link holder cannot call it');

select * from finish();
rollback;
