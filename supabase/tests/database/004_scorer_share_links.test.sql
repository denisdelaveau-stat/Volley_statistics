-- pgTAP: migration 004 (a scorer shares the match he records). SYS-SHARE §6.4.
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

-- P platform administrator, C coach and admin of club X, S scorer, O outsider
insert into auth.users (id, aud, role, email) values
  ('00000000-bbbb-0000-0000-000000000001', 'authenticated', 'authenticated', 'p4@test.local'),
  ('00000000-bbbb-0000-0000-000000000002', 'authenticated', 'authenticated', 'c4@test.local'),
  ('00000000-bbbb-0000-0000-000000000003', 'authenticated', 'authenticated', 's4@test.local'),
  ('00000000-bbbb-0000-0000-000000000005', 'authenticated', 'authenticated', 'o4@test.local');
insert into public.platform_admins (user_id) values ('00000000-bbbb-0000-0000-000000000001');
create temp table t_club (id uuid);
create temp table t_link (token text);
create temp table t_club_link (token text);
grant all on t_club, t_link, t_club_link to anon, authenticated;

do $$ begin perform tests.act_as('00000000-bbbb-0000-0000-000000000001'); end $$;
select public.grant_club_creation('00000000-bbbb-0000-0000-000000000002', true);
do $$ begin perform tests.act_as('00000000-bbbb-0000-0000-000000000002'); end $$;
insert into t_club select public.create_club('Club X4');
reset role; -- the staff joins by an invitation (049: set_member only changes a role)
insert into public.club_members (club_id, user_id, role) values ((select id from t_club), '00000000-bbbb-0000-0000-000000000003', 'SCORER');
do $$ begin perform tests.act_as('00000000-bbbb-0000-0000-000000000002'); end $$;
select public.create_match('44444444-0000-0000-0000-00000000000c', (select id from t_club), 'Match X4');
insert into t_club_link select public.create_club_link((select id from t_club));

do $$ begin perform tests.act_as('00000000-bbbb-0000-0000-000000000003'); end $$;
select lives_ok($$insert into t_link select public.create_share_link('44444444-0000-0000-0000-00000000000c')$$,
  'a scorer creates the link of a match of his club');
select is((select count(*)::int from public.share_links where scope = 'MATCH'), 1, 'and lists the links of the match');
select is((select count(*)::int from public.share_links where scope = 'CLUB_LIVE'), 0, 'but not the club link');
select throws_ok($$select public.create_club_link((select id from t_club))$$, 'P0001', 'NOT_FOUND', 'a scorer cannot create the club link');
select throws_ok($$select public.revoke_share_link((select id from public.share_links where scope = 'CLUB_LIVE'))$$,
  'P0001', 'NOT_FOUND', 'nor revoke it (it is not even visible to him)');
select is((select count(*)::int from public.match_events), 0, 'a scorer still does not read the events');
select lives_ok($$select public.revoke_share_link((select id from public.share_links where scope = 'MATCH'))$$,
  'a scorer revokes a link of a match');

do $$ begin perform tests.act_as('00000000-bbbb-0000-0000-000000000005'); end $$;
select throws_ok($$select public.create_share_link('44444444-0000-0000-0000-00000000000c')$$, 'P0001', 'NOT_FOUND',
  'an outsider cannot make a link to the match of club X4');

do $$ begin perform tests.act_as('00000000-bbbb-0000-0000-000000000002'); end $$;
select is((select count(*)::int from public.share_links where scope = 'CLUB_LIVE'), 1, 'the coach still sees the club link');
select lives_ok($$select public.revoke_share_link((select id from public.share_links where scope = 'CLUB_LIVE'))$$, 'and revokes it');

select * from finish();
rollback;
