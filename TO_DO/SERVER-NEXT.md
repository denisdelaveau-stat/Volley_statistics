# Serveur : ce qui reste à faire

| Champ | Valeur |
|---|---|
| Statut | Tâches non faites (remplace `SYS-SLICES.md`, tranches A1 à A3, B1 à B3 en base, D1 et D2 construites) |
| Date | 2026-12-20 |
| Construit | `docs/specs/SYS-SHARE.md` (règles produit), `docs/specs/SYS-SERVER.md` (base, migrations 001 à 014), `docs/BASE_DE_DONNEES.md` |
| Cible | `TO_DO/SYS-SERVER-NEXT.md` (moteur, projections, statistiques, API), `TO_DO/SYS-SYNC.md` (protocole cible) |

La mise en production (tranche A4 : forfait payant, sauvegardes, restauration essayée, quota, surveillance, clé
publique, notifications installées) est suivie dans `TO_DO/RELEASE-1.0.md` §2.

## 1. Tranche A : mes matchs en ligne

- Télécharger un match du serveur sous forme de fichier depuis la liste de la bibliothèque.
- Re-mesurer le temps réel sur un iPad en données mobiles (les mesures de SYS-SERVER-13 sont prises sur ordinateur).
- Un match synchronisé saisi sur un appareil partagé n'est pas retiré à la déconnexion (il peut garder des événements
  non envoyés) : décider s'il faut prévenir.

## 2. Tranche B : clubs et rôles

Les fonctions existent en base (création accordée par la plateforme, conversion, invitations, membres, rôles ;
SYS-SHARE-33 à -37) ; il manque les écrans.

- Écran des membres et des invitations : console d'administration C2 (`TO_DO/ADMIN-CONSOLE.md`).
- Écrans coach et marqueur limités par le rôle du club.
- Comment un compte demande le droit de créer un club (question O1).
- Ouvert : un match attribué à un marqueur nommé.

## 3. Tranche C : fournisseurs et saison

- C1 Import DVW (`TO_DO/SYS-PROVIDER.md` §S5.3).
- C2 Flux en direct d'un fournisseur (§S5.4), seulement s'il existe un contrat.
- C3 Consolidation de saison (`TO_DO/UI-REPORTS-SEASON.md`) sur les résumés des clubs.

## 4. Hors tranches

- TypeScript avec une étape de build et un monorepo (SYS-SYNC décision 19, §S21) : piste séparée, à décider.
- Module de dérivation partagé (extraire `buildRallies`, `currentState`, `setSummary` de `js/coach-core.js`) : à faire
  avec une migration vers les événements canoniques.
- Équipes : un nom mal écrit crée une seconde équipe ; un écran de fusion serait utile.
- `docs/BASE_DE_DONNEES.md` : décrire les migrations 008 à 014, puis regénérer le PDF.

## 5. Questions ouvertes

- O1 — Création d'un club : comment un compte demande le droit (la plateforme l'accorde, SYS-SHARE-36).
- O2 — Export des données : un utilisateur exporte tous ses matchs en JSON 2.1 à tout moment (proposé).
- O4 — Nouveau lien après expiration ou révocation : supposé oui.
- O6 — Équipes suivables : publier une équipe une fois ou match par match ; qui prévient les parents ; le lien
  d'abonnement peut-il expirer ou être limité en nombre ; un club peut-il retirer un abonné.
- O7 — Notifications : coût du service d'envoi, solution de repli sans appli installée sur iPhone (e-mail ou liste dans
  la bibliothèque), limite de volume par club.

## 6. Risques

Dépendance au fournisseur (SQL standard, export JSON 2.1, vérifier tarifs et hébergement UE) ; deux saisies par erreur
(SYS-SHARE-07) ; dérive du schéma entre versions de l'appli ; croissance du stockage sans limite de conservation.
