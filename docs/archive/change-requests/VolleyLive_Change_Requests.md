# VolleyLive – Change Requests

**Document owner:** Denis Delaveau
**Created:** 2026-11-30
**Last updated:** 2026-11-30

This file tracks interface change requests for VolleyLive. New requests are appended with the next REQ number.

---

## Summary

| ID | Title | Area | Type | Priority | Status | Date |
|---|---|---|---|---|---|---|
| REQ1 | Remove Coach advanced configuration | Coach View | Removal / simplification | High | Done | 2026-11-30 |
| REQ2 | Remove the Analysis interface | Coach View | Removal | High | Done | 2026-11-30 |

**Status values:** Open · In progress · Done · Validated · Rejected

---

## REQ1 – Remove Coach advanced configuration

| Field | Value |
|---|---|
| Area | Coach View |
| Type | Removal / simplification |
| Priority | High |
| Status | Done |
| Requested by | Denis Delaveau |

### Description
Remove the **advanced configuration** section from the Coach interfaces. It is too complicated for use during a match.

### Rationale
The coach must read and act quickly. Configuring the Coach screens adds complexity without enough value.

### Expected behaviour
- Coach View keeps **all the pages currently accessible from the Coach View home page** (except Analysis, removed by REQ2), with no user configuration.
- The coach reaches each page directly from the Coach View home page.
- The configuration controls (entry button, panel, screen and related options) disappear from the UI.
- Each Coach page uses fixed, default content and layout.

### Out of scope
- Global Settings (theme, language, gamepad, sound) stay unchanged.
- The layout and content of the existing Coach pages are not modified.

### Implementation notes
- Remove the advanced configuration route/screen, its entry points and its i18n keys (FR/EN).
- Any previously saved advanced configuration values are ignored on load and can be deleted from local settings. They must not break app start-up.
- Remove the related dead code and stored-settings fields.

### Acceptance criteria
1. No advanced configuration entry point exists anywhere in the Coach interfaces.
2. All pages accessible from the Coach View home page (except Analysis, see REQ2) open and display correctly.
3. A user who had saved an advanced configuration gets the default Coach pages after the update, with no error.
4. No orphan i18n keys or unused code related to advanced configuration remain.
5. The layout of the other screens is unchanged.

---

## REQ2 – Remove the Analysis interface

| Field | Value |
|---|---|
| Area | Coach View |
| Type | Removal |
| Priority | High |
| Status | Done |
| Requested by | Denis Delaveau |

### Description
Remove the last interface, **Analysis**, accessible from the **Coach View home page**. It is not useful in its current form.

### Rationale
The screen does not give the coach actionable value. Removing it keeps the product focused on useful views.

### Expected behaviour
- The Analysis entry no longer appears on the Coach View home page or in any navigation (menu, tabs, gamepad navigation, links).
- The remaining Coach View pages keep their order. The removed tile/button leaves no empty slot; the Coach View home layout reflows cleanly.
- Any direct link or deep link to Analysis redirects to the Coach View home page.

### Out of scope
- Match data and per-match JSON summaries are not deleted.
- Match Reports, Spectator View and the match library are unchanged.
- The Analysis screen may be redesigned later in a separate request.

### Implementation notes
- Remove the Analysis route, screen component, Coach View home entry and i18n keys (FR/EN).
- Remove calculations used **only** by Analysis. Keep calculations shared with other views or reports.
- Update gamepad focus order on the Coach View home page.

### Acceptance criteria
1. Analysis is not visible or reachable from any screen.
2. The Coach View home page shows no empty slot and its alignment is correct in portrait and landscape.
3. Gamepad navigation skips no item and reaches no dead target.
4. Coach View, Spectator View and Match Reports display the same data as before.
5. No orphan code or i18n keys related to Analysis remain.

---

## Clarifications

| # | Question | Answer | Status |
|---|---|---|---|
| 1 | Which Coach pages remain after REQ1? | All pages accessible from Coach View, except Analysis (REQ2). | Closed – 2026-11-30 |
| 2 | Where is Analysis accessible? | From the Coach View home page. | Closed – 2026-11-30 |

---

## Change log

| Date | Change |
|---|---|
| 2026-11-30 | File created with REQ1 and REQ2 |
| 2026-11-30 | Clarifications 1 and 2 closed; REQ1 and REQ2 scoped to the Coach View home page |
| 2026-11-30 | REQ1 and REQ2 done (branch `coach-simplify`): configurator, profiles and « Analyse » removed; fixed tab bar `js/coach-nav.js`; specs UI-COACH 1.6, UI-COACH-HOME 1.7 (`-18`), UI-COACH-INSIGHTS 2.4; UI-COACH-CONFIG, UI-COACH-PROFILES, UI-COACH-PROFILES-SCOPES and UI-COACH-INSIGHTS-ADVANCED archived |
| 2026-11-30 | All requests done: moved from `TO_DO/` to `docs/archive/change-requests/` |
