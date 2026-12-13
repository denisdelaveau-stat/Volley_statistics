# Améliorations futures

Sujets reportés à plus tard, par décision du 10/12/2026. La liste des corrections de la Vue coach du 10/12/2026
(`to_be_fixed.md`) est terminée et retirée le 13/12/2026 ; son seul point ouvert est repris en 4.

## 1. Plusieurs matchs et saison

Aujourd'hui la vue Coach ne lit qu'un seul match. Une spécification en brouillon existe déjà pour le rapport de
saison : [UI-REPORTS-SEASON.md](UI-REPORTS-SEASON.md).

### 1.1 Comparaison entre matchs

- [ ] Comparer deux matchs : équipe (side-out, break point, attaque, réception, fautes) et rotations P1 à P6.
- [ ] Comparer un joueur d'un match à l'autre.

### 1.2 Évolution sur la saison

- [ ] Tendance des indicateurs d'équipe sur les N derniers matchs.
- [ ] Tendance de chaque joueur, avec les chiffres cumulés de la période.

### 1.3 À décider avant de commencer

- Combien de matchs par défaut.
- Quelles pages de la vue Coach montrent la saison, ou s'il faut une page dédiée.

## 2. Adversaire (avec l'import des fichiers .dvw)

À traiter quand les fichiers .dvw seront intégrés : ils apportent les actions de l'adversaire que la saisie actuelle ne
donne pas.

- [ ] Comment l'adversaire marque : attaques, aces, blocs, nos fautes.
- [ ] D'où et par qui : attaquants, zones, rotations.
- [ ] Ses services : qui est visé chez nous.

## 3. Saisie

- [ ] **Réception sur 3 niveaux** — Faire saisir directement : 0 = point perdu, 1 = réception de mauvaise qualité,
  2 = bonne réception. Les indicateurs lisent déjà cette échelle ; en attendant, « Point » compte 2, « Continue » 1 et
  « Erreur » 0.

## 4. Vue coach sur iPad

- [ ] **Boutons trop petits** — Choix de set, de période et de poste hauts de 28 px (44 px recommandés pour le doigt).
  À vérifier par vous sur l’iPad avant de changer quoi que ce soit (repris de `to_be_fixed.md`, point 13).
