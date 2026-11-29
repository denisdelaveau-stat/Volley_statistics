# UI-REPORTS-GENERATION — Match report generation: interactive HTML and PDF

| Field | Value |
|---|---|
| Spec ID | `UI-REPORTS-GENERATION` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 1.1 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | None yet. As built: `js/index-report.js` (`VolleyReport.build`) and `match-hub.js` exports (UI-REPORTS). |
| Related specs | UI-REPORTS (exports as built), SYS-SUMMARY (match summary JSON, draft), UI-COACH-SET-SUMMARY (shared metrics and lead rules), DOM-STATS, SYS-JSON, SYS-SEC, SYS-PWA |

## 1. Purpose

Turn a finished match (its events) into an interactive HTML report (one self-contained file) and a paginated A4 PDF
report, with identical figures in both, produced from one data model and one template, offline, on the iPad.

## 2. Scope

- In scope: input validation and normalisation, metric computation (shared with the Coach View), the Report Model
  (single source of both renderers), HTML and PDF rendering, pagination, contents, bookmarks, fonts, metadata,
  player-page export, triggers, progress, errors, performance, versioning, security, tests.
- Out of scope: report content and visual design (companion spec « End-of-Match Report » v1.1, not in the
  repository yet: to be added before implementation); capture (UI-CAPTURE); cloud storage, accounts and e-mail
  (SYS-SHARE); season consolidation (UI-REPORTS-SEASON).

## 3. Definitions

- Report Model: the plain, versioned JSON structure built once per generation; the only input of the renderers.
- Metric registry: one declaration per metric (id, label, formula, scopes, minimum sample, format, display below
  sample); nothing appears in a report without a registry entry.
- Scopes: match, set n, player, player × set, rotation.
- Log hash: SHA-256 of the canonical serialisation of the normalised events (keys sorted, no whitespace, UTF-8),
  without the generation time.
- Method A / B: PDF through the browser print engine / through a dedicated PDF engine.

## 4. Requirements

### 4.1 Pipeline and model

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-REPORTS-GENERATION-01` | One pipeline: load and validate → normalise → compute metrics → build the Report Model → render HTML / PDF / player page → finalise (hash, metadata, checks) → deliver (download, share sheet, Match Library). Stages 1–4 run once per generation. | One model, two renderers |
| `UI-REPORTS-GENERATION-02` | Validation: no events → generation unavailable (« Aucun match chargé »), no demo values; older document version migrated in memory, newer refused with the minimum app version; entries missing a required field (set, team, action, status, time) or with an unknown value are excluded and counted; missing score or rotation gives NA where needed. | SYS-JSON |
| `UI-REPORTS-GENERATION-03` | Normalisation: excluded cancelled and undone entries, stable order, rally end / point / cause recomputed by the single attribution function of the match engine (stored values that differ are overwritten and counted), running score rebuilt (rebuilt wins), rotation rebuilt when missing, global and per-player sequence numbers, grouping by set and player. | DOM-MATCH, DOM-ROTATION |
| `UI-REPORTS-GENERATION-04` | Data-quality counters (entries total, used, excluded by reason, missing score, missing rotation, rally ends, rally ends with opponent data) are printed in the appendix. | Transparency |
| `UI-REPORTS-GENERATION-05` | Metrics come from the same functions as the Coach View (`VolleySetSummary`, DOM-STATS), through the registry; counters without data are 0, ratios without denominator or under their sample are NA (grey) with n kept; percentages rounded for display only; cards that do not apply to a position are not rendered. | Same numbers as the Coach View |
| `UI-REPORTS-GENERATION-06` | Up to 5 takeaways (setting) from the lead rules of the end-of-set card applied to the match and, where different, to a set; one sentence of at most 120 characters each, worded as a lead, omitted when the sample is short. | UI-COACH-SET-SUMMARY-21 |
| `UI-REPORTS-GENERATION-07` | The Report Model (`schemaVersion`, `generation {id, timestamp, appVersion, logHash, settingsHash}`, `match`, `dataQuality`, `sections`, `players`, `definitions`) uses a closed list of block types (cardGrid, barChart, stackedBar, table, lineChart, rotationStrip, takeawayList, kpi) implemented by both renderers; `perSet` carries per-set values; `printHints` are read by the PDF only. | Closed contract |
| `UI-REPORTS-GENERATION-08` | For each player, the timeline and the sequential table are one array of entries; footer and summary counters are computed from it, never in a renderer. | Single list |
| `UI-REPORTS-GENERATION-09` | Before rendering, the model passes its invariants: player footer = summary counters; timeline length = table rows; points won + lost = rally ends = sum of set scores; per-set values add up to match values; no NaN, Infinity or undefined. A failure aborts generation with a diagnostic and no file. | No wrong number |
| `UI-REPORTS-GENERATION-10` | Same events, settings and app version give the same model and the same visible content (only the time differs). | Deterministic |

### 4.2 HTML report

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-REPORTS-GENERATION-11` | One `.html` file: styles, interaction script and the escaped Report Model embedded; content rendered statically at generation time, readable without JavaScript, default state equal to the PDF content; one template source for static and re-rendered parts. | Progressive enhancement |
| `UI-REPORTS-GENERATION-12` | Interaction (vanilla JavaScript): Match / Set scope toggle (polite live region), player selector with `#player-12` links, timeline ↔ table link, table filters and sort with totals of the visible rows by the generation function, tooltips from the definitions, theme toggle, collapsible sections, print button, share a player page. | Product |
| `UI-REPORTS-GENERATION-13` | No network request, external URL, remote font or image, `eval` or inline event attribute; no dependency on cookies or storage except the theme; a CSP meta forbids network access; embedded JSON escapes `<`, `>`, `&`, U+2028, U+2029; every user text is escaped. | SYS-SEC |
| `UI-REPORTS-GENERATION-14` | Keyboard operable, visible focus, labelled controls, contrast ≥ 4.5:1, from 320 px to iPad portrait and landscape; at most 3 MB for a 5-set match with every player (target 1.5 MB). | SYS-DESIGN |

### 4.3 PDF report

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-REPORTS-GENERATION-15` | The PDF is a paginated rendering of the same model through a dedicated print document (never a screenshot), behind `PdfRenderer.render(model, options) → Blob`; Method A first, Method B only if a proof of concept on the iPad shows Method A cannot give page numbers, one-tap download and the size budget. | Decision after PoC |
| `UI-REPORTS-GENERATION-16` | A4 portrait (Letter selectable), 12 mm margins, light theme by default, everything expanded (tooltip-only content moves to the appendix), match scope with per-set columns, status colours plus symbols ✓ O ✕ and labels, vector SVG charts, selectable text. | Readable in black and white |
| `UI-REPORTS-GENERATION-17` | Pagination: cover on page 1 only; cards, charts and small tables never split; headings never alone at a page bottom; each player starts a new page; the sequential table may split by rows with its header repeated, set sub-headers kept with their first row, totals kept with at least 2 rows; orphans and widows ≥ 2 lines; appendix on a new page; a block taller than a page splits at a sub-element. | Print quality |
| `UI-REPORTS-GENERATION-18` | Running header « VolleyLive · Rapport de fin de match », teams, date, final score; footer: app version and short log hash on the left, « Page x / y » on the right; no running header on the cover; a clickable contents with page numbers (without numbers if the method cannot resolve them, logged). | Navigation |
| `UI-REPORTS-GENERATION-19` | Bookmarks: cover and contents, team report sections 1–7, players, appendix, when the method supports them; otherwise their absence is reported and the contents links remain. | Navigation |
| `UI-REPORTS-GENERATION-20` | Fonts embedded and subset, with ✓ ✕ ○ □ △ and French accents; metadata title, author VolleyLive, language, creation date, `logHash`, `generationId`, `appVersion`; charts with a text alternative; at most 5 MB and 10 s for a 5-set match on the iPad. | Accessibility, size |

### 4.4 Player page, delivery and errors

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-REPORTS-GENERATION-21` | A single player's section exports alone (HTML interactive or PDF) from `players[i]` of the same model, with the same log hash and generation id, the match context (teams, date, final and set scores) and no other player's individual data. | Privacy |
| `UI-REPORTS-GENERATION-22` | HTML and PDF of one generation share id, log hash and time; before delivery, a parity check compares model values by `data-figure-id`, and the size budget is checked (warning only). | Parity |
| `UI-REPORTS-GENERATION-23` | Triggers: prompt at the end of capture, « Générer le rapport » in the Match Library, re-generation after a correction (always from the events), player page from the report or the library. Progress shows Validation → Calcul → Modèle → HTML → PDF → Contrôle; results offer HTML, PDF, both and the share sheet; formats can be generated alone. | UI-LIBRARY, UI-REPORTS |
| `UI-REPORTS-GENERATION-24` | Errors: unsupported version → message with the minimum version; failed invariant → abort with diagnostic; PDF engine unavailable → HTML still produced with the reason; out of memory or time → message, suggest HTML only, nothing partial delivered as complete; user cancel → no file. A small generation log (stages, durations, warnings) is downloadable. | Fail visible |
| `UI-REPORTS-GENERATION-25` | Heavy work runs in a Web Worker or in chunks; the interface thread is never blocked more than 50 ms; compute and model < 1 s, HTML < 2 s, PDF < 10 s for up to 1 500 entries, 14 players, 5 sets. | Performance |
| `UI-REPORTS-GENERATION-26` | Old documents are migrated in memory and never modified; a renderer refuses a model of a higher major version; an HTML report keeps working with its embedded model; re-generating an old match uses the current registry and says so when definitions changed. | Compatibility |
| `UI-REPORTS-GENERATION-27` | Fully offline, no telemetry; sharing shows a short reminder that the file holds player names and performance data; no credentials, tokens or paths in a report. | SYS-SEC |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match / empty events | Generation unavailable; no demo values. |
| Missing score or rotation | Dependent cells NA; counted in data quality. |
| Player substituted out and back in | Timeline and table keep every entry in order. |
| No opponent entries | Opponent causes NA; counted. |
| Size over budget | File delivered with a warning in the appendix. |

## 6. Data

Reads the match document (SYS-JSON) and the report settings: formats (HTML + PDF), HTML theme (dark), PDF theme
(light), page size (A4), PDF method (auto), language (app language), sections (all), players (all with ≥ 1 action),
minimum sample for % (5, range 3–10), run threshold (3, 2–8), takeaways (5, 3–8), timeline density, data-quality
appendix (on). Writes only the generated files; the settings hash is stored in the generation metadata. File names:
`VolleyLive_Report_<date>_<us>_vs_<them>.html|pdf`, `VolleyLive_Player_<date>_<jersey>_<name>.html|pdf`, characters
`A–Z a–z 0–9 _ -`, spaces as `_`, at most 120 characters.

## 7. Interface

`PdfRenderer.render(reportModel, options) → Blob`; HTML file structure: `<style id="report-css">`,
`<main id="report-root">`, `<script type="application/json" id="report-model">`, `<script id="report-js">`; each
figure carries `data-figure-id`.

## 8. Accessibility and language

See `-12`, `-14`, `-16`, `-20`. Report language follows the app language (`fr` / `en`, SYS-I18N); tagged PDF when
the method supports it.

## 9. Acceptance and traceability

To be written as unit tests (model, invariants, parity) and Playwright tests when implemented. Fixtures: 1-set match,
4-set match, 5-set match with 14 players, missing score / rotation, undone entries, a player substituted out and
back, no opponent entries.

| Requirement | Verified by |
|---|---|
| `UI-REPORTS-GENERATION-01`, `-07`, `-10` | Golden models for fixed fixtures; two generations give identical content. |
| `UI-REPORTS-GENERATION-02` to `-05` | Validation and normalisation on the fixtures; metric parity with the Coach View, metric by metric; NA below samples; no NaN. |
| `UI-REPORTS-GENERATION-06` | Takeaways equal the lead rules on the same scope; at most 5; omitted on short samples. |
| `UI-REPORTS-GENERATION-08`, `-09` | Invariants on every fixture; a corrupted model aborts with no file. |
| `UI-REPORTS-GENERATION-11` to `-14` | The HTML issues zero network request, reads without JavaScript, interactions work, names with `<`, `&`, quotes or `</script>` stay safe. |
| `UI-REPORTS-GENERATION-15` to `-20` | Page size and count, repeated headers, players on new pages, contents links, bookmarks or reported absence, fonts embedded, text extractable; black-and-white print review. |
| `UI-REPORTS-GENERATION-21`, `-22` | Player page alone with the same hash and no other player's data; HTML ↔ PDF parity by figure id. |
| `UI-REPORTS-GENERATION-23`, `-24` | Manual: triggers and progress on iPad; forced failures (version, invariant, no PDF engine, cancel). |
| `UI-REPORTS-GENERATION-25` to `-27` | Size and time budgets on the large fixture on iPad; old document re-generated; offline check. |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | — | Working spec `TO_DO/Match_Report_Generation.md`. |
| 1.1 | 2026-11-29 | Rewritten on the spec template as `UI-REPORTS-GENERATION`; acceptance criteria 1–15 become requirements `-01` to `-27`. Aligned: metrics and takeaways from the Coach View functions and the end-of-set lead rules (the Timeout Card became the end-of-set card), iPad as target device, French interface texts. |

### Open questions

1. PDF method: is Method A enough on the iPad (page numbers, one-tap download, size), or is Method B required?
2. Bookmarks mandatory in v1, or only with Method B?
3. Tagged (accessible) PDF in v1, or later?
4. Generation on the device only (assumed), or also from a desktop build?
5. Report language: the app language only, or a choice per report?
6. Is the generated pair saved in the Match Library with its hash, or only downloaded?
7. Efficiency formula and sample thresholds: defaults of the « End-of-Match Report » spec, or report-specific values?
8. Re-generation of old matches: a note on changed definitions, or the old registry pinned per match?
