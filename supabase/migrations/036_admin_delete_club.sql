-- 036: the platform administrator deletes a SUSPENDED club for good (UI-ADMIN-41).
-- Only a suspended club of kind CLUB can be deleted (the suspension is the first, reversible step); its teams, players,
-- memberships, members, matches, links and invitations go with it (every foreign key to clubs cascades); a club request
-- that created it only forgets it (club_id set null). Files in the storage bucket (logo, photos) are not removed here.

create function public.admin_delete_club(p_club uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_susp timestamptz; v_kind text;
begin
  if not public.is_platform_admin() then raise exception 'NOT_FOUND'; end if;
  select kind, suspended_at into v_kind, v_susp from public.clubs where id = p_club;
  if v_kind is null or v_kind <> 'CLUB' then raise exception 'NOT_FOUND'; end if;
  if v_susp is null then raise exception 'NOT_SUSPENDED'; end if;
  delete from public.clubs where id = p_club;
end $$;

revoke execute on function public.admin_delete_club(uuid) from public, anon;
grant execute on function public.admin_delete_club(uuid) to authenticated;
