-- 010: privacy for release 1.0 (TO_DO/PRIVACY-REVIEW.md, decisions of 2026-12-17).
-- 1. Public readers (match link, club link, supporter) receive a player by number and FIRST NAME only: in what
--    public_events sends, every player name of a roster (keys « roster » and « players ») and the name of
--    PLAYER_REGISTERED become their first word. The staff of the club still reads the full names (match_events).
-- 2. An account can delete itself (GDPR): delete_my_account().
--      * its personal environment is erased with its matches;
--      * matches it owns in a real club stay with the club: ownership goes to another ADMIN of the club (or to nobody
--        when the club has none);
--      * the last ADMIN of a real club that has other members is refused (LAST_ADMIN): name another admin first;
--        a real club with no other member is erased with it;
--      * what it created stays with its club (share links, invitations: author set to null); its profile, memberships,
--        subscriptions, follows and notification devices go with the account.
--    account_deletion_preview() says what will happen, for the confirmation screen.
-- Additive: author columns become nullable (on delete set null), one internal function, public_events replaced
-- (same signature), three new functions.

-- ---------------------------------------------------------------------------------------------- 1. names in public
-- « Sam Delaveau » → « Sam »; an empty or missing name stays as it is.
create function public.first_name(p text) returns text
language sql immutable set search_path = '' as $$
  select case when p is null or btrim(p) = '' then p else split_part(regexp_replace(btrim(p), '\s+', ' ', 'g'), ' ', 1) end
$$;

-- Every object of an array under « roster » or « players », at any depth, keeps the first word of its « name ».
create function public.public_names(p jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v_out jsonb; v_key text; v_val jsonb;
begin
  if jsonb_typeof(p) = 'object' then
    v_out := '{}'::jsonb;
    for v_key, v_val in select * from jsonb_each(p) loop
      if v_key in ('roster', 'players') and jsonb_typeof(v_val) = 'array' then
        v_val := coalesce((
          select jsonb_agg(case when jsonb_typeof(x) = 'object' and jsonb_typeof(x -> 'name') = 'string'
                                then public.public_names(x) || jsonb_build_object('name', public.first_name(x ->> 'name'))
                                else public.public_names(x) end order by n)
          from jsonb_array_elements(v_val) with ordinality as t(x, n)), '[]'::jsonb);
      else
        v_val := public.public_names(v_val);
      end if;
      v_out := v_out || jsonb_build_object(v_key, v_val);
    end loop;
    return v_out;
  elsif jsonb_typeof(p) = 'array' then
    return coalesce((select jsonb_agg(public.public_names(x) order by n) from jsonb_array_elements(p) with ordinality as t(x, n)), '[]'::jsonb);
  end if;
  return p;
end $$;

create or replace function public.public_events(p_match_id uuid, p_after bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'server_sequence', e.server_sequence, 'event_type', e.event_type, 'event_id', e.event_id,
      'occurred_at', e.occurred_at,
      'payload', case
        when e.event_type = 'PLAYER_REGISTERED' and jsonb_typeof(e.payload -> 'name') = 'string'
          then public.public_names(public.strip_private(e.payload)) || jsonb_build_object('name', public.first_name(e.payload ->> 'name'))
        else public.public_names(public.strip_private(e.payload)) end) order by e.server_sequence), '[]'::jsonb)
  from public.match_events e where e.match_id = p_match_id and e.server_sequence > coalesce(p_after, 0)
$$;

-- ---------------------------------------------------------------------------------------------- 2. deleting an account
alter table public.clubs alter column created_by drop not null;
alter table public.clubs drop constraint clubs_created_by_fkey,
  add constraint clubs_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
alter table public.matches alter column owner_id drop not null;
alter table public.matches drop constraint matches_owner_id_fkey,
  add constraint matches_owner_id_fkey foreign key (owner_id) references auth.users (id) on delete set null;
alter table public.share_links alter column created_by drop not null;
alter table public.share_links drop constraint share_links_created_by_fkey,
  add constraint share_links_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
alter table public.club_invitations alter column created_by drop not null;
alter table public.club_invitations drop constraint club_invitations_created_by_fkey,
  add constraint club_invitations_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
alter table public.club_invitations drop constraint club_invitations_used_by_fkey,
  add constraint club_invitations_used_by_fkey foreign key (used_by) references auth.users (id) on delete set null;

-- The clubs the account would erase, keep or block, and its matches erased or handed over.
create function public.account_deletion_preview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := public.current_account();
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  return jsonb_build_object(
    -- real clubs where it is the only ADMIN while other members remain: deletion refused
    'blockingClubs', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name)
      from public.clubs c join public.club_members me on me.club_id = c.id and me.user_id = v_user and me.role = 'ADMIN'
      where c.kind = 'CLUB'
        and not exists (select 1 from public.club_members a where a.club_id = c.id and a.role = 'ADMIN' and a.user_id <> v_user)
        and exists (select 1 from public.club_members o where o.club_id = c.id and o.user_id <> v_user)), '[]'::jsonb),
    -- its personal environment, and real clubs where it is the only member: erased with their matches
    'erasedMatches', (
      select count(*) from public.matches m join public.clubs c on c.id = m.club_id
      where (c.kind = 'PERSONAL' and c.created_by = v_user)
         or (c.kind = 'CLUB' and exists (select 1 from public.club_members me where me.club_id = c.id and me.user_id = v_user)
             and not exists (select 1 from public.club_members o where o.club_id = c.id and o.user_id <> v_user))),
    -- matches it owns in a real club that stays: handed over to the club
    'keptMatches', (
      select count(*) from public.matches m join public.clubs c on c.id = m.club_id
      where m.owner_id = v_user and c.kind = 'CLUB'
        and exists (select 1 from public.club_members o where o.club_id = c.id and o.user_id <> v_user)));
end $$;

create function public.delete_my_account() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_preview jsonb; v_club record;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  v_preview := public.account_deletion_preview();
  if jsonb_array_length(v_preview -> 'blockingClubs') > 0 then raise exception 'LAST_ADMIN'; end if;

  -- Matches of a real club that stays: to another ADMIN of the club, or to nobody.
  update public.matches m set owner_id = (
      select a.user_id from public.club_members a
      where a.club_id = m.club_id and a.role = 'ADMIN' and a.user_id <> v_user order by a.created_at limit 1)
    where m.owner_id = v_user
      and exists (select 1 from public.clubs c where c.id = m.club_id and c.kind = 'CLUB')
      and exists (select 1 from public.club_members o where o.club_id = m.club_id and o.user_id <> v_user);

  -- Its personal environment and the real clubs it is alone in: erased with their matches (the events are
  -- append-only; the same switch as delete_match lets the cascade through).
  perform set_config('volleylive.deleting_match', 'on', true);
  for v_club in
    select c.id from public.clubs c
    where (c.kind = 'PERSONAL' and c.created_by = v_user)
       or (c.kind = 'CLUB' and exists (select 1 from public.club_members me where me.club_id = c.id and me.user_id = v_user)
           and not exists (select 1 from public.club_members o where o.club_id = c.id and o.user_id <> v_user))
  loop
    delete from public.clubs where id = v_club.id;
  end loop;
  perform set_config('volleylive.deleting_match', 'off', true);

  -- The account itself; its profile, memberships, subscriptions, follows and devices go with it (on delete cascade).
  delete from auth.users where id = v_user;
  return v_preview;
end $$;

-- ---------------------------------------------------------------------------------------------- privileges
revoke all on function public.first_name(text), public.public_names(jsonb), public.account_deletion_preview(),
  public.delete_my_account() from public, anon, authenticated;
grant execute on function public.account_deletion_preview() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
