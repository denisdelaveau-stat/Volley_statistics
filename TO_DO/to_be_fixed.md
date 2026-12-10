# Vue Coach — à corriger

Analyse du 10/12/2026, avec le match de démo V4 (`statistics/data/match_demo_v4.json`) sur iPad : 1180×820 pour
toutes les pages, et en plus le portrait (744×1133) pour le Live court.

Les numéros sont ceux de l'analyse : ils servent à désigner les points à traiter. Cocher un point quand il est corrigé
et vérifié.

**Ordre conseillé :** A en entier, puis 18 et 11.

## A. Bugs visibles

Corrigés le 10/12/2026, pas encore publiés. Les noms « Highlight », « Lowlight » et « Delta » restent en anglais
(décision SYS-I18N-08) ; la vue Spectateur garde aussi ses noms de catégories en anglais.

- [x] **1. Live court en portrait** — Le score recouvre les cases Rotation et Phase et la légende « Difficulté ». Sur
  les cartes du libéro et du passeur, « 100 % » passe à la ligne et la ligne du bas déborde de la carte.
  (`js/coach-live.js`)
- [x] **2. Duel de poste** — Les détails sous les valeurs des indicateurs clés sont coupés
  (« ) · O 0 · ✕ 0 · 0 att. », « parfaites 2 / 4 · pos »). (`js/coach-duel.js`)
- [x] **3. Synthèse** — Après le 5e set d'un match terminé 3-2, le titre dit « À retenir pour le set 6 ».
  (`js/coach-set-summary.js`, libellé `summary.leadsTitle`)
- [x] **4. Classement** — Anglais dans l'interface française (Roster Ranking, Attack, Block, Defence, Reception,
  Highlight, All), « 1 pts » au singulier, médailles données à des joueurs à 0.
  (`js/shared-ranking.js`, `js/coach-ranking.js` ; partagé avec la vue Spectateur)

## B. Incohérences entre les pages

Corrigées le 10/12/2026, pas encore publiées. Décisions : noms « HOME » et « AWAY » ; réception sur 3 niveaux (0 point
perdu, 1 mauvaise, 2 bonne) ; une couleur dit toujours le niveau (vert, orange, rouge) et une flèche la tendance ;
« NA » pour toute donnée absente.

- [x] **5. Nom des équipes** — L'adversaire est « AWAY » (Live court), « Adversaire » (Vue coach), « A » (Synthèse),
  jamais son vrai nom. Notre équipe est « HOME » ou « Nous ».
- [x] **6. Deux mesures de la réception** — « Réception + » (Vue coach, Rotations) et « parfaites » (fiche joueur,
  Live court) : 100 % d'un côté, 50 % de l'autre, sans explication.
- [x] **7. Mêmes couleurs, deux sens** — Rouge et vert disent le niveau sur le Live court et la tendance sur Équipe :
  un joueur peut être vert ici et rouge là.
- [x] **8. Comparaison des rotations** — Dessinée de deux façons différentes sur Rotations et sur Synthèse.
- [x] **9. Absence de donnée** — Écrite « NA », « – », « — » ou « Données insuffisantes » selon la page.
- [x] **10. Page Alertes** — En-tête différent des autres pages et aucun onglet.

## C. Finition

- [x] **11. Textes de développement visibles** — « Référence 01 » en bas de page, « Contrôle : 15 + 12 = 27 rallys ✓ »
  sur Synthèse, « valeurs par défaut à valider avec le coach » sur le Live court.
  Corrigé le 10/12/2026 : les trois textes sont retirés (et la mention « v2.1 »).
- **12. Vignettes de l'accueil** — Rien à faire sur le principe : ce sont des images qui présentent la fonctionnalité,
  pas un reflet du match en cours. Elles doivent être parlantes et belles (décision du 10/12/2026).
- [ ] **13. Boutons trop petits** — Choix de set, de période et de poste hauts de 28 px (44 px recommandés pour le
  doigt).
  À vérifier par vous sur l’iPad (10/12/2026) : aucun changement pour le moment.
- **14. Sans match chargé** — Rien à faire : ces vues s’ouvrent à partir d’un match (décision du 10/12/2026).
- [x] **15. Pages très longues** — Fiche joueur d'environ 4 écrans, Synthèse d'environ 3, sans raccourci vers les
  sections.
  Corrigé le 10/12/2026 : raccourcis sous le titre sur la fiche joueur et la Synthèse.
- **16. Réglages à l’ouverture** — Rien à faire : cas particulier du match de démo (décision du 10/12/2026).

## D. Manques

- **17. Score sur la Vue coach** — Rien à faire : le coach a le score sous les yeux (décision du 06/12, confirmée le
  10/12/2026).
- [x] **18. Alertes pendant le match** — Rien ne les signale sur le Live court ni dans les onglets : il faut revenir à
  l'accueil. Corrigé : fenêtre d'alerte en bas de toutes les pages, « Voir les alertes » ou « × ».
- **19. Adversaire** — Reporté à l'intégration des fichiers .dvw : voir [future_improvement.md](future_improvement.md).
- **20. Plusieurs matchs** — Reporté : voir [future_improvement.md](future_improvement.md).

## E. Demandes après le build 345

- [x] **21. Duel de poste : reprendre la dernière version de la fiche joueur** — Fait : page refaite section par section,
  les deux joueurs sur les mêmes graphiques.
- [x] **22. Duel : toujours côte à côte** — Les deux joueurs ne passent jamais l’un sous l’autre, portrait compris.
- [x] **23. Vignettes de l’accueil** — Vraies pages en miniature (match de démonstration).
- [x] **24. Page « Analyse » supprimée** — Redondante avec le Duel, le Classement et « Équipe ».
