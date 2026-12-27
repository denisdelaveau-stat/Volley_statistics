-- pgTAP: migration 045: the main administrator of a club. The creator is the main administrator; he offers the
-- responsibility to another administrator of the Staff, who must accept; he cannot be removed, demoted or leave
-- before; afterwards he stays an administrator or leaves; a club without one is claimed by an administrator.
begin;
select plan(26);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- 1 creator and main administrator, 2 and 5 administrators, 3 coach, 4 outsider.
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('45454545-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'u1-45@test.local', now()),
  ('45454545-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'u2-45@test.local', now()),
  ('45454545-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'u3-45@test.local', now()),
  ('45454545-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'u4-45@test.local', now()),
  ('45454545-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'u5-45@test.local', now());
insert into public.clubs (id, kind, name, created_by, city) values ('45454545-1111-0000-0000-000000000001', 'CLUB', 'Club Principal 45', '45454545-0000-0000-0000-000000000001', 'Nice');
insert into public.club_members (club_id, user_id, role) values
  ('45454545-1111-0000-0000-000000000001', '45454545-0000-0000-0000-000000000001', 'ADMIN'), ('45454545-1111-0000-0000-000000000001', '45454545-0000-0000-0000-000000000002', 'ADMIN'), ('45454545-1111-0000-0000-000000000001', '45454545-0000-0000-0000-000000000003', 'COACH'), ('45454545-1111-0000-0000-000000000001', '45454545-0000-0000-0000-000000000005', 'ADMIN');

reset role;
select is((select owner_id from public.clubs where id = '45454545-1111-0000-0000-000000000001'), '45454545-0000-0000-0000-000000000001'::uuid, 'the creator is the main administrator');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.propose_club_transfer('45454545-1111-0000-0000-000000000001', '45454545-0000-0000-0000-000000000002') $$, 'P0001', 'NOT_FOUND', 'an administrator who is not the main one cannot transmit');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000001'); end $$;
select throws_ok($$ select public.propose_club_transfer('45454545-1111-0000-0000-000000000001', '45454545-0000-0000-0000-000000000003') $$, 'P0001', 'INVALID_REQUEST', 'only to an administrator of the Staff, not to a coach');
select throws_ok($$ select public.propose_club_transfer('45454545-1111-0000-0000-000000000001', '45454545-0000-0000-0000-000000000001') $$, 'P0001', 'INVALID_REQUEST', 'not to oneself');
select lives_ok($$ select public.propose_club_transfer('45454545-1111-0000-0000-000000000001', '45454545-0000-0000-0000-000000000002') $$, 'the main administrator offers the responsibility to an administrator');
select is((public.admin_club_members('45454545-1111-0000-0000-000000000001') -> 'transfer' ->> 'to')::uuid, '45454545-0000-0000-0000-000000000002'::uuid, 'the list shows the pending offer');
select is((select owner_id from public.clubs where id = '45454545-1111-0000-0000-000000000001'), '45454545-0000-0000-0000-000000000001'::uuid, 'nothing changes before the answer');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000003'); end $$;
select throws_ok($$ select public.accept_club_transfer('45454545-1111-0000-0000-000000000001') $$, 'P0001', 'NOT_FOUND', 'someone else cannot accept the offer');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000001'); end $$;
select throws_ok($$ select public.accept_club_transfer('45454545-1111-0000-0000-000000000001') $$, 'P0001', 'NOT_FOUND', 'the offerer cannot accept his own offer');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000002'); end $$;
select lives_ok($$ select public.accept_club_transfer('45454545-1111-0000-0000-000000000001') $$, 'the person offered accepts');
reset role;
select is((select owner_id from public.clubs where id = '45454545-1111-0000-0000-000000000001'), '45454545-0000-0000-0000-000000000002'::uuid, 'he is the main administrator');
select is((select role from public.club_members where club_id = '45454545-1111-0000-0000-000000000001' and user_id = '45454545-0000-0000-0000-000000000001'), 'ADMIN', 'the former one stays an administrator');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.remove_member('45454545-1111-0000-0000-000000000001', '45454545-0000-0000-0000-000000000002') $$, 'P0001', 'OWNER_PROTECTED', 'the main administrator cannot be removed');
select throws_ok($$ select public.set_member('45454545-1111-0000-0000-000000000001', '45454545-0000-0000-0000-000000000002', 'COACH') $$, 'P0001', 'OWNER_PROTECTED', 'nor demoted');
select throws_ok($$ select public.leave_staff('45454545-1111-0000-0000-000000000001') $$, 'P0001', 'OWNER_MUST_TRANSFER', 'nor leave before transmitting');
select lives_ok($$ select public.propose_club_transfer('45454545-1111-0000-0000-000000000001', '45454545-0000-0000-0000-000000000005') $$, 'a new offer to another administrator');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000005'); end $$;
select lives_ok($$ select public.cancel_club_transfer('45454545-1111-0000-0000-000000000001') $$, 'the person offered declines');
select is(public.admin_club_members('45454545-1111-0000-0000-000000000001') -> 'transfer', 'null'::jsonb, 'no offer is left');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000004'); end $$;
select throws_ok($$ select public.cancel_club_transfer('45454545-1111-0000-0000-000000000001') $$, 'P0001', 'NOT_FOUND', 'an outsider cannot cancel');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000001'); end $$;
select lives_ok($$ select public.leave_staff('45454545-1111-0000-0000-000000000001') $$, 'a former main administrator leaves the club');
reset role;
select is((select count(*)::int from public.club_members where club_id = '45454545-1111-0000-0000-000000000001' and user_id = '45454545-0000-0000-0000-000000000001'), 0, 'he is no longer a member');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000003'); end $$;
select lives_ok($$ select public.leave_staff('45454545-1111-0000-0000-000000000001') $$, 'a coach leaves the club');
reset role;
update public.clubs set owner_id = null where id = '45454545-1111-0000-0000-000000000001';
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000004'); end $$;
select throws_ok($$ select public.claim_club_owner('45454545-1111-0000-0000-000000000001') $$, 'P0001', 'NOT_FOUND', 'an outsider cannot claim a club');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000005'); end $$;
select lives_ok($$ select public.claim_club_owner('45454545-1111-0000-0000-000000000001') $$, 'an administrator claims a club without main administrator');
reset role;
select is((select owner_id from public.clubs where id = '45454545-1111-0000-0000-000000000001'), '45454545-0000-0000-0000-000000000005'::uuid, 'he is the main administrator');
do $$ begin perform tests.act_as('45454545-0000-0000-0000-000000000002'); end $$;
select throws_ok($$ select public.claim_club_owner('45454545-1111-0000-0000-000000000001') $$, 'P0001', 'FORBIDDEN', 'a club that has one cannot be claimed');

select * from finish();
rollback;
