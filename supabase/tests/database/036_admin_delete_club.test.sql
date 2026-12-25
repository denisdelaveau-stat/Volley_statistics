-- pgTAP: migration 036: only the platform administrator deletes a club, and only a suspended one; a personal club is
-- never deleted this way; the club goes with its teams and members.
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
  ('36363636-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'root36@test.local', now()),
  ('36363636-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'adm36@test.local', now());
insert into public.platform_admins (user_id) values ('36363636-0000-0000-0000-000000000001');
insert into public.clubs (id, kind, name, created_by, city) values
  ('36363636-1111-0000-0000-000000000001', 'CLUB', 'Club Del 36', '36363636-0000-0000-0000-000000000002', 'Nice');
insert into public.club_members (club_id, user_id, role) values
  ('36363636-1111-0000-0000-000000000001', '36363636-0000-0000-0000-000000000002', 'ADMIN');
insert into public.club_teams (id, club_id, name) values ('36363636-2222-0000-0000-000000000001', '36363636-1111-0000-0000-000000000001', 'Seniors 36');

do $$ begin perform tests.act_as('36363636-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.admin_delete_club('36363636-1111-0000-0000-000000000001') $$, 'NOT_FOUND', 'a club administrator cannot delete the club');

do $$ begin perform tests.act_as('36363636-0000-0000-0000-000000000001'); end $$;
select throws_ok($$ select public.admin_delete_club('36363636-1111-0000-0000-000000000001') $$, 'NOT_SUSPENDED', 'a club that is not suspended is not deleted');
select public.admin_suspend_club('36363636-1111-0000-0000-000000000001', true);
select throws_ok($$ select public.admin_delete_club((select id from public.clubs where kind = 'PERSONAL' and created_by = '36363636-0000-0000-0000-000000000002')) $$, 'NOT_FOUND', 'a personal club is never deleted this way');
select lives_ok($$ select public.admin_delete_club('36363636-1111-0000-0000-000000000001') $$, 'the platform administrator deletes a suspended club');
reset role;
select is((select count(*)::int from public.clubs where id = '36363636-1111-0000-0000-000000000001'), 0, 'the club is gone');
select is((select count(*)::int from public.club_teams where club_id = '36363636-1111-0000-0000-000000000001'), 0, 'its teams went with it');

select * from finish();
rollback;
