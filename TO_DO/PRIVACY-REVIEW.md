# Relecture vie privée — Volley Horizon 1.0

| Champ | Valeur |
|---|---|
| Statut | Brouillon à valider par l'éditeur (TO_DO/RELEASE-1.0 §3) |
| Version | 0.2 |
| Date | 2026-12-17 |
| Exigences | SYS-SHARE-26 (relecture avant toute vraie donnée sur un serveur), SYS-SHARE-14 (conservation), SYS-SEC |
| Décisions du 2026-12-17 | Éditeur particulier ; supporters dès 15 ans ; vues publiques en numéro + prénom ; suppression de compte : les matchs du club restent au club ; conservation sans limite |

Ce document dit quelles données l'appli traite, où, qui les voit, combien de temps, et ce qu'il reste à faire avant
d'ouvrir à de vrais utilisateurs. Il sert de base à la page « Confidentialité » et aux mentions légales.

## 1. Qui est responsable

- **Éditeur et responsable du traitement** : [À COMPLÉTER : nom publié ou mention « particulier, identité connue de
  l'hébergeur »], particulier, à titre non professionnel.
- **Contact vie privée** : [À COMPLÉTER : adresse e-mail dédiée].
- **Sous-traitants et hébergeurs** :
  - Supabase Inc. : base de données, comptes et fonctions serveur. Région Francfort (`eu-central-1`, Union européenne).
  - GitHub Inc. (GitHub Pages) : héberge les fichiers de l'appli et du site. Reçoit l'adresse IP de chaque visiteur
    (journaux techniques de GitHub).
  - Services de notification du navigateur (Apple, Google, Mozilla) : acheminent la notification « match commencé »,
    seulement si le supporter l'a activée.
  - Twitch (Amazon) : uniquement quand un spectateur accepte d'afficher la vidéo (voir §4).

## 2. Les personnes concernées

| Qui | Compte ? | Exemple |
|---|---|---|
| Staff du club (admin, coach, marqueur) | Oui, e-mail + mot de passe | Saisit et analyse les matchs |
| Supporter | Oui, e-mail + mot de passe, **15 ans ou plus** | Suit les équipes de son club, peut ajouter la vidéo |
| Spectateur par lien | Non | Ouvre un lien de match ou de club |
| Joueur | Non, il est saisi par le club | Nom, numéro, poste, actions de jeu ; **souvent mineur** |
| Utilisateur sans serveur | Non | Utilise l'appli seule : tout reste sur son appareil |

## 3. Inventaire des données

### 3.1 Sur l'appareil (stockage du navigateur, jamais envoyé sans synchronisation)

Matchs saisis, rosters (noms, numéros, postes), réglages, choix d'affichage (thème, retard de la vidéo, accord Twitch,
panneaux ouverts), copie hors ligne d'un match suivi par lien. L'utilisateur les efface en vidant les données du site
dans son navigateur.

### 3.2 Sur le serveur (Supabase, Francfort)

| Donnée | Table | Qui la voit | Durée |
|---|---|---|---|
| E-mail, mot de passe (haché) | `auth.users` (Supabase) | Personne dans l'appli ; l'éditeur dans le tableau de bord | Jusqu'à la suppression du compte |
| Nom affiché | `profiles` | Les membres de ses clubs ; le staff et les supporters de confiance voient qui a changé la vidéo | Idem |
| Appartenance à un club, rôle | `club_members` | Les membres du club | Idem, ou jusqu'au retrait par l'admin |
| Abonnements, équipes suivies | `club_subscriptions`, `team_follows` | Le supporter seul ; le club ne voit qu'un **nombre** par équipe | Jusqu'au désabonnement ou à la suppression du compte |
| Appareil pour les notifications (adresse du service, clés) | `push_subscriptions` | Personne (fonction serveur seulement) | Jusqu'à la désactivation, l'expiration chez le fournisseur ou la suppression du compte |
| Matchs et leurs événements (score, actions, rosters avec noms et numéros, notes privées) | `matches`, `match_events` | Les membres du club ; les porteurs d'un lien et les supporters **sans les notes privées** (filtre de publication) | **Sans limite**, jusqu'à suppression par le club ou suppression du compte (voir §6) |
| Joueurs et équipes du club | `players`, `team_memberships`, `club_teams` | L'admin du club | Jusqu'à suppression par l'admin |
| Liens de partage (empreinte du jeton seulement) | `share_links` | Le staff du club | Lien de match : 1 mois ; lien de club : jusqu'à révocation |
| Chaîne Twitch du match, qui l'a changée et quand | `matches.video*` | La chaîne : tous les lecteurs ; l'auteur : seulement ceux qui peuvent la changer | Avec le match |
| File des notifications « match commencé » | `match_notifications` | Personne (fonction serveur) | Avec le match |

### 3.3 Ce que l'appli ne fait pas

Pas de publicité, pas de traceur, pas de mesure d'audience, pas de revente, pas de profilage. Aucun script tiers n'est
chargé, sauf le lecteur Twitch après accord (§4).

## 4. Twitch

Le lecteur Twitch n'est chargé qu'après que le spectateur a accepté « La vidéo est fournie par Twitch. En l'affichant,
votre appareil communique avec Twitch. » (choix gardé sur l'appareil). Dès lors, Twitch reçoit l'adresse IP et les
informations du navigateur, et applique sa propre politique de confidentialité. Celui qui ajoute la chaîne coche « J'ai
l'autorisation de filmer et de diffuser ce match » : l'appli ne vérifie pas cette autorisation, qui reste de sa
responsabilité et de celle du club (droit à l'image des joueurs, surtout mineurs).

## 5. Mineurs

- Un compte supporter est réservé aux personnes de **15 ans ou plus** (âge du consentement numérique en France) :
  case à cocher à la création du compte.
- Les joueurs sont souvent mineurs et n'ont pas de compte. Dans les **vues publiques** (liens de match ou de club,
  supporters), un joueur apparaît par **son numéro et son prénom**, jamais par son nom de famille. Le staff du club voit
  les noms complets. En mode vidéo, seuls les numéros apparaissent déjà (UI-SPECTATOR-VIDEO-17).
- Il revient au club d'avoir l'accord des parents pour saisir et publier les données de jeu, et pour filmer.

## 6. Droits des personnes

- **Accès et portabilité** : l'export JSON d'un match existe déjà ; pour un compte, sur demande au contact.
- **Rectification** : le nom affiché se modifie dans l'appli ; le club corrige les rosters.
- **Effacement** :
  - d'un match : par l'admin du club (à proposer dans l'appli, la fonction serveur existe déjà) ;
  - d'un compte : par la personne, dans l'appli (à construire, migration 010). Les matchs de son club personnel sont
    effacés ; ceux d'un vrai club restent au club, la propriété passe à un autre admin ; le dernier admin d'un club doit
    d'abord nommer un autre admin ou supprimer le club ;
  - d'un joueur : sur demande au club, ou au contact de l'éditeur.
- **Réclamation** : auprès de la CNIL (cnil.fr).
- **Sauvegardes** : sur le projet de production payant, Supabase garde des sauvegardes quotidiennes (7 jours). Une
  donnée effacée disparaît des sauvegardes au bout de cette durée.

## 7. Base légale

- Comptes, synchronisation, partage, notifications : **exécution du service** demandé par l'utilisateur.
- Données des joueurs saisies par le club : **intérêt légitime** du club (suivi sportif), sous sa responsabilité ;
  l'éditeur fournit l'outil.
- Twitch et notifications : **consentement** (accord explicite, retirable).

## 8. Écarts trouvés et actions

| # | Écart | Action | Qui | État |
|---|---|---|---|---|
| 1 | SYS-DATA-01 et SYS-SEC-03 disent « rien n'est envoyé sur le réseau » : faux depuis la synchronisation, les notifications et Twitch | Réécrire ces exigences (local par défaut ; serveur seulement avec un compte ; tiers listés) | moi | Fait (SYS-DATA 1.19, SYS-SEC 1.2) |
| 2 | Aucune page « Confidentialité » ni mentions légales | Page `privacy.html` (FR/EN) dans l'appli et sur le site, liens depuis l'accueil, la création de compte et le pied du site | moi | Appli faite (build 475) ; site à faire (GO WEB) |
| 3 | Pas de limite d'âge pour un compte supporter | Case « J'ai 15 ans ou plus » obligatoire à la création d'un compte | moi | Fait (build 475, UI-HOME-23) |
| 4 | Les vues publiques reçoivent les noms complets des joueurs | Filtre serveur : dans ce que reçoivent les liens et les supporters, le nom devient le prénom (premier mot du nom saisi) ; conseil de saisie « Prénom Nom » | moi | Fait (migration 010, pgTAP vert) |
| 5 | Impossible de supprimer son compte | Migration 010 + bouton « Supprimer mon compte » avec confirmation | moi | Fait (migration 010, build 475, UI-HOME-24) |
| 6 | Pas de bouton pour supprimer un match du serveur | « Supprimer du serveur » pour l'admin du club, avec confirmation | moi | Fait (build 475, UI-LIBRARY-27) |
| 7 | Texte d'autorisation de filmer sans version notée | Noter la version (déjà `consentTextVersion: 1` côté marqueur) et l'ajouter côté supporter | moi | À faire |
| 8 | Éditeur et contact | Nom publié (ou non) et adresse e-mail dédiée | toi | À faire |
| 9 | Validation de cette relecture | Relire, corriger, valider | toi | À faire |
| 10 | Confirmation d'e-mail désactivée sur le projet de test | L'activer en production | toi | À faire (production) |

## 9. Historique

| Version | Date | Changement |
|---|---|---|
| 0.1 | 2026-12-17 | Premier brouillon : inventaire, mineurs, droits, écarts. |
| 0.2 | 2026-12-17 | Colonne « État » : écarts 1 et 3 à 6 corrigés (migration 010, build 475), page de l'appli faite. |
