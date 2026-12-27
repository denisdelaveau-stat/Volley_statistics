-- pgTAP: migration 020 (planned matches): the coach and the administrator of the club plan the matches of its teams,
-- the scorer reads those of his team and links the match he captures, nobody outside the club sees or changes them,
-- and the app list leaves out the cancelled, the captured and the far ones.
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
grant execute on all functions in schema tests to anon, authenticated;

-- A admin of the club « Calendrier 20 »; C coach; S scorer; O member of no club.
insert into auth.users (id, aud, role, email) values
  ('20202020-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a20@test.local'),
  ('20202020-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'c20@test.local'),
  ('20202020-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 's20@test.local'),
  ('20202020-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'o20@test.local');
update public.profiles set can_create_club = true where id in ('20202020-0000-0000-0000-000000000001', '20202020-0000-0000-0000-000000000004');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('20202020-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Calendrier Volley 20')::text;
reset role; -- the staff joins by an invitation (049: set_member only changes a role)
insert into public.club_members (club_id, user_id, role) values ((select v::uuid from t_ids where k = 'club'), '20202020-0000-0000-0000-000000000002', 'COACH');
do $$ begin perform tests.act_as('20202020-0000-0000-0000-000000000001'); end $$;
reset role; -- the staff joins by an invitation (049: set_member only changes a role)
insert into public.club_members (club_id, user_id, role) values ((select v::uuid from t_ids where k = 'club'), '20202020-0000-0000-0000-000000000003', 'SCORER');
do $$ begin perform tests.act_as('20202020-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'team', public.admin_create_team((select v::uuid from t_ids where k = 'club'), 'Seniors F')::text;
select public.set_staff_teams((select v::uuid from t_ids where k = 'club'), '20202020-0000-0000-0000-000000000002',
  array[(select v::uuid from t_ids where k = 'team')]); -- 043: the coach is given the team
select public.set_staff_teams((select v::uuid from t_ids where k = 'club'), '20202020-0000-0000-0000-000000000003',
  array[(select v::uuid from t_ids where k = 'team')]); -- 044: and the scorer
do $$ begin perform tests.act_as('20202020-0000-0000-0000-000000000004'); end $$;
insert into t_ids select 'other_club', public.create_club('Autre Volley 20')::text;
insert into t_ids select 'other_team', public.admin_create_team((select v::uuid from t_ids where k = 'other_club'), 'U18 F')::text;

-- The administrator plans a match; the coach plans another and changes it.
do $$ begin perform tests.act_as('20202020-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'p1', public.save_planned_match(null, (select v::uuid from t_ids where k = 'team'),
  now() + interval '2 hours', ' Les Mouettes ', true, 'Salle Océane', 'Régionale 2')::text;
select isnt((select v from t_ids where k = 'p1'), null, 'the administrator plans a match');
do $$ begin perform tests.act_as('20202020-0000-0000-0000-000000000002'); end $$;
insert into t_ids select 'p2', public.save_planned_match(null, (select v::uuid from t_ids where k = 'team'),
  now() + interval '5 days', 'VB Estuaire', false, null, '')::text;
select lives_ok(format('select public.save_planned_match(%L, %L, now() + interval %L, %L, false, %L, %L, %L)',
  (select v from t_ids where k = 'p2'), (select v from t_ids where k = 'team'), '6 days', 'VB Estuaire', 'Gymnase du Port',
  'Régionale 2', 'POSTPONED'), 'the coach plans and changes a match');
select is((public.club_planned_matches((select v::uuid from t_ids where k = 'club')) -> 1 ->> 'status'), 'POSTPONED',
  'the change is kept');
select is((public.club_planned_matches((select v::uuid from t_ids where k = 'club')) -> 0 ->> 'opponent'), 'Les Mouettes',
  'the opponent is trimmed, the list is by date');
select is((public.club_planned_matches((select v::uuid from t_ids where k = 'club')) -> 0 ->> 'team'), 'Seniors F',
  'each row names its team');

-- Wrong values are refused.
select throws_ok(format('select public.save_planned_match(null, %L, now(), %L, true, null, null)',
  (select v from t_ids where k = 'team'), '  '), 'P0001', 'INVALID_REQUEST', 'an empty opponent is refused');
select throws_ok(format('select public.save_planned_match(null, %L, now(), %L, true, null, null, %L)',
  (select v from t_ids where k = 'team'), 'X', 'LIVE'), 'P0001', 'INVALID_REQUEST', 'an unknown state is refused');
select throws_ok(format('select public.save_planned_match(null, %L, now(), %L, true, null, null)',
  (select v from t_ids where k = 'other_team'), 'X'), 'P0001', 'NOT_FOUND', 'a team of another club is refused');

-- The scorer reads the planned matches of his team; he does not plan.
do $$ begin perform tests.act_as('20202020-0000-0000-0000-000000000003'); end $$;
select is(jsonb_array_length(public.team_planned_matches((select v::uuid from t_ids where k = 'club'), 'Seniors F')), 2,
  'the scorer reads the planned matches of the team');
select throws_ok(format('select public.save_planned_match(null, %L, now(), %L, true, null, null)',
  (select v from t_ids where k = 'team'), 'X'), 'P0001', 'NOT_FOUND', 'the scorer does not plan');
select throws_ok(format('select public.club_planned_matches(%L)', (select v from t_ids where k = 'club')),
  'P0001', 'NOT_FOUND', 'nor reads the console list');

-- A cancelled match and a match far ahead are left out of the app list.
do $$ begin perform tests.act_as('20202020-0000-0000-0000-000000000001'); end $$;
select public.save_planned_match(null, (select v::uuid from t_ids where k = 'team'), now() + interval '1 day', 'Annulé', true, null, null, 'CANCELLED');
select public.save_planned_match(null, (select v::uuid from t_ids where k = 'team'), now() + interval '40 days', 'Loin', true, null, null);
select is(jsonb_array_length(public.team_planned_matches((select v::uuid from t_ids where k = 'club'), 'Seniors F')), 2,
  'cancelled and far matches are not offered');

-- The coach creates the server match and the scorer links it: it leaves the app list, a second link elsewhere is refused.
do $$ begin perform tests.act_as('20202020-0000-0000-0000-000000000002'); end $$;
insert into t_ids select 'm1', public.create_match(gen_random_uuid(), (select v::uuid from t_ids where k = 'club'), 'Seniors F – Les Mouettes')::text;
insert into t_ids select 'm2', public.create_match(gen_random_uuid(), (select v::uuid from t_ids where k = 'club'), 'Autre')::text;
-- 049: the scorer links a match he sees, that is a match of his team: the coach names the team first.
select public.register_match_team((select v::uuid from t_ids where k = 'm1'), 'Seniors F');
select public.register_match_team((select v::uuid from t_ids where k = 'm2'), 'Seniors F');
do $$ begin perform tests.act_as('20202020-0000-0000-0000-000000000003'); end $$;
select lives_ok(format('select public.link_planned_match(%L, %L)', (select v from t_ids where k = 'p1'), (select v from t_ids where k = 'm1')),
  'the scorer links the captured match');
select lives_ok(format('select public.link_planned_match(%L, %L)', (select v from t_ids where k = 'p1'), (select v from t_ids where k = 'm1')),
  'linking it again is harmless');
select throws_ok(format('select public.link_planned_match(%L, %L)', (select v from t_ids where k = 'p1'), (select v from t_ids where k = 'm2')),
  'P0001', 'ALREADY_LINKED', 'another match cannot take it');
select is(jsonb_array_length(public.team_planned_matches((select v::uuid from t_ids where k = 'club'), 'Seniors F')), 1,
  'a captured match is no longer offered');

-- Outside the club: nothing.
do $$ begin perform tests.act_as('20202020-0000-0000-0000-000000000004'); end $$;
select throws_ok(format('select public.delete_planned_match(%L)', (select v from t_ids where k = 'p2')),
  'P0001', 'NOT_FOUND', 'someone outside the club cannot delete it');
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok(format('select public.team_planned_matches(%L, %L)', (select v from t_ids where k = 'club'), 'Seniors F'),
  '42501', null, 'a visitor cannot even call it');

select * from finish();
rollback;
