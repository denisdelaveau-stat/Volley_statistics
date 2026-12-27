-- pgTAP: migration 041: no photo of a team or a player is left or can be set again; the club logo stays (the logo and
-- the answers of team_media are checked in 019_club_media.test.sql).
begin;
select plan(4);

select is((select count(*)::int from public.club_teams where photo_path is not null or photo_consent_at is not null), 0,
  'no team keeps a photo or a photo consent');
select is((select count(*)::int from public.players where photo_path is not null or photo_consent_at is not null), 0,
  'no player keeps a photo or a photo consent');
select is((select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace
  and prosrc ~* 'set\s+photo_path'), 0, 'no server function writes a photo path any more');
select throws_ok(format('select public.admin_set_media(%L, %L, %L, true)', 'PLAYER', gen_random_uuid(), 'x/player-1.png'),
  'P0001', 'NO_PHOTO', 'a photo is refused before anything is looked up');

select * from finish();
rollback;
