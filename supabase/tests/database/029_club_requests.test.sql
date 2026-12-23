-- pgTAP: migration 029 (request to create a club): anyone asks without an account; a robot stores nothing; the
-- privacy acceptance and the e-mail are required; the rate is limited; only the platform administrator reads and decides;
-- an approval creates the club and links the account that confirmed that e-mail (at once, or when it confirms).
begin;
select plan(12);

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
grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('29292929-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'root29@test.local', now()),
  ('29292929-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'early29@test.local', now()),
  ('29292929-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'stranger29@test.local', now());
insert into public.platform_admins (user_id) values ('29292929-0000-0000-0000-000000000001');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as_anon(); end $$;
select lives_ok($$ select public.request_club('Club Un 29', 'Nice', 'Early29@test.local', true, '') $$, 'a guest asks for a club');
select throws_ok($$ select public.request_club('Club X', 'Nice', 'x@test.local', false, '') $$, 'PRIVACY_REQUIRED', 'the acceptance is required');
select throws_ok($$ select public.request_club('Club X', 'Nice', 'not-an-address', true, '') $$, 'INVALID_REQUEST', 'the e-mail is checked');
select lives_ok($$ select public.request_club('Club Robot', 'Nice', 'bot@test.local', true, 'http://spam') $$, 'a robot gets the same answer');
select throws_ok($$ select public.admin_club_requests() $$, 'permission denied for function admin_club_requests', 'a guest cannot read the requests');

reset role;
select is((select count(*)::int from public.club_requests where name in ('Club Un 29', 'Club Robot')), 1, 'the robot stored nothing');
insert into t_ids select 'req', id::text from public.club_requests where name = 'Club Un 29';

-- a stranger (not platform administrator) cannot decide
do $$ begin perform tests.act_as('29292929-0000-0000-0000-000000000003'); end $$;
select throws_ok($$ select public.admin_decide_club_request((select v::uuid from t_ids where k = 'req'), true, null) $$, 'NOT_FOUND', 'only the platform administrator decides');

-- the platform administrator approves: the club exists and the account with that confirmed e-mail is its ADMIN
do $$ begin perform tests.act_as('29292929-0000-0000-0000-000000000001'); end $$;
select is(jsonb_array_length(public.admin_club_requests()) >= 1, true, 'the administrator reads the requests');
select lives_ok($$ select public.admin_decide_club_request((select v::uuid from t_ids where k = 'req'), true, null) $$, 'the administrator approves');
reset role;
select is((select count(*)::int from public.club_members m join public.clubs c on c.id = m.club_id
  where c.name = 'Club Un 29' and m.user_id = '29292929-0000-0000-0000-000000000002' and m.role = 'ADMIN'), 1,
  'the account that already confirmed the e-mail is the ADMIN of the new club');

-- an approval for an e-mail without account: linked when the account confirms its e-mail
do $$ begin perform tests.act_as_anon(); end $$;
select public.request_club('Club Deux 29', 'Cannes', 'late29@test.local', true, '');
reset role;
insert into t_ids select 'req2', id::text from public.club_requests where name = 'Club Deux 29';
do $$ begin perform tests.act_as('29292929-0000-0000-0000-000000000001'); end $$;
select public.admin_decide_club_request((select v::uuid from t_ids where k = 'req2'), true, null);
reset role;
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('29292929-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'late29@test.local', now());
select is((select count(*)::int from public.club_members m join public.clubs c on c.id = m.club_id
  where c.name = 'Club Deux 29' and m.user_id = '29292929-0000-0000-0000-000000000004' and m.role = 'ADMIN'), 1,
  'the account created later is linked when it confirms its e-mail');

do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$ select public.request_club('Club Trop 29', 'Nice', 'many29@test.local', true, '');
                    select public.request_club('Club Trop 29', 'Nice', 'many29@test.local', true, '');
                    select public.request_club('Club Trop 29', 'Nice', 'many29@test.local', true, '');
                    select public.request_club('Club Trop 29', 'Nice', 'many29@test.local', true, '') $$, 'TOO_MANY', 'four requests a day from one e-mail are refused');

select * from finish();
rollback;
