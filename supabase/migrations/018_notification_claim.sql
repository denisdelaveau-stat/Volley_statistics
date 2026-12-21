-- 018: a notification is claimed before it is sent (audit of 2026-12-19, lot A point 3; TO_DO/RELEASE-1.0.md §2).
-- Until 017 the sender read the recipients (notification_targets), sent, then marked the notification sent: a webhook
-- delivered twice, or two calls at the same time, could both read the recipients and send twice.
-- claim_notification marks the notification sent and returns its recipients in one statement: only the first call
-- gets { claimed: true, ... }; any other gets { claimed: false } and sends nothing. A failure while sending is not retried
-- (one notification missed rather than two received).
--   notification_content(match, kind)   title, kind, result (END) and devices, whatever sent_at (internal)
--   notification_targets(match, kind)   unchanged for its readers: nothing once sent; now built on notification_content
-- Additive: two new functions, notification_targets replaced with the same signature and grants.

create function public.notification_content(p_match uuid, p_kind text default 'START') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_title text; v_team uuid; v_kind text := coalesce(p_kind, 'START');
begin
  select m.title, m.team_id into v_title, v_team
    from public.matches m join public.match_notifications n on n.match_id = m.id and n.kind = v_kind where m.id = p_match;
  if v_title is null then return jsonb_build_object('title', null, 'devices', '[]'::jsonb); end if;
  return jsonb_build_object('title', v_title, 'kind', v_kind,
    'result', case when v_kind = 'END' then public.match_result(p_match) end,
    'devices', coalesce((
    select jsonb_agg(jsonb_build_object('endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth))
    from public.club_teams t
      join public.team_follows f on f.team_id = t.id
        and (case when v_kind = 'END' then f.notify_end else f.notify_start end)
      join public.club_subscriptions s on s.club_id = t.club_id and s.user_id = f.user_id
      join public.push_subscriptions p on p.user_id = f.user_id
    where t.id = v_team and t.followable), '[]'::jsonb));
end $$;

create or replace function public.notification_targets(p_match uuid, p_kind text default 'START') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.match_notifications
             where match_id = p_match and kind = coalesce(p_kind, 'START') and sent_at is not null) then
    return jsonb_build_object('title', null, 'devices', '[]'::jsonb);
  end if;
  return public.notification_content(p_match, p_kind);
end $$;

create function public.claim_notification(p_match uuid, p_kind text default 'START') returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  update public.match_notifications set sent_at = now()
    where match_id = p_match and kind = coalesce(p_kind, 'START') and sent_at is null;
  if not found then return jsonb_build_object('claimed', false, 'title', null, 'devices', '[]'::jsonb); end if;
  return public.notification_content(p_match, p_kind) || jsonb_build_object('claimed', true);
end $$;

revoke all on function public.notification_content(uuid, text), public.claim_notification(uuid, text)
  from public, anon, authenticated;
grant execute on function public.claim_notification(uuid, text) to service_role;
