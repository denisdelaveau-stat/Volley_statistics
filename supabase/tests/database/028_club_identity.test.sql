-- pgTAP: migration 028 (identity of a club): only an account with the right creates a club; the club is its ADMIN's,
-- with its full name, city and web site; a bad address is refused; the club is not listed; the identity is read and
-- changed by the administrator only.
begin;
select plan(10);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, aud, role, email) values
  ('28282828-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a28@test.local'),
  ('28282828-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'b28@test.local');
update public.profiles set can_create_club = true where id = '28282828-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('28282828-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.admin_create_club('Sans droit 28', null, null, null, true) $$, 'FORBIDDEN', 'an account without the right cannot create a club');

do $$ begin perform tests.act_as('28282828-0000-0000-0000-000000000001'); end $$;
select throws_ok($$ select public.admin_create_club('Club 28', null, null, 'ftp://x', true) $$, 'INVALID_REQUEST', 'a web address must start with http(s)://');
select throws_ok($$ select public.admin_create_club('Club 28', null, null, null, false) $$, 'PRIVACY_REQUIRED', 'the privacy policy must be accepted');
insert into t_ids select 'club', public.admin_create_club('OAJLP 28', 'Olympique Antibes Juan-les-Pins Volley', 'Antibes', 'https://exemple.fr', true)::text;
select is((select count(*)::int from public.club_members where club_id = (select v::uuid from t_ids where k = 'club') and role = 'ADMIN'
  and user_id = '28282828-0000-0000-0000-000000000001'), 1, 'the creator is the ADMIN of the club');
select is((select public.club_identity((select v::uuid from t_ids where k = 'club'))), '{"fullName": "Olympique Antibes Juan-les-Pins Volley", "website": "https://exemple.fr"}'::jsonb, 'the identity is read back');
select isnt((select privacy_accepted_at from public.clubs where id = (select v::uuid from t_ids where k = 'club')), null, 'the acceptance is dated');
select is((select listed from public.clubs where id = (select v::uuid from t_ids where k = 'club')), false, 'the new club is not listed');
select lives_ok($$ select public.admin_set_club_identity((select v::uuid from t_ids where k = 'club'), '', '') $$, 'the administrator clears the identity');
select is((select public.club_identity((select v::uuid from t_ids where k = 'club'))), '{"fullName": null, "website": null}'::jsonb, 'cleared');

do $$ begin perform tests.act_as('28282828-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.club_identity((select v::uuid from t_ids where k = 'club')) $$, 'NOT_FOUND', 'a stranger cannot read the identity');

select * from finish();
rollback;
