# Mémo : activer la lecture du site de la FFVolley (`FFVB_PERMISSION`)

*Pour le propriétaire du produit. État au 23 décembre 2026 : code prêt, lecture **désactivée**.*

## Ce que c'est
Un travail GitHub (« Official calendar », `.github/workflows/official-sync.yml`) lit les pages officielles liées dans la
console (calendrier et classement) et les range dans la base. Il ne démarre que si la variable de dépôt
`FFVB_PERMISSION` vaut exactement `granted`. Sans elle : rien n'est lu, le script affiche « désactivé ».

Rythme décidé le 23 décembre 2026 : **une fois par semaine, le dimanche à 19 h UTC** (20 h ou 21 h en France), plus une
**première lecture à la main** quand une page vient d'être liée. Une source est relue si elle n'a pas été lue depuis
6 jours ; un classement est signalé « ancien » après 8 jours (spec `SYS-OFFICIAL`, migration 031).

## Avant d'activer : décision à prendre
Les mentions légales de la FFVB demandent une autorisation expresse préalable. La lettre de demande est préparée
(`SYS-OFFICIAL-01`). Activer sans réponse est ta décision et ton risque ; le code ne le fait jamais lui-même.

## Pré-requis techniques
1. Migrations **027** (calendrier officiel) et **031** (rythme hebdomadaire) appliquées sur le projet visé (le projet
   test aujourd'hui, la production plus tard).
2. Secret de dépôt **`OFFICIAL_SYNC_DB_URL`** : la chaîne de connexion de ce projet (Supabase, « Session pooler » si
   le réseau de GitHub n'est pas en IPv6). Il change quand on passe à la production.
3. Dans la console, au moins une équipe avec sa page officielle liée (fiche de l’équipe, bloc « Compétition
   officielle (FFVolley) » : coller l’adresse, puis « Vérifier le lien ») et **confirmée** (choisir l’équipe dans la poule).

## Activer (5 minutes)
1. GitHub › le dépôt › **Settings** › **Secrets and variables** › **Actions** › onglet **Variables** ›
   **New repository variable** : nom `FFVB_PERMISSION`, valeur `granted`.
2. Vérifier l'onglet **Secrets** : `OFFICIAL_SYNC_DB_URL` est présent.
3. **Première lecture** : onglet **Actions** › « Official calendar » › **Run workflow** (branche `main`).
4. Le travail doit finir en vert. Dans la console, le bloc de l’équipe passe à « Connecté » ; sur la page publique du
   club, le classement et la languette rouge « ★ LEADER » (équipe en tête) apparaissent.

## Vérifier
- Actions › « Official calendar » : le dernier passage est vert, et un passage le dimanche soir.
- Console, bloc de l’équipe : « Connecté » (sinon « dernière lecture en échec » avec la raison).
- Un échec de lecture donne un code court dans la console (redirection, HTTP, page introuvable…), jamais le contenu.

## Couper
Supprimer la variable `FFVB_PERMISSION` (ou changer sa valeur). Le travail ne démarre plus ; les données déjà lues
restent affichées jusqu'à devenir « anciennes » (8 jours). Retirer le lien d'une équipe garde ses matchs importés comme
des matchs planifiés ordinaires.

## Rappels
- Le bouton « Mettre à jour » de la console attend le prochain passage (dimanche) ou un lancement à la main.
- La lecture suit les règles de `SYS-OFFICIAL-05` : une page à la fois, 2 s entre deux pages, aucune redirection suivie,
  HTML seulement, identité générique.
- Rien n'est lu pour un club non listé dans l'annuaire.
