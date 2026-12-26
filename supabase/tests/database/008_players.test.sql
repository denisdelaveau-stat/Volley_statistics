-- pgTAP: migration 008 (players, memberships, administration). SYS-DATABASE chapter 12.
begin;
select plan(19);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- A admin of club 1, B coach of club 1, C admin of club 2, P administrator of the platform
insert into auth.users (id, aud, role, email) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a8@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'b8@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'c8@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'p8@test.local');
insert into public.clubs (id, kind, name, created_by) values
  ('c1c1c1c1-0000-0000-0000-000000000001', 'CLUB', 'Club One', 'eeeeeeee-0000-0000-0000-000000000001'),
  ('c2c2c2c2-0000-0000-0000-000000000002', 'CLUB', 'Club Two', 'eeeeeeee-0000-0000-0000-000000000003');
insert into public.club_members (club_id, user_id, role) values
  ('c1c1c1c1-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 'ADMIN'),
  ('c1c1c1c1-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000002', 'COACH'),
  ('c2c2c2c2-0000-0000-0000-000000000002', 'eeeeeeee-0000-0000-0000-000000000003', 'ADMIN');
insert into public.platform_admins (user_id) values ('eeeeeeee-0000-0000-0000-000000000004');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

-- the admin of the club builds a team and two players
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'team', public.admin_create_team('c1c1c1c1-0000-0000-0000-000000000001', ' U18 F ')::text;
select is((select name from public.club_teams where id = (select v::uuid from t_ids where k = 'team')), 'U18 F', 'a team is created with a trimmed name');
select throws_ok($$select public.admin_create_team('c1c1c1c1-0000-0000-0000-000000000001', 'U18 F')$$, 'P0001', 'NAME_TAKEN', 'two teams of a club cannot share a name');
insert into t_ids select 'p1', public.admin_create_player('c1c1c1c1-0000-0000-0000-000000000001', 'Léa Martin')::text;
insert into t_ids select 'p2', public.admin_create_player('c1c1c1c1-0000-0000-0000-000000000001', 'Jade Simon')::text;
select lives_ok($$select public.admin_set_membership((select v::uuid from t_ids where k = 'team'), (select v::uuid from t_ids where k = 'p1'), 'oh', 3)$$, 'a player joins a team with a position and a number');
select throws_ok($$select public.admin_set_membership((select v::uuid from t_ids where k = 'team'), (select v::uuid from t_ids where k = 'p2'), 'libero', 3)$$, 'P0001', 'NUMBER_TAKEN', 'a number is unique in a team');
select throws_ok($$select public.admin_set_membership((select v::uuid from t_ids where k = 'team'), (select v::uuid from t_ids where k = 'p2'), 'goalkeeper', 5)$$, 'P0001', 'INVALID_REQUEST', 'an unknown position is refused');
select lives_ok($$select public.admin_set_membership((select v::uuid from t_ids where k = 'team'), (select v::uuid from t_ids where k = 'p1'), 'opp', 9)$$, 'position and number are one current value: setting again replaces them');
-- the table is closed to the accounts (revoke in 008): counted as the owner, then back to the club admin
do $$ begin perform set_config('role', 'postgres', true); end $$;
select is((select count(*)::int from public.team_memberships where player_id = (select v::uuid from t_ids where k = 'p1')), 1, 'still one membership after the change');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
-- players come ordered by name (Jade before Léa): the player is found by name, not by place
select is((select (p -> 'memberships' -> 0 ->> 'number')::int from jsonb_array_elements(public.admin_club('c1c1c1c1-0000-0000-0000-000000000001') -> 'players') p where p ->> 'name' = 'Léa Martin'), 9, 'the club reads its players with the memberships');
select is((select count(*)::int from jsonb_array_elements(public.admin_clubs())), 1, 'a club admin sees only his club');

-- the same player in a second team of the club
insert into t_ids select 'team2', public.admin_create_team('c1c1c1c1-0000-0000-0000-000000000001', 'U15 F')::text;
select lives_ok($$select public.admin_set_membership((select v::uuid from t_ids where k = 'team2'), (select v::uuid from t_ids where k = 'p1'), 'oh', 9)$$, 'one player in two teams, with his own number in each');

-- a coach creates nothing; since 042 he reads the console of his club (UI-ADMIN-59)
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select throws_ok($$select public.admin_create_player('c1c1c1c1-0000-0000-0000-000000000001', 'Hack')$$, 'P0001', 'NOT_FOUND', 'a coach cannot create a player');
select lives_ok($$select public.admin_club('c1c1c1c1-0000-0000-0000-000000000001')$$, 'a coach reads the administration view (042)');
select throws_ok($$select count(*) from public.players$$, '42501', null, 'no direct read of the players table');

-- the admin of another club sees nothing of club 1
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000003'); end $$;
select throws_ok($$select public.admin_delete_player((select v::uuid from t_ids where k = 'p1'))$$, 'P0001', 'NOT_FOUND', 'another club cannot delete my player');
select throws_ok($$select public.admin_set_membership((select v::uuid from t_ids where k = 'team'), (select v::uuid from t_ids where k = 'p1'), 'oh', 1)$$, 'P0001', 'NOT_FOUND', 'another club cannot touch my memberships');

-- the administrator of the platform manages every club
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000004'); end $$;
-- the TEST project also holds the clubs of the end-to-end suite: the two clubs of this file must both be listed
select is((select count(*)::int from jsonb_array_elements(public.admin_clubs()) c where c ->> 'id' in ('c1c1c1c1-0000-0000-0000-000000000001', 'c2c2c2c2-0000-0000-0000-000000000002')), 2, 'the platform administrator sees every club');
select lives_ok($$select public.admin_rename_player((select v::uuid from t_ids where k = 'p2'), 'Jade Simon-Petit')$$, 'the platform administrator renames a player of any club');

-- deleting a team keeps the player; deleting the player removes his memberships
select lives_ok($$select public.admin_delete_team((select v::uuid from t_ids where k = 'team2'))$$, 'a team is deleted');
select is((select count(*)::int from jsonb_array_elements(public.admin_club('c1c1c1c1-0000-0000-0000-000000000001') -> 'players')), 2, 'the players stay when a team is deleted');

select * from finish();
rollback;
