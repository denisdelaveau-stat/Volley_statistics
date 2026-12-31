-- 053: a visitor without an account calls only the reviewed public functions (SYS-SEC-16).
-- Found on 2026-12-31 by the pgTAP check zz_isolation (product owner: « le facteur cyber sécurité est capital »): ten
-- functions were executable by anon although no migration granted them (the default privileges of the Supabase
-- project grant every new function to anon): accept_invitation, clubs_set_owner, convert_personal_club, create_club,
-- grant_club_creation, public_events, remove_member, revoke_invitation, set_member, strip_private. Each one already
-- refused a visitor (UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, or a trigger function); this removes the right itself, so
-- a later change of their body cannot open them.
-- Generic: every function of the schema public that anon can execute and that is not in the reviewed list loses the
-- right of anon and of PUBLIC; when the right of signed-in accounts came only through PUBLIC, it is granted to
-- authenticated first, so that nothing changes for them. Running it twice changes nothing.
-- Needs 001 to 052.

do $$
declare
  v_fn record;
  v_reviewed text[] := array['club_directory', 'club_public_page', 'invitation_info', 'is_public_club_logo',
    'public_address', 'public_match', 'public_notify_target', 'request_club', 'share_notify_target',
    'shared_club_live', 'shared_club_match', 'shared_match', 'signup_confirmed', 'subscription_club',
    'team_public_results', 'team_public_standings'];
begin
  for v_fn in
    select p.oid::regprocedure as sig,
           exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                   where a.grantee = 0 and a.privilege_type = 'EXECUTE') as via_public
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
      and has_function_privilege('anon', p.oid, 'execute')
      and not (p.proname = any (v_reviewed))
  loop
    if v_fn.via_public then
      execute format('grant execute on function %s to authenticated', v_fn.sig);
    end if;
    execute format('revoke execute on function %s from public, anon', v_fn.sig);
  end loop;
end $$;
