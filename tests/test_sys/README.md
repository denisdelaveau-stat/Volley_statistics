# TEST_SYS : suite de bout en bout (remplace le plan de test manuel)

Cette suite remplace `Backlog/SYS-MANUAL-TESTS` (158 étapes). Chaque « appareil » (iPhone, iPad, PC) est un contexte de navigateur isolé : il a sa propre session, son propre stockage et sa propre taille d'écran. L'appli testée est la copie de travail, qui parle au vrai projet Supabase d'essai.

## Lancer

Depuis le dossier du dépôt, dans PowerShell :

```
powershell -ExecutionPolicy Bypass -File tests/test_sys/run.ps1
```

Le script demande la **clé publique** une fois par terminal. Pour les 8 essais qui ont besoin de la base, lance `powershell -ExecutionPolicy Bypass -File tests/test_sys/run.ps1 -DbOnly` : le script demande `SUPABASE_DB_URL` en saisie masquée, la garde dans ce terminal seulement et ne l'écrit nulle part (ou définis `$env:SUPABASE_DB_URL` toi-même avant) ; sans elle, ces essais sont ignorés et le rapport le dit. Ils servent à :
- donner temporairement le rôle d'administrateur de plateforme au compte fictif « paul » de l'exécution ;
- lire la file des notifications ;
- lancer pgTAP.

**Comptes.** Chaque exécution crée ses propres comptes fictifs (`sys-<id>-alice@example.com`, `…-bruno…`, `…-chloe…`, `…-paul…`, `…-samir…`, `…-olivia…`), avec un mot de passe aléatoire gardé en mémoire seulement. Aucun mot de passe n'est à fournir. Les matchs créés sont supprimés à la fin. Avec `SUPABASE_DB_URL`, les comptes de l'exécution et les clubs où ils sont seuls sont supprimés à la fin de l'exécution (`node tests/test_sys/db.mjs cleanup <run> --yes`) ; sans elle, ils restent. Pour vider le projet de test de tous les comptes fictifs d'avant : `node tests/test_sys/db.mjs cleanup` (compte seulement), puis la même commande avec `--yes`. Le droit d'administrateur de plateforme de « paul » est retiré à la fin de chaque test.

**Moteurs.** Les tests de lancement et d'affichage tournent sur Chromium **et** sur WebKit, le moteur de Safari sur iPhone et iPad.

## Correspondance avec le plan manuel

| Partie du plan | Étapes | Test |
|---|---|---|
| C. Création des comptes | C1 à C14 | remplacée : comptes créés à chaque exécution (`conftest.py`, `Device.sign_in`) ; les options de club passent par les vraies fonctions (`grant_club_creation`, `convert_personal_club`, invitations) |
| 0b. Avant de commencer | 0b.1, 0b.2 | `test_database.py` : pgTAP sur le projet d'essai, au moins 138 vérifications. Une migration manquante fait échouer ses vérifications. |
| | 0b.3 à 0b.5 | `test_club_link_and_rest.py::test_0b_…` (carte Compte, configuration, création du compte, « CONNECTÉ », numéro de build) |
| 1. Saisie synchronisée | 1.0a, 1.0b, 1.1, 1.3, 1.4 | `test_devices.py::test_1_the_phone_records_and_the_pad_sees_every_point_once` |
| | 1.2, 1.6 | `test_club_link_and_rest.py::test_1_2_and_1_6_…` |
| | 1.5 | `test_devices.py::test_1_undo_after_sending_voids_the_point_on_the_server` |
| | 1.7 | `test_devices.py::test_1_a_local_match_never_reaches_the_server` |
| 2. Hors ligne | 2.1 à 2.4 | `test_offline_accounts.py::test_2_…` |
| 3. Comptes et appareil partagé | 3.1 à 3.3 | `test_offline_accounts.py::test_3_…`, `test_devices.py::test_3_…` |
| 4. Partager un match | 4.1, 4.3, 4.4, 4.6 | `test_share.py::test_4_the_coach_shares_…` |
| | 4.2 | `test_share.py::test_4_a_local_match_has_no_share_button` |
| | 4.5, 4.8, 4.9 | `test_club_link_and_rest.py::test_4_5_4_8_4_9_…` |
| | 4.7 | `test_share.py::test_4_7_…` |
| 5. Suivre par lien, sans compte | 5.1, 5.2, 5.4 à 5.7 | `test_share.py::test_5_a_visitor_follows_live_…` |
| | 5.3 | `test_club_link_and_rest.py::test_5_3_…` |
| | 5.8, 5.9 | `test_share.py::test_5_8_…` |
| 6. Lien révoqué, faux, sécurité | 6.1, 6.2, 6.4 | `test_share.py::test_6_read_only_revoked_and_forged_links` |
| | 6.3 | `test_devices.py::test_3_…` : un compte ne lit jamais les matchs d'un autre |
| | 6.5 | `test_share.py::test_6_5_…` |
| 7. Saisie par un invité (`SCORER`) | 7.1 à 7.3 | `test_devices.py::test_7_…` (base requise) |
| 7b. Lien du club | 7b.1 à 7b.10 | `test_club_link_and_rest.py::test_7b_…` |
| 8. Supporters : le club prépare | 8.1 à 8.4 | `test_devices.py::test_8_…`, `test_supporters.py` |
| | 8.5 | remplacée : le lien passe d'un appareil à l'autre dans le test |
| | 8.6 | `test_club_link_and_rest.py::test_8_6_…` |
| 9. S'abonner | 9.1 à 9.7 | `test_supporters.py::test_8_9_…` |
| | 9.8 | `test_supporters.py` (connexion « J'AI DÉJÀ UN COMPTE » dans `subscribe`) |
| 10. Suivre en direct | 10.1 à 10.3 | `test_supporters.py::test_10_the_supporter_follows_…` |
| | 10.4 à 10.7 | `test_club_link_and_rest.py::test_10_4_to_10_7_…` |
| | 10.8 | `test_supporters.py::test_10_8_…` |
| 11. Fin d'abonnement | 11.1, 11.3 à 11.5 | `test_supporters.py::test_11_the_club_withdraws_…` |
| | 11.2 | `test_supporters.py::test_11_2_…` |
| 12. Notifications | 12.1 à 12.4, 12.6 à 12.9 | `test_notifications.py::test_12_one_notification_…` (base requise) : file d'attente et appareils destinataires |
| | 12.5 | `tests/unit/sw-push.test.js` : notification affichée, clic qui ouvre le match |
| | 12.10 à 12.13 | `test_notifications.py::test_12_10_…` : l'interrupteur affiche la raison quand le navigateur ne peut pas notifier |
| 13. Affichage | 13.1 à 13.4 | `test_launch_layout.py::test_13_…` : iPhone, iPad et PC, français et anglais, thème nuit et clair, Chromium et WebKit ; rien de plus large que l'écran |
| 14. Lancement et marque | 14.1 à 14.3, 14.5 | `test_launch_layout.py::test_14_1_to_14_3_…` : démarrage immédiat sur fond nuit, aube, slogan, **aucun trait rose** sur WebKit |
| | 14.4, 14.10 | `test_launch_layout.py::test_14_4_and_14_10_…` |
| | 14.6 à 14.9 | `test_launch_layout.py::test_14_6_…` à `test_14_9_…` |
| | 14.11, 14.14 | `test_launch_layout.py::test_14_11_14_14_…` |
| | 14.12 | `tests/spectator/test_brand.py` |
| | 14.13 | `tests/library/test_match_report.py`, `tests/coach/test_player_sheet.py` (noms des fichiers exportés) |
| 15. Rôles | 15.1 à 15.4, 15.7, 15.8 | `tests/home/test_role.py` |
| | 15.5, 15.6 | `tests/home/test_admin_link.py` |
| | 15.9 | `tests/testmode/` |
| 16. Administration web | 16.2, 16.3, 16.15 | `test_admin_web.py::test_16_login_form_…` |
| | 16.1 | `tests/home/test_admin_link.py` |
| | 16.4, 16.18 | `test_admin_web.py::test_16_login_and_the_club_of_the_admin` (base requise) |
| | 16.5 à 16.14, 16.17 | `test_admin_web.py::test_16_players_teams_memberships` (base requise) |
| | 16.16, 16.20 | `test_admin_web.py::test_16_rights_of_the_other_accounts` (base requise) |
| 20. Invitations du staff | inviter, lire l'offre, refuser, renvoyer, accepter ; un coach ne peut pas inviter | `test_invitations.py::test_20_…` (base requise) |
| | 16.19 | `test_admin_web.py::test_16_19_…` (base requise) |

Ce qui reste à faire à la main (vrai iPhone installé, vraie notification) est dans `Backlog/SYS-MANUAL-TESTS.md`.

## Exigences SYS

`test_requirements.py` et `test_secrets.py` vérifient les exigences SYS que le plan manuel ne couvrait pas : délai de 3 s, second appareil refusé, annulation reçue par le spectateur, suppression d'un match, rôle des Réglages sans droit, événements non modifiables, taille maximale, aucun secret dans le dépôt. La traçabilité complète est dans la section 9 de `docs/specs/SYS-SHARE.md` et de `docs/specs/SYS-SERVER.md`.

SYS-SHARE-02 (la Vue coach suit le match sans recharger) et SYS-SHARE-16 (l'heure de la dernière synchronisation est affichée) sont construites et testées. SYS-SHARE-13 (envoyer un match local vers le compte, une seule fois) et SYS-SHARE-24 (club actif, qui demande `SUPABASE_DB_URL`) le sont aussi. Une exigence pas encore construite s'écrit en échec attendu (`xfail` strict) ; il n'en reste aucune dans la suite.

## Ce qu'un navigateur automatisé ne remplace pas

- **Un vrai iPhone.** Le moteur WebKit reproduit le rendu de Safari, mais pas le raccourci installé sur l'écran d'accueil (images de lancement iOS) ni le réglage d'accessibilité du téléphone. Le test vérifie leurs ingrédients : 14 images de lancement, fond nuit, manifeste, et réaction à « réduire les animations ».
- **La remise d'une notification par le service push d'Apple ou de Google.** La suite vérifie tout ce qui précède et suit cette remise : la mise en file, les appareils destinataires, l'affichage par le service worker et le clic.
