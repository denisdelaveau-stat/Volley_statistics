# Plan de l'audit du 27/12/2026

Source : `docs/archive/AUDIT-2026-12-27.md` (rapport complet, note 7,5/10). Un lot à la fois, sur sa branche, avec la
chaîne habituelle (skill `audit-lot`). Fait : lot A (process).

## B — Version 1.30.0
`VERSION`, `CHANGELOG.md`, `RELEASE_NOTES.md`, tag ; README, `docs/ARCHITECTURE.md` et `docs/BASE_DE_DONNEES.md`
remis à jour (migrations 041 à 048).

## C — Relecture des specs en retard
Fait le 27/12 (C1) : l'alerte `tools/spec_freshness.py` (rappel du pre-push, étape 1 de go-spec, SYS-FACTORY-57) ;
20 specs relues contre le diff de leurs sources, dont SYS-ARCH (huit pages, ordre de chargement vérifié par
`tests/unit/arch-load-order.test.js`), SYS-QA et SYS-SEC (SYS-SEC-13).

Fait le 27/12 (C2) : les 13 specs relues exigence par exigence. Écarts corrigés : UI-SPECTATOR-RANKING-06 (unité par
catégorie : aces, « bonnes », « en jeu », « pts » seulement en attaque et au bloc, test ajouté), UI-COACH-TEAM-SHEET-08
(palmarès MVP sur « ÉQUIPE »), UI-REPORTS-GENERATION-11 (bloc MVP sur la couverture), UI-SUBS-02 (« faire un
remplacement ») et le cas « stockage plein » d'UI-SUBS. `python tools/spec_freshness.py` : aucune spec en retard.

## D — Couverture mesurée
Couverture JavaScript des tests navigateur (Chromium) dans la CI, avec rapport et seuil ; pgTAP pour la migration
041 ; stabiliser la suite de nuit (2 échecs sur 5 au 27/12).

Fait le 27/12 : la couverture est mesurée dans la CI (`tools/js_coverage.py`, SYS-QA-20 ; rapport dans le résumé du
run et en artefact ; première mesure 92,4 % des lignes de code, plancher 90 % dans `tests.yml`) ; `041_no_photos.test.sql` (4 vérifications : chaque migration de 001 à
049 a maintenant ses tests) ; les deux nuits rouges : le 25/12, un test resté sur l'ancien titre de la console (corrigé le jour même), le
24/12, la page spectateur dans WebKit qui manque son événement « load » sous la charge (mesurée maintenant une fois
dessinée).

## E — Console découpée
`js/admin.js` (5 459 lignes) en un fichier par page ; une seule fonction `esc` (aujourd'hui 4) ; tests unitaires des
parties pures. Aucun changement visible attendu, vérifié par captures (`--only console`).

Fait le 27/12 : `js/admin.js` (5 460 lignes) devient un noyau de 1 520 lignes (modèle, état, appels au serveur, cadre,
listes, connexion) et six fichiers de pages `js/admin-page-*.js` (club, calendrier et publication, joueurs et
composition, plateforme, staff, matchs), installés sur le noyau `K`. Le code des pages est inchangé ; un appel vers une
autre page passe par `K`. Un seul `esc` : `VolleyDom.esc` (`js/match-mvp.js` n'a plus sa copie). Vérifié par les 107
tests de la console, `tests/unit/admin-pages.test.js` (chaque nom lu sur `K` est fourni) et les captures de la console
(79 écrans sur 80 identiques, le dernier à 11 pixels d'anticrénelage près). Les parties pures restent testées par
`admin-model.test.js` ; la couverture mesurée (lot D) suit le reste.

## F — Ménage
Ranger `docs/` (20 fichiers en vrac, anciennes captures `docs/screens_*`), sortir les gros binaires (modèle Vosk
41 Mo, .docx, PDF en double avec `site/downloads/`), classes CSS mortes confirmées par captures, stash et note périmée.
Réécrire l'historique Git : seulement sur décision du product owner.

Fait le 27/12 : `docs/` rangé (anciennes captures `screens_v*`, `.docx`, images et PDF de 2025, 12 images que rien ne
cite : vers `docs/archive/legacy/`; la validation visuelle vers `docs/archive/visual-validation/`); les deux guides PDF
en un seul exemplaire, `site/downloads/`; les résultats de tests v1.26 à v1.28 vers `docs/archive/test-results/`;
13 classes CSS mortes retirées (40 règles, 234 lignes), vérifié par captures (203 écrans sur 204 identiques, le dernier
à 4 pixels d'anticrénelage près); le stash « Espace club » et la note du 24/12 supprimés.
Gardés, sur décision à prendre : le modèle Vosk (41 Mo) reste dans `models/` tant que le site est servi par GitHub
Pages (le même domaine que l'application l'exige, SYS-ARCH-01) ; il sortira avec le passage à Cloudflare Pages
(`Backlog/CLOUDFLARE-PAGES.md`, limite de 25 Mo par fichier). Sortir un fichier de l'arbre n'allège pas le dépôt
(168 Mo de packs) : seule une réécriture de l'historique le ferait, sur votre décision.

## G — Sécurité
Passe de l'agent `reviewer` sur les 153 affectations `innerHTML` et sur les fonctions serveur des migrations 041 à 048.
