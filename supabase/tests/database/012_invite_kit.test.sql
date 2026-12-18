-- pgTAP: migration 012 (invitation kit: channel of a subscription, a supporter invites, counts per channel). SYS-SHARE-45, -46.
begin;
select plan(18);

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
-- Reads past the row security: the channel kept for one subscription.
create function tests.src(p_user uuid, p_club uuid) returns text language sql security definer as $$
  select coalesce(source, '(null)') from public.club_subscriptions where user_id = p_user and club_id = p_club
$$;
create function tests.link_id(p_token text) returns uuid language sql security definer as $$
  select id from public.share_links where token_hash = public.token_hash(p_token)
$$;
create function tests.n(p_sources jsonb, p_source text) returns int language sql as $$
  select (e ->> 'n')::int from jsonb_array_elements(p_sources -> 'sources') e where e ->> 'source' = p_source
$$;
create function tests.ev(p_n int, p_id text, p_type text, p_payload jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object('eventId', p_id, 'eventType', p_type, 'schemaVersion', '3.0.0', 'correlationId', 'c-' || p_id,
    'provenance', 'LIVE_CAPTURE', 'clientSequence', p_n, 'payload', p_payload)
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- C coach/admin of his personal club; Q subscribes by the QR; I invited by Q; L an old-style link (no channel);
-- N a stranger; P « ÊTRE PRÉVENU » from a match link
insert into auth.users (id, aud, role, email) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'c12@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'q12@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'i12@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'l12@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'n12@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'p12@test.local');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', id::text from public.clubs where created_by = 'eeeeeeee-0000-0000-0000-000000000001';
insert into t_ids select 'sub', public.create_subscription_link((select v::uuid from t_ids where k = 'club'));

-- The channel of the address is kept; an unknown one counts as « link ».
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select lives_ok(format('select public.accept_subscription(%L, %L)', (select v from t_ids where k = 'sub'), 'qr'),
  'a supporter subscribes from the QR code');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000004'); end $$;
select public.accept_subscription((select v from t_ids where k = 'sub'), 'evil');
select is(tests.src('eeeeeeee-0000-0000-0000-000000000002', (select v::uuid from t_ids where k = 'club')), 'qr', 'the QR channel is kept');
select is(tests.src('eeeeeeee-0000-0000-0000-000000000004', (select v::uuid from t_ids where k = 'club')), 'link',
  'an unknown channel counts as a plain link');

-- Only a subscribed supporter (or a member) makes an invitation link; never a visitor.
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000005'); end $$;
select throws_ok(format('select public.create_invite_link(%L)', (select v from t_ids where k = 'club')), 'P0001', 'NOT_FOUND',
  'a stranger cannot invite to the club');
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok(format('select public.create_invite_link(%L)', (select v from t_ids where k = 'club')), '42501', null,
  'a visitor without an account cannot invite');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select lives_ok(format('insert into t_ids select %L, public.create_invite_link(%L)', 'inv', (select v from t_ids where k = 'club')),
  'a subscribed supporter makes an invitation link');
select is((select count(*)::int from t_ids where k = 'inv' and v ~ '^[0-9a-f]{48}$'), 1, 'the link is a fresh token');

-- The invitation opens the landing page and subscribes as « invite », whatever the address says.
do $$ begin perform tests.act_as_anon(); end $$;
select ok(public.subscription_club((select v from t_ids where k = 'inv')) ->> 'name' is not null, 'the invitation names the club');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000003'); end $$;
select is(public.accept_subscription((select v from t_ids where k = 'inv'), 'qr') ->> 'clubId', (select v from t_ids where k = 'club'),
  'the invited relative subscribes to the club');
select is(tests.src('eeeeeeee-0000-0000-0000-000000000003', (select v::uuid from t_ids where k = 'club')), 'invite',
  'an invitation stays an invitation');
-- Subscribing again keeps the first channel.
select public.accept_subscription((select v from t_ids where k = 'sub'), 'poster');
select is(tests.src('eeeeeeee-0000-0000-0000-000000000003', (select v::uuid from t_ids where k = 'club')), 'invite',
  'the first channel is kept');

-- Ten working invitations at most per supporter and club.
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select public.create_invite_link((select v::uuid from t_ids where k = 'club')) from generate_series(1, 9);
select throws_ok(format('select public.create_invite_link(%L)', (select v from t_ids where k = 'club')), 'P0001', 'TOO_MANY',
  'the eleventh invitation is refused');

-- « 🔔 ÊTRE PRÉVENU » records its channel.
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
select public.create_match('99999999-0000-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'U13_vs_Brest');
select public.set_team_followable(public.register_match_team('99999999-0000-0000-0000-00000000000a', 'U13'), true);
insert into t_ids select 'share', public.create_share_link('99999999-0000-0000-0000-00000000000a');
select public.ingest_events('99999999-0000-0000-0000-00000000000a', 'dev-12', jsonb_build_array(
  tests.ev(1, 'k1', 'MATCH_CREATED', '{"match":{"id":"x"}}'),
  tests.ev(2, 'k2', 'MATCH_STARTED')));
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000006'); end $$;
select public.notify_from_share((select v from t_ids where k = 'share'));
select is(tests.src('eeeeeeee-0000-0000-0000-000000000006', (select v::uuid from t_ids where k = 'club')), 'notify',
  '« ÊTRE PRÉVENU » counts as its own channel');

-- The club reads the counts per channel, never who; a supporter does not read them.
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
select is((public.subscription_sources((select v::uuid from t_ids where k = 'club')) ->> 'total')::int, 4, 'four subscribers');
select is(tests.n(public.subscription_sources((select v::uuid from t_ids where k = 'club')), 'qr')
  + tests.n(public.subscription_sources((select v::uuid from t_ids where k = 'club')), 'invite')
  + tests.n(public.subscription_sources((select v::uuid from t_ids where k = 'club')), 'notify')
  + tests.n(public.subscription_sources((select v::uuid from t_ids where k = 'club')), 'link'), 4, 'one per channel');
select is(jsonb_array_length(public.subscription_sources((select v::uuid from t_ids where k = 'club')) -> 'sources'), 7,
  'the seven channels (« directory » since 013), in a fixed order');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select throws_ok(format('select public.subscription_sources(%L)', (select v from t_ids where k = 'club')), 'P0001', 'NOT_FOUND',
  'a supporter does not read the counts');

-- The club revokes an invitation like its own links: it no longer opens.
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
select public.revoke_share_link(tests.link_id((select v from t_ids where k = 'inv')));
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok(format('select public.subscription_club(%L)', (select v from t_ids where k = 'inv')), 'P0001', 'NOT_FOUND',
  'a revoked invitation no longer opens');

select * from finish();
rollback;
