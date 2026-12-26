-- 041: no photo of a player or a team anywhere (product owner 2026-12-26: « plus de photo du tout dans tout le site,
-- juste les logos des clubs »). Needs 019. The logo of the club stays (console, MVP card).
-- * admin_set_media takes the logo of the club only: a photo of a team or a player is refused (NO_PHOTO).
-- * team_media gives the logo only: the MVP card draws no photo.
-- * The photos already recorded are forgotten (path and consent cleared). Their files stay in the bucket « club-media »
--   until they are removed by hand in the Storage page of the dashboard (files named <club>/team-… and <club>/player-…):
--   the database cannot delete files of the bucket itself. This query lists them:
--     select name from storage.objects where bucket_id = 'club-media' and name ~ '/(team|player)-';

update public.club_teams set photo_path = null, photo_consent_at = null where photo_path is not null or photo_consent_at is not null;
update public.players set photo_path = null, photo_consent_at = null where photo_path is not null or photo_consent_at is not null;

create or replace function public.admin_set_media(p_kind text, p_id uuid, p_path text, p_consent boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_old text;
begin
  if p_kind in ('TEAM', 'PLAYER') then raise exception 'NO_PHOTO'; end if;
  if p_kind is distinct from 'CLUB' then raise exception 'INVALID_REQUEST'; end if;
  select id, logo_path into v_club, v_old from public.clubs where id = p_id and kind = 'CLUB';
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  if p_path is not null and (public.media_club(p_path) is distinct from v_club or p_path like '%..%') then
    raise exception 'INVALID_REQUEST';
  end if;
  update public.clubs set logo_path = p_path where id = p_id;
  return v_old;
end $$;

-- The app (coach, scorer, admin of the club): the logo of the club for the MVP card; no photo any more ('team' null,
-- 'players' empty, kept in the answer for the copies of the app still in use).
create or replace function public.team_media(p_club uuid, p_team_name text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_member(p_club) or public.is_platform_admin()) then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('logo', (select logo_path from public.clubs where id = p_club), 'team', null,
                            'players', '{}'::jsonb);
end $$;
