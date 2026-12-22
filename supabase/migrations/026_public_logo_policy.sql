-- 026: fix of 023 (the club logo readable by anyone). The policy club_media_public_logo read public.clubs in its own
-- subquery, as the caller: anon has no right on that table, so every read of the bucket by a guest failed with
-- « permission denied for table clubs » (pgTAP 023 in CI, 2026-12-22). The check now goes through a security definer
-- function, like the other policies of the bucket (019). Same rule: the logo of a listed club, nothing else.
-- 023 is applied and frozen: this migration replaces its policy.

create function public.is_public_club_logo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.clubs c where c.logo_path = p_name and c.listed and c.kind = 'CLUB')
$$;
revoke all on function public.is_public_club_logo(text) from public;
grant execute on function public.is_public_club_logo(text) to anon, authenticated;

drop policy club_media_public_logo on storage.objects;
create policy club_media_public_logo on storage.objects for select to anon, authenticated
  using (bucket_id = 'club-media' and public.is_public_club_logo(name));
