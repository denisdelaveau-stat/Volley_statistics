-- pgTAP: migration 038: the administrator and the coach of a club read its matches with their team and result; a scorer
-- and a stranger cannot.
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

insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('38383838-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'adm38@test.local', now()),
  ('38383838-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'coach38@test.local', now()),
  ('38383838-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'scorer38@test.local', now()),
  ('38383838-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'other38@test.local', now());
insert into public.clubs (id, kind, name, created_by, city) values
  ('38383838-1111-0000-0000-000000000001', 'CLUB', 'Club Matchs 38', '38383838-0000-0000-0000-000000000001', 'Nice');
insert into public.club_members (club_id, user_id, role) values
  ('38383838-1111-0000-0000-000000000001', '38383838-0000-0000-0000-000000000001', 'ADMIN'),
  ('38383838-1111-0000-0000-000000000001', '38383838-0000-0000-0000-000000000002', 'COACH'),
  ('38383838-1111-0000-0000-000000000001', '38383838-0000-0000-0000-000000000003', 'SCORER');
insert into public.club_teams (id, club_id, name) values ('38383838-2222-0000-0000-000000000001', '38383838-1111-0000-0000-000000000001', 'Seniors 38');
insert into public.club_staff_teams (club_id, user_id, team_id) values -- 043: the coach is given the team
  ('38383838-1111-0000-0000-000000000001', '38383838-0000-0000-0000-000000000002', '38383838-2222-0000-0000-000000000001');
insert into public.matches (id, club_id, owner_id, title, team_id) values
  ('38383838-3333-0000-0000-000000000001', '38383838-1111-0000-0000-000000000001', '38383838-0000-0000-0000-000000000003',
   'Club Matchs 38 – Club Alpha Volley', '38383838-2222-0000-0000-000000000001');

do $$ begin perform tests.act_as('38383838-0000-0000-0000-000000000001'); end $$;
select is(jsonb_array_length(public.club_match_list('38383838-1111-0000-0000-000000000001')), 1, 'the administrator reads the match');
select is(public.club_match_list('38383838-1111-0000-0000-000000000001') -> 0 ->> 'team', 'Seniors 38', 'with its team');
do $$ begin perform tests.act_as('38383838-0000-0000-0000-000000000002'); end $$;
select is(jsonb_array_length(public.club_match_list('38383838-1111-0000-0000-000000000001')), 1, 'the coach reads it too');
do $$ begin perform tests.act_as('38383838-0000-0000-0000-000000000003'); end $$;
select throws_ok($$ select public.club_match_list('38383838-1111-0000-0000-000000000001') $$, 'NOT_FOUND', 'a scorer has no console');
do $$ begin perform tests.act_as('38383838-0000-0000-0000-000000000004'); end $$;
select throws_ok($$ select public.club_match_list('38383838-1111-0000-0000-000000000001') $$, 'NOT_FOUND', 'a stranger reads nothing');

select * from finish();
rollback;
