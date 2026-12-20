# Modes de saisie d'un match (SCORE · JOUEUR · COMPLET) : ce qui reste

| Champ | Valeur |
|---|---|
| Statut | Tâches non faites. E1 à E3 sont construits et décrits dans les specs officielles (UI-WIZARD-10 à -12, UI-CAPTURE-26 à -28, DOM-MATCH-13, UI-COACH, UI-LIBRARY, UI-HOME) |
| Version | 0.4 |
| Date | 2026-12-20 |
| Source | Spec externe « Volley Horizon — Match Creation & Entry Modes », v1.2 |

## 1. E4 — Couverture (critère 13 de la spec externe)

Intervalles d'observation (joueuse, set, début, fin) enregistrés dans le match ; la Vue coach, les rapports et la Vue
spectateur montrent « non observé » au lieu de zéro et ne calculent pas de moyennes d'équipe sur un match SCORE ou
JOUEUR. Depuis le 2026-12-18, la Vue coach demande la saisie COMPLET (un match SCORE ou JOUEUR y affiche un message) :
E4 ne concerne plus que les rapports et la Vue spectateur, et le format des intervalles dans le match.

## 2. Plus tard (non retenu pour la première version, spec §9)

- Changer de joueuse suivie en cours de match (E3).
- Changer de mode en cours de match.
- Remplacements et libéro dans la position suivie.
- Commande à distance de la caméra, envoi de la vidéo, synchronisation d'horloge.

## 3. À vérifier

- La validation des événements côté serveur (migrations) pour un auteur `T` sans action.
- SYS-JSON : `entryMode` (et plus tard les intervalles d'observation) à l'export et à l'import (audit, lot D).

Les décisions du 2026-12-18 et les écarts assumés sont dans l'historique git (version 0.3 de ce fichier).
