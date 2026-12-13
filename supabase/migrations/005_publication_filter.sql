-- 005: publication filter of the public readers (slice A3c, SYS-SYNC S11.2, SYS-SHARE-08).
-- A link holder (no account) receives, for each event, only what the Spectator View needs:
--   server_sequence, event_type, event_id, occurred_at and the payload WITHOUT private keys (notes, comments,
--   correction reasons, diagnostics), at any depth. Technical columns (client, correlation, provenance, hashes) are not sent.
-- The club link list also carries the last score of each live match, so that the list can show it without opening it.
-- shared_club_match also opens a match that ended less than 30 minutes ago (the viewer keeps the final score).
-- Replaces shared_match, shared_club_live, shared_club_match (same signatures, same grants); adds the internal strip_private.

create function public.strip_private(p jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v_out jsonb; v_key text; v_val jsonb;
begin
  if jsonb_typeof(p) = 'object' then
    v_out := '{}'::jsonb;
    for v_key, v_val in select * from jsonb_each(p) loop
      if v_key in ('note', 'notes', 'privateNote', 'private_note', 'coachNote', 'comment', 'comments',
                   'reason', 'correctionReason', 'correction_reason', 'diagnostics', 'debug', 'internal') then
        continue;
      end if;
      v_out := v_out || jsonb_build_object(v_key, public.strip_private(v_val));
    end loop;
    return v_out;
  elsif jsonb_typeof(p) = 'array' then
    return coalesce((select jsonb_agg(public.strip_private(x) order by n) from jsonb_array_elements(p) with ordinality as t(x, n)), '[]'::jsonb);
  end if;
  return p;
end $$;

-- The events of one match for a public reader, after sequence p_after.
create function public.public_events(p_match_id uuid, p_after bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'server_sequence', e.server_sequence, 'event_type', e.event_type, 'event_id', e.event_id,
      'occurred_at', e.occurred_at, 'payload', public.strip_private(e.payload)) order by e.server_sequence), '[]'::jsonb)
  from public.match_events e where e.match_id = p_match_id and e.server_sequence > coalesce(p_after, 0)
$$;

create or replace function public.shared_match(p_token text, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_link public.share_links%rowtype; v_match public.matches%rowtype;
begin
  select * into v_link from public.share_links
    where token_hash = public.token_hash(coalesce(p_token, '')) and scope = 'MATCH' and revoked_at is null
      and (expires_at is null or expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into v_match from public.matches where id = v_link.match_id;
  return jsonb_build_object('matchId', v_match.id, 'title', v_match.title, 'status', v_match.status,
    'lastSequence', v_match.last_sequence, 'events', public.public_events(v_match.id, p_after));
end $$;

create or replace function public.shared_club_live(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_link public.share_links%rowtype;
begin
  select * into v_link from public.share_links
    where token_hash = public.token_hash(coalesce(p_token, '')) and scope = 'CLUB_LIVE' and revoked_at is null
      and (expires_at is null or expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('matches', coalesce((
    select jsonb_agg(jsonb_build_object('matchId', m.id, 'title', m.title, 'lastSequence', m.last_sequence,
      'score', (select jsonb_build_object('set', a.payload -> 'set', 'a', a.payload -> 'scoreA', 'b', a.payload -> 'scoreB')
                from public.match_events a where a.match_id = m.id and a.event_type = 'ACTION_RECORDED'
                order by a.server_sequence desc limit 1)) order by m.created_at desc)
    from public.matches m where m.club_id = v_link.club_id and m.status = 'LIVE'), '[]'::jsonb));
end $$;

create or replace function public.shared_club_match(p_token text, p_match_id uuid, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_link public.share_links%rowtype; v_match public.matches%rowtype;
begin
  select * into v_link from public.share_links
    where token_hash = public.token_hash(coalesce(p_token, '')) and scope = 'CLUB_LIVE' and revoked_at is null
      and (expires_at is null or expires_at > now());
  if not found then raise exception 'NOT_FOUND'; end if;
  -- A live match, or a match that ended less than 30 minutes ago: a viewer who is watching it keeps its final score.
  -- The list (shared_club_live) only shows the live ones.
  select * into v_match from public.matches
    where id = p_match_id and club_id = v_link.club_id
      and (status = 'LIVE' or (status = 'ENDED' and exists (
        select 1 from public.match_events e
        where e.match_id = p_match_id and e.event_type = 'MATCH_ENDED' and e.received_at > now() - interval '30 minutes')));
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('matchId', v_match.id, 'title', v_match.title, 'status', v_match.status,
    'lastSequence', v_match.last_sequence, 'events', public.public_events(v_match.id, p_after));
end $$;
