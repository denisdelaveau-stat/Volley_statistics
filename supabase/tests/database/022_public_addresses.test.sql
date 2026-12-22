-- pgTAP: migration 022 (stable public addresses): clubs and teams get a short address made from their name, unique
-- (on the platform for a club, in its club for a team), kept on rename; public_address reads back a slug or an id of a
-- listed club and of a public team only; the club page and the console settings give the slugs.
begin;
select plan(17);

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
create function tests.club_slug(p uuid) returns text language sql security definer as $$ select slug from public.clubs where id = p $$;
create function tests.team_slug(p uuid) returns text language sql security definer as $$ select slug from public.club_teams where id = p $$;
grant execute on all functions in schema tests to anon, authenticated;

-- A admin of « Club Atlantique 22 », B admin of a second club of the same name.
insert into auth.users (id, aud, role, email) values
  ('22222222-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a22@test.local'),
  ('22222222-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'b22@test.local');
update public.profiles set can_create_club = true where id in ('22222222-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000002');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('22222222-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Club Atlantique Œuvre 22')::text;
insert into t_ids select 'sen', public.admin_create_team((select v::uuid from t_ids where k = 'club'), 'Séniors F')::text;
insert into t_ids select 'sen2', public.admin_create_team((select v::uuid from t_ids where k = 'club'), 'Seniors-F')::text;
insert into t_ids select 'u18', public.admin_create_team((select v::uuid from t_ids where k = 'club'), 'U18 F')::text;
do $$ begin perform tests.act_as('22222222-0000-0000-0000-000000000002'); end $$;
insert into t_ids select 'club2', public.create_club('Club Atlantique Œuvre 22')::text;
insert into t_ids select 'sen_b', public.admin_create_team((select v::uuid from t_ids where k = 'club2'), 'Séniors F')::text;

-- Made from the name: lower case, no accent, « œ » → « oe », dashes; unique.
select is(tests.club_slug((select v::uuid from t_ids where k = 'club')), 'club-atlantique-oeuvre-22', 'the club address comes from its name');
select is(tests.club_slug((select v::uuid from t_ids where k = 'club2')), 'club-atlantique-oeuvre-22-2', 'a second club of the same name gets « -2 »');
select is(tests.team_slug((select v::uuid from t_ids where k = 'sen')), 'seniors-f', 'the team address comes from its name');
select is(tests.team_slug((select v::uuid from t_ids where k = 'sen2')), 'seniors-f-2', 'a team of the same address in the club gets « -2 »');
select is(tests.team_slug((select v::uuid from t_ids where k = 'sen_b')), 'seniors-f', 'the same team address in another club is free');
reset role;
select is(public.slugify('  !!  ', 'equipe'), 'equipe', 'nothing usable: the fallback');
select is(public.slugify(repeat('a', 70), 'x'), repeat('a', 56), 'cut at 56 characters');

-- Kept on rename: a printed QR code keeps working.
do $$ begin perform tests.act_as('22222222-0000-0000-0000-000000000001'); end $$;
select public.admin_rename_team((select v::uuid from t_ids where k = 'sen'), 'Seniors Filles');
select is(tests.team_slug((select v::uuid from t_ids where k = 'sen')), 'seniors-f', 'a renamed team keeps its address');

-- The console shows the address of the club.
select is(public.club_directory_settings((select v::uuid from t_ids where k = 'club')) ->> 'slug', 'club-atlantique-oeuvre-22',
  'the console settings give the address');

-- Not listed: nothing public.
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$select public.public_address('club-atlantique-oeuvre-22')$$, 'P0001', 'NOT_FOUND', 'an unlisted club has no address');

-- Listed, Séniors F public, U18 by link.
do $$ begin perform tests.act_as('22222222-0000-0000-0000-000000000001'); end $$;
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nantes');
select public.set_team_visibility((select v::uuid from t_ids where k = 'sen'), 'PUBLIC');
select public.set_team_visibility((select v::uuid from t_ids where k = 'u18'), 'LINK');
do $$ begin perform tests.act_as_anon(); end $$;
select is(public.public_address(' Club-Atlantique-Oeuvre-22 ') ->> 'clubId', (select v from t_ids where k = 'club'),
  'anyone reads back a club address, case and spaces ignored');
select is(public.public_address((select v from t_ids where k = 'club')) ->> 'clubSlug', 'club-atlantique-oeuvre-22',
  'an older address with the id gives the slug');
select is(public.public_address('club-atlantique-oeuvre-22', 'seniors-f') ->> 'teamId', (select v from t_ids where k = 'sen'),
  'the address of a public team');
select throws_ok($$select public.public_address('club-atlantique-oeuvre-22', 'u18-f')$$, 'P0001', 'NOT_FOUND',
  'a team by link has no public address');
select throws_ok($$select public.public_address('club-atlantique-oeuvre-22-2', 'seniors-f')$$, 'P0001', 'NOT_FOUND',
  'the other club of the same name is not listed');
select is(public.club_public_page((select v::uuid from t_ids where k = 'club')) ->> 'slug', 'club-atlantique-oeuvre-22',
  'the club page gives the club address');
select is(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'teams' -> 0 ->> 'slug', 'seniors-f',
  'and the address of each public team');

select * from finish();
rollback;
