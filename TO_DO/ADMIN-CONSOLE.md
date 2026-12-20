# Console d'administration : ce qui reste

| Champ | Valeur |
|---|---|
| Statut | Tâches non faites. C1 est construit et décrit dans les specs officielles (UI-ADMIN-11 à -17, SYS-SHARE-50, SYS-SERVER migration 014) |
| Version | 0.3 |
| Date | 2026-12-20 |
| Source | Spec externe « Volley Horizon – Administration Console (Back-office) », FS-SPEC-ADMIN-001 v0.4, prototype `VolleyHorizon_Admin_Console_v4.html` |

La console est la suite de `admin.html` (UI-ADMIN), sur nos tables et nos règles ; chaque écran de la spec externe est
branché sur notre modèle. Ses identifiants (`FR-…`, `AC-…`) servent de référence.

## 1. Tranches à faire

| Tranche | Contenu | Quand |
|---|---|---|
| C2 | Staff et périmètre : membres du club par rôle (liste, détail), invitation (lien de la migration 002), changement de rôle, retrait (jamais le dernier admin) ; **coach et marqueur rattachés à des équipes** (nouvelle table, droits vérifiés par la base pour les joueurs, les matchs et la vidéo de ces équipes) ; écrans Coachs / Marqueurs (§6.5, FR-ROL-03 à -06, AC-03, AC-17, AC-18). Corriger aussi les deux défauts de C1 : sans serveur configuré, le formulaire de connexion répond « mot de passe incorrect » ; le club ouvert par défaut est le premier par ordre alphabétique, pas celui du compte | Prochaine |
| C3 | Matchs et vidéo en lecture : matchs du serveur (date, équipe, adversaire, en direct / terminé, sets, marqueur, nombre d'actions), détail avec le tableau des sets (`match_result`), suppression (010), chaîne Twitch du match (009) (§6.6, §6.7 réduit) | |
| C4 | Plateforme : rôle `support` (lecture seule sur tout, e-mail d'un compte pour l'assistance), comptes et rôles (ajout, retrait), sélecteur de rôle actif (FR-MRL-03 à -05, FR-SGN-02, -03), **journal d'audit** : table en écriture seule, auteur et rôle actif, conservé 12 mois, purge quotidienne (`pg_cron`), écran des 50 dernières entrées (§8, AC-20, AC-21) ; la page de confidentialité citera le journal | |
| C5 | Statistiques de connexion (§6.8, `app_session`) : mesure anonyme des visites, écran « Connexions » | Après la 1.0 |
| — | Parents et membres à valider, consentements nom et photo, mineurs (§4.2 `subs.validate`, §6.4) | Avec S6 (`TO_DO/SPECTATOR-ONBOARDING.md`), après la 1.0 |

## 2. Décisions qui encadrent C2 à C5 (2026-12-18)

- **Modèle** : garder le nôtre (`clubs`, `club_members`, `club_teams`, `players`, `team_memberships`, `matches` +
  `match_events`). Pas de match créé ni de score tapé dans la console : le match vient de la saisie ; pas d'état
  « programmé ».
- **Vie privée** (décisions du 2026-12-17) : le club voit des comptes par canal, jamais qui est abonné ; l'écran
  « Abonnés » nominatif n'existe que pour l'admin plateforme et le support ; pas de « Valider / Refuser » avant S6.
- **Rôles** : coach et marqueur rattachés à leurs équipes, vérifié par la base ; le rôle actif filtre l'écran et
  étiquette le journal, la base contrôle les droits réels (FR-MRL-07 et FR-SEC-02 pas suivis à la lettre).
- **Appareils** : ordinateur seulement.
- **Vidéo** : une chaîne Twitch par match, pas de liste de vidéos.
- **Joueurs** : pas d'année de naissance, de case « mineur » ni de consentements avant S6.
- **Champs absents** (code du club, couleur, logo, catégorie, saison, équipe de jeunes) : à ajouter seulement si un
  écran en a besoin.
- **Suppression d'un club** : pas dans la 1.0.
