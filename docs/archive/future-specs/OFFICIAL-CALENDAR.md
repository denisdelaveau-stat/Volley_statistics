# Calendrier officiel FFVolley : préparation du lot

| Champ   | Valeur                                                                                                              |
| ------- | ------------------------------------------------------------------------------------------------------------------- |
| Statut  | **Préparé, après la 1.0** : aligné sur l'existant, phase 0 faite, décisions D1–D8 prises le 2026-12-23 (conseils retenus) |
| Date    | 2026-12-23                                                                                                          |
| Source  | « Volley Horizon — Official Calendar Sync », spécification fonctionnelle et technique v1.2 (texte complet au §6)    |
| Portée  | Pages publiques club / équipe, import du calendrier et du classement officiels, lien avec la saisie                 |
| Bloquant | **Autorisation écrite de la FFVB** avant tout import automatique en production (§2)                                |

## 1. Ce qui existe déjà (ne pas refaire)

| Besoin de la spec                         | Déjà construit                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `official_fixtures` (match prévu)         | Table `planned_matches` (migration 020) : équipe, date et fuseau, adversaire, domicile, salle, compétition, état PRÉVU / REPORTÉ / ANNULÉ |
| `fixture_match_links`                     | `planned_matches.match_id` + `link_planned_match` (js/planned-match.js, js/sync-capture.js) : le match du jour est choisi dans l'assistant |
| Carte « prochain match »                  | Affiche du mur de la page d'équipe (UI-SPECTATOR-22) et du hall du club (UI-SPECTATOR-21), « REPORTÉ », « EN DIRECT », J-n |
| Calendrier de la saison                   | Onglet CALENDRIER de l'équipe (À VENIR puis RÉSULTATS), onglets À VENIR / RÉSULTATS du club            |
| Saisie manuelle du calendrier             | Console, page « Calendrier » et fiche équipe (UI-ADMIN-24 à -26)                                       |
| BASIC / FOCUS / ADVANCED                  | Nos modes SCORE / JOUEUR / COMPLET (UI-WIZARD-10 à -12)                                                |
| Mur du gymnase « à ne pas modifier »      | Mur peint P8, tableau de score, affiche, cartes MVP : la spec v1.2 demande seulement d'**ajouter** un tableau de classement à côté de l'affiche |

Ce qui est **nouveau** : la source officielle (lien FFVolley par équipe), l'import automatique (calendrier + classement),
le tableau de classement sur le mur et la page de classement complet, « heure à confirmer », le lien « source
officielle », l'état « données anciennes ».

## 2. Phase 0 : faisabilité (vérifiée le 2026-12-23)

Page lue : `vbspo_calendrier.php?saison=2026/2027&codent=LICA&poule=PMA&calend=COMPLET&equipe=6`.

| Point                     | Constat                                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Accès                     | HTTP 200, HTML rendu côté serveur, ~6,5 Ko ; encodage **ISO-8859-1 / windows-1252** (pas UTF-8) à confirmer par l'en-tête |
| Contenu                   | Poule « PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A », 12 équipes ; **classement et calendrier sur la même page** |
| Identifiant de match      | Oui, stable : `PMAA006`, `PMAR084` (poule + A aller / R retour + numéro)                                   |
| Champs d'un match         | code, date `jj/mm/aa`, heure `hh:mm`, équipe recevante, équipe visiteuse, sets, points par set, total des points, **arbitres (noms)**, salle (parfois absente) |
| Classement                | Points, Jou., Gag., Per., F., 3-0, 3-1, 3-2, 2-3, 1-3, 0-3, Set.P, Set.C, Coeff.S, Pts.P, Pts.C, Coeff.P  |
| Reporté / annulé          | Aucun libellé vu dans l'échantillon : à vérifier dans le HTML brut (classes CSS, texte)                     |
| `equipe=6`                | Effet non visible (la page montre toute la poule) : probablement une mise en évidence ; à vérifier          |
| Export / API              | Aucun CSV, iCal, PDF ni API visible ; aucun flux open data trouvé (data.gouv.fr non vérifié)                |
| robots.txt                | 404 (absent) : n'accorde aucune permission                                                                  |
| Conditions                | Mentions légales ffvolley.org : contenus « propriété exclusive de la FFVB », toute utilisation demande une **autorisation préalable expresse** via le formulaire de contact ; rien sur l'extraction automatique |

**Conclusion** : techniquement faisable (HTML simple, codes de match stables, classement sur la même page) ; **juridiquement
bloqué** tant que la FFVB n'a pas donné son accord écrit. Les noms d'arbitres sont des données personnelles : on ne
les stocke jamais.

## 3. Décisions (prises le 2026-12-23 : le conseil de chaque ligne est retenu)

| #  | Question                                                    | Options                                                                                                   | Décision |
| -- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------- |
| D1 | Quand ?                                                      | A avant la 1.0 · B après la 1.0                                                                            | **B** : l'accord FFVB a un délai inconnu ; on prépare la demande et les maquettes maintenant |
| D2 | Où ranger les matchs officiels ?                             | A étendre `planned_matches` (source, code officiel, heure à confirmer) · B nouvelles tables de la spec      | **A** : la carte, le calendrier et le lien avec la saisie marchent déjà |
| D3 | Qui va chercher la page ?                                    | A Edge Function + Supabase Cron (spec) · B tâche GitHub Actions planifiée (comme l'alerte santé)            | **A** pour la vérification du lien depuis la console ; B possible pour la synchro toutes les 6 h si l'Edge Function n'est pas déployée (comme les notifications) |
| D4 | Fréquence                                                    | 6 h (spec) · 1 fois par jour + bouton « Mettre à jour »                                                    | **1 fois par jour + bouton** : moins de charge sur le site fédéral, à confirmer avec la FFVB |
| D5 | Classement                                                   | A instantané complet (17 colonnes) · B colonnes réduites (rang, équipe, points, joués, gagnés, perdus)     | **B** stocké, ordre officiel gardé, jamais recalculé |
| D6 | Page du club                                                 | A prochain match par équipe · B un seul prochain match du club                                             | **A** : c'est déjà le cas (ÉQUIPES) |
| D7 | Changement d'horaire officiel                                | A notifier les abonnés · B notifier seulement le propriétaire du match lié · C rien en v1                   | **C** en v1 (les notifications ne sont pas encore installées) |
| D8 | Données personnelles                                         | Arbitres, joueurs de la page fédérale                                                                      | **Jamais stockés** ; seulement équipes, dates, salles, scores officiels ; une ligne de plus dans la page de confidentialité |

## 4. Tranches proposées (après les décisions)

| Tranche | Contenu                                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------------------------- |
| CO0     | Demande d'autorisation à la FFVB (texte prêt à envoyer par le formulaire de contact) ; maquettes à lettres du tableau de classement sur le mur et de la page de classement |
| CO1     | Migration 027 : `official_sources` (équipe, saison, URL, hôte autorisé, état de vérification, dernière synchro, erreur), colonnes `planned_matches.source_id`, `official_code`, `time_tbc`, table `official_standings` ; pgTAP |
| CO2     | Analyseur FFVolley (JavaScript, sans réseau) testé sur des pages d'exemple **fabriquées** (match normal, sans heure, reporté, annulé, HTML cassé, encodage latin-1) |
| CO3     | Récupération côté serveur : hôtes autorisés (`www.ffvbbeach.org`), pas de redirection hors liste, taille et durée bornées, import idempotent par code officiel, aucune suppression sur une absence ponctuelle |
| CO4     | Console : champ « Page officielle FFVolley (facultatif) » dans la fiche équipe, « Vérifier le lien », aperçu (saison, poule, équipe détectée), confirmation, état et date de la dernière synchro |
| CO5     | Public : tableau de classement à droite de l'affiche sur le mur (lien vers le classement complet), « Heure à confirmer », « Source officielle », « Classement indisponible », date de mise à jour quand les données sont anciennes |
| CO6     | Saisie depuis un match officiel (déjà possible : le match du jour) ; fichier .ics « Ajouter au calendrier » plus tard |

## 5. À vérifier encore (HTML brut)

- Balises exactes (tableau ou blocs), en-tête `Content-Type` et encodage.
- Affichage d'un match reporté, annulé, sans heure, sans salle, forfait (« F. » dans le classement).
- Rôle de `equipe=6` et lien entre ce numéro et le nom d'équipe ; adresse d'une page « équipe » si elle existe.
- Fréquence de mise à jour des résultats côté fédération.

## 6. Brouillon : demande d'autorisation à la FFVB (CO0)

À envoyer par le formulaire de contact de ffvolley.org (rubrique mentions légales), signé par l'éditeur ; à relire et
compléter (« [À COMPLÉTER] ») avant envoi.

> Objet : demande d'autorisation de réutilisation des calendriers et classements publiés sur ffvbbeach.org
>
> Madame, Monsieur,
>
> J'édite Volley Horizon, une application web gratuite qui aide les clubs de volley-ball à saisir leurs matchs au bord
> du terrain et à les faire suivre en direct par leurs supporters. Les clubs souhaitent afficher sur leur page publique
> le prochain match officiel de leurs équipes et le classement de leur poule.
>
> Je vous demande l'autorisation de lire automatiquement, pour les seules équipes dont le club en fait la demande, les
> pages « calendrier » de l'application résultats (ffvbbeach.org/ffvbapp/resu/) :
>
> - données reprises : code du match, date, heure, équipes, salle, état (reporté, annulé), score final et classement de
>   la poule ; **aucun nom d'arbitre ni de licencié** ;
> - fréquence : une lecture par jour et par poule au plus, plus une lecture à la demande d'un administrateur de club ;
> - affichage : la source « FFVolley » et un lien vers la page officielle sur chaque match et chaque classement ; l'ordre
>   officiel du classement est conservé, jamais recalculé ;
> - arrêt immédiat sur simple demande de votre part.
>
> Si un flux ou une API officielle existe pour ces données, je l'utiliserais de préférence.
>
> Contact : [À COMPLÉTER]
>
> Cordialement, [À COMPLÉTER]

## 7. Spec externe (texte reçu, remis en forme seulement)

### 1. Purpose

Volley Horizon shall import official volleyball fixtures from an authorized federation source, store a normalized season
calendar, and automatically display the next scheduled match on public club and team pages. Official fixtures shall also
be reusable when creating a Volley Horizon live-scoring match, avoiding duplicate entry.

The official federation calendar is the reference for scheduled fixtures; Volley Horizon is the reference for its own
live scoring, statistics, photos, MVP and match reports. These are separate data domains linked by stable identifiers.

### 2. Example source

FFVolley calendar example supplied for integration assessment:
`https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=2026%2F2027&codent=LICA&poule=PMA&calend=COMPLET&equipe=6&x=6&y=2`

Observed URL parameters: `saison=2026/2027`, `codent=LICA`, `poule=PMA`, `calend=COMPLET`, `equipe=6`. Their precise
semantics and the response HTML structure **must be verified** during connector discovery. The source could not be
fetched reliably during initial assessment. Do not treat the example as a documented API.

### 3. Product principles

1. A club administrator or authorized team manager configures the official source URL once per team and season.
2. Import all available fixtures for that season, not only the next match.
3. Public pages display the next eligible fixture without manual maintenance.
4. Official changes update fixture scheduling data but never overwrite Volley Horizon live scores, statistics or
   editorial content.
5. Source attribution, freshness and sync errors are visible to administrators.
6. A connector is enabled only after checking federation terms, robots guidance, access permissions and whether a
   supported API or feed is available.

### 4. Team creation form — official FFVolley link

During team creation in the Volley Horizon administration website, add an **optional** field under **Official
competition (FFVolley)**:

- **Field label:** `Official FFVolley page URL`
- **Type:** URL input, max 2,048 characters
- **Required:** No; teams without an FFVolley listing must still be creatable.
- **Helper text:** `Paste the official FFVolley calendar or team competition page URL to import fixtures and, when
  available, standings.`
- **Action:** `Verify link` (server-side validation and source preview; never a browser-side scrape).
- **States:** Empty / Checking / Verified / Partially supported / Invalid / Temporarily unavailable.
- **After verification:** Display detected season, competition, pool and team; ask the admin to confirm the team mapping
  before enabling sync.
- **Save behavior:** A valid team can be saved even if the optional link is absent or temporarily unreachable. An
  unverified link is saved as disabled/pending verification and must not trigger public data publication.
- **Edit behavior:** Authorized administrators can add, replace or remove the link later in Team settings > Official
  competition. Changing the link requires re-verification and does not delete existing match reports.
- **Privacy/security:** Only allow approved FFVolley HTTPS domains, reject unsafe redirects and private-network
  destinations, and limit fetching/rate. Avoid exposing internal sync error details to visitors.

**Single-link preference:** The administrator enters **one** official URL. The connector attempts to discover both the
official fixtures and the official standings for the identified competition/pool. If standings cannot be located
reliably, show `Calendar connected; standings unavailable` and do not fabricate rankings or require a second URL in the
default flow. A separate advanced override may be added later if proven necessary.

**Team creation acceptance criteria:**

1. A team can be created without an FFVolley URL.
2. An admin can paste the supplied example FFVolley URL and request verification without blocking team creation.
3. Verified details must be confirmed before the source is bound to the team.
4. Changing or removing the URL does not delete Volley Horizon matches, scores, statistics or media.
5. Public pages never show unverified imported data.
6. When official standings are accessible, display them in Volley Horizon styling, highlighting the mapped team while
   preserving the federation's official order and tie-breaking.

### 5. Roles and permissions

- **Visitor:** See upcoming matches and official source link on public pages.
- **Club administrator / authorized team manager:** Configure, test, enable, disable and manually refresh a team's
  calendar source; review unresolved fixture mappings.
- **Scorer / coach with match-creation permission:** Create or link a Volley Horizon match from an imported fixture.
- **Platform administrator:** Monitor connectors, failures, rate limits and mapping conflicts; disable a connector
  globally.

Enforce authorization in Supabase Row Level Security and server-side Edge Functions. A visitor must not be able to
change synchronization settings.

### 6. Core user journeys

#### 6.1 Configure a team calendar

1. Open Team administration > Official calendar.
2. Select season and paste the official calendar URL.
3. Click **Test connection**.
4. System validates the hostname and URL, fetches the source server-side, parses fixtures and displays a preview
   (competition, season, teams, dates, venues, number of fixtures).
5. Admin confirms team identity and, if necessary, selects the matching team from detected entries.
6. Click **Enable sync**; initial import starts and a status message is shown.
7. The configuration displays last successful sync, next scheduled sync and any errors.

Do not silently bind a calendar to a team based solely on an ambiguous `equipe` parameter.

#### 6.2 Public next-match card

Show on the team's public page, and optionally on the club page per team:

- Home team and away team names and logos where authorized/available.
- Official competition, season, round or matchday when available.
- Local date and start time, with timezone handling.
- Venue and address if provided.
- Home/away indicator for the current team.
- Status badge: Scheduled, Postponed, Cancelled, Time TBC, or Live (if a linked Volley Horizon match is live).
- **Match details** action linking to the Volley Horizon fixture page.
- **Official source** action linking to the federation page.
- **Add to calendar** action generating an ICS event only when sufficient scheduling details are known.

If no future eligible fixture exists, show **No upcoming match scheduled** with a link to the full season calendar. If
synchronization is stale or unavailable, continue showing the last known fixture with a clearly visible last-updated
indication; do not present it as newly verified.

#### 6.3 Full season calendar

Provide chronological fixtures with filters for team, competition, season, home/away and status. Group by month, and
allow access from the next-match card. Completed fixtures can link to a Volley Horizon match report when available.

#### 6.4 Start live scoring from an official fixture

1. Authorized user selects **Start match** on a fixture.
2. System pre-fills teams, scheduled time, competition and venue.
3. User confirms match format and chooses BASIC, FOCUS or ADVANCED entry mode.
4. System creates or reuses a linked Volley Horizon match, using an idempotent transaction to prevent duplicates.
5. Existing Volley Horizon point cancellation and scoring rules remain unchanged.
6. The public fixture links to the live match and later its report, MVP, photos and statistics.

The fixture record and live match record remain distinct. An official scheduling update must not reset an in-progress
or completed match.

### 7. Fixture selection rules

- Define `now` as the current instant and compare UTC timestamps internally; display times in the venue's timezone,
  falling back to `Europe/Paris` for French fixtures if no more precise timezone is known.
- Eligible next-match candidates are linked to the current team, not cancelled, and not definitively completed.
- Prefer a linked **Live** match over a future scheduled fixture while it is in progress.
- Otherwise choose the earliest scheduled start `>= now`, ordered by timestamp then stable fixture ID.
- A postponed fixture without a confirmed new date is shown in a separate alert and must not be presented as the next
  dated fixture.
- A fixture without a confirmed start time may be listed on its match date with **Time TBC**, but must not generate a
  misleading timed calendar event.
- If an unlinked scheduled match's kickoff has passed, mark its operational state **Awaiting result/confirmation** rather
  than automatically declaring it completed; do not keep it indefinitely as the next upcoming match.
- Re-evaluate the card after every successful sync and every linked live-match status change.

### 8. Data model (proposed)

**`official_calendar_sources`**: `id`, `team_id`, `season`, `provider` (`FFVOLLEY_HTML` initially), `source_url`,
`source_host`, `verification_status`, `verified_at`, `external_competition_code`, `external_pool_code`,
`external_team_code`, `enabled`, `sync_interval_hours` (default 6), `last_attempt_at`, `last_success_at`,
`last_error_code`, `created_by`, `created_at`, `updated_at`. Unique active configuration per
`(team_id, season, provider, source_url)`; source URLs are validated and stored server-side.

**`official_fixtures`**: `id`, `source_id`, `external_fixture_id` (nullable), `fixture_fingerprint`, `season`,
`competition_name`, `round_label`, `home_team_external_name`, `away_team_external_name`, `home_team_id` (nullable),
`away_team_id` (nullable), `scheduled_at_utc` (nullable), `local_match_date`, `local_match_time` (nullable), `timezone`,
`venue_name`, `venue_address`, `official_status`, `source_url`, `raw_source_hash`, `last_seen_at`, `created_at`,
`updated_at`. Use `(source_id, external_fixture_id)` as a unique key when a reliable federation ID exists. Otherwise
derive a cautious composite fingerprint and flag potential identity changes for reconciliation; never assume date or
venue is immutable.

**`fixture_match_links`**: `fixture_id`, `volley_horizon_match_id`, `linked_by`, `linked_at`, `link_status`. Require a
unique active link per fixture and protect against accidental linking of two different official fixtures to the same
live match.

**`calendar_sync_runs`**: `id`, `source_id`, `started_at`, `finished_at`, `status`, `http_status`, `fetched_count`,
`inserted_count`, `updated_count`, `unchanged_count`, `warning_count`, `error_code`, `error_summary`. Keep operational
logs without storing unnecessary personal data or unbounded raw HTML.

### 9. Sync pipeline

1. **Scheduler:** Supabase Cron triggers a server-side worker every 6 hours per enabled source, with jitter and global
   concurrency limits.
2. **Validation:** Restrict to explicitly allowlisted HTTPS federation hosts, reject redirects to unapproved hosts, block
   private/reserved IP targets, cap response size and request duration to prevent SSRF and abuse.
3. **Fetch:** Prefer an official documented API/feed if available; otherwise use a tested HTML adapter only when
   permitted. Respect provider rate limits, caching directives and applicable terms.
4. **Parse:** Extract fixtures into a versioned provider-neutral schema. Record parse warnings and reject implausible
   data.
5. **Normalize:** Resolve team identities, timezone, dates, status and venue. Preserve the original source link and raw
   field values needed for audit.
6. **Reconcile:** Upsert idempotently, identify changed dates/venues/statuses, and flag uncertain identities for manual
   review.
7. **Publish:** Update public read models/cache and notify linked-match owners about material scheduling changes.
8. **Observe:** Save sync outcome, timestamps, counts and actionable error codes.

**Missing fixture safety:** A fixture absent from one fetch must not be deleted or automatically cancelled. Require
repeated successful full-source scans and/or an explicit cancellation status before marking it missing; surface
uncertain cases for review.

**Failure handling:** On timeout, blocked access, unexpected HTML or parse failure, preserve last good data, mark the
source stale, retry with exponential backoff and notify admins after repeated failures. Never fabricate fixtures.

### 10. Source-of-truth and conflict policy

| Field                                          | Authority                   | Rule                                                              |
| ---------------------------------------------- | --------------------------- | ----------------------------------------------------------------- |
| Official date/time, venue, round, competition  | Federation                  | Update from confirmed sync; keep change history                   |
| Official cancellation/postponement             | Federation                  | Update fixture state; notify linked match owners                  |
| Team display name/logo on Volley Horizon       | Volley Horizon team profile | Prefer local approved branding while retaining official raw names |
| Live score, events, player statistics          | Volley Horizon              | Never overwrite from calendar sync                                |
| Photos, MVP, reports                           | Volley Horizon              | Never overwrite from calendar sync                                |
| Manually adjusted local fixture data           | Authorized administrator    | Store override separately and display its provenance              |

If a fixture changes after a live match is started, raise a review warning rather than silently changing the live-match
identity.

### 11. Public interface states

- **Scheduled:** Normal next-match card.
- **Live:** Highlight live score and Watch/Follow action when linked tracking exists.
- **Postponed:** Explicit postponed badge; show revised date only if officially confirmed.
- **Cancelled:** Remove from normal next-match selection; retain in calendar with cancelled badge.
- **Unknown time:** Show date and Time TBC.
- **No fixture:** Empty state and full-calendar link.
- **Sync stale:** Show last known data plus last successful update timestamp.

Mobile-first, accessible contrast, keyboard-operable links and readable layouts at 320 px width are required.

### 12. Acceptance criteria

1. Given a valid permitted source, enabling sync imports all recognized season fixtures and stores the source URL and
   sync timestamp.
2. A second sync of unchanged data creates zero duplicate fixtures.
3. An official date or venue change updates the fixture and public card while preserving any linked Volley Horizon
   statistics.
4. A postponed match without a new date is not shown as the next dated match.
5. The next-match card selects the earliest eligible fixture for the correct team, with correct local date/time.
6. A team with no upcoming fixtures sees a useful empty state.
7. A failed fetch leaves the last successful import available and visibly marked stale.
8. A visitor cannot edit sources or trigger unrestricted imports.
9. A scorer can create a BASIC, FOCUS or ADVANCED match from a fixture without creating duplicate linked matches.
10. A completed linked match opens its Volley Horizon report; no official sync overwrites its score, events, MVP or
    media.
11. The official source link remains accessible from fixture details.
12. Parser regression tests use authorized saved fixtures covering normal matches, date changes, postponements,
    cancellations, missing times and malformed HTML.

### 13. Delivery plan

- **Phase 0 — Feasibility gate:** Verify FFVolley terms, official feed/API availability, page accessibility, response
  structure, identifiers, pagination, encoding and update behavior. No production scraping until approved.
- **Phase 1 — MVP:** One FFVolley connector; admin source configuration; full-season import; scheduled 6-hour refresh;
  normalized fixtures; next-match card; season calendar; failure/status UI.
- **Phase 2 — Match integration:** Fixture-to-match link; prefilled BASIC/FOCUS/ADVANCED creation; live state; match
  report; change notifications.
- **Phase 3 — Expansion:** Additional federation/provider adapters, advanced reconciliation, multi-team club calendars,
  subscriptions/ICS and monitoring dashboards.

### Official standings integration (included in v1.1 scope)

- Store a standings snapshot for each verified season/competition/pool with `source_id`, `retrieved_at`,
  `official_position`, `official_team_name`, `team_id` (nullable), `points`, `played`, `won`, `lost`, and any additional
  fields actually supplied by FFVolley.
- Refresh standings on the same default 6-hour schedule, subject to source availability and permission.
- Preserve the **official order**, including tie-breaks; do not recalculate the official standings from Volley Horizon
  live-scoring data.
- Show a mobile-friendly, dark-theme standings panel on the public team page with the mapped team highlighted, source
  attribution and last successful update.
- If the standings source is inaccessible or cannot be associated confidently with the pool, display an
  unavailable/stale state rather than inferred rankings.
- Calendar and standings parsing may require different FFVolley pages, even when the admin entered only one URL;
  discovery must be verified before implementation.

### Public team page layout — preserve existing wall (v1.2)

**Non-negotiable integration constraint:** The Volley Horizon website already implements a visual wall background and
its placement/layout. The existing wall asset, its position, dimensions, responsive behavior, rendering layers, and
established page composition **must remain unchanged**. This feature is an additive integration, not a redesign of the
team page or a replacement of the wall with a dark-blue background, stadium scene, or new hero visual.

**Desktop presentation**

- On the existing team **Volley Live** page, position two components **within the existing wall content area**, using
  the project's existing layout containers and design tokens.
- **Left:** the next-match poster, showing the official fixture's teams, logos where available, date, time and venue;
  link to match details.
- **Right, adjacent:** a compact, visually recognizable **standings board**, designed to resemble a real table/panel
  attached to the wall, without modifying the wall image itself.
- The standings preview shows the competition/pool label, a small table icon, columns for position, team and points,
  and a short selection of official rows around or including the current team when practical. Highlight the current
  team's row. Include a clear **View full standings** affordance.
- The **entire standings board** acts as one accessible link to the full standings page for that season and pool; avoid
  nested clickable links inside the board.
- Use the site's **existing Volley Horizon theme** and typography. Component surfaces and contrast may be adjusted for
  readability against the wall, but the wall background and existing site navigation are not restyled.

**Mobile and responsive behavior**

- Preserve the existing wall's mobile treatment and breakpoints.
- Stack next-match poster first, standings board second when there is insufficient horizontal space; do not crop or
  displace the wall or introduce horizontal scrolling.
- Keep touch targets at least 44 × 44 CSS px and provide visible keyboard focus, descriptive accessible names, and
  sufficient text contrast.

**Empty and error states**

- If no next match is available, use a compact **No upcoming match** placeholder in the poster slot without changing the
  surrounding wall layout.
- If official standings are unavailable, display a non-clickable **Standings unavailable** board with a clear
  source/status indication; do not show invented ranks.
- If data are stale, show the last successful update and do not imply a current federation verification.

**Regression acceptance criteria**

1. Before/after visual regression screenshots confirm the existing wall asset, placement, sizing and responsive
   rendering are unchanged at supported desktop/tablet/mobile widths.
2. Next-match and standings cards appear side by side on desktop, on top of the existing wall content area, with no
   overlap or clipped text.
3. On narrow screens they stack in the prescribed order without horizontal overflow.
4. Clicking anywhere on an available standings board opens the full official-pool standings page; keyboard activation
   works as well.
5. The team's official rank is highlighted without altering the official standings order.
6. No new background or replacement stadium/wall visual is introduced.

### 14. Open implementation decisions

- Does FFVolley provide an authorized API, structured feed or explicit permission for automated HTML retrieval?
- Is a stable match identifier present in the actual source HTML?
- What is the exact meaning of `equipe=6` and how should it map to a Volley Horizon team?
- What statuses and date/time formats does the source use for postponed, cancelled and rescheduled matches?
- Should club public pages show the next match per team or a combined club-wide next-match feed by default?
- What notification channels should be used for official fixture changes?

**Do not block the MVP on Phase 2/3 enhancements.** Resolve the Phase 0 feasibility gate before building the production
connector.
