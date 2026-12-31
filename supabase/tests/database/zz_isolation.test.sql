-- pgTAP: isolation of the data (SYS-SEC-15, product owner 2026-12-31: « un club ne peut en aucun cas voir les
-- données d'un autre club »; « un particulier ne peut voir que ses données, les données publiques ou celles des clubs
-- qu'il suit »). Generic: every table of the schema public is read through the tables themselves, as five people, and
-- every function that takes one club is called with the club of somebody else. A new table or a new function is
-- covered without changing this file. Runs last (name « zz_ »).
begin;
select plan(10);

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

-- The club of a match or of a team, read with the rights of the test itself (security definer): the person tested
-- must not hide the owner of a row by not seeing the match or the team, which would make a leak look like no row.
create function tests.match_club(p uuid) returns uuid language sql stable security definer set search_path = public as $$
  select club_id from public.matches where id = p
$$;
create function tests.team_club(p uuid) returns uuid language sql stable security definer set search_path = public as $$
  select club_id from public.club_teams where id = p
$$;

-- The club that owns a row, by the first column that tells it: the club itself, club_id, then a match or a team of a
-- club. NULL when the table says nothing of a club (profiles, platform administrators...).
create function tests.owner_expr(p_table text) returns text language sql stable as $$
  select case
    when p_table = 'clubs' then 'id'
    when exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = p_table and c.column_name = 'club_id') then 'club_id'
    when exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = p_table and c.column_name = 'match_id')
      then 'tests.match_club(match_id)'
    when exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = p_table and c.column_name = 'team_id')
      then 'tests.team_club(team_id)'
  end
$$;

-- The tables in which the caller sees at least one row of the club p_club ('denied' when the table refuses to be read:
-- that is a success). Runs with the rights of the caller: the rules of the tables decide.
create function tests.seen_rows(p_club uuid) returns text[] language plpgsql as $$
declare
  t text; e text; n bigint; found text[] := '{}';
begin
  for t in select table_name from information_schema.tables
           where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name loop
    e := tests.owner_expr(t);
    continue when e is null;
    begin
      execute format('select count(*) from public.%I where %s = $1', t, e) into n using p_club;
      if n > 0 then found := found || (t || ' (' || n || ')'); end if;
    exception when insufficient_privilege then null; -- the table is closed to this caller
    end;
  end loop;
  return found;
end $$;

-- The rows of a user-owned table (user_id) that belong to p_user and that the caller sees.
create function tests.seen_user_rows(p_user uuid) returns text[] language plpgsql as $$
declare
  t text; n bigint; found text[] := '{}';
begin
  for t in select c.table_name from information_schema.columns c join information_schema.tables x
             on x.table_schema = c.table_schema and x.table_name = c.table_name and x.table_type = 'BASE TABLE'
           where c.table_schema = 'public' and c.column_name = 'user_id' order by 1 loop
    begin
      execute format('select count(*) from public.%I where user_id = $1', t) into n using p_user;
      if n > 0 then found := found || (t || ' (' || n || ')'); end if;
    exception when insufficient_privilege then null;
    end;
  end loop;
  return found;
end $$;

-- Every function of public that the role « authenticated » may call and that takes one argument, the id of a club:
-- called with the club p_club, it must refuse or give nothing. The calls happen inside this transaction, rolled back.
create function tests.club_functions_that_answer(p_club uuid) returns text[] language plpgsql as $$
declare
  f record; r text; found text[] := '{}';
begin
  for f in select p.oid::regprocedure::text as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.pronargs = 1 and p.proargtypes[0] = 'uuid'::regtype
             and coalesce(p.proargnames[1], '') in ('p_club', 'p_club_id')
             and has_function_privilege('authenticated', p.oid, 'execute')
           order by p.proname loop
    begin
      execute format('select (%s($1))::text', f.proname) into r using p_club;
      if r is not null and r not in ('', '[]', '{}', 'false', 'null', '0') then
        found := found || (f.sig || ' = ' || left(r, 80));
      end if;
    exception when others then null; -- refused: what is expected
    end;
  end loop;
  return found;
end $$;
grant execute on all functions in schema tests to anon, authenticated;

-- Two clubs, each with its administrator, a team, a player in the team and a match of the team; a particulier who
-- follows the club B only; a particulier who follows nobody.
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('99999999-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'admin-a@iso.test', now()),
  ('99999999-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'admin-b@iso.test', now()),
  ('99999999-0000-0000-0000-00000000000f', 'authenticated', 'authenticated', 'fan-b@iso.test', now()),
  ('99999999-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'solo@iso.test', now());
update public.profiles set can_create_club = true
  where id in ('99999999-0000-0000-0000-00000000000a', '99999999-0000-0000-0000-00000000000b');
create temp table t_ids (k text, v uuid);
grant all on t_ids to anon, authenticated;

do $$ begin perform tests.act_as('99999999-0000-0000-0000-00000000000a'); end $$;
insert into t_ids select 'A', public.create_club('Isolation A');
do $$ begin perform tests.act_as('99999999-0000-0000-0000-00000000000b'); end $$;
insert into t_ids select 'B', public.create_club('Isolation B');
reset role;
insert into public.club_teams (club_id, name) select v, 'Team ' || k from t_ids where k in ('A', 'B');
insert into public.players (club_id, name) select v, 'Player ' || k from t_ids where k in ('A', 'B');
insert into public.team_memberships (team_id, player_id, position, number)
  select t.id, p.id, 'oh', 7 from public.club_teams t join public.players p on p.club_id = t.club_id
  where t.club_id in (select v from t_ids where k in ('A', 'B'));
do $$ begin perform tests.act_as('99999999-0000-0000-0000-00000000000a'); end $$;
select public.create_match('99999999-1111-0000-0000-00000000000a', (select v from t_ids where k = 'A'), 'Match A');
do $$ begin perform tests.act_as('99999999-0000-0000-0000-00000000000b'); end $$;
select public.create_match('99999999-1111-0000-0000-00000000000b', (select v from t_ids where k = 'B'), 'Match B');
reset role;
update public.matches m set team_id = (select t.id from public.club_teams t where t.club_id = m.club_id limit 1)
  where m.id in ('99999999-1111-0000-0000-00000000000a', '99999999-1111-0000-0000-00000000000b');
insert into public.club_subscriptions (user_id, club_id)
  select '99999999-0000-0000-0000-00000000000f', v from t_ids where k = 'B';

-- The seed is real: the administrator of A sees the rows of A (else the checks below would prove nothing).
do $$ begin perform tests.act_as('99999999-0000-0000-0000-00000000000a'); end $$;
select ok(cardinality(tests.seen_rows((select v from t_ids where k = 'A'))) >= 4,
  'the administrator of A sees the rows of its club (clubs, team, player, match)');

-- A club never sees another club.
do $$ begin perform tests.act_as('99999999-0000-0000-0000-00000000000b'); end $$;
select is(tests.seen_rows((select v from t_ids where k = 'A')), '{}'::text[], 'the administrator of B reads no row of A');
select is(tests.club_functions_that_answer((select v from t_ids where k = 'A')), '{}'::text[],
  'no function that takes a club answers to the administrator of B about A');
select is(tests.seen_user_rows('99999999-0000-0000-0000-00000000000a'), '{}'::text[],
  'nor any row that belongs to the person who administers A');

-- A particulier sees only his data, public data and the clubs he follows: never a club he does not follow.
do $$ begin perform tests.act_as('99999999-0000-0000-0000-00000000000f'); end $$;
select is(tests.seen_rows((select v from t_ids where k = 'A')), '{}'::text[],
  'a supporter of B reads no row of A, a club he does not follow');
do $$ begin perform tests.act_as('99999999-0000-0000-0000-000000000005'); end $$;
select is(tests.seen_rows((select v from t_ids where k = 'A')) || tests.seen_rows((select v from t_ids where k = 'B')),
  '{}'::text[], 'a particulier who follows nobody reads no row of any club');
select is(tests.seen_user_rows('99999999-0000-0000-0000-00000000000f'), '{}'::text[],
  'nor any row of another particulier');

-- A visitor without an account reads no table: the public pages go through their functions only.
do $$ begin perform tests.act_as_anon(); end $$;
select is(tests.seen_rows((select v from t_ids where k = 'A')), '{}'::text[], 'a visitor reads no row of a club');

-- Attack surface without an account (SYS-SEC-16): every function a visitor can call was reviewed; a new one fails here
-- until it is reviewed (sizes capped, nothing private returned, rate limited when it writes) and added to this list.
reset role;
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')),
  array['club_directory', 'club_public_page', 'invitation_info', 'is_public_club_logo', 'public_address',
        'public_match', 'public_notify_target', 'request_club', 'share_notify_target', 'shared_club_live',
        'shared_club_match', 'shared_match', 'signup_confirmed', 'subscription_club', 'team_public_results',
        'team_public_standings']::text[],
  'a visitor can call only the reviewed public functions');
select is(
  (select array_agg(c.relname::text order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p')
      and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('anon', c.oid, 'insert')
        or has_table_privilege('anon', c.oid, 'update') or has_table_privilege('anon', c.oid, 'delete'))),
  null::text[], 'a visitor has no right on any table or view');

select * from finish();
rollback;
