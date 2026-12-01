# VolleyLive – Change Requests

**Document owner:** Denis Delaveau
**Created:** 2026-12-01
**Last updated:** 2026-12-01

This file tracks interface change requests for VolleyLive. New requests are appended with the next REQ number.
REQ1 and REQ2 are archived in `docs/archive/change-requests/VolleyLive_Change_Requests.md`.

---

## Summary

| ID | Title | Area | Type | Priority | Status | Date |
|---|---|---|---|---|---|---|
| REQ3 | Coach home thumbnails that look like their pages | Coach View – Accueil | Redesign | High | Done | 2026-12-01 |

**Status values:** Open · In progress · Done · Validated · Rejected

---

## REQ3 – Coach home thumbnails that look like their pages

| Field | Value |
|---|---|
| Area | Coach View – Accueil (UI-COACH-HOME) |
| Type | Redesign |
| Priority | High |
| Status | Done |
| Requested by | Denis Delaveau |

### Description
The home thumbnails do not represent their pages and are too basic for the app. Each thumbnail becomes a small
version of its page: the page's signature element in the same visual style, readable on the iPad, with the page
values (option « mini-page fidèle » chosen on 2026-12-01, against a scaled-down screenshot of the page).

### Expected behaviour
| Card | Thumbnail |
|---|---|
| Vue coach | Scoreboard with the ball beside the serving team; the six indicators of the page (Side-out, Break point, Efficacité attaque, Réception +, Service, Bloc) with their status dot. |
| Alertes | The « Maintenant » alert cards (badge, title, evidence), then the latest lines of « Historique du set »; « Rien à signaler » when there is nothing. |
| LIVE COURT | Rotation and phase; the six player cards with their status border (good / watch / difficulty), number, name, role and efficiency; the last 12 rallies W / L. |
| Équipe | P1–P6 tabs with their differential (shown rotation in the accent colour, weak one in yellow) and the line-up of that rotation on the orange court. |
| Joueurs | Top 5 of the page ranking (same filters, current set): rank, role bubble, name, position, delta; first row highlighted. |
| Part & efficacité | The player the page opens on, PART / EFFICACITÉ / % POINTS, share by rotation. |
| Temps mort, Fin de set | Score line, the four indicators (Side-out, Break point, Fautes directes, Série max) and the score-gap chart with the runs. |

Also fixed: the « Part & efficacité » card opened on the player last chosen in « Joueurs » instead of the OPP it
shows; « 1 alerte(s) active(s) » becomes « 1 alerte active » / « n alertes actives ».

### Acceptance
- Each thumbnail is recognisable as its page and its values equal the page values.
- Text at least 11 px in thumbnails; the six first cards fit iPad landscape with little scroll.
- Tests: `tests/coach/test_coach_home.py::test_previews_show_the_page_in_small_with_the_page_values`,
  `::test_attack_card_opens_on_the_player_it_shows`.

### Findings for the next pages of the review
- « Équipe »: the court shows the theoretical line-up of the rotation (#11, #4) while LIVE COURT shows the players
  really on court (#6 for #11, libero #8). To decide during the « Équipe » review.
- « Temps mort » and « Fin de set » have the same layout (duplicate candidate).
- LIVE COURT uses its own header (« VolleyLive Insight », HOME / AWAY) unlike the other pages.

---

## Change log

| Date | Change |
|---|---|
| 2026-12-01 | File created with REQ3 (Accueil review, page 1) |
| 2026-12-01 | REQ3 done (branch `coach-review`); spec UI-COACH-HOME 1.8 |
