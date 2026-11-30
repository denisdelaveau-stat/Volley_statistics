# UI-COACH-CONFIG — Coach View: configurator « Configurer la vue coach » and configurable tab bar

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-CONFIG` |
| Status | Superseded |
| Version | 2.6 |
| Applies to | VolleyLive v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | `js/coach-config-model.js` (`window.VolleyCoachConfig`: catalogues, recommendation, order, « PLUS » split), `js/coach-config.js` (configurator, tab bar), `css/coach-config.css`, `coach.js` (events), `js/coach-home.js` (entry) |
| Related specs | UI-COACH (shell, tabs), UI-COACH-HOME (entry), UI-COACH-PROFILES (reusable profiles), UI-COACH-INSIGHTS (« Alertes » view), UI-COACH-SET-SUMMARY, UI-COACH-OPP, SYS-DATA |

## 1. Purpose

Let the coach build their own Coach View from their real priorities: tick in a checklist what they want to follow,
give each need an importance, get a proposal of views, include or exclude each one, see the resulting tab order (set
by importance), adjust it and save it on the device, without touching the match data. The coach does not start from
technical screens: they say what matters, VolleyLive proposes the most relevant views.

## 2. Scope

- In scope (phases 1 and 2): entry, five steps, needs checklist, importance, catalogue of views (built and « à
  venir »), recommendation, inclusion and exclusion, automatic and manual tab order, configurable tab bar with
  « PLUS », review with tab-bar previews, one configuration saved on the device, back to the default tab bar.
- Out of scope: several named profiles, system profiles, scopes, profile selector, session changes, per-view
  import / export, restore (UI-COACH-PROFILES); scopes and per-view preferences (UI-COACH-PROFILES-SCOPES, draft);
  insights (UI-COACH-INSIGHTS, UI-COACH-INSIGHTS-ADVANCED).

## 3. Definitions

- Need: a coach concern of the checklist, grouped by category: match overview, rotations, players and positions,
  reception and serve, attack and distribution, tactical decisions, errors and discipline (36 needs).
- Importance: `ESSENTIAL` (3, « ★ Essentiel »), `IMPORTANT` (2, « ● Important », default once ticked), `SECONDARY`
  (1, « ○ Secondaire »). A navigation priority, never to be confused with the insight severities of UI-COACH-INSIGHTS.
- View: a Coach View page of the catalogue. Built (`AVAILABLE`): « Vue coach », LIVE COURT, « Équipe », « Joueurs »,
  « Part & efficacité », « Alertes », « Analyse », « Temps mort » and « Fin de set » (the last two « selon le match »). To come
  (`FUTURE`): Momentum, Réception, Service, Distribution, Depuis un événement, Fautes, Chronologie.
- Default tab bar: « Vue coach », LIVE COURT, « Équipe », « Joueurs », « Temps mort », « Fin de set ».

## 4. Requirements

### 4.1 Configurator

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-CONFIG-01` | « ⚙ Configurer » on the home screen (UI-COACH-HOME) opens the configurator « Configurer la vue coach. » inside the Coach View (not the app Settings), with or without a match; « ‹ Accueil » leaves without saving; saving never touches the match data or interrupts the live computation. | Entry |
| `UI-COACH-CONFIG-02` | Five steps, always reachable: 1 Besoins → 2 Priorités → 3 Vues → 4 Organisation → 5 Validation, with « ‹ Précédent » and « Suivant › ». | Guided, never blocking |
| `UI-COACH-CONFIG-03` | The checklist is grouped by coach concern, one row per need with a checkbox (`role="checkbox"`) and its label; once ticked, the importance buttons appear (text and icon besides colour, changeable in place). Search, filters « Tous », « Sélectionnés », « Sans vue disponible »; per category « n sélectionnés » and « Aucun »; no global « Tout sélectionner ». A need whose views are all to come is marked « vue à venir ». An unticked need never influences the proposal. | Product |
| `UI-COACH-CONFIG-04` | Every view of the catalogue has an id, a label, a status `AVAILABLE` or `FUTURE` and, for « Temps mort » and « Fin de set », an availability rule; a `FUTURE` view is shown « À venir », never included. Each need lists its primary and complementary views. | Catalogue |
| `UI-COACH-CONFIG-05` | Recommendation score of a view = Σ (importance × strength: primary 3, complementary 1) over the ticked needs it covers + 2 when it covers at least two of them − 1 per need it only complements while an available view is primary for it (at most −3). Levels: « Fortement recommandée » from 9, « Recommandée » from 3, otherwise « Disponible »; each card says « couvre n besoin(s) » and lists them with their importance icon. | Explainable |
| `UI-COACH-CONFIG-06` | Step 3 groups the cards « Fortement recommandées », « Recommandées », « Autres vues disponibles », « À venir »; each available card has an « INCLUSE / EXCLUSE » toggle. Recommended views are included by default; the coach can exclude them or include another available view; manual choices stay until « Revenir à la recommandation automatique ». | Coach decides |
| `UI-COACH-CONFIG-07` | Leaving an essential need without any included view shows a non-blocking note « Le besoin « … » n'est plus couvert par aucune vue active. »; from 8 included views, a note says the least important go to « PLUS » on the iPad. | Coverage |
| `UI-COACH-CONFIG-08` | Tabs are ordered by priority = highest covered importance × 100 + recommendation score × 10 + needs covered + 25 for « Vue coach » when the score and the runs needs are ticked; importance always dominates; ties keep the default order. Step 4 shows each tab's priority. | Priority order |
| `UI-COACH-CONFIG-09` | Step 4 moves a tab with « ⇤ Au début », « ← Vers la gauche », « → Vers la droite », « ⇥ À la fin » (44 px buttons with accessible names); once moved the order is manual (« Ordre manuel : VolleyLive ne réordonne plus les onglets. ») and « Réappliquer l'ordre des priorités » returns to the automatic order. | Manual order |
| `UI-COACH-CONFIG-10` | Tab bar: « ⌂ » first, then the configured tabs that can show something for the loaded data (« Temps mort » on the live match, « Fin de set » once a set is completed). From 700 px wide (iPad), tabs that do not fit (100 px each) go to « PLUS ▾ » in the same order; the active tab always stays in the bar, taking the place of the last visible one; a tap outside closes the menu. Below 700 px every tab stays in the bar. | iPad target |
| `UI-COACH-CONFIG-11` | Step 5 shows the needs ticked and their split by importance, the tabs, the excluded views, the essential needs not covered, and the tab bar as it will look in iPad landscape and portrait (with what goes to « PLUS »); no demonstration data is needed. « Enregistrer » saves and returns to the home screen with the new tab bar. | Review |

### 4.2 Saved configuration and runtime

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-CONFIG-21` | The configuration (needs, exclusions, manual inclusions, layout mode, manual order) is saved into a profile of `volleyLive.coachProfiles.v1` (« Enregistrer dans « name » », « Enregistrer comme nouveau profil ») or kept for the session (« Garder pour cette séance »), UI-COACH-PROFILES-05, and read each time the tab bar is built; without one, or when it is unreadable or includes no view, the default tab bar applies. « Revenir à la vue coach par défaut » (step 5) activates the default system profile. | SYS-DATA |
| `UI-COACH-CONFIG-22` | Saving during a match returns to the home screen; computations do not depend on the visible tabs (a hidden view keeps its engine). | Engines independent of views |
| `UI-COACH-CONFIG-24` | Importance (accent, secondary blue, reinforced grey, with ★ ● ○ and words) never looks like an alert severity. | Two notions |
| `UI-COACH-CONFIG-12` to `-20`, `-23`, `-25` | Retired in 2.2: moved to UI-COACH-PROFILES. | Retired |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No need ticked | Steps 2 to 4 say so; saving keeps the default tab bar. |
| Every ticked need only has views to come | Nothing included; the default tab bar applies. |
| Configured « Temps mort » on a replay | Not in the bar (rule); back when the live match is loaded. |
| Unreadable configuration | Default tab bar. |
| Phone width | No « PLUS »: all tabs stay in the bar. |

## 6. Data

`volleyLive.coachView.v1` (local, SYS-DATA): `{ schemaVersion: 1, revision, needs: { needId: "ESSENTIAL" |
"IMPORTANT" | "SECONDARY" }, excluded: [viewId], includedManual: [viewId], layoutMode: "AUTO_PRIORITY" | "MANUAL",
order: [viewId] | null, updatedAt }`. Never stored with a match. Thresholds in `VolleyCoachConfig.CONFIG`.

## 7. Interface

View `C.view = 'config'` (state `C.configDraft`, `C.configStep`, `C.configSearch`, `C.configFilter`); entry
`[data-config-open]`; steps `[data-config-goto]`; needs `[data-config-need]`, importance `[data-config-imp]`,
filters `[data-config-filter]`, search `[data-config-search]`, « Aucun » `[data-config-none]`; views
`[data-config-toggle]`, `[data-config-reset-views]`; order `[data-config-move="id:start|left|right|end"]`,
`[data-config-auto]`; `[data-config-save]`, `[data-config-default]`, `[data-config-cancel]`. Tab bar built by
`renderNav` (`.coach-nav`, `[data-coach-tab]`, « PLUS » `[data-coach-more]`, `.cc-more-menu`). Model:
`VolleyCoachConfig.recommend`, `included`, `order`, `tabPriority`, `uncoveredEssential`, `splitTabs`, `tabsOf`.

## 8. Accessibility and language

Checkboxes and toggles carry `aria-checked` / `aria-pressed`; the current step `aria-current`; move buttons have
names; « PLUS » has `aria-haspopup` and `aria-expanded`, its items `role="menuitem"`; touch targets at least 44 px.
Texts: `coachConfig.*` keys (labels of the catalogue chosen at run time).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-CONFIG-01` to `-03`, `-06`, `-07`, `-09`, `-11`, `-21` | `tests/coach/test_coach_config.py::test_configure_needs_views_order_and_save` |
| `UI-COACH-CONFIG-04`, `-05`, `-08` | `tests/unit/coach-config.test.js` « recommendation: score, covered needs and level of each view », « inclusion and tab order by priority, then manual order », « an essential need left without an included view is reported; needs without any built view are flagged » |
| `UI-COACH-CONFIG-10` | `tests/unit/coach-config.test.js` « tab bar: tabs that fit, the rest in « PLUS », the active tab always visible »; `tests/coach/test_coach_config.py::test_plus_menu_keeps_the_active_tab_visible` |
| `UI-COACH-CONFIG-21`, `-22` | `tests/unit/coach-config.test.js` « fallback: no profile or an unreadable one gives today's tab bar »; `tests/coach/test_coach_config.py::test_configure_needs_views_order_and_save` |
| `UI-COACH-CONFIG-24` | Manual: on the iPad, compare the importance buttons with the attention markers of the home screen |
| `UI-COACH-CONFIG-12` to `-20`, `-23`, `-25` | Retired (UI-COACH-PROFILES) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 2.0 | — | Part II and Part III of the unified Coach Intelligence spec (French). |
| 2.1 | 2026-11-29 | Draft on the spec template in `TO_DO/`. |
| 2.2 | 2026-11-29 | Phases 1 and 2 implemented; moved to `docs/specs/` as Current. One configuration on the device; views not built are listed « À venir »; « PLUS » from 700 px; the profile requirements (-12 to -20, -23, -25) moved to the draft UI-COACH-PROFILES. |
| 2.3 | 2026-11-29 | « Alertes » is an available view (UI-COACH-INSIGHTS-20). |
| 2.4 | 2026-11-29 | `-21`: the configuration is saved into the active profile, a new profile or the session (UI-COACH-PROFILES, built). |
| 2.5 | 2026-11-29 | « Analyse » (`analysis`, UI-COACH-INSIGHTS-ADVANCED-07) is built and replaces the future view « Rally DNA » in the catalogue. |
| 2.6 | 2026-11-29 | Scope and retired requirements updated: profiles and insights are built (UI-COACH-PROFILES, UI-COACH-INSIGHTS, UI-COACH-INSIGHTS-ADVANCED). |
| — | 2026-11-30 | Superseded: removed from the app by Change requests REQ1 and REQ2 (`docs/archive/change-requests/VolleyLive_Change_Requests.md`); moved to `docs/archive/superseded-specs/`. |
