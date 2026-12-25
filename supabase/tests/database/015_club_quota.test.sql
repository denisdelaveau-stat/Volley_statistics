-- pgTAP: migration 015 (storage quota per club, SYS-SHARE-27): a club keeps at most match_quota matches; a new match
-- beyond it is refused, a match that exists is never refused; members read the count; only the platform changes it.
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

-- A admin of the club « Quota 15 »; O member of no club; P the platform administrator.
insert into auth.users (id, aud, role, email) values
  ('afafafaf-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a15@test.local'),
  ('afafafaf-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'o15@test.local'),
  ('afafafaf-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'p15@test.local');
insert into public.platform_admins (user_id) values ('afafafaf-0000-0000-0000-000000000003');
update public.profiles set can_create_club = true where id = 'afafafaf-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('afafafaf-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Quota Volley 15')::text;
select is((select match_quota from public.clubs where id = (select v::uuid from t_ids where k = 'club')), 100,
  'a new club may keep 100 matches (default lowered by migration 040)');

-- The platform lowers the quota to 2 for the test.
do $$ begin perform tests.act_as('afafafaf-0000-0000-0000-000000000003'); end $$;
select lives_ok(format('select public.admin_set_club_quota(%L, 2)', (select v from t_ids where k = 'club')),
  'the platform administrator sets the quota of a club');

do $$ begin perform tests.act_as('afafafaf-0000-0000-0000-000000000001'); end $$;
select throws_ok(format('select public.admin_set_club_quota(%L, 500)', (select v from t_ids where k = 'club')),
  'P0001', 'FORBIDDEN', 'a club admin cannot raise its own quota');
select lives_ok(format('select public.create_match(%L, %L, %L)', 'afafafaf-0000-0000-0000-00000000000a',
  (select v from t_ids where k = 'club'), 'm1'), 'first match');
select lives_ok(format('select public.create_match(%L, %L, %L)', 'afafafaf-0000-0000-0000-00000000000b',
  (select v from t_ids where k = 'club'), 'm2'), 'second match: the quota is reached');
select is(public.club_storage((select v::uuid from t_ids where k = 'club')),
  jsonb_build_object('used', 2, 'quota', 2), 'a member reads the matches of the club and its quota');
select throws_ok(format('select public.create_match(%L, %L, %L)', 'afafafaf-0000-0000-0000-00000000000c',
  (select v from t_ids where k = 'club'), 'm3'), 'P0001', 'QUOTA_REACHED', 'a third match is refused');
select throws_ok(format('select public.create_match(%L, %L, %L)', 'afafafaf-0000-0000-0000-00000000000b',
  (select v from t_ids where k = 'club'), 'm2'), '23505', null,
  'a match that exists is never refused for the quota: the second call still meets its unique key');
select lives_ok($$select public.delete_match('afafafaf-0000-0000-0000-00000000000a')$$, 'one match deleted');
select lives_ok(format('select public.create_match(%L, %L, %L)', 'afafafaf-0000-0000-0000-00000000000c',
  (select v from t_ids where k = 'club'), 'm3'), 'and a new match fits again');

do $$ begin perform tests.act_as('afafafaf-0000-0000-0000-000000000002'); end $$;
select throws_ok(format('select public.club_storage(%L)', (select v from t_ids where k = 'club')),
  'P0001', 'NOT_FOUND', 'someone outside the club does not read it');
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok(format('select public.club_storage(%L)', (select v from t_ids where k = 'club')),
  '42501', null, 'a visitor cannot even call it');

select * from finish();
rollback;
