-- 045: the main administrator of a club (UI-ADMIN-63, product owner 2026-12-27). Needs 001 to 044.
-- * A club has one main administrator (clubs.owner_id), the creator at first. He is one of the administrators; the
--   other administrators keep their rights. A club that already exists gets its creator when he is still an
--   administrator, else its oldest administrator.
-- * Only the main administrator transmits the responsibility, to another administrator of the Staff, who must accept
--   (one pending transfer per club, cancelled by either side). Nothing changes until it is accepted.
-- * The main administrator can neither be demoted nor removed, nor leave the club: he transmits first. Afterwards he
--   stays an administrator or leaves (leave_staff). Anyone of the Staff may leave; the last administrator cannot.
-- * A club whose main administrator deleted his account has none (owner_id null): an administrator claims it.
-- Additive: one column, one table, one trigger, five functions; set_member, remove_member and admin_club_members are
-- replaced with the same signature.

alter table public.clubs add column owner_id uuid references auth.users (id) on delete set null;
update public.clubs c set owner_id = coalesce(
  (select m.user_id from public.club_members m where m.club_id = c.id and m.role = 'ADMIN' and m.user_id = c.created_by),
  (select m.user_id from public.club_members m where m.club_id = c.id and m.role = 'ADMIN' order by m.created_at, m.user_id limit 1))
where c.kind = 'CLUB';

-- A club created, or a personal environment converted, takes its creator as main administrator.
create function public.clubs_set_owner() returns trigger language plpgsql as $$
begin
  if new.kind = 'CLUB' and new.owner_id is null then new.owner_id := new.created_by; end if;
  return new;
end $$;
create trigger clubs_set_owner before insert or update of kind on public.clubs
  for each row execute function public.clubs_set_owner();

create table public.club_owner_transfers (
  club_id uuid primary key references public.clubs (id) on delete cascade,
  from_user uuid not null,
  to_user uuid not null,
  created_at timestamptz not null default now(),
  foreign key (club_id, to_user) references public.club_members (club_id, user_id) on delete cascade
);
alter table public.club_owner_transfers enable row level security;
revoke all on public.club_owner_transfers from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------- transfer

-- The main administrator offers the responsibility to another administrator of the Staff.
create function public.propose_club_transfer(p_club uuid, p_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_account();
begin
  if v_me is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB' and owner_id = v_me) then raise exception 'NOT_FOUND'; end if;
  if p_to = v_me then raise exception 'INVALID_REQUEST'; end if;
  if not exists (select 1 from public.club_members where club_id = p_club and user_id = p_to and role = 'ADMIN') then
    raise exception 'INVALID_REQUEST';
  end if;
  insert into public.club_owner_transfers (club_id, from_user, to_user) values (p_club, v_me, p_to)
    on conflict (club_id) do update set from_user = excluded.from_user, to_user = excluded.to_user, created_at = now();
end $$;

-- The offer is withdrawn by the main administrator or declined by the person it was made to.
create function public.cancel_club_transfer(p_club uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_account();
begin
  if v_me is null then raise exception 'UNAUTHENTICATED'; end if;
  delete from public.club_owner_transfers where club_id = p_club and (from_user = v_me or to_user = v_me);
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

-- The person the offer was made to accepts: he becomes the main administrator, the former one stays an administrator.
create function public.accept_club_transfer(p_club uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_account();
begin
  if v_me is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists (select 1 from public.club_owner_transfers t join public.club_members m
                   on m.club_id = t.club_id and m.user_id = t.to_user and m.role = 'ADMIN'
                 where t.club_id = p_club and t.to_user = v_me) then raise exception 'NOT_FOUND'; end if;
  update public.clubs set owner_id = v_me where id = p_club;
  delete from public.club_owner_transfers where club_id = p_club;
end $$;

-- A club without main administrator (his account was deleted): an administrator takes the responsibility.
create function public.claim_club_owner(p_club uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_account();
begin
  if v_me is null then raise exception 'UNAUTHENTICATED'; end if;
  if not public.is_member(p_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  update public.clubs set owner_id = v_me where id = p_club and kind = 'CLUB' and owner_id is null;
  if not found then raise exception 'FORBIDDEN'; end if;
end $$;

-- A member of the Staff leaves the club. The main administrator transmits first; the last administrator stays.
create function public.leave_staff(p_club uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_account(); v_role text;
begin
  if v_me is null then raise exception 'UNAUTHENTICATED'; end if;
  select m.role into v_role from public.club_members m
    join public.clubs c on c.id = m.club_id and c.kind = 'CLUB'
    where m.club_id = p_club and m.user_id = v_me;
  if v_role is null then raise exception 'NOT_FOUND'; end if;
  if exists (select 1 from public.clubs where id = p_club and owner_id = v_me) then raise exception 'OWNER_MUST_TRANSFER'; end if;
  if v_role = 'ADMIN'
     and (select count(*) from public.club_members where club_id = p_club and role = 'ADMIN' and user_id <> v_me) = 0 then
    raise exception 'LAST_ADMIN';
  end if;
  delete from public.club_members where club_id = p_club and user_id = v_me;
end $$;

-- ---------------------------------------------------------------------------------------------- guards

create or replace function public.set_member(p_club uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then raise exception 'FORBIDDEN'; end if;
  if p_role not in ('ADMIN', 'COACH', 'SCORER') then raise exception 'INVALID_REQUEST'; end if;
  if p_role <> 'ADMIN'
     and (select count(*) from public.club_members where club_id = p_club and role = 'ADMIN' and user_id <> p_user) = 0 then
    raise exception 'LAST_ADMIN';
  end if;
  if p_role <> 'ADMIN' and exists (select 1 from public.clubs where id = p_club and owner_id = p_user) then
    raise exception 'OWNER_PROTECTED';
  end if;
  insert into public.club_members (club_id, user_id, role) values (p_club, p_user, p_role)
    on conflict (club_id, user_id) do update set role = excluded.role;
end $$;

create or replace function public.remove_member(p_club uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_club, array['ADMIN']) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then raise exception 'FORBIDDEN'; end if;
  if (select count(*) from public.club_members where club_id = p_club and role = 'ADMIN' and user_id <> p_user) = 0 then
    raise exception 'LAST_ADMIN';
  end if;
  if exists (select 1 from public.clubs where id = p_club and owner_id = p_user) then raise exception 'OWNER_PROTECTED'; end if;
  delete from public.club_members where club_id = p_club and user_id = p_user;
end $$;

-- ---------------------------------------------------------------------------------------------- list

-- Same list as 043, plus « owner » on each member, the main administrator and the pending transfer.
create or replace function public.admin_club_members(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := public.current_account();
begin
  if not (public.is_member(p_club, array['ADMIN']) or public.is_platform_admin()) then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.clubs where id = p_club and kind = 'CLUB') then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'email', u.email, 'role', m.role,
                                          'first_name', m.first_name, 'last_name', m.last_name,
                                          'since', m.created_at, 'me', m.user_id = v_me,
                                          'owner', m.user_id = (select c.owner_id from public.clubs c where c.id = p_club),
                                          'teams', (select coalesce(jsonb_agg(s.team_id order by t.name), '[]'::jsonb)
                                                    from public.club_staff_teams s
                                                    join public.club_teams t on t.id = s.team_id
                                                    where s.club_id = p_club and s.user_id = m.user_id))
                       order by case m.role when 'ADMIN' then 0 when 'COACH' then 1 else 2 end,
                                lower(coalesce(m.last_name, u.email)), lower(coalesce(m.first_name, '')))
      from public.club_members m join auth.users u on u.id = m.user_id
      where m.club_id = p_club), '[]'::jsonb),
    'invitations', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'role', i.role, 'first_name', i.first_name,
                                          'last_name', i.last_name, 'email', i.email, 'created_at', i.created_at,
                                          'expires_at', i.expires_at,
                                          'teams', to_jsonb(public.club_team_ids(p_club, i.team_ids)))
                       order by i.created_at desc)
      from public.club_invitations i
      where i.club_id = p_club and i.used_at is null and i.revoked_at is null and i.expires_at > now()), '[]'::jsonb),
    'owner_id', (select c.owner_id from public.clubs c where c.id = p_club),
    'transfer', (select jsonb_build_object('to', t.to_user, 'from', t.from_user, 'created_at', t.created_at,
                                           'to_me', t.to_user = v_me)
                 from public.club_owner_transfers t where t.club_id = p_club));
end $$;

-- ---------------------------------------------------------------------------------------------- grants

revoke execute on function public.propose_club_transfer(uuid, uuid), public.cancel_club_transfer(uuid),
  public.accept_club_transfer(uuid), public.claim_club_owner(uuid), public.leave_staff(uuid) from public, anon;
grant execute on function public.propose_club_transfer(uuid, uuid), public.cancel_club_transfer(uuid),
  public.accept_club_transfer(uuid), public.claim_club_owner(uuid), public.leave_staff(uuid) to authenticated;
