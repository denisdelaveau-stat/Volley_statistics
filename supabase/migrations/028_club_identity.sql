-- 028: the identity of a club, entered when the club is created from the console (docs/specs/UI-ADMIN.md, UI-ADMIN-30).
-- A club has a short name (already there), an optional full name, a city (already there, 013) and a web site address.
-- Additive: two columns of clubs and three functions; create_club and the rule of SYS-SHARE-36 stay as they are
-- (only an account with the right creates a club). A new club is NOT put in the public directory: the administrator
-- does it himself with the switch of the console.

alter table public.clubs add column full_name text
  check (full_name is null or char_length(full_name) between 1 and 160);
alter table public.clubs add column privacy_accepted_at timestamptz;   -- the administrator accepted the privacy policy when creating the club
alter table public.clubs add column website text
  check (website is null or (char_length(website) <= 200 and website ~ '^https?://[^[:space:]]+$'));

create function public.admin_create_club(p_name text, p_full_name text, p_city text, p_website text, p_accept_privacy boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := public.current_account(); v_club uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_full text := nullif(btrim(coalesce(p_full_name, '')), '');
  v_city text := nullif(btrim(coalesce(p_city, '')), '');
  v_web text := nullif(btrim(coalesce(p_website, '')), '');
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists (select 1 from public.profiles where id = v_user and can_create_club) then
    raise exception 'FORBIDDEN';
  end if;
  if p_accept_privacy is not true then raise exception 'PRIVACY_REQUIRED'; end if;
  if char_length(v_name) not between 1 and 120
     or char_length(coalesce(v_full, 'x')) > 160 or char_length(coalesce(v_city, 'x')) > 80
     or (v_web is not null and (char_length(v_web) > 200 or v_web !~ '^https?://[^[:space:]]+$')) then
    raise exception 'INVALID_REQUEST';
  end if;
  insert into public.clubs (kind, name, created_by, full_name, city, website, privacy_accepted_at)
  values ('CLUB', v_name, v_user, v_full, v_city, v_web, now()) returning id into v_club;
  insert into public.club_members (club_id, user_id, role) values (v_club, v_user, 'ADMIN');
  return v_club;
end $$;

create function public.club_identity(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  return (select jsonb_build_object('fullName', c.full_name, 'website', c.website)
          from public.clubs c where c.id = p_club and c.kind = 'CLUB');
end $$;

create function public.admin_set_club_identity(p_club uuid, p_full_name text, p_website text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_full text := nullif(btrim(coalesce(p_full_name, '')), '');
  v_web text := nullif(btrim(coalesce(p_website, '')), '');
begin
  if not public.can_manage_club(p_club)
     or not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then
    raise exception 'NOT_FOUND';
  end if;
  if char_length(coalesce(v_full, 'x')) > 160
     or (v_web is not null and (char_length(v_web) > 200 or v_web !~ '^https?://[^[:space:]]+$')) then
    raise exception 'INVALID_REQUEST';
  end if;
  update public.clubs set full_name = v_full, website = v_web where id = p_club;
end $$;

revoke execute on function public.admin_create_club(text, text, text, text, boolean) from public, anon;
revoke execute on function public.club_identity(uuid) from public, anon;
revoke execute on function public.admin_set_club_identity(uuid, text, text) from public, anon;
grant execute on function public.admin_create_club(text, text, text, text, boolean) to authenticated;
grant execute on function public.club_identity(uuid) to authenticated;
grant execute on function public.admin_set_club_identity(uuid, text, text) to authenticated;
