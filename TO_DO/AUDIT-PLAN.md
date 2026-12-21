# Plan de remise à niveau — suite de l'audit du 2026-12-19 : ce qui reste

Source : `docs/archive/AUDIT-2026-12-19.md`. Seules les tâches non faites restent ici (règle du 2026-12-20) : F1 à F5,
D1 à D5, lot A points 1 et 2, lot B, les lots C, D, E, F et G sont faits (la console admin en anglais est reportée après la 1.0 : `docs/BACKLOG.md` §4) et décrits dans les specs.
Chaque lot = une branche, GO TEST, GO BUILD, une PR.

## Lots de travail

### Lot A — Sécurité et robustesse
3. Fonction serveur `notify-match-start` : comparaison du secret en temps constant et marquage « envoyé » avant l'envoi
   (évite le double envoi). Avec le setup push (`TO_DO/RELEASE-1.0.md` §2).

Le lot H (découpage des gros fichiers, chargement à la demande, CSP, axe, archive Vosk) est après la 1.0 :
`docs/BACKLOG.md` §6.
