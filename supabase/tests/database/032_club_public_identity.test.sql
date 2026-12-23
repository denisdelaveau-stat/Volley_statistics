-- pgTAP: migration 032 (public identity of a club): the public page of a LISTED club gives its full name and web site,
-- nothing when the club did not fill them, and an unlisted club has no public page at all.
begin;
select plan(5);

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
  ('32323232-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a32@test.local');
update public.profiles set can_create_club = true where id = '32323232-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('32323232-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'full', public.admin_create_club('Club Complet 32', 'Association Sportive Complète', 'Nice', 'https://exemple.fr', true)::text;
insert into t_ids select 'bare', public.admin_create_club('Club Simple 32', null, 'Nice', null, true)::text;
select public.set_club_directory((select v::uuid from t_ids where k = 'full'), true, 'Nice');
select public.set_club_directory((select v::uuid from t_ids where k = 'bare'), true, 'Nice');

do $$ begin perform tests.act_as_anon(); end $$;
select is(public.club_public_page((select v::uuid from t_ids where k = 'full')) ->> 'fullName', 'Association Sportive Complète', 'the public page gives the full name');
select is(public.club_public_page((select v::uuid from t_ids where k = 'full')) ->> 'website', 'https://exemple.fr', 'and the web site');
select is(public.club_public_page((select v::uuid from t_ids where k = 'bare')) -> 'website', 'null'::jsonb, 'a club without web site gives null');

reset role;
update public.clubs set listed = false where id = (select v::uuid from t_ids where k = 'full');
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok(format('select public.club_public_page(%L)', (select v from t_ids where k = 'full')), 'P0001', 'NOT_FOUND', 'an unlisted club has no public page');
select is(public.club_public_page((select v::uuid from t_ids where k = 'bare')) ->> 'fullName', null, 'a club without full name gives null');

select * from finish();
rollback;
