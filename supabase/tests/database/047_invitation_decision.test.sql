-- pgTAP: migration 047: the invited person reads what the invitation offers, then accepts or refuses; a refused
-- invitation cannot be accepted, shows its refusal in the Staff list and comes back with « Renvoyer ».
begin;
select plan(12);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- 1 administrator, 2 invited coach (j47@test.local), 3 other person.
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('47474747-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a47@test.local', now()),
  ('47474747-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'j47@test.local', now()),
  ('47474747-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'o47@test.local', now());
insert into public.clubs (id, kind, name, created_by, city) values ('47474747-1111-0000-0000-000000000001', 'CLUB', 'Club Choix 47', '47474747-0000-0000-0000-000000000001', 'Nice');
insert into public.club_members (club_id, user_id, role, first_name, last_name) values
  ('47474747-1111-0000-0000-000000000001', '47474747-0000-0000-0000-000000000001', 'ADMIN', 'Marie', 'Durand');
insert into public.club_teams (id, club_id, name) values ('47474747-2222-0000-0000-000000000001', '47474747-1111-0000-0000-000000000001', 'U18 F');
insert into public.club_invitations (club_id, role, token_hash, created_by, first_name, last_name, email, team_ids) values
  ('47474747-1111-0000-0000-000000000001', 'COACH', public.token_hash('tok47'), '47474747-0000-0000-0000-000000000001', 'Julie', 'Bernard', 'j47@test.local', array['47474747-2222-0000-0000-000000000001']::uuid[]);

do $$ begin perform tests.act_as('47474747-0000-0000-0000-000000000002'); end $$;
select is(public.invitation_preview('tok47') ->> 'club', 'Club Choix 47', 'the preview names the club');
select is(public.invitation_preview('tok47') ->> 'invited_by', 'Marie Durand', 'and who invited');
select is(public.invitation_preview('tok47') -> 'teams', '["U18 F"]'::jsonb, 'and the teams given');
select is((select count(*)::int from public.club_members where club_id = '47474747-1111-0000-0000-000000000001'), 0, 'reading it does not join the club (a non-member sees no member)');
do $$ begin perform tests.act_as('47474747-0000-0000-0000-000000000003'); end $$;
select throws_ok($$ select public.invitation_preview('tok47') $$, 'P0001', 'WRONG_ACCOUNT', 'another address reads nothing');
select throws_ok($$ select public.decline_invitation('tok47') $$, 'P0001', 'WRONG_ACCOUNT', 'and cannot refuse it');
do $$ begin perform tests.act_as('47474747-0000-0000-0000-000000000002'); end $$;
select lives_ok($$ select public.decline_invitation('tok47') $$, 'the invited person refuses');
select throws_ok($$ select public.accept_invitation('tok47') $$, 'P0001', 'NOT_FOUND', 'a refused invitation cannot be accepted');
select is(public.invitation_info('tok47') ->> 'state', 'DECLINED', 'the page of the link says it was refused');
do $$ begin perform tests.act_as('47474747-0000-0000-0000-000000000001'); end $$;
select isnt((select i ->> 'declined_at' from jsonb_array_elements(public.admin_club_members('47474747-1111-0000-0000-000000000001') -> 'invitations') i limit 1), null, 'the Staff list shows the refusal');
select set_config('tests.tok', public.renew_staff_invitation((i ->> 'id')::uuid) ->> 'token', true)
  from jsonb_array_elements(public.admin_club_members('47474747-1111-0000-0000-000000000001') -> 'invitations') i limit 1;
select is((select i ->> 'declined_at' from jsonb_array_elements(public.admin_club_members('47474747-1111-0000-0000-000000000001') -> 'invitations') i limit 1), null, 'sent again: pending once more');
do $$ begin perform tests.act_as('47474747-0000-0000-0000-000000000002'); end $$;
select is(public.accept_invitation(current_setting('tests.tok')), '47474747-1111-0000-0000-000000000001'::uuid, 'and it can be accepted');

select * from finish();
rollback;
