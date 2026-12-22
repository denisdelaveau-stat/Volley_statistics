-- pgTAP: migration 025 (follow a club without a team, public pages P7): the account follows the listed club and all its
-- public teams, and a team made public later; a team by link is not followed; the button reads the state; a guest and an
-- unlisted club are refused.
begin;
select plan(10);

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

insert into auth.users (id, aud, role, email) values
  ('25252525-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a25@test.local'),
  ('25252525-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'fan25@test.local');
update public.profiles set can_create_club = true where id = '25252525-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

-- The club « Atlantique 25 »: Seniors F public, U18 F by link, U15 not followable; a second club, not listed.
do $$ begin perform tests.act_as('25252525-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Atlantique Volley 25')::text;
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nantes');
insert into t_ids select 'other', public.create_club('Club caché 25')::text;
select public.create_match('25252525-aaaa-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'Seniors F_vs_X');
insert into t_ids select 'sen', public.register_match_team('25252525-aaaa-0000-0000-00000000000a', 'Seniors F')::text;
select public.create_match('25252525-aaaa-0000-0000-00000000000b', (select v::uuid from t_ids where k = 'club'), 'U18 F_vs_X');
insert into t_ids select 'u18', public.register_match_team('25252525-aaaa-0000-0000-00000000000b', 'U18 F')::text;
select public.create_match('25252525-aaaa-0000-0000-00000000000c', (select v::uuid from t_ids where k = 'club'), 'U15_vs_X');
insert into t_ids select 'u15', public.register_match_team('25252525-aaaa-0000-0000-00000000000c', 'U15')::text;
select public.set_team_visibility((select v::uuid from t_ids where k = 'sen'), 'PUBLIC');
select public.set_team_visibility((select v::uuid from t_ids where k = 'u18'), 'LINK');

-- A guest cannot follow; a supporter follows the club.
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$ select public.follow_public_club((select v::uuid from t_ids where k = 'club')) $$, '42501', null,
  'a guest cannot follow a club');
do $$ begin perform tests.act_as('25252525-0000-0000-0000-000000000002'); end $$;
select is(public.club_followed((select v::uuid from t_ids where k = 'club')), false, 'not followed before');
select is(public.follow_public_club((select v::uuid from t_ids where k = 'club')) - 'clubId',
  '{"club": "Atlantique Volley 25", "followed": true}'::jsonb, 'following the club answers its name');
select is(public.club_followed((select v::uuid from t_ids where k = 'club')), true, 'the button reads « followed »');
select throws_ok($$ select public.follow_public_club((select v::uuid from t_ids where k = 'other')) $$, 'NOT_FOUND',
  'an unlisted club cannot be followed');
select lives_ok($$ select public.follow_public_club((select v::uuid from t_ids where k = 'club')) $$, 'following twice is fine');

reset role;
select is((select array_agg(t.name order by t.name) from public.team_follows f join public.club_teams t on t.id = f.team_id
  where f.user_id = '25252525-0000-0000-0000-000000000002'), array['Seniors F'],
  'the public teams are followed, not the team by link nor the other one');
select is((select source || '/' || all_teams from public.club_subscriptions
  where user_id = '25252525-0000-0000-0000-000000000002'), 'directory/true', 'one subscription, the whole club');

-- The ADMIN makes U18 F public: the supporter of the whole club follows it at once.
do $$ begin perform tests.act_as('25252525-0000-0000-0000-000000000001'); end $$;
select public.set_team_visibility((select v::uuid from t_ids where k = 'u18'), 'PUBLIC');
reset role;
select is((select count(*)::int from public.team_follows
  where user_id = '25252525-0000-0000-0000-000000000002' and team_id = (select v::uuid from t_ids where k = 'u18')), 1,
  'a team made public later is followed');
select is((select count(*)::int from public.team_follows
  where user_id = '25252525-0000-0000-0000-000000000001' and team_id = (select v::uuid from t_ids where k = 'u18')), 0,
  'but not by an account that follows only teams, or nothing');

select * from finish();
rollback;
