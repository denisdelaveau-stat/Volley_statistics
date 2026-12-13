# Plan de validation manuelle complet, par rôle : synchronisation, partage, supporters, notifications, lancement, rôles et administration web

Ces essais ne peuvent pas être automatisés : ils demandent le vrai serveur (`volleylive-test`), de vrais appareils, un vrai
réseau. Les tests automatiques (fausse base) sont déjà verts ; ce plan valide ce qu'ils ne voient pas.

Coche chaque ligne : OK, ou KO avec ce que tu vois (capture d'écran si possible). La page HTML garde tes cases et tes notes sur
l'appareil (elles survivent à un rechargement) et produit un rapport à enregistrer (bouton « Exporter le rapport »).

## Où trouver ton rôle

| Rôle | Ce qu'il fait | Parties du plan |
|---|---|---|
| **SCORER** (saisie) | prépare et saisit les matchs | C, 1, 2, 3, 4, 7, 13, 14, 15 |
| **COACH** (analyse) | bibliothèque, Vue coach, lien du club, supporters | C, 4, 7b, 8, 13, 14, 15 |
| **SPECTATOR** (visiteur ou supporter) | suit les matchs par lien, s'abonne, reçoit les notifications | 5, 6, 9, 10, 11, 12, 13, 14, 15 |
| **ADMIN** (club ou plateforme) | tous les écrans, gère clubs, équipes et joueurs sur le web | C, 0b, 3, 14, 15, 16 |

## Appareils et rôles utilisés

| Appareil | Rôle dans les essais | Compte |
|---|---|---|
| **iPhone** | **Saisie** : il enregistre les matchs (rôle SCORER/COACH), crée le lien d'un match. | compte A |
| **iPad** | **Coach** : bibliothèque, Vue coach, lien du club, supporters et lien d'abonnement (rôle COACH/ADMIN). | compte A |
| **PC** | **Spectateur** : il suit les matchs par lien dans une fenêtre de navigation privée (visiteur sans compte), puis comme supporter avec un compte. Sert aussi aux commandes techniques (migrations, tests de la base). | aucun, puis compte S |

Règle : une **fenêtre de navigation privée** n'a ni session ni configuration ; c'est le « visiteur » qui ne connaît que le lien.
Les comptes A, B, C, P (et S, créé en partie 9) sont définis dans la **partie C**, à faire en premier : noms, adresses et options exactes.
Pour passer un lien d'un appareil à l'autre : se l'envoyer par message ou par e-mail.

## C. Création des comptes de test (première étape)

Tous les comptes sont **fictifs** : adresses en `@example.com` (aucune boîte réelle n'est nécessaire, car « Confirm email » est désactivé sur le serveur d'essai).
Mot de passe : choisis-en **un seul pour tous les comptes d'essai** (au moins 8 caractères, lettres et chiffres seulement, par exemple `Horizon2026essai`), garde-le dans ton gestionnaire de mots de passe et ne le donne jamais dans le chat.
Le nom affiché d'un compte est la partie de l'adresse avant le `@`. Une fois créés, ces comptes servent à tout le plan.

| Compte | Adresse e-mail | Rôle dans les essais | Options à mettre | Appareils | Parties |
|---|---|---|---|---|---|
| **A** | `alice.admin@example.com` | administrateur et coach du club **« Club Atlantique (essai) »** | garde son environnement personnel (c'est là que l'app range ses matchs) et reçoit en plus un vrai club ; droit de créer un club accordé | iPhone, iPad, PC | 0b à 16 |
| **B** | `bruno.autreclub@example.com` | administrateur d'**un autre club**, « Club Pyrénées (essai) » : sert à vérifier l'isolation entre clubs | garde son environnement personnel et reçoit en plus un vrai club ; droit de créer un club accordé | PC | 3, 16 |
| **C** | `chloe.saisie@example.com` | **SCORER** (saisie seulement) dans le club d'A | ajoutée comme SCORER du « Club Atlantique (essai) » | iPhone | 7 |
| **P** | `paul.plateforme@example.com` | **administrateur de la plateforme** : voit tous les clubs | inscrit comme administrateur de la plateforme | PC | 16 |
| **S** | `samir.supporter@example.com` | **supporter** : aucun rôle de club ; créé pendant les essais de la partie 9 (pas ici) | aucune | PC, iPad | 9 à 12, 16 |

Équipes et joueurs d'essai (fictifs) du « Club Atlantique (essai) » : équipe **« Antibes U18 »** (à créer en 1.0b avec l'effectif de la partie 1 ; elle apparaît ensuite comme équipe suivable dès le premier match synchronisé), adversaire **« Nice »** (saisi seulement dans le nouveau match). Pour la page d'administration, joueurs d'essai : **« Léa Martin »**, **« Inès Dubois »**, **« Clara Laurent »**.

**Étape 1 : créer les comptes A, B, C et P dans l'application (PC, fenêtre normale).**

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| C1 | PC / technique | ouvrir l'appli (`https://denisdelaveau-stat.github.io/Volley_statistics/`), Réglages, carte Compte, saisir l'adresse du serveur et la clé publique `sb_publishable_…`, « Enregistrer et activer » | la carte propose adresse e-mail et mot de passe | |
| C2 | PC / compte A | saisir `alice.admin@example.com` et le mot de passe d'essai, « CRÉER UN COMPTE » | « PROFIL INDIVIDUEL » et « ENVIRONNEMENT PERSONNEL » apparaissent, pastille « CONNECTÉ » | |
| C3 | PC / compte A | « SE DÉCONNECTER » | retour à la carte e-mail et mot de passe | |
| C4 | PC / compte B | même chose avec `bruno.autreclub@example.com`, puis « SE DÉCONNECTER » | compte créé, puis déconnecté | |
| C5 | PC / compte C | même chose avec `chloe.saisie@example.com`, puis « SE DÉCONNECTER » | compte créé, puis déconnecté | |
| C6 | PC / compte P | même chose avec `paul.plateforme@example.com`, puis « SE DÉCONNECTER » | compte créé, puis déconnecté | |
| C7 | PC / technique | tableau de bord Supabase, Authentication, Users | les 4 adresses sont listées, sans message de confirmation en attente | |

**Étape 2 : régler les options (une seule fois, par toi, dans le tableau de bord Supabase, « SQL Editor », projet `volleylive-test`).** Colle ce texte tel quel et clique sur « Run » ; il ne contient aucun secret.

```
insert into public.platform_admins (user_id) select id from auth.users where email = 'paul.plateforme@example.com' on conflict do nothing;
update public.profiles set can_create_club = true where id in (select id from auth.users where email in ('alice.admin@example.com', 'bruno.autreclub@example.com'));
with a as (insert into public.clubs (kind, name, created_by) select 'CLUB', 'Club Atlantique (essai)', id from auth.users where email = 'alice.admin@example.com' returning id, created_by)
insert into public.club_members (club_id, user_id, role) select id, created_by, 'ADMIN' from a;
with b as (insert into public.clubs (kind, name, created_by) select 'CLUB', 'Club Pyrénées (essai)', id from auth.users where email = 'bruno.autreclub@example.com' returning id, created_by)
insert into public.club_members (club_id, user_id, role) select id, created_by, 'ADMIN' from b;
insert into public.club_members (club_id, user_id, role) select c.id, u.id, 'SCORER' from public.clubs c, auth.users u where c.kind = 'CLUB' and c.name = 'Club Atlantique (essai)' and u.email = 'chloe.saisie@example.com';
```

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| C8 | PC / technique | exécuter le texte ci-dessus dans le SQL Editor | « Success », aucune erreur (si « duplicate key » : les options sont déjà posées, c'est bon) | |
| C9 | PC / technique | Table Editor, table `clubs` | deux lignes de type `CLUB` : « Club Atlantique (essai) » et « Club Pyrénées (essai) » ; chaque compte garde sa ligne `PERSONAL` / `Personal` | |
| C10 | PC / technique | Table Editor, table `club_members` | A et B sont `ADMIN` de leur club ; C est `SCORER` du « Club Atlantique (essai) » | |
| C11 | PC / technique | SQL Editor : `select u.email, p.created_at from public.platform_admins p join auth.users u on u.id = p.user_id;` (le Table Editor n'affiche pas cette table protégée) | une ligne : `paul.plateforme@example.com` | |

**Étape 3 : connecter les appareils.**

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| C12 | iPhone / compte A | Réglages, carte Compte : adresse du serveur et clé publique, puis connexion avec A | pastille « CONNECTÉ » à l'accueil | |
| C13 | iPad / compte A | idem sur l'iPad | pastille « CONNECTÉ » à l'accueil | |
| C14 | PC / visiteur | ouvrir une **fenêtre de navigation privée** (pour la partie 5) | aucune session, aucune configuration | |

## 0b. Avant de commencer

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 0b.1 | PC / technique | `npx.cmd supabase db push --remote` | les migrations `004` à `008` sont appliquées | |
| 0b.2 | PC / technique | saisir `$env:SUPABASE_DB_URL = "…"` (toi, jamais dans le chat), puis `node supabase/tests/run-remote.mjs` | tout vert, 138 vérifications (33 + 22 + 3 + 10 + 14 + 23 + 14 + 19) | | |
| 0b.3 | iPhone et iPad | recharger l'appli, lire le pied de l'accueil | `sys-deployment · build 381` (ou plus) | |
| 0b.4 | iPhone et iPad | Réglages, carte Compte, adresse et clé publique, « Enregistrer et activer » | la carte propose e-mail et mot de passe | |
| 0b.5 | iPhone et iPad | se connecter avec le compte A (`alice.admin@example.com`) | « PROFIL INDIVIDUEL » et « ENVIRONNEMENT PERSONNEL », pastille « CONNECTÉ » à l'accueil | |

## 1. Saisie synchronisée (A2)

Effectif fictif de **« Antibes U18 »** (équipe de ton club à créer dans « Gestion des équipes », l'adversaire « Nice » se saisit seulement dans le nouveau match) :

| N° | Nom | Poste |
|---|---|---|
| 1 | Inès Dubois | Pointu (OPP) |
| 3 | Léa Martin | Réceptionneur-attaquant (OH) |
| 4 | Manon Moreau | Central (MB) |
| 5 | Camille Bernard | Réceptionneur-attaquant (OH) |
| 6 | Sarah Petit | Passeur (SET) |
| 7 | Clara Laurent | Central (MB) |
| 8 | Emma Faure | Libéro (LIB) |
| 9 | Zoé Blanc | Réceptionneur-attaquant (OH) |

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 1.0a | iPhone / SCORER | Réglages, carte « Rôle » : choisir **SCORER** (ou ADMIN) | l'accueil propose « PRÉPARATION & SAISIE » (en COACH, rôle par défaut, il ne propose que « ANALYSE & CONSULTATION ») | |
| 1.0b | iPhone / saisie | PRÉPARATION & SAISIE, « GESTION DES ÉQUIPES », « NOUVELLE ÉQUIPE » : nom **Antibes U18**, puis ajouter les 8 joueurs de la liste ci-dessous (numéro, nom, poste avec « ＋ »), « ENREGISTRER L'ÉQUIPE » | l'équipe apparaît dans « ÉQUIPES ENREGISTRÉES » avec 8 joueurs | |
| 1.1 | iPhone / saisie | PRÉPARATION & SAISIE, « SAISIE DE MATCH », nouveau match : carte « Où enregistrer ce match ? », choisir **synchronisé** ; **sélectionner l'équipe « Antibes U18 »** dans la liste « Sélectionne ton équipe » ; adversaire à saisir : **Nice** ; cocher les 8 joueurs présents, choisir RÉCEPTION ou SERVICE | le match démarre | |
| 1.2 | iPhone / saisie | saisir une dizaine de points | point vert sur la balle ◉ de l'en-tête, aucun bandeau | |
| 1.3 | iPad / coach | bibliothèque, « ☁ ACTUALISER LE SERVEUR » | le match apparaît avec ☁ et « En cours » | |
| 1.4 | iPad / coach | ouvrir le match (Vue coach) | tous les points saisis sont là, sans doublon | |
| 1.5 | iPhone / saisie | annuler le dernier point (Annuler) | l'iPad, après actualisation, n'a plus ce point | |
| 1.6 | iPhone / saisie | appui sur le point vert | bulle « Synchronisation » (0 en attente, compte) ; un autre appui la ferme | |
| 1.7 | iPhone / saisie | nouveau match en choisissant **local** | aucun point ni bandeau de synchronisation ; le match n'apparaît pas sur l'iPad | |

## 2. Hors ligne (A2)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 2.1 | iPhone / saisie | match synchronisé : mode avion, saisir une dizaine de points | point rouge, bandeau « HORS LIGNE · N EN ATTENTE » avec N qui monte ; la saisie n'est jamais ralentie | |
| 2.2 | iPhone / saisie | attendre 2 minutes, couper le mode avion | le bandeau disparaît, le point passe orange puis vert | |
| 2.3 | iPad / coach | actualiser, ouvrir le match | tous les points, dans l'ordre, sans doublon | |
| 2.4 | iPhone / saisie | fermer complètement l'appli en mode avion avec des points en attente, la rouvrir, couper le mode avion | les points en attente partent quand même | |

## 3. Comptes et appareil partagé (A2, O5)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 3.1 | iPad / coach | ouvrir un match ☁ (copie téléchargée), puis Réglages, « SE DÉCONNECTER » | la copie disparaît de la bibliothèque ; les matchs locaux restent | |
| 3.2 | iPad / coach | se déconnecter, se connecter avec le compte B (`bruno.autreclub@example.com`) | la bibliothèque ne montre aucun match du compte A | |
| 3.3 | iPad / coach | se déconnecter de B, se reconnecter avec A | les matchs de A reviennent en lignes ☁ | |

## 4. Partager un match (A3a)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 4.1 | iPhone / saisie | bibliothèque : sélectionner un match ☁ | le bouton « 🔗 Partager ce match » est visible | |
| 4.2 | iPhone / saisie | sélectionner un match local | le bouton n'est pas là | |
| 4.3 | iPhone / saisie | « Créer un lien de suivi » | le lien s'affiche une fois, avec la date d'expiration (un mois) | |
| 4.4 | iPhone / saisie | « Copier », coller dans une note ; envoyer le lien au PC (message ou e-mail) | le lien commence par `…/spectator.html#share=` | |
| 4.5 | iPhone / saisie | « Envoyer… » | la feuille de partage du système s'ouvre | |
| 4.6 | iPhone / saisie | fermer la fenêtre, la rouvrir | le lien n'est plus affiché ; « LIENS ACTIFS (1) » | |
| 4.7 | iPhone / saisie | pendant une saisie : menu ☰ puis « 🔗 Partager le lien du match » | la même fenêtre s'ouvre | |
| 4.8 | iPhone / saisie | pendant une saisie : appui sur le point, « 🔗 Partager le lien du match » | la même fenêtre s'ouvre | |
| 4.9 | iPhone / saisie | créer un deuxième lien puis « Révoquer » sur le premier, confirmer | le premier disparaît de la liste, le second reste | |

## 5. Suivre par lien, sans compte (A3b)

Lien du match reçu en 4.4, avant la révocation 4.9 (sinon en recréer un). Match en cours sur l'iPhone.

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 5.1 | PC / spectateur (navigation privée) | ouvrir le lien pendant que le match est en cours | la vue Spectateur s'affiche, pastille « EN DIRECT » | |
| 5.2 | iPhone / saisie | saisir un point | il apparaît sur le PC en environ 1 à 2 secondes, sans recharger | |
| 5.3 | PC / second spectateur (autre fenêtre privée, autre navigateur si possible) | ouvrir le même lien | même résultat | |
| 5.4 | PC / spectateur | couper le Wi-Fi du PC 10 secondes | « RECONNEXION » et bandeau ; le dernier score reste affiché | |
| 5.5 | PC / spectateur | rester coupé plus de 30 secondes | « FIGÉ DEPUIS HH:MM » avec l'heure du dernier score | |
| 5.6 | PC / spectateur | remettre le réseau | retour à « EN DIRECT » sans recharger | |
| 5.7 | PC / spectateur | fermer l'onglet, couper le réseau, rouvrir le lien | « COPIE HORS LIGNE » avec le dernier score connu | |
| 5.8 | iPhone / saisie | terminer le match | sur le PC « MATCH TERMINÉ », le score final reste affiché | |
| 5.9 | PC / spectateur | rouvrir le lien d'un match terminé | « MATCH TERMINÉ », score final | |

## 6. Lien révoqué, faux, sécurité

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 6.1 | iPhone / saisie, puis PC / spectateur | iPhone : révoquer le lien (4.9) ; PC : attendre quelques secondes ou recharger | message « Ce lien n'est plus valable » ; plus de lecture | |
| 6.2 | PC / spectateur | modifier un caractère du jeton dans l'adresse | même message, ou aucun mode de suivi ; jamais le match d'un autre | |
| 6.3 | PC / spectateur | ouvrir le lien du match A puis celui d'un match B | chaque lien ne montre que son match | |
| 6.4 | PC / spectateur | chercher un bouton de saisie, de partage ou de modification | aucun : vue en lecture seule | |
| 6.5 | PC / spectateur | après avoir suivi un match par lien, ouvrir la page Spectateur sans lien | elle montre l'archive habituelle de l'appareil, pas le match suivi par lien | |

## 7. Saisie par un invité (`SCORER`), après la migration 004

**Limite connue :** l'app range les matchs d'un compte dans son **environnement personnel**. Tant que le choix du club n'est pas construit, Chloé (C) saisit dans le sien, pas dans le club d'Alice : le droit du `SCORER` ne se vérifie donc pas par l'écran, mais **en SQL** (essais ci-dessous). Il est aussi couvert par le test pgTAP 004.

Les essais 7.1 à 7.3 se font dans le SQL Editor de Supabase. Ils simulent Chloé (`SCORER` du « Club Atlantique (essai) ») ; rien n'est modifié (`rollback`).

```
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'chloe.saisie@example.com'), 'role', 'authenticated')::text, true);
set local role authenticated;
select (select count(*) from public.clubs where name = 'Club Atlantique (essai)') as club_visible,
       (select count(*) from public.match_events) as evenements_lisibles,
       (select count(*) from public.share_links) as liens_lisibles;
rollback;
```

| # | Où | Action | Attendu | Résultat |
|---|----|--------|---------|----------|
| 7.1 | SQL Editor (compte C simulé) | lancer la requête ci-dessus | `club_visible` = 1 (Chloé voit le club comme membre) | |
| 7.2 | SQL Editor (compte C simulé) | lire la colonne `evenements_lisibles` | 0 : un `SCORER` ne lit pas les événements (Vue coach refusée) | |
| 7.3 | SQL Editor (compte C simulé) | lire la colonne `liens_lisibles` | 0 : un `SCORER` ne voit pas les liens de partage | |

## 7b. Lien du club (A3c), après les migrations 004 et 005

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 7b.1 | iPad / coach (compte A) | bibliothèque : « 🔗 Lien du club » | la fenêtre « LIEN DU CLUB » s'ouvre ; deux boutons côte à côte sous les filtres | |
| 7b.2 | iPad / coach | « Créer le lien du club », « Copier », l'envoyer au PC | le lien commence par `…/spectator.html#club=` ; « sans expiration » | |
| 7b.3 | PC / spectateur (navigation privée) | ouvrir ce lien sans match en cours | « Aucun match en direct pour le moment », pastille « EN DIRECT » | |
| 7b.4 | iPhone / saisie | démarrer un match synchronisé | en moins de 5 secondes il apparaît dans la liste du PC avec les noms des équipes | |
| 7b.5 | iPhone / saisie | saisir des points | le score et « Set n · a – b » de la carte se mettent à jour sur le PC | |
| 7b.6 | PC / spectateur | cliquer la carte | le match s'ouvre en direct ; « ‹ Matchs du club » ramène à la liste | |
| 7b.7 | iPhone / saisie | terminer le match pendant qu'il est ouvert sur le PC | « MATCH TERMINÉ », score final conservé, aucun message de lien invalide ; le match quitte la liste | |
| 7b.8 | PC / spectateur | couper le réseau | « RECONNEXION » ; la liste reste affichée | |
| 7b.9 | iPad / coach | révoquer le lien du club | PC : « Ce lien n'est plus valable » | |
| 7b.10 | PC / spectateur | essayer le lien d'un autre club (ou d'un autre compte) | il n'ouvre jamais les matchs du premier | |

## 8. Supporters : le club prépare (D1), après la migration 006

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 8.1 | iPad / coach (compte A) | bibliothèque : bouton « 👥 Supporters » | la fenêtre « SUPPORTERS DU CLUB » s'ouvre | |
| 8.2 | iPad / coach | lire la liste « ÉQUIPES SUIVABLES » | « Antibes U18 » (créée par le match de 1.1) est là, « non suivable », interrupteur éteint | |
| 8.3 | iPad / coach | allumer l'interrupteur « Antibes U18 » | il s'allume ; le texte devient « 0 supporter(s) » ; rouvrir la fenêtre : il reste allumé | |
| 8.4 | iPad / coach | « Créer le lien d'abonnement » | le lien s'affiche une fois, commence par `…/index.html#subscribe=`, avec projet et clé publique | |
| 8.5 | iPad / coach | « Copier », l'envoyer au PC (message ou e-mail) | le lien arrive sur le PC | |
| 8.6 | iPhone / saisie (compte A) | bibliothèque | les boutons « Supporters » et « Lien du club » sont visibles pour le compte A ; la section « Matchs en direct de mes équipes » est absente | |

## 9. Supporters : s'abonner (D1)

À faire sur le PC, dans une **fenêtre de navigation privée**, donc sans session ni configuration (cas du supporter qui reçoit le lien).

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 9.1 | PC / spectateur (navigation privée) | ouvrir le lien d'abonnement reçu en 8.5 | l'appli s'ouvre, se configure seule (projet et clé du lien), la fenêtre « Suivre les matchs de Antibes Volley » apparaît | |
| 9.2 | PC / spectateur | regarder l'adresse | `#subscribe=…` a disparu de la barre d'adresse | |
| 9.3 | PC / spectateur | saisir `samir.supporter@example.com` et le mot de passe d'essai (compte S), « CRÉER MON COMPTE » | le compte est créé ; si une confirmation par e-mail est demandée, le message le dit : confirmer puis rouvrir le même lien | |
| 9.4 | PC / spectateur | après connexion, la fenêtre « Mes équipes » | « Antibes U18 » est proposée, **seulement** les équipes rendues suivables par le club | |
| 9.5 | PC / spectateur | cocher « Antibes U18 » | la case reste cochée après fermeture et réouverture | |
| 9.6 | PC / spectateur | « VOIR LES MATCHS EN DIRECT » | la bibliothèque s'affiche | |
| 9.7 | iPad / coach | rouvrir « 👥 Supporters » | « Antibes U18 » indique « 1 supporter(s) » ; aucun nom ni e-mail de supporter n'est visible | |
| 9.8 | PC / spectateur | se déconnecter, ouvrir de nouveau le lien d'abonnement, « J'AI DÉJÀ UN COMPTE » | connexion puis « Mes équipes » ; l'abonnement n'est pas dupliqué | |

## 10. Supporters : suivre un match en direct (D1)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 10.1 | iPhone / saisie (compte A) | démarrer un match synchronisé de « Antibes U18 », saisir quelques points | pastille verte, aucun bandeau | |
| 10.2 | PC / spectateur (compte S) | bibliothèque, section « Matchs en direct de mes équipes » | la carte du match apparaît en moins de 10 secondes, avec le score ; elle se met à jour | |
| 10.3 | PC / spectateur | cliquer la carte | la vue Spectateur s'ouvre, pastille « EN DIRECT », sans bouton de saisie | |
| 10.4 | iPhone / saisie | saisir un point | il apparaît sur le PC en 1 à 2 secondes | |
| 10.5 | PC / spectateur | couper le réseau puis le remettre | « RECONNEXION », puis retour « EN DIRECT » sans recharger | |
| 10.6 | iPhone / saisie | terminer le match | PC : « MATCH TERMINÉ », score final conservé | |
| 10.7 | iPhone / saisie | démarrer un match d'une équipe **non cochée** (autre nom d'équipe) | il n'apparaît jamais chez le supporter | |
| 10.8 | PC / spectateur | consulter la bibliothèque | aucun match du club en ligne ☁ : le supporter ne voit que les matchs en direct des équipes cochées, jamais l'historique ni les notes privées | |

## 11. Supporters : fin d'abonnement et retrait (D1)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 11.1 | iPad / coach | éteindre l'interrupteur « Antibes U18 » | PC supporter : l'équipe disparaît de « Mes équipes » et ses matchs de la section en direct | |
| 11.2 | iPad / coach | révoquer le lien d'abonnement (confirmer) | un nouvel appareil qui l'ouvre voit « Ce lien d'abonnement n'est plus valable » ; le supporter déjà abonné reste abonné | |
| 11.3 | PC / spectateur (compte S) | « Mes équipes », « Quitter ce club », annuler puis confirmer | la confirmation est demandée ; après confirmation la section « Matchs en direct » disparaît | |
| 11.4 | PC / spectateur | un compte qui n'a jamais suivi de club | aucune section « Matchs en direct de mes équipes », aucun bouton « Mes équipes » | |
| 11.5 | iPad / coach | le nombre de supporters après 11.3 | revient à « 0 supporter(s) » | |

## 12. Notifications de début de match (D2), après la migration 007

À préparer une seule fois (toi, sur le PC, voir `supabase/GUIDE_SUPABASE.md` §5.6) : clés VAPID, secrets, déploiement de la
fonction, webhook sur `match_notifications`, clé publique dans `js/push-config.js` puis GO BUILD. Le PC (Chrome ou Edge) reçoit
les notifications sans installation ; l'essai sur iPad (12.12 et 12.13) est facultatif et vérifie le cas iOS.

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 12.1 | PC / technique | suivre les 5 étapes du guide §5.6 (les clés privées, tu les tapes toi-même) | fonction déployée, webhook créé | |
| 12.2 | PC / spectateur (compte S) | rejoindre le club comme en 9, « Mes équipes », cocher « Antibes U18 » | l'interrupteur « Me notifier » est actif | |
| 12.3 | PC / spectateur | appuyer sur l'interrupteur, accepter la demande d'autorisation du navigateur | l'interrupteur passe à « allumé » | |
| 12.4 | iPhone / saisie | démarrer un match synchronisé de « Antibes U18 » (équipe suivable et cochée par S), fenêtre du PC en arrière-plan | en quelques secondes, notification « Match commencé · Antibes U18 – Nice » sur le PC | |
| 12.5 | PC / spectateur | cliquer la notification | la vue Spectateur du match s'ouvre, « EN DIRECT » | |
| 12.6 | iPhone / saisie | saisir des points, terminer le match, en démarrer un second de la même équipe | une seule notification par match, pas une par point | |
| 12.7 | iPhone / saisie | démarrer un match d'une équipe non cochée par S | aucune notification | |
| 12.8 | PC / spectateur | décocher « Antibes U18 », puis l'iPhone démarre un match de cette équipe | aucune notification | |
| 12.9 | PC / spectateur | éteindre l'interrupteur, l'iPhone démarre un match d'une équipe cochée | aucune notification | |
| 12.10 | PC / spectateur | refuser les notifications dans les réglages du site (cadenas), rouvrir « Mes équipes » | l'interrupteur est grisé avec « Notifications refusées » | |
| 12.11 | PC / spectateur | fermer complètement le navigateur, l'iPhone démarre un match | pas de notification attendue si le navigateur est fermé : noter ce qui se passe | |
| 12.12 | iPad / spectateur facultatif (Safari, appli non installée) | se connecter avec S, « Mes équipes » | l'interrupteur est grisé avec « ajoute d'abord Volley Horizon à l'écran d'accueil » | |
| 12.13 | iPad / spectateur facultatif | Partager, « Sur l'écran d'accueil », ouvrir depuis l'icône, activer l'interrupteur, puis l'iPhone démarre un match | notification reçue sur l'iPad (iOS 16.4 ou plus), un appui ouvre le match | |

## 13. Affichage

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 13.1 | iPhone 13, portrait / saisie | écran de saisie avec bandeau, fenêtre de partage du match | rien ne déborde, rien ne se chevauche, boutons faciles à toucher | |
| 13.2 | iPad / coach | bibliothèque, fenêtres « Lien du club » et « Supporters » | mise en page correcte | |
| 13.3 | PC / spectateur | vue Spectateur par lien, liste du club, « Mes équipes », section en direct | mise en page correcte | |
| 13.4 | iPhone, iPad et PC | thème clair et sombre, français et anglais | textes présents, lisibles | |

## 14. Lancement, marque et installation (tous les rôles)

À faire sur l'iPhone 13 d'abord. Pour voir l'écran de lancement iOS (fond noir nuit), **supprime l'icône de l'écran d'accueil, puis
rouvre l'appli dans Safari et ajoute-la de nouveau** (Partager, « Sur l'écran d'accueil »). Sans cette réinstallation, iOS garde l'ancien écran.

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 14.1 | iPhone / tous | fermer complètement l'appli, l'ouvrir depuis l'icône | l'animation démarre tout de suite : fond noir nuit, **pas de flash blanc** | |
| 14.2 | iPhone / tous | regarder l'animation jusqu'au bout (environ 8 s) | étoiles seules, le ballon se devine, l'aube et le soleil sur l'anneau, puis « VOIR PLUS LOIN » en gros, puis l'accueil avec le coach et les boutons | |
| 14.3 | iPhone / tous | surveiller le moment où le slogan apparaît | **aucun trait rose** horizontal ou vertical, aucun défaut d'affichage | |
| 14.4 | iPhone / tous | toucher l'écran pendant l'animation | elle saute à la fin et l'accueil s'affiche | |
| 14.5 | iPhone / tous | rouvrir l'appli sans la fermer (même session) | pas d'animation, accueil direct ; après fermeture complète elle revient | |
| 14.6 | iPhone / tous | Réglages, langue English, relancer | le slogan est « SEE FURTHER » | |
| 14.7 | iPhone / tous | Réglage d'accessibilité iOS « Réduire les animations » activé, relancer | pas d'animation, accueil direct | |
| 14.8 | iPhone / tous | écouter pendant l'animation | aucun son | |
| 14.9 | iPad / tous | ouvrir l'appli installée | l'animation est correcte en portrait et en paysage, pas d'écran blanc | |
| 14.10 | PC / tous | ouvrir le site de l'appli dans le navigateur | l'animation se joue, un clic la passe | |
| 14.11 | iPhone / tous | lire le nom sous l'icône et le titre de l'accueil | « Horizon » sous l'icône, « Volley Horizon » à l'accueil | |
| 14.12 | PC / spectateur | ouvrir un lien spectateur et la liste d'un club | en-tête « VOLLEY HORIZON » (liste du club : « VOLLEY HORIZON · MATCHS DU CLUB ») | |
| 14.13 | iPad / coach | exporter un rapport de match et une fiche joueur | les fichiers s'appellent `VolleyHorizon_Report_…` et `VolleyHorizon_Player_…`, le nom du produit est « Volley Horizon » | |
| 14.14 | PC / ADMIN | ouvrir les guides PDF du dossier `docs` | `VolleyHorizon_Guide_Utilisateur_FR.pdf`, `VolleyHorizon_User_Guide_EN.pdf`, `VolleyHorizon_Base_de_donnees.pdf` : aucune trace de l'ancien nom « Foresight » | |

## 15. Rôles de l'accueil et des Réglages

Réglages, carte « Rôle » : le choix s'applique tout de suite et reste mémorisé. Les réglages restent pour tout le monde.

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 15.1 | iPhone / SCORER | choisir SCORER, revenir à l'accueil | la carte « PRÉPARATION & SAISIE » (saisie de match, gestion des équipes) | |
| 15.2 | iPad / COACH | choisir COACH (rôle par défaut) | la carte « ANALYSE & CONSULTATION » (bibliothèque, Vue coach, Vue spectateur, rapports) | |
| 15.3 | PC / SPECTATOR | choisir SPECTATOR | la carte « VOIR MATCHS », qui ouvre la bibliothèque en vue spectateur seulement ; le retour ramène à l'accueil | |
| 15.4 | PC / ADMIN | choisir ADMIN | toutes les cartes à la fois | |
| 15.5 | iPad / ADMIN | rester en ADMIN, ouvrir Réglages | la carte « Administration » avec le bouton « ADMINISTRATION WEB » | |
| 15.6 | iPad / COACH | passer en COACH, SCORER puis SPECTATOR, ouvrir Réglages à chaque fois | la carte « Administration » n'apparaît **pas** | |
| 15.7 | iPhone / ADMIN | fermer l'appli et la rouvrir | le rôle choisi est conservé, les cartes de l'accueil sont celles du rôle | |
| 15.8 | iPhone / tous | un appareil neuf (ou données du site effacées) | le rôle est COACH par défaut | |
| 15.9 | iPad / ADMIN | rôle TEST, si le mode test est présent | toutes les cartes, la barre du match de démonstration (lecture, rallye suivant) sur chaque écran | |

## 16. Administration web (rôle ADMIN), après la migration 008

À faire sur le PC (grand écran, souris), page `admin.html` du site de l'appli. Comptes utilisés : **A** (administrateur du « Club Atlantique (essai) »), **B** (autre club), **C** (SCORER), **P** (plateforme), **S** (supporter, créé en partie 9). Les noms de joueurs d'essai sont fictifs.

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 16.1 | iPad / ADMIN | Réglages, « ADMINISTRATION WEB » | la page d'administration s'ouvre | |
| 16.2 | PC / ADMIN | ouvrir la page sans être connecté | un formulaire e-mail et mot de passe, « Administration » | |
| 16.3 | PC / ADMIN | un mauvais mot de passe | « E-mail ou mot de passe incorrect. » | |
| 16.4 | PC / ADMIN | se connecter avec le compte A | la liste des joueurs du club, le menu à gauche, le nom du club dans le sélecteur | |
| 16.5 | PC / ADMIN | menu « Équipes », « + Nouvelle équipe » (nom d'essai) | l'équipe apparaît en colonne | |
| 16.6 | PC / ADMIN | créer une seconde équipe avec le même nom | « Une équipe du club porte déjà ce nom. » | |
| 16.7 | PC / ADMIN | « + Nouveau joueur » (nom fictif) | la fiche du joueur s'ouvre à droite | |
| 16.8 | PC / ADMIN | glisser ce joueur du club sur une équipe | il est ajouté avec le premier numéro libre et le poste R4 | |
| 16.9 | PC / ADMIN | glisser le même joueur sur la même équipe | « Ce joueur est déjà dans cette équipe. » | |
| 16.10 | PC / ADMIN | dans la fiche, changer le poste puis le numéro | « Enregistré », la liste montre le nouveau poste et le numéro | |
| 16.11 | PC / ADMIN | donner à ce joueur le numéro d'un autre joueur de l'équipe | « Ce numéro est déjà pris dans cette équipe. », rien ne change | |
| 16.12 | PC / ADMIN | ajouter le même joueur à une seconde équipe (bouton de la fiche ou glisser) | il garde son poste et reçoit un numéro libre dans cette équipe ; la liste montre les deux équipes | |
| 16.13 | PC / ADMIN | menu « Joueurs » : recherche d'un nom, d'une équipe, filtres équipe et poste | la liste se filtre, le décompte est juste | |
| 16.14 | PC / ADMIN | retirer le joueur d'une équipe (✕), renommer l'équipe, supprimer l'équipe, supprimer le joueur | chaque action est confirmée, les joueurs d'une équipe supprimée restent dans le club | |
| 16.15 | PC / compte S ou C | se connecter à la page avec le compte S (supporter), puis avec le compte C (SCORER) | « Aucun club à administrer avec ce compte. » : un supporter et un SCORER n'administrent rien | |
| 16.16 | PC / compte B | se connecter avec B | il ne voit que le « Club Pyrénées (essai) » et jamais les joueurs du « Club Atlantique (essai) » | |
| 16.20 | PC / compte P | se connecter avec P | le sélecteur de club propose les deux clubs (« Club Atlantique (essai) » et « Club Pyrénées (essai) ») : la plateforme voit tout | |
| 16.17 | PC / ADMIN | recharger la page | les données sont celles du serveur (rien n'a disparu, rien n'est resté d'un essai supprimé) | |
| 16.18 | PC / ADMIN | « Se déconnecter » | retour au formulaire de connexion | |
| 16.19 | PC / ADMIN | réduire la fenêtre sous 800 px | le menu disparaît, la liste reste utilisable | |

## Hors de ce plan (pas encore construit)

Téléchargement d'un match en fichier depuis la liste serveur, plan payant et sauvegardes (A4). Administration web : clubs, membres et invitations, matchs, liens partagés, règle des mineurs, version anglaise.
