# Release 1.0 : premiers vrais utilisateurs

Note de travail (pas une spec), créée le 2026-12-16. Une case cochée = fait et vérifié. Les points restent ici
jusqu'à la sortie, puis la note est supprimée.

**Définition de la 1.0** : un club réel peut saisir ses matchs, les synchroniser, les partager en direct (lien de
match, lien du club, vidéo Twitch) et ses supporters peuvent s'abonner et recevoir une notification, sur un serveur de
production sauvegardé. Périmètre : tranches A et D de [SYS-SLICES](SYS-SLICES.md). Hors périmètre : tranche B
(membres, rôles, invitations), tranche C (imports, saison), vidéo complète, What Matters Now phase 4, télémétrie.

Qui : **toi** = action à faire par toi (compte, argent, appareil, décision) ; **moi** = code, tests, specs.

## 0. Décisions à prendre d'abord

- [ ] **toi** : numéro de version de la sortie : « 1.0 » publique (l'appli affiche aujourd'hui 1.28.0 en interne) ou
      garder la numérotation actuelle et appeler la sortie « 1.0 » seulement en communication.
- [ ] **toi** : périmètre confirmé « A + D » (individuel + supporters), ou tranche B (clubs avec membres) incluse.
- [ ] **toi** : règle pour les mineurs (SYS-SHARE-26, O6) : âge minimum d'un compte supporter, données affichées pour un
      joueur mineur (nom complet, initiale, numéro seul).
- [ ] **toi** : clé publique dans le lien de partage (actuel) ou dans `js/sync-config.js` (A3b, à trancher en A4).

## 1. Nom et marque

- [ ] **toi** : recherche de marque « Volley Horizon » (INPI, EUIPO), classes 9 et 41 au moins.
- [ ] **toi** : dépôt de la marque si la recherche est libre.
- [ ] **toi** : réservation des domaines (`volleyhorizon.com`, `.fr`, `.app` étaient libres le 2026-12-13).
- [ ] **moi** : site et appli sur le domaine choisi (adresse du site, `parent` Twitch, liens de partage).

## 2. Serveur de production (A4)

- [ ] **toi** : projet Supabase de production sur un forfait payant (sauvegardes quotidiennes).
- [ ] **moi** : migrations 001 à 007 appliquées en production ; tests pgTAP verts en production.
- [ ] **toi + moi** : une restauration de sauvegarde essayée une fois, notée (SYS-SHARE-27, SYS-SERVER-16).
- [ ] **toi** : confirmation d'email activée en production (désactivée sur le projet de test).
- [ ] **moi** : quota de stockage par compte ou par club, et message clair quand il est atteint.
- [ ] **moi** : suppression d'un match ; suppression d'un compte (aujourd'hui `owner_id` l'empêche) : ce qui est
      supprimé, ce qui reste anonymisé.
- [ ] **moi** : surveillance de base (erreurs de la fonction de notification, taille de la base, échecs de synchro).
- [ ] **toi** : fonction `notify-match-start` déployée en production avec ses clés (guide `GUIDE_SUPABASE.md` §5.6 ; les
      clés privées, tu les tapes toi-même).

## 3. Vie privée et textes

- [ ] **moi** : relecture vie privée écrite (données collectées, durée, qui voit quoi, Twitch, notifications).
- [ ] **toi** : validation de cette relecture.
- [ ] **moi** : page « Confidentialité » et mentions légales (site et appli), avec un contact.
- [ ] **moi** : texte de l'autorisation de filmer (vidéo) relu ; version du texte notée.

## 4. Tests automatiques

- [ ] **moi** : non-régression complète verte sur la branche (en cours le 2026-12-16).
- [ ] **moi** : builds 462 à 465 poussés (`spectator_v2`).
- [ ] **toi** : PR `spectator_v2` → `main` ouverte ; **moi** : CI verte sur la PR ; **toi** : fusion.
- [ ] **toi** (GO HOME, IPv6) : secret `SUPABASE_DB_URL` = adresse « Session pooler » ; **moi** : job
      « TEST_SYS database » relancé et vert.
- [ ] **moi** : TEST_SYS complet vert contre le serveur de production (comptes fictifs, nettoyés après).

## 5. Vrais appareils ([SYS-MANUAL-TESTS](SYS-MANUAL-TESTS.md))

- [ ] **toi** : iPhone, appli ajoutée à l'écran d'accueil : icône « Horizon », lancement sans flash blanc,
      « Réduire les animations » respecté (2.1 à 2.3).
- [ ] **toi** : iPad, même chose en portrait et paysage (2.4).
- [ ] **toi** : vraie notification « match commencé » reçue sur PC, iPhone et iPad, un clic ouvre le match (3.1 à 3.5).
- [ ] **toi** : un vrai match saisi en entier sur l'iPhone 13, synchronisé, suivi sur un autre appareil par un lien,
      coupure de réseau pendant le match.
- [ ] **toi** : vidéo Twitch sur une vraie chaîne pendant un vrai match : lecteur affiché, retard de 6 s ressenti juste,
      iPhone 13 en portrait et en paysage, ordinateur.

## 6. Défauts connus à corriger avant la sortie

- [ ] **moi** : sur ordinateur, la timeline est rognée dans la colonne de droite (vidéo + panneau ouvert).
- [ ] **moi** : générateur du site (`site_gen.py`) retrouvé ou réécrit, pour ne plus modifier le site à la main.

## 7. Sortie

- [ ] **moi** : numéro de version, notes de version (FR, EN), guides utilisateur PDF à jour.
- [ ] **moi** : site à jour (GO WEB) : fonctions, captures, téléchargements.
- [ ] **toi** : un club pilote prévenu, avec un contact pour les retours.
- [ ] **moi** : tag `v1.0.0` sur `main` après la fusion.
