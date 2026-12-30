-- pgTAP: migration 051 (the platform administrator sees whether an address is confirmed and deletes an account).
begin;
select plan(18);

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
create function tests.account(p_user uuid) returns jsonb language sql as $$
  select e from jsonb_array_elements(public.admin_accounts()) e where e ->> 'id' = p_user::text
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- 1 administers the club « Status 51 », 2 is a coach there, 3 waits for the validation of the e-mail, 4 and 5 are platform
-- administrators.
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('51515151-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a51@test.local', now()),
  ('51515151-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'b51@test.local', now()),
  ('51515151-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'c51@test.local', null),
  ('51515151-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'p51@test.local', now()),
  ('51515151-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'q51@test.local', now());
insert into public.platform_admins (user_id) values
  ('51515151-0000-0000-0000-000000000004'), ('51515151-0000-0000-0000-000000000005');
update public.profiles set can_create_club = true where id = '51515151-0000-0000-0000-000000000001';
create temp table t_ids (k text, v uuid);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('51515151-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Status 51');
reset role; -- the staff joins by an invitation (049)
insert into public.club_members (club_id, user_id, role)
  select v, '51515151-0000-0000-0000-000000000002', 'COACH' from t_ids where k = 'club';
insert into t_ids select 'perso', id from public.clubs
  where created_by = '51515151-0000-0000-0000-000000000002' and kind = 'PERSONAL';
do $$ begin perform tests.act_as('51515151-0000-0000-0000-000000000002'); end $$;
select public.create_match('51515151-0000-0000-0000-00000000000a', (select v from t_ids where k = 'club'), 'Club match');
select public.create_match('51515151-0000-0000-0000-00000000000b', (select v from t_ids where k = 'perso'), 'Own match');

-- Nobody else.
select throws_ok($$select public.admin_delete_account('51515151-0000-0000-0000-000000000003')$$, 'P0001', 'NOT_FOUND',
  'a coach deletes no account');
select throws_ok($$select public.admin_account_deletion_preview('51515151-0000-0000-0000-000000000003')$$, 'P0001', 'NOT_FOUND',
  'nor reads what it would erase');
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$select public.admin_delete_account('51515151-0000-0000-0000-000000000003')$$, '42501', null,
  'a visitor cannot call it');

-- The status.
do $$ begin perform tests.act_as('51515151-0000-0000-0000-000000000004'); end $$;
select ok(tests.account('51515151-0000-0000-0000-000000000003') ? 'confirmedAt'
  and tests.account('51515151-0000-0000-0000-000000000003') ->> 'confirmedAt' is null, 'an address not confirmed is told');
select isnt(tests.account('51515151-0000-0000-0000-000000000001') ->> 'confirmedAt', null, 'a confirmed one has its date');

-- What cannot be deleted.
select throws_ok($$select public.admin_delete_account('51515151-0000-0000-0000-000000000004')$$, 'P0001', 'PLATFORM_ACCOUNT',
  'not one''s own account');
select throws_ok($$select public.admin_delete_account('51515151-0000-0000-0000-000000000005')$$, 'P0001', 'PLATFORM_ACCOUNT',
  'nor another platform administrator');
select throws_ok($$select public.admin_delete_account('51515151-0000-0000-0000-0000000000ff')$$, 'P0001', 'NOT_FOUND',
  'nor an unknown account');
select is(public.admin_account_deletion_preview('51515151-0000-0000-0000-000000000001') -> 'blockingClubs' -> 0 ->> 'name',
  'Status 51', 'the preview names the club without another administrator');
select throws_ok($$select public.admin_delete_account('51515151-0000-0000-0000-000000000001')$$, 'P0001', 'ONLY_ADMIN',
  'the only administrator of a club is refused');

-- The coach: the match of the club stays, his own goes.
select is(public.admin_account_deletion_preview('51515151-0000-0000-0000-000000000002') - 'blockingClubs',
  '{"erasedMatches": 1, "keptMatches": 1}'::jsonb, 'the preview counts the matches erased and kept');
select lives_ok($$select public.admin_delete_account('51515151-0000-0000-0000-000000000002')$$, 'a coach is deleted');
select lives_ok($$select public.admin_delete_account('51515151-0000-0000-0000-000000000003')$$, 'so is a sign-up never confirmed');
reset role;
select is((select count(*)::int from auth.users where id in ('51515151-0000-0000-0000-000000000002', '51515151-0000-0000-0000-000000000003')),
  0, 'the accounts are gone');
select is((select owner_id from public.matches where id = '51515151-0000-0000-0000-00000000000a'),
  '51515151-0000-0000-0000-000000000001'::uuid, 'the match of the club belongs to its administrator');
select is((select count(*)::int from public.matches where id = '51515151-0000-0000-0000-00000000000b'), 0, 'his own match is erased');
select is((select count(*)::int from public.club_members where user_id = '51515151-0000-0000-0000-000000000002'), 0, 'his roles are gone');
-- Alone in his club, the administrator is still refused: a club is never erased with an account.
do $$ begin perform tests.act_as('51515151-0000-0000-0000-000000000004'); end $$;
select throws_ok($$select public.admin_delete_account('51515151-0000-0000-0000-000000000001')$$, 'P0001', 'ONLY_ADMIN',
  'an administrator alone in his club is refused too');

select * from finish();
rollback;
