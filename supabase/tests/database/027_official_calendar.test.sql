-- pgTAP: migration 027 (official FFVolley calendar and standings): only the administrator of the club links an
-- official page; the reading proposes the teams, the administrator confirms one; the import adds the matches by
-- official code, changes them on the next reading and never deletes one that is missing; the standings keep the
-- official order; nothing is public before the confirmation; the job functions are not open to the accounts.
begin;
select plan(25);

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
create function tests.add_follower(p_user uuid, p_team uuid) returns void language plpgsql security definer as $$
begin
  insert into auth.users (id, aud, role, email) values (p_user, 'authenticated', 'authenticated', 'f' || p_user || '@test.local')
    on conflict do nothing;
  insert into public.team_follows (user_id, team_id) values (p_user, p_team) on conflict do nothing;
end $$;
grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, aud, role, email) values
  ('27272727-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a27@test.local'),
  ('27272727-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'x27@test.local');
update public.profiles set can_create_club = true where id = '27272727-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('27272727-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Officiel Atlantique 27')::text;
insert into t_ids select 'team', public.admin_create_team((select v::uuid from t_ids where k = 'club'), 'Seniors F')::text;
select public.set_team_visibility((select v::uuid from t_ids where k = 'team'), 'PUBLIC');
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nantes');

select throws_ok(format($$ select public.save_official_source(%L, 'https://example.org/vbspo_calendrier.php?x', '2026/2027', 'PMA') $$,
  (select v from t_ids where k = 'team')), 'P0001', 'INVALID_REQUEST', 'another site is refused');
insert into t_ids select 'src', public.save_official_source((select v::uuid from t_ids where k = 'team'),
  'https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=2026%2F2027&codent=LICA&poule=PMA&calend=COMPLET',
  '2026/2027', 'PMA')::text;
select is((select v::jsonb ->> 'state' from t_ids where k = 'src'), 'PENDING', 'the administrator links the official page: waiting for a reading');
select ok((select v::jsonb ->> 'requestedAt' from t_ids where k = 'src') is not null, 'and a reading is asked for');

do $$ begin perform tests.act_as('27272727-0000-0000-0000-000000000002'); end $$;
select throws_ok(format('select public.save_official_source(%L, %L, %L, %L)', (select v from t_ids where k = 'team'),
  'https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=2026%2F2027', '2026/2027', 'PMA'),
  'P0001', 'NOT_FOUND', 'a stranger cannot');
select throws_ok('select public.official_sources_due()', '42501', null, 'the job functions are not open to an account');
select throws_ok(format('select public.official_apply(%L, %L, %L, %L, %L)', (select v::jsonb ->> 'id' from t_ids where k = 'src'), 'x', '[]', '[]', '[]'),
  '42501', null, 'nor the import');

reset role;
select is((select count(*)::int from jsonb_array_elements(public.official_sources_due()) e
  where e ->> 'id' = (select v::jsonb ->> 'id' from t_ids where k = 'src')), 1, 'the job sees the source to read');
select public.official_record_preview((select (v::jsonb ->> 'id')::uuid from t_ids where k = 'src'), 'PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A',
  '["VB Estuaire", "Officiel Atlantique", "Les Mouettes"]');

do $$ begin perform tests.act_as('27272727-0000-0000-0000-000000000001'); end $$;
select is(public.club_official_sources((select v::uuid from t_ids where k = 'club')) -> 0 ->> 'state', 'TO_CONFIRM',
  'after the reading: the administrator chooses the team');
select is(jsonb_array_length(public.club_official_sources((select v::uuid from t_ids where k = 'club')) -> 0 -> 'teams'), 3,
  'among the teams of the pool');
select throws_ok(format('select public.confirm_official_team(%L, %L)', (select v from t_ids where k = 'team'), 'Inconnu VB'),
  'P0001', 'INVALID_REQUEST', 'a name not read on the page is refused');

-- Before the confirmation nothing is public.
do $$ begin perform tests.act_as_anon(); end $$;
select is(public.team_public_standings((select v::uuid from t_ids where k = 'team')), null, 'no standings before the confirmation');

do $$ begin perform tests.act_as('27272727-0000-0000-0000-000000000001'); end $$;
select is((public.confirm_official_team((select v::uuid from t_ids where k = 'team'), 'Officiel Atlantique')) ->> 'state',
  'VERIFIED', 'confirmed');

reset role;
select is(public.official_apply((select (v::jsonb ->> 'id')::uuid from t_ids where k = 'src'), 'PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A',
  '["VB Estuaire", "Officiel Atlantique", "Les Mouettes"]',
  format('[{"code": "PMAR084", "date": "%s", "time": null, "timeTbc": true, "home": true, "opponent": "Les Mouettes", "venue": null, "status": "SCHEDULED"},
           {"code": "PMAR091", "date": "%s", "time": "18:00", "timeTbc": false, "home": false, "opponent": "VB Estuaire", "venue": "Gymnase du Port", "status": "SCHEDULED"}]',
    to_char(now() + interval '5 days', 'YYYY-MM-DD'), to_char(now() + interval '12 days', 'YYYY-MM-DD'))::jsonb,
  '[{"position": 1, "team": "VB Estuaire", "points": 22, "played": 9, "won": 8, "lost": 1},
    {"position": 2, "team": "Officiel Atlantique", "points": 19, "played": 9, "won": 6, "lost": 3},
    {"position": 3, "team": "Les Mouettes", "points": 15, "played": 9, "won": 5, "lost": 4}]'),
  '{"added": 2, "changed": 0}'::jsonb, 'the import adds the two matches of the team');
select is(public.official_apply((select (v::jsonb ->> 'id')::uuid from t_ids where k = 'src'), 'PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A',
  '["VB Estuaire", "Officiel Atlantique", "Les Mouettes"]',
  format('[{"code": "PMAR084", "date": "%s", "time": "20:30", "timeTbc": false, "home": true, "opponent": "Les Mouettes", "venue": "Salle Océane", "status": "SCHEDULED"}]',
    to_char(now() + interval '5 days', 'YYYY-MM-DD'))::jsonb, '[]'),
  '{"added": 0, "changed": 1}'::jsonb, 'the next reading changes the time, adds nothing');
select is((select count(*)::int from public.planned_matches where source_id = (select (v::jsonb ->> 'id')::uuid from t_ids where k = 'src')), 2,
  'a match missing from one reading is kept');
select is((select time_tbc from public.planned_matches where official_code = 'PMAR084'), false, 'the time is now known');
select is(public.official_apply((select (v::jsonb ->> 'id')::uuid from t_ids where k = 'src'), 'PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A',
  '[]', format('[{"code": "PMAA046", "date": "%s", "time": "20:00", "timeTbc": false, "home": true, "opponent": "Côte Sauvage", "venue": null,
    "status": "PLAYED", "setsFor": 3, "setsAgainst": 1, "competition": "Pré-Nationale M · Poule A"}]',
    to_char(now() - interval '2 days', 'YYYY-MM-DD'))::jsonb, '[]'),
  '{"added": 1, "changed": 0}'::jsonb, 'a played match is imported with its score');
select is((select competition || ' ' || official_sets_for || '-' || official_sets_against from public.planned_matches
  where official_code = 'PMAA046'), 'Pré-Nationale M · Poule A 3-1', 'the short pool name and the official score are kept');

do $$ begin perform tests.add_follower('27272727-0000-0000-0000-0000000000f1', (select v::uuid from t_ids where k = 'team')); perform tests.act_as('27272727-0000-0000-0000-0000000000f1'); end $$;
select is((select array_agg(r ->> 'team' order by (r ->> 'position')::int)::text
  from jsonb_array_elements(public.team_public_standings((select v::uuid from t_ids where k = 'team')) -> 'rows') r),
  '{"VB Estuaire","Officiel Atlantique","Les Mouettes"}', 'a visitor reads the standings in the official order');
select is((select r ->> 'position'
  from jsonb_array_elements(public.team_public_standings((select v::uuid from t_ids where k = 'team')) -> 'rows') r
  where (r ->> 'me')::boolean), '2',
  'the club team is marked');
select is((select e ->> 'official' from jsonb_array_elements(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'upcoming') e
  where e ->> 'opponent' = 'VB Estuaire'), 'true', 'the club page marks an official match');
select is((select e ->> 'setsA' || '-' || (e ->> 'setsB') || ' ' || (e ->> 'won') || ' ' || (e ->> 'official')
  from jsonb_array_elements(public.team_public_results((select v::uuid from t_ids where k = 'team'))) e
  where e ->> 'opponent' = 'Côte Sauvage'), '3-1 true true', 'the official result is in the results of the team');
select is((select count(*)::int from jsonb_array_elements(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'results') e
  where e ->> 'official' = 'true'), 1, 'and in the results of the club page');

do $$ begin perform tests.act_as('27272727-0000-0000-0000-000000000001'); end $$;
select throws_ok(format('select public.request_official_sync(%L)', (select v from t_ids where k = 'team')),
  'P0001', 'TOO_SOON', '« Mettre à jour » waits 10 minutes after a reading');
select public.remove_official_source((select v::uuid from t_ids where k = 'team'));
reset role;
select is((select count(*)::int from public.planned_matches where team_id = (select v::uuid from t_ids where k = 'team')
  and official_code is null and source_id is null), 3, 'removing the page keeps the matches as ordinary planned matches');

select * from finish();
rollback;
