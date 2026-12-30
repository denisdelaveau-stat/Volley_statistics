# Guide de référence Supabase — VolleyLive

Ce document décrit **tout ce qui a été fait côté Supabase** : les comptes et projets, chaque réglage du tableau de
bord, chaque commande tapée dans le terminal, ce que contient la base, comment les tests fonctionnent, les erreurs
rencontrées et comment refaire l'ensemble depuis zéro. Il est écrit pour être lu sans connaissance préalable des bases de
données.

État décrit : **11 décembre 2026**, branche `sys-deployment`, tranche A1 terminée et tranche A2 construite.

Sommaire

1. Vue d'ensemble
2. Vocabulaire
3. Les deux projets Supabase
4. Chronologie complète de ce qui a été fait (étapes 1 à 16)
5. Ce que contient la base de données
6. Les règles de sécurité, expliquées
7. Les fichiers du dépôt
8. Les mesures de la tranche A1
9. Où se trouvent les secrets et ce qu'il ne faut jamais faire
10. Refaire de zéro : la recette complète
11. Aide-mémoire des commandes
12. Dépannage : les erreurs rencontrées
13. Ce qui n'est pas fait

---

## 1. Vue d'ensemble

VolleyLive était une application qui garde tout sur l'appareil (iPad, iPhone). Pour que plusieurs appareils et
plusieurs personnes partagent un match, il faut un **serveur**. On utilise **Supabase**, un service en ligne qui fournit :

- une **base de données** (PostgreSQL), qui stocke les clubs, les matchs et les événements de saisie ;
- un service de **comptes** (inscription, connexion par e-mail et mot de passe) ;
- une **API** (une adresse web que l'application appelle) ;
- un service **temps réel** (la base prévient les appareils connectés quand une ligne arrive).

Il n'y a **pas de serveur à écrire ni à héberger** : on décrit la base en SQL (les « migrations »), et Supabase fait le
reste.

Schéma du flux d'un événement de saisie :

```
iPad (saisie) ── file d'envoi (outbox) ──► fonction ingest_events() ──► table match_events
                                                                          │
                       ┌──────────────────────────────────────────────────┤
                       ▼                                                  ▼
          autre appareil du coach                        spectateur avec lien
          (Postgres changes, temps réel)                 (lit shared_match() chaque seconde)
```

Principe de sécurité central : **un utilisateur ne peut jamais lire ni écrire ce qui ne lui appartient pas**. Cela est
imposé par la base elle-même (règles « RLS », voir §6), pas par l'application.

---

## 2. Vocabulaire

| Mot | Sens |
|---|---|
| **Projet Supabase** | Une instance complète (une base, des comptes, une API). On en a deux : `volleylive-dev` et `volleylive-test`. |
| **Project ref** | Identifiant court du projet (20 lettres). Il apparaît dans les adresses. Ce n'est **pas** un secret. |
| **PostgreSQL / Postgres** | Le moteur de base de données de Supabase (version 17 ici). |
| **Migration** | Un fichier SQL numéroté (`001_core.sql`…) qui fait évoluer la base. On ne modifie jamais une migration déjà appliquée : on en ajoute une nouvelle. |
| **CLI Supabase** | Le programme `supabase` qu'on lance dans le terminal. On l'appelle avec `npx.cmd supabase …`. |
| **Lier (link)** | Dire à la CLI « ce dossier correspond à ce projet Supabase ». |
| **Push** | Envoyer les migrations du dépôt vers le projet. |
| **RLS** (Row Level Security) | Règles qui filtrent les lignes visibles ou modifiables selon l'utilisateur connecté. Sans règle, personne ne voit rien. |
| **Fonction « security definer »** | Fonction SQL qui s'exécute avec les droits de son propriétaire. Elle sert de « guichet » : l'appli n'écrit jamais directement dans les tables, elle appelle ces fonctions, qui vérifient tout. |
| **Rôles `anon` et `authenticated`** | `anon` : visiteur sans compte (le spectateur avec lien). `authenticated` : utilisateur connecté. |
| **Clé publique (publishable key)** | Clé `sb_publishable_…`, faite pour être dans le navigateur. Elle seule ne donne aucun accès : ce sont les règles RLS et les droits qui protègent. |
| **Clé secrète (secret key / service role)** | Donne tous les droits. **Ne jamais la mettre dans l'application ni dans le dépôt.** Elle n'est utilisée nulle part dans ce projet. |
| **Mot de passe de la base** | Mot de passe de l'administrateur de la base. Sert uniquement au script de test (§4, étape 10). Il se saisit dans le terminal, jamais dans un fichier ni dans une conversation. |
| **pgTAP** | Outil de test écrit en SQL : chaque vérification affiche `ok` ou `not ok`. |
| **Docker** | Programme qui lance des conteneurs. La commande officielle `supabase test db` en a besoin ; il n'est pas installé ici, d'où le script de remplacement (étape 10). |
| **Pooler** | Passerelle de connexion de Supabase. Non utilisée finalement (la connexion directe a fonctionné). |
| **Outbox** | File d'attente locale des événements pas encore confirmés par le serveur. |
| **ACK** | Accusé de réception du serveur pour un événement. |
| **Idempotent** | Renvoyer deux fois le même événement ne crée pas de doublon. |

---

## 3. Les deux projets Supabase

| | `volleylive-dev` | `volleylive-test` |
|---|---|---|
| Rôle | Projet « vrai » à venir (développement puis production) | Projet **jetable** pour tester les migrations et les mesures |
| Création | Créé par toi avant cette session | Créé pendant cette session (étape 2) |
| URL | `https://aqebhrhclpidvgqdyosy.supabase.co` | `https://ihnbrgiidyrejisvcysj.supabase.co` |
| Project ref | `aqebhrhclpidvgqdyosy` | `ihnbrgiidyrejisvcysj` |
| Région | Frankfurt (`eu-central-1`) | Frankfurt (`eu-central-1`) |
| Plan | Free | Free |
| Migrations appliquées | **Aucune** | `001`, `002`, `003` |
| Utilisé par | rien pour l'instant | les tests, la page de mesure, l'application en essai |

Les deux projets sont dans l'organisation **VolleyLive** (plan Free). Le plan Free permet deux projets actifs.

> Règle suivie : on essaie toujours d'abord sur `volleylive-test`. `volleylive-dev` ne reçoit les migrations qu'une fois
> celles-ci validées.

---

## 4. Chronologie complète de ce qui a été fait

Chaque étape indique **où** on agit (tableau de bord Supabase, terminal, page web) et **ce qui a été observé**.

### Étape 1 — Préparer PowerShell

Dans le terminal VS Code (PowerShell), la commande `npx supabase …` a échoué :

```
npx : Impossible de charger le fichier C:\Program Files\nodejs\npx.ps1, car l'exécution de scripts est désactivée
sur ce système.
```

C'est un réglage de Windows, pas un problème de Supabase. **Solution retenue** : écrire `npx.cmd` au lieu de `npx`.
Toutes les commandes de ce guide utilisent donc `npx.cmd`.

Autre solution (non utilisée) : `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`, qui autorise les
scripts pour ton seul utilisateur.

### Étape 2 — Créer le projet de test (tableau de bord)

Sur https://supabase.com/dashboard, dans l'organisation **VolleyLive** : **New project**.

| Champ | Valeur |
|---|---|
| Project name | `volleylive-test` |
| Database password | mot de passe généré (« Generate a password »), noté dans un gestionnaire de mots de passe |
| Region | Frankfurt (`eu-central-1`) : même région que `volleylive-dev`, pour que les mesures de délai soient représentatives |
| Plan | Free |

Options de la section « Data access » du formulaire, **telles que recommandées** (à contrôler dans le projet : elles ne
conditionnent pas la sécurité, car la migration `001` réaffirme tous les droits elle-même) :

- *Enable Data API* : **coché** (l'application appelle l'API).
- *Grant API access to new tables automatically* : **décoché** (on veut des droits explicites table par table).
- *Enable RLS on new tables automatically* : **coché** (sécurité supplémentaire).

Résultat : le projet apparaît avec le statut **Healthy** et la taille de calcul **NANO**. Son project ref est
`ihnbrgiidyrejisvcysj`, visible dans l'adresse `supabase.com/dashboard/project/<ref>`.

### Étape 3 — Vérifier que la CLI fonctionne

```
npx.cmd supabase --version
```

Résultat : **3.6.0**. La première exécution propose de télécharger le paquet : répondre `y`.

### Étape 4 — Se connecter à Supabase depuis la CLI

```
npx.cmd supabase login
```

Le navigateur s'ouvre, tu te connectes à ton compte Supabase, un **code de vérification** s'affiche (à recopier dans le
terminal), puis :

```
Token cli_denis@... created successfully.
You are now logged in. Happy coding!
```

Ce que cela fait : la CLI crée un **jeton d'accès personnel** et le garde sur ta machine. Il lui permet d'agir sur tes
projets (liste, liaison, envoi de migrations). Il n'est pas dans le dépôt. Il peut être révoqué dans le tableau de bord
(*Account → Access Tokens*).

### Étape 5 — Initialiser le dossier supabase

```
npx.cmd supabase init
```

Résultat :

```
Finished supabase init.
Try the new faster, lighter, parallel local stack... supabase init --force
```

Ce que cela crée : le fichier **`supabase/config.jsonc`** (réglages de la CLI). Les dossiers `migrations`, `tests` et
`spike`, déjà présents, ne sont pas touchés.

> **Ne pas lancer** la commande `--force` proposée : elle remplace `config.jsonc`. Ce fichier n'est de toute façon
> utile que pour un environnement local (Docker), qu'on n'utilise pas.

`config.jsonc` est exclu de Prettier (`.prettierignore`) parce qu'il est généré.

### Étape 6 — Lier le dépôt au projet de test

```
npx.cmd supabase link --project-ref ihnbrgiidyrejisvcysj
```

Résultat :

```
Target: project ihnbrgiidyrejisvcysj
Finished supabase link.
```

La CLI **n'a pas demandé le mot de passe de la base** : elle passe par le jeton de l'étape 4. Elle écrit des fichiers
dans `supabase/.temp/` (project ref, adresse du pooler). Ce dossier est ignoré par Git (`supabase/.gitignore`).

### Étape 7 — Simuler l'envoi des migrations

Première tentative :

```
npx.cmd supabase db push --dry-run
```

Elle a **échoué** :

```
Target: local stack (127.0.0.1:54322) · default; pass --remote for volleylive-test (...)
failed to connect to postgres ... ECONNREFUSED 127.0.0.1:54322
Make sure Docker is running, then run: supabase start
To use the linked project instead, pass --remote.
```

Explication : la CLI 3.x vise par défaut une base **locale** (dans Docker). Pour viser le projet en ligne, il faut
**`--remote`**.

Tentative correcte :

```
npx.cmd supabase db push --dry-run --remote
```

Résultat :

```
Target: project volleylive-test (ihnbrgiidyrejisvcysj) · production
Initialising login role...
DRY RUN: migrations will *not* be pushed to the database.
Would push these migrations:
 • 001_core.sql
 • 002_clubs_and_roles.sql
```

(« production » est l'étiquette par défaut de la branche principale d'un projet Supabase ; ce n'est pas la production de
VolleyLive : `volleylive-test` est jetable. « Initialising login role » : la CLI crée un rôle de connexion temporaire.)

### Étape 8 — Envoyer les migrations 001 et 002

```
npx.cmd supabase db push --remote
```

La CLI liste les deux migrations et demande confirmation (`Apply 2 migrations on project volleylive-test … ?` →
**Yes**). Résultat :

```
Applying migration 001_core.sql...
Applying migration 002_clubs_and_roles.sql...
Finished supabase db push.
```

Aucune erreur de SQL : le schéma complet (tables, fonctions, règles de sécurité) est valide. Le tableau de bord
affiche ensuite « Last migration : clubs_and_roles ».

### Étape 9 — Essayer la commande officielle de test (échec attendu)

```
npx.cmd supabase test db --remote
```

Résultat :

```
docker: command not found (podman also not found) — install Docker Desktop or Podman and ensure it is on PATH
```

Explication : cette commande lance l'outil `pg_prove` dans un conteneur Docker. **Docker n'est pas installé** sur cette
machine. Plutôt que d'installer Docker Desktop (lourd), on a écrit un petit script équivalent (étape 10).

### Étape 10 — Lancer les tests de sécurité sans Docker

**Fichier** : `supabase/tests/run-remote.mjs`. Il se connecte directement à la base, active l'extension pgTAP,
exécute chaque fichier de `supabase/tests/database/*.test.sql` (chacun commence par `begin;` et finit par `rollback;` :
**rien ne reste dans la base**) et affiche les lignes `ok` / `not ok`.

**Dépendance ajoutée** (outil de développement uniquement) :

```
npm install --save-dev pg
```

(`pg` est le pilote Node.js pour PostgreSQL ; il est dans `package.json`, section `devDependencies`. L'application
elle-même ne l'utilise pas.)

**Adresse de connexion.** Tableau de bord → bouton vert **Connect** → onglet **Direct** → « Connection string » (c'est
la « connexion directe », `db.<ref>.supabase.co`). Elle ressemble à :

```
postgresql://postgres:[YOUR-DATABASE-PASSWORD]@db.ihnbrgiidyrejisvcysj.supabase.co:5432/postgres
```

Dans le même panneau, **Reset database password** permet de choisir un nouveau mot de passe.

**Lancement** (deux lignes, dans ton terminal, avec le vrai mot de passe à la place de `MOT_DE_PASSE`) :

```
$env:SUPABASE_DB_URL = "postgresql://postgres:MOT_DE_PASSE@db.ihnbrgiidyrejisvcysj.supabase.co:5432/postgres"
node supabase/tests/run-remote.mjs
```

La variable d'environnement n'existe que dans cette fenêtre de terminal ; elle disparaît à sa fermeture. Pour l'effacer
tout de suite : `Remove-Item Env:SUPABASE_DB_URL`.

Si le mot de passe contient des caractères spéciaux (`@ : / # %`), l'adresse casse : utiliser un mot de passe de
lettres et de chiffres seulement.

**Premiers résultats et corrections :**

1. `SQL error: permission denied for table t_token` : les tables temporaires du test étaient créées par
   l'administrateur puis lues avec le rôle « visiteur ». Correction **dans le test** : `grant all on t_token to anon,
   authenticated;` (idem pour `t_ctoken`, `t_club`, `t_inv`). Ce n'était pas un défaut de sécurité.
2. Après correction : 33 + 22 vérifications, toutes `ok`.
3. Plus tard (étape 15), deux échecs apparaissent parce que la base n'est plus vide (tes comptes d'essai y sont) : le
   test comptait *toutes* les lignes. Correction : les comptages sont limités aux données du test.

> **Incident à connaître** : pendant cette étape, le mot de passe de la base a été collé dans la conversation avec
> l'assistant. Il protège un projet jetable sans donnée réelle, donc le risque est faible, mais il faut le considérer
> comme exposé : le **réinitialiser** (Connect → Direct → Reset database password). Règle : ne jamais écrire le mot de
> passe ailleurs que dans le terminal.

### Étape 11 — Réglages d'authentification (tableau de bord)

Menu **Authentication** (icône cadenas) → **Sign In / Providers** (rubrique *Configuration*) → carte **User Signups** :

| Interrupteur | Valeur | Pourquoi |
|---|---|---|
| Allow new users to sign up | **activé** | sinon personne ne peut créer de compte |
| Allow manual linking | désactivé | inutile |
| Allow anonymous sign-ins | **désactivé** | le spectateur par lien n'utilise pas de session : il passe par la fonction `shared_match()` |
| **Confirm email** | **activé** (depuis le 2026-12-30) | un compte ne sert qu'une fois son adresse confirmée par le lien de l'e-mail (SYS-SHARE-51) ; demande un SMTP personnalisé |

Puis **Save changes**. Après rechargement de la page, l'interrupteur « Confirm email » doit rester activé.

Puis **URL Configuration** › **Site URL** : `https://<compte>.github.io/<dépôt>/connexion.html`. C'est la page ouverte par
un lien qui n'en précise aucune : jamais `admin.html`, un particulier arriverait sur la console.

> Les e-mails en français sont dans `supabase/email-templates/` (à coller dans Authentication › Emails › Templates). Les
> comptes des tests TEST_SYS sont créés déjà confirmés par `tests/test_sys/db.mjs account-add`.

### Étape 12 — Récupérer la clé publique (tableau de bord)

**Settings** (roue dentée en bas à gauche) → **API Keys** → section **Publishable key** → clé « default »
(`sb_publishable_…`) → icône de copie.

La section **Secret keys**, plus bas, ne sert à rien ici : **ne pas y toucher, ne jamais copier cette clé**.

La clé publique est faite pour être dans un navigateur. L'URL du projet est `https://ihnbrgiidyrejisvcysj.supabase.co`.

### Étape 13 — Mesurer la latence et la reprise hors ligne (page web)

**Fichier** : `supabase/spike/latency.html`. Ouverture : dans le terminal, `start supabase\spike\latency.html` (ou
double-clic sur le fichier). La page est autonome : elle charge la bibliothèque `supabase-js` depuis Internet.

Elle demande l'URL, la clé publique, un e-mail et un mot de passe de test (gardés seulement dans la session du
navigateur, jamais dans un fichier).

Marche à suivre, dans l'ordre :

1. **Créer le compte** (ou **Se connecter**). Le journal affiche « connecté en tant que … ». Cela prouve que
   l'inscription fonctionne et que la création automatique du profil et de l'environnement personnel (déclencheur
   `on_auth_user_created`) s'exécute.
2. **Créer un match de test** : appelle la fonction `create_match`.
3. **Créer le lien spectateur** : appelle `create_share_link`.
4. **Démarrer les deux spectateurs** : un « coach » abonné au temps réel (Postgres changes, avec session) et un
   « lien » sans session qui lit `shared_match()` chaque seconde. Le journal affiche `canal coach : SUBSCRIBED`.
5. **Test en direct** : 30 événements, un toutes les 2 secondes. **Un seul clic** (deux clics superposent deux
   séries et faussent le tableau).
6. **Test hors ligne** : 20 événements retenus pendant 120 s, puis envoyés d'un coup, puis le même lot est renvoyé.

Les résultats sont au §8.

### Étape 14 — Ajouter la migration 003

Fichier `supabase/migrations/003_match_updated.sql` : ajoute le type d'événement `MATCH_UPDATED` (voir §5.4). Envoi :

```
npx.cmd supabase db push --remote
```

La CLI ne liste que `003_match_updated.sql` (les deux autres sont déjà appliquées) et demande confirmation (`Y`).

### Étape 15 — Relancer les tests de sécurité

```
$env:SUPABASE_DB_URL = "postgresql://postgres:MOT_DE_PASSE@db.ihnbrgiidyrejisvcysj.supabase.co:5432/postgres"
node supabase/tests/run-remote.mjs
```

Premier passage : 2 échecs (comptages globaux, voir étape 10, point 3) ; tests 2 à 32 et tout `002` et `003` : `ok`.
Après correction du test : **33 + 22 + 3 = 58 vérifications, toutes `ok`** (« All tests passed »).

### Étape 16 — Brancher l'application (tranche A2)

L'application ne se connecte au serveur que si elle connaît l'URL et la clé publique **sur l'appareil**. Dans la
console du navigateur de l'appareil (ou via un outil de développement), taper :

```
localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url:'https://ihnbrgiidyrejisvcysj.supabase.co', key:'sb_publishable_…'}))
```

(remplacer `sb_publishable_…` par la clé de l'étape 12), puis recharger la page. Sans cette ligne, l'application reste en
**mode local seul**, exactement comme avant. Le fichier `js/sync-config.js` contient l'URL du projet de test et une clé
**vide** : on ne met jamais la clé dans le dépôt.

La bibliothèque cliente `supabase-js` est copiée dans l'application (`vendor/supabase/supabase.js`, version 2.120.0) :
l'application n'a pas d'étape de compilation, donc rien n'est téléchargé à l'exécution.

---

## 5. Ce que contient la base de données

Tout est dans le schéma `public`. Les trois migrations sont des fichiers SQL dans `supabase/migrations/`.

### 5.1 Migration `001_core.sql` — le noyau

**Extension** : `pgcrypto` (génération d'aléas et de hachages).

**Tables**

| Table | Contenu | Points importants |
|---|---|---|
| `profiles` | un profil par compte (nom affiché, droit `can_create_club`) | créé automatiquement à l'inscription ; l'utilisateur ne peut modifier que `display_name`, jamais `can_create_club` |
| `platform_admins` | les administrateurs de la plateforme | aucune règle de lecture : illisible depuis l'application |
| `clubs` | clubs (`kind` = `CLUB`) et environnements personnels (`kind` = `PERSONAL`) | un seul environnement personnel par compte |
| `club_members` | appartenance d'un compte à un club, avec un rôle `ADMIN`, `COACH` ou `SCORER` | clé (club, compte) |
| `matches` | un match : club, propriétaire, titre, état (`SCHEDULED`, `LIVE`, `ENDED`), dernier numéro d'événement, **appareil scripteur unique** | l'état est changé par les événements `MATCH_STARTED` / `MATCH_ENDED` |
| `match_events` | **le journal des événements** d'un match | numéro serveur croissant (`server_sequence`) ; identifiant d'événement **unique** ; contenu limité à 64 Ko ; empreinte SHA-256 du contenu ; **jamais modifiable ni supprimable** (déclencheur) |
| `share_links` | liens de partage (un match, ou tous les matchs en direct d'un club) | **seule l'empreinte du jeton est stockée**, jamais le jeton ; expiration à un mois pour un lien de match, aucune pour un lien de club ; révocable |

Les sept tables ont la **RLS activée**.

**Déclencheurs**

- `match_events_append_only` : refuse tout `UPDATE` ou `DELETE` sur un événement (erreur `EVENTS_ARE_APPEND_ONLY`), sauf
  pendant la suppression volontaire d'un match entier.
- `on_auth_user_created` : à chaque nouveau compte (non anonyme), crée le profil et l'environnement personnel
  (`kind = 'PERSONAL'`, nom « Personal ») et fait du compte son `ADMIN`.

**Fonctions « guichet »** (l'application n'écrit **jamais** directement dans une table) :

| Fonction | Qui peut l'appeler | Ce qu'elle fait |
|---|---|---|
| `create_match(id, club, titre)` | membre COACH ou ADMIN du club | crée le match |
| `ingest_events(match, appareil, événements[])` | membre SCORER, COACH ou ADMIN | **seul chemin d'écriture** d'événements. Tout ou rien (une transaction). Rejoue sans doublon un événement déjà reçu, refuse un événement dont l'identifiant existe avec un autre contenu, refuse un trou dans la numérotation de l'appareil, refuse un second appareil (un seul scripteur par match). Renvoie les accusés de réception et le dernier numéro accepté |
| `delete_match(id)` | ADMIN du club | supprime le match et ses événements |
| `create_share_link(match)` | COACH ou ADMIN | crée un lien de match, renvoie le jeton **une seule fois** |
| `revoke_share_link(id)` | COACH ou ADMIN | révoque un lien |
| `shared_match(jeton, après)` | **visiteur sans compte** ou connecté | renvoie les événements du **seul** match du lien, valide (non révoqué, non expiré) |
| `create_club_link(club)` | COACH ou ADMIN | crée le lien unique d'un club (matchs en direct) |
| `shared_club_live(jeton)` | visiteur | liste les matchs **en direct** du club |
| `shared_club_match(jeton, match, après)` | visiteur | ouvre un de ces matchs, seulement tant qu'il est en direct |

**Fonctions d'aide** : `current_account()` (le compte de la requête, ou rien si la session est anonyme),
`is_member(club, rôles)` (appartenance à un club, utilisée par toutes les règles), `token_hash(jeton)` (empreinte
SHA-256), `prevent_event_mutation()` et `handle_new_user()` (les deux déclencheurs).

**Codes d'erreur** que renvoient les fonctions (le message de l'erreur est le code) : `UNAUTHENTICATED`,
`INVALID_REQUEST`, `NOT_FOUND` (même réponse pour « n'existe pas » et « pas le droit », pour ne rien révéler),
`WRITER_CONFLICT`, `INVALID_EVENT`, `FORBIDDEN`, `EVENT_ID_PAYLOAD_MISMATCH`, `CLIENT_SEQUENCE_GAP`,
`EVENTS_ARE_APPEND_ONLY`.

**Temps réel** : la table `match_events` est ajoutée à la publication `supabase_realtime`, de façon protégée (le bloc
vérifie d'abord que la publication existe).

### 5.2 Migration `002_clubs_and_roles.sql` — clubs et rôles

| Élément | Rôle |
|---|---|
| table `club_invitations` | invitations à rejoindre un club : à usage unique, 7 jours, rôle COACH ou SCORER ; seule l'empreinte du jeton est stockée |
| `grant_club_creation(compte, autorisé)` | l'administrateur de la plateforme donne ou retire le droit de créer un club |
| `create_club(nom)` | crée un club (compte ayant ce droit) |
| `convert_personal_club()` | transforme l'environnement personnel en club (compte ayant le droit de créer un club) |
| `set_member(club, compte, rôle)` / `remove_member(club, compte)` | l'ADMIN gère les membres ; le dernier ADMIN ne peut pas être retiré |
| `create_staff_invitation(club, rôle, prénom, nom, adresse, équipes)` / `accept_invitation(jeton)` / `revoke_invitation(id)` | invitation par e-mail (`create_invitation` sans adresse est fermée depuis 049) |

Ces fonctions ne sont pas encore utilisées par l'application (tranche B).

### 5.3 Droits : tout est refusé par défaut

À la fin de `001`, les instructions `revoke all` retirent **tous** les droits des rôles `anon` et `authenticated` sur
toutes les tables et fonctions, puis les `grant` n'ouvrent que le strict nécessaire :

- lecture (`select`) seule sur `clubs`, `club_members`, `matches`, `match_events` (et colonnes choisies de `profiles` et
  `share_links`), **filtrée par les règles RLS** ;
- `update` de la seule colonne `display_name` de `profiles` ;
- `execute` sur chacune des fonctions guichet listées plus haut ;
- les trois fonctions `shared_*` sont les **seules** ouvertes au visiteur sans compte.

Ce que les règles de lecture autorisent :

| Table | Qui la lit |
|---|---|
| `profiles` | chacun, son propre profil |
| `clubs`, `club_members`, `matches` | les membres du club |
| `match_events` | **COACH et ADMIN** du club uniquement (un SCORER saisit mais ne relit pas) |
| `share_links` | COACH et ADMIN du club |
| `club_invitations` | ADMIN du club |
| `platform_admins` | personne |

### 5.4 Migration `003_match_updated.sql`

Ajoute `MATCH_UPDATED` à la liste des types d'événements acceptés (`alter table … drop constraint …` puis
`add constraint …`). C'est un ajout : aucune ligne ni fonction existante ne change.

Pourquoi : l'application garde la définition du match (composition, set en cours, remplacements) dans un objet qui
change pendant le match. Tant que les événements « canoniques » n'existent pas, cet objet voyage dans le contenu de
`MATCH_CREATED` (premier événement) puis de chaque `MATCH_UPDATED`, sous la forme `{ "match": { … } }`. Un second
appareil prend le dernier.

### 5.5 Suites d'événements envoyées par l'application

Pour un match « synchronisé », l'ordre est : `MATCH_CREATED` (définition du match), `MATCH_STARTED` (le match passe
à `LIVE`), puis un `ACTION_RECORDED` par action et un `LINEUP_CHANGED` par remplacement, un `MATCH_UPDATED` à chaque
nouvelle version de la définition, `MATCH_ENDED` à la fin (le match passe à `ENDED`). Une annulation d'un événement déjà
envoyé produit un `EVENT_VOIDED`.

---

### 5.6 Notifications de début de match (tranche D2, migration `007`)

Une notification « Match commencé » (noms des équipes seulement) part vers les appareils des supporters qui suivent
l'équipe. Elle est envoyée par la fonction `notify-match-start` (`supabase/functions/`), réveillée par un webhook de base
de données sur la table `match_notifications` (une ligne par match, créée une seule fois). **La clé privée n'est jamais
dans le dépôt ni dans le chat : tu la tapes toi-même.**

**En une commande (depuis le 2026-12-28, `supabase/setup-push.mjs`)** : le script fait la paire de clés, pose les
secrets, écrit la clé publique dans `js/push-config.js`, déploie la fonction et crée le webhook. Aucune clé ne passe
par le chat ni par un fichier du dépôt, sauf la clé publique.

1. Une seule fois par projet : tableau de bord › Database › Webhooks › « Enable webhooks » (sinon le script s'arrête
   avant tout changement et le dit).
2. Dans ton terminal PowerShell (les valeurs, c'est toi qui les tapes) :
   ```
   $env:SUPABASE_ACCESS_TOKEN = "sbp_…"      # Account › Access Tokens ; à révoquer après
   $env:VAPID_SUBJECT = "mailto:ton-adresse"
   node supabase/setup-push.mjs              # dit ce qu'il ferait, ne change rien
   node supabase/setup-push.mjs --yes        # le fait
   ```
   Projet de test par défaut ; pour un autre projet, `$env:SUPABASE_PROJECT_REF = "…"`. Relancer est sans danger
   (un nouveau `WEBHOOK_SECRET` à chaque fois ; les clés VAPID sont gardées, `--new-keys` pour en refaire).
3. Commiter `js/push-config.js` (la clé publique) : je m'en occupe.

Ancienne méthode, à la main (si le script ne peut pas servir) :

1. Appliquer la migration : `npx.cmd supabase db push --remote`.
2. Générer la paire de clés : `npx.cmd web-push generate-vapid-keys`. Garder la clé **privée** pour l'étape 3.
   Coller la clé **publique** dans `js/push-config.js` (`vapidPublicKey`), c'est la seule des deux qui entre dans le dépôt.
3. Poser les secrets (toi, dans ton terminal) :
   `npx.cmd supabase secrets set VAPID_PRIVATE_KEY=… VAPID_PUBLIC_KEY=… VAPID_SUBJECT=mailto:ton-adresse WEBHOOK_SECRET=une-longue-valeur-au-hasard --project-ref ihnbrgiidyrejisvcysj`
4. Déployer : `npx.cmd supabase functions deploy notify-match-start --no-verify-jwt --project-ref ihnbrgiidyrejisvcysj`
   (le contrôle d'accès est le secret `WEBHOOK_SECRET`, vérifié dans l'en-tête `x-webhook-secret`).
5. Tableau de bord Supabase, Database, Webhooks, « Create a new hook » : table `match_notifications`, événement
   `Insert`, type « Supabase Edge Functions », fonction `notify-match-start`, méthode `POST`, en-tête
   `x-webhook-secret` = la valeur de `WEBHOOK_SECRET`.
6. Sur l'iPhone et l'iPad : ajouter VolleyLive à l'écran d'accueil (iOS 16.4 ou plus), l'ouvrir depuis l'icône, puis
   « Mes équipes » et l'interrupteur « Me notifier ».

### 5.7 Vidéo Twitch du match, spectateur de confiance (migration `009`)

La chaîne Twitch d'un match est rangée sur le serveur (`matches.video`). Peuvent la poser, la changer ou la retirer :
le staff du club (marqueur, coach, admin) et un **spectateur de confiance**, c'est-à-dire un compte connecté, abonné au
club et qui suit l'équipe du match. Un lien de match ou de club ne fait que la lire. Le dernier changement gagne.

1. Appliquer la migration : `npx.cmd supabase db push --remote` (la CLI ne liste que `009_match_video.sql`, répondre `Y`).
2. Relancer les tests de sécurité : `node supabase/tests/run-remote.mjs` (21 vérifications de plus dans
   `009_match_video.test.sql`), ou le job CI « TEST_SYS database ».
3. Rien à régler dans le tableau de bord : pas de secret, pas de fonction à déployer.

### 5.8 Prénoms publics et suppression de compte (migration `010`)

Les vues publiques (lien de match, lien de club, supporter) ne montrent plus que le prénom et le numéro d'un joueur :
le nom de famille reste au club. Un compte peut se supprimer lui-même (Réglages › Compte) : son espace perso et ses
matchs sont effacés, les matchs qu'il a saisis pour un club restent au club et passent à un autre admin. Le dernier
admin d'un club qui a d'autres membres est refusé (`LAST_ADMIN`).

1. Appliquer la migration : `npx.cmd supabase db push --remote` (la CLI ne liste que `010_privacy.sql`, répondre `Y`).
2. Relancer les tests de sécurité : `node supabase/tests/run-remote.mjs` (22 vérifications de plus dans
   `010_privacy.test.sql`), ou le job CI « TEST_SYS database ».
3. Rien à régler dans le tableau de bord. Appliquée et vérifiée sur le projet de test le 2026-12-17.

### 5.9 « Être prévenu » depuis un lien et connexion par lien e-mail (migration `011`)

Un spectateur qui a ouvert un lien de match peut demander à être prévenu des matchs de l'équipe, si le club l'a rendue
suivable : une fois connecté, il est abonné au club et suit l'équipe. Il peut se connecter sans mot de passe, par un
lien reçu par e-mail.

1. Appliquer la migration : `npx.cmd supabase db push --remote` (la CLI ne liste que `011_notify_from_share.sql`,
   répondre `Y`).
2. Relancer les tests de sécurité : `node supabase/tests/run-remote.mjs` (16 vérifications de plus dans
   `011_notify_from_share.test.sql`), ou le job CI « TEST_SYS database ».
3. Tableau de bord › Authentication › URL Configuration › **Redirect URLs** : ajouter l'adresse de l'appli, par exemple
   `https://<compte>.github.io/<dépôt>/**` (le lien e-mail ramène sur `spectator.html` ou `index.html`). Sans cela, le
   lien ramène sur la « Site URL » et la demande en attente n'est pas appliquée.
4. Facultatif : Authentication › Email Templates › **Magic Link** : objet et texte en français, par exemple « Connexion
   à Volley Horizon » et « Touche le bouton pour te connecter. Ce lien marche une heure et une seule fois. ».
5. À savoir : le serveur d'e-mails intégré de Supabase limite le nombre d'e-mails par heure. Pour de vrais utilisateurs,
   brancher un serveur SMTP (Authentication › SMTP Settings), à prévoir pour la production.

### 5.10 Kit d'invitation et canaux des abonnés (migration `012`)

Le club fait, à partir d'un lien d'abonnement, un QR code, une affiche et un visuel Instagram ; chaque abonnement garde
son canal (QR, affiche, Instagram, invitation, « Être prévenu », lien), le club en voit le nombre, jamais qui. Un
supporter abonné peut inviter un proche avec un lien à lui (un mois, 10 en cours au plus).

1. Appliquer la migration : `npx.cmd supabase db push --remote` (la CLI ne liste que `012_invite_kit.sql`, répondre
   `Y`). Si Windows bloque la CLI (« spawn UNKNOWN » : son programme n'est pas signé), utiliser à la place
   `node supabase/apply-remote.mjs` (liste ce qui manque) puis `node supabase/apply-remote.mjs --yes`, avec la même
   variable `SUPABASE_DB_URL` (adresse « Session pooler » du bouton **Connect**). Fait sur le projet de test le
   2026-12-18.
2. Relancer les tests de sécurité : `node supabase/tests/run-remote.mjs` (18 vérifications de plus dans
   `012_invite_kit.test.sql`), ou le job CI « TEST_SYS database ».
3. Rien à régler dans le tableau de bord. L'ancienne appli continue de marcher : `accept_subscription` avec un seul
   argument est toujours accepté.

### 5.11 Annuaire « Clubs » et résultat final (migration `013`)

Chaque équipe a trois niveaux (non suivable, par lien, publique) ; l'admin du club peut le faire apparaître dans
l'annuaire « Clubs » (avec sa ville), que tout le monde ouvre sans compte ; à la fin d'un match, les supporters reçoivent
le résultat (« Fin du match : X gagne », les sets).

1. Appliquer la migration : `node supabase/apply-remote.mjs` (doit lister `013_directory_and_final_result.sql`
   seulement), puis `node supabase/apply-remote.mjs --yes`, avec `SUPABASE_DB_URL` (adresse « Session pooler »).
2. Relancer les tests de sécurité : `node supabase/tests/run-remote.mjs` (30 vérifications de plus dans
   `013_directory_and_final_result.test.sql`).
3. **Déployer la fonction** `notify-match-start` (elle sait maintenant envoyer le résultat). Constat du 2026-12-18 :
   elle n'a jamais été déployée sur le projet de test (§5.6 jamais fait, pas de clé publique dans `js/push-config.js`) ;
   l'installation est reportée (RELEASE-1.0 §2). La CLI étant bloquée par Windows, le déploiement passe par
   `node supabase/deploy-function.mjs notify-match-start --yes` avec `SUPABASE_ACCESS_TOKEN` (jeton personnel du
   compte, tapé dans le terminal, révoqué après). Les secrets et le webhook (§5.6) ne
   changent pas : la file `match_notifications` reçoit une ligne `START` puis une ligne `END` par match, toutes deux
   par `Insert`.
4. Rien d'autre dans le tableau de bord. Pour le test : dans l'appli, « Supporters », « ANNUAIRE « CLUBS » », une
   ville, l'interrupteur, une équipe en « PUBLIQUE » ; puis `spectator.html#clubs` sans compte.

### 5.12 Console d'administration et admin plateforme (migration `014`)

L'admin plateforme (table `platform_admins`) lit tout depuis `admin.html` : comptes avec e-mail, abonnés, matchs, liens
partagés, et règle l'annuaire et les niveaux d'équipe de tous les clubs. Un club ne voit toujours jamais qui est abonné.

1. Appliquer la migration : `node supabase/apply-remote.mjs`, puis `--yes` (fait sur le projet de test le 2026-12-18).
2. Tests : `node supabase/tests/run-remote.mjs` (22 vérifications de plus dans `014_admin_console.test.sql`, vert).
3. Se déclarer admin plateforme (tableau de bord, SQL Editor, ton adresse tapée par toi) :
   `insert into public.platform_admins (user_id) select id from auth.users where email = '…' on conflict do nothing;`
4. Un compte créé par lien e-mail n'a pas de mot de passe ; la console n'accepte que le mot de passe. Pour en poser un
   (SQL Editor, valeurs tapées par toi, jamais dans le chat) :
   `update auth.users set encrypted_password = extensions.crypt('…', extensions.gen_salt('bf')), updated_at = now() where email = '…' returning email, updated_at;`
5. Ménage des comptes fictifs de TEST_SYS : `node tests/test_sys/db.mjs cleanup` (compte seulement), puis `--yes`. Fait
   le 2026-12-18 (1 283 comptes et leurs clubs, 9 matchs) ; ensuite chaque exécution de TEST_SYS fait le sien à la fin
   quand `SUPABASE_DB_URL` est défini.

### 5.13 Quota de stockage par club (migration `015`)

Un club garde au plus 200 matchs sur le serveur (environ 1 Mo chacun) ; un match de plus est refusé
(`QUOTA_REACHED`), jamais un match déjà créé. L'écran « Nouveau match » prévient à 80 % et propose LOCAL à la limite.

1. Appliquer la migration : `node supabase/apply-remote.mjs`, puis `--yes`.
2. Tests : `node supabase/tests/run-remote.mjs` (12 vérifications de plus dans `015_club_quota.test.sql`).
3. Relever la limite d'un club (admin plateforme, SQL Editor) :
   `select public.admin_set_club_quota('<id du club>', 400);`

### 5.14 Version de l'autorisation de filmer (migration `016`)

Le serveur garde la version du texte « autorisation de filmer » cochée avec la vidéo d'un match
(`matches.video_consent_version`, version 2 depuis le 2026-12-21).

1. Appliquer la migration : `node supabase/apply-remote.mjs`, puis `--yes`.
2. Tests : `node supabase/tests/run-remote.mjs` (8 vérifications de plus dans `016_video_consent_version.test.sql`).

### 5.15 Surveillance de base (migration `017`)

Un rapport de santé (taille de la base, clubs proches du quota, notifications bloquées, directs sans nouvelles, refus
de synchro signalés par les appareils) : l'écran « Santé » de la console admin (plateforme) et un contrôle chaque nuit.

1. Appliquer la migration : `node supabase/apply-remote.mjs`, puis `--yes`.
2. Tests : `node supabase/tests/run-remote.mjs` (16 vérifications de plus dans `017_health.test.sql`).
3. À la main : `$env:HEALTH_DB_URL = "<adresse Session pooler>"`, puis `node supabase/health-check.mjs` (code 1 s'il y a
   une alerte).
4. Contrôle de nuit : dans GitHub, Settings › Secrets and variables › Actions, le secret `HEALTH_DB_URL` (la base à
   surveiller, la production) ; la variable `HEALTH_DB_LIMIT_BYTES` si le forfait n'est pas de 8 Go (500 Mo en gratuit :
   `524288000`). Un job en échec = un e-mail de GitHub.

### 5.16 Notification réservée avant l'envoi (migration `018`)

La fonction `notify-match-start` réserve la notification (`claim_notification`) avant de l'envoyer : un webhook reçu
deux fois n'envoie qu'une fois. Elle compare aussi son secret en temps constant. La fonction a maintenant deux fichiers
(`index.ts`, `lib.mjs`) : `supabase/deploy-function.mjs` envoie les deux.

1. Appliquer la migration : `node supabase/apply-remote.mjs`, puis `--yes`.
2. Tests : `node supabase/tests/run-remote.mjs` (9 vérifications de plus dans `018_notification_claim.test.sql`).
3. Une fonction déjà déployée doit être redéployée après la migration (elle appelle `claim_notification`).

## 6. Les règles de sécurité, expliquées

1. **Aucune écriture directe.** Les rôles `anon` et `authenticated` ne peuvent faire ni `insert`, ni `update`, ni
   `delete` sur les tables. Tout passe par des fonctions qui vérifient l'identité et le rôle.
2. **Refus par défaut.** Une table sans règle de lecture est illisible. Un droit non accordé explicitement n'existe pas.
3. **Cloisonnement par club.** Chaque ligne porte un identifiant de club ; les règles comparent avec les clubs dont
   l'utilisateur est membre. Un compte B ne voit ni les matchs, ni les événements, ni l'environnement d'un compte A, et
   reçoit la **même réponse** que si le match n'existait pas.
4. **Le visiteur sans compte** n'a accès qu'à trois fonctions (`shared_*`), chacune liée à un jeton : un lien de match
   n'ouvre que ce match ; un lien de club ne liste que les matchs en direct du club ; un lien révoqué ou expiré ne
   marche plus ; un lien n'écrit jamais.
5. **Les jetons ne sont jamais stockés** : seule leur empreinte SHA-256 l'est. Une fuite de la base ne donne pas de lien
   utilisable.
6. **Les événements sont un journal** : jamais modifiés ni effacés (sauf avec leur match entier). Une correction est
   un nouvel événement.
7. **Un seul scripteur par match** : le premier appareil qui envoie devient le scripteur ; un second est refusé
   (`WRITER_CONFLICT`).
8. **Sessions anonymes** : ne comptent jamais comme un compte (`current_account()` renvoie rien).

Tout cela est **vérifié par les 58 tests** de `supabase/tests/database/`, par exemple : « B ne voit aucun match de A »,
« une session anonyme ne lit aucune table et n'écrit rien », « un lien de match n'est pas un lien de club », « un
SCORER ne lit pas les événements », « les événements ne peuvent pas être supprimés », « un événement renvoyé est
reconnu, pas dupliqué ».

---

## 7. Les fichiers du dépôt

```
supabase/
├── GUIDE_SUPABASE.md            ce document
├── README.md                    résumé court (fichiers, règles, état)
├── config.jsonc                 réglages de la CLI (généré par « supabase init »)
├── .gitignore                   ignore .temp/ (fichiers de liaison) et les .env
├── .temp/                       (non versionné) project ref, adresse du pooler
├── migrations/
│   ├── 001_core.sql             tables, sécurité, fonctions, temps réel
│   ├── 002_clubs_and_roles.sql  clubs, membres, invitations
│   └── 003_match_updated.sql    type d'événement MATCH_UPDATED
├── tests/
│   ├── run-remote.mjs           lance les tests pgTAP sans Docker
│   └── database/
│       ├── 001_core_isolation.test.sql   33 vérifications
│       ├── 002_clubs_roles.test.sql      22 vérifications
│       └── 003_match_updated.test.sql     3 vérifications
└── spike/
    └── latency.html             page de mesure (latence, hors ligne)

Dans l'application :
js/sync-config.js        URL et clé publique du serveur (clé vide)
js/sync-account.js       comptes : inscription, connexion, session
js/sync-account-ui.js    carte « Compte » des Réglages et pastille de l'accueil
js/sync-outbox.js        file d'envoi : numérotation, ACK, reprise, annulation
js/sync-client.js        envoi vers les fonctions Supabase, reprise automatique
js/sync-capture.js       pont entre la saisie et la file d'envoi
js/sync-document.js      reconstruit un match depuis les événements du serveur
js/sync-library.js       liste « mes matchs » du serveur
vendor/supabase/         bibliothèque supabase-js 2.120.0 (copie locale)
```

---

## 8. Les mesures de la tranche A1

Faites avec `supabase/spike/latency.html` sur `volleylive-test`, depuis un navigateur de bureau (Windows), région
Frankfurt, plan Free. **Cible : p95 ≤ 3 secondes, aucun événement perdu.**

**Test en direct (30 événements, un toutes les 2 s) — série propre :**

| Spectateur | reçus | min | médiane | p95 | max |
|---|---|---|---|---|---|
| Coach (Postgres changes) | 30/30 | 187 ms | 500 ms | 744 ms | 765 ms |
| Lien (lecture chaque seconde) | 30/30 | 241 ms | 887 ms | 1271 ms | 1321 ms |

Aller-retour d'envoi (confirmation du serveur) : médiane 232 ms, p95 405 ms.

*(Une première série avait été superposée à une seconde par un double clic : elle a été écartée.)*

**Test hors ligne (20 événements retenus 120 s, puis envoyés d'un coup) :**

- confirmation du lot en 697 ms, « accepté jusqu'à la séquence 20 » ;
- reçus complets et dans l'ordre : coach 20/20 en 990 ms, lien 20/20 en 1130 ms ;
- renvoi du même lot : « tous les accusés sont rejoués », aucun doublon.

**Décision** : « Postgres changes » pour les coachs ; lecture de `shared_match()` chaque seconde pour les liens. Les
canaux Broadcast privés ne sont pas nécessaires pour l'instant.

**Limites de la mesure** : un seul poste, émetteur et récepteur dans la même page (même horloge). À refaire sur un
iPad en 4G (tranche A4).

---

## 9. Où se trouvent les secrets et ce qu'il ne faut jamais faire

| Élément | Secret ? | Où il vit | Dans le dépôt ? |
|---|---|---|---|
| URL du projet | non | `js/sync-config.js` | oui |
| Project ref | non | adresse du projet, `supabase/.temp/` | `.temp` ignoré |
| **Clé publique** `sb_publishable_…` | non (faite pour le navigateur) | `localStorage` de l'appareil | **non** (champ vide dans le fichier) |
| **Clé secrète / service role** | **OUI, totale** | nulle part | **jamais** |
| **Mot de passe de la base** | **OUI** | ton gestionnaire de mots de passe ; variable `SUPABASE_DB_URL` le temps d'un test | **jamais** |
| Jeton d'accès de la CLI | **OUI** | ta machine (créé par `supabase login`) | **jamais** |
| Mot de passe d'un compte de test | oui (jetable) | ta tête, la page de mesure en mémoire de session | **jamais** |

Règles :

- ne jamais coller un mot de passe, un jeton ou une clé secrète dans une conversation, un commit, un ticket ou un
  fichier ;
- si l'un d'eux a fuité : le **réinitialiser** (mot de passe de la base : Connect → Direct → Reset database password ;
  jeton : Account → Access Tokens → révoquer ; clés : Settings → API Keys) ;
- on ne désactive jamais la RLS d'une table ; on n'ajoute jamais de droit « large » pour contourner une erreur.

---

## 10. Refaire de zéro : la recette complète

À suivre pour un **nouveau projet** (par exemple `volleylive-dev` le jour où il faudra l'utiliser). Les commandes se
tapent à la racine du dépôt, dans PowerShell, avec `npx.cmd`.

1. **Créer le projet** (tableau de bord, étape 2) : nom, mot de passe généré et noté, région Frankfurt.
2. **Réglages d'authentification** (étape 11) : inscription activée, anonyme désactivé, SMTP personnalisé, « Confirm email »
   activé, Site URL sur `connexion.html`.
3. **Se connecter à la CLI** (une fois par machine) : `npx.cmd supabase login`.
4. **Lier le dépôt au nouveau projet** : `npx.cmd supabase link --project-ref <ref>`.
5. **Vérifier ce qui sera envoyé** : `npx.cmd supabase db push --dry-run --remote`.
6. **Envoyer les migrations** : `npx.cmd supabase db push --remote` (répondre `Y`).
7. **Lancer les tests de sécurité** (sur un projet **vide**, ou jetable) :
   ```
   $env:SUPABASE_DB_URL = "postgresql://postgres:MOT_DE_PASSE@db.<ref>.supabase.co:5432/postgres"
   node supabase/tests/run-remote.mjs
   ```
   Attendu : `All tests passed.` (58 vérifications).
8. **Récupérer la clé publique** (Settings → API Keys) et la poser sur l'appareil (étape 16).
9. **Contrôler** dans le tableau de bord : Table Editor (les 8 tables sont là), Authentication (aucun utilisateur de test
   à garder).

> Les tests créent des utilisateurs et des matchs **dans une transaction annulée** : ils ne laissent rien. Mais ils
> comptent parfois des lignes : sur un projet qui contient déjà des données réelles, un test doit être relu avant d'être
> lancé.

**Changer le schéma plus tard** : ne jamais modifier une migration appliquée. Créer `004_….sql`, la relire, l'essayer
sur `volleylive-test` (`db push --remote` puis les tests), et seulement ensuite sur le projet réel.

---

## 11. Aide-mémoire des commandes

Terminal VS Code : `Ctrl + ù` (clavier français) ou menu **Terminal → Nouveau terminal**. Toujours `npx.cmd`.

| Commande | Effet |
|---|---|
| `npx.cmd supabase --version` | affiche la version de la CLI (3.6.0) |
| `npx.cmd supabase login` | connecte la CLI à ton compte (navigateur + code) |
| `npx.cmd supabase init` | crée `supabase/config.jsonc` (déjà fait ; ne pas relancer avec `--force`) |
| `npx.cmd supabase link --project-ref <ref>` | lie le dépôt à un projet |
| `npx.cmd supabase db push --dry-run --remote` | simule l'envoi des migrations, n'écrit rien |
| `npx.cmd supabase db push --remote` | envoie les migrations non encore appliquées |
| `npm install --save-dev pg` | ajoute le pilote PostgreSQL pour le script de test (déjà fait) |
| `$env:SUPABASE_DB_URL = "postgresql://postgres:MDP@db.<ref>.supabase.co:5432/postgres"` | prépare la connexion (dans cette fenêtre seulement) |
| `node supabase/tests/run-remote.mjs` | lance les 58 vérifications de sécurité |
| `Remove-Item Env:SUPABASE_DB_URL` | efface l'adresse de connexion de la fenêtre |
| `start supabase\spike\latency.html` | ouvre la page de mesure |
| `npx.cmd supabase test db --remote` | **ne fonctionne pas ici** (demande Docker) |
| `npx.cmd supabase db push --dry-run` (sans `--remote`) | **ne fonctionne pas ici** (vise une base locale Docker) |

Dans la console du navigateur de l'appareil (pour brancher l'application) :

```
localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url:'https://<ref>.supabase.co', key:'sb_publishable_…'}))
```

---

## 12. Dépannage : les erreurs rencontrées

| Message | Cause | Solution |
|---|---|---|
| `npx : Impossible de charger le fichier … npx.ps1 … l'exécution de scripts est désactivée` | PowerShell bloque les scripts | écrire `npx.cmd` |
| `failed to connect to postgres … 127.0.0.1:54322 … ECONNREFUSED` / `Make sure Docker is running` | la CLI 3.x vise une base locale par défaut | ajouter `--remote` |
| `docker: command not found (podman also not found)` | `supabase test db` demande Docker | utiliser `node supabase/tests/run-remote.mjs` |
| `SUPABASE_DB_URL is not set.` | variable non définie dans cette fenêtre | retaper la ligne `$env:SUPABASE_DB_URL = "…"` |
| `postgresql://… n'est pas reconnu comme nom d'applet de commande` | l'adresse a été tapée seule, sans `$env:SUPABASE_DB_URL = "` devant | taper la ligne complète, entre guillemets |
| `SQL error: permission denied for table t_token` | table temporaire de test lue par un rôle sans droit | `grant all … to anon, authenticated` dans le test (corrigé) |
| `not ok 1 … have: 3 want: 2` et `not ok 33 … have: 110 want: 0` | le test comptait toutes les lignes alors que la base contient des données d'essai | comptages limités aux données du test (corrigé) |
| le compte créé ne peut pas se connecter | adresse pas encore confirmée | ouvrir le lien de l'e-mail, ou le renvoyer depuis Réglages › Compte |
| la page de mesure affiche une ligne rouge à l'inscription | URL ou clé mal recopiée | recopier la clé `sb_publishable_…` en entier |
| l'application reste en mode local alors qu'un compte existe | clé non posée sur l'appareil | étape 16 |
| `permission denied` en appelant une fonction depuis l'application | droit `execute` manquant | vérifier le `grant execute` de la fonction dans la migration |
| `Error: spawn UNKNOWN` (errno -4094) avec `npx.cmd supabase …` | le programme de la CLI (3.7.0, non signé) est bloqué par le contrôle d'application de Windows | `node supabase/apply-remote.mjs` puis `--yes` pour les migrations (§5.10) ; `node supabase/tests/run-remote.mjs` pour les tests |
| `getaddrinfo ENOTFOUND ....pooler.supabase.com` | l'exemple `....` a été recopié au lieu du vrai nom du serveur | copier l'adresse entière depuis **Connect** › **Session pooler**, ne remplacer que `[YOUR-PASSWORD]` |

---

## 13. Ce qui n'est pas fait

- **`volleylive-dev` n'a aucune migration.** Elle sera appliquée quand `volleylive-test` aura passé tous les critères de
  la tranche A2 (test à deux appareils).
- **Plan Free** : pas de sauvegardes automatiques gérées comme en payant, limites de connexions temps réel et de
  stockage, et un projet inactif peut être mis en pause. Un plan payant avec sauvegardes, et une restauration essayée
  une fois, sont **exigés avant le premier vrai utilisateur** (tranche A4, exigence SYS-SERVER-16).
- **Confirmation d'e-mail** désactivée pour les essais (à traiter avant la production).
- **Pas de mise à jour en direct** d'un match déjà ouvert sur un second appareil (tranche A3).
- **Filtre de publication** des liens spectateur (pas de notes privées, pas de motifs de correction) : à faire en A3.
- **Copies de matchs sur un appareil partagé** après déconnexion : règle à décider (spec SYS-SHARE, point O5).
- **Rôles de club dans l'application** (inviter, changer de rôle, créer un club) : les fonctions existent côté base
  (`002`), pas encore d'écran (tranche B).
- **Mesures sur iPad en 4G** : à faire.

Spécifications de référence : `docs/specs/SYS-SERVER.md` (serveur construit), `docs/specs/SYS-SHARE.md` (comptes, rôles,
liens), `Backlog/APRES-1.0.md` (ce qui reste à faire).
