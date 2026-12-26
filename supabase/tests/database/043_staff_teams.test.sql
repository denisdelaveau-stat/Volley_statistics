-- pgTAP: migration 043: a coach or a scorer is attached to his teams. The administrator sees every team; a coach reads
-- only his teams, their players and the players without team, and changes only them (memberships, planned matches);
-- with no team he sees no team; the teams are given in the Staff list or already in the invitation.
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

-- A administrator, C coach of T1, S scorer of T2, N coach without team, J invited later; another club with team X.
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('43434343-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'adm43@test.local', now()),
  ('43434343-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'coach43@test.local', now()),
  ('43434343-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'scorer43@test.local', now()),
  ('43434343-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'none43@test.local', now()),
  ('43434343-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'jo43@test.local', now());
insert into public.clubs (id, kind, name, created_by, city) values
  ('43434343-1111-0000-0000-000000000001', 'CLUB', 'Club Équipes 43', '43434343-0000-0000-0000-000000000001', 'Nice'),
  ('43434343-1111-0000-0000-000000000002', 'CLUB', 'Autre Club 43', '43434343-0000-0000-0000-000000000001', 'Nice');
insert into public.club_members (club_id, user_id, role) values
  ('43434343-1111-0000-0000-000000000001', '43434343-0000-0000-0000-000000000001', 'ADMIN'),
  ('43434343-1111-0000-0000-000000000001', '43434343-0000-0000-0000-000000000002', 'COACH'),
  ('43434343-1111-0000-0000-000000000001', '43434343-0000-0000-0000-000000000003', 'SCORER'),
  ('43434343-1111-0000-0000-000000000001', '43434343-0000-0000-0000-000000000004', 'COACH');
insert into public.club_teams (id, club_id, name) values
  ('43434343-2222-0000-0000-000000000001', '43434343-1111-0000-0000-000000000001', 'T1 Seniors'),
  ('43434343-2222-0000-0000-000000000002', '43434343-1111-0000-0000-000000000001', 'T2 U18'),
  ('43434343-2222-0000-0000-000000000003', '43434343-1111-0000-0000-000000000001', 'T3 U15'),
  ('43434343-2222-0000-0000-000000000009', '43434343-1111-0000-0000-000000000002', 'X Autre');
-- P1 in T1, P2 in T2, P3 in no team, P4 in T1 and T3
insert into public.players (id, club_id, name) values
  ('43434343-3333-0000-0000-000000000001', '43434343-1111-0000-0000-000000000001', 'P1 Une'),
  ('43434343-3333-0000-0000-000000000002', '43434343-1111-0000-0000-000000000001', 'P2 Deux'),
  ('43434343-3333-0000-0000-000000000003', '43434343-1111-0000-0000-000000000001', 'P3 Trois'),
  ('43434343-3333-0000-0000-000000000004', '43434343-1111-0000-0000-000000000001', 'P4 Quatre');
insert into public.team_memberships (team_id, player_id, position, number) values
  ('43434343-2222-0000-0000-000000000001', '43434343-3333-0000-0000-000000000001', 'oh', 1),
  ('43434343-2222-0000-0000-000000000002', '43434343-3333-0000-0000-000000000002', 'oh', 2),
  ('43434343-2222-0000-0000-000000000001', '43434343-3333-0000-0000-000000000004', 'mb', 4),
  ('43434343-2222-0000-0000-000000000003', '43434343-3333-0000-0000-000000000004', 'mb', 14);
insert into public.matches (id, club_id, owner_id, title, team_id) values
  ('43434343-4444-0000-0000-000000000001', '43434343-1111-0000-0000-000000000001', '43434343-0000-0000-0000-000000000001', 'M T1', '43434343-2222-0000-0000-000000000001'),
  ('43434343-4444-0000-0000-000000000002', '43434343-1111-0000-0000-000000000001', '43434343-0000-0000-0000-000000000001', 'M T2', '43434343-2222-0000-0000-000000000002'),
  ('43434343-4444-0000-0000-000000000003', '43434343-1111-0000-0000-000000000001', '43434343-0000-0000-0000-000000000001', 'M sans équipe', null);
create temp table t43 (k text, v text);
grant all on t43 to anon, authenticated;

-- the administrator gives the teams
do $$ begin perform tests.act_as('43434343-0000-0000-0000-000000000001'); end $$;
select lives_ok($$ select public.set_staff_teams('43434343-1111-0000-0000-000000000001', '43434343-0000-0000-0000-000000000002', array['43434343-2222-0000-0000-000000000001'::uuid]) $$,
  'the administrator gives T1 to the coach');
select lives_ok($$ select public.set_staff_teams('43434343-1111-0000-0000-000000000001', '43434343-0000-0000-0000-000000000003', array['43434343-2222-0000-0000-000000000002'::uuid]) $$,
  'and T2 to the scorer');
select throws_ok($$ select public.set_staff_teams('43434343-1111-0000-0000-000000000001', '43434343-0000-0000-0000-000000000002', array['43434343-2222-0000-0000-000000000009'::uuid]) $$,
  'INVALID_REQUEST', 'a team of another club is refused');
select is(public.admin_club_members('43434343-1111-0000-0000-000000000001') -> 'members' -> 1 -> 'teams',
  '["43434343-2222-0000-0000-000000000001"]'::jsonb, 'the staff list gives the teams of the coach');
select is(public.admin_club('43434343-1111-0000-0000-000000000001') ->> 'scope', 'ALL', 'the administrator sees every team');
select is(jsonb_array_length(public.admin_club('43434343-1111-0000-0000-000000000001') -> 'teams'), 3, 'all three of them');
select is(jsonb_array_length(public.club_match_list('43434343-1111-0000-0000-000000000001')), 3, 'and every match');
insert into t43 select 'planned_t2', public.save_planned_match(null, '43434343-2222-0000-0000-000000000002', now() + interval '2 days',
  'Adversaire', true, null, null)::text;

-- the coach of T1
do $$ begin perform tests.act_as('43434343-0000-0000-0000-000000000002'); end $$;
select is(public.admin_club('43434343-1111-0000-0000-000000000001') ->> 'scope', 'TEAMS', 'the coach sees his teams only');
select is((select jsonb_agg(t ->> 'name') from jsonb_array_elements(public.admin_club('43434343-1111-0000-0000-000000000001') -> 'teams') t),
  '["T1 Seniors"]'::jsonb, 'T1 alone');
select is((select jsonb_agg(p ->> 'name' order by p ->> 'name') from jsonb_array_elements(public.admin_club('43434343-1111-0000-0000-000000000001') -> 'players') p),
  '["P1 Une", "P3 Trois", "P4 Quatre"]'::jsonb, 'the players of T1 and the player without team');
select is((select jsonb_array_length(p -> 'memberships') from jsonb_array_elements(public.admin_club('43434343-1111-0000-0000-000000000001') -> 'players') p
           where p ->> 'name' = 'P4 Quatre'), 1, 'not the membership of a team that is not his');
select lives_ok($$ select public.admin_set_membership('43434343-2222-0000-0000-000000000001', '43434343-3333-0000-0000-000000000003', 'setter', 3) $$,
  'he adds the player without team to T1');
select throws_ok($$ select public.admin_set_membership('43434343-2222-0000-0000-000000000001', '43434343-3333-0000-0000-000000000002', 'oh', 20) $$,
  'NOT_FOUND', 'he cannot take a player of another team');
select throws_ok($$ select public.admin_set_membership('43434343-2222-0000-0000-000000000002', '43434343-3333-0000-0000-000000000001', 'oh', 21) $$,
  'NOT_FOUND', 'he cannot put a player in a team that is not his');
select throws_ok($$ select public.admin_remove_membership('43434343-2222-0000-0000-000000000003', '43434343-3333-0000-0000-000000000004') $$,
  'NOT_FOUND', 'he cannot take a player out of a team that is not his');
select is((select jsonb_agg(m ->> 'title') from jsonb_array_elements(public.club_match_list('43434343-1111-0000-0000-000000000001')) m),
  '["M T1"]'::jsonb, 'he reads the matches of T1 only');
select is(jsonb_array_length(public.club_planned_matches('43434343-1111-0000-0000-000000000001')), 0, 'not the planned matches of T2');
select throws_ok(format('select public.save_planned_match(null, %L, now() + interval %L, %L, true, null, null)',
  '43434343-2222-0000-0000-000000000002', '1 day', 'Non'), 'NOT_FOUND', 'he cannot plan a match of T2');
select throws_ok(format('select public.delete_planned_match(%L)', (select v from t43 where k = 'planned_t2')), 'NOT_FOUND',
  'nor delete it');
select lives_ok(format('select public.save_planned_match(null, %L, now() + interval %L, %L, true, null, null)',
  '43434343-2222-0000-0000-000000000001', '1 day', 'Oui'), 'he plans a match of T1');
select throws_ok($$ select public.set_staff_teams('43434343-1111-0000-0000-000000000001', '43434343-0000-0000-0000-000000000002', array['43434343-2222-0000-0000-000000000002'::uuid]) $$,
  'NOT_FOUND', 'a coach cannot give himself a team');

-- the scorer of T2, the coach without team
do $$ begin perform tests.act_as('43434343-0000-0000-0000-000000000003'); end $$;
select is((select jsonb_agg(t ->> 'name') from jsonb_array_elements(public.admin_club('43434343-1111-0000-0000-000000000001') -> 'teams') t),
  '["T2 U18"]'::jsonb, 'the scorer sees his team only');
do $$ begin perform tests.act_as('43434343-0000-0000-0000-000000000004'); end $$;
select is(jsonb_array_length(public.admin_club('43434343-1111-0000-0000-000000000001') -> 'teams'), 0, 'a coach without team sees no team');

-- an invitation with the teams
do $$ begin perform tests.act_as('43434343-0000-0000-0000-000000000001'); end $$;
insert into t43 select 'inv', public.create_staff_invitation('43434343-1111-0000-0000-000000000001', 'COACH', 'Jo', 'Coach',
  'jo43@test.local', array['43434343-2222-0000-0000-000000000003'::uuid, '43434343-2222-0000-0000-000000000009'::uuid]) ->> 'token';
select is(public.admin_club_members('43434343-1111-0000-0000-000000000001') -> 'invitations' -> 0 -> 'teams',
  '["43434343-2222-0000-0000-000000000003"]'::jsonb, 'the invitation keeps the teams of the club only');
do $$ begin perform tests.act_as('43434343-0000-0000-0000-000000000005'); end $$;
select public.accept_invitation((select v from t43 where k = 'inv'));
select is((select jsonb_agg(t ->> 'name') from jsonb_array_elements(public.admin_club('43434343-1111-0000-0000-000000000001') -> 'teams') t),
  '["T3 U15"]'::jsonb, 'the invited coach has his team as soon as he joins');

-- a deleted team leaves the staff
reset role;
delete from public.club_teams where id = '43434343-2222-0000-0000-000000000001';
select is((select count(*)::int from public.club_staff_teams where user_id = '43434343-0000-0000-0000-000000000002'), 0,
  'a deleted team is no longer given to anybody');

select * from finish();
rollback;
