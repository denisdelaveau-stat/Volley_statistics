# Après la 1.0 : idées et suites retenues

Ce qui n'est pas dans la première version de production (2026-12-20). `Backlog/` ne garde que les points de la
release 1.0 ; ce document garde, en une ligne chacune, les suites qui ajoutent quelque chose à l'appli. Une suite
reprise ici repasse dans `Backlog/`, avec ses maquettes et sa spec, avant d'être construite.

## 1. Vue coach

- Comparer deux matchs (équipe : side-out, break point, attaque, réception, fautes ; rotations P1 à P6) et un joueur
  d'un match à l'autre. À décider : combien de matchs par défaut, et quelles pages les montrent.
- Tendance de l'équipe et de chaque joueur sur les N derniers matchs, avec les chiffres cumulés.
- Rapport de saison consolidé : brouillons [UI-REPORTS-SEASON](future-specs/UI-REPORTS-SEASON.md) et
  [SYS-SUMMARY](future-specs/SYS-SUMMARY.md) (format du résumé de match), à remettre à jour.
- Duel de poste : le reste des champs du panneau de détail, la distribution du passeur, la régularité du libéro, la
  garde de volume des centraux : brouillon [UI-COACH-DUEL-NEXT](future-specs/UI-COACH-DUEL-NEXT.md).

## 2. Saisie

- JOUEUR : changer de joueuse suivie en cours de match (aujourd'hui, il faut un nouveau match).

## 3. Vue spectateur

- « Ce qui compte maintenant » : régler les seuils sur de vrais matchs avec leurs heures (`tools/wmn_replay.py`) ; une
  correction reçue en direct retire le repère qu'elle avait déclenché (les corrections de l'archive sont déjà lues) ;
  tests encore à écrire (détecteur désactivé, rejeu identique, chiffres du texte présents dans la preuve).
- Vidéo complète (API Twitch, calage central, Companion View) : brouillon
  [UI-SPECTATOR-VIDEO](future-specs/UI-SPECTATOR-VIDEO.md).
- Suivre un joueur, rôle « proche » validé par le club, accord parental (S6 de l'accueil des spectateurs), avec les
  écrans parents et consentements de la console.
- « Ceci est moi » (2026-12-25) : un joueur de 15 ans et plus relie son compte de spectateur à sa fiche joueur du club (validé par un administrateur du club). Pas de nouveau rôle ni de droit de gestion : il voit sa carte, ses statistiques et ses matchs. Les moins de 15 ans restent sans compte (accord parental, S6). Décision du 2026-12-25 : pas de profil « Joueur » comme rôle de compte (rôles actuels : administrateur plateforme, ADMIN, COACH, SCORER de club, spectateur).
- Suivi d'un joueur, ce qui attend la publication par le club : joueurs publiés ou masqués (un nouveau joueur masqué
  jusqu'à sa publication), délai de publication, tuiles publiées, effectif adverse, données projetées sans erreurs ;
  joueur indisponible, heure du coup d'envoi, bandeau « Connexion perdue » et reprise du flux (UI-SPECTATOR-FOLLOW-57,
  -80, -89, -90, -92 à -96, -100 à -102, retirés de la 1.0 le 2026-12-21, texte gardé dans la spec).
- Notifications en plus : rappel une heure avant le match, heures calmes, résumé par e-mail ; alertes d'un joueur suivi
  (as, série de services…) envoyées même appli fermée.
- Connexion Apple et Google.

## 4. Clubs et administration

- Console C2 : membres du club par rôle, invitation, changement de rôle, retrait (jamais le dernier admin) ; coach et
  marqueur rattachés à leurs équipes, droits vérifiés par la base ; écrans coach et marqueur limités par le rôle. Les
  fonctions existent en base (SYS-SHARE-33 à -37). Décisions du 2026-12-18 : notre modèle de données, pas de match
  créé dans la console, le club ne voit jamais qui est abonné, ordinateur seulement, pas d'année de naissance ni de
  consentements avant S6, pas de suppression de club.
- Console C1, deux défauts : sans serveur configuré, la connexion répond « mot de passe incorrect » ; le club ouvert par
  défaut est le premier par ordre alphabétique, pas celui du compte.
- Comment un compte demande le droit de créer un club.
- Abonnés : qui prévient les parents ; un lien d'abonnement qui expire ou limité en nombre ; un club qui retire un
  abonné.
- Équipes : un nom mal écrit dans un match crée une seconde équipe ; écran de fusion.
- Console en anglais : `admin.html` et `js/admin.js` sont en français en dur (environ 140 textes) ; les passer par
  `VolleyI18n` (audit lot G, reporté après la 1.0 le 2026-12-21).
- Carte MVP : le dégradé de la carte prend les couleurs du club (couleurs saisies dans la console avec le logo) ; aujourd’hui le bleu Volley Horizon (UI-COACH-MVP-64, décision D6 du 2026-12-22).

## 5. Imports

- Import DataVolley / Hudl : brouillon [SYS-PROVIDER](future-specs/SYS-PROVIDER.md) ; il apporterait les
  actions de l'adversaire (comment il marque, ses attaquants et zones, qui il vise au service).
- Calendrier et classement officiels FFVolley (prochain match importé, tableau de classement sur le mur) : préparé, phase
  0 faite et décisions D1–D8 prises le 2026-12-23, dans [OFFICIAL-CALENDAR](../docs/archive/future-specs/OFFICIAL-CALENDAR.md).
  Bloqué par l'accord écrit de la FFVB : la demande (brouillon §6) peut partir dès maintenant.

## 6. Technique

- Découper `match-hub.js`, `runtime-input.js`, `js/admin.js` ; ranger les JS et CSS de la racine.
- Charger à la demande les modules coach et voix, un seul dictionnaire chargé.
- Content-Security-Policy.
- Migrations rejouées sur une base neuve en CI.
- Audit d'accessibilité automatique (axe) et parcours au clavier.
- Modèle vocal (archive Vosk, 40 Mo) : trop gros pour Cloudflare Pages (25 Mo par fichier), donc absent du site publié
  tant qu'il n'est pas hébergé à part (par exemple Cloudflare R2 avec une adresse publique, `modelUrl` de
  `js/voice-engine.js`), et sorti du dépôt. À ce moment, voir aussi s'il y a un modèle plus léger ou une meilleure
  compression, et ce que la saisie à la voix fait en attendant (message d'échec, ou mode caché).
