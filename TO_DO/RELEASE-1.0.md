# Release 1.0 : premiers vrais utilisateurs

Note de travail (pas une spec), créée le 2026-12-16. Seules les tâches non faites restent ici : une tâche faite est
retirée (décision du 2026-12-20), ce qu'elle a construit est dans les specs officielles. La note est supprimée à la sortie.

**Définition de la 1.0** : un club réel peut saisir ses matchs, les synchroniser, les partager en direct (lien de
match, lien du club, vidéo Twitch) et ses supporters peuvent s'abonner et recevoir une notification, sur un serveur de
production sauvegardé. Périmètre : tranches A et D du serveur ([BACKLOG](../docs/BACKLOG.md)). Hors périmètre : tranche B
(membres, rôles, invitations), tranche C (imports, saison), vidéo complète, What Matters Now phase 4, télémétrie ;
la suite est dans `docs/BACKLOG.md`.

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
- [ ] **toi** : réservation des domaines (`volleyhorizon.com`, `.fr`, `.app` étaient libres le 2026-12-13).
- [ ] **moi** : site et appli sur le domaine choisi (adresse du site, `parent` Twitch, liens de partage).

## 2. Serveur de production (A4)

- [ ] **toi** : projet Supabase de production sur un forfait payant (sauvegardes quotidiennes).
- [ ] **moi** : migrations 001 à 014 appliquées en production ; fonction `notify-match-start` à jour (résultat final) ; tests pgTAP verts en production.
- [ ] **toi + moi** : une restauration de sauvegarde essayée une fois, notée (SYS-SHARE-27, SYS-SERVER-16).
- [ ] **toi** : confirmation d'email activée en production (désactivée sur le projet de test).
- [ ] **toi** : en production, adresses de retour de l'appli (« Redirect URLs ») et serveur SMTP pour les liens e-mail
      (guide §5.9) ; modèle « Magic Link » en français.
- [ ] **toi + moi** : **notifications jamais installées sur le serveur de test** (constat du 2026-12-18) : la fonction
      `notify-match-start` n'existe pas (`NOT_FOUND`), `js/push-config.js` n'a pas de clé publique, secrets et webhook
      sans doute absents. À faire plus tard (décision du 2026-12-18) : script `supabase/setup-push.mjs` (clés VAPID,
      clé publique dans `push-config.js`, secrets par l'API, déploiement par `supabase/deploy-function.mjs`), puis le
      webhook à la main (guide §5.6) ; ensuite SYS-MANUAL-TESTS §3 et §6.
- [ ] **moi** : avec ce setup, fonction `notify-match-start` durcie (reste de l'audit du 2026-12-19, lot A point 3) :
      comparaison du secret en temps constant, et match marqué « envoyé » avant l'envoi (évite le double envoi).
- [ ] **moi** : la clé publique (« publishable ») du serveur de production dans `js/sync-config.js`, pour que
      l'annuaire « Clubs » marche sur un appareil qui n'a jamais ouvert de lien (annuaire « CLUBS », SYS-SHARE-47).
- [ ] **moi** : quota de stockage par compte ou par club, et message clair quand il est atteint.
- [ ] **moi** : vérifier que le serveur accepte un point d'équipe sans joueur ni action (auteur `T`, boutons de SCORE
      et JOUEUR) dans un match synchronisé ; sinon le corriger par une migration.
- [ ] **moi** : surveillance de base (erreurs de la fonction de notification, taille de la base, échecs de synchro).
- [ ] **toi** : fonction `notify-match-start` déployée en production avec ses clés (guide `GUIDE_SUPABASE.md` §5.6 ; les
      clés privées, tu les tapes toi-même).

## 3. Vie privée et textes

- [ ] **moi** : la page de confidentialité dit que l'éditeur (admin plateforme) accède aux comptes, abonnements et
      matchs pour administrer le service et aider les utilisateurs (SYS-SHARE-50).

- [ ] **toi** : validation de cette relecture.
- [ ] **toi** : nom de l'éditeur et e-mail de contact, pour remplacer les « [À COMPLÉTER] » de la page.
- [ ] **moi** : lien « Confidentialité » en pied de page du site (GO WEB).
- [ ] **moi** : texte de l'autorisation de filmer (vidéo) relu ; version du texte notée.

## 4. Tests automatiques

- [ ] **toi** (GO HOME, IPv6) : secret `SUPABASE_DB_URL` = adresse « Session pooler » ; **moi** : job
      « TEST_SYS database » relancé et vert.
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

## 6. Défauts connus à corriger avant la sortie

- [ ] **moi** : générateur du site (`site_gen.py`) retrouvé ou réécrit, pour ne plus modifier le site à la main.

## 7. Sortie

- [ ] **moi** : numéro de version, notes de version (FR, EN), guides utilisateur PDF à jour.
- [ ] **moi** : site à jour (GO WEB) : fonctions, captures, téléchargements.
- [ ] **toi** : un club pilote prévenu, avec un contact pour les retours.
- [ ] **moi** : tag `v1.0.0` sur `main` après la fusion.
