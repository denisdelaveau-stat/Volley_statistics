-- pgTAP: migration 034 (automatic registration of a club): a request creates nothing; the first sign-in with the
-- confirmed e-mail creates the club and its ADMIN (a new account confirming, or an existing one signing in); an
-- unconfirmed address creates nothing; the platform administrator suspends and restores a club; a suspended club cannot be
-- listed; a listed club's name and city cannot be taken twice.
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
  ('34343434-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'root34@test.local', now()),
  ('34343434-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'back34@test.local', now()),
  ('34343434-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'other34@test.local', now());
insert into public.platform_admins (user_id) values ('34343434-0000-0000-0000-000000000001');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as_anon(); end $$;
select public.request_club('Club Auto 34', 'Nice', 'new34@test.local', true, '');
select public.request_club('Club Retour 34', 'Cannes', 'back34@test.local', true, '');
reset role;
select is((select count(*)::int from public.clubs where name in ('Club Auto 34', 'Club Retour 34')), 0, 'a request creates no club');

-- an address that never confirmed creates nothing
insert into auth.users (id, aud, role, email) values ('34343434-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'new34@test.local');
select is((select count(*)::int from public.clubs where name = 'Club Auto 34'), 0, 'an unconfirmed address creates no club');

-- the new account confirms its e-mail: the club exists, the account is its ADMIN
update auth.users set email_confirmed_at = now() where id = '34343434-0000-0000-0000-000000000004';
select is((select count(*)::int from public.club_members m join public.clubs c on c.id = m.club_id
  where c.name = 'Club Auto 34' and m.user_id = '34343434-0000-0000-0000-000000000004' and m.role = 'ADMIN'), 1,
  'the confirmation creates the club and its ADMIN');
select is((select state || ':' || (attached_at is not null)::text from public.club_requests where name = 'Club Auto 34'), 'APPROVED:true',
  'the request is closed');

-- an existing account signing in again with the e-mail of a waiting request
update auth.users set last_sign_in_at = now() where id = '34343434-0000-0000-0000-000000000002';
select is((select count(*)::int from public.club_members m join public.clubs c on c.id = m.club_id
  where c.name = 'Club Retour 34' and m.user_id = '34343434-0000-0000-0000-000000000002' and m.role = 'ADMIN'), 1,
  'a sign-in of an existing account creates the club too');

-- another account never gets the club of someone else's address
select is((select count(*)::int from public.club_members m join public.clubs c on c.id = m.club_id
  where m.user_id = '34343434-0000-0000-0000-000000000003' and c.kind = 'CLUB'), 0,
  'an account with another e-mail gets nothing');

-- suspension
insert into t_ids select 'club', id::text from public.clubs where name = 'Club Auto 34';
do $$ begin perform tests.act_as('34343434-0000-0000-0000-000000000004'); end $$;
select lives_ok($$ select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nice') $$, 'the ADMIN lists the club');
select throws_ok($$ select public.admin_suspend_club((select v::uuid from t_ids where k = 'club'), true) $$, 'NOT_FOUND',
  'only the platform administrator suspends');
do $$ begin perform tests.act_as('34343434-0000-0000-0000-000000000001'); end $$;
select public.admin_suspend_club((select v::uuid from t_ids where k = 'club'), true);
select is((select (public.club_directory_settings((select v::uuid from t_ids where k = 'club'))) ->> 'suspended'), 'true', 'the club is suspended');
reset role;
select is((select listed from public.clubs where id = (select v::uuid from t_ids where k = 'club')), false, 'a suspended club leaves the directory');
do $$ begin perform tests.act_as('34343434-0000-0000-0000-000000000004'); end $$;
select throws_ok($$ select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nice') $$, 'SUSPENDED',
  'a suspended club cannot be listed again');
do $$ begin perform tests.act_as('34343434-0000-0000-0000-000000000001'); end $$;
select public.admin_suspend_club((select v::uuid from t_ids where k = 'club'), false);
do $$ begin perform tests.act_as('34343434-0000-0000-0000-000000000004'); end $$;
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nice');

-- a name and city already listed cannot be listed twice
reset role;
insert into public.clubs (kind, name, created_by, city) values ('CLUB', 'Club Auto 34', '34343434-0000-0000-0000-000000000003', null);
insert into public.club_members (club_id, user_id, role)
  select id, '34343434-0000-0000-0000-000000000003', 'ADMIN' from public.clubs where created_by = '34343434-0000-0000-0000-000000000003' and kind = 'CLUB';
do $$ begin perform tests.act_as('34343434-0000-0000-0000-000000000003'); end $$;
select throws_ok($$ select public.set_club_directory((select id from public.clubs where created_by = '34343434-0000-0000-0000-000000000003' and kind = 'CLUB'), true, 'nice') $$,
  'CLUB_NAME_TAKEN', 'the same name and city cannot be listed twice');

select * from finish();
rollback;
