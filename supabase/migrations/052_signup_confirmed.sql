-- 052: the device of a sign-up learns that the address is confirmed (product owner, 2026-12-30: « sur l'application ça
-- dit toujours que c'est en attente, ce n'est pas pris en compte dynamiquement »). The link of the e-mail is often opened
-- in another browser or on another device than the application.
-- The device makes a random token of 64 hexadecimal characters at the sign-up, sent in the data of the account
-- (« signup_token »), and asks about it. Only the token is accepted, never an address: nobody can find out whether an
-- address has an account. A token answers for 7 days.
-- Needs 001 to 051.

create function public.signup_confirmed(p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_token ~ '^[0-9a-f]{64}$' and exists (
    select 1 from auth.users u
    where u.created_at > now() - interval '7 days' and u.email_confirmed_at is not null
      and u.raw_user_meta_data ->> 'signup_token' = p_token)
$$;
revoke all on function public.signup_confirmed(text) from public, anon, authenticated;
grant execute on function public.signup_confirmed(text) to anon, authenticated;
