-- pgTAP: migration 052 (the device of a sign-up asks whether the address is confirmed, by its own token only).
begin;
select plan(7);

insert into auth.users (id, aud, role, email, created_at, email_confirmed_at, raw_user_meta_data) values
  ('52525252-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a52@test.local', now(), null,
    jsonb_build_object('signup_token', repeat('a1', 32))),
  ('52525252-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'b52@test.local', now() - interval '8 days', now(),
    jsonb_build_object('signup_token', repeat('b2', 32))),
  ('52525252-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'c52@test.local', now(), now(), '{}'::jsonb);

set local role anon;
select is(public.signup_confirmed(repeat('a1', 32)), false, 'the address is not confirmed yet');
reset role;
update auth.users set email_confirmed_at = now() where id = '52525252-0000-0000-0000-000000000001';
set local role anon;
select is(public.signup_confirmed(repeat('a1', 32)), true, 'the link of the e-mail has been opened: the visitor is told');
select is(public.signup_confirmed(repeat('b2', 32)), false, 'a token answers for 7 days');
select is(public.signup_confirmed(repeat('c3', 32)), false, 'an unknown token says nothing');
select is(public.signup_confirmed('c52@test.local'), false, 'an address is never accepted');
select isnt(public.signup_confirmed(null), true, 'nor nothing');
select throws_ok($$select count(*) from auth.users$$, '42501', null, 'the accounts stay closed');

select * from finish();
rollback;
