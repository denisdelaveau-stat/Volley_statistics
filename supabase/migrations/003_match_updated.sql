-- 003: a MATCH_UPDATED event carries a new version of the match definition (slice A2).
-- The capture application keeps the match (line-up, current set, substitutions) in an object that changes during
-- the match; until the canonical events of SYS-SYNC S4 replace it, the object travels as the payload of this event
-- ({ match: ... }) and a reader takes the last one. Additive: no existing row or function changes.

alter table public.match_events drop constraint match_events_event_type_check;
alter table public.match_events add constraint match_events_event_type_check check (event_type in (
  'MATCH_CREATED', 'MATCH_STARTED', 'ACQUISITION_MODE_CHANGED', 'PLAYER_REGISTERED', 'SET_STARTED',
  'RALLY_STARTED', 'ACTION_RECORDED', 'RALLY_ENDED', 'LINEUP_CHANGED', 'TIMEOUT_RECORDED', 'SET_ENDED',
  'MATCH_PAUSED', 'MATCH_RESUMED', 'MATCH_ENDED', 'EVENT_CORRECTED', 'EVENT_VOIDED', 'MATCH_UPDATED'));
