-- 022: stable public addresses of the clubs and the teams (public pages P3, TO_DO/PUBLIC-PAGES.md, product owner
-- 2026-12-22). Each club gets a short name for its address (« club-atlantique »), unique on the platform, and each team
-- one unique in its club (« seniors-f »). Both are made from the name when the club or the team is created, whatever
-- function creates it, and kept when it is renamed, so that a printed QR code keeps working. The app opens
-- « spectator.html#clubs&c=club-atlantique » and « …&t=seniors-f »; the technical ids of the older addresses still work.
-- Additive: two columns, two triggers, one public function; club_public_page and club_directory_settings give the slugs.

alter table public.clubs add column slug text check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 64);
alter table public.club_teams add column slug text check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 64);
create unique index clubs_slug_unique on public.clubs (slug) where slug is not null;
create unique index club_teams_slug_unique on public.club_teams (club_id, slug) where slug is not null;

-- « Équipe Séniors F (2) » → « equipe-seniors-f-2 »; nothing usable → the fallback.
create function public.slugify(p text, p_fallback text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(left(btrim(regexp_replace(
    translate(replace(replace(lower(coalesce(p, '')), 'œ', 'oe'), 'æ', 'ae'),
      'àâäáãåçéèêëíìîïñóòôöõúùûüýÿ', 'aaaaaaceeeeiiiinooooouuuuyy'),
    '[^a-z0-9]+', '-', 'g'), '-'), 56), ''), p_fallback)
$$;

-- The first free one of « base », « base-2 », « base-3 »… (a trailing dash cut by the length is removed).
create function public.club_slug_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_base text; v_slug text; n int := 1;
begin
  if new.slug is not null or new.kind <> 'CLUB' then return new; end if;
  v_base := rtrim(public.slugify(new.name, 'club'), '-');
  v_slug := v_base;
  while exists (select 1 from public.clubs where slug = v_slug and id <> new.id) loop
    n := n + 1; v_slug := v_base || '-' || n;
  end loop;
  new.slug := v_slug;
  return new;
end $$;
create trigger clubs_slug before insert on public.clubs for each row execute function public.club_slug_trigger();

create function public.team_slug_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_base text; v_slug text; n int := 1;
begin
  if new.slug is not null then return new; end if;
  v_base := rtrim(public.slugify(new.name, 'equipe'), '-');
  v_slug := v_base;
  while exists (select 1 from public.club_teams where club_id = new.club_id and slug = v_slug and id <> new.id) loop
    n := n + 1; v_slug := v_base || '-' || n;
  end loop;
  new.slug := v_slug;
  return new;
end $$;
create trigger club_teams_slug before insert on public.club_teams for each row execute function public.team_slug_trigger();

-- Clubs and teams already there: oldest first, so the first club of a name keeps the short address.
do $$
declare r record; v_base text; v_slug text; n int;
begin
  for r in select id, name from public.clubs where kind = 'CLUB' and slug is null order by created_at, id loop
    v_base := rtrim(public.slugify(r.name, 'club'), '-'); v_slug := v_base; n := 1;
    while exists (select 1 from public.clubs where slug = v_slug) loop n := n + 1; v_slug := v_base || '-' || n; end loop;
    update public.clubs set slug = v_slug where id = r.id;
  end loop;
  for r in select id, club_id, name from public.club_teams where slug is null order by created_at, id loop
    v_base := rtrim(public.slugify(r.name, 'equipe'), '-'); v_slug := v_base; n := 1;
    while exists (select 1 from public.club_teams where club_id = r.club_id and slug = v_slug) loop
      n := n + 1; v_slug := v_base || '-' || n;
    end loop;
    update public.club_teams set slug = v_slug where id = r.id;
  end loop;
end $$;

-- Anyone: an address read back. p_club is the slug or the id of a listed club; p_team (optional) the slug or the id of
-- one of its PUBLIC teams. { clubId, clubSlug, teamId, teamSlug } or NOT_FOUND (unknown, unlisted, team not public).
create function public.public_address(p_club text, p_team text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_club public.clubs%rowtype; v_team public.club_teams%rowtype;
  v_c text := lower(btrim(coalesce(p_club, ''))); v_t text := lower(btrim(coalesce(p_team, '')));
begin
  select * into v_club from public.clubs c where c.listed and c.kind = 'CLUB' and (c.slug = v_c or c.id::text = v_c);
  if v_club.id is null then raise exception 'NOT_FOUND'; end if;
  if v_t <> '' then
    select * into v_team from public.club_teams t
      where t.club_id = v_club.id and t.is_public and (t.slug = v_t or t.id::text = v_t);
    if v_team.id is null then raise exception 'NOT_FOUND'; end if;
  end if;
  return jsonb_build_object('clubId', v_club.id, 'clubSlug', v_club.slug, 'teamId', v_team.id, 'teamSlug', v_team.slug);
end $$;

-- Same as 013, with the slugs (club and teams) to build the address of the page.
create or replace function public.club_public_page(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_club public.clubs%rowtype; v_user uuid := public.current_account();
begin
  select * into v_club from public.clubs where id = p_club and listed and kind = 'CLUB';
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('clubId', v_club.id, 'slug', v_club.slug, 'name', v_club.name, 'city', v_club.city, 'teams', coalesce((
    select jsonb_agg(jsonb_build_object('id', t.id, 'slug', t.slug, 'name', t.name,
      'followed', v_user is not null and exists (select 1 from public.team_follows f where f.team_id = t.id and f.user_id = v_user),
      'live', (select jsonb_build_object('matchId', m.id, 'title', m.title, 'score', public.match_score(m.id))
               from public.matches m where m.team_id = t.id and m.status = 'LIVE' order by m.created_at desc limit 1))
      order by lower(t.name))
    from public.club_teams t where t.club_id = v_club.id and t.is_public), '[]'::jsonb));
end $$;

-- Same as 014, with the slug: the console shows the public address of the club.
create or replace function public.club_directory_settings(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_club public.clubs%rowtype;
begin
  if not (public.is_member(p_club, array['COACH', 'ADMIN']) or public.is_platform_admin()) then
    raise exception 'NOT_FOUND';
  end if;
  select * into v_club from public.clubs where id = p_club;
  if v_club.id is null then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('listed', v_club.listed, 'city', v_club.city, 'personal', v_club.kind = 'PERSONAL',
    'slug', v_club.slug);
end $$;

revoke execute on function public.slugify(text, text) from public, anon, authenticated;
revoke execute on function public.club_slug_trigger() from public, anon, authenticated;
revoke execute on function public.team_slug_trigger() from public, anon, authenticated;
revoke execute on function public.public_address(text, text) from public;
grant execute on function public.public_address(text, text) to anon, authenticated;
