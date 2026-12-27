# Volley Horizon v1.30.0 — pages publiques des clubs, staff et console

## Nouveautés

- **Pages publiques des clubs** : chaque club du répertoire a sa page, avec une adresse stable (le QR code imprimé
  reste valable). On y voit les matchs à venir, les résultats de la saison avec le MVP, les matchs en direct (avec
  l'indication d'une vidéo) et le prochain match de chaque équipe. Un bouton « Suivre le club » abonne à toutes ses
  équipes.
- **Calendrier et publication** : le club prévoit ses matchs dans la console. Il choisit si un résultat est publié à
  la fin du match ou après accord d'un administrateur, et il peut retirer un résultat ou son MVP. Un journal garde
  chaque changement.
- **MVP du match** : après le dernier set, le coach choisit le MVP parmi les joueurs proposés d'après les chiffres du
  match, un autre joueur ou toute l'équipe. Une carte MVP au logo du club se partage en deux formats (fil et story),
  et le MVP figure dans les résultats de la page du club.
- **Animations dans la Vue spectateur** : une animation plein écran sur un point gagnant de l'équipe (attaque, contre,
  ace), à la balle de set et à la fin d'un set ou du match, avec les cases « Son » et « Anim. ».
- **Création d'un club en ligne** : depuis le site, une page « Connexion » et une demande de club. Le club est créé
  dès que l'adresse e-mail est confirmée, et la personne en devient l'administrateur principal.
- **Console d'administration** :
  - « Mon club » : la fiche du club, puis ses équipes ;
  - « Joueurs » : import d'un fichier CSV, couleurs des postes ;
  - « Composition » et fiche d'équipe : une seule carte joueur partout ;
  - « Matchs » : tous les matchs du club, avec le filtre « À publier » et le journal de publication ;
  - « Statistiques » et « Santé » pour la plateforme ;
  - plus aucune photo de joueur ni d'équipe, seul le logo du club reste.
- **Staff du club** :
  - invitation par e-mail d'un administrateur, d'un coach ou d'un marqueur ;
  - la personne invitée accepte ou refuse, puis voit une page d'accueil ;
  - un coach ou un marqueur est rattaché à ses équipes et ne voit que leurs matchs ;
  - le club a un administrateur principal ;
  - la carte « Abonnés » donne le nom et l'adresse des personnes qui suivent le club.
- **Calendrier officiel FFVolley** : préparé (lecture une fois par semaine), mais pas encore activé, en attendant
  l'accord de la fédération.
- **Place sur le serveur** : un club garde jusqu'à 100 matchs ; la console prévient à partir de 80 %.
- **Textes** : l'application dit « vous » partout ; page de confidentialité et autorisation de filmer en version 2.
- Mot de passe oublié, Vue spectateur installable comme une appli.

## Qualité

- Audits du 19 et du 27 décembre 2026 (`docs/archive/`) : corrections, tests plus rapides (de 17 à environ
  6 minutes), une suite de bout en bout sur le serveur de test.
- Les nouvelles migrations sont appliquées au serveur de test par l'intégration continue ; un contrôle de l'état du
  service tourne chaque nuit.

---

# Volley Horizon v1.29.0 (version précédente) — modes de saisie, serveur et partage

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
