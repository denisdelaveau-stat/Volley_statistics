-- pgTAP: migration 055 (the live of a supporter on the page of a club). The match stays in the personal space; the
-- followers get the score alone; the staff goes first; the administrator of the club keeps control.
begin;
select plan(67);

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
create function tests.ev(p_n int, p_id text, p_type text, p_payload jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object('eventId', p_id, 'eventType', p_type, 'schemaVersion', '3.0.0', 'correlationId', 'c-' || p_id,
    'provenance', 'LIVE_CAPTURE', 'clientSequence', p_n, 'payload', p_payload)
$$;
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

-- The live shown on the page of the club for the team k, as the current account sees it.
create function tests.live(p_k text) returns jsonb language sql as $$
  select t -> 'live' from jsonb_array_elements(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'teams') t
  where t ->> 'id' = (select v from t_ids where k = p_k)
$$;
create function tests.results(p_k text) returns jsonb language sql as $$
  select public.team_public_results((select v::uuid from t_ids where k = p_k))
$$;
create function tests.id(p_k text) returns uuid language sql as $$ select v::uuid from t_ids where k = p_k $$;
-- A point of the supporter with everything that must not leave: a name, a note, a text in place of a side.
create function tests.point(p_n int, p_id text, p_set text, p_a text, p_b text, p_win text default 'team1') returns jsonb language sql as $$
  select tests.ev(p_n, p_id, 'ACTION_RECORDED', jsonb_build_object('eventId', p_id, 'set', p_set, 'scoreA', p_a, 'scoreB', p_b,
    'winningTeam', p_win, 'player', 'SECRET Zoe', 'note', 'SECRET note', 'action', 'SECRET action'))
$$;
create function tests.def(p_opponent text) returns jsonb language sql as $$
  select jsonb_build_object('match', jsonb_build_object('name', 'SECRET title', 'detailLevel', 'full', 'currentSet', 1,
    'opponent', jsonb_build_object('name', p_opponent, 'coach', 'SECRET coach'),
    'team', jsonb_build_object('name', 'SECRET team', 'roster', jsonb_build_array(jsonb_build_object('name', 'SECRET Zoe', 'number', 7))),
    'format', jsonb_build_object('setsToWin', 2, 'setPoints', 25, 'decidingSetPoints', 15, 'x', 'SECRET format')))
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- 1 administers the club « Direct 55 », 2 another club; 3 and 4 follow the teams; 5 follows nothing.
insert into auth.users (id, aud, role, email) select ('55555555-0000-0000-0000-00000000000' || n)::uuid, 'authenticated',
  'authenticated', 'u' || n || '-55@test.local' from generate_series(1, 5) n;
update public.profiles set can_create_club = true
  where id in ('55555555-0000-0000-0000-000000000001', '55555555-0000-0000-0000-000000000002');

do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000002'); end $$;
insert into t_ids select 'other', public.create_club('Autre 55')::text;
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.create_club('Direct 55')::text;
reset role;
update public.clubs set listed = true where id in (tests.id('club'), tests.id('other'));
with n as (insert into public.club_teams (club_id, name, is_public, followable) values (tests.id('club'), 'D55 U15', true, true),
  (tests.id('club'), 'D55 U18', true, true), (tests.id('club'), 'D55 Private', false, true), (tests.id('other'), 'D55 Other', true, true) returning id, name)
  insert into t_ids select lower(split_part(name, ' ', 2)) || '_t', id::text from n;

-- The supporters follow, and enter a match in their own space.
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select public.follow_public_team(tests.id('u15_t'));
select public.follow_public_team(tests.id('u18_t'));
select public.follow_public_team(tests.id('other_t'));
insert into t_ids select 'p3', id::text from public.clubs where kind = 'PERSONAL';
select public.create_match('55555555-1111-0000-0000-000000000003', tests.id('p3'), 'SECRET title');
select public.create_match('55555555-1111-0000-0000-000000000033', tests.id('p3'), 'SECRET title');
select public.create_match('55555555-1111-0000-0000-000000000034', tests.id('p3'), 'SECRET title');
select public.create_match('55555555-1111-0000-0000-000000000035', tests.id('p3'), 'SECRET title');
select public.ingest_events('55555555-1111-0000-0000-000000000003', 'dev-553', jsonb_build_array(
  tests.ev(1, 'p1', 'MATCH_CREATED', tests.def('  Nice' || chr(10) || 'VB ')), tests.ev(2, 'p2', 'MATCH_STARTED'),
  tests.point(3, 'p3', '1', '1', '0'), tests.point(4, 'p4', '1', '2', '0'), tests.point(5, 'p5', '1', '3', '0'),
  tests.ev(6, 'p6', 'EVENT_VOIDED', '{"voids":"p5"}'), tests.point(7, 'p7', 'SECRET', 'SECRET', '999', 'SECRET')));
select public.ingest_events(('55555555-1111-0000-0000-0000000000' || n)::uuid, 'dev-553', jsonb_build_array(tests.ev(1, 'm' || n || 'a', 'MATCH_CREATED', tests.def('X')),
  tests.ev(2, 'm' || n || 'b', 'MATCH_STARTED'))) from generate_series(33, 34) n;
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000004'); end $$;
select public.follow_public_team(tests.id('u15_t'));
insert into t_ids select 'p4', id::text from public.clubs where kind = 'PERSONAL';
select public.create_match('55555555-1111-0000-0000-000000000004', tests.id('p4'), 'SECRET title');
select public.ingest_events('55555555-1111-0000-0000-000000000004', 'dev-554', jsonb_build_array(
  tests.ev(1, 'q1', 'MATCH_CREATED', tests.def('Y')), tests.ev(2, 'q2', 'MATCH_STARTED')));

-- ------------------------------------------------------------------ the refusals
do $$ begin perform tests.act_as_anon(); end $$;
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000003', tests.id('u15_t'))$$, '42501', null,
  'a visitor cannot share a live');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select is(public.supporter_broadcast_teams(), '[]'::jsonb, 'no team is proposed while the clubs refuse (the default)');
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000003', tests.id('u15_t'))$$, 'P0001', 'CLUB_REFUSES',
  'a club refuses until it accepts');
select throws_ok($$select public.set_supporter_lives(tests.id('club'), true)$$, 'P0001', 'NOT_FOUND', 'a supporter cannot change the setting');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000002'); end $$;
select throws_ok($$select public.set_supporter_lives(tests.id('club'), true)$$, 'P0001', 'NOT_FOUND', 'nor the administrator of another club');
select public.set_supporter_lives(tests.id('other'), true);
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select lives_ok($$select public.set_supporter_lives(tests.id('club'), true)$$, 'the administrator accepts the lives');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select is(jsonb_array_length(public.supporter_broadcast_teams()), 3, 'the public teams he follows are proposed');
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000003', tests.id('private_t'))$$, 'P0001', 'NOT_FOUND',
  'a team that is not public does not exist for him');
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000004', tests.id('u15_t'))$$, 'P0001', 'NOT_FOUND',
  'nor the match of somebody else');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000004'); end $$;
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000004', tests.id('u18_t'))$$, 'P0001', 'FOLLOW_REQUIRED',
  'the team must be followed');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select public.create_match('55555555-1111-0000-0000-000000000001', tests.id('club'), 'D55 U15_vs_Staff');
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000001', tests.id('u15_t'))$$, 'P0001', 'NOT_FOUND',
  'a match of a club is not the match of a supporter');

-- ------------------------------------------------------------------ the live: the score alone
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select is(public.start_supporter_broadcast('55555555-1111-0000-0000-000000000003', tests.id('u15_t')) ->> 'shown', 'true', 'the live is shown');
select is(public.start_supporter_broadcast('55555555-1111-0000-0000-000000000003', tests.id('u15_t')) ->> 'state', 'LIVE', 'asked twice: the same live');
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000033', tests.id('u18_t'))$$, 'P0001', 'ALREADY_LIVE',
  'one live per account');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000004'); end $$;
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000004', tests.id('u15_t'))$$, 'P0001', 'TEAM_BUSY',
  'one supporter live per team');
select is(tests.live('u15_t') -> 'score', '{"set": 1, "a": 2, "b": 0}'::jsonb, 'the score leaves the cancelled point out');
select is((tests.live('u15_t') ->> 'byIndividual') || (tests.live('u15_t') ->> 'certified'), 'truefalse', 'shared by an individual, not certified');
select matches(tests.live('u15_t') ->> 'title', '^D55 U15_vs_Nice VB_\d{4}-\d\d-\d\d$', 'the title has the name of the team of the club');
select is(public.public_match('55555555-1111-0000-0000-000000000003') ->> 'byIndividual', 'true', 'a follower opens the match');
select unalike(public.public_match('55555555-1111-0000-0000-000000000003')::text, '%SECRET%', 'no name, note or text of the supporter leaves');
select unalike(public.supporter_match('55555555-1111-0000-0000-000000000003')::text, '%SECRET%', 'nor by the live of the library');
select is(jsonb_array_length(public.public_match('55555555-1111-0000-0000-000000000003') -> 'events'), 6, 'a point with a crafted side is left out');
select is((select e -> 'payload' ->> 'voids' from jsonb_array_elements(public.public_match('55555555-1111-0000-0000-000000000003') -> 'events') e
  where e ->> 'event_type' = 'EVENT_VOIDED'), 's5', 'a cancelled point points to its sequence number');
select unalike(public.club_public_page(tests.id('club'))::text || public.club_directory()::text || public.my_live_matches()::text, '%u3-55%',
  'the address of the supporter is nowhere on the page');
select is((select count(*)::int from jsonb_array_elements(public.my_live_matches()) m where m ->> 'matchId' = '55555555-1111-0000-0000-000000000003'), 1,
  'the live is in the library of a follower');
select throws_ok($$select public.club_supporter_broadcasts(tests.id('club'))$$, 'P0001', 'NOT_FOUND', 'a supporter does not read the list of the club');
select throws_ok('select * from public.supporter_broadcasts', '42501', null, 'nor the table');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000005'); end $$;
select is(tests.live('u15_t'), 'null'::jsonb, 'an account that follows nothing sees no live');
select throws_ok($$select public.public_match('55555555-1111-0000-0000-000000000003')$$, 'P0001', 'FOLLOW_REQUIRED', 'nor opens it');
select throws_ok($$select public.public_match('55555555-1111-0000-0000-000000000033')$$, 'P0001', 'NOT_FOUND', 'a match not shared does not exist');

reset role;
insert into t_ids select 'b3', id::text from public.supporter_broadcasts where match_id = '55555555-1111-0000-0000-000000000003';

-- ------------------------------------------------------------------ isolation
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select is((select count(*)::int from public.matches where owner_id = '55555555-0000-0000-0000-000000000003'), 0,
  'the administrator of the club reads no match of the supporter');
select is((select count(*)::int from public.match_events where match_id = '55555555-1111-0000-0000-000000000003'), 0, 'nor any event');
select is(public.club_supporter_broadcasts(tests.id('club')) #>> '{broadcasts,0,email}', 'u3-55@test.local', 'the list gives him the address of the account');
select is(jsonb_array_length(public.club_supporter_broadcasts(tests.id('club')) -> 'broadcasts'), 1, 'and only the match shared');
select unalike(public.admin_publication(tests.id('club'))::text, '%u3-55%', 'the log does not name the supporter');
select ok(public.admin_publication(tests.id('club'))::text like '%SUPPORTER_LIVE%', 'but tells the live');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000002'); end $$;
select throws_ok($$select public.club_supporter_broadcasts(tests.id('club'))$$, 'P0001', 'NOT_FOUND', 'another club does not read the list');
select throws_ok($$select public.moderate_supporter_broadcast(tests.id('b3'), 'HIDE')$$, 'P0001', 'NOT_FOUND', 'nor hides the live');
select throws_ok($$select public.block_supporter(tests.id('club'), '55555555-0000-0000-0000-000000000003', true)$$, 'P0001', 'NOT_FOUND', 'nor blocks the account');
select throws_ok($$select public.block_supporter(tests.id('other'), '55555555-0000-0000-0000-000000000003', true)$$, 'P0001', 'NOT_FOUND',
  'a club blocks only an account that shared a live with it');

-- ------------------------------------------------------------------ the staff goes first
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select public.register_match_team('55555555-1111-0000-0000-000000000001', 'D55 U15');
select public.ingest_events('55555555-1111-0000-0000-000000000001', 'dev-55a', jsonb_build_array(
  tests.ev(1, 'off1', 'MATCH_CREATED', '{"match":{"id":"x"}}'), tests.ev(2, 'off2', 'MATCH_STARTED')));
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000004'); end $$;
select is(tests.live('u15_t') ->> 'matchId', '55555555-1111-0000-0000-000000000001', 'the live of the staff replaces the one of the supporter');
select is(tests.live('u15_t') ->> 'certified', 'true', 'and it is certified');
select is(public.public_match('55555555-1111-0000-0000-000000000001') ->> 'certified', 'true', 'on the page of the match too');
select throws_ok($$select public.public_match('55555555-1111-0000-0000-000000000003')$$, 'P0001', 'NOT_FOUND', 'the other one is closed');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select is(public.my_supporter_broadcast('55555555-1111-0000-0000-000000000003') ->> 'official', 'true', 'the supporter is told');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select public.delete_match('55555555-1111-0000-0000-000000000001');

-- ------------------------------------------------------------------ hide, put back, stop
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select public.moderate_supporter_broadcast(tests.id('b3'), 'HIDE');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select is(tests.live('u15_t'), 'null'::jsonb, 'a hidden live leaves the page');
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000003', tests.id('u15_t'))$$, 'P0001', 'HIDDEN',
  'the supporter cannot bring it back');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select public.moderate_supporter_broadcast(tests.id('b3'), 'SHOW');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select is(tests.live('u15_t') ->> 'byIndividual', 'true', 'the administrator puts it back');
select public.stop_supporter_broadcast('55555555-1111-0000-0000-000000000003');
select is(tests.live('u15_t'), 'null'::jsonb, 'the supporter stops');
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000003', tests.id('other_t'))$$, 'P0001', 'ALREADY_SHARED',
  'a match shared with a club does not move to another one');
select is(public.start_supporter_broadcast('55555555-1111-0000-0000-000000000003', tests.id('u15_t')) ->> 'shown', 'true', 'and starts again');

-- ------------------------------------------------------------------ the result
select public.ingest_events('55555555-1111-0000-0000-000000000003', 'dev-553', jsonb_build_array(
  tests.point(8, 'p8', '1', '25', '20'), tests.point(9, 'p9', '2', '25', '18'), tests.ev(10, 'p10', 'MATCH_ENDED')));
select is(jsonb_array_length(tests.results('u15_t')), 0, 'a finished match leaves no result by itself');
select is(public.public_match('55555555-1111-0000-0000-000000000003') ->> 'status', 'ENDED', 'its followers still read the final score');
select throws_ok($$select public.moderate_supporter_broadcast(tests.id('b3'), 'PUBLISH')$$, 'P0001', 'NOT_FOUND', 'the supporter cannot validate it');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select is(public.club_supporter_broadcasts(tests.id('club')) #>> '{broadcasts,0,resultState}', 'PENDING', 'it waits for the club');
select public.moderate_supporter_broadcast(tests.id('b3'), 'PUBLISH');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select is((tests.results('u15_t') -> 0) - 'endedAt' - 'teamId', '{"matchId":"55555555-1111-0000-0000-000000000003","team":"D55 U15","opponent":"Nice VB",
  "setsA":2,"setsB":0,"sets":[{"a":25,"b":20},{"a":25,"b":18}],"won":true,"mvp":null,"certified":false,"byIndividual":true}'::jsonb,
  'validated: the result stays, shared by an individual');
select is(jsonb_array_length(public.club_public_page(tests.id('club')) -> 'results'), 1, 'on the page of the club too');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select public.moderate_supporter_broadcast(tests.id('b3'), 'IGNORE');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select is(jsonb_array_length(tests.results('u15_t')), 0, 'the administrator takes it away');

-- ------------------------------------------------------------------ block, forgotten live, limits, closing
select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000033', tests.id('u18_t'));
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select public.block_supporter(tests.id('club'), '55555555-0000-0000-0000-000000000003', true);
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select is(public.my_supporter_broadcast('55555555-1111-0000-0000-000000000033') ->> 'state', 'HIDDEN', 'a blocked account: its live is hidden at once');
select is(jsonb_array_length(public.supporter_broadcast_teams()), 1, 'the teams of this club are no longer proposed, the other club stays');
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000034', tests.id('u15_t'))$$, 'P0001', 'CLUB_REFUSES',
  'and the answer does not tell the block');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select public.block_supporter(tests.id('club'), '55555555-0000-0000-0000-000000000003', false);
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select lives_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000034', tests.id('u15_t'))$$, 'the block is lifted');
reset role;
update public.supporter_broadcasts set started_at = now() - interval '7 hours' where match_id = '55555555-1111-0000-0000-000000000034';
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000004'); end $$;
select is(tests.live('u15_t'), 'null'::jsonb, 'a live forgotten for 6 hours is no longer shown');
select lives_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000004', tests.id('u15_t'))$$, 'and leaves its place');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000001'); end $$;
select public.set_supporter_lives(tests.id('club'), false);
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000004'); end $$;
select is(tests.live('u15_t'), 'null'::jsonb, 'the club refuses again: nothing is shown any more');
reset role;
insert into public.matches (id, club_id, owner_id, title) select gen_random_uuid(), m.club_id, m.owner_id, 'many ' || n
  from public.matches m, generate_series(1, 7) n where m.id = '55555555-1111-0000-0000-000000000003';
insert into public.supporter_broadcasts (match_id, club_id, team_id, owner_id, state)
  select id, tests.id('other'), tests.id('other_t'), owner_id, 'ENDED' from public.matches where title like 'many %' and owner_id = '55555555-0000-0000-0000-000000000003';
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000003'); end $$;
select throws_ok($$select public.start_supporter_broadcast('55555555-1111-0000-0000-000000000035', tests.id('other_t'))$$, 'P0001', 'DAILY_LIMIT',
  'ten lives a day');
do $$ begin perform tests.act_as('55555555-0000-0000-0000-000000000004'); end $$;
select public.delete_my_account();
reset role;
select is((select count(*)::int from public.supporter_broadcasts where match_id = '55555555-1111-0000-0000-000000000004'), 0,
  'the account deleted, nothing of its lives is left');

select * from finish();
rollback;
