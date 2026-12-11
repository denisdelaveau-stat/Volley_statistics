# Vue Coach — analyse complète du 11/12/2026 (build 347)

## Comment l'analyse a été faite

- Toutes les pages ouvertes et capturées sur le match de démonstration V4, format iPad paysage (1180×820), thème Nuit.
- Chiffres comparés d'une page à l'autre, puis vérifiés dans le code pour les points marqués « confirmé ».
- Non couvert : portrait, autres thèmes, match réel saisi au bord du terrain, usage en conditions de match.
- Rien n'a été modifié dans l'application.

## L'essentiel

1. **Trois chiffres sont faux ou trompeurs** (A1 à A3). A1 vient de la nouvelle Vue coach.
2. **Deux indicateurs ne peuvent pas fonctionner sur un match saisi avec l'application** : la passe et la défense (A4,
   A5). Le match de démonstration le cache, car il contient des informations que la saisie ne produit pas.
3. **La Synthèse et la Vue coach disent en grande partie la même chose** (C1).
4. La Vue Coach compte 8 onglets, plus la fiche joueur, le Duel et la Fiche par poste : on peut la resserrer (partie F).

---

## A. Chiffres faux ou impossibles (à traiter en premier)

- [ ] **A1. Vue coach : « meilleur marqueur » gonflé** (confirmé). Elle annonce « #4 MANON PETIT, 7 points » au set 5 ;
  le Live court, la Synthèse et la fiche disent 4. La carte compte toutes les actions notées « point », y compris
  2 réceptions et 1 défense. Visible sur le match de démonstration ou un fichier importé ; la saisie de l'application
  ne permet pas de noter un point sur ces actions.
  *Proposition :* ne compter que attaques, bloc et aces.
- [ ] **A2. Synthèse : « Qui est ciblé » se contredit** (confirmé). « #4 · 44 % » et juste dessous « 4 réceptions sur
  12 services AWAY » (soit 33 %). Les 44 % sont la part des 9 réceptions saisies, pas des 12 services. La piste
  « #4 reçoit 44 % des services » reprend l'erreur.
  *Proposition :* « 4 des 9 réceptions ».
- [ ] **A3. Classement : « pts » pour des réceptions et des défenses.** « Réception : 4 pts », « Défense : 3 pts » : ce
  sont des gestes réussis, pas des points. *Proposition :* « 4 bonnes », « 3 contrôlées ».
- [ ] **A4. Passe toujours « NA » sur un match saisi avec l'application** (confirmé par simulation). La saisie
  n'enregistre pas la qualité de la passe, or c'est le chiffre principal du passeur (Live court, fiche, Duel).
  *À décider :* noter la passe comme la réception, ou donner au passeur un autre chiffre principal (attaque sur ses
  passes).
- [ ] **A5. Défense toujours à 0 % sur un match saisi avec l'application** (confirmé par simulation). Une défense
  réussie est une défense notée « point », ce que la saisie interdit. Conséquence : 0 % (rouge dès 5 actions) pour tout
  le monde, et un classement Défense vide.
  *À décider :* compter « en jeu » comme défense contrôlée, ou noter la défense (bonne / mauvaise / perdue).

## B. Incohérences

### Périodes et sélecteurs

- [ ] **B1. Trois systèmes de période.** Rotations, fiche, Duel : « SET 5 / MATCH / 10 DERNIERS ». Classement et Fiche
  par poste : « SET 1…5 / ALL ». Rallye Matrix : « SET 1…5 ». Synthèse : liste « Moment ».
- [ ] **B2. Réglage de départ différent.** La Fiche par poste s'ouvre sur tout le match, les autres sur le set en cours.
- [ ] **B3. Équipe : deux périodes sur la même carte** (niveau = set 5, momentum = match), sans bouton pour changer.

### Couleurs et seuils

- [ ] **B4. Rotations utilise 4 couleurs** (vert, jaune, orange, rouge) dans le tableau global, alors que la règle est
  vert / orange / rouge / gris.
- [ ] **B5. Seuil d'équipe en attaque.** La Vue coach et Rotations colorent l'attaque de l'équipe (35 % / 15 %) ; la
  Fiche par poste écrit « pas de seuil d'équipe ».
- [ ] **B6. Synthèse :** les grands chiffres sont toujours en bleu, la couleur du niveau n'est qu'un petit point.
- [ ] **B7. Fiche joueur :** la légende du bas dit « Bon / Neutre / Erreur », ailleurs « Bon / À surveiller /
  Difficulté ». « Bon » désigne en plus une note de service.

### Mots et écriture

- [ ] **B8. Anglais et français mélangés :** « PLAYER FOCUS » (onglet) pour « Fiche joueur », « ALL », « W / L » sur le
  Live court, « Live court », « Rallye Matrix », « Money time ».
- [ ] **B9. « W / L » sur le Live court, « H / A » dans la Synthèse** pour la même suite de rallyes.
- [ ] **B10. « rally / rallys » (Synthèse, Alertes) et « rallye / rallyes »** ailleurs.
- [ ] **B11. Pluriels :** « 1 pts » (fiche, Duel), « 0 aces » à côté de « 0 ace », « 0 blocs ».
- [ ] **B12. « écart en points » et « 75 points sous les autres attaquants »** : il s'agit de points de pourcentage, on
  lit des points marqués, juste à côté de « 1 pts ».
- [ ] **B13. Pourcentages** écrits « 50% » (Live court, Rotations, Synthèse) ou « 50 % » (le reste).
- [ ] **B14. Titres :** l'onglet « Rotations » ouvre « Analyse des rotations », alors que la page « Analyse » a été
  supprimée.
- [ ] **B15. L'onglet « PLAYER FOCUS » apparaît en dixième position** et fait passer « Rallye Matrix » sur deux lignes.

### Entre pages

- [ ] **B16. Un joueur « en difficulté » n'est pas une alerte.** L'accueil et la Vue coach le signalent ; la page
  Alertes et la fenêtre d'alerte ne connaissent que les séries, la rotation faible et le joueur visé au service.
- [ ] **B17. Classement Service : seuls les aces comptent** dans « Highlight ». Un joueur qui sert très bien sans ace
  est à 0, alors que le chiffre de service de la fiche est (aces + bons) / services.

## C. Redondances

- [ ] **C1. Vue coach et Synthèse.** Score, side-out, break point, courbe d'écart, origine des points, meilleure et
  plus faible rotation : tout est sur les deux. La Synthèse ajoute le tableau des joueurs, les temps morts, les pistes
  et le rapport.
  *Proposition :* la Vue coach pour « maintenant » ; la Synthèse réduite à ce qu'elle seule apporte.
- [ ] **C2. La rotation faible est dite à 5 endroits :** Vue coach, Rotations, Synthèse (cartes et pistes), Alertes,
  badge de l'accueil.
- [ ] **C3. Comparaison des rotations dessinée à l'identique** sur Rotations et Synthèse.
- [ ] **C4. Rotations : deux fois le filtre « Tout / Réception / Service »**, et « Comparaison » puis « Vue globale »
  l'une sous l'autre.
- [ ] **C5. La courbe du score existe 3 fois, en 2 dessins** (barres sur la Vue coach, courbe sur la Synthèse et la
  fiche).
- [ ] **C6. Derniers rallyes :** 12 sur le Live court, 10 dans la Synthèse.
- [ ] **C7. Page Alertes :** une carte et une ligne d'historique, déjà annoncées par la fenêtre d'alerte, l'accueil et la
  Vue coach.
- [ ] **C8. Attaque par rotation, après réception / transition et par zone :** fiche joueur, Duel et Fiche par poste.
  Acceptable (joueur, comparaison, équipe), à condition de garder le même dessin.

## D. Choses inutiles ou qui font du bruit

- [ ] **D1. Synthèse « AWAY marque » :** « Attaques AWAY 0, Aces AWAY 0, Blocs AWAY 0, Non détaillés 9 ». L'adversaire
  n'est pas saisi : ces trois lignes sont toujours à 0.
- [ ] **D2. Synthèse :** « TM : non saisis », les 10 derniers points sous la courbe, « 3 constats » puis « pistes » qui
  se répètent.
- [ ] **D3. Alertes :** « observé avec 100 % de bonnes réceptions (équipe 100 %) » n'apprend rien.
- [ ] **D4. Le « ! » rouge d'échantillon faible** est sur presque toutes les cases en lecture par set : il ne signale
  plus rien.
- [ ] **D5. Pages remplies de « NA ».** Passeur qui n'a pas joué le set : 7 cases vides, deux sections vides. Duel
  contre un remplaçant : la colonne B est presque vide.
  *Proposition :* « N'a pas joué ce set » avec un bouton « Voir le match ».
- [ ] **D6. Case « Implication — Pas de seuil »** et bloc « Remplacements — Aucun remplacement ».
- [ ] **D7. Équipe :** les 6 boutons « Indicateurs comptés » et les 4 filtres de momentum. À garder seulement si vous
  vous en servez.
- [ ] **D8. Pages très longues :** Duel 5 écrans, fiche 4 à 4,5, Synthèse 3,4, Classement 2,3 (avec des listes de joueurs
  à 0).
- [ ] **D9. Code :** une vingtaine de styles de `coach.css` ne semblent plus utilisés ; des commentaires de
  `coach-live-config.js` décrivent d'anciennes règles (service « aces − erreurs ») ; `TO_DO/future_improvement.md` (§3,
  réception sur 3 niveaux) est fait, et `TO_DO/UI-COACH-DUEL-NEXT.md` cite la page « Analyse » supprimée.

## E. Ce qui manque

- [ ] **E1. Service et réception de l'équipe.** La Fiche par poste ne montre que l'attaque et le bloc. Rien ne répond à
  « quelle rotation reçoit mal ? par joueur ? qui met l'adversaire en difficulté au service ? » en un seul endroit.
- [ ] **E2. Temps morts saisissables depuis le Live court** (aujourd'hui seulement depuis la Synthèse).
- [ ] **E3. Joueur en difficulté dans les alertes** (voir B16), avec le remplaçant du même poste et un accès au Duel.
- [ ] **E4. Un exemple fidèle à la saisie réelle.** Le match de démonstration devrait contenir exactement ce que
  l'application enregistre, sinon des problèmes comme A4 et A5 restent invisibles.
- [ ] **E5. Déjà reportés :** actions de l'adversaire (import .dvw), comparaison de plusieurs matchs
  ([future_improvement.md](future_improvement.md)).

## F. Proposition d'organisation

| Moment | Page | Rôle |
|---|---|---|
| Pendant le point | Live court | Qui est sur le terrain, qui va mal |
| Temps mort | Vue coach | La situation en 3 secondes |
| Entre les sets | Synthèse (raccourcie) | Joueurs, pistes, rapport |
| Pour décider | Équipe → fiche, Duel | Un joueur, ou deux à comparer |
| Pour analyser | Rotations, Classement, Rallye Matrix | Le détail |

- **Alertes :** supprimer l'onglet, garder la fenêtre d'alerte (avec l'historique dedans).
- **Fiche par poste :** y ajouter service et réception, ou la fondre avec Rotations.
- Toute modification visible passera d'abord par des maquettes.

## Ordre conseillé

1. A1, A2, A3, B11 : chiffres et mots faux, petites corrections.
2. A4, A5 : vos décisions sur la passe et la défense, puis E4.
3. B1, B2, B4, B5, B8 à B14 : mettre toutes les pages au même format.
4. C1, C7, D1 à D5 : alléger.
5. E1, E3 : compléter.
