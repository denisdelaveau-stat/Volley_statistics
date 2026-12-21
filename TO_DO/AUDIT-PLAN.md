# Plan de remise à niveau — suite de l'audit du 2026-12-19 : ce qui reste

Source : `docs/archive/AUDIT-2026-12-19.md`. Seules les tâches non faites restent ici (règle du 2026-12-20) : F1 à F5,
D1 à D5, lot A points 1 et 2, lot B, le lot C et le point 4 du lot D sont faits et décrits dans les specs.
Chaque lot = une branche, GO TEST, GO BUILD, une PR.

## Lots de travail

### Lot A — Sécurité et robustesse
3. Fonction serveur `notify-match-start` : comparaison du secret en temps constant et marquage « envoyé » avant l'envoi
   (évite le double envoi). Avec le setup push (`TO_DO/RELEASE-1.0.md` §2).

### Lot D — Specs et documentation (GO SPEC)
1. Mettre à jour SYS-ARCH (pages, dépendances, ordre de chargement), SYS-PWA (nom, push, précache), SYS-DATA et SYS-JSON (`entryMode`, `focus`, `setStarts`), DOM-ROTATION, UI-HUB, UI-REPORTS.
2. Corriger les contradictions : `detailLevel`, push dans UI-SPECTATOR-FOLLOW, 44 px contre 28 px, modèle joueur de UI-TEAMS.
3. UI-ADMIN : passer en Current la partie construite (C1), le reste dans `docs/BACKLOG.md`. (SYS-SHARE et SYS-SERVER sont promus ; What Matters Now est décrit par UI-SPECTATOR-16.)
5. En-têtes `Spec:` orphelins dans le code ; ajouter les en-têtes manquants des modules principaux.
6. Vérificateur de specs : refuser « Not built » dans une spec Current, contrôler en-tête et historique, et les identifiants cités.
7. Supprimer `COPY_INSTRUCTIONS.md` et `SOURCE_MANIFEST_v1.28.0.txt` ; compléter le README.

### Lot E — Tests plus rapides et plus solides (reste après la build 518)
Fait en build 518 (suite complète 17 min 28 s → environ 6 min, `docs/specs/SYS-QA.md` v1.12, SYS-QA-16 à -19).
Reste :
1. Fixtures communes : erreurs de page, ouverture de l'app, `calls()` ; plus d'imports entre fichiers de test (une trentaine, par exemple `STUB` de `tests/home/test_account.py`) ; conftest de `test_sys` importé proprement.
2. `tests/test_sys/test_supporters.py` : attentes fixes à remplacer par des attentes d'état. Il faut le serveur de test pour le vérifier : `run.ps1` ou le job nocturne.

### Lot F — Code partagé (P2, environ 1 journée)
1. Centraliser dans `shared-*` : échappement HTML, lecture du stockage, clés de stockage, `pct`, score de set, set décisif, lecture du hash, format de l'heure.
2. Retirer le code mort : gestionnaire `#homeCoach` (`coach.js:223`), alias `VolleyMatchLibrary`, nettoyages hérités au démarrage.
3. Ne plus comparer le match démo entier à chaque ouverture (numéro de version).
4. `runtime-input.js` : garder les événements parsés en mémoire entre deux appels.

### Lot G — Accessibilité et i18n (P2, environ ½ journée)
1. Focus des boîtes de dialogue maison (ouverture, Échap, retour) ; `role="dialog"` retiré de l'écran d'accueil.
2. Noms accessibles des boutons ✕ et ‹.
3. Plus de texte sous 11 px.
4. Console admin et panneau manette passés par i18n ; textes en dur restants (`match-hub.js:1628`, `index.html:53`, `js/coach-core.js:90`).

Le lot H (découpage des gros fichiers, chargement à la demande, CSP, axe, archive Vosk) est après la 1.0 :
`docs/BACKLOG.md` §6.
