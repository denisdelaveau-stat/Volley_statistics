-- 021: public summary of a finished match (public pages P2, TO_DO/PUBLIC-PAGES.md; decided by the product owner on
-- 2026-12-22: « résumé gardé sans limite »). When a match ends, the base keeps its summary: opponent, end date, sets
-- won, points of each set and the MVP in its public form (PLAYER with first name and number, TEAM, NONE; not decided =
-- nothing). The MVP already travels in the match (MATCH_UPDATED, UI-COACH-MVP): a later change of the coach updates
-- the summary. The details of the match stay closed 30 minutes after the end (SYS-SHARE-47 unchanged).
-- Additive: one table (no grant to the accounts), one trigger, one public function; the matches already ended are
-- summed up once at the end of the migration.

create table public.match_summaries (
  match_id uuid primary key references public.matches (id) on delete cascade,
  club_id uuid not null references public.clubs (id) on delete cascade,
  ended_at timestamptz not null,
  opponent text check (opponent is null or char_length(opponent) <= 80),
  sets_a int not null default 0,
  sets_b int not null default 0,
  sets jsonb not null default '[]'::jsonb,
  mvp jsonb,
  updated_at timestamptz not null default now()
);
create index match_summaries_club_ended on public.match_summaries (club_id, ended_at desc);
alter table public.match_summaries enable row level security;
revoke all on public.match_summaries from public, anon, authenticated;

-- The MVP of a match in its public form: { type: PLAYER, number, name: first name } | { type: TEAM } | { type: NONE };
-- anything else (not decided, unknown type, player without a number) is null.
create function public.public_mvp(p jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case
    when p ->> 'type' = 'PLAYER' and p ->> 'number' ~ '^\d{1,2}$'
      then jsonb_build_object('type', 'PLAYER', 'number', (p ->> 'number')::int,
                              'name', left(coalesce(public.first_name(p ->> 'name'), ''), 40))
    when p ->> 'type' in ('TEAM', 'NONE') then jsonb_build_object('type', p ->> 'type')
    else null end
$$;

-- Builds or rebuilds the summary of an ended match from its events: the end date (first MATCH_ENDED), the sets
-- (match_result, 013), the opponent and the MVP of the last version of the match (MATCH_UPDATED, else MATCH_CREATED).
create function public.refresh_match_summary(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_ended timestamptz; v_def jsonb; v_res jsonb;
begin
  select club_id into v_club from public.matches where id = p_match;
  select min(received_at) into v_ended from public.match_events where match_id = p_match and event_type = 'MATCH_ENDED';
  if v_club is null or v_ended is null then return; end if;
  select e.payload -> 'match' into v_def from public.match_events e
    where e.match_id = p_match and e.event_type in ('MATCH_CREATED', 'MATCH_UPDATED') and e.payload ? 'match'
    order by e.server_sequence desc limit 1;
  v_res := public.match_result(p_match);
  insert into public.match_summaries (match_id, club_id, ended_at, opponent, sets_a, sets_b, sets, mvp, updated_at)
  values (p_match, v_club, v_ended, nullif(left(btrim(coalesce(v_def -> 'opponent' ->> 'name', '')), 80), ''),
    (v_res ->> 'setsA')::int, (v_res ->> 'setsB')::int, v_res -> 'sets', public.public_mvp(v_def -> 'mvp'), now())
  on conflict (match_id) do update set ended_at = excluded.ended_at, opponent = excluded.opponent,
    sets_a = excluded.sets_a, sets_b = excluded.sets_b, sets = excluded.sets, mvp = excluded.mvp, updated_at = now();
end $$;

-- The end makes the summary; after it, a new version of the match (the MVP chosen or changed) or a late point updates it.
create function public.match_summary_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.event_type = 'MATCH_ENDED' or exists (select 1 from public.match_summaries where match_id = new.match_id) then
    perform public.refresh_match_summary(new.match_id);
  end if;
  return new;
end $$;
create trigger match_events_summary after insert on public.match_events
  for each row when (new.event_type in ('MATCH_ENDED', 'MATCH_UPDATED', 'ACTION_RECORDED'))
  execute function public.match_summary_trigger();

-- Anyone: the results of the current season (1 August → 31 July, Paris time) of a public team of a listed club, the
-- latest first. Home and competition come from the planned match linked to it (020), when there is one.
create function public.team_public_results(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_season timestamptz;
  v_today date := (now() at time zone 'Europe/Paris')::date;
begin
  if not exists (select 1 from public.club_teams t join public.clubs c on c.id = t.club_id and c.listed and c.kind = 'CLUB'
                 where t.id = p_team and t.is_public) then
    raise exception 'NOT_FOUND';
  end if;
  v_season := make_date(extract(year from v_today)::int - case when extract(month from v_today) < 8 then 1 else 0 end, 8, 1)::timestamp
              at time zone 'Europe/Paris';
  return coalesce((
    select jsonb_agg(jsonb_build_object('matchId', s.match_id, 'endedAt', s.ended_at, 'opponent', s.opponent,
        'home', p.home, 'competition', p.competition, 'setsA', s.sets_a, 'setsB', s.sets_b, 'sets', s.sets,
        'won', s.sets_a > s.sets_b, 'mvp', s.mvp) order by s.ended_at desc)
    from public.match_summaries s
    join public.matches m on m.id = s.match_id and m.team_id = p_team
    left join public.planned_matches p on p.match_id = s.match_id
    where s.ended_at >= v_season), '[]'::jsonb);
end $$;

revoke execute on function public.public_mvp(jsonb) from public, anon, authenticated;
revoke execute on function public.refresh_match_summary(uuid) from public, anon, authenticated;
revoke execute on function public.match_summary_trigger() from public, anon, authenticated;
revoke execute on function public.team_public_results(uuid) from public;
grant execute on function public.team_public_results(uuid) to anon, authenticated;

-- The matches already ended get their summary once.
select public.refresh_match_summary(id) from public.matches where status = 'ENDED';
