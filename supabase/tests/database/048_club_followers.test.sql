-- pgTAP: migration 048: the administrator reads the people who follow the club (name, e-mail, the whole club or the teams);
-- nobody else does.
begin;
select plan(7);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- 1 administrator, 2 coach, 3 follower of the whole club, 4 follower of one team only, 5 nobody.
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('48484848-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a48@test.local', now()),
  ('48484848-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'c48@test.local', now()),
  ('48484848-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'f48@test.local', now()),
  ('48484848-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 't48@test.local', now()),
  ('48484848-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'n48@test.local', now());
insert into public.clubs (id, kind, name, created_by) values ('48484848-1111-0000-0000-000000000001', 'CLUB', 'Club Abonnés 48', '48484848-0000-0000-0000-000000000001');
insert into public.club_members (club_id, user_id, role) values
  ('48484848-1111-0000-0000-000000000001', '48484848-0000-0000-0000-000000000001', 'ADMIN'),
  ('48484848-1111-0000-0000-000000000001', '48484848-0000-0000-0000-000000000002', 'COACH');
insert into public.club_teams (id, club_id, name) values ('48484848-2222-0000-0000-000000000001', '48484848-1111-0000-0000-000000000001', 'U18 F');
insert into public.profiles (id, display_name) values ('48484848-0000-0000-0000-000000000003', 'Sam') on conflict (id) do update set display_name = 'Sam';
insert into public.club_subscriptions (user_id, club_id, source, all_teams) values ('48484848-0000-0000-0000-000000000003', '48484848-1111-0000-0000-000000000001', 'directory', true);
insert into public.team_follows (user_id, team_id) values ('48484848-0000-0000-0000-000000000004', '48484848-2222-0000-0000-000000000001');

do $$ begin perform tests.act_as('48484848-0000-0000-0000-000000000001'); end $$;
select is(jsonb_array_length(public.admin_club_followers('48484848-1111-0000-0000-000000000001')), 2, 'two people follow the club');
select is((select x ->> 'name' from jsonb_array_elements(public.admin_club_followers('48484848-1111-0000-0000-000000000001')) x where x ->> 'email' = 'f48@test.local'), 'Sam', 'the display name is given');
select is((select (x ->> 'all_teams')::boolean from jsonb_array_elements(public.admin_club_followers('48484848-1111-0000-0000-000000000001')) x where x ->> 'email' = 'f48@test.local'), true, 'one follows the whole club');
select is((select x -> 'teams' from jsonb_array_elements(public.admin_club_followers('48484848-1111-0000-0000-000000000001')) x where x ->> 'email' = 't48@test.local'), '["U18 F"]'::jsonb, 'one follows a team');
select is((select count(*)::int from jsonb_array_elements(public.admin_club_followers('48484848-1111-0000-0000-000000000001')) x where x ->> 'email' = 'n48@test.local'), 0, 'who follows nothing is not listed');
do $$ begin perform tests.act_as('48484848-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.admin_club_followers('48484848-1111-0000-0000-000000000001') $$, 'P0001', 'NOT_FOUND', 'a coach reads nothing');
do $$ begin perform tests.act_as('48484848-0000-0000-0000-000000000005'); end $$;
select throws_ok($$ select public.admin_club_followers('48484848-1111-0000-0000-000000000001') $$, 'P0001', 'NOT_FOUND', 'nor does an outsider');

select * from finish();
rollback;
