-- pgTAP: migration 026 (fix of the public logo policy of 023): a guest or a signed-in stranger reads the bucket without
-- « permission denied »; they get the logo of a listed club and nothing else; nothing while the club is not listed.
begin;
select plan(6);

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
  ('26262626-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a26@test.local'),
  ('26262626-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'fan26@test.local');
update public.profiles set can_create_club = true where id = '26262626-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('26262626-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Logo Atlantique 26')::text;
reset role;
update public.clubs set logo_path = (select v from t_ids where k = 'club') || '/logo.png' where id = (select v::uuid from t_ids where k = 'club');
insert into storage.objects (bucket_id, name) values
  ('club-media', (select v from t_ids where k = 'club') || '/logo.png'),
  ('club-media', (select v from t_ids where k = 'club') || '/team.png');

do $$ begin perform tests.act_as_anon(); end $$;
select lives_ok($$ select count(*) from storage.objects where bucket_id = 'club-media' $$, 'a guest reads the bucket without error');
select is((select count(*)::int from storage.objects where name like (select v from t_ids where k = 'club') || '/%'), 0,
  'nothing while the club is not listed');

do $$ begin perform tests.act_as('26262626-0000-0000-0000-000000000001'); end $$;
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nantes');

do $$ begin perform tests.act_as_anon(); end $$;
select is((select array_agg(name)::text from storage.objects where bucket_id = 'club-media' and name like (select v from t_ids where k = 'club') || '/%'),
  (select '{' || v || '/logo.png}' from t_ids where k = 'club'), 'listed: a guest gets the logo only');

do $$ begin perform tests.act_as('26262626-0000-0000-0000-000000000002'); end $$;
select lives_ok($$ select count(*) from storage.objects where bucket_id = 'club-media' $$, 'a signed-in stranger reads the bucket without error');
select is((select array_agg(name)::text from storage.objects where bucket_id = 'club-media' and name like (select v from t_ids where k = 'club') || '/%'),
  (select '{' || v || '/logo.png}' from t_ids where k = 'club'), 'and gets the logo only');

reset role;
select is(public.is_public_club_logo((select v from t_ids where k = 'club') || '/team.png'), false, 'another file of the club is not public');

select * from finish();
rollback;
