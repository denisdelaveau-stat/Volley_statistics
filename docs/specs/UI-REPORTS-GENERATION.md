# UI-REPORTS-GENERATION — Match report generation: interactive HTML and PDF

| Field | Value |
|---|---|
| Spec ID | `UI-REPORTS-GENERATION` |
| Status | Current |
| Version | 1.5 |
| Applies to | Volley Horizon v1.28.0 |
| Last review | 2026-12-27 |
| Source of truth | `js/report-model.js` (`window.VolleyReportModel`: model, metric registry, invariants, SHA-256), `js/report-html.js` (`window.VolleyReportHtml`: HTML document, print style, embedded script, file names), `js/report.js` (`window.VolleyReportBuild`: load, validate, normalise), `match-hub.js` (« Rapports de match » buttons), `index.html` (`#matchReportDialog`) |
| Related specs | UI-REPORTS (dialog and simple exports), a dedicated PDF engine (bookmarks, fonts, worker: not planned, dropped 2026-12-20), UI-COACH-SET-SUMMARY (metrics and lead rules), UI-COACH-OPP (attack efficiency), SYS-SUMMARY (draft), DOM-STATS, SYS-JSON, SYS-SEC |

## 1. Purpose

Turn a match (its events) into an interactive HTML report (one self-contained file) and a paginated A4 PDF report
with identical figures, produced on the device, offline, from one data model with the same numbers as the Coach
View.

## 2. Scope

- In scope: loading, validation and normalisation; metrics from the Coach View functions through a registry; the
  report model, its invariants and its log hash; the HTML report and its interaction; the PDF through the browser
  print engine (Method A); the player page; the entries of « Rapports de match »; errors.
- Out of scope: dedicated PDF engine, bookmarks, embedded fonts and PDF metadata, Web Worker, generation log and
  progress, prompt at the end of capture, report settings screen (not planned); the match
  summary file (SYS-SUMMARY); season consolidation (UI-REPORTS-SEASON); sharing (SYS-SHARE).

## 3. Definitions

- Report model: the plain, versioned structure built once per generation; the only input of the renderer.
- Metric registry: one declaration per indicator (id, label, definition, minimum sample); nothing appears in a report
  without a registry entry.
- Scopes: match, set n, player.
- Log hash: SHA-256 of the canonical serialisation (keys sorted, no whitespace, UTF-8) of the normalised events (set,
  player, action, result, score), without the generation time.
- Method A: PDF through the browser print engine, from the same HTML document.

## 4. Requirements

### 4.1 Pipeline and model

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-REPORTS-GENERATION-01` | One pipeline: load and validate the stored document → normalise into rallies → compute metrics → build the model → check its invariants → render HTML (player page, print / PDF) → deliver (download, print window). The model is built once when « Rapports de match » opens; every format is rendered from it. | One model |
| `UI-REPORTS-GENERATION-02` | Validation: no recorded action → generation unavailable « Aucun match chargé : pas d'action enregistrée. », no demo values; a document the adapter cannot read → « Document de match illisible. » with its reason; older formats are migrated in memory by the statistics adapter (SYS-JSON). | SYS-JSON |
| `UI-REPORTS-GENERATION-03` | Normalisation: the rallies of the Coach View (capture v1: rebuilt from the events by the rotation engine; unified v2.1: the recorded rallies); each rally keeps its server, rotation, cause, reception, attacks and actions, grouped by set. | DOM-MATCH, DOM-ROTATION |
| `UI-REPORTS-GENERATION-04` | Data quality in the appendix: events of the document, events used, excluded (rally not finished; set or action missing), missing score, missing rotation, rallies finished, rallies ended by an opponent action. | Transparency |
| `UI-REPORTS-GENERATION-05` | Indicators by the registry, from the Coach View functions (`VolleySetSummary.build`; efficiency (kills − errors − blocked) / attempts as UI-COACH-OPP): side-out, break point, attack efficiency, kill %, good receptions (level 2, DOM-THRESHOLDS-03), direct errors, longest runs, for the match and each set. A ratio without denominator is NA; under its sample (5) it shows n/d in grey with « petit échantillon »; status colours of the end-of-set card with a symbol (✓ ○ ✕). | Same numbers as the Coach View |
| `UI-REPORTS-GENERATION-06` | Up to 5 takeaways: the lead rules of the end-of-set card on the match, then on each set (« Set n · ») when they say something else; the match rotation lead reads « la rotation la plus faible du match »; none on fewer than 5 rallies. | UI-COACH-SET-SUMMARY-21 |
| `UI-REPORTS-GENERATION-07` | Model (`schemaVersion` 1): `generation {id, timestamp, appVersion, logHash, settingsHash}`, `settings`, `match` (teams, date, sets, sets won, partial), `kpis` (match and per set), `takeaways`, `origins` (points won and lost by cause, match and per set), `rotations` (P1–P6 won, lost, net, side-out, break point), `players`, `events` (substitutions, timeouts), `dataQuality`, `definitions`, `invariants`. | Closed contract |
| `UI-REPORTS-GENERATION-08` | For each player, the timeline and the table are one list of entries (set, rally, score, action, outcome); totals and per-set values are computed from it, never in the renderer; players without any action are left out. | Single list |
| `UI-REPORTS-GENERATION-09` | Invariants before rendering: won + lost = rallies; causes add up to the set scores; rallies finished = rallies; per-set side-out and break point add up to the match; rotations add up to the points won; each player: entries = actions, points = kills + aces + blocks, per set adds up, attack kills = kills; no NaN, Infinity or undefined. A failure aborts with « Rapport non généré : les chiffres ne sont pas cohérents. » and its diagnostic, and no file. | No wrong number |
| `UI-REPORTS-GENERATION-10` | Same events and settings give the same model and the same content; only the generation time and id differ (the id is built from the log hash and the time). | Deterministic |

### 4.2 HTML report

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-REPORTS-GENERATION-11` | One `.html` file: style, script and the escaped model embedded; content rendered at generation, readable without JavaScript, default state = the printed content. Sections: cover (teams, sets won, set scores, date, « match non terminé » when partial, and the MVP block when an MVP was chosen: UI-COACH-MVP-40), contents, 1 Points clés, 2 Indicateurs (cards of the chosen scope and a table by set), 3 Origine des points (bars by cause with a legend and a text alternative), 4 Rotations (strip and table), 5 Joueurs (comparison table), 6 Fiches joueurs, 7 Remplacements et temps morts, Annexe (definitions, data quality, generation). | Progressive enhancement |
| `UI-REPORTS-GENERATION-12` | Interaction (vanilla JavaScript): Match / Set n scope (polite live region), « Aller à un joueur » with `#player-n` links, a timeline dot highlights its table row, position filter and sort of the players table with totals of the visible rows, light / dark theme (remembered), collapsible sections, « Imprimer / PDF ». | Product |
| `UI-REPORTS-GENERATION-13` | No network request, external URL, remote font or image, `eval` or inline event attribute; a CSP meta forbids network access; the embedded JSON escapes `<`, `>`, `&`, U+2028, U+2029; every text from the match is escaped. | SYS-SEC |
| `UI-REPORTS-GENERATION-14` | Keyboard operable, visible focus, labelled controls, controls 44 px high, from 320 px to the iPad; about 60 KB for a two-set match (budget 3 MB). | SYS-DESIGN |

### 4.3 PDF report

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-REPORTS-GENERATION-15` | Method A: « Rapport PDF (impression) » opens the report in a new window on its print dialog (`#print`); when a new window is not allowed, the report is downloaded with « Le rapport a été téléchargé : ouvrez-le puis « Imprimer / PDF ». ». A dedicated PDF engine (Method B) waits for a proof that Method A is not enough on the iPad (UI-REPORTS-GENERATION-NEXT). | Decision |
| `UI-REPORTS-GENERATION-16` | Print: A4 portrait, 12 mm margins, light theme, every section open, match scope with the table by set, status colours plus symbols, vector bars, selectable text. | Readable in black and white |
| `UI-REPORTS-GENERATION-17` | Pagination: cover and contents on page 1; cards, bars, strips and rows never split; headings kept with what follows; each player on a new page; table headers repeated; appendix on a new page; orphans and widows ≥ 2 lines. | Print quality |
| `UI-REPORTS-GENERATION-18` | Running header « Volley Horizon · Rapport de fin de match · teams · date · sets », footer app version and short log hash on the left, « Page x / y » on the right, no header on page 1 — where the print engine supports page margin boxes; otherwise they are absent and the contents links remain. | Navigation |
| `UI-REPORTS-GENERATION-19` | Retired in 1.2: bookmarks moved to UI-REPORTS-GENERATION-NEXT-01. | Retired |
| `UI-REPORTS-GENERATION-20` | Retired in 1.2: embedded fonts, PDF metadata and budgets moved to UI-REPORTS-GENERATION-NEXT-02. | Retired |

### 4.4 Player page, delivery and errors

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-REPORTS-GENERATION-21` | « Fiche joueur » + « Exporter la fiche joueur » exports one player's page alone (HTML, printable) from the same model: same log hash and generation id, match context (teams, date, sets), and no other player's data, in the page or the embedded model. The player sheet of the Coach View exports the same page with « Exporter la fiche », with the line « Sélection personnalisée des indicateurs » under the title when the tiers of the position differ from the default table (UI-PLAYER-CARD-80, -81, -117). | Privacy; UI-PLAYER-CARD |
| `UI-REPORTS-GENERATION-22` | HTML, print and player page of one opening of « Rapports de match » share the generation id, log hash and time; HTML and PDF are the same document, so their figures are identical by construction (`data-figure-id` on each figure). | Parity |
| `UI-REPORTS-GENERATION-23` | Entries in « Rapports de match » (UI-REPORTS): « Rapport de match (HTML interactif) », « Rapport PDF (impression) », « Fiche joueur » and « Exporter la fiche joueur », disabled with the reason when no report can be built; files `VolleyLive_Report_<date>_<us>_vs_<them>.html` and `VolleyLive_Player_<date>_<number>_<name>.html` (characters A–Z a–z 0–9 _ -, at most 120). The prompt at the end of capture moves to UI-REPORTS-GENERATION-NEXT-03. | UI-REPORTS |
| `UI-REPORTS-GENERATION-24` | Errors are visible in the dialog (`#matchReportStatus`): no action, unreadable document, failed invariant, generation unavailable; nothing partial is delivered. The generation log moves to UI-REPORTS-GENERATION-NEXT-03. | Fail visible |
| `UI-REPORTS-GENERATION-25` | Retired in 1.2: worker and time budgets moved to UI-REPORTS-GENERATION-NEXT-04 (generation is synchronous and takes well under a second on a match). | Retired |
| `UI-REPORTS-GENERATION-26` | Old documents are migrated in memory and never modified; a report keeps working with its embedded model; a re-generation always starts from the events with the current registry. | Compatibility |
| `UI-REPORTS-GENERATION-27` | Fully offline, no telemetry; the appendix reminds that the file holds player names and their performance; no credentials, tokens or paths in a report. | SYS-SEC |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No action recorded | Report buttons disabled, « Aucun match chargé : pas d'action enregistrée. ». |
| Match not finished | Report of the rallies played, « match non terminé » on the cover; the pending rally is counted as excluded. |
| Reception never recorded | Good receptions NA; reception columns « — ». |
| No substitution or timeout | « Aucun remplacement ni temps mort enregistré. ». |
| Print window blocked | HTML downloaded with the print instruction. |

## 6. Data

Reads the selected document (`raw` of the library entry: capture v1 or unified v2.1) and the timeouts of the match
(SYS-DATA). Settings: minimum sample 5, takeaways 5 (`VolleyReportModel.SETTINGS`), hashed in the generation. Writes
only the downloaded files; the report theme is remembered by the report page (`volleyLiveReportTheme`).

## 7. Interface

`VolleyReportBuild.build(raw, { appVersion, generatedAt, settings }) → { model } | { error, detail }`,
`VolleyReportBuild.html(model, playerId?)`, `VolleyReportModel.build(input)`, `.check(model)`, `.sha256(text)`,
`VolleyReportHtml.render(model, { t, lang, player })`, `.fileName(model, player, ext)`. Report file: `<style
id="report-css">`, `<main id="report-root">`, `<script type="application/json" id="report-model">`, `<script
id="report-js">`; figures carry `data-figure-id`. Dialog: `#matchReportFull`, `#matchReportPdf`, `#matchReportPlayer`,
`#matchReportPlayerBtn`, `#matchReportStatus`.

## 8. Accessibility and language

See `-12`, `-14`, `-16`. The report follows the app language (`fr` / `en`, `<html lang>`); texts `fullReport.*`,
the end-of-set leads `summary.sug*`, actions `action.*`.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-REPORTS-GENERATION-01` to `-05`, `-07`, `-08` | `tests/unit/report-model.test.js` « the model: scores, same figures as the end-of-set card, invariants, data quality »; `tests/library/test_match_report.py::test_full_report_pdf_and_player_page` |
| `UI-REPORTS-GENERATION-06` | `tests/unit/report-model.test.js` « the model: scores, same figures as the end-of-set card, invariants, data quality »; `tests/library/test_match_report.py::test_full_report_pdf_and_player_page` (5 takeaways) |
| `UI-REPORTS-GENERATION-09` | `tests/unit/report-model.test.js` « a corrupted model fails its invariants » |
| `UI-REPORTS-GENERATION-10` | `tests/unit/report-model.test.js` « SHA-256 of the canonical serialisation », « deterministic: the same events give the same model, only the generation time differs » |
| `UI-REPORTS-GENERATION-11` to `-14`, `-21` | `tests/unit/report-model.test.js` « HTML: self-contained, no network, escaped texts, player page without the other players »; `tests/library/test_match_report.py::test_full_report_pdf_and_player_page` |
| `UI-REPORTS-GENERATION-15` to `-18`, `-22` | `tests/library/test_match_report.py::test_full_report_pdf_and_player_page` (print window); manual: print to PDF on the iPad, black-and-white review |
| `UI-REPORTS-GENERATION-23`, `-24` | `tests/library/test_match_report.py::test_no_action_recorded_disables_the_report`; `tests/library/test_match_library.py::test_selected_match_actions_keep_coach_spectator_and_reports_routes` |
| `UI-REPORTS-GENERATION-26`, `-27` | `tests/unit/report-model.test.js` « HTML: self-contained, no network, escaped texts, player page without the other players » |
| `UI-REPORTS-GENERATION-19`, `-20`, `-25` | Retired (UI-REPORTS-GENERATION-NEXT) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | — | Working spec `docs/archive/superseded-specs/Match_Report_Generation.md`. |
| 1.1 | 2026-11-29 | Rewritten on the spec template as `UI-REPORTS-GENERATION`; acceptance criteria 1–15 become requirements `-01` to `-27`. |
| 1.2 | 2026-11-29 | Phase 1 implemented; moved to `docs/specs/` as Current. Decisions: content defined here (the « End-of-Match Report » companion spec does not exist); PDF by Method A; model fields instead of generic block types; the dedicated PDF engine, bookmarks, fonts and metadata, worker, generation log, progress and the end-of-capture prompt move to UI-REPORTS-GENERATION-NEXT. Open questions answered: Method A first (1), bookmarks later (2), tagged PDF later (3), on the device (4), app language (5), downloaded only (6), Coach View formula and sample 5 (7), current registry on re-generation (8). |
| 1.3 | 2026-12-05 | `-21`: « Exporter la fiche » of the player sheet, with the custom tiers note (`VolleyReportBuild.html` option `note`). |
| 1.4 | 2026-12-10 | Good receptions on three levels (`-05`). |
| 1.5 | 2026-12-27 | Lot C2 review (audit 2026-12-27), against the diff of report-html.js, report.js, report-model.js, match-hub.js and index.html since 2026-12-10: -11, the cover carries the MVP block (UI-COACH-MVP-40, built 2026-12-22); the brand Volley Horizon in the header, footer and file names (VolleyHorizon_Report_…); reports for COMPLET matches only is UI-REPORTS-08. |
