-- 034: automatic registration of a club (UI-ADMIN-31 revised, variant B of 2026-12-24).
-- The platform administrator no longer validates a request. The request (029) stays PENDING = « waiting for the proof of
-- the e-mail ». The person receives a sign-in link; the first sign-in with THAT e-mail (a new account confirming its
-- address, or an existing account signing in again) creates the club and makes the account its ADMIN, at once. Nothing
-- exists before that proof, so nobody can create or take a club in the name of someone else's address.
-- A club is never public by itself: it is in the directory only when its ADMIN turns it on (013). The platform
-- administrator can suspend a club (hidden from every public page, cannot be listed again until restored), and a club
-- cannot be listed under the name and city of a club already listed.

alter table public.clubs add column suspended_at timestamptz;

-- A daily cap on top of the limits of 029 (200 requests an hour, 3 a day per e-mail).
create or replace function public.request_club(p_name text, p_city text, p_email text, p_accept boolean, p_trap text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(coalesce(p_name, '')); v_city text := btrim(coalesce(p_city, ''));
  v_mail text := lower(btrim(coalesce(p_email, '')));
begin
  if p_accept is not true then raise exception 'PRIVACY_REQUIRED'; end if;
  if coalesce(p_trap, '') <> '' then return; end if;
  if char_length(v_name) not between 1 and 120 or char_length(v_city) not between 1 and 80
     or char_length(v_mail) > 200 or v_mail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'INVALID_REQUEST';
  end if;
  if (select count(*) from public.club_requests where created_at > now() - interval '1 hour') >= 200
     or (select count(*) from public.club_requests where created_at > now() - interval '1 day') >= 1000
     or (select count(*) from public.club_requests where lower(email) = v_mail and created_at > now() - interval '1 day') >= 3 then
    raise exception 'TOO_MANY';
  end if;
  insert into public.club_requests (name, city, email) values (v_name, v_city, v_mail);
end $$;

-- The proof of the e-mail was given: every request of that address that waits (or was approved by hand and not linked
-- yet) gets its club, and the account becomes its ADMIN.
create or replace function public.attach_club_requests(p_user uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_club uuid;
begin
  for r in select * from public.club_requests
           where attached_at is null and state in ('PENDING', 'APPROVED') and lower(email) = lower(p_email)
           order by created_at for update loop
    v_club := r.club_id;
    if v_club is null then
      insert into public.clubs (kind, name, created_by, city) values ('CLUB', r.name, p_user, r.city) returning id into v_club;
    end if;
    insert into public.club_members (club_id, user_id, role) values (v_club, p_user, 'ADMIN') on conflict do nothing;
    update public.club_requests set state = 'APPROVED', club_id = v_club, decided_at = coalesce(decided_at, now()),
      attached_at = now() where id = r.id;
  end loop;
end $$;

-- The first sign-in counts as well as the confirmation of a new address.
drop trigger club_requests_attach on auth.users;
create trigger club_requests_attach after insert or update of email_confirmed_at, last_sign_in_at on auth.users
  for each row when (new.email_confirmed_at is not null) execute function public.club_requests_on_confirm();

-- Suspension of a club: platform administrator only. A suspended club leaves every public page (they all read « listed »).
create function public.admin_suspend_club(p_club uuid, p_suspend boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'NOT_FOUND'; end if;
  update public.clubs
     set suspended_at = case when coalesce(p_suspend, false) then now() else null end,
         listed = case when coalesce(p_suspend, false) then false else listed end
   where id = p_club and kind = 'CLUB';
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

create or replace function public.set_club_directory(p_club uuid, p_listed boolean, p_city text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_city text := nullif(btrim(coalesce(p_city, '')), ''); v_kind text; v_name text; v_susp timestamptz;
begin
  if not public.can_manage_club(p_club) then raise exception 'NOT_FOUND'; end if;
  select kind, name, suspended_at into v_kind, v_name, v_susp from public.clubs where id = p_club;
  if v_kind is null then raise exception 'NOT_FOUND'; end if;
  if coalesce(p_listed, false) and v_kind = 'PERSONAL' then raise exception 'PERSONAL'; end if;
  if coalesce(p_listed, false) and v_susp is not null then raise exception 'SUSPENDED'; end if;
  if coalesce(p_listed, false) and v_city is null then raise exception 'CITY_NEEDED'; end if;
  if v_city is not null and length(v_city) > 80 then raise exception 'INVALID_REQUEST'; end if;
  if coalesce(p_listed, false) and exists (
       select 1 from public.clubs o where o.id <> p_club and o.listed and o.kind = 'CLUB'
         and lower(o.name) = lower(v_name) and lower(coalesce(o.city, '')) = lower(v_city)) then
    raise exception 'CLUB_NAME_TAKEN';
  end if;
  update public.clubs set listed = coalesce(p_listed, false), city = v_city where id = p_club;
end $$;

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
    'slug', v_club.slug, 'suspended', v_club.suspended_at is not null);
end $$;

revoke execute on function public.admin_suspend_club(uuid, boolean) from public, anon;
grant execute on function public.admin_suspend_club(uuid, boolean) to authenticated;
