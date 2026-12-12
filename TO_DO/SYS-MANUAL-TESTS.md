# Plan de validation manuelle : synchronisation et partage (A2, A3a, A3b)

Ces essais ne peuvent pas être automatisés : ils demandent le vrai serveur (`volleylive-test`), un vrai téléphone, un
vrai réseau. Les tests automatiques (fausse base) sont déjà verts ; ce plan valide ce qu'ils ne voient pas.

Coche chaque ligne : OK, ou KO avec ce que tu vois (capture d'écran si possible).

## 0. Avant de commencer

| # | À faire | Attendu | Résultat |
|---|---|---|---|
| 0.1 | Ordinateur : `npx.cmd supabase db push --remote` | la migration `004_scorer_share_links` est appliquée | |
| 0.2 | Ordinateur : saisir `$env:SUPABASE_DB_URL = "…"` (toi, jamais dans le chat) puis `node supabase/tests/run-remote.mjs` | tout vert, 68 vérifications | |
| 0.3 | iPhone et ordinateur : recharger l'appli, lire le pied de l'accueil | `sys-deployment · build 359` (ou plus) | |
| 0.4 | iPhone et ordinateur : Réglages, carte Compte, adresse et clé publique, « Enregistrer et activer » | la carte propose e-mail et mot de passe | |
| 0.5 | Les deux appareils : se connecter avec le même compte A | « PROFIL INDIVIDUEL » et « ENVIRONNEMENT PERSONNEL », pastille « CONNECTÉ » à l'accueil | |

## 1. Saisie synchronisée (A2)

| # | À faire | Attendu | Résultat |
|---|---|---|---|
| 1.1 | iPhone : nouveau match, carte « Où enregistrer ce match ? », choisir **synchronisé** | le match démarre | |
| 1.2 | Saisir une dizaine de points | point vert sur la balle ◉ de l'en-tête, aucun bandeau | |
| 1.3 | Ordinateur : bibliothèque, « ☁ ACTUALISER LE SERVEUR » | le match apparaît avec ☁ et « En cours » | |
| 1.4 | Ordinateur : ouvrir le match (Vue coach) | tous les points saisis sont là, sans doublon | |
| 1.5 | iPhone : annuler le dernier point (Annuler) | l'ordinateur, après actualisation, n'a plus ce point | |
| 1.6 | iPhone : appui sur le point vert | bulle « Synchronisation » (0 en attente, compte) ; un autre appui la ferme | |
| 1.7 | iPhone : nouveau match en choisissant **local** | aucun point ni bandeau de synchronisation ; le match n'apparaît pas sur l'ordinateur | |

## 2. Hors ligne (A2)

| # | À faire | Attendu | Résultat |
|---|---|---|---|
| 2.1 | iPhone, match synchronisé : mode avion, saisir une dizaine de points | point rouge, bandeau « HORS LIGNE · N EN ATTENTE » avec N qui monte ; la saisie n'est jamais ralentie | |
| 2.2 | Attendre 2 minutes, couper le mode avion | le bandeau disparaît, le point passe orange puis vert | |
| 2.3 | Ordinateur : actualiser, ouvrir le match | tous les points, dans l'ordre, sans doublon | |
| 2.4 | iPhone : fermer complètement l'appli en mode avion avec des points en attente, la rouvrir, couper le mode avion | les points en attente partent quand même | |

## 3. Comptes et appareil partagé (A2, O5)

| # | À faire | Attendu | Résultat |
|---|---|---|---|
| 3.1 | Ordinateur : ouvrir un match ☁ (copie téléchargée), puis Réglages, « SE DÉCONNECTER » | la copie disparaît de la bibliothèque ; les matchs locaux restent | |
| 3.2 | Ordinateur : créer un compte B (autre e-mail) | la bibliothèque ne montre aucun match du compte A | |
| 3.3 | Se déconnecter de B, se reconnecter avec A | les matchs de A reviennent en lignes ☁ | |

## 4. Partager un match (A3a)

| # | À faire | Attendu | Résultat |
|---|---|---|---|
| 4.1 | iPhone, bibliothèque : sélectionner un match ☁ | le bouton « 🔗 Partager ce match » est visible | |
| 4.2 | Sélectionner un match local | le bouton n'est pas là | |
| 4.3 | « Créer un lien de suivi » | le lien s'affiche une fois, avec la date d'expiration (un mois) | |
| 4.4 | « Copier », coller dans une note | le lien commence par `…/spectator.html#share=` | |
| 4.5 | « Envoyer… » (iPhone) | la feuille de partage du système s'ouvre | |
| 4.6 | Fermer la fenêtre, la rouvrir | le lien n'est plus affiché ; « LIENS ACTIFS (1) » | |
| 4.7 | Pendant une saisie : menu ☰ puis « 🔗 Partager le lien du match » | la même fenêtre s'ouvre | |
| 4.8 | Pendant une saisie : appui sur le point, « 🔗 Partager le lien du match » | la même fenêtre s'ouvre | |
| 4.9 | Créer un deuxième lien puis « Révoquer » sur le premier, confirmer | le premier disparaît de la liste, le second reste | |

## 5. Suivre par lien, sans compte (A3b)

À faire sur l'ordinateur, en **navigation privée** (aucune session, aucune configuration), avec le lien copié en 4.4.

| # | À faire | Attendu | Résultat |
|---|---|---|---|
| 5.1 | Ouvrir le lien pendant que le match est en cours | la vue Spectateur s'affiche, pastille « EN DIRECT » | |
| 5.2 | iPhone : saisir un point | il apparaît chez le spectateur en environ 1 à 2 secondes, sans recharger | |
| 5.3 | Ouvrir le lien sur un second appareil (autre navigateur) | même résultat | |
| 5.4 | Chez le spectateur : couper le Wi-Fi de l'ordinateur 10 secondes | « RECONNEXION » et bandeau ; le dernier score reste affiché | |
| 5.5 | Rester coupé plus de 30 secondes | « FIGÉ DEPUIS HH:MM » avec l'heure du dernier score | |
| 5.6 | Remettre le réseau | retour à « EN DIRECT » sans recharger | |
| 5.7 | Fermer l'onglet, couper le réseau, rouvrir le lien | « COPIE HORS LIGNE » avec le dernier score connu | |
| 5.8 | iPhone : terminer le match | chez le spectateur « MATCH TERMINÉ », le score final reste affiché | |
| 5.9 | Rouvrir le lien d'un match terminé | « MATCH TERMINÉ », score final | |

## 6. Lien révoqué, faux, sécurité

| # | À faire | Attendu | Résultat |
|---|---|---|---|
| 6.1 | iPhone : révoquer le lien (4.9), puis chez le spectateur attendre quelques secondes ou recharger | message « Ce lien n'est plus valable » ; plus de lecture | |
| 6.2 | Modifier un caractère du jeton dans l'adresse | même message, ou aucun mode de suivi ; jamais le match d'un autre | |
| 6.3 | Le lien du match A ne montre jamais le match B | vérifié avec deux matchs | |
| 6.4 | Chez le spectateur, aucun bouton de saisie, de partage ou de modification | vue en lecture seule | |
| 6.5 | Vue spectateur : l'archive du spectateur de l'appareil n'est pas écrasée | ouvrir ensuite un match de la bibliothèque : c'est bien celui-ci | |

## 7. Saisisseur invité (`SCORER`), après la migration 004

À faire avec un second compte C ajouté comme `SCORER` dans un club (procédure documentée dans `supabase/GUIDE_SUPABASE.md`
tant qu'il n'y a pas d'écran de gestion des membres, slice B).

| # | À faire | Attendu | Résultat |
|---|---|---|---|
| 7.1 | Avec C : saisir un match du club, menu ☰ puis « Partager le lien du match » | le lien se crée | |
| 7.2 | Avec C : révoquer ce lien | accepté | |
| 7.3 | Avec C : ouvrir la Vue coach d'un match du club | refusée (un `SCORER` ne lit pas les événements) | |

## 7b. Lien du club (A3c), après les migrations 004 et 005

| # | À faire | Attendu | Résultat |
|---|---|---|---|
| 7b.1 | iPhone, bibliothèque : « 🔗 Lien du club » | la fenêtre « LIEN DU CLUB » s'ouvre ; deux boutons côte à côte sous les filtres | |
| 7b.2 | « Créer le lien du club », « Copier » | le lien commence par `…/spectator.html#club=` ; « sans expiration » | |
| 7b.3 | Navigation privée : ouvrir ce lien sans match en cours | « Aucun match en direct pour le moment », pastille « EN DIRECT » | |
| 7b.4 | iPhone : démarrer un match synchronisé | en moins de 5 secondes il apparaît dans la liste avec les noms des équipes | |
| 7b.5 | iPhone : saisir des points | le score et « Set n · a – b » de la carte se mettent à jour | |
| 7b.6 | Toucher la carte | le match s'ouvre en direct (pastille « EN DIRECT ») ; « ‹ Matchs du club » ramène à la liste | |
| 7b.7 | iPhone : terminer le match pendant qu'il est ouvert | « MATCH TERMINÉ », score final conservé, aucun message de lien invalide ; le match quitte la liste | |
| 7b.8 | Couper le réseau du spectateur | « RECONNEXION » ; la liste reste affichée | |
| 7b.9 | iPhone : révoquer le lien du club | côté spectateur « Ce lien n'est plus valable » | |
| 7b.10 | Un second club, ou un autre compte : son lien n'ouvre jamais les matchs du premier | vérifié | |

## 8. Affichage

| # | À faire | Attendu | Résultat |
|---|---|---|---|
| 8.1 | iPhone 13, portrait : écran de saisie avec bandeau, fenêtre de partage, vue Spectateur avec pastille | rien ne déborde, rien ne se chevauche, boutons faciles à toucher | |
| 8.2 | iPad : bibliothèque et fenêtre de partage | mise en page correcte | |
| 8.3 | Thème clair et sombre, français et anglais | textes présents, lisibles | |

## Hors de ce plan (pas encore construit)

Comptes supporters, équipes suivies, notifications (slice D), téléchargement
d'un match en fichier depuis la liste serveur, plan payant et sauvegardes (A4).
