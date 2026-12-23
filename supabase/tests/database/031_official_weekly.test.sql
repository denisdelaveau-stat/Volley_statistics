-- pgTAP: migration 031 (official pages read once a week): a source read 3 days ago is not due, one read 7 days ago
-- is; standings of 5 days are not stale, of 9 days are.
begin;
select plan(5);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, aud, role, email) values
  ('31313131-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a31@test.local');
update public.profiles set can_create_club = true where id = '31313131-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('31313131-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Officiel Hebdo 31')::text;
insert into t_ids select 'team', public.admin_create_team((select v::uuid from t_ids where k = 'club'), 'Seniors F')::text;
select public.set_team_visibility((select v::uuid from t_ids where k = 'team'), 'PUBLIC');
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nantes');
insert into t_ids select 'src', (public.save_official_source((select v::uuid from t_ids where k = 'team'),
  'https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=2026%2F2027&codent=LICA&poule=PMA&calend=COMPLET',
  '2026/2027', 'PMA') ->> 'id');
reset role;

-- a page already read, confirmed, with its standings
update public.official_sources set state = 'VERIFIED', official_team_name = 'Seniors F', pool_label = 'PMA',
  sync_requested_at = null, last_sync_at = now() - interval '3 days', last_success_at = now() - interval '5 days'
  where id = (select v::uuid from t_ids where k = 'src');
insert into public.official_standings (source_id, position, team_name, points, played, won, lost)
  values ((select v::uuid from t_ids where k = 'src'), 1, 'Seniors F', 10, 4, 4, 0);

select is((select count(*)::int from jsonb_array_elements(public.official_sources_due()) e
  where e ->> 'id' = (select v from t_ids where k = 'src')), 0, 'a source read 3 days ago is not due');
select is((public.team_public_standings((select v::uuid from t_ids where k = 'team')) ->> 'stale')::boolean, false,
  'standings of 5 days are not stale');

update public.official_sources set last_sync_at = now() - interval '7 days', last_success_at = now() - interval '9 days'
  where id = (select v::uuid from t_ids where k = 'src');
select is((select count(*)::int from jsonb_array_elements(public.official_sources_due()) e
  where e ->> 'id' = (select v from t_ids where k = 'src')), 1, 'a source read 7 days ago is due');
select is((public.team_public_standings((select v::uuid from t_ids where k = 'team')) ->> 'stale')::boolean, true,
  'standings of 9 days are stale');

update public.official_sources set last_sync_at = now() - interval '1 day', sync_requested_at = now()
  where id = (select v::uuid from t_ids where k = 'src');
select is((select count(*)::int from jsonb_array_elements(public.official_sources_due()) e
  where e ->> 'id' = (select v from t_ids where k = 'src')), 1, 'a reading asked for is due at once');

select * from finish();
rollback;
