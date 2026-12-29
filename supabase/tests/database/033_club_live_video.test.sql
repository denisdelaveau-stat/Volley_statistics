-- pgTAP: migration 033 (live video flag on the public page of a club): a team playing live shows « video »: false
-- without a channel, true once a channel is set (never the channel itself).
begin;
select plan(3);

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
create function tests.add_follower(p_user uuid, p_team uuid) returns void language plpgsql security definer as $$
begin
  insert into auth.users (id, aud, role, email) values (p_user, 'authenticated', 'authenticated', 'f' || p_user || '@test.local')
    on conflict do nothing;
  insert into public.team_follows (user_id, team_id) values (p_user, p_team) on conflict do nothing;
end $$;
grant execute on all functions in schema tests to anon, authenticated;

insert into auth.users (id, aud, role, email) values
  ('33333333-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a33@test.local');
update public.profiles set can_create_club = true where id = '33333333-0000-0000-0000-000000000001';
create temp table t_ids (k text, v text);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('33333333-0000-0000-0000-000000000001'); end $$;
insert into t_ids select 'club', public.admin_create_club('Club Direct 33', null, 'Nice', null, true)::text;
select public.set_club_directory((select v::uuid from t_ids where k = 'club'), true, 'Nice');
select public.create_match('33333333-1111-0000-0000-00000000000a', (select v::uuid from t_ids where k = 'club'), 'Direct U15_vs_Nice');
insert into t_ids select 'team', public.register_match_team('33333333-1111-0000-0000-00000000000a', 'Direct U15')::text;
select public.set_team_visibility((select v::uuid from t_ids where k = 'team'), 'PUBLIC');
select public.ingest_events('33333333-1111-0000-0000-00000000000a', 'dev-33', jsonb_build_array(
  tests.ev(1, 'd1', 'MATCH_CREATED', '{"match":{"id":"x"}}'), tests.ev(2, 'd2', 'MATCH_STARTED')));

do $$ begin perform tests.add_follower('33333333-0000-0000-0000-0000000000f1', (select v::uuid from t_ids where k = 'team')); perform tests.act_as('33333333-0000-0000-0000-0000000000f1'); end $$;
select is(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'teams' -> 0 -> 'live' -> 'video', 'false'::jsonb,
  'a live match without channel says video false');

do $$ begin perform tests.act_as('33333333-0000-0000-0000-000000000001'); end $$;
select public.set_match_video('33333333-1111-0000-0000-00000000000a', 'volleyhorizon', true);
do $$ begin perform tests.add_follower('33333333-0000-0000-0000-0000000000f1', (select v::uuid from t_ids where k = 'team')); perform tests.act_as('33333333-0000-0000-0000-0000000000f1'); end $$;
select is(public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'teams' -> 0 -> 'live' -> 'video', 'true'::jsonb,
  'with a channel it says video true');
select is((public.club_public_page((select v::uuid from t_ids where k = 'club')) -> 'teams' -> 0 -> 'live')::text like '%volleyhorizon%', false,
  'and never gives the channel');

select * from finish();
rollback;
