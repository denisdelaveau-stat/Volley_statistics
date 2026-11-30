# Coach View – Page-by-page review plan

**Document owner:** Denis Delaveau
**Created:** 2026-11-30
**Status:** Planned (next work session)
**Branch:** `coach-review`

Goal: review every Coach View interface one by one, find duplicated information, check the layout, and validate each
page. The Coach View targets the iPad; LIVE COURT is its core. Follows REQ1 and REQ2
(done, archived in `docs/archive/change-requests/VolleyLive_Change_Requests.md`): configurator, profiles and « Analyse » removed.

---

## 1. Preparation (before the walk-through)

| # | Task | Output |
|---|---|---|
| P1 | Screenshots of every page, iPad landscape (1180 × 820) and portrait (820 × 1180) | One image per page and orientation |
| P2 | Three data states: live match (set in progress), replay, no match — fixture `tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json` | Same set of images per state |
| P3 | Contact sheet per page (landscape and portrait side by side) | Review board |
| P4 | Information × page matrix: every indicator and the pages that show it | Duplicate map (section 4) |
| P5 | Layout checks measured automatically: first screen without scroll, text sizes, touch targets, overflow | Layout report per page |

## 2. Review order (order of use during a match)

| # | Page | View id | Spec | Validated |
|---|---|---|---|---|
| 1 | Accueil (cards, order, previews) | `home` | UI-COACH-HOME | ☐ |
| 2 | Vue coach | `overview` | UI-COACH | ☐ |
| 3 | LIVE COURT | `live-court` | UI-COACH-LIVE | ☐ |
| 4 | PLAYER FOCUS | `player-focus` | UI-COACH-LIVE | ☐ |
| 5 | Alertes | `insights` | UI-COACH-INSIGHTS | ☐ |
| 6 | Temps mort | `timeout` | UI-COACH-SET-SUMMARY | ☐ |
| 7 | Équipe (rotations) | `rotations` | UI-COACH-ROTATIONS | ☐ |
| 8 | Joueurs | `players` | UI-COACH-PLAYERS | ☐ |
| 9 | Détail joueur | `detail` | UI-COACH-PLAYERS | ☐ |
| 10 | Part & efficacité | `attack` | UI-COACH-OPP | ☐ |
| 11 | Fin de set | `set-summary` | UI-COACH-SET-SUMMARY | ☐ |
| 12 | No match and replay states | — | UI-COACH, UI-COACH-HOME | ☐ |
| 13 | Tab bar order and home card order | — | UI-COACH-02, UI-COACH-HOME-03 | ☐ |

## 3. Checklist for each page

**Duplicates**
- Which information is already shown on another page?
- Where should it live (single owner page)? Elsewhere: remove, or keep a short link to the owner page.

**Layout**
- The essential information is visible on the first screen, without scrolling (landscape and portrait).
- Alignment, spacing and grid consistent with the other pages.
- Readable at arm's length: values large enough, text at least 13 px (11 px inside previews).
- Touch targets at least 44 px; no hover-only behaviour.
- Correct in the four themes (Nuit, Carbone, Clair, Intense).

**Decision (by Denis)**
- Keep · Move · Remove · Change.
- The page is ticked « Validated » in section 2 once the decision is taken.

## 4. Duplicate candidates (to confirm in P4)

| Information | Pages where it appears |
|---|---|
| Side-out % / break-point % | Vue coach, Temps mort, Fin de set, home previews |
| Score-gap chart | Temps mort, Fin de set |
| Weak rotation | Alertes, Équipe, Temps mort (pistes), Fin de set |
| Player statistics | Joueurs, Détail joueur, PLAYER FOCUS, Fin de set, Part & efficacité (OPP) |
| Runs of points | Vue coach (« Dynamique · 10 derniers points »), Alertes, Temps mort |
| « Pistes » / insights | Temps mort, Fin de set, Alertes |
| Court with the six players | LIVE COURT, Équipe (rotation court), home preview |

## 5. After the decisions

1. Each decision becomes a change request REQ3, REQ4… in a new `TO_DO/VolleyLive_Change_Requests.md` (moved to `docs/archive/change-requests/` once done).
2. Implementation in batches on `coach-review`: code, specs (version and history), tests.
3. Push; check on the iPad (GitHub Pages on the branch).
4. Merge into `main` only when asked.

## 6. Open questions for the start of the session

| # | Question | Answer |
|---|---|---|
| 1 | Reference orientation on the iPad: landscape, portrait, or both? | — |
| 2 | Themes to check: the four, or Nuit only? | — |

---

## Change log

| Date | Change |
|---|---|
| 2026-11-30 | Plan created |
