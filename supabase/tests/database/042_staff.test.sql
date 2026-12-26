-- pgTAP: migration 042: the staff of a club. An administrator invites by name, address and role (administrator too);
-- only the account with that address accepts, and joins with the name; a coach reads the club and moves a player but
-- creates, renames or deletes nothing; a scorer reads only; a stranger reads nothing; a link is renewed or cancelled.
begin;
select plan(26);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('42424242-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'adm42@test.local', now()),
  ('42424242-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'coach42@test.local', now()),
  ('42424242-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'scorer42@test.local', now()),
  ('42424242-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'other42@test.local', now()),
  ('42424242-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'Julie42@Test.local', now());
insert into public.clubs (id, kind, name, created_by, city) values
  ('42424242-1111-0000-0000-000000000001', 'CLUB', 'Club Staff 42', '42424242-0000-0000-0000-000000000001', 'Nice');
insert into public.club_members (club_id, user_id, role) values
  ('42424242-1111-0000-0000-000000000001', '42424242-0000-0000-0000-000000000001', 'ADMIN'),
  ('42424242-1111-0000-0000-000000000001', '42424242-0000-0000-0000-000000000002', 'COACH'),
  ('42424242-1111-0000-0000-000000000001', '42424242-0000-0000-0000-000000000003', 'SCORER');
insert into public.club_teams (id, club_id, name) values
  ('42424242-2222-0000-0000-000000000001', '42424242-1111-0000-0000-000000000001', 'Seniors 42'),
  ('42424242-2222-0000-0000-000000000002', '42424242-1111-0000-0000-000000000001', 'U18 42');
insert into public.players (id, club_id, name) values
  ('42424242-3333-0000-0000-000000000001', '42424242-1111-0000-0000-000000000001', 'Léa Martin');

-- the administrator invites
do $$ begin perform tests.act_as('42424242-0000-0000-0000-000000000001'); end $$;
create temp table inv42 as select public.create_staff_invitation('42424242-1111-0000-0000-000000000001', 'ADMIN',
  ' Julie ', 'Bernard', ' JULIE42@test.local ') as j;
grant select on inv42 to authenticated, anon;
select is(jsonb_array_length(public.admin_club_members('42424242-1111-0000-0000-000000000001') -> 'invitations'), 1,
  'the invitation is pending in the list');
select is(public.admin_club_members('42424242-1111-0000-0000-000000000001') -> 'invitations' -> 0 ->> 'email',
  'julie42@test.local', 'with the address in small letters');
select is(public.admin_club_members('42424242-1111-0000-0000-000000000001') -> 'invitations' -> 0 ->> 'first_name',
  'Julie', 'and the first name trimmed');
select throws_ok($$ select public.create_staff_invitation('42424242-1111-0000-0000-000000000001', 'COACH', 'A', 'B', 'pas-une-adresse') $$,
  'INVALID_REQUEST', 'a wrong address is refused');
select throws_ok($$ select public.create_staff_invitation('42424242-1111-0000-0000-000000000001', 'COACH', '', 'B', 'a@b.fr') $$,
  'INVALID_REQUEST', 'a first name is required');
select throws_ok($$ select public.create_staff_invitation('42424242-1111-0000-0000-000000000001', 'COACH', 'Paul', 'Coach', 'coach42@test.local') $$,
  'ALREADY_MEMBER', 'a member is not invited again');
select is(public.invitation_info((select j ->> 'token' from inv42)) ->> 'first_name', 'Julie', 'the link greets the person');

-- renewed: the old link stops working
create temp table inv42b as select public.renew_staff_invitation((select (j ->> 'id')::uuid from inv42)) as j;
grant select on inv42b to authenticated, anon;
select throws_ok($$ select public.invitation_info((select j ->> 'token' from inv42)) $$, 'NOT_FOUND', 'a renewed link replaces the old one');
select is(public.invitation_info((select j ->> 'token' from inv42b)) ->> 'state', 'VALID', 'the new link is valid');

-- the wrong account cannot accept, the right one joins with the name and the role
do $$ begin perform tests.act_as('42424242-0000-0000-0000-000000000004'); end $$;
select throws_ok($$ select public.accept_invitation((select j ->> 'token' from inv42b)) $$, 'WRONG_ACCOUNT',
  'another account cannot accept');
do $$ begin perform tests.act_as('42424242-0000-0000-0000-000000000005'); end $$;
select is(public.accept_invitation((select j ->> 'token' from inv42b)), '42424242-1111-0000-0000-000000000001'::uuid,
  'the invited address accepts (whatever the capitals)');
reset role;
select is((select role || ' ' || first_name || ' ' || last_name from public.club_members
           where club_id = '42424242-1111-0000-0000-000000000001' and user_id = '42424242-0000-0000-0000-000000000005'), 'ADMIN Julie Bernard', 'she joins as administrator with her name');
insert into public.club_staff_teams (club_id, user_id, team_id) values -- 043: the coach is given both teams
  ('42424242-1111-0000-0000-000000000001', '42424242-0000-0000-0000-000000000002', '42424242-2222-0000-0000-000000000001'),
  ('42424242-1111-0000-0000-000000000001', '42424242-0000-0000-0000-000000000002', '42424242-2222-0000-0000-000000000002');

-- a coach: reads, moves a player, creates nothing
do $$ begin perform tests.act_as('42424242-0000-0000-0000-000000000002'); end $$;
select is(public.admin_clubs() -> 0 ->> 'role', 'COACH', 'the coach sees the club with his role');
select is(jsonb_array_length(public.admin_club('42424242-1111-0000-0000-000000000001') -> 'teams'), 2, 'the coach reads the club');
select lives_ok($$ select public.admin_set_membership('42424242-2222-0000-0000-000000000002', '42424242-3333-0000-0000-000000000001', 'oh', 7) $$,
  'the coach puts a player in a team with position and number');
select lives_ok($$ select public.admin_remove_membership('42424242-2222-0000-0000-000000000002', '42424242-3333-0000-0000-000000000001') $$,
  'the coach takes a player out of a team');
select throws_ok($$ select public.admin_create_team('42424242-1111-0000-0000-000000000001', 'Nouvelle') $$, 'NOT_FOUND', 'the coach cannot create a team');
select throws_ok($$ select public.admin_create_player('42424242-1111-0000-0000-000000000001', 'Nouveau') $$, 'NOT_FOUND', 'the coach cannot create a player');
select throws_ok($$ select public.admin_delete_player('42424242-3333-0000-0000-000000000001') $$, 'NOT_FOUND', 'the coach cannot delete a player');
select throws_ok($$ select public.admin_rename_team('42424242-2222-0000-0000-000000000001', 'X') $$, 'NOT_FOUND', 'the coach cannot rename a team');
select throws_ok($$ select public.create_staff_invitation('42424242-1111-0000-0000-000000000001', 'COACH', 'A', 'B', 'a@b.fr') $$,
  'NOT_FOUND', 'the coach cannot invite');

-- a scorer: reads only
do $$ begin perform tests.act_as('42424242-0000-0000-0000-000000000003'); end $$;
select is(jsonb_array_length(public.admin_club('42424242-1111-0000-0000-000000000001') -> 'players'), 1, 'the scorer reads the club');
select throws_ok($$ select public.admin_set_membership('42424242-2222-0000-0000-000000000001', '42424242-3333-0000-0000-000000000001', 'oh', 7) $$,
  'NOT_FOUND', 'the scorer cannot move a player');

-- a stranger reads nothing; the creator names himself
do $$ begin perform tests.act_as('42424242-0000-0000-0000-000000000004'); end $$;
select throws_ok($$ select public.admin_club('42424242-1111-0000-0000-000000000001') $$, 'NOT_FOUND', 'a stranger reads nothing');
do $$ begin perform tests.act_as('42424242-0000-0000-0000-000000000001'); end $$;
select lives_ok($$ select public.set_member_name('42424242-1111-0000-0000-000000000001', '42424242-0000-0000-0000-000000000001', 'Denis', 'Admin') $$,
  'the creator gives his name');
select is(public.admin_club_members('42424242-1111-0000-0000-000000000001') -> 'members' -> 0 ->> 'last_name', 'Admin',
  'the name shows in the staff');

select * from finish();
rollback;
