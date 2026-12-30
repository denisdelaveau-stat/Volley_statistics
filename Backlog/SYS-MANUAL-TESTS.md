# Vérifications manuelles restantes : ce que TEST_SYS ne peut pas faire

Le plan manuel de 158 étapes est remplacé par **TEST_SYS**, la suite automatique de bout en bout (`tests/test_sys/`). Elle tourne contre le vrai serveur d'essai, avec un iPhone, un iPad et un PC simulés en même temps, et crée ses propres comptes fictifs à chaque exécution. La correspondance de chaque ancienne étape avec son test est dans `tests/test_sys/README.md`.

Restent ici les seules vérifications qui demandent un **vrai appareil** ou un **vrai service de notification**. Coche chaque ligne : OK, ou KO avec ce que tu vois. La page HTML garde tes cases et tes notes sur l'appareil et produit un rapport à enregistrer (bouton « Exporter le rapport »).

## 1. Lancer TEST_SYS

Dans PowerShell, depuis le dossier du dépôt. Le script demande la clé publique (`sb_publishable_…`). Pour les essais qui ont besoin de la base, saisis d'abord toi-même `$env:SUPABASE_DB_URL` (comme pour pgTAP), jamais dans le chat.

```
powershell -ExecutionPolicy Bypass -File tests/test_sys/run.ps1
```

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 1.1 | PC / technique | lancer `run.ps1` sans `SUPABASE_DB_URL` | aucun échec ; quelques essais ignorés (base) ; 2 échecs attendus (`xfail`, SYS-SHARE-02 et -16, pas encore construits) | |
| 1.2 | PC / technique | définir `$env:SUPABASE_DB_URL`, relancer `run.ps1` | aucun échec et aucun essai ignoré pour la base (pgTAP, administration web, `SCORER`, notifications) | |

## 2. Vrai iPhone et vrai iPad (appli installée)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 2.1 | iPhone / tous | supprimer l'icône de l'écran d'accueil, rouvrir le site dans Safari, Partager, « Sur l'écran d'accueil » | « VollEYes » sous l'icône | |
| 2.2 | iPhone / tous | fermer complètement l'appli, l'ouvrir depuis l'icône | animation tout de suite, fond nuit, **pas de flash blanc**, aucun trait rose | |
| 2.3 | iPhone / tous | Réglages iOS, Accessibilité, « Réduire les animations » activé, relancer l'appli | pas d'animation, accueil direct | |
| 2.4 | iPad / tous | même installation, portrait puis paysage | animation correcte, pas d'écran blanc | |

## 3. Vraie notification (après le déploiement de la fonction, guide §5.6)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 3.1 | PC / technique | suivre les 5 étapes du guide §5.6 (les clés privées, tu les tapes toi-même) | fonction déployée, webhook créé | |
| 3.2 | PC / supporter | s'abonner par un lien d'abonnement, cocher une équipe, allumer « Me notifier », accepter l'autorisation | interrupteur allumé | |
| 3.3 | iPhone / saisie | démarrer un match synchronisé de cette équipe, fenêtre du PC en arrière-plan | en quelques secondes, une notification « match commencé » sur le PC | |
| 3.4 | PC / supporter | cliquer la notification | la vue Spectateur du match s'ouvre, « EN DIRECT » | |
| 3.5 | iPad / supporter (appli installée) | se connecter, « Mes équipes », allumer « Me notifier », puis l'iPhone démarre un match | notification reçue sur l'iPad | |

## 4. Lien e-mail (« Être prévenu », guide §5.9 fait)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 4.1 | iPhone / visiteur sans compte | ouvrir un lien de match d'une équipe suivable, « 🔔 ÊTRE PRÉVENU », une vraie adresse e-mail, cocher 15 ans, « RECEVOIR UN LIEN PAR E-MAIL » | « Regarde tes e-mails » ; un e-mail arrive en moins d'une minute | |
| 4.2 | iPhone / visiteur | ouvrir le lien de l'e-mail dans Safari (même appareil) | la Vue Spectateur du même match, connecté, « 🔔 PRÉVENU ✓ », message « Connecté : … » | |
| 4.3 | PC / Réglages | « RECEVOIR UN LIEN PAR E-MAIL » avec une adresse, puis ouvrir le lien sur le PC | l'accueil, connecté ; plus de `?code=` dans l'adresse | |

## 5. Kit d'invitation (migration 012 appliquée)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 5.1 | iPad / coach | « Supporters », « ＋ Créer le lien d'abonnement », « 🎁 KIT D'INVITATION », AFFICHE, A4, « 🖨 IMPRIMER / PDF » | la feuille d'impression ne montre que l'affiche, sur une page A4 ; « Enregistrer en PDF » donne un PDF lisible | |
| 5.2 | iPhone / autre personne | scanner le QR de l'affiche avec l'appareil photo, créer un compte | l'accueil « Suivre les matchs de … » ; dans « Supporters » du coach, « Affiche » passe à 1 | |
| 5.3 | iPad / coach | onglet INSTAGRAM, « ⬇︎ ENREGISTRER L'IMAGE » | la feuille de partage d'iOS propose « Enregistrer l'image » ; l'image carrée est dans Photos, le QR se scanne | |
| 5.4 | iPhone / supporter | « Mes équipes », « 👋 INVITER UN PROCHE », « Envoyer » par Messages à un autre téléphone qui s'abonne | dans « Supporters » du coach, « Invitation d'un supporter » passe à 1 | |

## 6. Résultat final (migration 013 appliquée, fonction redéployée)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 6.1 | iPhone / supporter | « Mes équipes » : « Me notifier » activé, « Résultat final » activé pour l'équipe | rien ne change pour le club | |
| 6.2 | iPad / marqueur | finir un match de cette équipe | dans la minute, l'iPhone reçoit « Fin du match : X gagne » et le score par set | |
| 6.3 | iPhone / supporter | « Résultat final » coupé, un autre match se finit | pas de notification de fin ; celle du début arrive toujours | |

## 7. Annuaire « Clubs » (migration 013 appliquée)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 7.1 | iPad / admin | « Supporters » : ville, « Apparaître dans l'annuaire », une équipe en « PUBLIQUE » | enregistré sans erreur | |
| 7.2 | iPhone / sans compte | accueil, carte « CLUBS » | le club dans la liste ; en direct, son match en haut avec le score ; « REGARDER » ouvre le match | |
| 7.3 | iPhone / sans compte | page du club, « 🔔 SUIVRE », lien e-mail, l'ouvrir | retour sur la page du club, équipe « SUIVIE ✓ » ; dans « Supporters », « Annuaire « Clubs » » passe à 1 | |

## 8. Parcours d'un nouveau club (migrations 029 à 034 appliquées ; guide : `aide.html#club`)

À faire avec une adresse e-mail neuve (que tu peux lire), sur l'appli de test, en suivant le guide comme un nouveau venu. Prérequis Supabase : les deux « Redirect URLs » (`…/admin.html` et `…/admin.html?bienvenue=1`) ; l'e-mail est celui par défaut de Supabase (anglais, « Sign in »), en attendant le SMTP.

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 8.1 | ordinateur / sans compte | `club-request.html` : nom, ville, e-mail, confidentialité, envoyer | « Confirme ton adresse e-mail » : un e-mail part, **aucun club n'est encore créé**, aucun bouton « Créer mon compte » | |
| 8.2 | ordinateur / plateforme | console › Demandes : la demande est « À confirmer » ; aucun bouton « Valider » (seulement « Renvoyer l'e-mail de confirmation » et « Annuler la demande ») | le club n'existe pas encore dans « Clubs » | |
| 8.3 | boîte mail du demandeur | ouvrir l'e-mail reçu, cliquer le lien | **le club est créé à ce moment** ; la console s'ouvre sur le wizard, **étape 1 sur 5** (identité), connectée ; la demande passe à « Club créé » | |
| 8.4 | ordinateur / nouveau | étape 1 : nom complet, site ; Continuer | étape 2 ; revenir en arrière garde les valeurs | |
| 8.5 | ordinateur / nouveau | étape 2 : première équipe et niveau (NON SUIVABLE / PAR LIEN / PUBLIQUE) | étape 3 ; l'équipe apparaît dans la liste | |
| 8.6 | ordinateur / nouveau | étape 3 : ajouter 2 joueurs l'un après l'autre | numéros 1 et 2 proposés ; la liste se remplit | |
| 8.7 | ordinateur / nouveau | étape 4 : ville, « Apparaître dans l'annuaire » | étape 5 | |
| 8.8 | ordinateur / nouveau | étape 5 : un mot de passe (8+), confirmé, Terminer | la console s'ouvre avec le club ; « Ton club est prêt » | |
| 8.9 | ordinateur / nouveau | se déconnecter, se reconnecter sur `admin.html` avec l'e-mail et le mot de passe | on retrouve son club, et lui seul | |
| 8.10 | iPhone / sans compte | carte « CLUBS » de l'accueil | le club et son mur d'affiches s'affichent | |
| 8.11 | ordinateur / plateforme | console › Demandes, une demande « À confirmer » : « Renvoyer l'e-mail de confirmation » ; puis console › Clubs, le club : « Suspendre le club », vérifier qu'il disparaît de la carte « CLUBS » de l'iPhone, « Rétablir le club » | un nouvel e-mail part ; le club suspendu est caché, rétabli il revient (s'il est dans l'annuaire) | |
| 8.12 | tous | relire l'aide en français et en anglais | rien d'inexact, chaque lien s'ouvre | |

À noter si le lien de l'e-mail ne mène pas au wizard : la 2e « Redirect URL » de Supabase, puis la section « Demandes » (l'e-mail est-il parti ? message d'échec ?).

## Hors de ce plan (pas encore construit)

Téléchargement d'un match en fichier depuis la liste serveur (`Backlog/APRES-1.0.md`) ; plan payant et sauvegardes
(`Backlog/RELEASE-1.0.md` §2) ; console d'administration C2 à C4 (`docs/specs/UI-ADMIN.md`).
