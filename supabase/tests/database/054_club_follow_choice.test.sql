-- pgTAP: migration 054 (follow a club by choosing its teams): the whole club follows the future teams; a choice follows
-- only the ticked public teams, drops the others and no future team; a team of another club or by link is ignored; an
-- empty choice, a guest and an unlisted club are refused; leave_club stops everything.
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

insert into auth.users (id, aud, role, email) values
  ('54545454-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a54@test.local'),
  ('54545454-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'fan54@test.local');
update public.profiles set can_create_club = true where id = '54545454-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

-- « Atlantique 54 »: Seniors F and Seniors M public, U18 F by link; « Voisin 54 » listed with a public team; one unlisted.
do $$ begin perform tests.act_as('54545454-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Atlantique Volley 54')::text;
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nantes');
insert into t_ids select 'near', public.create_club('Voisin 54')::text;
select public.set_club_directory((select v::uuid from t_ids where k = 'near'), true, 'Rezé');
insert into t_ids select 'other', public.create_club('Club caché 54')::text;
select public.create_match('54545454-aaaa-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'SF_vs_X');
insert into t_ids select 'sf', public.register_match_team('54545454-aaaa-0000-0000-00000000000a', 'Seniors F')::text;
select public.create_match('54545454-aaaa-0000-0000-00000000000b', (select v::uuid from t_ids where k = 'club'), 'SM_vs_X');
insert into t_ids select 'sm', public.register_match_team('54545454-aaaa-0000-0000-00000000000b', 'Seniors M')::text;
select public.create_match('54545454-aaaa-0000-0000-00000000000c', (select v::uuid from t_ids where k = 'club'), 'U18_vs_X');
insert into t_ids select 'u18', public.register_match_team('54545454-aaaa-0000-0000-00000000000c', 'U18 F')::text;
select public.create_match('54545454-aaaa-0000-0000-00000000000d', (select v::uuid from t_ids where k = 'near'), 'N_vs_X');
insert into t_ids select 'nt', public.register_match_team('54545454-aaaa-0000-0000-00000000000d', 'Voisin SF')::text;
select public.set_team_visibility((select v::uuid from t_ids where k = 'sf'), 'PUBLIC');
select public.set_team_visibility((select v::uuid from t_ids where k = 'sm'), 'PUBLIC');
select public.set_team_visibility((select v::uuid from t_ids where k = 'u18'), 'LINK');
select public.set_team_visibility((select v::uuid from t_ids where k = 'nt'), 'PUBLIC');

reset role;
create function tests.followed() returns text[] language sql security definer set search_path = public as $$
  select coalesce(array_agg(t.name order by t.name), '{}') from public.team_follows f join public.club_teams t on t.id = f.team_id
  where f.user_id = '54545454-0000-0000-0000-000000000002'
$$;
grant execute on function tests.followed() to anon, authenticated;

do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$ select public.set_club_follow((select v::uuid from t_ids where k = 'club'), null) $$, '42501', null,
  'a guest cannot follow a club');
do $$ begin perform tests.act_as('54545454-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.set_club_follow((select v::uuid from t_ids where k = 'other'), null) $$, 'NOT_FOUND',
  'an unlisted club cannot be followed');

-- A choice: Seniors F only; the team by link and the team of the neighbour club are ignored.
select is(public.set_club_follow((select v::uuid from t_ids where k = 'club'),
    array[(select v::uuid from t_ids where k = 'sf'), (select v::uuid from t_ids where k = 'u18'), (select v::uuid from t_ids where k = 'nt')]) - 'clubId',
  '{"all": false, "club": "Atlantique Volley 54", "teams": 1, "followed": true}'::jsonb, 'a choice answers how many teams');
select is(tests.followed(), array['Seniors F'], 'only the ticked public team of this club is followed');
select is(public.club_followed((select v::uuid from t_ids where k = 'club')), false, 'a choice is not the whole club');
select throws_ok($$ select public.set_club_follow((select v::uuid from t_ids where k = 'club'),
    array[(select v::uuid from t_ids where k = 'nt')]) $$, 'NO_TEAM', 'a choice without a team of this club is refused');
select throws_ok($$ select public.set_club_follow((select v::uuid from t_ids where k = 'club'), '{}') $$, 'NO_TEAM',
  'an empty choice is refused');

-- The whole club, then back to a choice: Seniors M only, Seniors F dropped, the future teams no longer followed.
select is(public.set_club_follow((select v::uuid from t_ids where k = 'club'), null) ->> 'all', 'true', 'the whole club');
select is(tests.followed(), array['Seniors F', 'Seniors M'], 'all the public teams are followed');
select lives_ok($$ select public.set_club_follow((select v::uuid from t_ids where k = 'club'),
    array[(select v::uuid from t_ids where k = 'sm')]) $$, 'changing the choice');
do $$ begin perform tests.act_as('54545454-0000-0000-0000-000000000001'); end $$;
select public.set_team_visibility((select v::uuid from t_ids where k = 'u18'), 'PUBLIC');
do $$ begin perform tests.act_as('54545454-0000-0000-0000-000000000002'); end $$;
select is(tests.followed(), array['Seniors M'], 'the other team is dropped and a team made public later is not followed');

-- « NE PLUS SUIVRE LE CLUB »: nothing left.
select public.leave_club((select v::uuid from t_ids where k = 'club'));
select is(tests.followed(), '{}'::text[], 'leaving the club drops every follow');

select * from finish();
rollback;
