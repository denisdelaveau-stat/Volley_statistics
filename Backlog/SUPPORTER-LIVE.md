# Direct d'un supporter sur la page du club (à construire)

**État : SL1 (serveur, migration 055, SYS-SERVER-42) construit le 2027-01-01. Décisions : 1C, 2A, 3A, 4B, 5A, 6 pas en 1.0. Maquettes SL2 et SL4 validées (réglage à deux valeurs : Acceptés / Refusés), pastille A. SL2 (saisie, UI-WIZARD-17 et UI-CAPTURE-30) construit le 2027-01-01. SL3 (SYS-SHARE-56, UI-SPECTATOR-34) construit le 2027-01-02. SL4 (UI-ADMIN-76, onglet « Directs des supporters » de la page « Matchs ») construit le 2027-01-02. Prochaine étape : SL5. Avant d'appliquer la 055 en production : la politique de confidentialité dit que l'administrateur du club voit l'adresse e-mail du compte (SL5).** Demande du propriétaire, 2026-12-31 :
« un particulier peut saisir les scores et les partager sur le site du club s'il n'y a pas de scoreur officiel » ;
« un particulier peut partager le score en live sur le site du club, le match est alors mentionné comme partagé par un
particulier » ; « les matchs partagés saisis par un scorer du staff sont "certifiés", comme sur Insta par exemple, avec
une petite pastille ».

## Le besoin

Beaucoup de matchs d'un club n'ont pas de marqueur officiel (équipes de jeunes, matchs à l'extérieur, réserve). Un
parent ou un supporter dans les tribunes saisit déjà le match dans son espace personnel. Il doit pouvoir **diffuser le
score en direct sur la page du club**. Les abonnés du club le voient alors comme tout autre direct, avec la mention
**« Partagé par un particulier »**, pour qu'ils sachent que ce n'est pas la saisie officielle du club.

## Ce qui ne change pas (règles absolues)

- **Isolation des données** (SYS-SEC-15) : le club ne lit rien de l'espace personnel du supporter, à part le match qu'il
  diffuse, et seulement ce que la page publique en montre. Le supporter n'écrit **rien** dans les données du club : ni
  équipe, ni joueur, ni match du club. Le match reste à lui, dans son espace personnel.
- **Les abonnés seulement** (SYS-SERVER-37) : le direct d'un supporter n'est montré qu'aux comptes qui suivent l'équipe,
  comme un direct officiel.
- **Le club garde la main** : il peut refuser les directs des supporters, masquer un direct, ou bloquer un compte.

## Le parcours

1. **Avant le match** : dans la saisie, le supporter choisit « Diffuser sur la page d'un club ». La liste ne propose que
   les **équipes publiques des clubs qu'il suit**, et seulement des clubs qui acceptent les directs des supporters.
2. **Pendant le match** : le score part en direct, comme un match partagé aujourd'hui. Sur la page du club (onglet
   « En direct » et affiche de l'équipe), le match porte la mention **« Partagé par un particulier »**, avec une icône
   distincte de celle d'un direct officiel.
3. **Arrêt** : le supporter peut arrêter la diffusion à tout moment. L'administrateur du club peut la masquer depuis la
   console, sans voir l'espace personnel du supporter.
4. **Après le match** : selon la décision 4, le résultat reste ou non sur la page du club.

## Sur la page du club

- **Seulement le score** : les sets, le score, le service. **Aucun nom de joueur** venant du supporter, puisque le club
  n'a pas validé ces noms et qu'ils peuvent concerner des mineurs (SYS-SHARE-26).
- **Un direct officiel passe toujours devant** : si un marqueur du club saisit le même match, la page du club montre le
  direct officiel, et celui du supporter disparaît de la page. Le supporter en est prévenu.
- **Un seul direct de supporter par équipe à la fois** : le premier qui démarre est montré ; un second supporter garde son
  match dans son espace personnel, et peut toujours le partager par un lien.

## La pastille « Certifié » des matchs du staff

- Tout match saisi par un **membre du staff du club** (marqueur, coach ou administrateur, SYS-SHARE-33) porte une
  **petite pastille « Certifié »** à côté du nom du match, partout où il est montré : onglet « En direct », affiches des
  équipes, résultats, classement de la page, page d'un match partagé.
- La pastille est un dessin propre à VollEYes (une rosette aux couleurs de l'application, avec une coche), **pas une copie**
  du badge d'un réseau social. Elle a un texte pour les lecteurs d'écran (« Match certifié par le club ») et une
  explication au toucher ou au survol : « Saisi par le staff du club ».
- Un direct de supporter n'a **jamais** la pastille : il porte « Partagé par un particulier » à la place. Les deux mentions
  ne se ressemblent pas (forme et couleur), pour qu'on ne les confonde pas d'un coup d'œil, et elles ne reposent jamais
  sur la couleur seule (SYS-DESIGN-08).
- La certification est décidée **par le serveur** au moment de l'envoi (le compte qui écrit est membre du club, avec un
  rôle) et renvoyée par `club_public_page` et `public_match` (`certified: true`) ; l'application ne peut pas l'affirmer
  d'elle-même.
- Elle vaut aussi pour les matchs déjà sur le serveur : tous les matchs d'un club ont été saisis par son staff, donc ils
  sont certifiés sans migration de données.

## Dans la console du club

- **Réglage du club** (page Club, partie Publication) : « Directs des supporters » : *Acceptés* / *Après validation* /
  *Refusés* (décision 1 pour la valeur de départ).
- **Liste « Directs des supporters »** : le match, l'équipe, l'heure, le compte (un pseudonyme : décision 3), l'état
  (en cours, masqué, terminé) ; boutons « Masquer » et « Bloquer ce compte pour le club ».
- **Journal de publication** (SYS-SERVER-26) : chaque direct de supporter y est noté.

## Serveur (migration 055 ; le comportement construit est dans SYS-SERVER-42)

- Une table `supporter_broadcasts` : `match_id` (le match du supporter), `club_id`, `team_id`, `owner_id`, `state`
  (`LIVE`, `HIDDEN`, `ENDED`, `PENDING`), dates. RLS : le supporter voit ses lignes ; l'administrateur du club voit les
  lignes de son club **sans** accès au reste de l'espace personnel ; rien pour les autres.
- `start_supporter_broadcast(match, team)` : refusée si le compte ne suit pas l'équipe, si l'équipe n'est pas publique,
  si le club refuse les directs des supporters, si le compte est bloqué par le club, ou si un direct de supporter existe
  déjà pour cette équipe.
- `stop_supporter_broadcast(match)` (le supporter) ; `hide_supporter_broadcast(id)` et `block_supporter(club, account)`
  (l'administrateur du club).
- `club_public_page` et `public_match` renvoient le direct avec `byIndividual: true` et **sans** `strip_private`
  autre que le score (aucun nom).
- Limites (anti-abus) : un direct à la fois par compte ; 10 directs de supporter par compte et par jour ; plafond
  d'événements par match, déjà prévu pour `ingest_events` (audit P0).
- pgTAP : les règles ci-dessus, et `zz_isolation` étendu : un administrateur de club ne lit aucun autre match du
  supporter ; un autre club ne voit rien.

## Décisions (prises le 2026-12-31 : les recommandations)

1. **Valeur de départ du réglage du club** : (A) *Acceptés* ; (B) *Après validation* (un administrateur valide chaque
   direct avant qu'il soit visible) ; (C) *Refusés* tant que le club ne l'active pas. **Recommandation : C** : un club
   n'a jamais de contenu public qu'il n'a pas choisi (la règle de l'annuaire). *Après validation* est peu utile pour un
   direct : le match serait fini avant la validation.
2. **Qui peut diffuser** : (A) tout compte qui suit l'équipe ; (B) seulement les comptes que le club a acceptés comme
   « supporters de confiance ». **Recommandation : A** avec le blocage par le club, puis B si des abus apparaissent.
3. **Le nom affiché** : (A) « Partagé par un particulier » seulement ; (B) avec le prénom du supporter. **Recommandation :
   A** sur la page publique ; l'administrateur du club voit l'adresse e-mail du compte dans la console, pour pouvoir le
   bloquer ou le contacter (à ajouter à la politique de confidentialité).
4. **Après le match** : (A) le résultat reste sur la page du club, marqué « Partagé par un particulier » ; (B) il reste
   seulement si un administrateur le valide (la règle `APPROVAL` existante) ; (C) il disparaît 30 minutes après la fin.
   **Recommandation : B** : le direct est libre, mais un résultat qui reste au classement de la page doit être validé
   par le club.
5. **La pastille sur les matchs certifiés** : (A) une rosette avec une coche, à côté du nom du match ; (B) un petit
   bandeau « Officiel » ; (C) les deux, la rosette dans les listes et le bandeau sur la page d'un match. À choisir sur
   maquettes. **Recommandation : A**, la plus discrète, comme vous l'avez décrite.
6. **Les statistiques** : le club peut-il importer le match du supporter dans ses matchs (avec les stats) ? **Recommandation :
   pas en 1.0** : une copie dans le club créerait des données du club écrites par un compte extérieur ; à revoir après.

## Lots proposés (après les décisions)

| Lot | Contenu |
|---|---|
| SL1 (construit) | Migration 055 : table, fonctions, réglage du club, pgTAP, isolation |
| SL2 (construit) | Saisie : « Diffuser sur la page d'un club », choix de l'équipe, arrêt, message si un direct officiel prend la place |
| SL3 (construit) | Page du club : pastille « Certifié » des matchs du staff ; mention « Partagé par un particulier », score seul |
| SL4 (construit) | Console : réglage, liste des directs des supporters, masquer, bloquer, journal |
| SL5 | Site de présentation, aide, politique de confidentialité ; specs SYS-SHARE, SYS-SERVER, UI-SPECTATOR, UI-ADMIN |

Chaque lot visible passe par des maquettes lettrées puis un avant/après.
