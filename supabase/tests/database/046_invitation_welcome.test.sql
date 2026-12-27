-- pgTAP: migration 046: the welcome of a person who accepted an invitation: club, city, role, first name, the person who
-- invited him and his teams (none for an administrator); only a member reads it.
begin;
select plan(9);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- 1 administrator who invited, 2 coach invited (teams T1, T2 of which T2 given), 3 outsider, 4 administrator.
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('46464646-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a46@test.local', now()),
  ('46464646-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'c46@test.local', now()),
  ('46464646-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'o46@test.local', now()),
  ('46464646-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'b46@test.local', now());
insert into public.clubs (id, kind, name, created_by, city) values ('46464646-1111-0000-0000-000000000001', 'CLUB', 'Club Accueil 46', '46464646-0000-0000-0000-000000000001', 'Antibes');
insert into public.club_members (club_id, user_id, role, first_name, last_name) values
  ('46464646-1111-0000-0000-000000000001', '46464646-0000-0000-0000-000000000001', 'ADMIN', 'Marie', 'Durand'), ('46464646-1111-0000-0000-000000000001', '46464646-0000-0000-0000-000000000002', 'COACH', 'Julie', 'Bernard'), ('46464646-1111-0000-0000-000000000001', '46464646-0000-0000-0000-000000000004', 'ADMIN', null, null);
insert into public.club_teams (id, club_id, name) values ('46464646-2222-0000-0000-000000000001', '46464646-1111-0000-0000-000000000001', 'U18 F'), ('46464646-2222-0000-0000-000000000002', '46464646-1111-0000-0000-000000000001', 'Seniors F');
insert into public.club_staff_teams (club_id, user_id, team_id) values ('46464646-1111-0000-0000-000000000001', '46464646-0000-0000-0000-000000000002', '46464646-2222-0000-0000-000000000001'), ('46464646-1111-0000-0000-000000000001', '46464646-0000-0000-0000-000000000002', '46464646-2222-0000-0000-000000000002');
insert into public.club_invitations (club_id, role, token_hash, created_by, first_name, last_name, used_by, used_at) values
  ('46464646-1111-0000-0000-000000000001', 'COACH', 'h46', '46464646-0000-0000-0000-000000000001', 'Julie', 'Bernard', '46464646-0000-0000-0000-000000000002', now());

do $$ begin perform tests.act_as('46464646-0000-0000-0000-000000000002'); end $$;
select is(public.invitation_welcome('46464646-1111-0000-0000-000000000001') ->> 'club', 'Club Accueil 46', 'the welcome names the club');
select is(public.invitation_welcome('46464646-1111-0000-0000-000000000001') ->> 'city', 'Antibes', 'and its city');
select is(public.invitation_welcome('46464646-1111-0000-0000-000000000001') ->> 'role', 'COACH', 'and the role');
select is(public.invitation_welcome('46464646-1111-0000-0000-000000000001') ->> 'invited_by', 'Marie Durand', 'and the person who invited him, by name');
select is(public.invitation_welcome('46464646-1111-0000-0000-000000000001') -> 'teams', '["Seniors F", "U18 F"]'::jsonb, 'a coach gets the names of his teams');
select is(public.invitation_welcome('46464646-1111-0000-0000-000000000001') ->> 'first_name', 'Julie', 'and his first name');
do $$ begin perform tests.act_as('46464646-0000-0000-0000-000000000004'); end $$;
select is(public.invitation_welcome('46464646-1111-0000-0000-000000000001') -> 'teams', 'null'::jsonb, 'an administrator gets no list: he sees every team');
select is(public.invitation_welcome('46464646-1111-0000-0000-000000000001') ->> 'invited_by', null, 'no inviter when he was not invited');
do $$ begin perform tests.act_as('46464646-0000-0000-0000-000000000003'); end $$;
select throws_ok($$ select public.invitation_welcome('46464646-1111-0000-0000-000000000001') $$, 'P0001', 'NOT_FOUND', 'someone outside the club reads nothing');

select * from finish();
rollback;
