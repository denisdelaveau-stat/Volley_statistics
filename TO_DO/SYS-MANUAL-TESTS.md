# Plan de validation manuelle : synchronisation, partage, supporters et notifications (A2, A3a, A3b, A3c, D1, D2)

Ces essais ne peuvent pas être automatisés : ils demandent le vrai serveur (`volleylive-test`), de vrais appareils, un vrai
réseau. Les tests automatiques (fausse base) sont déjà verts ; ce plan valide ce qu'ils ne voient pas.

Coche chaque ligne : OK, ou KO avec ce que tu vois (capture d'écran si possible).

## Appareils et rôles utilisés

| Appareil | Rôle dans les essais | Compte |
|---|---|---|
| **Ordinateur** | Technique seulement : migrations et tests de la base. Jamais pour la saisie. | aucun |
| **iPhone** | **Saisisseur** (SCORER/COACH) : saisie des matchs, partage du lien d'un match. Sert aussi de **supporter** (onglet privé) en partie 10 à 12. | compte A (saisie) ; compte S (supporter) |
| **iPad** | **Coach / club** (COACH-ADMIN) : bibliothèque, Vue coach, liens du club. Sert aussi de **spectateur sans compte** (onglet privé) en parties 5 et 7b. | compte A ; aucun en onglet privé |

Règle : un **onglet privé** n'a ni session ni configuration ; c'est le « visiteur » qui ne connaît que le lien.
Compte A = le compte habituel du club. Compte B = un autre compte (partie 3). Compte S = un compte supporter neuf (parties 10 à 12).

## 0. Avant de commencer

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 0.1 | Ordinateur | `npx.cmd supabase db push --remote` | les migrations `004` à `007` sont appliquées | |
| 0.2 | Ordinateur | saisir `$env:SUPABASE_DB_URL = "…"` (toi, jamais dans le chat), puis `node supabase/tests/run-remote.mjs` | tout vert, 119 vérifications (33 + 22 + 3 + 10 + 14 + 23 + 14) | |
| 0.3 | iPhone et iPad | recharger l'appli, lire le pied de l'accueil | `sys-deployment · build 362` (ou plus) | |
| 0.4 | iPhone et iPad | Réglages, carte Compte, adresse et clé publique, « Enregistrer et activer » | la carte propose e-mail et mot de passe | |
| 0.5 | iPhone et iPad | se connecter avec le compte A | « PROFIL INDIVIDUEL » et « ENVIRONNEMENT PERSONNEL », pastille « CONNECTÉ » à l'accueil | |

## 1. Saisie synchronisée (A2)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 1.1 | iPhone / saisisseur | nouveau match, carte « Où enregistrer ce match ? », choisir **synchronisé**. Noms des équipes : « Antibes U18 » contre « Nice » | le match démarre | |
| 1.2 | iPhone / saisisseur | saisir une dizaine de points | point vert sur la balle ◉ de l'en-tête, aucun bandeau | |
| 1.3 | iPad / coach | bibliothèque, « ☁ ACTUALISER LE SERVEUR » | le match apparaît avec ☁ et « En cours » | |
| 1.4 | iPad / coach | ouvrir le match (Vue coach) | tous les points saisis sont là, sans doublon | |
| 1.5 | iPhone / saisisseur | annuler le dernier point (Annuler) | l'iPad, après actualisation, n'a plus ce point | |
| 1.6 | iPhone / saisisseur | appui sur le point vert | bulle « Synchronisation » (0 en attente, compte) ; un autre appui la ferme | |
| 1.7 | iPhone / saisisseur | nouveau match en choisissant **local** | aucun point ni bandeau de synchronisation ; le match n'apparaît pas sur l'iPad | |

## 2. Hors ligne (A2)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 2.1 | iPhone / saisisseur | match synchronisé : mode avion, saisir une dizaine de points | point rouge, bandeau « HORS LIGNE · N EN ATTENTE » avec N qui monte ; la saisie n'est jamais ralentie | |
| 2.2 | iPhone / saisisseur | attendre 2 minutes, couper le mode avion | le bandeau disparaît, le point passe orange puis vert | |
| 2.3 | iPad / coach | actualiser, ouvrir le match | tous les points, dans l'ordre, sans doublon | |
| 2.4 | iPhone / saisisseur | fermer complètement l'appli en mode avion avec des points en attente, la rouvrir, couper le mode avion | les points en attente partent quand même | |

## 3. Comptes et appareil partagé (A2, O5)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 3.1 | iPad / coach | ouvrir un match ☁ (copie téléchargée), puis Réglages, « SE DÉCONNECTER » | la copie disparaît de la bibliothèque ; les matchs locaux restent | |
| 3.2 | iPad / coach | créer un compte B (autre e-mail) | la bibliothèque ne montre aucun match du compte A | |
| 3.3 | iPad / coach | se déconnecter de B, se reconnecter avec A | les matchs de A reviennent en lignes ☁ | |

## 4. Partager un match (A3a)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 4.1 | iPhone / saisisseur | bibliothèque : sélectionner un match ☁ | le bouton « 🔗 Partager ce match » est visible | |
| 4.2 | iPhone / saisisseur | sélectionner un match local | le bouton n'est pas là | |
| 4.3 | iPhone / saisisseur | « Créer un lien de suivi » | le lien s'affiche une fois, avec la date d'expiration (un mois) | |
| 4.4 | iPhone / saisisseur | « Copier », coller dans une note ; envoyer le lien à l'iPad (message) | le lien commence par `…/spectator.html#share=` | |
| 4.5 | iPhone / saisisseur | « Envoyer… » | la feuille de partage du système s'ouvre | |
| 4.6 | iPhone / saisisseur | fermer la fenêtre, la rouvrir | le lien n'est plus affiché ; « LIENS ACTIFS (1) » | |
| 4.7 | iPhone / saisisseur | pendant une saisie : menu ☰ puis « 🔗 Partager le lien du match » | la même fenêtre s'ouvre | |
| 4.8 | iPhone / saisisseur | pendant une saisie : appui sur le point, « 🔗 Partager le lien du match » | la même fenêtre s'ouvre | |
| 4.9 | iPhone / saisisseur | créer un deuxième lien puis « Révoquer » sur le premier, confirmer | le premier disparaît de la liste, le second reste | |

## 5. Suivre par lien, sans compte (A3b)

Lien du match copié en 4.4, avant la révocation 4.9 (sinon en recréer un). Match en cours sur l'iPhone.

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 5.1 | iPad / visiteur (onglet privé) | ouvrir le lien pendant que le match est en cours | la vue Spectateur s'affiche, pastille « EN DIRECT » | |
| 5.2 | iPhone / saisisseur | saisir un point | il apparaît sur l'iPad en environ 1 à 2 secondes, sans recharger | |
| 5.3 | iPhone / visiteur (autre onglet privé) | ouvrir le même lien | même résultat | |
| 5.4 | iPad / visiteur | couper le Wi-Fi de l'iPad 10 secondes | « RECONNEXION » et bandeau ; le dernier score reste affiché | |
| 5.5 | iPad / visiteur | rester coupé plus de 30 secondes | « FIGÉ DEPUIS HH:MM » avec l'heure du dernier score | |
| 5.6 | iPad / visiteur | remettre le réseau | retour à « EN DIRECT » sans recharger | |
| 5.7 | iPad / visiteur | fermer l'onglet, couper le réseau, rouvrir le lien | « COPIE HORS LIGNE » avec le dernier score connu | |
| 5.8 | iPhone / saisisseur | terminer le match | sur l'iPad « MATCH TERMINÉ », le score final reste affiché | |
| 5.9 | iPad / visiteur | rouvrir le lien d'un match terminé | « MATCH TERMINÉ », score final | |

## 6. Lien révoqué, faux, sécurité

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 6.1 | iPhone / saisisseur | révoquer le lien (4.9) ; puis iPad / visiteur : attendre quelques secondes ou recharger | message « Ce lien n'est plus valable » ; plus de lecture | |
| 6.2 | iPad / visiteur | modifier un caractère du jeton dans l'adresse | même message, ou aucun mode de suivi ; jamais le match d'un autre | |
| 6.3 | iPad / visiteur | ouvrir le lien du match A puis celui d'un match B | chaque lien ne montre que son match | |
| 6.4 | iPad / visiteur | chercher un bouton de saisie, de partage ou de modification | aucun : vue en lecture seule | |
| 6.5 | iPad / coach | après avoir vu un match par lien, ouvrir un match de la bibliothèque | c'est bien celui de la bibliothèque (l'archive du spectateur n'est pas écrasée) | |

## 7. Saisisseur invité (`SCORER`), après la migration 004

Demande un second compte C ajouté comme `SCORER` dans le club (procédure dans `supabase/GUIDE_SUPABASE.md`, tant qu'il
n'y a pas d'écran de gestion des membres, slice B). À faire sur l'iPhone, déconnecté de A puis connecté avec C.

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 7.1 | iPhone / saisisseur C | saisir un match du club, menu ☰ puis « Partager le lien du match » | le lien se crée | |
| 7.2 | iPhone / saisisseur C | révoquer ce lien | accepté | |
| 7.3 | iPhone / saisisseur C | ouvrir la Vue coach d'un match du club | refusée (un `SCORER` ne lit pas les événements) | |

## 7b. Lien du club (A3c), après les migrations 004 et 005

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 7b.1 | iPad / coach (compte A) | bibliothèque : « 🔗 Lien du club » | la fenêtre « LIEN DU CLUB » s'ouvre ; deux boutons côte à côte sous les filtres | |
| 7b.2 | iPad / coach | « Créer le lien du club », « Copier », se l'envoyer | le lien commence par `…/spectator.html#club=` ; « sans expiration » | |
| 7b.3 | iPhone / visiteur (onglet privé) | ouvrir ce lien sans match en cours | « Aucun match en direct pour le moment », pastille « EN DIRECT » | |
| 7b.4 | iPad / saisisseur | démarrer un match synchronisé | en moins de 5 secondes il apparaît dans la liste de l'iPhone avec les noms des équipes | |
| 7b.5 | iPad / saisisseur | saisir des points | le score et « Set n · a – b » de la carte se mettent à jour sur l'iPhone | |
| 7b.6 | iPhone / visiteur | toucher la carte | le match s'ouvre en direct ; « ‹ Matchs du club » ramène à la liste | |
| 7b.7 | iPad / saisisseur | terminer le match pendant qu'il est ouvert sur l'iPhone | « MATCH TERMINÉ », score final conservé, aucun message de lien invalide ; le match quitte la liste | |
| 7b.8 | iPhone / visiteur | couper le réseau | « RECONNEXION » ; la liste reste affichée | |
| 7b.9 | iPad / coach | révoquer le lien du club | iPhone : « Ce lien n'est plus valable » | |
| 7b.10 | iPhone / visiteur | essayer le lien d'un autre club (ou d'un autre compte) | il n'ouvre jamais les matchs du premier | |

## 8. Supporters : le club prépare (D1), après la migration 006

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 8.1 | iPad / coach (compte A) | bibliothèque : bouton « 👥 Supporters » | la fenêtre « SUPPORTERS DU CLUB » s'ouvre | |
| 8.2 | iPad / coach | lire la liste « ÉQUIPES SUIVABLES » | « Antibes U18 » (créée par le match de 1.1) est là, « non suivable », interrupteur éteint | |
| 8.3 | iPad / coach | allumer l'interrupteur « Antibes U18 » | il s'allume ; le texte devient « 0 supporter(s) » ; rouvrir la fenêtre : il reste allumé | |
| 8.4 | iPad / coach | « Créer le lien d'abonnement » | le lien s'affiche une fois, commence par `…/index.html#subscribe=`, avec projet et clé publique | |
| 8.5 | iPad / coach | « Copier », se l'envoyer (message) | le lien arrive à l'iPhone | |
| 8.6 | iPhone / saisisseur (compte A) | bibliothèque | les boutons « Supporters » et « Lien du club » sont visibles pour le compte A ; la section « Matchs en direct de mes équipes » est absente | |

## 9. Supporters : s'abonner (D1)

À faire sur l'iPhone, **onglet privé**, donc sans session ni configuration (cas du supporter qui reçoit le lien).

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 9.1 | iPhone / supporter (onglet privé) | ouvrir le lien d'abonnement reçu en 8.5 | l'appli s'ouvre, se configure seule (projet et clé du lien), la fenêtre « Suivre les matchs de Antibes Volley » apparaît | |
| 9.2 | iPhone / supporter | regarder l'adresse | `#subscribe=…` a disparu de la barre d'adresse | |
| 9.3 | iPhone / supporter | saisir e-mail et mot de passe du compte S, « CRÉER MON COMPTE » | le compte est créé ; si une confirmation par e-mail est demandée, le message le dit : confirmer puis rouvrir le même lien | |
| 9.4 | iPhone / supporter | après connexion, la fenêtre « Mes équipes » | « Antibes U18 » est proposée, **seulement** les équipes rendues suivables par le club | |
| 9.5 | iPhone / supporter | cocher « Antibes U18 » | la case reste cochée après fermeture et réouverture | |
| 9.6 | iPhone / supporter | « VOIR LES MATCHS EN DIRECT » | la bibliothèque s'affiche | |
| 9.7 | iPad / coach | rouvrir « 👥 Supporters » | « Antibes U18 » indique « 1 supporter(s) » ; aucun nom ni e-mail de supporter n'est visible | |
| 9.8 | iPhone / supporter | se déconnecter, ouvrir de nouveau le lien d'abonnement, « J'AI DÉJÀ UN COMPTE » | connexion puis « Mes équipes » ; l'abonnement n'est pas dupliqué | |

## 10. Supporters : suivre un match en direct (D1)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 10.1 | iPad / saisisseur (compte A) | démarrer un match synchronisé de « Antibes U18 », saisir quelques points | pastille verte, aucun bandeau | |
| 10.2 | iPhone / supporter (compte S) | bibliothèque, section « Matchs en direct de mes équipes » | la carte du match apparaît en moins de 10 secondes, avec le score ; elle se met à jour | |
| 10.3 | iPhone / supporter | toucher la carte | la vue Spectateur s'ouvre, pastille « EN DIRECT », sans bouton de saisie | |
| 10.4 | iPad / saisisseur | saisir un point | il apparaît sur l'iPhone en 1 à 2 secondes | |
| 10.5 | iPhone / supporter | couper le réseau puis le remettre | « RECONNEXION », puis retour « EN DIRECT » sans recharger | |
| 10.6 | iPad / saisisseur | terminer le match | iPhone : « MATCH TERMINÉ », score final conservé | |
| 10.7 | iPad / saisisseur | démarrer un match d'une équipe **non cochée** (autre nom d'équipe) | il n'apparaît jamais chez le supporter | |
| 10.8 | iPhone / supporter | consulter la bibliothèque | aucun match du club en ligne ☁ : le supporter ne voit que les matchs en direct des équipes cochées, jamais l'historique ni les notes privées | |

## 11. Supporters : fin d'abonnement et retrait (D1)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 11.1 | iPad / coach | éteindre l'interrupteur « Antibes U18 » | iPhone supporter : l'équipe disparaît de « Mes équipes » et ses matchs de la section en direct | |
| 11.2 | iPad / coach | révoquer le lien d'abonnement (confirmer) | un nouvel appareil qui l'ouvre voit « Ce lien d'abonnement n'est plus valable » ; le supporter déjà abonné reste abonné | |
| 11.3 | iPhone / supporter | « Mes équipes », « Quitter ce club », annuler puis confirmer | la confirmation est demandée ; après confirmation la section « Matchs en direct » disparaît | |
| 11.4 | iPhone / supporter | un compte qui n'a jamais suivi de club | aucune section « Matchs en direct de mes équipes », aucun bouton « Mes équipes » | |
| 11.5 | iPad / coach | le nombre de supporters après 11.3 | revient à « 0 supporter(s) » | |

## 12. Notifications de début de match (D2), après la migration 007

À préparer une seule fois (toi, sur l'ordinateur, voir `supabase/GUIDE_SUPABASE.md` §5.6) : clés VAPID, secrets, déploiement de la
fonction, webhook sur `match_notifications`, clé publique dans `js/push-config.js` puis GO BUILD.

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 12.1 | Ordinateur | suivre les 5 étapes du guide §5.6 (les clés privées, tu les tapes toi-même) | fonction déployée, webhook créé | |
| 12.2 | iPhone / supporter (compte S) | dans Safari (pas installée) : « Mes équipes » | l'interrupteur « Me notifier » est grisé avec « ajoute d'abord VolleyLive à l'écran d'accueil » | |
| 12.3 | iPhone / supporter | Partager, « Sur l'écran d'accueil », ouvrir depuis l'icône, se connecter avec S, « Mes équipes » | l'interrupteur est actif (version iOS 16.4 ou plus) | |
| 12.4 | iPhone / supporter | appuyer sur l'interrupteur, accepter la demande d'autorisation | l'interrupteur passe à « allumé » | |
| 12.5 | iPad / saisisseur (compte A) | démarrer un match synchronisé de « Antibes U18 » (équipe suivable et cochée par S), appli de l'iPhone fermée | en quelques secondes, notification « Match commencé · Antibes U18 – Nice » sur l'iPhone | |
| 12.6 | iPhone / supporter | toucher la notification | la vue Spectateur du match s'ouvre, « EN DIRECT » | |
| 12.7 | iPad / saisisseur | saisir des points, terminer le match, en démarrer un second de la même équipe | une seule notification par match, pas une par point | |
| 12.8 | iPad / saisisseur | démarrer un match d'une équipe non cochée par S | aucune notification | |
| 12.9 | iPhone / supporter | décocher « Antibes U18 », puis l'iPad démarre un match de cette équipe | aucune notification | |
| 12.10 | iPhone / supporter | éteindre l'interrupteur, l'iPad démarre un match d'une équipe cochée | aucune notification | |
| 12.11 | iPhone / supporter | Réglages iOS : refuser les notifications de VolleyLive, rouvrir « Mes équipes » | l'interrupteur est grisé avec « Notifications refusées » | |

## 13. Affichage

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 13.1 | iPhone 13, portrait | écran de saisie avec bandeau, fenêtres de partage et d'abonnement, vue Spectateur avec pastille, « Mes équipes » | rien ne déborde, rien ne se chevauche, boutons faciles à toucher | |
| 13.2 | iPad | bibliothèque, fenêtres « Lien du club » et « Supporters » | mise en page correcte | |
| 13.3 | iPhone et iPad | thème clair et sombre, français et anglais | textes présents, lisibles | |

## Hors de ce plan (pas encore construit)

Téléchargement d'un match en fichier depuis la liste serveur,
plan payant et sauvegardes (A4).
