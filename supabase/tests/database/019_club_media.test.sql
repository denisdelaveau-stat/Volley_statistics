-- pgTAP: migration 019 with 041 (club logo for the MVP card; no photo of a team or a player since 041): only the administrator of the club sets
-- them, a photo needs the consent, a path outside the folder of the club is refused, members read the media of a team
-- by its name, and the files of the bucket are private to the club.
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
grant execute on all functions in schema tests to anon, authenticated;

-- A admin of the club « Médias 19 »; C coach of the club; O member of no club.
insert into auth.users (id, aud, role, email) values
  ('19191919-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a19@test.local'),
  ('19191919-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'c19@test.local'),
  ('19191919-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'o19@test.local');
update public.profiles set can_create_club = true where id = '19191919-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('19191919-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Médias Volley 19')::text;
reset role; -- the staff joins by an invitation (049: set_member only changes a role)
insert into public.club_members (club_id, user_id, role) values ((select v::uuid from t_ids where k = 'club'), '19191919-0000-0000-0000-000000000002', 'COACH');
do $$ begin perform tests.act_as('19191919-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'team', public.admin_create_team((select v::uuid from t_ids where k = 'club'), 'U18 F')::text;
insert into t_ids select 'player', public.admin_create_player((select v::uuid from t_ids where k = 'club'), 'Lina H.')::text;
select public.admin_set_membership((select v::uuid from t_ids where k = 'team'), (select v::uuid from t_ids where k = 'player'), 'opp', 9);

-- Direct reads of the tables as the owner (no grant to the accounts: everything goes through functions).
reset role;
select is((select count(*)::int from storage.buckets where id = 'club-media' and not public), 1, 'the bucket is private');
do $$ begin perform tests.act_as('19191919-0000-0000-0000-000000000001'); end $$;

-- The logo needs no consent. Since 041 no photo of a player or a team is taken (NO_PHOTO).
select lives_ok(format('select public.admin_set_media(%L, %L, %L)', 'CLUB', (select v from t_ids where k = 'club'),
  (select v from t_ids where k = 'club') || '/logo.png'), 'the club administrator sets the logo');
select throws_ok(format('select public.admin_set_media(%L, %L, %L, true)', 'PLAYER', (select v from t_ids where k = 'player'),
  (select v from t_ids where k = 'club') || '/player-1.png'), 'P0001', 'NO_PHOTO', 'a player photo is refused (041)');
select throws_ok(format('select public.admin_set_media(%L, %L, %L, true)', 'TEAM', (select v from t_ids where k = 'team'),
  (select v from t_ids where k = 'club') || '/team-1.jpg'), 'P0001', 'NO_PHOTO', 'a team photo is refused (041)');
select throws_ok(format('select public.admin_set_media(%L, %L, %L)', 'CLUB', (select v from t_ids where k = 'club'),
  gen_random_uuid()::text || '/logo.png'), 'P0001', 'INVALID_REQUEST', 'a path in the folder of another club is refused');
select throws_ok(format('select public.admin_set_media(%L, %L, %L)', 'BALL', (select v from t_ids where k = 'team'), null),
  'P0001', 'INVALID_REQUEST', 'an unknown kind is refused');

-- The console reads the logo with the club.
select is((public.admin_club((select v::uuid from t_ids where k = 'club')) -> 'club' ->> 'logo_path'),
  (select v from t_ids where k = 'club') || '/logo.png', 'admin_club gives the logo');

-- The coach reads the logo for his team, never a photo; he cannot set the media.
do $$ begin perform tests.act_as('19191919-0000-0000-0000-000000000002'); end $$;
select is((public.team_media((select v::uuid from t_ids where k = 'club'), 'U18 F') ->> 'logo'),
  (select v from t_ids where k = 'club') || '/logo.png', 'a coach reads the logo');
select is((public.team_media((select v::uuid from t_ids where k = 'club'), 'U18 F') -> 'players'), '{}'::jsonb,
  'and no photo (041)');
select throws_ok(format('select public.admin_set_media(%L, %L, null)', 'CLUB', (select v from t_ids where k = 'club')),
  'P0001', 'NOT_FOUND', 'a coach does not set the media');

-- Someone outside the club reads nothing.
do $$ begin perform tests.act_as('19191919-0000-0000-0000-000000000003'); end $$;
select throws_ok(format('select public.team_media(%L, %L)', (select v from t_ids where k = 'club'), 'U18 F'),
  'P0001', 'NOT_FOUND', 'someone outside the club does not read the media');
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok(format('select public.team_media(%L, %L)', (select v from t_ids where k = 'club'), 'U18 F'),
  '42501', null, 'a visitor cannot even call it');

-- Removing the logo gives back the old path (for the console to delete the file).
do $$ begin perform tests.act_as('19191919-0000-0000-0000-000000000001'); end $$;
select is(public.admin_set_media('CLUB', (select v::uuid from t_ids where k = 'club'), null),
  (select v from t_ids where k = 'club') || '/logo.png', 'the old path is returned');
reset role;
select is((select logo_path from public.clubs where id = (select v::uuid from t_ids where k = 'club')), null,
  'and the logo is cleared');

select * from finish();
rollback;
