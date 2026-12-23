-- pgTAP: migration 030 (licence number of a player): the administrator sets and reads it; a bad value is refused;
-- a stranger can neither read nor change it; no public function returns it.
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

insert into auth.users (id, aud, role, email) values
  ('30303030-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a30@test.local'),
  ('30303030-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'b30@test.local');
update public.profiles set can_create_club = true where id = '30303030-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('30303030-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.admin_create_club('Club 30', null, null, null, true)::text;
insert into t_ids select 'pl', public.admin_create_player((select v::uuid from t_ids where k = 'club'), 'Joueur Trente')::text;
select lives_ok($$ select public.admin_set_player_licence((select v::uuid from t_ids where k = 'pl'), ' A123456 ') $$, 'the administrator sets the licence');
select is((select public.player_licences((select v::uuid from t_ids where k = 'club')) ->> (select v from t_ids where k = 'pl')), 'A123456', 'it is read back, trimmed');
select throws_ok($$ select public.admin_set_player_licence((select v::uuid from t_ids where k = 'pl'), 'bad;value') $$, 'INVALID_REQUEST', 'a bad value is refused');
select lives_ok($$ select public.admin_set_player_licence((select v::uuid from t_ids where k = 'pl'), '') $$, 'it can be cleared');
select is((select public.player_licences((select v::uuid from t_ids where k = 'club'))), '{}'::jsonb, 'cleared');

do $$ begin perform tests.act_as('30303030-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.player_licences((select v::uuid from t_ids where k = 'club')) $$, 'NOT_FOUND', 'a stranger cannot read the licences');
select throws_ok($$ select public.admin_set_player_licence((select v::uuid from t_ids where k = 'pl'), 'A1') $$, 'NOT_FOUND', 'a stranger cannot change a licence');

select * from finish();
rollback;
