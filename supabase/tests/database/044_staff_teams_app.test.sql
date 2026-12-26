-- pgTAP: migration 044: the app follows the teams of the staff. A coach reads the matches (and their events) of his
-- teams and those he recorded, not the others; the administrator reads every match; a coach or a scorer names only a
-- team of his in a match (TEAM_NOT_GIVEN otherwise, nothing is created); the planned matches of the app are those of
-- his teams.
begin;
select plan(18);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- A administrator, C coach of T1, S scorer of T1, N coach without team.
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('44444444-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'adm44@test.local', now()),
  ('44444444-0000-0000-0000-0000000000c1', 'authenticated', 'authenticated', 'coach44@test.local', now()),
  ('44444444-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated', 'scorer44@test.local', now()),
  ('44444444-0000-0000-0000-0000000000e1', 'authenticated', 'authenticated', 'none44@test.local', now());
insert into public.clubs (id, kind, name, created_by, city) values
  ('44444444-1111-0000-0000-000000000001', 'CLUB', 'Club App 44', '44444444-0000-0000-0000-0000000000a1', 'Nice');
insert into public.club_members (club_id, user_id, role) values
  ('44444444-1111-0000-0000-000000000001', '44444444-0000-0000-0000-0000000000a1', 'ADMIN'),
  ('44444444-1111-0000-0000-000000000001', '44444444-0000-0000-0000-0000000000c1', 'COACH'),
  ('44444444-1111-0000-0000-000000000001', '44444444-0000-0000-0000-0000000000b1', 'SCORER'),
  ('44444444-1111-0000-0000-000000000001', '44444444-0000-0000-0000-0000000000e1', 'COACH');
insert into public.club_teams (id, club_id, name) values
  ('44444444-2222-0000-0000-000000000001', '44444444-1111-0000-0000-000000000001', 'T1 Seniors 44'),
  ('44444444-2222-0000-0000-000000000002', '44444444-1111-0000-0000-000000000001', 'T2 U18 44');
insert into public.club_staff_teams (club_id, user_id, team_id) values
  ('44444444-1111-0000-0000-000000000001', '44444444-0000-0000-0000-0000000000c1', '44444444-2222-0000-0000-000000000001'),
  ('44444444-1111-0000-0000-000000000001', '44444444-0000-0000-0000-0000000000b1', '44444444-2222-0000-0000-000000000001');
-- m1 of T1, m2 of T2 (both by A), m3 without team by C, m4 without team by A
insert into public.matches (id, club_id, owner_id, title, team_id) values
  ('44444444-4444-0000-0000-000000000001', '44444444-1111-0000-0000-000000000001', '44444444-0000-0000-0000-0000000000a1', 'M1 T1', '44444444-2222-0000-0000-000000000001'),
  ('44444444-4444-0000-0000-000000000002', '44444444-1111-0000-0000-000000000001', '44444444-0000-0000-0000-0000000000a1', 'M2 T2', '44444444-2222-0000-0000-000000000002'),
  ('44444444-4444-0000-0000-000000000003', '44444444-1111-0000-0000-000000000001', '44444444-0000-0000-0000-0000000000c1', 'M3 de C', null),
  ('44444444-4444-0000-0000-000000000004', '44444444-1111-0000-0000-000000000001', '44444444-0000-0000-0000-0000000000a1', 'M4 de A', null);
insert into public.match_events (match_id, server_sequence, club_id, event_id, event_type, schema_version, match_revision,
  correlation_id, provenance, payload, payload_sha256)
  select m, 1, '44444444-1111-0000-0000-000000000001', 'e-' || right(m::text, 1), 'ACTION_RECORDED', '3', 1, 'c', 'LIVE_CAPTURE', '{}', 'h'
  from unnest(array['44444444-4444-0000-0000-000000000001', '44444444-4444-0000-0000-000000000002',
                    '44444444-4444-0000-0000-000000000003']::uuid[]) m;
create temp table t44 (k text, v text);
grant all on t44 to anon, authenticated;
insert into public.planned_matches (id, club_id, team_id, starts_at, opponent) values
  ('44444444-5555-0000-0000-000000000001', '44444444-1111-0000-0000-000000000001', '44444444-2222-0000-0000-000000000001', now() + interval '1 day', 'Adv 1'),
  ('44444444-5555-0000-0000-000000000002', '44444444-1111-0000-0000-000000000001', '44444444-2222-0000-0000-000000000002', now() + interval '1 day', 'Adv 2');

-- the administrator
do $$ begin perform tests.act_as('44444444-0000-0000-0000-0000000000a1'); end $$;
select is((select count(*)::int from public.matches where club_id = '44444444-1111-0000-0000-000000000001'), 4,
  'the administrator reads every match of the club');
select is((select count(*)::int from public.match_events where club_id = '44444444-1111-0000-0000-000000000001'), 3,
  'and every event');
select lives_ok($$ select public.register_match_team('44444444-4444-0000-0000-000000000004', 'Nouvelle 44') $$,
  'he still creates a team by naming it in a match');

-- the coach of T1
do $$ begin perform tests.act_as('44444444-0000-0000-0000-0000000000c1'); end $$;
select is((select array_agg(title order by title) from public.matches where club_id = '44444444-1111-0000-0000-000000000001'),
  array['M1 T1', 'M3 de C'], 'the coach reads the matches of his team and the one he recorded');
select is((select count(*)::int from public.match_events where club_id = '44444444-1111-0000-0000-000000000001'), 2,
  'and their events only');
select is((select jsonb_agg(m ->> 'title' order by m ->> 'title') from jsonb_array_elements(public.club_match_list('44444444-1111-0000-0000-000000000001')) m),
  '["M1 T1", "M3 de C"]'::jsonb, 'the console list follows the same rule');
select is(public.register_match_team('44444444-4444-0000-0000-000000000003', 'T1 Seniors 44'), '44444444-2222-0000-0000-000000000001'::uuid,
  'he names his team in his match');
select throws_ok($$ select public.register_match_team('44444444-4444-0000-0000-000000000003', 'T2 U18 44') $$, 'TEAM_NOT_GIVEN',
  'not a team that is not his');
select throws_ok($$ select public.register_match_team('44444444-4444-0000-0000-000000000003', 'Inventée 44') $$, 'TEAM_NOT_GIVEN',
  'nor a new name');
select is(jsonb_array_length(public.team_planned_matches('44444444-1111-0000-0000-000000000001', 'T1 Seniors 44')), 1,
  'the app offers the planned matches of his team');
select is(jsonb_array_length(public.team_planned_matches('44444444-1111-0000-0000-000000000001', 'T2 U18 44')), 0,
  'not those of another team');
select throws_ok($$ select public.link_planned_match('44444444-5555-0000-0000-000000000002', '44444444-4444-0000-0000-000000000003') $$,
  'NOT_FOUND', 'he cannot link a planned match of another team');

-- the scorer of T1, the coach without team
do $$ begin perform tests.act_as('44444444-0000-0000-0000-0000000000b1'); end $$;
select is((select count(*)::int from public.matches where club_id = '44444444-1111-0000-0000-000000000001'), 2,
  'the scorer reads the matches of his team (M1, and M3 now of T1)');
select is((select count(*)::int from public.match_events where club_id = '44444444-1111-0000-0000-000000000001'), 0,
  'a scorer still reads no event');
select lives_ok($$ select public.link_planned_match('44444444-5555-0000-0000-000000000001', '44444444-4444-0000-0000-000000000001') $$,
  'the scorer links a planned match of his team');
do $$ begin perform tests.act_as('44444444-0000-0000-0000-0000000000e1'); end $$;
select is((select count(*)::int from public.matches where club_id = '44444444-1111-0000-0000-000000000001'), 0,
  'a coach without team reads no match');

reset role;
select is((select name from public.club_teams t join public.matches m on m.team_id = t.id
           where m.id = '44444444-4444-0000-0000-000000000003'), 'T1 Seniors 44', 'a refused name leaves the team as it was');
select is((select count(*)::int from public.club_teams where club_id = '44444444-1111-0000-0000-000000000001'), 3,
  'and creates no team (T1, T2 and the one of the administrator)');

select * from finish();
rollback;
