-- pgTAP: migration 037: the administrator of a club reads its members and its pending invitations; a coach and a
-- stranger cannot; an invitation link tells its club, its role and its state, and nothing without the token.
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

insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('37373737-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'adm37@test.local', now()),
  ('37373737-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'coach37@test.local', now()),
  ('37373737-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'other37@test.local', now());
insert into public.clubs (id, kind, name, created_by, city) values
  ('37373737-1111-0000-0000-000000000001', 'CLUB', 'Club Membres 37', '37373737-0000-0000-0000-000000000001', 'Nice');
insert into public.club_members (club_id, user_id, role) values
  ('37373737-1111-0000-0000-000000000001', '37373737-0000-0000-0000-000000000001', 'ADMIN'),
  ('37373737-1111-0000-0000-000000000001', '37373737-0000-0000-0000-000000000002', 'COACH');

do $$ begin perform tests.act_as('37373737-0000-0000-0000-000000000001'); end $$;
reset role; -- an invitation by e-mail (042); the token is known here
insert into public.club_invitations (club_id, role, token_hash, created_by, email) values
  ('37373737-1111-0000-0000-000000000001', 'SCORER', public.token_hash('tok-037'), '37373737-0000-0000-0000-000000000001', 'new37@test.local');
create temp table tok37 as select 'tok-037'::text as t;
grant select on tok37 to authenticated, anon;
do $$ begin perform tests.act_as('37373737-0000-0000-0000-000000000001'); end $$;
select is(jsonb_array_length(public.admin_club_members('37373737-1111-0000-0000-000000000001') -> 'members'), 2,
  'the administrator reads the two members');
select is(public.admin_club_members('37373737-1111-0000-0000-000000000001') -> 'members' -> 0 ->> 'role', 'ADMIN',
  'the administrators come first');
select is(public.admin_club_members('37373737-1111-0000-0000-000000000001') -> 'members' -> 1 ->> 'email', 'coach37@test.local',
  'with the e-mail address of each member');
select is(jsonb_array_length(public.admin_club_members('37373737-1111-0000-0000-000000000001') -> 'invitations'), 1,
  'and the pending invitation');

do $$ begin perform tests.act_as('37373737-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.admin_club_members('37373737-1111-0000-0000-000000000001') $$, 'NOT_FOUND', 'a coach cannot read the members');
do $$ begin perform tests.act_as('37373737-0000-0000-0000-000000000003'); end $$;
select throws_ok($$ select public.admin_club_members('37373737-1111-0000-0000-000000000001') $$, 'NOT_FOUND', 'a stranger cannot read the members');

select is(public.invitation_info((select t from tok37)) ->> 'state', 'VALID', 'a new link is valid');
select is(public.invitation_info((select t from tok37)) ->> 'club', 'Club Membres 37', 'the link names its club');
select throws_ok($$ select public.invitation_info('not-a-token') $$, 'NOT_FOUND', 'a wrong token reveals nothing');

select * from finish();
rollback;
