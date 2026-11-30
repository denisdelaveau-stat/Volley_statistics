# UI-COACH-PROFILES-SCOPES — Coach View: profile scopes, per-view preferences, profile proposed for a match

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-PROFILES-SCOPES` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Superseded |
| Version | 1.0 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | None yet. Built today: profiles valid for every team and match, and the session change (UI-COACH-PROFILES). |
| Related specs | UI-COACH-PROFILES (as built), UI-COACH-CONFIG, UI-COACH-OPP, UI-WIZARD (match preparation), SYS-DATA |

## 1. Purpose

Make a profile apply to one team or one match, remember per-view choices (position and period of « Part &
efficacité », pinned player…) and propose the right profile when a match is prepared.

## 2. Scope

- In scope: scopes and their resolution, owner and visibility fields, per-view preferences, profile proposed at
  match preparation.
- Out of scope: the profiles as built (UI-COACH-PROFILES); sharing between users (SYS-SHARE).

## 3. Definitions

Scope: where a profile applies — `GLOBAL` (every team and match, the only one built today), `TEAM` (one team),
`MATCH` (one match), `SESSION` (the current session only, built as the session change of UI-COACH-PROFILES-05).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-PROFILES-SCOPES-01` | Scopes `GLOBAL`, `TEAM`, `MATCH`, `SESSION`, resolved on loading in the order SESSION → MATCH → TEAM → GLOBAL → system default; the most specific applies. Owner, visibility (`PRIVATE`, `TEAM`, `SHARED_READ_ONLY`), `readOnly`, `sourceProfileId`, `createdBy`, `updatedBy` are in the model; multi-user sharing comes later and a read-only shared profile is duplicated before change. | Resolution (was UI-COACH-CONFIG-14) (was UI-COACH-PROFILES-03) |
| `UI-COACH-PROFILES-SCOPES-02` | Per-view preferences are saved (positions: default position; rotations: set or match; reception: recent window; player: pinned player if still in the roster; timeline: action types; insights: levels shown; since event: last event or manual choice); an invalid preference falls back to a safe value without blocking the profile. | Preferences (was UI-COACH-CONFIG-17) (was UI-COACH-PROFILES-06) |
| `UI-COACH-PROFILES-SCOPES-03` | Profile proposed when preparing a match: the one tied to the match, else the last used with this team, else the team default, else the global default, else « VUE COACH PAR DÉFAUT »; never changed automatically during a match from statistics. | Deterministic (was UI-COACH-CONFIG-18) (was UI-COACH-PROFILES-07) |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Profile tied to a team no longer in the library | Applies as a global profile. |
| Pinned player no longer in the roster | Preference falls back to a safe value. |

## 6. Data

Adds `scope`, `teamId`, `matchId`, `visibility`, `ownerId` and `preferences` to the profiles of
`volleyLive.coachProfiles.v1` (UI-COACH-PROFILES §6).

## 7. Interface

A scope choice in the « Profils » page; preferences saved by each view.

## 8. Accessibility and language

Same rules as UI-COACH-PROFILES.

## 9. Acceptance and traceability

To be written when implemented.

| Requirement | Verified by |
|---|---|
| `UI-COACH-PROFILES-SCOPES-01` to `-03` | Resolution SESSION → MATCH → TEAM → GLOBAL → default on fixtures; preferences saved and restored; profile proposed when a match is created. |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-29 | Split from UI-COACH-PROFILES 1.0 when its essential part was built: requirements -03, -06 and -07 become `UI-COACH-PROFILES-SCOPES-01` to `-03`. |
| — | 2026-11-30 | Superseded: Coach View profiles removed by Change requests REQ1 and REQ2 (`docs/archive/change-requests/VolleyLive_Change_Requests.md`); moved to `docs/archive/superseded-specs/`. |
