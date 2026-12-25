-- pgTAP: migration 039: the platform administrator reads the totals day by day (one more day before the period); a club
-- administrator cannot.
begin;
select plan(6);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('39393939-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'plat39@test.local', now()),
  ('39393939-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'adm39@test.local', now());
insert into public.platform_admins (user_id) values ('39393939-0000-0000-0000-000000000001');
insert into public.clubs (id, kind, name, created_by, city, created_at) values
  ('39393939-1111-0000-0000-000000000001', 'CLUB', 'Club Stats 39', '39393939-0000-0000-0000-000000000002', 'Nice', now() - interval '10 days');
insert into public.club_members (club_id, user_id, role) values
  ('39393939-1111-0000-0000-000000000001', '39393939-0000-0000-0000-000000000002', 'ADMIN');
insert into public.players (club_id, name) values ('39393939-1111-0000-0000-000000000001', 'Joueuse 39');

do $$ begin perform tests.act_as('39393939-0000-0000-0000-000000000001'); end $$;
select is(jsonb_array_length(public.admin_platform_stats(7) -> 'days'), 8, 'seven days plus the day before');
select is(jsonb_array_length(public.admin_platform_stats(7) -> 'players'), 8, 'one value a day for each measure');
select ok((public.admin_platform_stats(7) -> 'players' ->> 7)::int > (public.admin_platform_stats(7) -> 'players' ->> 6)::int,
  'the player created today is counted today only');
select ok((public.admin_platform_stats(30) -> 'clubs' ->> 30)::int > (public.admin_platform_stats(30) -> 'clubs' ->> 0)::int,
  'the club created 10 days ago is in the curve');
select is(jsonb_array_length(public.admin_platform_stats(1000) -> 'days'), 367, 'the period is capped at 366 days');
do $$ begin perform tests.act_as('39393939-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.admin_platform_stats(30) $$, 'NOT_FOUND', 'a club administrator reads nothing');

select * from finish();
rollback;
