-- 029: request to create a club (Backlog/CLUB-REQUEST.md; UI-ADMIN-31, UI-SITE).
-- A manager asks for a club from the public page (name, city, e-mail, acceptance of the privacy policy). The platform
-- administrator approves or refuses in the console. An approved request creates the club and the account that
-- confirmed THAT e-mail becomes its ADMIN: at once when the account exists, otherwise when it confirms its e-mail (a
-- trigger on auth.users). No service key anywhere; the table has no grant: everything goes through functions.

create table public.club_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  city text not null check (char_length(city) between 1 and 80),
  email text not null check (char_length(email) <= 200 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  privacy_accepted_at timestamptz not null default now(),
  state text not null default 'PENDING' check (state in ('PENDING', 'APPROVED', 'REFUSED')),
  refusal_reason text check (refusal_reason is null or char_length(refusal_reason) <= 300),
  club_id uuid references public.clubs (id) on delete set null,
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  attached_at timestamptz,                 -- the administrator of the club is linked to his account
  created_at timestamptz not null default now()
);
create index club_requests_email on public.club_requests (lower(email), created_at);
alter table public.club_requests enable row level security;      -- no policy: unreadable by clients

-- Public: no account needed. A robot filling the hidden field gets the same answer and nothing is stored.
create function public.request_club(p_name text, p_city text, p_email text, p_accept boolean, p_trap text default '')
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
     or (select count(*) from public.club_requests where lower(email) = v_mail and created_at > now() - interval '1 day') >= 3 then
    raise exception 'TOO_MANY';
  end if;
  insert into public.club_requests (name, city, email) values (v_name, v_city, v_mail);
end $$;

create function public.admin_club_requests() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'NOT_FOUND'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'name', r.name, 'city', r.city, 'email', r.email, 'state', r.state, 'createdAt', r.created_at,
      'decidedAt', r.decided_at, 'reason', r.refusal_reason, 'clubId', r.club_id, 'attached', r.attached_at is not null)
      order by r.created_at desc) from public.club_requests r), '[]'::jsonb);
end $$;

-- The account that confirmed the e-mail of an approved request becomes the ADMIN of its club.
create function public.attach_club_requests(p_user uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select id, club_id from public.club_requests
           where state = 'APPROVED' and attached_at is null and club_id is not null and lower(email) = lower(p_email) loop
    insert into public.club_members (club_id, user_id, role) values (r.club_id, p_user, 'ADMIN') on conflict do nothing;
    update public.club_requests set attached_at = now() where id = r.id;
  end loop;
end $$;

create function public.admin_decide_club_request(p_id uuid, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_account(); r public.club_requests; v_club uuid; v_user uuid;
begin
  if not public.is_platform_admin() then raise exception 'NOT_FOUND'; end if;
  select * into r from public.club_requests where id = p_id for update;
  if r.id is null or r.state <> 'PENDING' then raise exception 'NOT_FOUND'; end if;
  if p_approve then
    insert into public.clubs (kind, name, created_by, city) values ('CLUB', r.name, v_me, r.city) returning id into v_club;
    update public.club_requests set state = 'APPROVED', club_id = v_club, decided_by = v_me, decided_at = now() where id = p_id;
    select id into v_user from auth.users where lower(email) = lower(r.email) and email_confirmed_at is not null limit 1;
    if v_user is not null then perform public.attach_club_requests(v_user, r.email); end if;
  else
    if char_length(coalesce(p_reason, '')) > 300 then raise exception 'INVALID_REQUEST'; end if;
    update public.club_requests set state = 'REFUSED', refusal_reason = nullif(btrim(coalesce(p_reason, '')), ''),
      decided_by = v_me, decided_at = now() where id = p_id;
  end if;
end $$;

create function public.club_requests_on_confirm() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.attach_club_requests(new.id, new.email);
  return new;
end $$;
create trigger club_requests_attach after insert or update of email_confirmed_at on auth.users
  for each row when (new.email_confirmed_at is not null) execute function public.club_requests_on_confirm();

revoke execute on function public.request_club(text, text, text, boolean, text) from public;
revoke execute on function public.admin_club_requests() from public, anon;
revoke execute on function public.admin_decide_club_request(uuid, boolean, text) from public, anon;
revoke execute on function public.attach_club_requests(uuid, text) from public, anon, authenticated;
revoke execute on function public.club_requests_on_confirm() from public, anon, authenticated;
grant execute on function public.request_club(text, text, text, boolean, text) to anon, authenticated;
grant execute on function public.admin_club_requests() to authenticated;
grant execute on function public.admin_decide_club_request(uuid, boolean, text) to authenticated;
