-- 047: the invited person accepts or refuses (product owner 2026-12-27). Needs 001 to 046.
-- invitation_preview(token): what the invitation offers (club, role, inviter, teams), read by the account of the address
-- before answering. decline_invitation(token): the invitation is refused; the Staff list shows « Refusée » and the
-- administrator can send it again (« Renvoyer ») or cancel it. A refused invitation cannot be accepted.

alter table public.club_invitations add column declined_at timestamptz;

create function public.invitation_preview(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := public.current_account(); v_inv public.club_invitations%rowtype; v_email text; v_by text;
begin
  if v_me is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_inv from public.club_invitations
    where token_hash = public.token_hash(coalesce(p_token, '')) and used_at is null and revoked_at is null
      and declined_at is null and expires_at > now();
  if not found then raise exception 'NOT_FOUND'; end if;
  select lower(email) into v_email from auth.users where id = v_me;
  if v_inv.email is not null and v_email is distinct from v_inv.email then raise exception 'WRONG_ACCOUNT'; end if;
  select nullif(btrim(coalesce(b.first_name, '') || ' ' || coalesce(b.last_name, '')), '') into v_by
    from public.club_members b where b.club_id = v_inv.club_id and b.user_id = v_inv.created_by;
  return (select jsonb_build_object('club', c.name, 'city', c.city, 'role', v_inv.role, 'first_name', v_inv.first_name,
            'invited_by', v_by,
            'teams', case when v_inv.role = 'ADMIN' then null
                          else coalesce((select jsonb_agg(t.name order by t.name) from public.club_teams t
                                         where t.club_id = v_inv.club_id and t.id = any(v_inv.team_ids)), '[]'::jsonb) end)
          from public.clubs c where c.id = v_inv.club_id);
end $$;

create function public.decline_invitation(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_account(); v_inv public.club_invitations%rowtype; v_email text;
begin
  if v_me is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_inv from public.club_invitations
    where token_hash = public.token_hash(coalesce(p_token, '')) and used_at is null and revoked_at is null
      and declined_at is null and expires_at > now() for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select lower(email) into v_email from auth.users where id = v_me;
  if v_inv.email is not null and v_email is distinct from v_inv.email then raise exception 'WRONG_ACCOUNT'; end if;
  update public.club_invitations set declined_at = now() where id = v_inv.id;
end $$;

-- 043, a refused invitation is not accepted.
create or replace function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := public.current_account(); v_inv public.club_invitations%rowtype; v_email text;
begin
  if v_user is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_inv from public.club_invitations
    where token_hash = public.token_hash(coalesce(p_token, '')) and used_at is null and revoked_at is null and declined_at is null
      and expires_at > now() for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select lower(email) into v_email from auth.users where id = v_user;
  if v_inv.email is not null and v_email is distinct from v_inv.email then raise exception 'WRONG_ACCOUNT'; end if;
  insert into public.club_members (club_id, user_id, role, first_name, last_name)
    values (v_inv.club_id, v_user, v_inv.role, v_inv.first_name, v_inv.last_name)
    on conflict (club_id, user_id) do update
      set role = case when excluded.role = 'ADMIN' then 'ADMIN' else public.club_members.role end,
          first_name = coalesce(public.club_members.first_name, excluded.first_name),
          last_name = coalesce(public.club_members.last_name, excluded.last_name);
  insert into public.club_staff_teams (club_id, user_id, team_id)
    select v_inv.club_id, v_user, unnest(public.club_team_ids(v_inv.club_id, v_inv.team_ids))
    on conflict do nothing;
  update public.club_invitations set used_by = v_user, used_at = now() where id = v_inv.id;
  return v_inv.club_id;
end $$;

-- 042, a refused invitation can be sent again: the new link makes it pending again.
create or replace function public.renew_staff_invitation(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_inv public.club_invitations%rowtype; v_token text;
begin
  select * into v_inv from public.club_invitations where id = p_id for update;
  if not found or not public.can_manage_club(v_inv.club_id) then raise exception 'NOT_FOUND'; end if;
  if v_inv.used_at is not null or v_inv.revoked_at is not null then raise exception 'NOT_FOUND'; end if;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  update public.club_invitations set token_hash = public.token_hash(v_token), expires_at = now() + interval '7 days',
    declined_at = null where id = p_id;
  return jsonb_build_object('id', p_id, 'token', v_token, 'email', v_inv.email);
end $$;

-- 042, the page of the link says when the invitation was refused.
create or replace function public.invitation_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_inv public.club_invitations%rowtype; v_name text;
begin
  select * into v_inv from public.club_invitations where token_hash = public.token_hash(coalesce(p_token, ''));
  if not found then raise exception 'NOT_FOUND'; end if;
  select name into v_name from public.clubs where id = v_inv.club_id;
  return jsonb_build_object('club', v_name, 'role', v_inv.role, 'first_name', v_inv.first_name, 'email', v_inv.email,
    'state',
    case when v_inv.used_at is not null then 'USED'
         when v_inv.revoked_at is not null then 'REVOKED'
         when v_inv.declined_at is not null then 'DECLINED'
         when v_inv.expires_at <= now() then 'EXPIRED'
         else 'VALID' end);
end $$;

-- 045, with the refusal date of each invitation (the list shows « Refusée »).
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
                                          'expires_at', i.expires_at, 'declined_at', i.declined_at,
                                          'teams', to_jsonb(public.club_team_ids(p_club, i.team_ids)))
                       order by i.created_at desc)
      from public.club_invitations i
      where i.club_id = p_club and i.used_at is null and i.revoked_at is null and i.expires_at > now()), '[]'::jsonb),
    'owner_id', (select c.owner_id from public.clubs c where c.id = p_club),
    'transfer', (select jsonb_build_object('to', t.to_user, 'from', t.from_user, 'created_at', t.created_at,
                                           'to_me', t.to_user = v_me)
                 from public.club_owner_transfers t where t.club_id = p_club));
end $$;

revoke execute on function public.invitation_preview(text), public.decline_invitation(text) from public, anon;
grant execute on function public.invitation_preview(text), public.decline_invitation(text) to authenticated;
