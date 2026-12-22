-- 019: club logo, team photo and player photo for the MVP card (UI-COACH-MVP M4b, UI-ADMIN; decided by the product owner
-- on 2026-12-22: set in the web console, variant A, stored on the server).
-- The files live in the PRIVATE storage bucket « club-media », under a folder named after the club:
--   <club id>/logo.png, <club id>/team-<team id>.<ext>, <club id>/player-<player id>.<ext>
-- Members of the club read them (the app draws the card); only an administrator of the club (or of the platform) writes.
-- Never public: no public URL, no read by a supporter or a share link. A photo of a player or a team needs the consent
-- (its date is kept); removing the path removes the consent, and the console deletes the file.
-- Additive: columns, one bucket with its policies, three functions, admin_club replaced with the same signature.

alter table public.clubs add column logo_path text check (logo_path is null or char_length(logo_path) <= 200);
alter table public.club_teams
  add column photo_path text check (photo_path is null or char_length(photo_path) <= 200),
  add column photo_consent_at timestamptz;
alter table public.players
  add column photo_path text check (photo_path is null or char_length(photo_path) <= 200),
  add column photo_consent_at timestamptz;

-- ---------------------------------------------------------------------------------------------- bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-media', 'club-media', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- The club of a file: the first folder of its name, as a uuid (null when it is not one).
create function public.media_club(p_name text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return split_part(p_name, '/', 1)::uuid;
exception when others then
  return null;
end $$;

create policy club_media_read on storage.objects for select to authenticated
  using (bucket_id = 'club-media' and (public.is_member(public.media_club(name)) or public.is_platform_admin()));
create policy club_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'club-media' and public.can_manage_club(public.media_club(name)));
create policy club_media_update on storage.objects for update to authenticated
  using (bucket_id = 'club-media' and public.can_manage_club(public.media_club(name)))
  with check (bucket_id = 'club-media' and public.can_manage_club(public.media_club(name)));
create policy club_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'club-media' and public.can_manage_club(public.media_club(name)));

-- ---------------------------------------------------------------------------------------------- writing
-- Sets or clears the file of a club (CLUB), a team (TEAM) or a player (PLAYER). The path must sit in the folder of the
-- club of the target; a photo (TEAM, PLAYER) needs p_consent. Returns the previous path, so the console can delete the
-- file it replaces.
create function public.admin_set_media(p_kind text, p_id uuid, p_path text, p_consent boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_old text;
begin
  if p_kind = 'CLUB' then
    select id, logo_path into v_club, v_old from public.clubs where id = p_id and kind = 'CLUB';
  elsif p_kind = 'TEAM' then
    select club_id, photo_path into v_club, v_old from public.club_teams where id = p_id;
  elsif p_kind = 'PLAYER' then
    select club_id, photo_path into v_club, v_old from public.players where id = p_id;
  else
    raise exception 'INVALID_REQUEST';
  end if;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  if p_path is not null and (public.media_club(p_path) is distinct from v_club or p_path like '%..%') then
    raise exception 'INVALID_REQUEST';
  end if;
  if p_path is not null and p_kind <> 'CLUB' and not coalesce(p_consent, false) then raise exception 'CONSENT_NEEDED'; end if;
  if p_kind = 'CLUB' then
    update public.clubs set logo_path = p_path where id = p_id;
  elsif p_kind = 'TEAM' then
    update public.club_teams set photo_path = p_path, photo_consent_at = case when p_path is null then null else now() end
    where id = p_id;
  else
    update public.players set photo_path = p_path, photo_consent_at = case when p_path is null then null else now() end
    where id = p_id;
  end if;
  return v_old;
end $$;

-- ---------------------------------------------------------------------------------------------- reading
-- The console: admin_club of 008 with the media of the club, its teams and its players.
create or replace function public.admin_club(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_name text; v_logo text;
begin
  select name, logo_path into v_name, v_logo from public.clubs where id = p_club and kind = 'CLUB';
  if v_name is null or not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'club', jsonb_build_object('id', p_club, 'name', v_name, 'logo_path', v_logo),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'photo_path', t.photo_path,
                'photo_consent_at', t.photo_consent_at) order by t.name), '[]'::jsonb)
              from public.club_teams t where t.club_id = p_club),
    'players', (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', p.id, 'name', p.name, 'photo_path', p.photo_path, 'photo_consent_at', p.photo_consent_at,
                  'memberships', (select coalesce(jsonb_agg(jsonb_build_object('team_id', m.team_id, 'position', m.position, 'number', m.number) order by m.number), '[]'::jsonb)
                                  from public.team_memberships m where m.player_id = p.id)
                ) order by p.name), '[]'::jsonb)
                from public.players p where p.club_id = p_club));
end $$;

-- The app (coach, scorer, admin of the club): the media of one team of the club, found by its name as in the match
-- (the team name is unique in a club), with the photo of each player by his number in that team. No player name.
create function public.team_media(p_club uuid, p_team_name text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_team uuid; v_photo text;
begin
  if not (public.is_member(p_club) or public.is_platform_admin()) then raise exception 'NOT_FOUND'; end if;
  select id, photo_path into v_team, v_photo from public.club_teams where club_id = p_club and name = p_team_name;
  return jsonb_build_object(
    'logo', (select logo_path from public.clubs where id = p_club),
    'team', v_photo,
    'players', (select coalesce(jsonb_object_agg(m.number::text, p.photo_path), '{}'::jsonb)
                from public.team_memberships m join public.players p on p.id = m.player_id
                where m.team_id = v_team and p.photo_path is not null));
end $$;

revoke execute on function public.media_club(text) from public, anon;
revoke execute on function public.admin_set_media(text, uuid, text, boolean) from public, anon;
revoke execute on function public.team_media(uuid, text) from public, anon;
grant execute on function public.media_club(text) to authenticated;
grant execute on function public.admin_set_media(text, uuid, text, boolean) to authenticated;
grant execute on function public.team_media(uuid, text) to authenticated;
