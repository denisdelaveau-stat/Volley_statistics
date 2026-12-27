# Plan de l'audit du 27/12/2026

Source : `docs/archive/AUDIT-2026-12-27.md` (rapport complet, note 7,5/10). Un lot à la fois, sur sa branche, avec la
chaîne habituelle (skill `audit-lot`). Fait : lot A (process).

## B — Version 1.30.0
`VERSION`, `CHANGELOG.md`, `RELEASE_NOTES.md`, tag ; README, `docs/ARCHITECTURE.md` et `docs/BASE_DE_DONNEES.md`
remis à jour (migrations 041 à 048).

## C — Relecture des specs en retard
Les 33 specs dont une source a changé après la date « Last review » (liste dans le rapport) ; une alerte automatique
dans `tests/unit/specs.test.js` (ou un outil) quand une source change après la relecture.

## D — Couverture mesurée
Couverture JavaScript des tests navigateur (Chromium) dans la CI, avec rapport et seuil ; pgTAP pour la migration
041 ; stabiliser la suite de nuit (2 échecs sur 5 au 27/12).

## E — Console découpée
`js/admin.js` (5 459 lignes) en un fichier par page ; une seule fonction `esc` (aujourd'hui 4) ; tests unitaires des
parties pures. Aucun changement visible attendu, vérifié par captures (`--only console`).

## F — Ménage
Ranger `docs/` (20 fichiers en vrac, anciennes captures `docs/screens_*`), sortir les gros binaires (modèle Vosk
41 Mo, .docx, PDF en double avec `site/downloads/`), classes CSS mortes confirmées par captures, stash et note périmée.
Réécrire l'historique Git : seulement sur décision du product owner.

## G — Sécurité
Passe de l'agent `reviewer` sur les 153 affectations `innerHTML` et sur les fonctions serveur des migrations 041 à 048.
