# UI-REPORTS-GENERATION-NEXT — Match report generation: dedicated PDF, bookmarks, fonts, worker and generation log

| Field | Value |
|---|---|
| Spec ID | `UI-REPORTS-GENERATION-NEXT` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 1.0 |
| Applies to | Target, after Volley Foresight v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | None yet. Built today: the HTML report and its print / PDF (UI-REPORTS-GENERATION). |
| Related specs | UI-REPORTS-GENERATION (as built), UI-REPORTS, UI-CAPTURE (end of match), SYS-PWA, SYS-SEC |

## 1. Purpose

The part of the match report generation left after phase 1: a PDF with bookmarks, embedded fonts and metadata, a
generation that never blocks the interface, a visible progress and log, and the report proposed at the end of the
capture.

## 2. Scope

- In scope: dedicated PDF engine (Method B) after a proof of concept on the iPad; bookmarks; fonts, metadata and
  tagged PDF; Web Worker and budgets; progress, generation log, size warning; prompt at the end of capture; report
  settings (sections, players, samples, page size Letter).
- Out of scope: the report content and HTML (UI-REPORTS-GENERATION).

## 3. Definitions

See UI-REPORTS-GENERATION §3. Method B: PDF through a dedicated engine bundled with the app.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-REPORTS-GENERATION-NEXT-01` | Bookmarks: cover and contents, sections 1–7, players, appendix, when the method supports them; otherwise their absence is reported. | Was UI-REPORTS-GENERATION-19 |
| `UI-REPORTS-GENERATION-NEXT-02` | Fonts embedded and subset with ✓ ✕ ○ and French accents; metadata title, author Volley Foresight, language, creation date, `logHash`, `generationId`, `appVersion`; charts with a text alternative; tagged PDF; Letter page size selectable; at most 5 MB and 10 s for a 5-set match on the iPad. Method B only if Method A cannot give page numbers, one-tap download and the size budget on the iPad. | Was UI-REPORTS-GENERATION-15, -16, -20 |
| `UI-REPORTS-GENERATION-NEXT-03` | Prompt « Générer le rapport » at the end of the capture; progress Validation → Calcul → Modèle → HTML → PDF → Contrôle; results offer HTML, PDF, both and the share sheet; a small generation log (stages, durations, warnings) downloadable; a size warning in the appendix; the share sheet shows the privacy reminder. | Was UI-REPORTS-GENERATION-22 to -24, -27 |
| `UI-REPORTS-GENERATION-NEXT-04` | Heavy work in a Web Worker or in chunks; the interface thread never blocked more than 50 ms; compute and model < 1 s, HTML < 2 s, PDF < 10 s for up to 1 500 entries, 14 players, 5 sets; a renderer refuses a model of a higher major version. | Was UI-REPORTS-GENERATION-25, -26 |
| `UI-REPORTS-GENERATION-NEXT-05` | Report settings: sections, players (all with at least one action), minimum sample (3–10), takeaways (3–8), timeline density, data-quality appendix on / off; stored, hashed in the generation. | Was UI-REPORTS-GENERATION §6 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| PDF engine unavailable | HTML still produced with the reason. |
| Out of memory or time | Message, HTML only suggested, nothing partial delivered as complete. |
| User cancel | No file. |

## 6. Data

Report settings in local storage (key to be added to SYS-DATA); generated files only.

## 7. Interface

`PdfRenderer.render(reportModel, options) → Blob` (Method B).

## 8. Accessibility and language

Tagged PDF, text alternatives; same languages as UI-REPORTS-GENERATION.

## 9. Acceptance and traceability

To be written when implemented.

| Requirement | Verified by |
|---|---|
| `UI-REPORTS-GENERATION-NEXT-01` to `-05` | Proof of concept on the iPad; page count, bookmarks, fonts and metadata of the PDF; timings on the large fixture; forced failures. |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-29 | Split from UI-REPORTS-GENERATION 1.1 when its phase 1 was built. |
