# UI-COACH-MVP — Coach View: post-match MVP selection

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-MVP` |
| Status | Draft (mock-ups to validate, nothing built) |
| Version | 0.1 |
| Applies to | Slices M1 (coach screen and storage), M2 (report and history), M3 (Spectator View announcement) |
| Last review | 2026-12-22 |
| Source of truth | None yet. |
| Related specs | UI-CAPTURE-17 (end of match), UI-COACH-SET-SUMMARY (automatic opening over the capture), DOM-MATCH-13 (entry modes), DOM-STATS-09 and -10 (skill efficiencies), UI-PLAYER-CARD, UI-REPORTS, UI-SPECTATOR-CELEBRATIONS, SYS-JSON, SYS-SHARE-26 (first name and number in public views), SYS-I18N, SYS-DESIGN |

Aligned on 2026-12-22 from the external document « Volley Horizon — Post-Match MVP Selection, functional and
implementation specification v1.0 ». The external text is the brief; this draft says how it fits the application as
built and records the product owner's decisions.

## 1. Decisions of the product owner (2026-12-22)

| # | Decision |
|---|---|
| D1 | Built **now**, in slices: M1 coach screen and storage, M2 match report and MVP history, M3 MVP announcement in the Spectator View. **M1, M2, M3 and M4a (card without photo) are built** (`docs/specs/UI-COACH-MVP.md` 1.3); M4b stays here: club logo, team photo, cut-out player photo (PNG, with consent), all stored on the device. |
| D2 | The decision is stored **in the match** (`match.mvp`), not in a separate server table: it works offline, syncs with the match and reaches the spectators through the shared match. No migration. Who may change it = who may change the match (its owner; club roles are slice B, after 1.0). |
| D3 | « Meilleur passeur » is ranked by **attack on his sets** (DOM-STATS-10, `attackOnSets`): the capture does not grade the pass (DOM-STATS-09), so there are no « assists ». |
| D5 | Screen layout: variant **A** (three columns: attackers, defenders, setter; the three other choices below), with the ranking defaults P3 and P4 (2026-12-22). |
| D6 | An **MVP card image** (slice M4): a PNG made from the decision, in the codes of professional clubs' « MVP / Player of the Match » visuals (no real club's logo or charter), to hang on the club's future « Hall of Fame » wall and to share on Instagram (4:5 feed 1080 × 1350, story 1080 × 1920; « Partager » uses the phone's share sheet, « Télécharger » saves the file). Look **A « affiche jour de match »** with a smaller player band (decision of 2026-12-22), validated on 2026-12-22 in two versions: **without photo** (reference) and **with photo** when the player's photo exists (the cut-out player on the right, faded into the club gradient; « MVP » smaller, clear of the face). The club logo sits top left (it replaces the club name) and the gradient takes the club colours. Open: how the club adds its logo and a cut-out photo (at least 1000 px high; the mock-up used a 200 px photo, too small), the consent for the photo, and its privacy review (SYS-SHARE-26). |
| D4 | The screen **opens by itself** after « MATCH TERMINÉ », over the capture, like the end-of-set « Synthèse »; « Passer » closes it and a « MVP » button brings it back later. |

## 2. Defaults proposed (to confirm on the mock-ups)

| # | Default |
|---|---|
| P1 | Our team only (the opponent has no recorded players). |
| P2 | Entry modes: COMPLET = the brief's ADVANCED (ranking); JOUEUR = FOCUS (the followed player's figures as context, no ranking); SCORE = BASIC (no ranking, « Toute l'équipe », « Pas de MVP », and « Autre joueur » as a manual pick when a roster exists). |
| P3 | Minimum samples, set in `VolleyCoachConfig`: 5 attacks (attackers), 5 defence actions (defenders), 10 team attacks after his sets (setter). Below them the player is not ranked; an empty group shows « Pas assez de données ». |
| P4 | Ranking: attackers by attack efficiency, then points; defenders by balls kept in play, then defence rate (the capture records no defence point, DOM-THRESHOLDS-04); setter by attack on his sets, then volume. Ties: more actions, then the lower shirt number. |
| P5 | A player may appear in two groups; choosing him gives one award (one `match.mvp`). |
| P6 | « Passer » writes nothing (undecided); « Pas de MVP » is saved. A later change keeps the first author and date and adds the update date. Stats changes never rewrite a saved decision. |

## 3. Data (M1)

`match.mvp` (absent = undecided): `{ type: 'PLAYER' | 'TEAM' | 'NONE', number, name, source: 'RECOMMENDED' |
'OTHER_PLAYER' | 'TEAM' | 'NONE', group: 'ATTACKER' | 'DEFENDER' | 'SETTER' | null, decidedAt, updatedAt }`.
The player key is the shirt number of the match roster (Capture v1); the name is a snapshot. The unified JSON (SYS-JSON)
maps it to `playerId`. Public views show the number and first name only (SYS-SHARE-26).

## 4. Player photo and club logo (M4, to add to UI-TEAMS when built)

Asked by the product owner on 2026-12-22: the team and player creation (UI-TEAMS, « Équipes ») must let the coach add
a **photo on the player record**, used by the MVP card (D6). To specify with M4:

- On the player record: « Ajouter une photo » (camera or photo library), preview, « Remplacer », « Supprimer »; the
  player cut out from the background for the card (automatic, with a check before saving); at least 1000 px high.
- Consent: a box « Le joueur (ou ses parents s'il a moins de 15 ans) accepte l'usage de sa photo sur la carte MVP »
  is needed before saving; the privacy page (privacy.html) says what the photo is used for and how to delete it.
- Asked the same day: on the **club record**, « Ajouter le logo du club » (PNG or SVG, transparent background kept,
  preview, « Remplacer », « Supprimer »); every team of the club uses it; the card shows it top left in place of the
  club name.
- Asked the same day: on the **team record**, « Ajouter la photo de l'équipe » (preview, « Remplacer », « Supprimer »,
  at least 1080 px wide); the « Toute l'équipe » card uses it the way the player card uses the player's photo; the same
  consent and privacy rules as the player photo apply (every player on it).
- Open: the photo kept on the device only, or synced with the team (server storage, privacy review SYS-SHARE-26).

## 5. Still to write

Requirements by slice, states (offline, no roster, match reopened by a deleted last point), accessibility (44 px
targets, check mark on top of colour, live-region message), and the traceability, once the mock-ups are chosen.
