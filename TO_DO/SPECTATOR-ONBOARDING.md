# Accueil des spectateurs et suivi : note de travail

| Champ | Valeur |
|---|---|
| Statut | Note de travail (pas une spec) : ce qui est retenu de la spec externe et où c'est construit |
| Version | 0.2 |
| Date | 2026-12-17 |
| Source | Spec externe « VolleyLive – Spectator Onboarding & Club / Team / Player Following », FS-SPEC-ONBOARD-001 v0.2 (2026-12-17, proposition non validée) |
| Specs liées | SYS-SHARE (-26, -40, -41, -44), UI-SPECTATOR-17, UI-HOME-23, -26, SYS-SERVER (migration 011) |

La spec externe dit « VolleyLive » et `volleylive.app` : la marque est Volley Horizon, le domaine reste à choisir
(RELEASE-1.0 §1).

## 1. Décisions du 2026-12-17

| Sujet | Spec externe | Décision |
|---|---|---|
| Mineurs (P5, FR-PRV-02) | Numéro seul pour une équipe de jeunes | **Prénom + numéro partout** (migration 010), pas de case « équipe de jeunes » |
| Connexion (P3, FR-AUT-01/02) | Zéro mot de passe : Apple, Google, lien e-mail | **Lien e-mail en plus** du mot de passe ; Apple et Google plus tard |
| Appli native (§4.3, Q4) | Liens universels, « Télécharger l'appli », lien différé | **PWA** pour la v1 ; rien de natif |
| Suivre sans compte (Q1) | Proposé : non | **Non** : suivre demande un compte, regarder jamais |
| Première tranche | — | **S1 + S2** (ci-dessous) |

## 2. Tranches

| Tranche | Contenu | État |
|---|---|---|
| S1 | « 🔔 ÊTRE PRÉVENU » dans la Vue Spectateur, invitation (fin de set, 3 min, une fois par match), feuille de connexion avec « Plus tard », demande en attente appliquée après connexion (FR-PRM-01 à -03, FR-APP-09 à -13, FR-GST-02) | **Fait** (build 478, migration 011, SYS-SHARE-44, UI-SPECTATOR-17) ; TEST_SYS vert sur le serveur de test (build 480) |
| S2 | Connexion par lien e-mail, sans mot de passe (FR-AUT-01/02), dans la Vue Spectateur et les Réglages | **Fait** (build 478, UI-HOME-26) ; e-mail réel : SYS-MANUAL-TESTS §4 |
| S3 | QR du lien de club, affiche A4/A3, visuels Instagram, lien d'invitation par un membre, comptage par canal `src` (§5, FR-KIT, FR-DSH-02) | À faire |
| S4 | Écran « Clubs » sans compte, recherche, `listed`, équipes publiques / par lien / membres seulement (§6.6, §7.2) | À faire (lourd : modèle de visibilité) |
| S5 | Notifications en plus : résultat final, rappel 1 h avant, heures calmes, résumé par e-mail (§8) | À faire |
| S6 | Suivre un joueur, rôle « proche » validé par le club, accord parental (§7.3, §10) | Après la 1.0 |

## 3. Déjà couvert avant la spec

Regarder sans compte par un lien de match ou de club (P1, FR-GST-01) ; s'abonner à un club et suivre ses équipes
suivables (FR-FOL-02 sans les joueurs) ; notification « match commencé » (NOT-01) en notification web ; 15 ans et
politique de confidentialité à l'inscription (FR-AUT-04/05) ; suppression du compte (FR-PRV-06) ; hébergement dans l'UE
(FR-PRV-07).

## 4. Écarts assumés de S1 + S2

- Le bouton s'appelle « 🔔 ÊTRE PRÉVENU » (et non « Suivre ») : l'onglet « SUIVRE » de la Vue Spectateur sert déjà à
  suivre des joueurs sur l'appareil.
- « Être prévenu » suit l'équipe du match (et abonne au club) ; suivre tout le club ou un joueur n'est pas proposé.
- Le lien e-mail ne marche que dans le navigateur qui l'a demandé (PKCE) ; ouvert ailleurs, il connecte sans appliquer
  la demande, comme FR-APP-12.
- La demande en attente vit une heure sur l'appareil.
- Pas d'attribution `src` / `ref` (S3).
