# UI-COACH-HOME — Coach View: visual home screen

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-HOME` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 1.1 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | None yet. Mockup: `TO_DO/UI-COACH-HOME.png` (concept, illustrative data). |
| Related specs | UI-COACH (shell, tabs), UI-COACH-ROTATIONS, UI-COACH-PLAYERS, UI-COACH-LIVE, UI-COACH-SET-SUMMARY, UI-COACH-CONFIG (order and choice of the pages, draft), UI-COACH-INSIGHTS (attention rules, draft), SYS-DESIGN |

## 1. Purpose

A fast, visual entry point to every Coach View page during a live match, on the iPad. Instead of a text menu or an
icon grid, each page is a thumbnail card that reproduces the recognisable structure and the current state of the page
at a reduced scale. The coach recognises the page, sees where attention may be needed and opens it with one tap.

## 2. Scope

- In scope: home screen layout, thumbnail card component, live refresh of thumbnails, attention states, stable
  positions, loading / empty / unavailable / error states, accessibility, navigation to the Coach View pages.
- Out of scope: redesign of the destination pages; event capture; match report generation; tactical recommendations
  (UI-COACH-INSIGHTS); user-defined dashboards and card order (UI-COACH-CONFIG). No « Advanced Statistics » section.

## 3. Definitions

- Thumbnail card: a simplified, scaled preview of one Coach View page, its title underneath, an optional attention
  marker and an optional one-line status; the whole card is the touch target.
- Attention state: Neutral, Positive, Warning, Critical or Unavailable.
- Pages of the Coach View as built: « Vue coach » (overview), LIVE COURT, « Équipe » (rotations), « Joueurs »,
  « Temps mort », « Fin de set ». Mockup cards not built yet: « Dynamique du match », « Attaque »,
  « Service / Réception ».

## 4. Requirements

### 4.1 Layout and navigation

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-HOME-01` | The home screen shows one thumbnail card per available Coach View page, never a generic icon in place of the preview. | Recognition before reading |
| `UI-COACH-HOME-02` | A compact header shows the « COACH VIEW » label, the match, the set and point scores, the match status when relevant and the existing global controls, without dominating the height. | Product |
| `UI-COACH-HOME-03` | Grid: 3 columns in iPad landscape, 2 in iPad portrait (1 or 2 on narrower widths), constant spacing, vertical scroll allowed, no horizontal scroll; in landscape the first six cards are visible with little or no scroll. | SYS-DESIGN-05; iPad target |
| `UI-COACH-HOME-04` | Card positions never change on their own: live values, alerts and refreshes do not reorder cards. A different order comes only from an explicit configuration (UI-COACH-CONFIG). | Muscle memory |
| `UI-COACH-HOME-05` | One tap anywhere on an enabled card opens its page directly, keeping match, set, score, filters and live context; returning restores the home scroll position and shows data changed meanwhile. | Product |
| `UI-COACH-HOME-06` | Card targets are at least 48 × 48 px, give feedback within 100 ms, ignore an accidental double activation and never depend on hover. | SYS-DESIGN-04 |

### 4.2 Thumbnails

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-HOME-07` | A card shows, top to bottom: optional attention marker, thumbnail, page title (high contrast, at most two lines, never truncated at iPad widths), optional one-line status only when it carries live value (« P4 à surveiller », « Série de 3 points pour A »). | Product |
| `UI-COACH-HOME-08` | A thumbnail keeps the dominant layout, section positions, chart type, hierarchy, semantic colours and current data of its page; miniature text that cannot be read is removed. Priority: layout, main chart or structure, alert, key value, secondary labels. | Recognition |
| `UI-COACH-HOME-09` | Page guidance: overview = KPI structure (side-out, break point, efficiency, trend); rotations = P1–P6 with current, best and weakest; players = compact rows with role colours; match flow = score curve and runs; attack = share and efficiency, side-out vs transition; serve / reception = pressure, aces, errors, reception quality. | Product |
| `UI-COACH-HOME-10` | Every thumbnail frame has the same ratio (close to 16:9) within a layout; a page with another shape adapts inside the frame. | Visual consistency |
| `UI-COACH-HOME-11` | Thumbnails are built from the same match state and the same metric functions as their page (no second calculation, same rounding), with a dedicated preview component rather than a DOM screenshot. | Single source of truth |
| `UI-COACH-HOME-12` | Thumbnails use real match data only; when a value cannot be computed they show an explicit « Pas assez de données » state, never invented bars, curves or percentages. Synthetic values only in an identified demo mode. | No invented value |

### 4.3 Live behaviour and attention

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-HOME-13` | A visible thumbnail refreshes within 500 ms after a confirmed event changes its data (never during an incomplete entry), without moving or resizing the card; rapid updates are batched; rendering never delays capture. | Performance |
| `UI-COACH-HOME-14` | Attention states use the Coach View semantic colours plus a symbol, label or border (never colour alone), one or two presentation means at most, no flashing. | SYS-DESIGN-08 |
| `UI-COACH-HOME-15` | Attention rules rest on configured thresholds with minimum samples, centrally documented (UI-COACH-INSIGHTS, `VolleySetSummary.CONFIG`); an isolated action never raises a strong alert unless the event itself is critical. Examples: rotation side-out under target after enough rallies, run of A, falling reception, low attack efficiency with enough attempts. | Sample rules |

### 4.4 States, accessibility and design

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-HOME-16` | Loading keeps the grid with stable skeletons and visible titles; a page unavailable for the match is disabled with a short reason (position kept); a preview that fails keeps its card and title with a neutral fallback and navigation, and is logged. | Robustness |
| `UI-COACH-HOME-17` | Each card's accessible name is its title, followed by its state and a short summary (« Ouvrir Équipe. Attention : side-out de P4 sous l'objectif. »); focus order follows the visual order; refreshes do not interrupt screen readers; reduced motion is honoured. | WCAG 2.2 |
| `UI-COACH-HOME-18` | The screen follows the Coach View visual language and themes (SYS-DESIGN-09): elevated cards with a subtle border, rounded corners, compact padding, visible pressed and focus states. Avoided: generic icons, decorative screenshots, unreadable tables, long texts, auto-reordering, flashing alerts, empty areas, controls inside thumbnails. | SYS-DESIGN |
| `UI-COACH-HOME-19` | The home screen is interactive within 1 s when the match is already on the device. | Performance |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| New match, no rally | Every card shows its page structure with « Pas assez de données ». |
| Partial first set | Cards with enough sample show values; others show the insufficient-data state. |
| Completed match from the library | Same cards, read only, final values. |
| Rotation of the iPad | 3 ↔ 2 columns, same order. |
| Preview rendering error | Neutral fallback, card still opens its page, failure logged. |

## 6. Data

No new data: reads the Coach View data (UI-COACH-05) and the metric functions of each page. Optional telemetry (home
opened, card opened with its attention state, render failure, navigation time) never alters live behaviour.

## 7. Interface

Each page exposes a thumbnail definition:

```ts
interface CoachViewThumbnailDefinition {
  id: string;            // e.g. 'rotations'
  title: string;         // i18n key
  route: string;         // Coach View tab
  order: number;
  availability: 'available' | 'insufficient' | 'unavailable';
  attentionState: 'neutral' | 'positive' | 'warning' | 'critical' | 'unavailable';
  attentionLabel?: string;
  accessibleSummary: string;
  renderPreview: (context: CoachViewContext) => PreviewModel;
}
```

## 8. Accessibility and language

See `-06`, `-14`, `-17`. Texts in French by default with `coach.*` keys (SYS-I18N).

## 9. Acceptance and traceability

To be written as Playwright tests when implemented (`tests/coach/`).

| Requirement | Verified by |
|---|---|
| `UI-COACH-HOME-01`, `-07`, `-08` | Each available page has a card with its title under a thumbnail of the same structure. |
| `UI-COACH-HOME-03`, `-10` | 3 columns at 1180 × 820, 2 at 820 × 1180, no horizontal scroll at 320, 390, 820, 1180 px. |
| `UI-COACH-HOME-04`, `-13` | After events and alerts, card order and sizes are unchanged; refresh within 500 ms. |
| `UI-COACH-HOME-05`, `-06` | One tap opens the page with its context; back restores the scroll position. |
| `UI-COACH-HOME-11`, `-12` | Every thumbnail value equals its page value; empty match shows the insufficient-data state. |
| `UI-COACH-HOME-14`, `-15` | Warning and critical states carry a symbol or label; thresholds come from the configuration. |
| `UI-COACH-HOME-16` | Forced preview error keeps the card usable. |
| `UI-COACH-HOME-17` | Keyboard-only navigation and accessible names. |
| `UI-COACH-HOME-02`, `-09`, `-18`, `-19` | Manual review against the Coach View themes on iPad. |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | — | Proposed working spec `TO_DO/coach_view_visual_home_screen_spec.md`. |
| 1.1 | 2026-11-29 | Rewritten on the spec template as `UI-COACH-HOME`; acceptance criteria AC-01 to AC-14 become requirements `-01` to `-19`; aligned with the Coach View as built (iPad only, pages and names, themes, P1–P6). |

### Future extensions

User-configurable order and favourites (UI-COACH-CONFIG), role-specific layouts, configurable attention rules, pre-
and post-match variants, long-press quick actions, compact card size, freshness indicators.
