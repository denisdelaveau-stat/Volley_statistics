# UI-COACH-ROSTER-NEXT — what the page « Équipe » does not do yet

Notes, not a spec. The page « Équipe » is built and specified in [UI-COACH-ROSTER](../docs/specs/UI-COACH-ROSTER.md)
(version 2.0, 2026-12-08). The first draft of 2026-12-07 (`UI-COACH-ROSTER.md` v1.4, « Effectif ») had more than what was
built; this is what stays open, with the decision taken for each.

| # | Item of the draft | State |
|---|---|---|
| 1 | « Comparer avec un autre joueur » on the player sheet: opens « Équipe » with this player selected and the tab of his position | **Built (2026-12-08)**: button « ⇄ Comparer avec un autre joueur » on the sheet (UI-COACH-ROSTER-19, UI-PLAYER-CARD-162). |
| 2 | Live behaviour: a selected player who becomes unavailable is removed with a message (« Joueur indisponible : sélection retirée ») | **Built (2026-12-08)** (UI-COACH-ROSTER-18). |
| 3 | Same-position filter after the first tap (draft of the Duel selection) | Dropped: the selection is free (four players, any position); « Lancer le Duel de poste » needs two of the same position (`UI-COACH-ROSTER-12`). |
| 4 | « Signaux contrastés »: a mark on the card when one indicator rises and another falls (`mixedSignals` of the model) | **Built (2026-12-08)**, variant A: « ⇅ » at the top right of the card (UI-COACH-ROSTER-17). |
| 5 | Momentum arrow and word on the player sheet (« Momentum : ↗ En hausse ») | **Built (2026-12-08)**, variant C: band under the header card (UI-PLAYER-CARD-163). |
| 6 | Players with no jersey data or substitutes of the opponent | Out of scope: our team only. |

The destinations are still drafts: [UI-COACH-DUEL](UI-COACH-DUEL.md) (built: the two-column sheet from the launch;
open: tap detail panel, setter distribution, « Match » tab) and [UI-COACH-ANALYSIS](UI-COACH-ANALYSIS.md) (built: bars,
radar and trend for two to four players; open: team value in the headers, saved views and the options pane).
