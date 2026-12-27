-- pgTAP: migration 049 (security pass of the audit of 2026-12-27): a coach cannot take or link a match he does not see;
-- set_member never adds an account; no invitation without an address; the address of the account must be confirmed.
begin;
select plan(14);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- A administrator, C coach of T1, U supporter (no role), X invited address not confirmed yet.
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('49494949-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'a49@test.local', now()),
  ('49494949-0000-0000-0000-0000000000c1', 'authenticated', 'authenticated', 'c49@test.local', now()),
  ('49494949-0000-0000-0000-0000000000d1', 'authenticated', 'authenticated', 'u49@test.local', now()),
  ('49494949-0000-0000-0000-0000000000e1', 'authenticated', 'authenticated', 'x49@test.local', null);
insert into public.clubs (id, kind, name, created_by) values
  ('49494949-1111-0000-0000-000000000001', 'CLUB', 'Club Sécurité 49', '49494949-0000-0000-0000-0000000000a1');
insert into public.club_members (club_id, user_id, role) values
  ('49494949-1111-0000-0000-000000000001', '49494949-0000-0000-0000-0000000000a1', 'ADMIN'),
  ('49494949-1111-0000-0000-000000000001', '49494949-0000-0000-0000-0000000000c1', 'COACH');
insert into public.club_teams (id, club_id, name) values
  ('49494949-2222-0000-0000-000000000001', '49494949-1111-0000-0000-000000000001', 'T1 49'),
  ('49494949-2222-0000-0000-000000000002', '49494949-1111-0000-0000-000000000001', 'T2 49');
insert into public.club_staff_teams (club_id, user_id, team_id) values
  ('49494949-1111-0000-0000-000000000001', '49494949-0000-0000-0000-0000000000c1', '49494949-2222-0000-0000-000000000001');
-- M2 of T2, M4 without team, M5 of T1, all recorded by A; P1 planned for T1.
insert into public.matches (id, club_id, owner_id, title, team_id) values
  ('49494949-4444-0000-0000-000000000002', '49494949-1111-0000-0000-000000000001', '49494949-0000-0000-0000-0000000000a1', 'M2 T2', '49494949-2222-0000-0000-000000000002'),
  ('49494949-4444-0000-0000-000000000004', '49494949-1111-0000-0000-000000000001', '49494949-0000-0000-0000-0000000000a1', 'M4', null),
  ('49494949-4444-0000-0000-000000000005', '49494949-1111-0000-0000-000000000001', '49494949-0000-0000-0000-0000000000a1', 'M5 T1', '49494949-2222-0000-0000-000000000001');
insert into public.planned_matches (id, club_id, team_id, starts_at, opponent) values
  ('49494949-5555-0000-0000-000000000001', '49494949-1111-0000-0000-000000000001', '49494949-2222-0000-0000-000000000001', now() + interval '1 day', 'Adv 49');
insert into public.club_invitations (club_id, role, token_hash, created_by, email) values
  ('49494949-1111-0000-0000-000000000001', 'COACH', public.token_hash('tok-049'), '49494949-0000-0000-0000-0000000000a1', 'x49@test.local');

-- the coach of T1
do $$ begin perform tests.act_as('49494949-0000-0000-0000-0000000000c1'); end $$;
select throws_ok($$ select public.register_match_team('49494949-4444-0000-0000-000000000002', 'T1 49') $$, 'P0001', 'NOT_FOUND',
  'the coach cannot move a match of another team into his team');
select throws_ok($$ select public.register_match_team('49494949-4444-0000-0000-000000000004', 'T1 49') $$, 'P0001', 'NOT_FOUND',
  'nor take a match without team recorded by someone else');
select throws_ok($$ select public.link_planned_match('49494949-5555-0000-0000-000000000001', '49494949-4444-0000-0000-000000000002') $$,
  'P0001', 'NOT_FOUND', 'nor link his planned match to a match he does not see');
select lives_ok($$ select public.link_planned_match('49494949-5555-0000-0000-000000000001', '49494949-4444-0000-0000-000000000005') $$,
  'he links it to a match of his team');
reset role;
select is((select team_id from public.matches where id = '49494949-4444-0000-0000-000000000002'), '49494949-2222-0000-0000-000000000002'::uuid,
  'the match of T2 stays in T2');

-- the administrator
do $$ begin perform tests.act_as('49494949-0000-0000-0000-0000000000a1'); end $$;
select throws_ok($$ select public.set_member('49494949-1111-0000-0000-000000000001', '49494949-0000-0000-0000-0000000000d1', 'ADMIN') $$,
  'P0001', 'NOT_FOUND', 'set_member does not add an account to the staff');
select is((select count(*)::int from public.club_members where club_id = '49494949-1111-0000-0000-000000000001'
  and user_id = '49494949-0000-0000-0000-0000000000d1'), 0, 'the supporter did not join');
select lives_ok($$ select public.set_member('49494949-1111-0000-0000-000000000001', '49494949-0000-0000-0000-0000000000c1', 'SCORER') $$,
  'it still changes the role of a member');
select throws_ok($$ select public.create_invitation('49494949-1111-0000-0000-000000000001', 'COACH') $$, '42501', null,
  'the invitation without an address of 002 is closed');

-- the invited address, not confirmed, then confirmed
do $$ begin perform tests.act_as('49494949-0000-0000-0000-0000000000e1'); end $$;
select throws_ok($$ select public.invitation_preview('tok-049') $$, 'P0001', 'WRONG_ACCOUNT', 'an unconfirmed address reads no offer');
select throws_ok($$ select public.decline_invitation('tok-049') $$, 'P0001', 'WRONG_ACCOUNT', 'nor refuses');
select throws_ok($$ select public.accept_invitation('tok-049') $$, 'P0001', 'WRONG_ACCOUNT', 'nor accepts');
reset role;
update auth.users set email_confirmed_at = now() where id = '49494949-0000-0000-0000-0000000000e1';
do $$ begin perform tests.act_as('49494949-0000-0000-0000-0000000000e1'); end $$;
select is(public.accept_invitation('tok-049'), '49494949-1111-0000-0000-000000000001'::uuid, 'once confirmed, the address accepts');
reset role;
select is((select role from public.club_members where club_id = '49494949-1111-0000-0000-000000000001'
  and user_id = '49494949-0000-0000-0000-0000000000e1'), 'COACH', 'and joins with the role of the invitation');

select * from finish();
rollback;
