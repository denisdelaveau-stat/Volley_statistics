-- pgTAP: migration 023 (club page v2): for a listed club anyone reads its logo file and nothing else of the bucket, the
-- next match, the matches to come of its public teams (postponed and cancelled marked, not those of a team by link),
-- the results of the season with the MVP in public form and the next match of each team.
begin;
select plan(14);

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
create function tests.add_follower(p_user uuid, p_team uuid) returns void language plpgsql security definer as $$
begin
  insert into auth.users (id, aud, role, email) values (p_user, 'authenticated', 'authenticated', 'f' || p_user || '@test.local')
    on conflict do nothing;
  insert into public.team_follows (user_id, team_id) values (p_user, p_team) on conflict do nothing;
end $$;
grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, aud, role, email) values
  ('23232323-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a23@test.local');
update public.profiles set can_create_club = true where id = '23232323-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

-- A admin of « Hall Atlantique 23 »: Seniors F public, U18 F by link.
do $$ begin perform tests.act_as('23232323-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Hall Atlantique 23')::text;
select public.create_match('23232323-aaaa-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'Seniors F_vs_Les Mouettes');
insert into t_ids select 'sen', public.register_match_team('23232323-aaaa-0000-0000-00000000000a', 'Seniors F')::text;
insert into t_ids select 'u18', public.admin_create_team((select v::uuid from t_ids where k = 'club'), 'U18 F')::text;
select public.set_team_visibility((select v::uuid from t_ids where k = 'sen'), 'PUBLIC');
select public.set_team_visibility((select v::uuid from t_ids where k = 'u18'), 'LINK');
select public.ingest_events('23232323-aaaa-0000-0000-00000000000a', 'dev-23', jsonb_build_array(
  tests.ev(1, 'a1', 'MATCH_CREATED', '{"match":{"id":"m23","opponent":{"name":"Les Mouettes"},"mvp":{"type":"PLAYER","number":9,"name":"Lina Hamon"}}}'),
  tests.ev(2, 'a2', 'MATCH_STARTED'), tests.ev(3, 'a3', 'ACTION_RECORDED', '{"set":1,"scoreA":25,"scoreB":18}'),
  tests.ev(4, 'a4', 'MATCH_ENDED')));
-- Planned: Seniors F cancelled tomorrow, postponed in 2 days, scheduled in 3 days and in 90 days; U18 F in 1 day.
select public.save_planned_match(null, (select v::uuid from t_ids where k = 'sen'), now() + interval '1 day', 'Annulé VB', true, null, null, 'CANCELLED');
select public.save_planned_match(null, (select v::uuid from t_ids where k = 'sen'), now() + interval '2 days', 'Reporté VB', false, 'Gymnase du Port', null, 'POSTPONED');
select public.save_planned_match(null, (select v::uuid from t_ids where k = 'sen'), now() + interval '3 days', 'Les Albatros', true, 'Salle Océane', 'Régionale 2');
select public.save_planned_match(null, (select v::uuid from t_ids where k = 'sen'), now() + interval '90 days', 'Trop loin VB', true, null, null);
select public.save_planned_match(null, (select v::uuid from t_ids where k = 'u18'), now() + interval '1 day', 'Lien seul VB', true, null, null);

-- Logo: the admin's file, and another file of the club.
reset role;
update public.clubs set logo_path = (select v from t_ids where k = 'club') || '/logo.png' where id = (select v::uuid from t_ids where k = 'club');
insert into storage.objects (bucket_id, name) values
  ('club-media', (select v from t_ids where k = 'club') || '/logo.png'),
  ('club-media', (select v from t_ids where k = 'club') || '/team-x.png');

-- Not listed: no logo for a visitor, no page.
do $$ begin perform tests.act_as_anon(); end $$;
select is((select count(*)::int from storage.objects where bucket_id = 'club-media' and name like (select v from t_ids where k = 'club') || '/%'), 0,
  'an unlisted club: the visitor reads no file');
select throws_ok(format('select public.club_public_page(%L)', (select v from t_ids where k = 'club')), 'P0001', 'NOT_FOUND', 'nor its page');

do $$ begin perform tests.act_as('23232323-0000-0000-0000-000000000001'); end $$;
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nantes');
do $$ begin perform tests.act_as_anon(); end $$;
select is((select array_agg(name)::text from storage.objects where bucket_id = 'club-media' and name like (select v from t_ids where k = 'club') || '/%'),
  '{' || (select v from t_ids where k = 'club') || '/logo.png}', 'listed: the visitor reads the logo and nothing else');
reset role;
do $$ begin perform tests.add_follower('23232323-0000-0000-0000-0000000000f1', (select v::uuid from t_ids where k = 'sen')); perform tests.act_as('23232323-0000-0000-0000-0000000000f1'); end $$;
create temp table t_page as select public.club_public_page((select v::uuid from t_ids where k = 'club')) as p;
reset role;
select is((select p ->> 'logo' from t_page), (select v from t_ids where k = 'club') || '/logo.png', 'the page gives the logo path');
select is((select jsonb_array_length(p -> 'upcoming') from t_page), 3, 'to come: three of the public team, not the far one, not the team by link');
select is((select array_agg(e ->> 'status' order by e ->> 'startsAt')::text from t_page, jsonb_array_elements(p -> 'upcoming') e),
  '{CANCELLED,POSTPONED,SCHEDULED}', 'cancelled and postponed are kept and marked');
select is((select p -> 'next' ->> 'opponent' from t_page), 'Reporté VB', 'the next match skips the cancelled one');
select is((select p -> 'upcoming' -> 1 ->> 'venue' from t_page), 'Gymnase du Port', 'with the gym');
select is((select p -> 'upcoming' -> 0 ->> 'team' from t_page), 'Seniors F', 'and the team name');
select is((select jsonb_array_length(p -> 'results') from t_page), 1, 'one result of the season');
select is((select p -> 'results' -> 0 -> 'mvp' from t_page), '{"type": "PLAYER", "number": 9, "name": "Lina"}'::jsonb,
  'the result with the MVP in public form');
select is((select p -> 'results' -> 0 ->> 'opponent' from t_page), 'Les Mouettes', 'and the opponent');
select is((select p -> 'teams' -> 0 -> 'next' ->> 'opponent' from t_page), 'Reporté VB', 'each team gives its next match');
select is((select jsonb_array_length(p -> 'teams') from t_page), 1, 'the team by link stays out');

select * from finish();
rollback;
