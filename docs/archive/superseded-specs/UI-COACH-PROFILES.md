# UI-COACH-PROFILES — Coach View: reusable profiles of the configuration

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-PROFILES` |
| Status | Superseded |
| Version | 1.2 |
| Applies to | VolleyLive v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | `js/coach-profiles-model.js` (`window.VolleyCoachProfiles`: system profiles, store operations, rules, export / import), `js/coach-profiles.js` (storage, quick selector, « Profils » page), `css/coach-profiles.css`, `js/coach-config.js` (save choices), `js/coach-home.js` (selector) |
| Related specs | UI-COACH-CONFIG (configurator), UI-COACH-PROFILES-SCOPES (scopes, preferences, proposal for a match, draft), UI-COACH-HOME, UI-COACH-INSIGHTS, SYS-DATA |

## 1. Purpose

Several named, reusable Coach View configurations (profiles) instead of a single one, so a coach can prepare
organisations (live match, rotation focus, post-match review…) once and switch between them in one tap during a match,
without reloading the match.

## 2. Scope

- In scope: system profiles (read only, duplicable), custom profiles and their lifecycle, active and default profile,
  quick selector, session change, save choices of the configurator, undo of the last change, export / import, safety
  rules of archive and delete, migration of the configuration saved before profiles.
- Out of scope: team, match and session scopes, per-view preferences, profile proposed at match preparation
  (UI-COACH-PROFILES-SCOPES, draft); sharing between users (SYS-SHARE).

## 3. Definitions

- Profile: a named configuration of the Coach View tab bar (the configurator's needs, inclusions, exclusions, order
  and mode).
- System profile: provided by VolleyLive, read only: « Vue coach par défaut » (the default tab bar), « Match live »,
  « Focus rotations », « Focus réception », « Comparaison de postes », « Décisions tactiques », « Analyse
  d'après-match », each listing only views that exist.
- Active profile: the one that builds the tab bar now. Default profile: the one a new session of the app starts on.
- Session change: a configuration kept for the current session only, over the active profile, which stays unchanged.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-PROFILES-01` | Seven system profiles, read only (never saved into, renamed or deleted), each can be activated or duplicated: « Vue coach par défaut » (default tab bar), « Match live » (Alertes, Vue coach, Équipe, Temps mort, LIVE COURT), « Focus rotations » (Équipe, Alertes, Part & efficacité, Fin de set), « Focus réception » (Alertes, Joueurs, Équipe, Fin de set), « Comparaison de postes » (Part & efficacité, Joueurs, Analyse, Alertes, Équipe), « Décisions tactiques » (Temps mort, Alertes, Équipe, Fin de set), « Analyse d'après-match » (Vue coach, Fin de set, Analyse, Équipe, Joueurs, Part & efficacité). | Starting points |
| `UI-COACH-PROFILES-02` | Custom profiles: create (« Nouveau profil » opens the configurator on it), duplicate a system or custom profile (« Copie de … »), rename (required, at most 40 characters, a duplicate name warned, stable technical id), colour, set as default, archive, restore, delete an archived profile; each save increments its version. | Product |
| `UI-COACH-PROFILES-03` | Retired in 1.1: scopes moved to UI-COACH-PROFILES-SCOPES-01. | Retired |
| `UI-COACH-PROFILES-04` | On the home screen, « ▤ Profil : name ▾ » lists the system and active custom profiles (✓ on the active one) and « Gérer les profils… »; choosing a profile changes the tab bar at once, without reloading the match, changing the events or stopping a computation. A new session of the app starts on the default profile. | Runtime |
| `UI-COACH-PROFILES-05` | The configurator saves with three explicit choices: « Enregistrer dans « name » » (custom active profile only), « Enregistrer comme nouveau profil » (with a name field) and « Garder pour cette séance » (the selector then reads « name · modifié pour la séance »); « Revenir à la vue coach par défaut » activates the default system profile. Nothing overwrites a profile silently. | No silent overwrite |
| `UI-COACH-PROFILES-06` | Retired in 1.1: per-view preferences moved to UI-COACH-PROFILES-SCOPES-02. | Retired |
| `UI-COACH-PROFILES-07` | Retired in 1.1: profile proposed at match preparation moved to UI-COACH-PROFILES-SCOPES-03. | Retired |
| `UI-COACH-PROFILES-08` | « Annuler la dernière modification » restores the previous version of a custom profile (one level). « Exporter » downloads `volleylive-profil-name.json` (`format: "volley-live-coach-profile"`, `schemaVersion` 1, `appVersion`, the profile alone, never match data); « Importer un profil » checks the format and version, renames on a name conflict (« name (2) ») and reports and keeps unknown views. | Compatibility |
| `UI-COACH-PROFILES-09` | Safety: a system profile is never changed or deleted; the active or default profile cannot be archived until another one takes its place (button disabled with the reason); only an archived profile can be deleted, after an explicit confirmation. An unreadable store, or an active profile that no longer exists, falls back to « Vue coach par défaut ». | Safe fallback |
| `UI-COACH-PROFILES-10` | Insights keep their « Ouvrir la vue › » without changing the order of the active profile (UI-COACH-INSIGHTS-19). | Integration |
| `UI-COACH-PROFILES-11` | Switching profile keeps the match, score, events and computations; profiles use the view ids of the configurator catalogue. | SYS-JSON |
| `UI-COACH-PROFILES-12` | A configuration saved before profiles existed (`volleyLive.coachView.v1`) becomes the custom profile « Ma vue coach », active and default, so the coach keeps the tab bar they had; the earlier key is then removed. | Migration |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No custom profile | « Aucun profil personnel : dupliquez un profil VolleyLive ou créez-en un. » |
| Save into a system profile | Not offered; « Enregistrer comme nouveau profil » is the main choice. |
| Empty name | « Le nom du profil est obligatoire. » |
| Unknown file or version at import | « Ce fichier n'est pas un profil de vue coach VolleyLive. » / « Version de profil non prise en charge. » |
| Unknown views in an imported profile | Kept and listed; ignored by the tab bar until a later version knows them. |

## 6. Data

`volleyLive.coachProfiles.v1` (local): `{ schemaVersion: 1, activeId, defaultId, profiles: [{ id, name, nameIsKey,
description, color, status: "ACTIVE" | "ARCHIVED", revision, updatedAt, config, previous }] }` with `config` as in
UI-COACH-CONFIG §6. `volleyLive.coachSession.v1` (session): `{ started: true, config? }` (the session change). System
profiles live in the code. Never stored with a match.

## 7. Interface

Selector `[data-profile-menu]` (`.cp-menu`, `[data-profile-activate]`, `[data-profiles-manage]`); page `C.view =
'profiles'` with `[data-profile-new]`, `[data-profile-import]` (`input.cp-file`), rows `.cp-row` and
`[data-profile-activate|edit|rename|rename-ok|duplicate|default|undo|export|archive|restore|delete]`, message
`.cp-message`; configurator save `[data-config-save="profile|new|session"]`, `[data-config-name]`. Model:
`VolleyCoachProfiles.normalize`, `effectiveConfig`, `create`, `duplicate`, `save`, `undo`, `rename`, `activate`,
`setDefault`, `archive`, `restore`, `remove`, `exportProfile`, `importProfile`.

## 8. Accessibility and language

The selector has `aria-haspopup` / `aria-expanded`, its items `role="menuitemradio"` with `aria-checked`; buttons
are 44 px high; disabled buttons carry their reason. Texts: `coachProfiles.*` keys (system names and messages chosen
at run time).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-PROFILES-01`, `-02`, `-04`, `-05` | `tests/unit/coach-profiles.test.js` « seven system profiles, read only; the default one is the default tab bar », « create, duplicate, rename (40 characters, duplicate names warned), save and undo », « the session change wins over the active profile without changing it »; `tests/coach/test_coach_profiles.py::test_selector_system_profiles_and_custom_profile_lifecycle` |
| `UI-COACH-PROFILES-08` | `tests/unit/coach-profiles.test.js` « export and import: versioned, unknown views reported, names never clash »; `tests/coach/test_coach_profiles.py::test_archive_delete_export_and_import` |
| `UI-COACH-PROFILES-09` | `tests/unit/coach-profiles.test.js` « safety rules: the active or default profile is never archived; only an archived profile is deleted »; `tests/coach/test_coach_profiles.py::test_archive_delete_export_and_import` |
| `UI-COACH-PROFILES-10`, `-11` | `tests/coach/test_coach_profiles.py::test_selector_system_profiles_and_custom_profile_lifecycle` (score kept when switching); `tests/coach/test_coach_insights.py::test_alerts_page_home_card_since_windows_and_history` |
| `UI-COACH-PROFILES-12` | `tests/unit/coach-profiles.test.js` « the configuration saved before profiles becomes « Ma vue coach », active »; `tests/coach/test_coach_config.py::test_configure_needs_views_order_and_save` (saved as a profile) |
| `UI-COACH-PROFILES-03`, `-06`, `-07` | Retired (UI-COACH-PROFILES-SCOPES) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-29 | Draft split from UI-COACH-CONFIG 2.1 (requirements -12 to -20, -23, -25 of the configurator). |
| 1.1 | 2026-11-29 | Essential scope implemented; moved to `docs/specs/` as Current. System profiles list only views that exist; a new session starts on the default profile; migration of the earlier configuration (`-12`); scopes, per-view preferences and match proposal moved to the draft UI-COACH-PROFILES-SCOPES. |
| 1.2 | 2026-11-29 | « Analyse » added to the system profiles « Comparaison de postes » and « Analyse d'après-match » (UI-COACH-INSIGHTS-ADVANCED-07). |
| — | 2026-11-30 | Superseded: removed from the app by Change requests REQ1 and REQ2 (`docs/archive/change-requests/VolleyLive_Change_Requests.md`); moved to `docs/archive/superseded-specs/`. |
