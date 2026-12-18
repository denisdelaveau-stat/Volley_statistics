# Modes de saisie d'un match (SCORE · JOUEUR · COMPLET) : note de travail

| Champ | Valeur |
|---|---|
| Statut | Note de travail (pas une spec) : ce qui est retenu de la spec externe, où c'est déjà construit, ce qui reste |
| Version | 0.3 |
| Date | 2026-12-18 |
| Source | Spec externe « Volley Horizon — Match Creation & Entry Modes », v1.2 (proposition ; « automatic scoring » validé, option B) |
| Specs liées | UI-WIZARD (Nouveau match), UI-CAPTURE (saisie, Annuler, historique), UI-SETLINEUP (début de set), DOM-MATCH (points, sets, format, premier service), DOM-ROTATION, DOM-STATS, SYS-DATA (événements), SYS-SHARE (synchronisation), UI-COACH, UI-SPECTATOR, UI-REPORTS |

La spec externe décrit trois niveaux de saisie selon la disponibilité du marqueur : le score seul, le suivi d'une
joueuse, ou toute l'équipe. Ici, le troisième niveau est la saisie actuelle (assistant en trois étapes, quatre modes de
saisie FOCUS · POKER · GAMEPAD · SPEECH), qui ne change pas. Les deux premiers niveaux se posent sur le même match et
les mêmes événements. Les identifiants de la spec (§, critères 1 à 14) servent de référence ; les exigences retenues
entreront dans UI-WIZARD, UI-CAPTURE, DOM-MATCH et DOM-ROTATION au fil des tranches.

## 1. Décisions du 2026-12-18

| Sujet | Spec externe | Décision |
|---|---|---|
| Noms des modes (§2) | BASIC · FOCUS · ADVANCED | **SCORE · JOUEUR · COMPLET** (EN : SCORE · PLAYER · FULL). « FOCUS » reste le nom du mode de saisie existant (UI-CAPTURE-02) : pas de collision |
| Format du match (§2, critère 1) | Choisi dans Nouveau match, défaut 3 sets gagnants | **Dans Nouveau match**, étape 1, pré-rempli avec la valeur de Réglages (qui devient le défaut) ; toujours `match.format.setsToWin` (DOM-MATCH-05) |
| Service ou réception à chaque set (§4, critère 6) | Choix obligatoire à chaque set en FOCUS | **Demandé à chaque set en SCORE et JOUEUR, pré-coché** avec l'alternance FIVB (DOM-MATCH-12), modifiable ; set décisif : pré-coché aussi, le tirage au sort reste au marqueur. COMPLET inchangé |
| Points automatiques (§4, option B) | Validé : l'action qui donne le point marque le point | **Déjà notre règle** : une action est un seul événement qui porte son point (DOM-MATCH-01 à -03). Pas d'événement « point » séparé ni de lien `linked_point_event_id` |
| Quels résultats donnent un point (§9, à trancher dans la spec) | Carte `awards_point` / `scoring_team` à établir ; « ✓ ne veut pas toujours dire point » | **Notre taxonomie existante** : « ✓ POSITIF » = point pour notre équipe, « × ERREUR » = point pour l'adversaire, « ○ NEUTRE » et les notes du service et de la réception (BON, MOYEN, BONNE, MAUVAISE) = pas de point ; ACE = point, POINT PERDU = point adverse (UI-CAPTURE-06, -23). Aucun code ambigu |
| Changer de mode en cours de match (§6) | Proposé, non validé | **Pas dans la première version** |
| Calendrier | — | **Tout de suite** (2026-12-18, avant C2 ; C2 : maquette A retenue, mise de côté) |
| Choix du mode (maquette B) | — | **Un écran « Que vas-tu saisir ? » avant l'étape 1** : les trois modes en grand, le format dessous ; l'étape 1 actuelle ne change pas (rappel du mode en haut) |
| Écran JOUEUR | Écran dédié action + résultat, deux boutons d'équipe | **Les quatre modes de saisie existants, au choix** (FOCUS · POKER · GAMEPAD · SPEECH), **FOCUS et POKER strictement inchangés** : seules les cases joueurs changent : la joueuse suivie (choisie par défaut, la sélection y revient après chaque saisie), « T Équipe » (une autre joueuse de notre équipe) et « A Adversaire » ; les autres cases restent vides à leur place. On ne saisit que l'action et le statut. Un point d'une autre joueuse : « Changer de joueur » → T ou A → action → statut. Pas de boutons « +1 » en JOUEUR. GAMEPAD et SPEECH suivent la même règle (SPEECH : plus de numéro à dire) |
| Vue coach (§10, E4) | Les statistiques partielles marquées « non observé » | **La Vue coach demande la saisie COMPLET** (2026-12-18) : un match SCORE ou JOUEUR affiche un message à la place, et la fin de set n'ouvre plus la synthèse ; le score reste dans la bibliothèque et la Vue spectateur |
| Écran SCORE | — | Deux grands boutons « +1 » (notre équipe, adversaire), « Annuler » actuel ; feuille de début de set avec service ou réception pré-coché |
| Bibliothèque | — | **Maquette C** (2026-12-18) : ligne à deux niveaux, le match puis, centrés dessous, « EN DIRECT · Set N · x–y » ou la date, le mode écrit dans un cadre de sa couleur et « serveur » avec un nuage ; score en rouge pour un match en cours (plus de rond) ; ⓘ donne le type de saisie et où le match est enregistré. Un match SCORE ou JOUEUR s'ouvre en Vue spectateur seulement (Vue coach et Rapports désactivés) |

## 2. Correspondance avec l'existant

| Spec externe | Chez nous | État |
|---|---|---|
| Navigation « Preparation & Entry → Match Entry → New Match » | Accueil → Match Hub → NOUVEAU MATCH (UI-HUB, UI-WIZARD) | Fait ; le choix du mode s'ajoute à l'étape 1 |
| Format 2 ou 3 sets gagnants | `match.format.setsToWin` réglé dans Réglages (DOM-MATCH-05) | À déplacer dans l'assistant (E1) |
| ADVANCED : numéro + action + résultat | COMPLET = l'assistant actuel (présents, rotation, premier service) et la saisie actuelle | Fait, inchangé (critère 8) |
| Vocabulaire ATTACK, BLOCK, SERVE, RECEPTION, SET, DEFENCE, FREE BALL | SERVICE, RÉCEPTION, PASSE, ATTAQUE, BLOCK, DÉFENSE, RELANCE (UI-CAPTURE-05) | Fait (RELANCE = free ball) |
| Résultats ✓ / O / ✕ | « ✓ POSITIF », « ○ NEUTRE », « × ERREUR », notes du service et de la réception (UI-CAPTURE-06, -23) | Fait |
| Annulation d'un point (§4, critères 10 à 12) | « Annuler » et la corbeille de l'historique retirent le dernier événement et tous ses effets : score, service, rotation, remplacement (UI-CAPTURE-10, -13, DOM-MATCH-10) | Fait. Comme l'action et son point sont un seul événement, annuler en JOUEUR rend le score, la stat, le service et la position d'un coup ; aucun point orphelin possible |
| Anti-doublon (§4, idempotence) | Garde de 300 / 500 ms sur les taps ; un identifiant d'événement déjà connu est refusé (UI-CAPTURE-08) ; côté serveur, événements append-only avec `sequence` (SYS-SHARE) | Fait |
| Horodatage pour la vidéo (§6, critère 14) | Chaque événement porte `timestamp` (ISO) et `set` (SYS-DATA) ; le serveur ajoute `sequence` monotone ; la vidéo du match (Twitch, UI-SPECTATOR-VIDEO) attend déjà le score | Fait pour tous les modes (les nouveaux boutons créent des événements comme les autres) |
| Point sans joueur (boutons d'équipe) | Auteur `T` (notre équipe sans joueur) et `A` (adversaire) déjà compris par le score, la Vue coach, les rapports et la Vue spectateur | Modèle fait ; pas de bouton « point d'équipe » dans la saisie actuelle (E2) |
| Rotation suivie d'une joueuse (§4) | Rotation rejouée depuis la composition de six joueurs (DOM-ROTATION-01 à -05) | À faire (E3) : même règle (side-out = une rotation) appliquée à une seule position |
| Équipe A / équipe B, `managed_team_id` (§7) | Notre équipe = `team1` (`scoreA`), adversaire = un nom tapé (`team2`) | Gardé : pas d'identifiant d'équipe adverse |
| Données non observées (§4, §10, critère 13) | Les écrans comptent les événements présents : une joueuse sans événement n'a pas de ligne, mais les moyennes d'équipe supposent une saisie complète | À faire (E4) : `match.entryMode` et intervalles d'observation lus par la Vue coach, les rapports et la Vue spectateur |
| Reprise après interruption (§6) | Sauvegarde locale à chaque événement, file d'envoi du match synchronisé (SYS-DATA, SYS-SHARE-16) | Fait |

## 3. Tranches

| Tranche | Contenu | État |
|---|---|---|
| E1 | Assistant : écran « Que vas-tu saisir ? » avec le mode SCORE · JOUEUR · COMPLET et le format (2 ou 3 sets gagnants) ; COMPLET garde les étapes 2 et 3 actuelles ; `match.entryMode` (absent = COMPLET pour les anciens matchs) | Fait (UI-WIZARD-10, DOM-MATCH-13) |
| E2 | SCORE : choix de l'équipe, service ou réception, écran à deux grands boutons (notre équipe → événement auteur `T`, adversaire → `A`, sans action), score, set, sets gagnés, « Annuler » actuel ; feuille de début de set réduite au service ou réception pré-coché | Fait (UI-WIZARD-11, UI-CAPTURE-26, -28) |
| E3 | JOUEUR : choix de la joueuse suivie, position de départ P1 à P6 facultative (« inconnue » sinon), service ou réception ; saisie dans les quatre modes existants avec les cases 7 / T / A (joueuse choisie par défaut) ; position suivie mise à jour au side-out, corrigeable ; à chaque set, nouvelle position facultative et service ou réception pré-coché | Fait (UI-WIZARD-12, UI-CAPTURE-27, -28) ; changement de joueuse suivie en cours de match : plus tard |
| E4 | Couverture : intervalles d'observation (joueuse, set, début, fin) dans le match ; Vue coach, rapports et Vue spectateur montrent « non observé » au lieu de zéro et ne calculent pas de moyennes d'équipe sur un match SCORE ou JOUEUR | À faire (critère 13) |
| Plus tard | Changer de mode en cours de match ; remplacements et libéro dans la position suivie ; commande à distance de la caméra, envoi de la vidéo, synchronisation d'horloge | Non retenu pour la première version (spec §9) |

## 4. Écarts assumés

- Pas d'événements séparés `POINT` / `PLAYER_ACTION` / `CORRECTION` ni de `linked_point_event_id` (§7) : un événement
  porte l'action et son point ; une annulation retire l'événement entier.
- Une « × ERREUR » de la joueuse suivie donne aussi le point à l'adversaire (DOM-MATCH-02), comme en COMPLET ; la spec ne
  parle que des points gagnés.
- Une « ✓ POSITIF » sur une PASSE, une DÉFENSE ou une RELANCE donne le point (DOM-MATCH-01) : c'est notre taxonomie, la
  même dans tous les modes ; la spec cite « SET ✓ » sans point, mais demande de garder les règles existantes.
- Le service ou réception des sets suivants est pré-coché (alternance) plutôt que vide (décision du 2026-12-18).
- Pas de `team_b_id` : l'adversaire reste un nom.
- Position « physique » pendant l'échange (§4) : non saisie ; seule la position de rotation est suivie.

## 5. À vérifier à la construction

- L'action à poser sur les événements des boutons d'équipe (auteur `T` ou `A` sans action) et leur lecture par les
  rapports et la Vue coach (`js/index-report.js`, `js/coach-set-summary.js` traitent déjà `T`).
- La validation des événements côté serveur (migrations) pour un auteur `T`.
- L'export et l'import JSON (SYS-JSON) avec `entryMode` et les intervalles d'observation.
- Les tests de non-régression de la saisie COMPLET (`tests/capture/`) restent inchangés (critère 12).

## 6. Historique

| Version | Date | Changement |
|---|---|---|
| 0.3 | 2026-12-18 | E1 à E3 construits et entrés dans les specs (UI-WIZARD 1.2, UI-CAPTURE 1.16, DOM-MATCH 1.1, UI-COACH 1.21, UI-LIBRARY 1.24, UI-HOME 1.20) ; Vue coach réservée à COMPLET ; bibliothèque en maquette C. |
| 0.2 | 2026-12-18 | Maquettes : B pour le choix du mode ; JOUEUR dans les quatre modes de saisie, FOCUS et POKER inchangés (cases joueuse suivie / T / A, joueuse choisie par défaut) ; SCORE à deux boutons ; construction tout de suite. |
| 0.1 | 2026-12-18 | Première version : spec externe v1.2 alignée sur notre modèle ; décisions (noms, format, service par set, calendrier) ; tranches E1 à E4. |
