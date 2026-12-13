-- 004: the person who records a match (SCORER) can share it (slice A3a, SYS-SHARE §6.4 changed on 2026-12-12).
--   * create_share_link / revoke_share_link accept SCORER, COACH and ADMIN for the links of ONE MATCH;
--   * the club link (create_club_link) and the revocation of a club link stay reserved to COACH and ADMIN;
--   * a SCORER can list the links of the club (columns without the token hash) to revoke one; the events stay unreadable.
-- Additive: no table changes, two functions replaced (same signatures, same grants), one policy replaced.

create or replace function public.create_share_link(p_match_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_token text;
begin
  select club_id into v_club from public.matches where id = p_match_id;
  if v_club is null or not public.is_member(v_club, array['SCORER', 'COACH', 'ADMIN']) then raise exception 'NOT_FOUND'; end if;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.share_links (match_id, club_id, token_hash, created_by)
    values (p_match_id, v_club, public.token_hash(v_token), public.current_account());
  return v_token;
end $$;

create or replace function public.revoke_share_link(p_link_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_club uuid; v_scope text;
begin
  select club_id, scope into v_club, v_scope from public.share_links where id = p_link_id;
  if v_club is null
     or not public.is_member(v_club, case when v_scope = 'MATCH' then array['SCORER', 'COACH', 'ADMIN'] else array['COACH', 'ADMIN'] end)
  then raise exception 'NOT_FOUND'; end if;
  update public.share_links set revoked_at = now() where id = p_link_id and revoked_at is null;
end $$;

drop policy share_links_select on public.share_links;
create policy share_links_select on public.share_links for select to authenticated
  using (public.is_member(club_id, case when scope = 'MATCH' then array['SCORER', 'COACH', 'ADMIN'] else array['COACH', 'ADMIN'] end));
