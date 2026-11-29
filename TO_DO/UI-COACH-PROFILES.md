# UI-COACH-PROFILES — Coach View: reusable profiles of the configuration

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-PROFILES` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 1.0 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | None yet. Built today: one configuration on the device (UI-COACH-CONFIG). |
| Related specs | UI-COACH-CONFIG (configurator, as built), UI-COACH-INSIGHTS (as built), UI-COACH, SYS-DATA, SYS-JSON |

## 1. Purpose

Phases 3 and 4 of the Coach View configurator: several named, reusable configurations (profiles) instead of the one
configuration built today, so a coach can prepare organisations (live match, rotation focus, post-match review…)
without rebuilding the view before each match, and switch between them at runtime.

## 2. Scope

- In scope: system profiles (read only, duplicable), custom profiles and their lifecycle, scopes and resolution,
  quick profile selector, session changes, per-view preferences, profile proposed at match preparation, import /
  export, restore of the previous version, deletion rules, integration with live insights.
- Out of scope: the configurator itself (UI-COACH-CONFIG, built); cloud sharing between organisations.

## 3. Definitions

- Profile: a complete, named, reusable Coach View configuration (needs and importance, included and excluded views,
  tab order and mode, per-view preferences, default filters, scope, status).
- Scopes: `GLOBAL`, `TEAM`, `MATCH`, `SESSION`.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-PROFILES-01` | System profiles, read only and duplicable: « VUE COACH PAR DÉFAUT » (overview, insights, rotations, positions, momentum), « MATCH LIVE » (insights, overview, rotations, reception, since event), « FOCUS ROTATIONS » (rotations, insights, attack, reception, distribution; set by default, match total at hand, sample sizes shown), « FOCUS RÉCEPTION » (reception, insights, player, rotations, timeline; our team only, active receivers first, recent window and set total, targeted receiver detection on), « COMPARAISON DE POSTES » (positions, player, insights, rotations; last position kept, trends only with enough sample), « DÉCISIONS TACTIQUES » (since event, insights, momentum, rotations, timeline; describes what happened since, never attributes), « ANALYSE D'APRÈS-MATCH » (overview, timeline, rotations, positions, Rally DNA, errors). | Starting points (was UI-COACH-CONFIG-12) |
| `UI-COACH-PROFILES-02` | Custom profiles: create empty or from the checklist, duplicate a system or custom profile, rename (required, at most 40 characters, warning on a duplicate name, stable technical id), short description, colour or icon, set as default, archive, delete an archived unreferenced profile, reset to the current recommendations. Lifecycle `DRAFT → ACTIVE → ARCHIVED`; system profiles are `SYSTEM`. | Product (was UI-COACH-CONFIG-13) |
| `UI-COACH-PROFILES-03` | Scopes `GLOBAL`, `TEAM`, `MATCH`, `SESSION`, resolved on loading in the order SESSION → MATCH → TEAM → GLOBAL → system default; the most specific applies. Owner, visibility (`PRIVATE`, `TEAM`, `SHARED_READ_ONLY`), `readOnly`, `sourceProfileId`, `createdBy`, `updatedBy` are in the model; multi-user sharing comes later and a read-only shared profile is duplicated before change. | Resolution (was UI-COACH-CONFIG-14) |
| `UI-COACH-PROFILES-04` | A profile selector in the Coach View (active, recent, team and global profiles, « CONFIGURER LA VUE COACH ») changes profile at runtime without reloading the match, changing the events or disabling an engine, keeping score and live context, and opens the first tab of the new profile unless the current tab exists there. | Runtime (was UI-COACH-CONFIG-15) |
| `UI-COACH-PROFILES-05` | A session change (add or hide a tab, reorder, change a filter, pin a view) offers « GARDER POUR CETTE SESSION », « ENREGISTRER DANS LE PROFIL », « ENREGISTRER COMME NOUVEAU PROFIL »; nothing overwrites the saved profile silently. | No silent overwrite (was UI-COACH-CONFIG-16) |
| `UI-COACH-PROFILES-06` | Per-view preferences are saved (positions: default position; rotations: set or match; reception: recent window; player: pinned player if still in the roster; timeline: action types; insights: levels shown; since event: last event or manual choice); an invalid preference falls back to a safe value without blocking the profile. | Preferences (was UI-COACH-CONFIG-17) |
| `UI-COACH-PROFILES-07` | Profile proposed when preparing a match: the one tied to the match, else the last used with this team, else the team default, else the global default, else « VUE COACH PAR DÉFAUT »; never changed automatically during a match from statistics. | Deterministic (was UI-COACH-CONFIG-18) |
| `UI-COACH-PROFILES-08` | Export / import as versioned JSON (`schemaVersion`, `appVersion`): import checks the version and the view ids, reports and keeps unknown views for later compatibility, never imports match data, asks a new name on conflict or offers an explicit replacement. Each save of an active profile increments `revision`, keeps at least the previous version and offers « ANNULER LA DERNIÈRE MODIFICATION DU PROFIL ». | Compatibility (was UI-COACH-CONFIG-19) |
| `UI-COACH-PROFILES-09` | Deletion: never a system profile; an active or default profile only with a replacement; a profile tied to a past match is archived instead; explicit confirmation. Without any valid custom profile, or with a corrupted, incomplete or old configuration, « VUE COACH PAR DÉFAUT » applies: the Coach View never becomes unreachable. | Safe fallback (was UI-COACH-CONFIG-20) |
| `UI-COACH-PROFILES-10` | An insight about an included view offers « OUVRIR LA VUE » without changing the saved order (the view stays visible while active); about an excluded view it stays in « INSIGHTS » and offers « OUVRIR TEMPORAIREMENT », then « AJOUTER AU PROFIL » or « GARDER POUR CETTE SESSION »; a `CRITICAL` alert may make its access more visible but never rewrites the saved order. | Integration (was UI-COACH-CONFIG-23) |
| `UI-COACH-PROFILES-11` | Profiles and insights use the same official ids for team, player, rotation (P1–P6) and event; switching profile keeps match, score, events and running computations. | SYS-JSON (was UI-COACH-CONFIG-25) |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No valid profile / corrupted configuration | « VUE COACH PAR DÉFAUT » (today's tab bar). |
| Import of an unknown view | Reported and kept; the rest imports. |
| Import name conflict | New name asked, or explicit replacement. |
| Pinned player no longer in the roster | Preference falls back to a safe value. |

## 6. Data

```json
{
  "coachViewProfile": {
    "id": "profile-live-match", "schemaVersion": 2, "appVersion": "…", "revision": 4,
    "name": "MATCH LIVE", "description": "Vue prioritaire pendant le match",
    "profileType": "CUSTOM", "status": "ACTIVE", "scope": "TEAM", "visibility": "PRIVATE",
    "ownerId": "user-id", "teamId": "team-a", "matchId": null, "sourceProfileId": "system-live-match",
    "readOnly": false, "isDefault": true,
    "needs": [{ "needId": "compare-rotations", "selected": true, "importance": "ESSENTIAL" }],
    "modules": [{ "moduleId": "rotations", "included": true, "source": "RECOMMENDED", "priorityScore": 938,
                  "order": 1, "preferences": { "period": "CURRENT_SET", "showSampleSize": true } }],
    "layoutMode": "AUTO_PRIORITY", "sessionOverrides": [],
    "createdBy": "user-id", "updatedBy": "user-id", "createdAt": "ISO-8601", "updatedAt": "ISO-8601"
  }
}
```

Controlled values: importance `ESSENTIAL | IMPORTANT | SECONDARY`; source `RECOMMENDED | MANUAL | DEFAULT`; layout
`AUTO_PRIORITY | MANUAL`; type `SYSTEM | CUSTOM`; status `SYSTEM | DRAFT | ACTIVE | ARCHIVED`; scope
`GLOBAL | TEAM | MATCH | SESSION`; visibility `PRIVATE | TEAM | SHARED_READ_ONLY`. Profiles are stored on the device
(new SYS-DATA key) and never inside a match document.

## 7. Interface

A profile selector in the Coach View header; the configurator of UI-COACH-CONFIG edits the active profile.

## 8. Accessibility and language

Same rules as UI-COACH-CONFIG; texts in French by default (SYS-I18N).

## 9. Acceptance and traceability

To be written as unit and Playwright tests when implemented.

| Requirement | Verified by |
|---|---|
| `UI-COACH-PROFILES-01` to `-11` | System profiles read only and duplicable; custom profile lifecycle; resolution SESSION → MATCH → TEAM → GLOBAL → default; runtime switch without reload; session changes never overwrite silently; preferences; import checks; restore; deletion rules; insight « Ouvrir la vue ». |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-29 | Split from UI-COACH-CONFIG 2.1 when its phases 1 and 2 were built: requirements -12 to -20, -23 and -25 of the configurator become `UI-COACH-PROFILES-01` to `-11`. |
