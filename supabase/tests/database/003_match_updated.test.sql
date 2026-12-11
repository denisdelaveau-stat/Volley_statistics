-- pgTAP: migration 003 (MATCH_UPDATED event type, slice A2).
begin;
select plan(3);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function tests.ev(p_n int, p_id text, p_type text, p_payload jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object('eventId', p_id, 'eventType', p_type, 'schemaVersion', '3.0.0', 'correlationId', 'c-' || p_id,
    'provenance', 'LIVE_CAPTURE', 'clientSequence', p_n, 'payload', p_payload)
$$;
grant execute on all functions in schema tests to authenticated;

insert into auth.users (id, aud, role, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'a@test.local');
do $$ begin perform tests.act_as('aaaaaaaa-0000-0000-0000-000000000001'); end $$;
select public.create_match('11111111-0000-0000-0000-00000000000a',
  (select id from public.clubs where created_by = 'aaaaaaaa-0000-0000-0000-000000000001'), 'Match A');

select is((select public.ingest_events('11111111-0000-0000-0000-00000000000a', 'dev-a',
  jsonb_build_array(tests.ev(1, 'm1', 'MATCH_CREATED', '{"match":{"id":"x"}}'),
                    tests.ev(2, 'm2', 'MATCH_UPDATED', '{"match":{"id":"x","currentSet":2}}')))) ->> 'acceptedUpTo', '2',
  'a MATCH_UPDATED event is accepted after MATCH_CREATED');
select is((select payload -> 'match' ->> 'currentSet' from public.match_events where event_id = 'm2'), '2',
  'its payload is stored as sent');
select throws_ok($$select public.ingest_events('11111111-0000-0000-0000-00000000000a', 'dev-a',
  jsonb_build_array(tests.ev(3, 'm3', 'NOT_A_TYPE')))$$, '23514', null, 'an unknown event type is still refused');

select * from finish();
rollback;
