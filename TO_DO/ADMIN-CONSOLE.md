# Console d'administration : note de travail

| Champ | Valeur |
|---|---|
| Statut | Note de travail (pas une spec) : ce qui est retenu de la spec externe, où c'est déjà construit, ce qui reste |
| Version | 0.2 |
| Date | 2026-12-18 |
| Source | Spec externe « Volley Horizon – Administration Console (Back-office) », FS-SPEC-ADMIN-001 v0.4 (2026-12-17, proposition non validée), prototype `VolleyHorizon_Admin_Console_v4.html` |
| Specs liées | UI-ADMIN (la page `admin.html`, 1.3, UI-ADMIN-11 à -17), SYS-SHARE (-14, -26, -29, -33 à -37, -40, -41, -43, -45, -47, -50), SYS-SERVER (migrations 001, 002, 008 à 014), SPECTATOR-ONBOARDING (S6), RELEASE-1.0 |

La spec externe part de zéro (prototype en données de démonstration, tables à créer). Ici, la console est la suite de
`admin.html` (UI-ADMIN), sur les tables et les règles déjà en place ; chaque écran de la spec est branché sur notre
modèle. Ses identifiants (`FR-…`, `AC-…`) servent de référence ; les exigences retenues entreront dans UI-ADMIN au fil
des tranches.

## 1. Décisions du 2026-12-18

| Sujet | Spec externe | Décision |
|---|---|---|
| Modèle de données (§10) | Nouvelles tables `club`, `team`, `player`, `app_user`, `user_role`, `staff`, `match` (score tapé, statut « programmé »), `video` | **Garder le nôtre** : `clubs`, `club_members`, `club_teams`, `players`, `team_memberships`, `matches` + `match_events`. Un match naît des actions du marqueur : pas de match programmé, pas de score saisi dans la console |
| Mineurs et abonnés (§4.2, §4.5) | Noms et e-mails des abonnés aux admins de club et au support ; mineurs masqués par initiales, année de naissance, consentements | **Garder les décisions vie privée du 2026-12-17** : le club voit des comptes par canal, jamais qui ; prénom + numéro dans les vues publiques ; pas d'année de naissance ni de consentements avant S6 |
| Rôles (§3, §11) | Coach et marqueur limités à leurs équipes ; rôle actif envoyé et vérifié par la base à chaque requête | **Équipes + rôle actif affiché** : coach et marqueur rattachés à leurs équipes, vérifié par la base ; rôles plateforme et support ajoutés ; le rôle actif filtre l'écran, la base vérifie les droits réels de la personne (pas de rôle dans chaque requête) |
| Appareils (NFR-01) | De 360 px (téléphone) à l'ordinateur | **Ordinateur seulement** (décision du 2026-12-18) : pas de mise en page téléphone ni tablette |
| Statistiques de connexion (§6.8, `app_session`) | Mesure de chaque visite, invités, plateforme, canal | **Après la 1.0** : la 1.0 garde les comptes déjà là (abonnés par canal, équipes suivies) |
| Admin plateforme (§4, 2026-12-18) | Tout lire, tout gérer | **Accès complet** à toutes les données, dans C1 (migration 014, SYS-SHARE-50) ; le club ne voit toujours jamais qui est abonné |
| Mise en page (C1) | Maquettes A, B, C | **C, avec la vue d'ensemble de B** : liste et détail côte à côte |

## 2. Correspondance avec l'existant

| Spec externe | Chez nous | État |
|---|---|---|
| `platform_admin` | Table `platform_admins` (001), droit de créer un club (`can_create_club`, SYS-SHARE-36) | Côté base ; pas d'écran |
| `support` | — | À faire (C4) |
| `club_admin`, `coach`, `scorer` (FR-MRL-01, -02) | `club_members.role` `ADMIN`, `COACH`, `SCORER`, un rôle par club, plusieurs clubs par compte (SYS-SHARE-24, -29) | Fait, pour tout le club ; le périmètre par équipe est à faire (C2) |
| Invitation d'un membre (§6.2) | Lien d'invitation au club (SYS-SHARE-37, migration 002) | Côté base ; pas d'écran |
| Équipes, joueurs, numéros, postes (§6.3, §6.4, §7.2) | `admin.html` : liste, fiche, tableau des équipes, glisser-déposer (UI-ADMIN-01 à -10, migration 008) | Fait (nom unique, numéro unique dans l'équipe, 0 à 99) |
| Visibilité d'équipe (§6.3, §7.4) | Trois niveaux `NONE` / `LINK` / `PUBLIC` (SYS-SHARE-47, migration 013) | Côté appli (« Supporters ») ; pas dans la console |
| Annuaire, ville (§6.2, §7.4) | `clubs.listed`, `clubs.city` (013) | Côté appli ; pas dans la console |
| Abonnés par canal, équipes les plus suivies (§6.1) | `subscription_sources` (7 canaux, 012, 013), `team_follow_counts` | Côté appli ; pas de tableau de bord |
| Matchs saisis, score par set (§6.6) | Matchs du serveur, `match_result` (013) ; suppression par l'admin (SYS-SHARE-14, 010) | Dans la bibliothèque de l'appli ; pas dans la console |
| Vidéos (§6.7) | Une chaîne Twitch par match (SYS-SHARE-43, 009), posée par le staff ou un spectateur de confiance | Dans la Vue Spectateur ; pas dans la console |
| Suppression d'un compte (§7.3 « Subscriber ») | « SUPPRIMER MON COMPTE » (SYS-SHARE-14, 010) | Fait, par la personne elle-même |

## 3. Tranches proposées

| Tranche | Contenu | État |
|---|---|---|
| C1 | Coquille de la console dans `admin.html` : menu latéral (entrées selon les droits, nombres), « Vue d'ensemble » (chiffres, abonnés par canal, équipes les plus suivies, points d'attention : équipe sans coach ou sans marqueur, club sans ville dans l'annuaire), listes Clubs / Équipes / Joueurs avec recherche, tri, nombre de lignes, export CSV (UTF-8 BOM, `;`), panneau de détail ; dans le détail : annuaire et ville du club, niveau de l'équipe (fonctions de 013) ; thème clair / sombre du système ; ordinateur seulement (FR-LST-01 à -07, §5.1, §6.1 à §6.4, NFR-02, -03) | **Fait** (build 491, maquette C + vue d'ensemble de B, UI-ADMIN-11 à -17) ; avec en plus les écrans « PLATEFORME » (Comptes, Abonnés, Matchs, Liens partagés) et l'accès complet de l'admin plateforme (migration 014, appliquée, pgTAP 014 vert) |
| C2 | Staff et périmètre : membres du club par rôle (liste, détail), invitation (lien de 002), changement de rôle, retrait (jamais le dernier admin) ; **coach et marqueur rattachés à des équipes** (nouvelle table, droits vérifiés par la base pour les joueurs, les matchs et la vidéo de ces équipes) ; écrans Coachs / Marqueurs (§6.5, FR-ROL-03 à -06, AC-03, AC-17, AC-18) | À faire ; les droits actuels par club restent valables pour l'ADMIN |
| C3 | Matchs et vidéo en lecture : matchs du serveur (date, équipe, adversaire, état en direct / terminé, sets, marqueur, nombre d'actions), détail avec le tableau des sets (`match_result`), suppression (010), chaîne Twitch du match (009) (§6.6, §6.7 réduit) | À faire |
| C4 | Plateforme : rôle `support` (lecture seule sur tout, e-mail d'un compte pour l'assistance), comptes et rôles (puces, ajout, retrait), sélecteur de rôle actif (FR-MRL-03 à -05, FR-SGN-02, -03), **journal d'audit** : table en écriture seule, auteur et rôle actif, conservé 12 mois, purge quotidienne (`pg_cron`), écran des 50 dernières entrées (§8, AC-20, AC-21) | À faire ; la page de confidentialité devra citer le journal |
| C5 | Statistiques de connexion (§6.8, `app_session`) : mesure anonyme des visites, écran « Connexions » | Après la 1.0 |
| — | Parents / membres à valider, consentements nom et photo, mineurs (§4.2 `subs.validate`, §6.4) | Avec S6 (SPECTATOR-ONBOARDING), après la 1.0 |

## 4. Écarts assumés

- **Pas de match créé ni de score tapé dans la console** (§6.6, §7.2 « Match », AC-06) : le match vient de la saisie ;
  la console le lit, le supprime et pose sa vidéo. Pas d'état « programmé », pas de « prochains matchs ».
- **Vidéo** : une chaîne Twitch par match, pas de liste de vidéos (replay, résumé, YouTube, fichier, vues, durée).
- **Visibilité** : trois niveaux `NONE` / `LINK` / `PUBLIC` (SYS-SHARE-47) ; pas de « membres seulement ».
- **Abonnés** : jamais nommés pour le club (FR-MSK-02 s'applique à tous les rôles de club) ; l'écran « Abonnés »
  nominatif (§6.9) n'existe que pour l'admin plateforme et le support, pour l'assistance. Pas de « Validate / Reject »
  avant S6.
- **Joueurs** : pas d'année de naissance, de case « mineur » ni de consentements ; les vues publiques montrent le
  prénom et le numéro (migration 010) ; la console du club montre le nom complet, saisi par le club.
- **Rôle actif** : filtre de l'écran et étiquette du journal ; la base contrôle les droits réels de la personne
  (FR-MRL-07 et FR-SEC-02 ne sont pas suivis à la lettre).
- **Connexion** : e-mail et mot de passe, ou lien par e-mail (UI-HOME-26) ; un compte s'inscrit lui-même (supporters),
  la console ne s'ouvre qu'avec un rôle (« Aucun club à administrer », UI-ADMIN-03).
- **Champs absents du modèle** : code du club, couleur, logo, catégorie / niveau / saison de l'équipe, équipe de jeunes.
  À ajouter seulement si un écran en a besoin.
- **Source de données** (§9) : pas de mode démonstration ni de saisie d'URL et de clé dans la console ; la page utilise
  la configuration de l'appareil (`volleyLive.syncConfig.v1`).
- **Suppression d'un club** (§7.3) : pas dans la 1.0.
- **Défauts connus de C1** : sans serveur configuré, le formulaire de connexion reste affiché et répond « mot de passe
  incorrect » ; le club ouvert par défaut est le premier par ordre alphabétique (pas celui du compte). À corriger avec C2.
- **Essai local** : `admin.html` servie depuis le PC demande la clé publique du serveur (dans `js/sync-config.js` ou le
  stockage du navigateur) ; GitHub Pages ne publie la console qu'après le merge dans `main`.
