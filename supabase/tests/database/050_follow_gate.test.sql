-- pgTAP: migration 050 (the matches of a public club only for the account that follows the club or the team).
-- A visitor (or a signed-in account that follows nothing) sees the clubs and their public teams, no match.
begin;
select plan(16);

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
create function tests.ev(p_n int, p_id text, p_type text, p_payload jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object('eventId', p_id, 'eventType', p_type, 'schemaVersion', '3.0.0', 'correlationId', 'c-' || p_id,
    'provenance', 'LIVE_CAPTURE', 'clientSequence', p_n, 'payload', p_payload)
$$;
create function tests.dir_live(p_club uuid) returns int language sql as $$
  select jsonb_array_length(e -> 'live') from jsonb_array_elements(public.club_directory()) e where e ->> 'clubId' = p_club::text
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- A administers the club « Gate 50 »; T follows the team U15 only; C follows the whole club; N follows nothing.
insert into auth.users (id, aud, role, email) values
  ('50505050-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a50@test.local'),
  ('50505050-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 't50@test.local'),
  ('50505050-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'c50@test.local'),
  ('50505050-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'n50@test.local');
update public.profiles set can_create_club = true where id = '50505050-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('50505050-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.admin_create_club('Gate 50', null, 'Lyon', null, true)::text;
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Lyon');
select public.create_match('50505050-1111-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'Gate U15_vs_Nice');
insert into t_ids select 'u15', public.register_match_team('50505050-1111-0000-0000-00000000000a', 'Gate U15')::text;
select public.create_match('50505050-1111-0000-0000-00000000000b', (select v::uuid from t_ids where k = 'club'), 'Gate U18_vs_Nice');
insert into t_ids select 'u18', public.register_match_team('50505050-1111-0000-0000-00000000000b', 'Gate U18')::text;
select public.set_team_visibility((select v::uuid from t_ids where k = 'u15'), 'PUBLIC');
select public.set_team_visibility((select v::uuid from t_ids where k = 'u18'), 'PUBLIC');
select public.ingest_events('50505050-1111-0000-0000-00000000000a', 'dev-50a', jsonb_build_array(
  tests.ev(1, 'a1', 'MATCH_CREATED', '{"match":{"id":"x"}}'), tests.ev(2, 'a2', 'MATCH_STARTED')));
select public.ingest_events('50505050-1111-0000-0000-00000000000b', 'dev-50b', jsonb_build_array(
  tests.ev(1, 'b1', 'MATCH_CREATED', '{"match":{"id":"y"}}'), tests.ev(2, 'b2', 'MATCH_STARTED')));

do $$ begin perform tests.act_as('50505050-0000-0000-0000-000000000002'); end $$;
select public.follow_public_team((select v::uuid from t_ids where k = 'u15'));
do $$ begin perform tests.act_as('50505050-0000-0000-0000-000000000003'); end $$;
select public.follow_public_club((select v::uuid from t_ids where k = 'club'));

-- A visitor: the club and its teams, none of the matches.
do $$ begin perform tests.act_as_anon(); end $$;
select is(tests.dir_live((select v::uuid from t_ids where k = 'club')), 0, 'the directory lists the club but none of its live matches');
select is(jsonb_array_length(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'teams'), 2,
  'the page lists the two public teams');
select is((public.club_public_page((select v::uuid from t_ids where k = 'club')) ->> 'matchesLocked')::boolean, true,
  'and says that the matches are locked');
select is(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'teams' -> 0 -> 'live', 'null'::jsonb,
  'no live match on the team');
select is((public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'teams' -> 0 ->> 'locked')::boolean, true,
  'the team says it is locked');
select throws_ok($$select public.team_public_results((select v::uuid from t_ids where k = 'u15'))$$, 'P0001', 'FOLLOW_REQUIRED',
  'the results of a team need the follow');
select throws_ok($$select public.public_match('50505050-1111-0000-0000-00000000000a')$$, 'P0001', 'FOLLOW_REQUIRED',
  'a public match opened by its id too');

-- A signed-in account that follows nothing is a visitor.
do $$ begin perform tests.act_as('50505050-0000-0000-0000-000000000004'); end $$;
select is(tests.dir_live((select v::uuid from t_ids where k = 'club')), 0, 'an account that follows nothing sees no live match');
select throws_ok($$select public.public_match('50505050-1111-0000-0000-00000000000b')$$, 'P0001', 'FOLLOW_REQUIRED',
  'nor opens one');

-- A follower of the team U15: its match only.
do $$ begin perform tests.act_as('50505050-0000-0000-0000-000000000002'); end $$;
select is(tests.dir_live((select v::uuid from t_ids where k = 'club')), 1, 'the follower of a team sees its live match in the directory');
select is(public.public_match('50505050-1111-0000-0000-00000000000a') ->> 'status', 'LIVE', 'opens the match of the followed team');
select throws_ok($$select public.public_match('50505050-1111-0000-0000-00000000000b')$$, 'P0001', 'FOLLOW_REQUIRED',
  'but not the match of the other team');
select is((public.club_public_page((select v::uuid from t_ids where k = 'club')) ->> 'matchesLocked')::boolean, false,
  'the page is not locked as soon as one team is followed');
select lives_ok($$select public.team_public_results((select v::uuid from t_ids where k = 'u15'))$$, 'the results of the followed team are read');

-- A follower of the whole club: both teams.
do $$ begin perform tests.act_as('50505050-0000-0000-0000-000000000003'); end $$;
select is(tests.dir_live((select v::uuid from t_ids where k = 'club')), 2, 'the follower of the club sees both live matches');
select is(public.public_match('50505050-1111-0000-0000-00000000000b') ->> 'status', 'LIVE', 'and opens either');

select * from finish();
rollback;
