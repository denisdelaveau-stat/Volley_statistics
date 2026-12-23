-- 030: licence number of a player (UI-ADMIN-32). Entered and read by the administrators of the club only: it never
-- appears in a public function, in a card or in a share (no public function names this column).
-- Additive: one column of players and two functions.

alter table public.players add column licence_number text
  check (licence_number is null or licence_number ~ '^[A-Za-z0-9][A-Za-z0-9 ./-]{0,29}$');

create function public.admin_set_player_licence(p_player uuid, p_licence text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_lic text := nullif(btrim(coalesce(p_licence, '')), '');
begin
  select club_id into v_club from public.players where id = p_player;
  if v_club is null or not public.can_manage_club(v_club) then raise exception 'NOT_FOUND'; end if;
  if v_lic is not null and v_lic !~ '^[A-Za-z0-9][A-Za-z0-9 ./-]{0,29}$' then raise exception 'INVALID_REQUEST'; end if;
  update public.players set licence_number = v_lic where id = p_player;
end $$;

-- { "<player id>": "<licence>" } for the players of the club that have one.
create function public.player_licences(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  return coalesce((select jsonb_object_agg(p.id::text, p.licence_number)
                   from public.players p where p.club_id = p_club and p.licence_number is not null), '{}'::jsonb);
end $$;

revoke execute on function public.admin_set_player_licence(uuid, text) from public, anon;
revoke execute on function public.player_licences(uuid) from public, anon;
grant execute on function public.admin_set_player_licence(uuid, text) to authenticated;
grant execute on function public.player_licences(uuid) to authenticated;
