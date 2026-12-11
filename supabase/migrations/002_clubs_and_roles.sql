-- VolleyLive -- 002 clubs and roles (slice B). Applied to the throw-away project volleylive-test on 2026-12-11. Needs 001_core.sql.
-- The platform administrator grants the right to create a club (SYS-SHARE-36); the club admin manages members.
-- Roles ADMIN, COACH and SCORER are already enforced by the policies and functions of 001.
-- Members join by an invitation link (SYS-SHARE-37): single use, 7 days, role COACH or SCORER.

create table public.club_invitations (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  role text not null check (role in ('COACH', 'SCORER')),
  token_hash text not null unique,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users (id),
  used_at timestamptz,
  revoked_at timestamptz
);
alter table public.club_invitations enable row level security;
create policy club_invitations_select on public.club_invitations for select to authenticated
  using (public.is_member(club_id, array['ADMIN']));
revoke all on public.club_invitations from anon, authenticated;
grant select (id, club_id, role, created_by, created_at, expires_at, used_by, used_at, revoked_at)
  on public.club_invitations to authenticated;


-- The platform administrator grants or withdraws the right to create a club (SYS-SHARE-36).
create function public.grant_club_creation(p_user uuid, p_allowed boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.platform_admins where user_id = public.current_account()) then
    raise exception 'FORBIDDEN';
  end if;
  update public.profiles set can_create_club = p_allowed where id = p_user;
end $$;

create function public.create_club(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_club uuid;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists (select 1 from public.profiles where id = v_user and can_create_club) then
    raise exception 'FORBIDDEN';
  end if;
  insert into public.clubs (kind, name, created_by) values ('CLUB', p_name, v_user) returning id into v_club;
  insert into public.club_members (club_id, user_id, role) values (v_club, v_user, 'ADMIN');
  return v_club;
end $$;

-- An individual profile becomes a club: explicit, never turned back (SYS-SHARE-35).
create function public.convert_personal_club() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_club uuid;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists (select 1 from public.profiles where id = v_user and can_create_club) then
    raise exception 'FORBIDDEN';
  end if;
  update public.clubs set kind = 'CLUB' where created_by = v_user and kind = 'PERSONAL' returning id into v_club;
  if v_club is null then raise exception 'NOT_FOUND'; end if;
  return v_club;
end $$;

-- The club admin adds a member or changes a role. A personal environment has no members until converted.
create function public.set_member(p_club uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then raise exception 'FORBIDDEN'; end if;
  if p_role not in ('ADMIN', 'COACH', 'SCORER') then raise exception 'INVALID_REQUEST'; end if;
  if p_role <> 'ADMIN'
     and (select count(*) from public.club_members where club_id = p_club and role = 'ADMIN' and user_id <> p_user) = 0 then
    raise exception 'LAST_ADMIN';
  end if;
  insert into public.club_members (club_id, user_id, role) values (p_club, p_user, p_role)
    on conflict (club_id, user_id) do update set role = excluded.role;
end $$;

create function public.remove_member(p_club uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then raise exception 'FORBIDDEN'; end if;
  if (select count(*) from public.club_members where club_id = p_club and role = 'ADMIN' and user_id <> p_user) = 0 then
    raise exception 'LAST_ADMIN';
  end if;
  delete from public.club_members where club_id = p_club and user_id = p_user;
end $$;

create function public.create_invitation(p_club uuid, p_role text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text;
begin
  if not public.is_member(p_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then raise exception 'FORBIDDEN'; end if;
  if p_role not in ('COACH', 'SCORER') then raise exception 'INVALID_REQUEST'; end if;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.club_invitations (club_id, role, token_hash, created_by)
    values (p_club, p_role, public.token_hash(v_token), public.current_account());
  return v_token;
end $$;

create function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_inv public.club_invitations%rowtype;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_inv from public.club_invitations
    where token_hash = public.token_hash(coalesce(p_token, '')) and used_at is null and revoked_at is null
      and expires_at > now() for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  insert into public.club_members (club_id, user_id, role) values (v_inv.club_id, v_user, v_inv.role)
    on conflict (club_id, user_id) do nothing;                    -- never downgrades an existing member
  update public.club_invitations set used_by = v_user, used_at = now() where id = v_inv.id;
  return v_inv.club_id;
end $$;

create function public.revoke_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid;
begin
  select club_id into v_club from public.club_invitations where id = p_id;
  if v_club is null or not public.is_member(v_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  update public.club_invitations set revoked_at = now() where id = p_id and used_at is null and revoked_at is null;
end $$;

grant execute on function public.grant_club_creation(uuid, boolean) to authenticated;
grant execute on function public.create_club(text) to authenticated;
grant execute on function public.convert_personal_club() to authenticated;
grant execute on function public.set_member(uuid, uuid, text) to authenticated;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
grant execute on function public.create_invitation(uuid, text) to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
grant execute on function public.revoke_invitation(uuid) to authenticated;
