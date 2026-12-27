-- pgTAP: roles and clubs of 002_clubs_and_roles.sql (slice B). Not run yet (see 001_core_isolation.test.sql).
-- SYS-SHARE-23 to -25, -29, -33 to -36; SYS-SERVER-15, -17.
begin;
select plan(22);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function tests.ev(p_n int, p_id text, p_type text default 'ACTION_RECORDED') returns jsonb language sql as $$
  select jsonb_build_object('eventId', p_id, 'eventType', p_type, 'schemaVersion', '3.0.0', 'correlationId', 'c-' || p_id,
    'provenance', 'LIVE_CAPTURE', 'clientSequence', p_n, 'payload', '{}'::jsonb)
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- P platform administrator, C coach (club X), S scorer, K second coach, O outsider, D coach of another club
insert into auth.users (id, aud, role, email) values
  ('00000000-aaaa-0000-0000-000000000001', 'authenticated', 'authenticated', 'p@test.local'),
  ('00000000-aaaa-0000-0000-000000000002', 'authenticated', 'authenticated', 'c@test.local'),
  ('00000000-aaaa-0000-0000-000000000003', 'authenticated', 'authenticated', 's@test.local'),
  ('00000000-aaaa-0000-0000-000000000004', 'authenticated', 'authenticated', 'k@test.local'),
  ('00000000-aaaa-0000-0000-000000000005', 'authenticated', 'authenticated', 'o@test.local'),
  ('00000000-aaaa-0000-0000-000000000006', 'authenticated', 'authenticated', 'd@test.local');
insert into public.platform_admins (user_id) values ('00000000-aaaa-0000-0000-000000000001');
create temp table t_club (name text, id uuid);
grant all on t_club to anon, authenticated;

do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000002'); end $$;
select throws_ok($$select public.create_club('X')$$, 'P0001', 'FORBIDDEN', 'without the right, an account cannot create a club');
do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000005'); end $$;
select throws_ok($$select public.grant_club_creation('00000000-aaaa-0000-0000-000000000005', true)$$, 'P0001', 'FORBIDDEN',
  'an account cannot grant itself the right');
do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000001'); end $$;
select lives_ok($$select public.grant_club_creation('00000000-aaaa-0000-0000-000000000002', true)$$, 'the platform administrator grants the right');
select lives_ok($$select public.grant_club_creation('00000000-aaaa-0000-0000-000000000006', true)$$, 'and to another coach');

do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000002'); end $$;
insert into t_club select 'X', public.create_club('Club X');
select throws_ok($$select public.set_member((select id from t_club where name = 'X'), '00000000-aaaa-0000-0000-000000000003', 'SCORER')$$, 'P0001', 'NOT_FOUND',
  'the club admin cannot add an account without an invitation (049)');
-- the members join by an invitation in the app (042); here they are written directly
reset role;
insert into public.club_members (club_id, user_id, role) values
  ((select id from t_club where name = 'X'), '00000000-aaaa-0000-0000-000000000003', 'SCORER'),
  ((select id from t_club where name = 'X'), '00000000-aaaa-0000-0000-000000000004', 'SCORER');
do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000002'); end $$;
select lives_ok($$select public.set_member((select id from t_club where name = 'X'), '00000000-aaaa-0000-0000-000000000004', 'COACH')$$, 'the club admin changes the role of a member');
select lives_ok($$select public.create_match('22222222-0000-0000-0000-00000000000c', (select id from t_club where name = 'X'), 'Match X')$$, 'the coach creates a match');
do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000001'); end $$;
select is((select count(*)::int from public.matches), 0, 'the platform administrator reads no match of a club');
do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000002'); end $$;
select throws_ok($$select public.remove_member((select id from t_club where name = 'X'), '00000000-aaaa-0000-0000-000000000002')$$,
  'P0001', 'LAST_ADMIN', 'the last admin cannot be removed');

do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000003'); end $$;
select throws_ok($$select public.create_match(gen_random_uuid(), (select id from t_club where name = 'X'), 'no')$$, 'P0001', 'NOT_FOUND', 'a scorer cannot create a match');
select lives_ok($$select public.ingest_events('22222222-0000-0000-0000-00000000000c', 'dev-s', jsonb_build_array(tests.ev(1, 's1')))$$, 'a scorer records the match');
select throws_ok($$select public.ingest_events('22222222-0000-0000-0000-00000000000c', 'dev-s',
  jsonb_build_array(tests.ev(2, 's2', 'EVENT_CORRECTED')))$$, 'P0001', 'FORBIDDEN', 'a scorer cannot correct a sent event');
select is((select count(*)::int from public.match_events), 0, 'a scorer does not read the events');
select lives_ok($$select public.create_share_link('22222222-0000-0000-0000-00000000000c')$$, 'a scorer can create a match link (migration 004)');

-- 044: a coach reads the matches of the teams given to him.
reset role;
insert into public.club_teams (id, club_id, name) select '22222222-1111-0000-0000-00000000000c', id, 'Équipe X' from t_club where name = 'X';
update public.matches set team_id = '22222222-1111-0000-0000-00000000000c' where id = '22222222-0000-0000-0000-00000000000c';
insert into public.club_staff_teams (club_id, user_id, team_id) select id, '00000000-aaaa-0000-0000-000000000004', '22222222-1111-0000-0000-00000000000c' from t_club where name = 'X';
do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000004'); end $$;
select is((select count(*)::int from public.match_events), 1, 'a coach reads the events');
select throws_ok($$select public.delete_match('22222222-0000-0000-0000-00000000000c')$$, 'P0001', 'NOT_FOUND', 'a coach cannot delete a match');

do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000006'); end $$;
select is((select count(*)::int from public.matches) + (select count(*)::int from public.clubs where kind = 'CLUB'), 0, 'a coach of another club sees nothing of club X');

-- invitation links of 002 (SYS-SHARE-37): replaced by the invitation by e-mail (042); 049 closes the old way
do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000002'); end $$;
select throws_ok($$select public.create_invitation((select id from t_club where name = 'X'), 'COACH')$$, '42501', null,
  'the invitation without an address can no longer be made (049)');
reset role;
insert into public.club_invitations (club_id, role, token_hash, created_by) values
  ((select id from t_club where name = 'X'), 'COACH', public.token_hash('legacy-002'), '00000000-aaaa-0000-0000-000000000002');
do $$ begin perform tests.act_as('00000000-aaaa-0000-0000-000000000005'); end $$;
select throws_ok($$select public.accept_invitation('legacy-002')$$, 'P0001', 'WRONG_ACCOUNT',
  'an old invitation without an address is not accepted (049)');
select is((select count(*)::int from public.club_members where club_id = (select id from t_club where name = 'X')
  and user_id = '00000000-aaaa-0000-0000-000000000005'), 0, 'the outsider did not join');
select throws_ok($$select public.invitation_preview('legacy-002')$$, 'P0001', 'WRONG_ACCOUNT', 'nor reads its offer');
select throws_ok($$select public.decline_invitation('legacy-002')$$, 'P0001', 'WRONG_ACCOUNT', 'nor refuses it');

select * from finish();
rollback;
