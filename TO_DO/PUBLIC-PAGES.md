# Pages publiques des clubs et des équipes : note de travail

| Champ | Valeur |
|---|---|
| Statut | Note de travail (pas une spec) : ce qui est retenu de la spec externe, où c'est déjà construit, les tranches |
| Version | 0.2 |
| Date | 2026-12-22 |
| Source | Spec externe « Volley Horizon — Public Club & Team Pages », Functional Specification v1.0 (2026-12-21, proposée) |
| Specs liées | SYS-SHARE (-08, -40, -44, -47, -48), SYS-SERVER (013, 019), UI-SPECTATOR (-18), UI-LIBRARY (-29), UI-ADMIN (-14, -15, -20 à -23), UI-COACH-MVP, UI-CAPTURE, page de confidentialité |

La spec externe part de nouvelles tables (`slug`, `media_assets`, `match_mvp_decisions`, `follows`…). Ici, les pages
publiques sont la suite de l'annuaire « CLUBS » (SYS-SHARE-47, -48, migration 013), sur nos tables et nos règles de vie
privée. Ses numéros (§…, critères 1 à 15) servent de référence ; les exigences retenues entreront dans les specs au fil
des tranches.

## 1. Décisions du 2026-12-22

| Sujet | Spec externe | Décision |
|---|---|---|
| Quand | V1 (§14), V2 et V3 ensuite | **Toute la V1 dans la 1.0** ; V2 (galeries, cartes de partage, couleurs, effectif public) et V3 après la 1.0 |
| Résultats (§5.4, §6.3) | Résultats et rapport de match publics | **Résumé gardé sans limite** : adversaire, date, score, sets, MVP (prénom + numéro). Le détail des actions reste lisible pendant le direct et 30 min après seulement (SYS-SHARE-47 inchangé) |
| Matchs à venir (§5.3, §6.2) | Calendrier `start_at`, `timezone`, `venue_public`, statut | **Matchs planifiés** : créés à l'avance (date, heure, adversaire, domicile / extérieur, salle, compétition) ; la saisie reprend le match prévu. Remplace la décision « pas de match programmé » du 2026-12-18 (console d'administration) |
| Pages web (§4, §10) | Pages rendues côté serveur, sitemap, Open Graph riche | **Pages dans l'appli** : une adresse stable par club et par équipe ouvre l'appli sans compte, avec QR code et partage ; aperçu de partage simple (titre, description, image fixe de l'appli) ; pas de référencement fin, pas de sitemap |

## 2. Correspondance avec l'existant

| Spec externe | Chez nous | État |
|---|---|---|
| Page club, liste des équipes (§5.1, §5.2) | `club_public_page` (013) : nom, ville, équipes publiques, direct | Fait sans logo, sans photo, sans à venir ni résultats |
| Annuaire, recherche | « CLUBS » (UI-SPECTATOR-18, `club_directory`) | Fait |
| Visibilité (§8.2 « Draft / Public / Unpublished ») | Club : `listed` (off par défaut, l'ADMIN l'active) ; équipe : `NONE` / `LINK` / `PUBLIC` | Fait : « brouillon » = club non listé, « publié » = listé ; dépublier = ne plus lister, la base ne renvoie plus rien |
| Suivre une équipe, invité → compte (§7) | `follow_public_team`, demande gardée sur l'appareil pendant la connexion (SYS-SHARE-44, -48) | Fait |
| Suivre un club (§7.6) | Abonnement au club (`club_subscriptions`) créé en suivant une équipe | À faire : « SUIVRE LE CLUB » seul, sans équipe |
| MVP joueur / équipe entière / aucun / non décidé (§6.4) | `match.mvp` `PLAYER` / `TEAM` / `NONE`, « Passer » = rien (UI-COACH-MVP-22) | Fait : le MVP voyage dans le match ; résumé public gardé par la base (P2, migration 021) |
| Logo, photo d'équipe (§5.1, §6.1) | `club-media` privé, accord pour les photos (019) | Fait côté console ; pas lisible sans compte |
| Rapport de match public (§5.4) | Rapport complet dans l'appli du coach (UI-REPORTS) | Hors 1.0 en public (décision « résumé gardé ») |
| QR code (§4, §10) | Kit d'invitation (SYS-SHARE-45) | Fait pour les liens d'abonnement ; à faire pour l'adresse d'une page |

## 3. Tranches (toutes dans la 1.0)

| Tranche | Contenu | État |
|---|---|---|
| P1 | **Matchs planifiés** : page « Calendrier » de la console et prochain match dans la fiche équipe (B + C), match du jour choisi dans « Nouveau match » (2), liaison au match saisi | Fait le 2026-12-22 (migration 020 ; UI-ADMIN-24 à -26, UI-WIZARD-14 à -16, SYS-SERVER-22) ; migration 020 à appliquer au projet de test |
| P2 | **Résumé public d'un match fini** : à la fin, la base garde score, sets et MVP (`PLAYER` avec prénom + numéro, `TEAM`, `NONE` ; non décidé = rien) ; l'envoi du MVP au serveur quand le coach le choisit ou le change ; fonction publique des résultats d'une équipe publique (critères 6, 7, 12, 13) | Fait le 2026-12-22 côté base (migration 021 ; SYS-SERVER-23) : le MVP voyageait déjà dans le match (MATCH_UPDATED) ; l'écran qui lit `team_public_results` vient avec P5 ; migrations 020 et 021 à appliquer au projet de test |
| P3 | **Adresses stables** : `slug` unique du club et de l'équipe dans son club, fait du nom à la création, gardé au renommage ; anciens `slug` gardés et redirigés (table d'alias) ; adresse `…/?club={slug}` et `…/?club={slug}&team={slug}` ; QR code et partage (« Copier le lien », partage du système) sur chaque page (§4, §10, critères 1, 10, 11) | Fait le 2026-12-22 (migration 022, SYS-SERVER-24 ; UI-SPECTATOR-18, -20) : adresse `spectator.html#clubs&c={slug}&t={slug}` fixée à la création (pas de changement d'adresse ni de table d'alias dans la 1.0, les anciens liens par identifiant restent valables) ; partage variante C (« ↗ PARTAGER » du club et « ↗ » par équipe : QR, lien, partage, affiche A4) |
| P4 | **Page club v2** : logo (lisible sans compte quand le club est listé), ville, bouton « 🔔 SUIVRE LE CLUB » et « VOIR LES ÉQUIPES » ; équipes avec leur photo si son accord le permet (voir §5) ; prochains matchs de toutes les équipes publiques, le prochain en avant, reportés et annulés marqués ; derniers résultats (§5, critères 4, 5) | Fait le 2026-12-22, variante C « le hall du club » (migration 023, SYS-SERVER-25 ; UI-SPECTATOR-21) : logo, prochain match sur le mur de briques (panneau J-x sur grand écran), onglets ÉQUIPES / À VENIR / RÉSULTATS ; « SUIVRE LE CLUB » viendra avec P7 ; pas de photo d'équipe (point ouvert 1) |
| P5 | **Page équipe** : en-tête (nom, club, logo, photo), prochain match avec compte à rebours (« REGARDER » en direct), calendrier et résultats de la saison (états prévu, en direct, reporté, annulé, terminé), distinctions MVP (« Toute l'équipe » en badge collectif, « Pas de MVP attribué », rien si non décidé) ; « 🔔 SUIVRE » (§6.1 à §6.4, critère 5, 6) | Fait le 2026-12-22 (UI-SPECTATOR-22) avec le mur de P8 : onglets MUR / CALENDRIER, affiche du prochain match ou « EN DIRECT » avec « REGARDER », 2 dernières cartes MVP (sans photo), résultats de la saison par `team_public_results` ; pas de nouvelle migration |
| P6 | **Contrôles et journal** : activation unique de la page par l'ADMIN (= lister le club, déjà là), règle du club pour les résultats (« publiés à la fin » par défaut ou « après accord de l'ADMIN »), retrait d'un résultat ou d'un MVP de la page ; journal des publications (auteur, objet, action, date, avant / après), gardé 12 mois ; écran dans la console (§8.2, critères 7, 9) | Fait le 2026-12-22 (migration 024, SYS-SERVER-26 ; UI-ADMIN-27 à -29), variante A : page « Publication » de la console avec le journal en onglet ; l'activation reste « Apparaître dans l'annuaire » |
| P7 | **Suivre un club** sans équipe, avec le retour après connexion (§7, critère 3) | Fait le 2026-12-22 (migration 025, SYS-SERVER-27 ; UI-SPECTATOR-23) : « 🔔 SUIVRE LE CLUB » suit toutes les équipes publiques, aussi celles rendues publiques plus tard |
| P8 | **Mur de la salle** (demande du 2026-12-22) : sur la page publique, un vrai rendu de mur de salle de sport avec des affiches (« prochain match », cartes MVP), en plus de la vue calendrier classique | Fait avec P5 le 2026-12-22 ; visuel validé le 2026-12-22 : mur du gymnase (panneau des scores J-x, affiche « prochain match » au centre, cartes MVP dans des cadres noirs, parquet) sur un mur de briques peintes, le bas peint en bleu du club sous un filet doré avec le nom du club en blanc ; sur iPhone, affiches qui glissent, sans panneau des scores |

Ordre proposé : P1 → P2 → P3 → P4, P5 et P8 (une seule série de maquettes) → P6 → P7. Chaque tranche : maquettes en
variantes lettrées quand elle se voit, tests pgTAP et navigateur, specs, puis la suivante.

## 4. Écarts assumés

- **Pas de pages rendues côté serveur** ni de sitemap : les pages sont des écrans de l'appli (§10 SEO, critère 11
  réduit à l'adresse stable, au partage et à un aperçu fixe).
- **Pas de rapport public complet** : le résumé (score, sets, MVP) reste ; le déroulé du match est fermé 30 min après
  la fin.
- **Pas de galerie, de nouvelles du club, de photos d'après-match** dans la 1.0 (§5.5, §6.5 : V2 de la spec).
- **Pas d'effectif public** (§6.6, V2) ; en public, un joueur n'apparaît que par prénom et numéro (décision du
  2026-12-17).
- **Pas de statistiques de visite** (§13) : avec la tranche C5 de la console, après la 1.0.
- **Pas de nouvelle table « follows »** : on garde `club_subscriptions` et `team_follows` (déjà uniques par compte).
- **Équipe adverse** : texte seul (nom, logo absent) ; pas de page pour un club qui n'est pas inscrit.

## 5. Points ouverts (ma recommandation entre parenthèses)

1. Photo d'équipe et logo en public : le logo n'est pas une donnée personnelle (lisible sans compte quand le club est
   listé) ; la photo d'équipe n'a qu'un accord « carte MVP » (019). (Ajouter une case « page publique » à l'accord de
   la photo d'équipe, et mettre à jour la page de confidentialité ; sans elle, pas de photo en public.)
2. Équipes de jeunes : faut-il cacher les prénoms du MVP en public pour une équipe de mineurs ? (Non dans la 1.0 :
   prénom + numéro comme ailleurs ; une équipe de jeunes peut rester « PAR LIEN ».)
3. Résultats : publiés à la fin par défaut, ou après accord de l'ADMIN par défaut ? (À la fin, réglable par club.)
4. Saison : seule la saison en cours dans la 1.0 (oui ; une saison = 1er août → 31 juillet).
5. MVP public limité à l'équipe du coach (oui : on ne note jamais l'adversaire).
