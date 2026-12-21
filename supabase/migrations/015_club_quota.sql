-- 015: storage quota per club (TO_DO/RELEASE-1.0.md §2, SYS-SHARE-27; decided by the product owner on 2026-12-21).
-- A club keeps at most match_quota matches on the server (200 by default, about 1 MB each). A new match beyond it is
-- refused (QUOTA_REACHED); a match that already exists is never refused, so a match in progress is never cut and
-- create_match stays safe to call again. The platform administrator can raise or lower the quota of one club.
-- Additive: one column, one new function, create_match replaced with the same signature.

alter table public.clubs add column match_quota integer not null default 200 check (match_quota between 1 and 100000);

-- What the New Match screen shows (UI-WIZARD): the matches of the club on the server and its quota.
-- Members of the club and the platform administrator only; anyone else gets NOT_FOUND.
create function public.club_storage(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_quota integer;
begin
  if not (public.is_member(p_club) or public.is_platform_admin()) then raise exception 'NOT_FOUND'; end if;
  select match_quota into v_quota from public.clubs where id = p_club;
  return jsonb_build_object(
    'used', (select count(*) from public.matches where club_id = p_club),
    'quota', v_quota);
end $$;

create or replace function public.create_match(p_id uuid, p_club uuid, p_title text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_quota integer;
begin
  if not public.is_member(p_club, array['COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  if exists (select 1 from public.matches where id = p_id) then
    -- Already created (a second call from the same device): the unique key answers, as before.
    insert into public.matches (id, club_id, owner_id, title) values (p_id, p_club, public.current_account(), p_title);
  end if;
  select match_quota into v_quota from public.clubs where id = p_club for update;  -- one creation at a time per club
  if (select count(*) from public.matches where club_id = p_club) >= v_quota then
    raise exception 'QUOTA_REACHED' using detail = 'quota ' || v_quota;
  end if;
  insert into public.matches (id, club_id, owner_id, title) values (p_id, p_club, public.current_account(), p_title);
  return p_id;
end $$;

-- Platform administrator only (admin console).
create function public.admin_set_club_quota(p_club uuid, p_quota integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'FORBIDDEN'; end if;
  update public.clubs set match_quota = p_quota where id = p_club;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

revoke execute on function public.club_storage(uuid) from public, anon;
revoke execute on function public.admin_set_club_quota(uuid, integer) from public, anon;
grant execute on function public.club_storage(uuid) to authenticated;
grant execute on function public.admin_set_club_quota(uuid, integer) to authenticated;
