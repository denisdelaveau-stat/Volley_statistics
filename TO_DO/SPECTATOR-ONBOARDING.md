# Accueil des spectateurs et suivi : ce qui reste

| Champ | Valeur |
|---|---|
| Statut | Tâches non faites. S1 à S5 sont construits et décrits dans les specs officielles (SYS-SHARE-26, -40, -41, -44 à -49 ; UI-SPECTATOR-17, -18 ; UI-HOME-23, -26, -27 ; UI-LIBRARY-28 à -30) |
| Version | 0.6 |
| Date | 2026-12-20 |
| Source | Spec externe « VolleyLive – Spectator Onboarding & Club / Team / Player Following », FS-SPEC-ONBOARD-001 v0.2 |

## 1. Après la 1.0

- S6 : suivre un joueur, rôle « proche » validé par le club, accord parental (§7.3, §10 de la spec externe) ; avec les
  écrans parents et consentements de la console d'administration (`TO_DO/ADMIN-CONSOLE.md`).
- Notifications non retenues pour la 1.0 (S5) : rappel une heure avant le match, heures calmes, résumé par e-mail.
- Connexion Apple et Google (en plus du lien e-mail et du mot de passe).
- Visuel Instagram en story 9:16 et logo du club sur le kit (le logo n'existe pas encore dans les données).

## 2. Vérifications sur le serveur de test

- Migration 013 : pgTAP 013 vert (2026-12-18) ; TEST_SYS complet à repasser avec `SUPABASE_DB_URL` (GO HOME).
- Fonction `notify-match-start` à redéployer avec le texte du résultat final : suivi dans `TO_DO/RELEASE-1.0.md` §2.

Les décisions du 2026-12-17 et du 2026-12-18 et les écarts assumés de S1 à S5 sont dans SYS-SHARE (exigences -44 à -49)
et dans l'historique git (version 0.5 de ce fichier).
