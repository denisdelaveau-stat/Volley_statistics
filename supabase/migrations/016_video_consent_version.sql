-- 016: the server keeps the version of the filming authorization text that was ticked (UI-SPECTATOR-VIDEO-24,
-- decision 2026-12-21). Version 2 is « Le club qui reçoit le match et les personnes filmées (les parents pour les
-- mineurs) ont accepté que ce match soit filmé et diffusé. », the same for the staff (share sheet) and for a trusted
-- spectator (Spectator View). Before 016 the server kept no version: a channel set then has null (text version 1).
--   matches.video_consent_version  the version ticked with the current channel; null when removed or set before 016
-- set_match_video gains p_consent_version (default null, so an application not yet updated still works); the
-- function with three arguments is replaced, same grants.
alter table public.matches
  add column video_consent_version integer check (video_consent_version is null or video_consent_version between 1 and 1000);

drop function public.set_match_video(uuid, text, boolean);

create function public.set_match_video(p_match_id uuid, p_channel text, p_consent boolean default false,
                                       p_consent_version integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_channel text := lower(btrim(coalesce(p_channel, ''))); v_video jsonb; v_version integer;
begin
  if public.current_account() is null then raise exception 'UNAUTHENTICATED'; end if;
  if not public.can_set_match_video(p_match_id) then raise exception 'NOT_FOUND'; end if;   -- missing or forbidden
  if v_channel = '' then
    v_video := null;
    v_version := null;
  else
    if v_channel !~ '^[a-z0-9_]{4,25}$' then raise exception 'INVALID_CHANNEL'; end if;
    if not coalesce(p_consent, false) then raise exception 'CONSENT_REQUIRED'; end if;
    if p_consent_version is not null and p_consent_version not between 1 and 1000 then
      raise exception 'INVALID_CONSENT_VERSION';
    end if;
    v_video := jsonb_build_object('provider', 'TWITCH', 'channel', v_channel, 'setAt', now());
    v_version := p_consent_version;
  end if;
  update public.matches set video = v_video, video_set_at = now(), video_set_by = public.current_account(),
                            video_consent_version = v_version
    where id = p_match_id;
  return jsonb_build_object('video', v_video);
end $$;

revoke all on function public.set_match_video(uuid, text, boolean, integer) from public, anon, authenticated;
grant execute on function public.set_match_video(uuid, text, boolean, integer) to authenticated;
