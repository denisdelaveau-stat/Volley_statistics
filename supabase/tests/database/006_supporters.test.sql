-- pgTAP: migration 006 (supporters, slice D1). SYS-SHARE-40, -41.
begin;
select plan(23);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function tests.act_as_anonymous_account(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function tests.act_as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon', 'is_anonymous', true)::text, true);
  perform set_config('role', 'anon', true);
end $$;
create function tests.ev(p_n int, p_id text, p_type text, p_payload jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object('eventId', p_id, 'eventType', p_type, 'schemaVersion', '3.0.0', 'correlationId', 'c-' || p_id,
    'provenance', 'LIVE_CAPTURE', 'clientSequence', p_n, 'payload', p_payload)
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- C coach/admin of his personal club, S supporter, X another supporter (never subscribed)
insert into auth.users (id, aud, role, email) values
  ('dddddddd-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'c6@test.local'),
  ('dddddddd-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 's6@test.local'),
  ('dddddddd-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'x6@test.local');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', id::text from public.clubs where created_by = 'dddddddd-0000-0000-0000-000000000001';
select public.create_match('66666666-0000-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'U18_vs_Nice');
insert into t_ids select 'team', public.register_match_team('66666666-0000-0000-0000-00000000000a', ' U18 ')::text;
select isnt((select v from t_ids where k = 'team'), null, 'a team is created from the match (name trimmed)');
select is(public.register_match_team('66666666-0000-0000-0000-00000000000a', 'U18')::text, (select v from t_ids where k = 'team'),
  'the same name gives the same team');
insert into t_ids select 'link', public.create_subscription_link((select v::uuid from t_ids where k = 'club'));

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000002'); end $$;
select throws_ok($$select public.register_match_team('66666666-0000-0000-0000-00000000000a', 'Hack')$$, 'P0001', 'NOT_FOUND',
  'a supporter cannot register a team');
select throws_ok($$select public.create_subscription_link((select v::uuid from t_ids where k = 'club'))$$, 'P0001', 'NOT_FOUND',
  'a supporter cannot make a subscription link');
select throws_ok($$select public.set_team_followable((select v::uuid from t_ids where k = 'team'), true)$$, 'P0001', 'NOT_FOUND',
  'a supporter cannot make a team followable');

do $$ begin perform tests.act_as_anon(); end $$;
select isnt((select public.subscription_club((select v from t_ids where k = 'link')) ->> 'name'), null,
  'the landing page reads the name of the club with no account');
do $$ begin perform tests.act_as_anonymous_account('dddddddd-0000-0000-0000-000000000003'); end $$;
select throws_ok($$select public.accept_subscription((select v from t_ids where k = 'link'))$$, 'P0001', 'UNAUTHENTICATED',
  'an anonymous session cannot subscribe');

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000002'); end $$;
select lives_ok($$select public.accept_subscription((select v from t_ids where k = 'link'))$$, 'a supporter subscribes with the link');
select is(jsonb_array_length(public.my_subscriptions() -> 0 -> 'teams'), 0, 'a team that is not followable is not offered');

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000001'); end $$;
select lives_ok($$select public.set_team_followable((select v::uuid from t_ids where k = 'team'), true)$$, 'the club makes the team followable');

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000002'); end $$;
select is(public.my_subscriptions() -> 0 -> 'teams' -> 0 ->> 'followed', 'false', 'the team is offered, not ticked');
select lives_ok($$select public.follow_team((select v::uuid from t_ids where k = 'team'), true)$$, 'the supporter ticks it');
select is(jsonb_array_length(public.my_live_matches()), 0, 'no live match before the match starts');

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000003'); end $$;
select throws_ok($$select public.follow_team((select v::uuid from t_ids where k = 'team'), true)$$, 'P0001', 'NOT_FOUND',
  'an account not subscribed to the club cannot follow its team');
select throws_ok($$select public.supporter_match('66666666-0000-0000-0000-00000000000a')$$, 'P0001', 'NOT_FOUND',
  'nor read its match');

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000001'); end $$;
select public.ingest_events('66666666-0000-0000-0000-00000000000a', 'dev-6', jsonb_build_array(
  tests.ev(1, 'g1', 'MATCH_CREATED', '{"match":{"id":"x"}}'),
  tests.ev(2, 'g2', 'MATCH_STARTED'),
  tests.ev(3, 'g3', 'ACTION_RECORDED', '{"set":1,"scoreA":3,"scoreB":2,"note":"hidden"}')));
select is((select (public.team_follow_counts((select v::uuid from t_ids where k = 'club')) -> 0 ->> 'followers')), '1',
  'the club sees one follower on the team');
select is(position('dddddddd-0000-0000-0000-000000000002' in public.team_follow_counts((select v::uuid from t_ids where k = 'club'))::text), 0,
  'and never who it is');

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000002'); end $$;
select is(public.my_live_matches() -> 0 -> 'score' ->> 'a', '3', 'the supporter sees the live match of the ticked team, with its score');
select is(public.supporter_match('66666666-0000-0000-0000-00000000000a') -> 'events' -> 2 -> 'payload' ->> 'note', null,
  'through the publication filter (no private note)');
select is((select count(*)::int from public.club_teams) + (select count(*)::int from public.matches) + (select count(*)::int from public.match_events), 0,
  'and reads no table of the club directly');

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000001'); end $$;
select public.set_team_followable((select v::uuid from t_ids where k = 'team'), false);
do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000002'); end $$;
select is(jsonb_array_length(public.my_live_matches()), 0, 'a team that stops being followable disappears from the live list');
select public.leave_club((select v::uuid from t_ids where k = 'club'));
select is(jsonb_array_length(public.my_subscriptions()), 0, 'leaving the club removes the subscription');

do $$ begin perform tests.act_as('dddddddd-0000-0000-0000-000000000001'); end $$;
select public.revoke_share_link((select id from public.share_links where scope = 'CLUB_SUBSCRIBE'));
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$select public.subscription_club((select v from t_ids where k = 'link'))$$, 'P0001', 'NOT_FOUND',
  'a revoked subscription link is no longer valid');

select * from finish();
rollback;
