-- pgTAP: migration 009 (the Twitch channel of a match on the server, trusted spectator). UI-SPECTATOR-VIDEO-18 to -21.
begin;
select plan(21);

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

-- C coach/admin of his personal club, T trusted spectator (subscribed, follows the team), S subscribed without following,
-- X another account
insert into auth.users (id, aud, role, email) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'c9@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 't9@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 's9@test.local'),
  ('eeeeeeee-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'x9@test.local');
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', id::text from public.clubs where created_by = 'eeeeeeee-0000-0000-0000-000000000001';
select public.create_match('99999999-0000-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'U15_vs_Lyon');
insert into t_ids select 'team', public.register_match_team('99999999-0000-0000-0000-00000000000a', 'U15')::text;
select public.set_team_followable((select v::uuid from t_ids where k = 'team'), true);
insert into t_ids select 'sub', public.create_subscription_link((select v::uuid from t_ids where k = 'club'));
insert into t_ids select 'share', public.create_share_link('99999999-0000-0000-0000-00000000000a');
select public.ingest_events('99999999-0000-0000-0000-00000000000a', 'dev-9', jsonb_build_array(
  tests.ev(1, 'v1', 'MATCH_CREATED', '{"match":{"id":"x"}}'),
  tests.ev(2, 'v2', 'MATCH_STARTED')));

do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select public.accept_subscription((select v from t_ids where k = 'sub'));
select public.follow_team((select v::uuid from t_ids where k = 'team'), true);
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000003'); end $$;
select public.accept_subscription((select v from t_ids where k = 'sub'));

-- Before any change on the server, readers get no « video » key (the channel of the match object is used).
do $$ begin perform tests.act_as_anon(); end $$;
select is(public.shared_match((select v from t_ids where k = 'share')) ? 'video', false, 'no video key while the server never had one');

-- Who may set it.
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select is(public.match_video_rights('99999999-0000-0000-0000-00000000000a') ->> 'canSet', 'true', 'a trusted spectator may set the video');
select is(public.match_video_rights('99999999-0000-0000-0000-00000000000a') ->> 'as', 'SUPPORTER', 'as a supporter of the team');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
select is(public.match_video_rights('99999999-0000-0000-0000-00000000000a') ->> 'canSet', 'true', 'the staff of the club may set it');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000003'); end $$;
select is(public.match_video_rights('99999999-0000-0000-0000-00000000000a') ->> 'canSet', 'false', 'subscribed without following the team: no');
select throws_ok($$select public.set_match_video('99999999-0000-0000-0000-00000000000a', 'club_44', true)$$, 'P0001', 'NOT_FOUND',
  'and the server refuses');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000004'); end $$;
select is(public.match_video_rights('99999999-0000-0000-0000-00000000000a') ->> 'canSet', 'false', 'another account: no');
do $$ begin perform tests.act_as_anonymous_account('eeeeeeee-0000-0000-0000-000000000004'); end $$;
select throws_ok($$select public.set_match_video('99999999-0000-0000-0000-00000000000a', 'club_44', true)$$, 'P0001', 'UNAUTHENTICATED',
  'an anonymous session cannot set it');
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$select public.set_match_video('99999999-0000-0000-0000-00000000000a', 'club_44', true)$$, '42501', null,
  'a link holder without an account cannot call it');

-- What is accepted.
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select throws_ok($$select public.set_match_video('99999999-0000-0000-0000-00000000000a', 'club 44!', true)$$, 'P0001', 'INVALID_CHANNEL',
  'a channel name with forbidden characters is refused');
select throws_ok($$select public.set_match_video('99999999-0000-0000-0000-00000000000a', 'club_44', false)$$, 'P0001', 'CONSENT_REQUIRED',
  'setting needs the confirmation');
select is(public.set_match_video('99999999-0000-0000-0000-00000000000a', ' Club_44 ', true) -> 'video' ->> 'channel', 'club_44',
  'the trusted spectator sets the channel (trimmed, lower case)');

-- Every reader sees it.
do $$ begin perform tests.act_as_anon(); end $$;
select is(public.shared_match((select v from t_ids where k = 'share')) -> 'video' ->> 'channel', 'club_44', 'the match link reads it');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select is(public.supporter_match('99999999-0000-0000-0000-00000000000a') -> 'video' ->> 'channel', 'club_44', 'a supporter reads it');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000001'); end $$;
select is(public.match_video_rights('99999999-0000-0000-0000-00000000000a') ->> 'setAt' is not null, true,
  'the staff sees when it was set');
select is(public.match_video_rights('99999999-0000-0000-0000-00000000000a') ? 'setBy', true, 'and by whom (its display name)');

-- The last change wins, whoever made it; removing sends « video: null ».
select is(public.set_match_video('99999999-0000-0000-0000-00000000000a', 'other_club', true) -> 'video' ->> 'channel', 'other_club',
  'the staff changes it');
do $$ begin perform tests.act_as_anon(); end $$;
select is(public.shared_match((select v from t_ids where k = 'share')) -> 'video' ->> 'channel', 'other_club', 'the last change wins');
select is(position('eeeeeeee-0000-0000-0000-00000000000' in public.shared_match((select v from t_ids where k = 'share'))::text), 0,
  'a link holder never learns who set it');
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select public.set_match_video('99999999-0000-0000-0000-00000000000a', '', false);
do $$ begin perform tests.act_as_anon(); end $$;
select is(public.shared_match((select v from t_ids where k = 'share')) -> 'video', 'null'::jsonb, 'removed: the readers get video null');

-- Following is checked at each call: a spectator who stops following loses the right.
do $$ begin perform tests.act_as('eeeeeeee-0000-0000-0000-000000000002'); end $$;
select public.follow_team((select v::uuid from t_ids where k = 'team'), false);
select is(public.match_video_rights('99999999-0000-0000-0000-00000000000a') ->> 'canSet', 'false', 'no longer following: no longer trusted');

select * from finish();
rollback;
