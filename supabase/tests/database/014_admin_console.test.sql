-- pgTAP: migration 014 (administration console C1, Backlog/ADMIN-CONSOLE.md): the platform administrator reads every
-- account, subscription, match and share link, and manages the directory and the team levels of any club; nobody else.
begin;
select plan(22);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function tests.act_as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon', 'is_anonymous', true)::text, true);
  perform set_config('role', 'anon', true);
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- A admin of the club « Biot 14 »; F a supporter; P the platform administrator, member of no club.
insert into auth.users (id, aud, role, email) values
  ('adadadad-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a14@test.local'),
  ('adadadad-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'f14@test.local'),
  ('adadadad-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'p14@test.local');
insert into public.platform_admins (user_id) values ('adadadad-0000-0000-0000-000000000003');
update public.profiles set can_create_club = true where id = 'adadadad-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('adadadad-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Biot Volley 14')::text;
insert into t_ids select 'team', public.admin_create_team((select v::uuid from t_ids where k = 'club'), 'Biot U15')::text;
select public.create_match('adadadad-0000-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'Biot U15_vs_Nice');
insert into t_ids select 'link', public.create_share_link('adadadad-0000-0000-0000-00000000000a');
reset role;
insert into public.club_subscriptions (user_id, club_id, source)
  values ('adadadad-0000-0000-0000-000000000002', (select v::uuid from t_ids where k = 'club'), 'qr');
update public.club_teams set followable = true where id = (select v::uuid from t_ids where k = 'team');
insert into public.team_follows (user_id, team_id)
  values ('adadadad-0000-0000-0000-000000000002', (select v::uuid from t_ids where k = 'team'));

-- Who may see the platform screens.
do $$ begin perform tests.act_as('adadadad-0000-0000-0000-000000000001'); end $$;
select is(public.admin_me() ->> 'platform', 'false', 'a club admin is not the platform');
select throws_ok('select public.admin_accounts()', 'P0001', 'NOT_FOUND', 'a club admin does not read the accounts');
select throws_ok('select public.admin_subscriptions()', 'P0001', 'NOT_FOUND', 'nor who subscribed');
do $$ begin perform tests.act_as('adadadad-0000-0000-0000-000000000002'); end $$;
select throws_ok('select public.admin_all_matches()', 'P0001', 'NOT_FOUND', 'a supporter does not read every match');
select throws_ok(format('select public.set_team_visibility(%L, %L)', (select v from t_ids where k = 'team'), 'PUBLIC'),
  'P0001', 'NOT_FOUND', 'a supporter does not change a team');
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok('select public.admin_share_links()', '42501', null, 'a visitor cannot even call it');
select throws_ok('select public.admin_me()', '42501', null, 'nor ask who it is');

-- The platform administrator reads the club without being a member.
do $$ begin perform tests.act_as('adadadad-0000-0000-0000-000000000003'); end $$;
select is(public.admin_me() ->> 'platform', 'true', 'the platform administrator is known');
select is((public.team_follow_counts((select v::uuid from t_ids where k = 'club')) -> 0 ->> 'followers')::int, 1,
  'the platform reads the followers of a club it is not member of');
select is((public.subscription_sources((select v::uuid from t_ids where k = 'club')) ->> 'total')::int, 1,
  'and its subscribers per channel');
select is(public.club_directory_settings((select v::uuid from t_ids where k = 'club')) ->> 'listed', 'false',
  'and its directory settings');
select lives_ok(format('select public.set_team_visibility(%L, %L)', (select v from t_ids where k = 'team'), 'PUBLIC'),
  'the platform sets the level of a team');
select is((public.team_follow_counts((select v::uuid from t_ids where k = 'club')) -> 0 ->> 'public')::boolean, true,
  'the team is public');
select lives_ok(format('select public.set_club_directory(%L, true, %L)', (select v from t_ids where k = 'club'), 'Biot'),
  'the platform lists the club in the directory');

-- Every account, subscription, match and link.
select is((select e ->> 'subscriptions' from jsonb_array_elements(public.admin_accounts()) e
  where e ->> 'email' = 'f14@test.local')::int, 1, 'the account of the supporter, with its subscription');
select is((select e ->> 'follows' from jsonb_array_elements(public.admin_accounts()) e
  where e ->> 'email' = 'f14@test.local')::int, 1, 'and its followed team');
select is((select e -> 'roles' -> 0 ->> 'role' from jsonb_array_elements(public.admin_accounts()) e
  where e ->> 'email' = 'a14@test.local'), 'ADMIN', 'the club admin with its role');
select is((select e ->> 'platform' from jsonb_array_elements(public.admin_accounts()) e
  where e ->> 'email' = 'p14@test.local'), 'true', 'the platform administrator marked');
select is((select e ->> 'source' || ' ' || (e -> 'teams' ->> 0) from jsonb_array_elements(public.admin_subscriptions()) e
  where e ->> 'email' = 'f14@test.local'), 'qr Biot U15', 'the subscription, its channel and its followed team');
select is((select e ->> 'club' || ' ' || (e ->> 'status') from jsonb_array_elements(public.admin_all_matches()) e
  where e ->> 'id' = 'adadadad-0000-0000-0000-00000000000a'), 'Biot Volley 14 SCHEDULED', 'the match and its club');
select is((select e ->> 'state' || ' ' || (e ->> 'author') from jsonb_array_elements(public.admin_share_links()) e
  where e ->> 'match' = 'Biot U15_vs_Nice'), 'ACTIVE a14@test.local', 'the share link, its state and its author');
select ok(not exists (select 1 from jsonb_array_elements(public.admin_share_links()) e where e ? 'token' or e ? 'tokenHash'),
  'never the token of a link');

select * from finish();
rollback;
