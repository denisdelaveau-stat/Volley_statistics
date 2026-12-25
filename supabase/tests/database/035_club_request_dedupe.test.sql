-- pgTAP: migration 035: three requests of one address for the same club (same name and city, case ignored) give one
-- club; a request for another club of the same address still gives its own club.
begin;
select plan(4);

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

insert into auth.users (id, aud, role, email) values ('35353535-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'dup35@test.local');
do $$ begin perform tests.act_as_anon(); end $$;
select public.request_club('Club Dup 35', 'Nice', 'dup35@test.local', true, '');
select public.request_club('club dup 35', 'NICE', 'dup35@test.local', true, '');
select public.request_club('Club Autre 35', 'Nice', 'dup35@test.local', true, '');
reset role;
select is((select count(*)::int from public.clubs where lower(name) in ('club dup 35', 'club autre 35')), 0, 'the requests create nothing');
update auth.users set email_confirmed_at = now() where id = '35353535-0000-0000-0000-000000000001';
select is((select count(*)::int from public.clubs where lower(name) = 'club dup 35'), 1, 'three requests for the same club give one club');
select is((select count(*)::int from public.clubs where lower(name) = 'club autre 35'), 1, 'another club of the same address still has its own club');
select is((select count(*)::int from public.club_requests where lower(email) = 'dup35@test.local' and attached_at is not null), 3, 'every request is closed');

select * from finish();
rollback;
