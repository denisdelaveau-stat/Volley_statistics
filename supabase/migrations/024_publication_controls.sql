-- 024: publication controls and log (public pages P6, TO_DO/PUBLIC-PAGES.md; console variant A « page Publication avec
-- le journal en onglet », chosen by the product owner on 2026-12-22). The administrator of a club chooses when the
-- results of its finished matches go on its public pages (« publiés à la fin » by default, or « après accord de
-- l'ADMIN »), publishes a waiting result, withdraws a result or only its MVP, and puts them back. Every change goes to
-- the publication log (author, object, action, before → after), kept 12 months. Activating the page stays « listed »
-- (014).
-- Additive: one column on clubs, two on match_summaries (the summaries already there stay published), one table (no
-- grant to the accounts), a trigger; team_public_results and club_public_page replaced with the same signature, now
-- showing only the published results and no withdrawn MVP; three functions for the console.

alter table public.clubs add column results_policy text not null default 'AUTO'
  check (results_policy in ('AUTO', 'APPROVAL'));
alter table public.match_summaries
  add column state text not null default 'PUBLISHED' check (state in ('PUBLISHED', 'PENDING', 'HIDDEN')),
  add column mvp_hidden boolean not null default false;

create table public.publication_log (
  id bigserial primary key,
  club_id uuid not null references public.clubs (id) on delete cascade,
  at timestamptz not null default now(),
  author text not null,
  match_id uuid references public.matches (id) on delete set null,
  object text not null,
  action text not null check (action in ('PUBLISHED', 'PENDING', 'HIDDEN', 'MVP_HIDDEN', 'MVP_SHOWN', 'RULE')),
  before text,
  after text
);
create index publication_log_club_at on public.publication_log (club_id, at desc);
alter table public.publication_log enable row level security;
revoke all on public.publication_log from public, anon, authenticated;
revoke all on sequence public.publication_log_id_seq from public, anon, authenticated;

-- The author written in the log: the name of the account, else its e-mail; « Système » for the server itself.
create function public.log_author() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select coalesce(nullif(btrim(p.display_name), ''), u.email)
                   from auth.users u left join public.profiles p on p.id = u.id
                   where u.id = public.current_account()), 'Système')
$$;

-- « Seniors F – Les Mouettes »: the object of a result in the log.
create function public.summary_label(p_match uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(t.name, '?') || ' – ' || coalesce(s.opponent, 'adversaire')
  from public.match_summaries s join public.matches m on m.id = s.match_id
    left join public.club_teams t on t.id = m.team_id
  where s.match_id = p_match
$$;

create function public.summary_text(s public.match_summaries) returns text
language sql immutable set search_path = '' as $$
  select s.sets_a || '–' || s.sets_b || case
    when s.mvp ->> 'type' = 'PLAYER' then ', MVP #' || (s.mvp ->> 'number') || ' ' || coalesce(s.mvp ->> 'name', '')
    when s.mvp ->> 'type' = 'TEAM' then ', MVP toute l’équipe'
    else '' end
$$;

-- Writes one line, and forgets the lines of the club older than 12 months. The author is the account, or the one given.
create function public.write_publication_log(p_club uuid, p_match uuid, p_object text, p_action text, p_before text,
  p_after text, p_author text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.publication_log (club_id, author, match_id, object, action, before, after)
  values (p_club, coalesce(p_author, public.log_author()), p_match, left(p_object, 200), p_action, left(p_before, 200), left(p_after, 200));
  delete from public.publication_log where club_id = p_club and at < now() - interval '12 months';
end $$;

-- A new summary is published or waits, by the rule of its club; the log says which.
create function public.match_summary_publish_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.state := case when (select results_policy from public.clubs where id = new.club_id) = 'APPROVAL'
                      then 'PENDING' else 'PUBLISHED' end;
  end if;
  return new;
end $$;
create trigger match_summaries_publish before insert on public.match_summaries
  for each row execute function public.match_summary_publish_trigger();

create function public.match_summary_logged_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.write_publication_log(new.club_id, new.match_id, public.summary_label(new.match_id), new.state, null,
    public.summary_text(new), 'Système');
  return new;
end $$;
create trigger match_summaries_logged after insert on public.match_summaries
  for each row execute function public.match_summary_logged_trigger();

-- What the public pages show of a summary: nothing unless published; the MVP withdrawn is null (not decided).
create function public.public_summary_mvp(s public.match_summaries) returns jsonb
language sql immutable set search_path = '' as $$
  select case when s.mvp_hidden then null else s.mvp end
$$;

-- Same as 021, only the published results, without a withdrawn MVP.
create or replace function public.team_public_results(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.club_teams t join public.clubs c on c.id = t.club_id and c.listed and c.kind = 'CLUB'
                 where t.id = p_team and t.is_public) then
    raise exception 'NOT_FOUND';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('matchId', s.match_id, 'endedAt', s.ended_at, 'opponent', s.opponent,
        'home', p.home, 'competition', p.competition, 'setsA', s.sets_a, 'setsB', s.sets_b, 'sets', s.sets,
        'won', s.sets_a > s.sets_b, 'mvp', public.public_summary_mvp(s)) order by s.ended_at desc)
    from public.match_summaries s
    join public.matches m on m.id = s.match_id and m.team_id = p_team
    left join public.planned_matches p on p.match_id = s.match_id
    where s.ended_at >= public.season_start() and s.state = 'PUBLISHED'), '[]'::jsonb);
end $$;

-- Same as 023, only the published results, without a withdrawn MVP.
create or replace function public.club_public_page(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_club public.clubs%rowtype; v_user uuid := public.current_account(); v_upcoming jsonb;
begin
  select * into v_club from public.clubs where id = p_club and listed and kind = 'CLUB';
  if not found then raise exception 'NOT_FOUND'; end if;
  select coalesce(jsonb_agg(x.j order by x.starts_at), '[]'::jsonb) into v_upcoming from (
    select p.starts_at, jsonb_build_object('id', p.id, 'teamId', t.id, 'team', t.name, 'startsAt', p.starts_at,
      'timezone', p.timezone, 'opponent', p.opponent, 'home', p.home, 'venue', p.venue, 'competition', p.competition,
      'status', p.status) as j
    from public.planned_matches p join public.club_teams t on t.id = p.team_id and t.is_public
    where p.club_id = v_club.id and p.starts_at > now() - interval '3 hours' and p.starts_at < now() + interval '60 days'
      and (p.match_id is null or exists (select 1 from public.matches m where m.id = p.match_id and m.status <> 'ENDED'))
    order by p.starts_at limit 12) x;
  return jsonb_build_object('clubId', v_club.id, 'slug', v_club.slug, 'name', v_club.name, 'city', v_club.city,
    'logo', v_club.logo_path,
    'next', (select e from jsonb_array_elements(v_upcoming) e where e ->> 'status' <> 'CANCELLED' limit 1),
    'upcoming', v_upcoming,
    'results', coalesce((select jsonb_agg(r.j order by r.ended_at desc) from (
      select s.ended_at, jsonb_build_object('matchId', s.match_id, 'teamId', t.id, 'team', t.name, 'endedAt', s.ended_at,
        'opponent', s.opponent, 'setsA', s.sets_a, 'setsB', s.sets_b, 'sets', s.sets, 'won', s.sets_a > s.sets_b,
        'mvp', public.public_summary_mvp(s)) as j
      from public.match_summaries s join public.matches m on m.id = s.match_id
        join public.club_teams t on t.id = m.team_id and t.is_public
      where s.club_id = v_club.id and s.ended_at >= public.season_start() and s.state = 'PUBLISHED'
      order by s.ended_at desc limit 10) r), '[]'::jsonb),
    'teams', coalesce((
    select jsonb_agg(jsonb_build_object('id', t.id, 'slug', t.slug, 'name', t.name,
      'followed', v_user is not null and exists (select 1 from public.team_follows f where f.team_id = t.id and f.user_id = v_user),
      'live', (select jsonb_build_object('matchId', m.id, 'title', m.title, 'score', public.match_score(m.id))
               from public.matches m where m.team_id = t.id and m.status = 'LIVE' order by m.created_at desc limit 1),
      'next', (select e from jsonb_array_elements(v_upcoming) e
               where e ->> 'teamId' = t.id::text and e ->> 'status' <> 'CANCELLED' limit 1))
      order by lower(t.name))
    from public.club_teams t where t.club_id = v_club.id and t.is_public), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------------------------- the console

-- The administrator of the club (or of the platform): the rule, the results of the season with their state (all the
-- teams, public or not: the MVP with its first name, as in the app) and the log of the last 12 months.
create function public.admin_publication(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'policy', (select results_policy from public.clubs where id = p_club),
    'results', coalesce((select jsonb_agg(jsonb_build_object('matchId', s.match_id, 'teamId', m.team_id, 'team', t.name,
        'endedAt', s.ended_at, 'opponent', s.opponent, 'setsA', s.sets_a, 'setsB', s.sets_b, 'sets', s.sets,
        'mvp', s.mvp, 'state', s.state, 'mvpHidden', s.mvp_hidden, 'public', coalesce(t.is_public, false))
        order by s.ended_at desc)
      from public.match_summaries s join public.matches m on m.id = s.match_id
        left join public.club_teams t on t.id = m.team_id
      where s.club_id = p_club and s.ended_at >= public.season_start()), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'at', l.at, 'author', l.author,
        'matchId', l.match_id, 'object', l.object, 'action', l.action, 'before', l.before, 'after', l.after)
        order by l.at desc, l.id desc)
      from public.publication_log l where l.club_id = p_club and l.at >= now() - interval '12 months'), '[]'::jsonb));
end $$;

create function public.set_results_policy(p_club uuid, p_policy text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  if coalesce(p_policy, '') not in ('AUTO', 'APPROVAL') then raise exception 'INVALID_REQUEST'; end if;
  select results_policy into v_old from public.clubs where id = p_club;
  if v_old = p_policy then return; end if;
  update public.clubs set results_policy = p_policy where id = p_club;
  perform public.write_publication_log(p_club, null, 'Règle du club', 'RULE', v_old, p_policy);
end $$;

-- PUBLISH (a waiting or withdrawn result goes on the pages), HIDE (withdrawn), HIDE_MVP and SHOW_MVP.
create function public.set_result_publication(p_match uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.match_summaries%rowtype;
begin
  select * into s from public.match_summaries where match_id = p_match;
  if not found or not public.can_manage_club(s.club_id) then raise exception 'NOT_FOUND'; end if;
  if p_action = 'PUBLISH' and s.state <> 'PUBLISHED' then
    update public.match_summaries set state = 'PUBLISHED' where match_id = p_match;
    perform public.write_publication_log(s.club_id, p_match, public.summary_label(p_match), 'PUBLISHED', s.state, 'PUBLISHED');
  elsif p_action = 'HIDE' and s.state <> 'HIDDEN' then
    update public.match_summaries set state = 'HIDDEN' where match_id = p_match;
    perform public.write_publication_log(s.club_id, p_match, public.summary_label(p_match), 'HIDDEN', s.state, 'HIDDEN');
  elsif p_action = 'HIDE_MVP' and not s.mvp_hidden then
    update public.match_summaries set mvp_hidden = true where match_id = p_match;
    perform public.write_publication_log(s.club_id, p_match, public.summary_label(p_match), 'MVP_HIDDEN',
      public.summary_text(s), null);
  elsif p_action = 'SHOW_MVP' and s.mvp_hidden then
    update public.match_summaries set mvp_hidden = false where match_id = p_match;
    perform public.write_publication_log(s.club_id, p_match, public.summary_label(p_match), 'MVP_SHOWN', null,
      public.summary_text(s));
  elsif p_action not in ('PUBLISH', 'HIDE', 'HIDE_MVP', 'SHOW_MVP') then
    raise exception 'INVALID_REQUEST';
  end if;
end $$;

revoke execute on function public.log_author() from public, anon, authenticated;
revoke execute on function public.summary_label(uuid) from public, anon, authenticated;
revoke execute on function public.summary_text(public.match_summaries) from public, anon, authenticated;
revoke execute on function public.write_publication_log(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.match_summary_publish_trigger() from public, anon, authenticated;
revoke execute on function public.match_summary_logged_trigger() from public, anon, authenticated;
revoke execute on function public.public_summary_mvp(public.match_summaries) from public, anon, authenticated;
revoke execute on function public.admin_publication(uuid) from public, anon;
revoke execute on function public.set_results_policy(uuid, text) from public, anon;
revoke execute on function public.set_result_publication(uuid, text) from public, anon;
grant execute on function public.admin_publication(uuid) to authenticated;
grant execute on function public.set_results_policy(uuid, text) to authenticated;
grant execute on function public.set_result_publication(uuid, text) to authenticated;
