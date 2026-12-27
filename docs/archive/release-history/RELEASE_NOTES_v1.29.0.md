# Volley Horizon v1.29.0 — modes de saisie, serveur et partage

VolleyLive s'appelle désormais **Volley Horizon**. Les matchs déjà enregistrés et les fichiers exportés restent lisibles.

## Nouveautés

- **Trois modes de saisie** au choix dans « Nouveau match » : SCORE (deux boutons « +1 »), JOUEUR (un joueur suivi)
  ou COMPLET. Le format (2 ou 3 sets gagnants) se choisit au même endroit ; service ou réception est proposé à chaque
  set selon l'alternance FIVB.
- **Mode synchronisé** : avec un compte, le match part sur le serveur au fil de la saisie, même après une coupure de
  réseau, et s'ouvre sur un autre appareil.
- **Partage** : lien ou QR code pour suivre un match en direct sans compte, pages publiques des clubs, liens
  supporters, notifications par équipe suivie, vidéo Twitch à côté du score.
- **Console d'administration** : clubs, équipes, joueurs, export CSV.
- **Vue coach** simplifiée (sans configurateur ni profils), page Duel, fiche joueur, classement.
- **Vue spectateur** : « Ce qui compte maintenant », suivre un joueur, graphique du score.

## Corrections de l'audit du 19 décembre 2026

- Le « money time » d'un match en 2 sets gagnants commence bien au 3e set à 10 points.
- Un lien ne peut plus faire pointer l'appli vers un autre serveur.
- Un lien abîmé (« % » isolé) n'empêche plus d'ouvrir le match partagé.
- L'export CSV de la console ne peut plus contenir de formule Excel.
- L'installation hors ligne est allégée de 970 Ko.
- Appareil presque plein : un bandeau prévient dès 80 %, et si l'enregistrement échoue, une feuille propose
  d'exporter puis supprimer les anciens matchs. Le match en cours n'est jamais effacé.
- Après une mise à jour, une bulle « Nouvelle version prête · Recharger » apparaît, jamais pendant une saisie.

---
