# Passe 1.0 — saisie : décisions et lots

| Champ  | Valeur                                                                                                    |
| ------ | --------------------------------------------------------------------------------------------------------- |
| Statut | Décisions prises par le product owner le 2026-12-23 (rapport d'analyse, 27 points) ; lots à construire     |
| Source | Check-list « Passe 1.0 — saisie : rapport d'analyse » (captures iPhone 13, iPad paysage et portrait)       |
| Suite  | Même passe ensuite pour spectateur, coach, web                                                            |

Règles : une maquette à lettres avant tout changement de mise en page ; un avant/après avant chaque commit visible.

## Décisions

| Point | Sujet                                                  | Décision                                                                            |
| ----- | ------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| S01   | Clé du serveur demandée à l'utilisateur                | Transparent : la clé publique est dans l'appli, le bloc disparaît                   |
| S02   | Rôle TEST visible, rôles en anglais                    | **Mode TEST supprimé entièrement** (redéfini plus tard) ; rôles en français         |
| S03   | Nom de branche sur l'accueil                           | Production : seulement « Version 1.0 · build N »                                    |
| S04   | Lien « Confidentialité » peu lisible                   | Sur fond sombre ou sous les cartes, texte plus grand                                |
| S05   | « Démarrer le match » sous le bord                     | Optimiser la page (terrain plus compact) : aucun bouton coupé                       |
| S06   | En-tête de saisie sans équipes ni service              | Noms courts sous le score, pastille « au service », « Sets » sous les petits chiffres |
| S07   | Élément coupé en GAMEPAD                               | **Mode GAMEPAD retiré** (n'apporte rien)                                            |
| S08   | Tutoiement et vouvoiement mélangés                     | Tutoiement partout                                                                  |
| S09   | Jargon technique dans les menus                        | À corriger                                                                          |
| S10   | Mots en anglais dans la saisie                         | À corriger (CONTRE, VOIX)                                                           |
| S11   | Mode JOUEUR au féminin seulement                       | « Joueur »                                                                          |
| S12   | « Qui suis-tu ? » ambigu                               | « Quel numéro suis-tu ? »                                                           |
| S13   | Nom du match technique                                 | À corriger                                                                          |
| S14   | Aide coupée en plein mot                               | À corriger                                                                          |
| S15   | Titre répété dans l'étape équipe                       | À corriger                                                                          |
| S16   | VALIDER ici, SUIVANT ailleurs                          | À corriger                                                                          |
| S17   | Indicateur d'étapes absent au début                    | Le montrer dès le choix du mode                                                     |
| S18   | Dernière action mal décrite en SCORE                   | À corriger                                                                          |
| S19   | Annuler et Remplacement changent de place              | Même place partout                                                                  |
| S20   | Résultats en symboles seuls                            | À corriger (libellé sous chaque symbole)                                            |
| S21   | Grands espaces vides                                   | Recentrer verticalement                                                             |
| S22   | « Reprendre la saisie » désactivé peu visible          | Cacher la carte sans match en cours                                                 |
| S23   | Fin de set : détails                                   | À corriger                                                                          |
| S24   | Case « Focus » des joueurs présents                    | **Case Focus retirée** : le suivi d'un joueur passe par le mode JOUEUR              |
| S25   | SCORE : tape ignorée sans retour                       | À corriger (boutons grisés pendant le verrou)                                       |
| S26   | Dialogue MVP de fin de match                           | Check-list L5 (2026-12-23), propositions retenues : M1 pas de cadre à l'ouverture, M2 Confirmer gris, M3 « — » au lieu de NA, M4 noms sur deux lignes, M5 « au service » masqué en fin de set/match, M6 aperçu de la carte |
| S27   | Gestion des équipes                                    | Check-list L5, propositions retenues : T1 un seul retour, T2 « + AJOUTER », T3 erreur sous le champ, T4 « N° », T5 barre fixe, T6 poste en clair, T7 modifier un joueur, T8 exemple fictif, T9 phrase d'explication (fusion après 1.0) |

## Lots

- [x] **L1 — production** (fait, builds 641-642) : S01 (clé publique du projet de test dans `js/sync-config.js`, à remplacer par celle de production), S02 (suppression du mode TEST : rôle,
      `js/shared-testmode.js`, `css/test-mode.css`, tests, spec UI-TEST-MODE archivée ; rôles en français), S03.
- [x] **L2 — retraits** (fait) : S07 (onglet et écran GAMEPAD retirés ; la manette physique reste en FOCUS et SPEECH), S24 (case Focus :
      chaque joueur présent reste « suivi » dans les données, sans case).
- [x] **L3 — textes** (fait) : S08 à S16, S18, S20, S22, S23, S25 ; SCORE sur iPad corrigé (aucun point enregistré en POKER).
- [x] **L4 — mise en page** (maquettes à lettres d'abord) : S04, S05, S06, S17, S19, S21.
- [x] **L5 — compléments** : S26 et S27, même check-list que cette passe.
