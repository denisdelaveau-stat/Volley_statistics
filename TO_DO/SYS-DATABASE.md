# Volley Foresight : base de données Supabase, structure et règles

| | |
|---|---|
| Version | 1.0 |
| Date | 2026-12-12 |
| Projet Supabase | `volleylive-test` (PostgreSQL 17, Francfort) |
| Source | `supabase/migrations/001` à `007` |
| Version PDF | `docs/VolleyForesight_Base_de_donnees.pdf` |

Ce document décrit la base de données Supabase (PostgreSQL) de Volley Foresight : ses tables, ses règles d'accès, ses fonctions et les grands flux. Il est la référence de la structure ; il est écrit d'après les migrations `001` à `007` du dossier `supabase/migrations/`, qui font foi en cas de différence.

## 1. Vue d'ensemble

L'application parle à Supabase avec la **clé publique** seulement. Chaque appel est une fonction SQL qui vérifie le compte et son rôle avant de lire ou d'écrire. Les tables ne sont jamais accessibles en écriture, et en lecture seulement par des règles RLS précises. Un envoi de notification passe par une Edge Function qui garde sa clé privée côté serveur.

## 2. Principes

- **Tout est refusé par défaut.** Les rôles `anon` et `authenticated` n'ont aucun droit sur les tables, sauf des lectures ciblées (RLS). Les écritures et les lectures publiques passent par des **fonctions**.
- **Aucune écriture directe.** Aucun client n'écrit une table. Chaque écriture est une fonction `security definer` qui vérifie le compte et son rôle. Les fonctions ont un `search_path` vide (pas de détournement par un schéma).
- **Événements immuables.** Les événements d'un match (`match_events`) ne sont jamais modifiés ni supprimés, sauf par la suppression du match entier (rôle ADMIN). Une correction est un nouvel événement.
- **Jetons jamais stockés.** Un lien de partage, d'abonnement ou d'invitation contient un jeton aléatoire de 24 octets. Le jeton est montré **une seule fois** ; seule son empreinte SHA-256 est enregistrée.
- **Même réponse pour « absent » et « interdit ».** Une fonction répond `NOT_FOUND` aussi bien quand la ressource n'existe pas que quand le compte n'a pas le droit : on ne peut pas deviner l'existence d'un match.
- **Publication filtrée.** Tout ce qu'un lecteur public (lien, supporter) reçoit passe par `public_events` : les notes privées, raisons de correction et diagnostics sont retirés à tous les niveaux du document.
- **Un seul écrivain par match.** Un match n'accepte les événements que d'un seul appareil (`writer_client_id`), dans l'ordre (`client_sequence` sans trou) : pas de fusion de conflits.

## 3. Schéma des tables

```mermaid
erDiagram
  AUTH_USERS ||--o| profiles : "id"
  AUTH_USERS ||--o| platform_admins : "user_id"
  AUTH_USERS ||--o{ club_members : "user_id"
  AUTH_USERS ||--o{ club_subscriptions : "user_id"
  AUTH_USERS ||--o{ team_follows : "user_id"
  AUTH_USERS ||--o{ push_subscriptions : "user_id"
  clubs ||--o{ club_members : "club_id"
  clubs ||--o{ club_invitations : "club_id"
  clubs ||--o{ club_teams : "club_id"
  clubs ||--o{ matches : "club_id"
  clubs ||--o{ share_links : "club_id"
  clubs ||--o{ club_subscriptions : "club_id"
  club_teams ||--o{ team_follows : "team_id"
  club_teams |o--o{ matches : "team_id"
  matches ||--o{ match_events : "match_id"
  matches ||--o{ share_links : "match_id (scope MATCH)"
  matches ||--o| match_notifications : "match_id"
```

Les clés étrangères vers `auth.users` (comptes gérés par Supabase Auth) sont indiquées pour les tables principales ; `clubs.created_by`, `matches.owner_id`, `share_links.created_by` et `club_invitations.created_by/used_by` y renvoient aussi.

## 4. Dictionnaire des tables

### `profiles` (migration 001)

Profil d'un compte (créé automatiquement).

| Colonne | Type | Remarques |
|---|---|---|
| `id` | uuid PK | = auth.users.id, supprimé avec le compte |
| `display_name` | text | nom affiché, modifiable par son propriétaire |
| `can_create_club` | boolean | faux par défaut ; accordé par l'administrateur de la plateforme seulement |
| `created_at` | timestamptz |  |

**Accès.** Lecture : son propre profil. Mise à jour : `display_name` seulement.

### `platform_admins` (migration 001)

Administrateurs de la plateforme (droit de créer des clubs).

| Colonne | Type | Remarques |
|---|---|---|
| `user_id` | uuid PK | → auth.users |
| `created_at` | timestamptz |  |

**Accès.** Aucune politique : illisible par un client.

### `clubs` (migration 001)

Un club, ou l'environnement personnel d'un individu.

| Colonne | Type | Remarques |
|---|---|---|
| `id` | uuid PK | généré |
| `kind` | text | `CLUB` ou `PERSONAL` (un seul `PERSONAL` par compte) |
| `name` | text | 1 à 120 caractères |
| `created_by` | uuid | → auth.users |
| `created_at` | timestamptz |  |

**Accès.** Lecture : les membres du club.

### `club_members` (migration 001)

Appartenance d'un compte à un club avec son rôle.

| Colonne | Type | Remarques |
|---|---|---|
| `club_id` | uuid PK | → clubs |
| `user_id` | uuid PK | → auth.users |
| `role` | text | `ADMIN`, `COACH` ou `SCORER` |
| `created_at` | timestamptz |  |

**Accès.** Lecture : les membres du club.

### `matches` (migration 001, 006)

Un match synchronisé.

| Colonne | Type | Remarques |
|---|---|---|
| `id` | uuid PK | fourni par l'appareil à la création |
| `club_id` | uuid | → clubs |
| `owner_id` | uuid | → auth.users (celui qui l'a créé) |
| `title` | text | « Équipe_vs_Adversaire_date » |
| `status` | text | `SCHEDULED`, `LIVE` (à MATCH_STARTED), `ENDED` (à MATCH_ENDED) |
| `match_revision` | bigint | compteur de révisions |
| `last_sequence` | bigint | dernier `server_sequence` attribué |
| `writer_client_id` | text | l'unique appareil qui écrit |
| `writer_last_client_sequence` | bigint | dernière séquence de l'écrivain |
| `team_id` | uuid | → club_teams, null si inconnue (migration 006) |
| `created_at` | timestamptz |  |

**Accès.** Lecture : les membres du club.

### `match_events` (migration 001, 003)

Le journal immuable des événements d'un match (source de vérité).

| Colonne | Type | Remarques |
|---|---|---|
| `match_id` | uuid PK | → matches |
| `server_sequence` | bigint PK | ordre canonique, attribué par le serveur |
| `club_id` | uuid | → clubs (copie pour les droits) |
| `event_id` | text UNIQUE | identifiant de l'événement (idempotence) |
| `event_type` | text | MATCH_CREATED, MATCH_STARTED, MATCH_UPDATED, ACTION_RECORDED, SET_STARTED/ENDED, MATCH_ENDED, EVENT_CORRECTED, EVENT_VOIDED… (17 types) |
| `schema_version` | text | version du contrat d'événement |
| `match_revision` | bigint |  |
| `client_id / client_sequence` | text / bigint | appareil et son numéro d'ordre |
| `origin_dedupe_key` | text | unique par match |
| `correlation_id / causation_id` | text | chaînage |
| `provenance` | text | LIVE_CAPTURE, GAMEPAD, IMPORT, PROVIDER_LIVE, SYSTEM, CORRECTION |
| `occurred_at / recorded_at` | timestamptz | horodatages de l'appareil |
| `received_at` | timestamptz | réception par le serveur |
| `payload` | jsonb | contenu, 64 Ko maximum |
| `payload_sha256` | text | empreinte du contenu |

**Accès.** Lecture : COACH et ADMIN. Jamais SCORER. Immuable (déclencheur).

### `share_links` (migration 001, 004, 006)

Liens de partage, d'abonnement.

| Colonne | Type | Remarques |
|---|---|---|
| `id` | uuid PK |  |
| `scope` | text | `MATCH`, `CLUB_LIVE` ou `CLUB_SUBSCRIBE` |
| `match_id` | uuid | → matches, renseigné seulement pour `MATCH` |
| `club_id` | uuid | → clubs |
| `token_hash` | text UNIQUE | empreinte du jeton (le jeton n'est jamais stocké) |
| `created_by` | uuid | → auth.users |
| `created_at / expires_at / revoked_at` | timestamptz | expiration : 1 mois par défaut, aucune pour le club et l'abonnement |

**Accès.** Lecture (sans l'empreinte) : COACH et ADMIN ; SCORER pour les liens de match.

### `club_invitations` (migration 002)

Invitation à rejoindre un club avec un rôle.

| Colonne | Type | Remarques |
|---|---|---|
| `id` | uuid PK |  |
| `club_id` | uuid | → clubs |
| `role` | text | `COACH` ou `SCORER` |
| `token_hash` | text UNIQUE |  |
| `created_by / used_by` | uuid | → auth.users |
| `expires_at / used_at / revoked_at` | timestamptz | 7 jours, usage unique |

**Accès.** Lecture (sans l'empreinte) : ADMIN du club.

### `club_teams` (migration 006)

Les équipes d'un club, créées à partir des matchs synchronisés.

| Colonne | Type | Remarques |
|---|---|---|
| `id` | uuid PK |  |
| `club_id` | uuid | → clubs |
| `name` | text | 1 à 80 caractères, unique par club |
| `followable` | boolean | faux par défaut ; décidé par l'ADMIN |
| `created_at` | timestamptz |  |

**Accès.** Lecture : COACH et ADMIN. Un supporter n'y accède que par des fonctions.

### `club_subscriptions` (migration 006)

Abonnement d'un supporter à un club.

| Colonne | Type | Remarques |
|---|---|---|
| `user_id` | uuid PK | → auth.users |
| `club_id` | uuid PK | → clubs |
| `created_at` | timestamptz |  |

**Accès.** Lecture : ses propres lignes.

### `team_follows` (migration 006)

Équipes cochées par un supporter.

| Colonne | Type | Remarques |
|---|---|---|
| `user_id` | uuid PK | → auth.users |
| `team_id` | uuid PK | → club_teams |
| `created_at` | timestamptz |  |

**Accès.** Lecture : ses propres lignes. Le club ne voit que des comptes.

### `push_subscriptions` (migration 007)

Appareils d'un supporter qui accepte les notifications.

| Colonne | Type | Remarques |
|---|---|---|
| `id` | uuid PK |  |
| `user_id` | uuid | → auth.users |
| `endpoint` | text UNIQUE | adresse du service de notification du navigateur |
| `p256dh / auth` | text | clés publiques de chiffrement du navigateur |
| `created_at` | timestamptz |  |

**Accès.** Aucun accès direct ; fonctions seulement.

### `match_notifications` (migration 007)

File d'attente : une ligne par match à notifier.

| Colonne | Type | Remarques |
|---|---|---|
| `match_id` | uuid PK | → matches (au plus une notification par match) |
| `queued_at` | timestamptz |  |
| `sent_at` | timestamptz | renseigné quand l'envoi est fait |

**Accès.** Aucun accès direct ; l'insertion réveille la fonction d'envoi (webhook).

## 5. Rôles et droits

Rôles d'un compte dans un club : `ADMIN`, `COACH`, `SCORER` (table `club_members`). Un **visiteur** n'a pas de compte (il possède un lien) ; un **supporter** a un compte sans rôle de club.

| Action | Visiteur | Supporter | SCORER | COACH | ADMIN |
|---|---|---|---|---|---|
| Lire un match par lien | oui | - | - | - | - |
| Lire les matchs des équipes cochées | - | oui | - | - | - |
| Écrire des événements (`ingest_events`) | - | - | oui | oui | oui |
| Corriger un événement (`EVENT_CORRECTED`) | - | - | - | oui | oui |
| Lire les événements (Vue coach) | - | - | - | oui | oui |
| Créer / révoquer le lien d'un match | - | - | oui | oui | oui |
| Lien du club, lien d'abonnement, compteurs | - | - | - | oui | oui |
| Rendre une équipe suivable | - | - | - | - | oui |
| Créer un match | - | - | - | oui | oui |
| Supprimer un match, gérer les membres | - | - | - | - | oui |
| S'abonner, cocher, être notifié | - | oui | - | - | - |

## 6. Catalogue des fonctions

Toutes sont `security definer` avec un `search_path` vide. « Visiteur » = appelable sans compte (rôle `anon`) ; « connecté » = rôle `authenticated` avec un compte non anonyme ; « service » = `service_role`, utilisé seulement par l'Edge Function.

### Comptes et clubs

| Fonction | Arguments | Appelant | Droit requis | Effet | Mig. |
|---|---|---|---|---|---|
| `handle_new_user` | déclencheur sur auth.users | système | - | Crée le profil et le club `PERSONAL` du nouveau compte (rôle ADMIN). | 001 |
| `create_club` | (p_name) | connecté | droit `can_create_club` | Crée un club `CLUB` dont l'appelant est ADMIN. | 002 |
| `convert_personal_club` | () | connecté | propriétaire | Transforme l'environnement personnel en club (définitif). | 002 |
| `grant_club_creation` | (p_user, p_allowed) | connecté | administrateur de la plateforme | Accorde ou retire le droit de créer un club. | 002 |
| `set_member / remove_member` | (p_club, p_user, p_role) | connecté | ADMIN du club | Ajoute, change le rôle ou retire un membre ; jamais le dernier ADMIN. | 002 |
| `create_invitation` | (p_club, p_role) | connecté | ADMIN | Renvoie un jeton d'invitation (COACH ou SCORER, 7 jours, usage unique). | 002 |
| `accept_invitation` | (p_token) | connecté | tout compte | Rejoint le club avec le rôle de l'invitation. | 002 |
| `revoke_invitation` | (p_id) | connecté | ADMIN | Révoque une invitation non utilisée. | 002 |

### Matchs et événements

| Fonction | Arguments | Appelant | Droit requis | Effet | Mig. |
|---|---|---|---|---|---|
| `create_match` | (p_id, p_club, p_title) | connecté | COACH, ADMIN | Crée un match du club. | 001 |
| `ingest_events` | (p_match_id, p_client_id, p_events) | connecté | SCORER, COACH, ADMIN | Écrit une suite d'événements en une transaction : un seul écrivain, séquence sans trou, rejeu idempotent, `EVENT_CORRECTED` réservé à COACH et ADMIN. Renvoie les accusés (`acks`). | 001 |
| `delete_match` | (p_match_id) | connecté | ADMIN | Supprime le match et ses événements. | 001 |
| `register_match_team` | (p_match_id, p_name) | connecté | SCORER, COACH, ADMIN | Crée l'équipe (par son nom) si elle est nouvelle, la rattache au match et met le match en file de notification. | 006, 007 |

### Partage par lien

| Fonction | Arguments | Appelant | Droit requis | Effet | Mig. |
|---|---|---|---|---|---|
| `create_share_link / revoke_share_link` | (p_match_id) / (p_link_id) | connecté | SCORER, COACH, ADMIN | Crée (jeton renvoyé une fois) ou révoque le lien d'un match. | 001, 004 |
| `create_club_link` | (p_club) | connecté | COACH, ADMIN | Lien de la liste des matchs en direct du club (sans expiration). | 001 |
| `shared_match` | (p_token, p_after) | visiteur | aucun (jeton) | Événements filtrés d'un match, depuis `p_after`. Ajoute `status`. | 001, 005 |
| `shared_club_live` | (p_token) | visiteur | aucun (jeton) | Matchs en direct du club avec le dernier score. | 001, 005 |
| `shared_club_match` | (p_token, p_match_id, p_after) | visiteur | aucun (jeton) | Un match en direct du club, ou terminé depuis moins de 30 minutes. | 001, 005 |
| `strip_private / public_events` | interne | - | - | Retirent notes, raisons de correction et diagnostics, à tous les niveaux. | 005 |

### Supporters

| Fonction | Arguments | Appelant | Droit requis | Effet | Mig. |
|---|---|---|---|---|---|
| `set_team_followable` | (p_team, p_followable) | connecté | ADMIN | Rend une équipe suivable ou non (non : retire ses abonnés). | 006 |
| `team_follow_counts` | (p_club) | connecté | COACH, ADMIN | Équipes et nombre de suiveurs, jamais leurs noms. | 006 |
| `create_subscription_link` | (p_club) | connecté | COACH, ADMIN | Lien d'abonnement au club (sans expiration). | 006 |
| `subscription_club` | (p_token) | visiteur | aucun (jeton) | Nom du club pour la page d'accueil du lien. | 006 |
| `accept_subscription` | (p_token) | connecté, non anonyme | tout compte | S'abonne au club du lien. | 006 |
| `my_subscriptions` | () | connecté | supporter | Clubs suivis, équipes suivables, cases cochées. | 006 |
| `follow_team / leave_club` | (p_team, p_follow) / (p_club) | connecté | supporter abonné | Coche ou décoche une équipe ; quitte un club. | 006 |
| `my_live_matches` | () | connecté | supporter | Matchs en direct des équipes cochées, avec le score. | 006 |
| `supporter_match` | (p_match_id, p_after) | connecté | supporter | Événements filtrés d'un match d'une équipe cochée. | 006 |

### Notifications

| Fonction | Arguments | Appelant | Droit requis | Effet | Mig. |
|---|---|---|---|---|---|
| `save_push_subscription / remove_push_subscription` | (endpoint, p256dh, auth) / (endpoint) | connecté | supporter | Enregistre ou retire un appareil. | 007 |
| `queue_match_notification` | interne | - | - | Met un match en file, une seule fois, quand il a commencé (reçu il y a moins de 15 minutes) et qu'il a une équipe. | 007 |
| `notification_targets` | (p_match) | service | service_role | Titre du match et appareils des suiveurs (équipe suivable, abonnement présent). | 007 |
| `mark_notification_sent / drop_push_endpoint` | (p_match) / (p_endpoint) | service | service_role | Marque l'envoi ; oublie un appareil disparu. | 007 |

## 7. Flux principaux

### Saisie d'un point (appareil de saisie)

```mermaid
sequenceDiagram
  participant D as Appareil de saisie
  participant A as API PostgREST
  participant F as ingest_events
  participant T as match_events / matches
  D->>A: POST /rpc/ingest_events
  A->>F: appel avec le JWT du compte
  F->>F: rôle ? un seul écrivain ? séquence sans trou ? déjà reçu ?
  F->>T: insère les événements, met à jour le match
  F-->>D: acks + acceptedUpTo
```

Tout est dans une transaction : tout ou rien. Un événement déjà reçu est reconnu sans doublon.

### Partage par lien et lecture par un spectateur

```mermaid
sequenceDiagram
  participant C as Coach ou saisie
  participant F as create_share_link
  participant S as share_links
  participant V as Spectateur (sans compte)
  participant R as shared_match
  C->>F: créer le lien du match
  F->>S: enregistre l'empreinte du jeton
  F-->>C: le jeton (montré une seule fois)
  C->>V: envoie le lien (jeton dans le #)
  V->>R: shared_match(jeton, après)
  R->>S: empreinte valide, non révoquée, non expirée ?
  R-->>V: événements filtrés (public_events)
```

Le jeton est après le # de l'adresse : il n'est jamais envoyé à un serveur web. La lecture se répète chaque seconde.

### Abonnement d'un supporter

```mermaid
sequenceDiagram
  participant K as Club (COACH/ADMIN)
  participant P as Supporter
  participant F as fonctions (006)
  participant T as club_subscriptions / team_follows
  K->>K: équipes suivables + lien d'abonnement
  K->>P: envoie le lien
  P->>F: subscription_club(jeton)
  P->>F: crée le compte, accept_subscription(jeton)
  F->>T: insère l'abonnement
  P->>F: follow_team(équipe, vrai)
  F->>T: insère le suivi
  P->>F: my_live_matches() / supporter_match()
```

Le club voit un nombre de suiveurs par équipe (team_follow_counts), jamais leurs identités.

### Notification de début de match

```mermaid
sequenceDiagram
  participant I as ingest_events
  participant Q as match_notifications
  participant E as Edge Function
  participant N as notification_targets
  participant B as Navigateur du supporter
  I->>Q: MATCH_STARTED reçu, mise en file (une fois)
  Q->>E: webhook (x-webhook-secret)
  E->>N: équipe suivable, abonnés, appareils ?
  N-->>E: titre + appareils
  E->>B: Web Push « Match commencé »
  E->>N: mark_notification_sent / drop_push_endpoint
```

La clé privée VAPID reste dans les secrets de la fonction. Un appareil disparu (404/410) est oublié.

## 8. Codes d'erreur

| Code | Sens |
|---|---|
| `UNAUTHENTICATED` | pas de compte connecté (ou session anonyme) |
| `NOT_FOUND` | ressource absente **ou** interdite (même réponse) |
| `FORBIDDEN` | rôle insuffisant pour cette action |
| `INVALID_REQUEST / INVALID_EVENT` | paramètre ou événement mal formé |
| `WRITER_CONFLICT` | un autre appareil écrit déjà ce match |
| `CLIENT_SEQUENCE_GAP` | numéro d'ordre de l'appareil non consécutif |
| `EVENT_ID_PAYLOAD_MISMATCH` | même `event_id` avec un contenu différent |
| `EVENTS_ARE_APPEND_ONLY` | tentative de modifier ou supprimer un événement |
| `LAST_ADMIN` | retirer le dernier ADMIN d'un club |

## 9. Migrations et tests

Une évolution de la structure est toujours une **nouvelle migration numérotée**, relue avant d'être appliquée (`npx.cmd supabase db push --remote`). Les tests pgTAP (`supabase/tests/database/`) se lancent avec `node supabase/tests/run-remote.mjs`.

| Migration | Contenu | Vérifications pgTAP |
|---|---|---|
| `001_core.sql` | Socle : profils, clubs, membres, matchs, événements immuables, liens de partage, `ingest_events`, lecture publique, droits, temps réel. | 33 |
| `002_clubs_and_roles.sql` | Création de club (droit accordé par la plateforme), conversion, membres, invitations. | 22 |
| `003_match_updated.sql` | Type d'événement `MATCH_UPDATED` (définition du match). | 3 |
| `004_scorer_share_links.sql` | Le SCORER crée et révoque les liens de match. | 10 |
| `005_publication_filter.sql` | Filtre de publication des lecteurs publics, dernier score dans la liste du club, match terminé depuis moins de 30 minutes. | 14 |
| `006_supporters.sql` | Équipes, abonnements, suivi d'équipes, lecteur du supporter, lien d'abonnement. | 23 |
| `007_match_start_notifications.sql` | Appareils de notification, file d'attente, déclencheur au démarrage, fonctions de l'émetteur. | 14 |

Total : 119 vérifications.

## 10. Sécurité : ce qu'il ne faut jamais faire

- Ne jamais mettre la clé `service_role`, le mot de passe de la base ou une clé secrète dans le dépôt, le navigateur ou une conversation.
- Ne jamais écrire une table directement depuis un client ; ajouter une fonction vérifiée.
- Ne jamais stocker un jeton en clair ; ne stocker que son empreinte.
- Ne jamais renvoyer un document brut à un lecteur public : passer par `public_events`.
- Les secrets de l'Edge Function (`VAPID_PRIVATE_KEY`, `WEBHOOK_SECRET`) sont posés par le propriétaire du projet, jamais commités.

## 11. Évolutions prévues

- Écran de gestion des membres et des invitations (les fonctions existent, pas l'écran) : tranche B.
- Plan payant et sauvegardes, quotas, confirmation d'e-mail : tranche A4.
- Règle pour les mineurs (visibilité des matchs publics) : question ouverte O6 de `TO_DO/SYS-SHARE.md`.
- Équipes : un nom mal écrit crée une seconde équipe ; un écran de fusion serait utile.
