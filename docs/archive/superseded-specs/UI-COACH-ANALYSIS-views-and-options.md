# UI-COACH-ANALYSIS — saved views, options pane and player picker (abandoned)

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-ANALYSIS` (removed requirements) |
| Status | Superseded (2026-12-08) |
| Version | Extract of the draft 1.2 |
| Reason | Product decision of 2026-12-08 (D1): no saved views and no options pane, because the Coach View has no user configuration (REQ1, REQ2); the choice of the display is the four buttons built in the page; the players are chosen in « Équipe », so the player picker and the pane « ÉQUIPE » of the draft are not needed. The hero of a single player is not needed either (one selected player opens his sheet) and « Effacer la sélection » is the one of « Équipe ». |

## Requirements removed

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-31` | The pane shows the title `ÉQUIPE`, the caption `1 à 4 joueurs · même poste par défaut` (or `postes mélangés autorisés` when mixed is on), up to four player chips followed by a dashed `+ Ajouter` square while fewer than four are chosen, a tag (`{Postes} · même poste`, for example `Pointus · même poste`, or `Postes mixtes` or `Aucun joueur`) and the checkbox `Comparer plusieurs postes`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-32` | A chip is a square (side 96 to 128 px, 2 px border in the slot colour) with the number (italic heavy, slot colour), the surname (uppercase, bold, one line, ellipsis), a bottom momentum strip (26 px, 3 px top border, arrow and word in the momentum colour) and a check circle of 22 px in a 44 × 44 px hit zone at the top-right that removes the player (accessible name `Retirer {NOM}`). | Product decision (REF1); SYS-DESIGN-04 |
| `UI-COACH-ANALYSIS-33` | A player receives the lowest free slot (cyan, lavender, amber, off-white) when he is added; the slot is kept while he stays selected and is reused when freed; players are always displayed in slot order, never re-sorted by value. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-34` | A fifth player is refused with the toast `Quatre joueurs au maximum.`; a player with the status `UNAVAILABLE` cannot be added. | Product decision (REF1); O8 |
| `UI-COACH-ANALYSIS-35` | By default only players of the same position can be selected: adding another position is refused with `Autre poste : activez « Comparer plusieurs postes » pour les mélanger.`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-36` | With `Comparer plusieurs postes` on, positions can be mixed and the note of `-65` is shown in the result; turning it off with several positions selected removes the players whose position differs from the first selected, with the toast `{n} joueur(s) retiré(s) : autre poste.`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-37` | When the first player is added while no action is selected, his available actions are pre-selected. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-38` | `+ Ajouter` opens the modal dialog `Choisir un joueur`: a header with the title and `Fermer`, the caption `{n}/4 choisis` (plus ` · {Postes} uniquement` when positions are locked), position tabs, and a grid of square player cards sorted by position group then jersey number, each with number, surname, position and a momentum band. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-39` | The picker tabs are `Tous` and one tab per position, S, OH, MB, OPP, L, as the position filters of « Joueurs » and « Rallye Matrix » (the prototype used the French names `Réceptionneurs`, `Pointus`, `Centraux`, `Passeurs`, `Libéros`, which stay as the accessible names of the tabs). | Product decision (REF1); UI-COACH-PLAYERS-01, UI-COACH-MATRIX-09 (O13) |
| `UI-COACH-ANALYSIS-40` | A picker card that cannot be chosen is disabled and states its reason: `Indisponible`, `Maximum atteint` or `Autre poste`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-41` | In the picker, tapping a chosen card removes it and the dialog stays open so that several players can be added; `Escape`, `Fermer` or a tap on the backdrop closes it; focus is trapped inside while it is open and returned to the opener on close. | Product decision (REF1); WCAG 2.1.2 |
| `UI-COACH-ANALYSIS-42` | `Effacer la sélection` empties the players and the actions and clears the active view. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-48` | The pane holds three native dropdowns (dark colour scheme, minimum height 46 px): `PÉRIODE` and `AFFICHAGE` side by side, `VUES` over the full width below. | Product decision (REF1, v2); SYS-DESIGN-04 |
| `UI-COACH-ANALYSIS-49` | `PÉRIODE` offers `Set en cours` (default), `Match` and `Récent`; changing it recomputes everything and keeps the focus on the dropdown. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-51` | The display is part of the view signature: changing it on a loaded view marks the view `(modifiée)`; changing it keeps players, actions and period; switching away from the radar clears any radar detail selection. | Product decision (v2) |
| `UI-COACH-ANALYSIS-52` | `VUES` lists, in this order: the placeholder `Vues enregistrées…` (selected when no view is active), the starter views `Mes pointus`, `Réceptionneurs`, `Passeurs` (table in §6.7), the user views, and `+ Enregistrer la sélection…` (disabled when no player or no action is selected). `Mes pointus` is loaded when the page opens. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-53` | Choosing a view replaces the players, the actions, the period, the mixed flag and the display, and keeps the focus on the dropdown. | Product decision (REF1, v2) |
| `UI-COACH-ANALYSIS-54` | `+ Enregistrer la sélection…` opens an inline form: a field `Nom de la vue` (pre-filled, for example `Mes pointus · attaque + bloc + défense`, 40 characters at most), `Enregistrer` and `Annuler`; `Enter` in the field saves. A saved view becomes the active view and the toast `Vue enregistrée.` is shown. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-55` | At most 8 user views are kept; beyond that the toast `Huit vues enregistrées au maximum.` is shown and nothing is saved. | Product decision (REF1); O8 |
| `UI-COACH-ANALYSIS-56` | A `×` button next to the dropdown appears when a user view is active; it deletes the view (toast `Vue supprimée.`); starter views cannot be deleted. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-57` | When the current configuration differs from the active view, its entry reads `{nom} (modifiée)`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-58` | User views are stored on the device and survive a reload; the key is defined once in `VolleyDomain.STORAGE`, versioned and listed in SYS-DATA 6.1 (proposed `volleyLive.analysisViews.v1`; the prototype key is `vl-views`); a stored value that cannot be read gives no user view and no error. Synchronisation between devices is out of scope (O6). | SYS-DATA-02, -06; Product decision (REF1) |
| `UI-COACH-ANALYSIS-59` | A view saved before the display option existed is read with the display `bar`. | Compatibility (v2) |
| `UI-COACH-ANALYSIS-72` | With one player the hero of `-60` is followed by the same one-row table (or radar, or trend) for that player, with no best-level frame. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-88` | `Effacer la sélection` is enabled when something is selected and behaves as `-42`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-97` | REF1 (Bars display only) is the validated baseline and is never modified; v2 adds `AFFICHAGE` (`Barres`, `Radar`, `Tendance`), the legend variants, the radar and trend renderers and the `display` field of the views, and becomes REF2 once validated; everything else is unchanged between REF1 and v2. | Product decision |

## Data sections removed

### 6.7 View (saved configuration) and starter views

```json
{
  "id": "u1733241600000",
  "name": "Mes pointus · attaque + bloc + défense",
  "subtitle": "attaque + bloc + défense",
  "playerIds": [9, 14],
  "actions": ["a", "b", "d"],
  "period": "set",
  "mixedPositions": false,
  "display": "bar",
  "fixed": false
}
```

`period` ∈ `set | match | recent`; `display` ∈ `bar | radar | trend` (`-59`); `fixed` is true for a starter view.

| Starter view | Players (prototype) | Actions | Period | Display |
|---|---|---|---|---|
| `Mes pointus` (loaded at start) | #9, #14 | attack, block, defence | set | bars |
| `Réceptionneurs` | #7, #12 | reception | set | bars |
| `Passeurs` | #4, #11 | set, defence | set | bars |

The period applies as follows: `set` the current set, `match` the whole match to date, `recent` the last 10 eligible
actions per player and indicator (`-27`).


### 6.9 Storage

User views: one versioned key (`-58`), a list of at most 8 views of §6.7 without the starter views. Nothing else is
stored.

