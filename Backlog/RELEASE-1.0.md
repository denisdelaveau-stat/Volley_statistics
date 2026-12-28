# Release 1.0 : premiers vrais utilisateurs

Note de travail (pas une spec), créée le 2026-12-16. Seules les tâches non faites restent ici : une tâche faite est
retirée (décision du 2026-12-20), ce qu'elle a construit est dans les specs officielles. La note est supprimée à la sortie.

**Définition de la 1.0** : un club réel peut saisir ses matchs, les synchroniser, les partager en direct (lien de
match, lien du club, vidéo Twitch) et ses supporters peuvent s'abonner et recevoir une notification, sur un serveur de
production sauvegardé. Périmètre : tranches A et D du serveur ([BACKLOG](APRES-1.0.md)). Hors périmètre : tranche B
(membres, rôles, invitations), tranche C (imports, saison), vidéo complète, What Matters Now phase 4, télémétrie ;
la suite est dans `Backlog/APRES-1.0.md`.

Qui : **toi** = action à faire par toi (compte, argent, appareil, décision) ; **moi** = code, tests, specs.

## 0. Décisions à prendre d'abord

- [ ] **toi** : numéro de version de la sortie : « 1.0 » publique (l'appli affiche aujourd'hui 1.28.0 en interne) ou
      garder la numérotation actuelle et appeler la sortie « 1.0 » seulement en communication.
- [ ] **toi** : périmètre confirmé « A + D » (individuel + supporters), ou tranche B (clubs avec membres) incluse.

- [ ] **toi** : notifications : coût du service d'envoi, repli quand l'appli n'est pas installée sur l'iPhone (aucun,
      e-mail ou liste dans la bibliothèque), limite de volume par club.

## 1. Nom et marque

- [ ] **toi** : recherche de marque « Volley Horizon » (INPI, EUIPO), classes 9 et 41 au moins.
- [ ] **toi** : dépôt de la marque si la recherche est libre.
- [ ] **toi** : réservation des domaines `volleyhorizon.fr` et `volleyhorizon.com` (libres le 2026-12-13 ; `.app` laissé),
  chez un vendeur qui propose le `.fr` ; le `.com` sera redirigé vers le `.fr`.
- [ ] **moi** : site et appli sur le domaine choisi (adresse du site, `parent` Twitch, liens de partage).

## 1 bis. Hébergement (décidé le 2026-12-23)

Cloudflare Pages à la place de GitHub Pages, deux projets reliés au dépôt : le site vitrine sur `volleyhorizon.fr`
(dossier `dist/site`) et l'appli sur `app.volleyhorizon.fr` (dossier `dist/app`). Le guide est dans
[CLOUDFLARE-PAGES.md](CLOUDFLARE-PAGES.md) ; le script `tools/build_public.py` fabrique les deux dossiers sans rien
publier du côté développement.

- **Modèle vocal** : l'archive française de Vosk (40 Mo) dépasse la limite de 25 Mo par fichier de Cloudflare Pages.
  Décision du 2026-12-23 : on la traite dans un second temps (voir [APRES-1.0.md](APRES-1.0.md), « Technique »). Le build
  la laisse de côté (`--exclude models`) : sur Cloudflare, la saisie à la voix affiche son message d'échec de
  téléchargement (`voice.modelFailed`) tant qu'elle n'est pas hébergée ailleurs ; le reste de l'appli n'est pas touché.

**Quand :** pas avant la fin de la 1.0. GitHub Pages sert le développement et les essais sur les appareils (projet
Supabase de test) ; rien ne presse tant que le projet Supabase de production et le domaine n'existent pas. Ordre prévu :
recherche de marque, réservation des domaines, projet Supabase de production (§ 2), puis Cloudflare juste avant la sortie.

**Comment on publie (branche de production) :** chaque projet Cloudflare a `production` pour branche de production. Le
développement continue sur `main` (GitHub Pages le republie à chaque merge, avec la clé de test) ; Cloudflare ne publie
qu'à une sortie officielle : tag `v1.x.y` sur `main`, puis PR de `main` vers `production`. Un retour en arrière se fait
dans l'historique des publications de Cloudflare. Les PR reçoivent une adresse d'essai en `pages.dev` (désactivable).

**La clé Supabase de la production :** `js/sync-config.js` garde le projet et la clé de test dans `main`. Le build de
production écrit les siens dans la copie publiée seulement, avec les variables `VOLLEY_SUPABASE_PROJECT` et
`VOLLEY_SUPABASE_KEY` réglées dans le projet Cloudflare (ou `--project` et `--key`). Il n'accepte qu'une clé
« publishable » (`sb_publishable_…`) : une clé secrète est refusée avant toute construction.

- [ ] **toi** : compte Cloudflare ; deux projets Pages reliés au dépôt GitHub, branche de production `production`
  (commande de build `python tools/build_public.py --exclude models --app-url https://app.volleyhorizon.fr`, dossier de
  sortie `dist/app` pour l'appli et `dist/site` pour le site, variables `VOLLEY_SUPABASE_PROJECT` et
  `VOLLEY_SUPABASE_KEY` dans le projet de l'appli) ; les domaines ajoutés dans chaque projet.
- [ ] **moi** : une fois le domaine actif, remplacer `github.io` par `app.volleyhorizon.fr` (paramètre `parent` de Twitch,
  liens de partage, page de confidentialité du site) ; **toi** : adresses de retour de l'authentification du projet de
  production (« Redirect URLs »).
- [ ] **toi + moi** : essai sur l'adresse `pages.dev` avant de basculer le domaine ; GitHub Pages reste en place jusqu'au
  contrôle (retour en arrière possible).

## 2. Serveur de production (A4)

- [ ] **toi** : projet Supabase de production sur un forfait payant (sauvegardes quotidiennes).
- [ ] **moi** : migrations 001 à 049 appliquées en production ; fonction `notify-match-start` à jour (résultat final) ; tests pgTAP verts en production.
- [ ] **toi + moi** : une restauration de sauvegarde essayée une fois, notée (SYS-SHARE-27, SYS-SERVER-16).
- [ ] **toi** : confirmation d'email activée en production (désactivée sur le projet de test).
- [ ] **toi** : en production, adresses de retour de l'appli (« Redirect URLs ») et serveur SMTP pour les liens e-mail
      (guide §5.9) ; modèle « Magic Link » en français.
- [ ] **toi + moi** : **notifications jamais installées sur le serveur de test** (constat du 2026-12-18) : la fonction
      `notify-match-start` n'existe pas (`NOT_FOUND`), `js/push-config.js` n'a pas de clé publique, secrets et webhook
      sans doute absents. Script `supabase/setup-push.mjs` écrit le 2026-12-28 (clés VAPID, secrets, clé publique, déploiement et webhook en
      une commande, guide §5.6) : **toi** le lancer sur le projet de test (jeton d'accès + `VAPID_SUBJECT`), **moi**
      commiter `js/push-config.js` ; ensuite SYS-MANUAL-TESTS §3 et §6.
      **État au 2026-12-28 (décidé de reporter) :** `js/push-config.js` est toujours vide ; deux essais de l'utilisateur
      n'ont rien écrit (causes probables : `--yes` oublié, ou variables `$env:` non définies dans la fenêtre). Reprise,
      dans PowerShell depuis `d:\Git\Volley_statistics` :
      1. jeton d'accès Supabase (Account › Access Tokens), à révoquer ensuite ;
      2. `$env:SUPABASE_ACCESS_TOKEN = "sbp_…"` et `$env:VAPID_SUBJECT = "mailto:…"` ;
      3. `node supabase/setup-push.mjs` (aperçu, ne change rien), puis `node supabase/setup-push.mjs --yes`
         (`--new-keys` seulement pour remplacer une paire existante) ;
      4. **toi** : coller la sortie des deux commandes (jamais le jeton ni une clé privée) ; **moi** : commiter
         `js/push-config.js` sur une branche, ouvrir la PR ;
      5. après la fusion et le déploiement : vrai test « Me notifier » sur PC, iPhone et iPad, un clic ouvre le match
         (SYS-MANUAL-TESTS §3 et §6, ligne « vraie notification » plus bas).
- [ ] **moi** : la clé publique (« publishable ») du serveur de production dans `js/sync-config.js`, pour que
      l'annuaire « Clubs » marche sur un appareil qui n'a jamais ouvert de lien (annuaire « CLUBS », SYS-SHARE-47).
- [ ] **toi** : contrôle de santé de nuit sur la production : secret GitHub `HEALTH_DB_URL` (adresse « Session pooler » de la
      base de production) et, si le forfait n'est pas de 8 Go, la variable `HEALTH_DB_LIMIT_BYTES` (SYS-SERVER-20).
- [ ] **toi** : fonction `notify-match-start` déployée en production avec ses clés (guide `GUIDE_SUPABASE.md` §5.6 ; les
      clés privées, tu les tapes toi-même).

## 3. Vie privée et textes

- [ ] **toi** : nom de l'éditeur et e-mail de contact, pour remplacer les « [À COMPLÉTER] » de la page.
- [ ] **moi** : lien « Confidentialité » en pied de page du site : fait dans le site, reste à le mettre en ligne (GO WEB).

## 4. Tests automatiques

- [ ] **moi** : TEST_SYS complet vert contre le serveur de production (comptes fictifs, nettoyés après).

## 5. Vrais appareils ([SYS-MANUAL-TESTS](SYS-MANUAL-TESTS.md))

- [ ] **toi** : iPhone, appli ajoutée à l'écran d'accueil : icône « Horizon », lancement sans flash blanc,
      « Réduire les animations » respecté (2.1 à 2.3).
- [ ] **toi** : iPad, même chose en portrait et paysage (2.4).
- [ ] **toi** : Vue coach sur iPad : les boutons de set, de période et de poste (28 px de haut) se touchent-ils bien
      au doigt ? Sinon, je les passe à 44 px.
- [ ] **toi** : vraie notification « match commencé » reçue sur PC, iPhone et iPad, un clic ouvre le match (3.1 à 3.5).
- [ ] **toi** : un vrai match saisi en entier sur l'iPhone 13, synchronisé, suivi sur un autre appareil par un lien,
      coupure de réseau pendant le match.
- [ ] **toi** : vidéo Twitch sur une vraie chaîne pendant un vrai match : lecteur affiché, retard de 6 s ressenti juste,
      iPhone 13 en portrait et en paysage, ordinateur.

## 5 bis. Pages publiques des clubs et des équipes

Fait le 2026-12-23 (PR #58, #59) : tranches P1 à P7, toute la V1 de la spec externe (migrations 020 à 026) ; note
archivée dans [PUBLIC-PAGES](../docs/archive/change-requests/PUBLIC-PAGES.md). Restent deux points ouverts :

- [ ] **toi** : photo d'équipe en public : elle n'a qu'un accord « carte MVP » (019). (Ma recommandation : une case
      « page publique » dans l'accord de la photo d'équipe et la page de confidentialité à jour ; sans elle, pas de
      photo en public.)
- [ ] **toi** : équipes de jeunes : cacher le prénom du MVP en public pour une équipe de mineurs ? (Ma recommandation :
      non dans la 1.0, prénom + numéro comme ailleurs ; une équipe de jeunes peut rester « PAR LIEN ».)

## 6. Défauts connus à corriger avant la sortie

Aucun pour l'instant (générateur du site réécrit le 2026-12-21, SYS-FACTORY-25).

## 7. Sortie

- [ ] **moi** : numéro de version, notes de version (FR, EN), guides utilisateur PDF à jour.
- [ ] **moi** : site à jour (GO WEB) : fonctions, captures, téléchargements.
- [ ] **toi** : un club pilote prévenu, avec un contact pour les retours.
- [ ] **moi** : tag `v1.0.0` sur `main` après la fusion.
