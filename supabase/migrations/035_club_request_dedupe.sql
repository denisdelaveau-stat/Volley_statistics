-- 035: a person who asks several times for the same club gets one club, not one per request.
-- The requests of an address that wait for its proof (034) each used to create a club when the address was confirmed;
-- three requests « AS Biot Volley / Biot » gave three clubs of the same name. Now a request whose name and city
-- (case ignored) match a club that the account created already is attached to that club.

create or replace function public.attach_club_requests(p_user uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_club uuid;
begin
  for r in select * from public.club_requests
           where attached_at is null and state in ('PENDING', 'APPROVED') and lower(email) = lower(p_email)
           order by created_at for update loop
    v_club := r.club_id;
    if v_club is null then
      select c.id into v_club from public.clubs c
       where c.kind = 'CLUB' and c.created_by = p_user and c.suspended_at is null
         and lower(btrim(c.name)) = lower(btrim(r.name)) and lower(btrim(coalesce(c.city, ''))) = lower(btrim(r.city))
       order by c.created_at limit 1;
    end if;
    if v_club is null then
      insert into public.clubs (kind, name, created_by, city) values ('CLUB', r.name, p_user, r.city) returning id into v_club;
    end if;
    insert into public.club_members (club_id, user_id, role) values (v_club, p_user, 'ADMIN') on conflict do nothing;
    update public.club_requests set state = 'APPROVED', club_id = v_club, decided_at = coalesce(decided_at, now()),
      attached_at = now() where id = r.id;
  end loop;
end $$;
