# SYS-QA — Quality: tests, gate and continuous integration

| Field | Value |
|---|---|
| Spec ID | `SYS-QA` |
| Status | Current |
| Version | 1.20 |
| Applies to | VollEYes v1.30.0 |
| Last review | 2026-12-31 |
| Source of truth | `.github/workflows/tests.yml`, `.github/workflows/test-sys-db.yml`, `.github/workflows/test-sys-nightly.yml`, `tests/run_gate.sh`, `pytest.ini`, `.githooks/pre-push`, `tools/targeted_tests.py`, `tools/check_css.mjs`, `tests/conftest.py`, `tests/support/`, `tests/unit/`, `package.json`, `eslint.config.js`, `.prettierrc.json`, `tools/ci_annotate_failures.py`, `tests/test_sys/` |
| Related specs | SYS-ARCH, SYS-I18N (test language), SYS-SHARE, SYS-SERVER (TEST_SYS), every spec (section 9) |

## 1. Purpose

Defines how VollEYes is verified before a change is accepted: the kinds of tests, how they are organised, what the
continuous integration runs, and what "done" means for a change.

## 2. Scope

- In scope: static checks, unit tests, browser tests, visual baselines, specification checks, CI, release gate.
- Out of scope: what each test verifies (section 9 of each spec).

## 3. Definitions

- Gate: `tests/run_gate.sh`, the whole browser test suite (pytest + Playwright); a release requires it green.
- Targeted tests: `tools/targeted_tests.py`, the tests related to the files a change touches; the pre-push hook runs
  them on the commits being pushed.
- Visual baseline: a reference screenshot (`tests/visual_baselines/`) compared with the current rendering.
- TEST_SYS: the end-to-end suite of `tests/test_sys/`, run against the real Supabase test project with several
  devices (browser contexts) at once; it replaces the manual test plan `Backlog/SYS-MANUAL-TESTS`.

## 4. Requirements

### 4.1 Test organisation

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-QA-01` | Browser tests are organised by screen: `tests/capture/`, `setup/`, `teams/`, `home/`, `library/`, `coach/`, `spectator/`, `admin/` (the console), `shared/`, and `test_sys/` for TEST_SYS (`SYS-QA-15`); a file is named after the feature it tests (`test_<feature>.py`). | Maintainability |
| `SYS-QA-02` | Code shared by tests lives in helper modules, never in a test file: `tests/support/` (`helpers.py` with `page_errors()` and `calls()`, `capture_support.py`, `spectator_support.py`, `capture_v1.py`, `visual.py`, `account_support.py` (the supabase-js stand-in), `setup_support.py` (new match wizard), `coach_support.py` (opening the Coach View), `library_support.py` (fake server of the library, supporters, share links, club kit), `video_support.py`, `admin_support.py` (the console and its fake server), `clubs_support.py` (club fixtures of the public pages)) and `tests/test_sys/sys_support.py` for TEST_SYS. No test file imports another test file or a `conftest.py`, and none changes `sys.path`; `conftest.py` files hold fixtures only. | Maintainability; audit lot E |
| `SYS-QA-03` | Unit tests (`tests/unit/*.test.js`, `node:test`) cover the pure modules (rules, adapter, storage, translations, specifications) in a Node `vm` context without DOM (`load-browser-scripts.js`). | SYS-ARCH-09 |
| `SYS-QA-04` | Each browser test module declares the interface language of its assertions (`UI_LANGUAGE = "en"`; French when omitted; `None` for the language tests); the language is written like the test's own data, never from an init script. | SYS-I18N |
| `SYS-QA-05` | A browser test fails on any page error (`pageerror`) it collects. | Robustness |
| `SYS-QA-06` | Visual baselines are produced and compared on Linux, the CI reference; a different operating system may show font differences that are not regressions. | Determinism |

### 4.2 Continuous integration

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-QA-07` | On every push to `main` and every pull request, the CI runs in order: JavaScript syntax check, ESLint with zero warnings, Prettier check (JavaScript and CSS), the CSS guard (`npm run lint:css`, `tools/check_css.mjs`: no new duplicate selector and no new `!important` per file against `tools/css-baseline.json`, whose counts may only go down), unit tests, and the gate; any failure fails the run. On every pull request and every push to `main`, the workflow `test-sys-db.yml` also applies the missing migrations to the Supabase test project and runs the pgTAP checks (SYS-FACTORY-52). | Quality gate |
| `SYS-QA-08` | Every failing browser test is published as an annotation with its first error lines (`tools/ci_annotate_failures.py`), readable on the run page and through the public check-runs API. | Diagnosability |
| `SYS-QA-09` | The CI uses current runtimes (Node.js 24 LTS, Python 3.12, GitHub actions running on Node 24). | Maintenance |

### 4.3 Definition of done

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-QA-10` | A change is done when lint, Prettier, the unit tests and the gate pass, and the specifications it affects are updated in the same commit (git holds the list and the hashes of the source files: there is no separate manifest). | Process |
| `SYS-QA-11` | Every requirement of every specification is traced to a test or a manual check, every cited test exists, every requirement ID cited exists in its spec, every link leads to a file that exists, the header gives the version and date of the last line of the history, a Current specification has no « Not built » in its traceability, every script and style sheet names existing specs in its header, and every specification follows the template; `tests/unit/specs.test.js` checks it. | Traceability |
| `SYS-QA-12` | A bug fixed gets a test that fails without the fix. | Process |
| `SYS-QA-13` | **One reference match**: the repository holds one match, `statistics/data/match_record_reference.json` (unified JSON v2.1, interface-validation reference: three sets, six rotations, a squad rotation (four outside hitters, both opposites and both middle blockers with enough actions for a readable momentum, 10 actions of a kind being needed for a trend; the other squad members stay « Insuffisant »), scripted arcs that raise the coach alerts; the opponent appears as the capture records it: an attack that scores or a fault that gives us the point (`OPPONENT_ACTION`, `POINT` or `ERROR`), no other opponent contact), and its generated copy `statistics/data/reference-fixture.js`. The tests read it and nothing else (the demonstration match of the library and TEST mode, `match_demo_v4.json`, is a separate file; one test of the library reads it); the Capture v1 format is derived from it on the fly (`tests/support/capture_v1.py`, `tests/unit/capture-v1.js`, kept identical), never stored as a second file. Small hand-built matches inside a test, made for one case, are scenarios, not references. | Maintainability |
| `SYS-QA-14` | **Visual baselines run on Linux only** (`tests/support/visual.py`). On Linux (the CI) a screenshot is compared with its PNG of `tests/visual_baselines/`; a failing one is copied to `tests/_visual_actual/` and the CI publishes that folder as the artifact `visual-actual`; a difference does not stop the test: every screenshot of the test is compared and kept, and the test fails at its end with the list, so one CI run gives every baseline to replace: when the change is wanted, those files become the new baselines. On another operating system the test is skipped (`COMPARE_VISUAL_BASELINES=1` compares anyway); `UPDATE_VISUAL_BASELINES=1` writes the baselines and is refused outside Linux. A baseline is never produced on Windows or macOS. | Determinism; SYS-QA-06 |
| `SYS-QA-15` | **TEST_SYS, the end-to-end suite** (`tests/test_sys/`): the server features (synchronized capture, offline, accounts, share links, club link, supporters, notifications, web administration) are verified against the real Supabase test project, with an iPhone, an iPad and a PC as separate browser contexts that run at the same time. Every run creates its own fictional accounts (`sys-<id>-<name>@example.com`, a new set for every test, a random password kept in memory only) and deletes the matches it made; no password is asked or stored. The only input is the public key (`TEST_SYS_KEY`); the checks that need the database (a fictional platform administrator granted and withdrawn within the test, the notification queue, pgTAP) run only when the person running the suite has set `SUPABASE_DB_URL` in their own terminal, and are skipped otherwise. The launch animation and the layout are checked in Chromium and in WebKit (the engine of Safari). A requirement not built yet is an expected failure (`xfail`, strict) naming its requirement, so the report shows it. Without the key, the suite is skipped and the gate stays green. | Process; SYS-SHARE §9, SYS-SERVER §9 |
| `SYS-QA-16` | **The gate runs in parallel**: with `pytest-xdist` installed (the CI installs it), `tests/run_gate.sh` runs `pytest -n logical`, one worker per logical core (`-n auto` would count only the physical cores). Each worker has its own Chromium and each test its own browser context; the `browser` fixture closes at the end of a test every page and context the test opened. A test therefore shares no state with another and does not depend on their order. Without `pytest-xdist` the gate runs one test after the other, with the same result. | Speed (17 min 28 s → about 6 min on 4 cores) |
| `SYS-QA-17` | **No hidden waits, no silent passes** (`pytest.ini`): a test that runs more than 120 seconds fails (`pytest-timeout`; the slowest test takes about 13 seconds); a marker not declared is an error (`--strict-markers`). A missing baseline fails its test: the visual PNGs (`SYS-QA-14`) and the JSON baselines of the rally matrix and the player card are written only on purpose (`UPDATE_VISUAL_BASELINES=1`, `UPDATE_BASELINES=1`), never by a normal run. | Robustness |
| `SYS-QA-18` | **TEST_SYS every night**: the workflow `test-sys-nightly.yml` runs the whole TEST_SYS suite (`SYS-QA-15`) at 03:00 UTC on the default branch, one test after the other, with the secrets `TEST_SYS_KEY` and `SUPABASE_DB_URL`; without them it says so and stops without failing, with them a skipped check counts as a failure. It shares its concurrency group with the database job (`test-sys-db.yml`, the checks marked `db` on every pull request): one run at a time on the test project. | Server regressions caught without a manual run |
| `SYS-QA-19` | **Targeted tests before a push** (`tools/targeted_tests.py`, run by `.githooks/pre-push` on the commits pushed). For each file changed: a test file runs itself and the test files that import it; `tests/conftest.py` runs the whole suite; a helper module (`tests/support/`, `tests/test_sys/sys_support.py`) runs the files that import it, also through another helper; a script or style sheet runs its unit tests, the test files that name it, the test file named after it in any folder (`sync-capture` → `tests/setup/test_sync_capture.py`), and the tests of its screen folder (only the matching files when there are some; the whole folder for `match-hub` and `runtime-input`, which the whole screen depends on); a page runs the test files that open it; the specifications run `tests/unit/specs.test.js`. The changed scripts get ESLint and Prettier, the changed style sheets the CSS guard and Prettier; the pytest files run in parallel (`SYS-QA-16`). The pre-push hook passes `--quick` (`SYS-FACTORY-42`): of the browser tests it keeps only the files named after the changed file, never a whole folder or the whole suite; a failed test is rerun alone and may sit in a 7-day quarantine (`SYS-FACTORY-41`). The CI still runs everything. | Fast feedback without losing coverage |
| `SYS-QA-20` | **JavaScript coverage measured**: in the CI the Chromium pages of the browser tests record their V8 block coverage (`tests/support/js_coverage.py`, on when `VH_COVERAGE` names a folder); `tools/js_coverage.py` counts the lines of code of each file of the app (comments, blank lines, tests, libraries, i18n dictionaries and the service worker left out; a file no test loads counts at 0 %), writes the total and the ten least covered files in the summary of the run, the full table as the artifact `js-coverage`, and fails the job under the floor set in `.github/workflows/tests.yml`: 90 % (first measure 92.4 % on 2026-12-27; a line counts as run when any of its code ran). | Audit 2026-12-27 lot D |
| `SYS-QA-21` | **CI in parallel**: the job `lint` (syntax, ESLint, Prettier, CSS guard, unit tests, `npm audit`) and three browser shards (`pytest --shard I/3`, whole files kept together, balanced by test count) run at the same time; the job `coverage` merges their JavaScript coverage and applies the 90 % floor; older runs of a pull request are cancelled. | Factory speed |
| `SYS-QA-22` | **Nightly non-regression** (product owner 2026-12-31: « un rapport html complet de tous les tests, les temps d'exécution, par mail, sujet Nightly Non Regression », « et la liste des éventuels problèmes à traiter »): every night at 02:30 UTC `.github/workflows/nightly.yml` runs the jobs of the CI (`tests.yml`) and the database checks (`test-sys-db.yml`) on main; each part keeps its JUnit file and each failure is run again alone; `tools/nightly_report.py` writes one HTML page (verdict, time of each part, problems to handle: real failures, unstable tests, failed jobs, expired quarantines, vulnerable dependencies, tests over 15 s, skipped tests; the 25 slowest; every test with its time) kept 30 days with the run, and `tools/send_report.py` mails it with the subject « Nightly Non Regression ». The addresses and the application password are repository secrets, never in a file. | Product owner |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Visual baseline differs on Windows | Known font difference: the Linux CI decides. |
| Flaky test | Investigated and fixed, never retried until green (see the init-script fix of 2026-11-27). |
| A test checks a short-lived state (a « loading » label, a 5-second refresh) | The test waits for a state, or drives the time itself: Playwright's simulated clock (`page.clock`) for the timed reads of the share and club links, a fake engine the test opens itself for the voice microphone and model. A fixed wait shorter than what a busy machine needs is a flaky test (found by running the gate on 6 workers on 4 cores). The waits of the double-tap guard of the capture (about 500 ms) are real waits: they are the app's own rule. |
| An element animates without end | Paused just before the test clicks it: Playwright clicks only an element that does not move, and still checks that it receives the click. |

## 6. Data

Fixtures: `tests/data/` (Capture v1 reference) and `statistics/data/` (unified v2.1 fixture). Baselines:
`tests/visual_baselines/`.

## 7. Interface

| Command | Runs |
|---|---|
| `npm run lint` | ESLint, zero warnings |
| `npm run format` / `npm run format:check` | Prettier (JavaScript and CSS) |
| `npm run test:unit` | `node --test "tests/unit/*.test.js"` |
| `bash tests/run_gate.sh [pytest options]` | `python -m pytest -q tests -n logical` (in parallel when `pytest-xdist` is installed, `SYS-QA-16`) |
| `python tools/targeted_tests.py [--since REF \| --range A B \| --list]` | The tests related to the changed files (`SYS-QA-19`); the pre-push hook passes `--quick --range` |
| `npm run lint:css` | The CSS guard (`tools/check_css.mjs`; `--update` rewrites `tools/css-baseline.json`) |
| `powershell -ExecutionPolicy Bypass -File tests/test_sys/run.ps1` | TEST_SYS: asks for the public key, then `pytest tests/test_sys` |
| `python tools/wmn_replay.py [--summary] [--config JSON]` | Replays the reference and demonstration matches through What Matters Now and lists the cards per set (tuning of UI-SPECTATOR-16) |

## 8. Accessibility and language

Browser tests check accessibility attributes, touch target sizes and phone layouts per screen (section 9 of each UI
spec).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-QA-01`, `-02` | Manual review of `tests/`; `tests/run_gate.sh` collects every folder; `tests/shared/test_test_imports.py::test_no_test_file_imports_another_test_file_or_a_conftest` |
| `SYS-QA-03` | `tests/unit/court-consistency.test.js` « rotation engine and adapter give the same players on court at every event » (runs browser modules in Node) |
| `SYS-QA-04` | `tests/shared/test_i18n.py::test_french_by_default_and_english_from_settings` (`UI_LANGUAGE = None`); `tests/conftest.py` |
| `SYS-QA-05` | Every browser test asserts `not errors` (for example `tests/capture/test_set_lineup.py::test_cancelling_the_line_up_sheet_keeps_the_finished_set`) |
| `SYS-QA-06` | `tests/spectator/test_ranking.py::test_v1_20_visual_baselines_for_ranking` (CI, Linux) |
| `SYS-QA-07` to `-09` | `.github/workflows/tests.yml` (each run of the CI) |
| `SYS-QA-10` | Manual review of each commit (checklist in `README.md`, contributor rules) |
| `SYS-QA-11` | `tests/unit/specs.test.js` |
| `SYS-QA-13` | `tests/shared/test_unified_json.py::test_fixture_matches_official_v2_1_contract`, `::test_fixture_validates_against_json_schema`; `tests/unit/adapter.test.js` « detects the two supported document formats » (the Capture v1 derived from the reference and the reference itself) |
| `SYS-QA-14` | `tests/spectator/test_live_graph.py::test_update10_visual_baselines_at_three_viewports` (skipped outside Linux; on Linux it compares and saves the failing screenshots); `.github/workflows/tests.yml` (step « Publish the screenshots of the failing visual tests ») |
| `SYS-QA-15` | `tests/test_sys/README.md` (each step of the former manual plan and its test); every run of `tests/test_sys/run.ps1` (2026-12-13: 77 passed, 7 skipped without `SUPABASE_DB_URL`, no expected failure left; SYS-SHARE-02 and -16 are built; 2026-12-21, after audit lot E: 82 passed, the 8 database checks skipped without `SUPABASE_DB_URL` and green in the CI job) |
| `SYS-QA-12` | Manual review (for example `tests/capture/test_chart_data.py` fails when the chart data is not saved) |
| `SYS-QA-16` | `tests/run_gate.sh` and `tests/conftest.py` (fixture `browser`); every run of the CI; 2026-12-21: 14 full runs in parallel on 4 and 6 workers, the same 585 passed and 58 skipped as the run one after the other |
| `SYS-QA-17` | `pytest.ini`; `tests/coach/test_matrix_baseline.py::test_rallye_matrix_matches_the_validated_baseline`, `tests/coach/test_player_card_baseline.py::test_player_blocks_match_the_baseline_in_every_theme` (fail when their baseline is missing) |
| `SYS-QA-18` | `.github/workflows/test-sys-nightly.yml` (each nightly run once on `main`) |
| `SYS-QA-19` | `python tools/targeted_tests.py --list` (manual review of what a change selects); each push (`.githooks/pre-push`) |
| `SYS-QA-20` | `tests/shared/test_js_coverage_tool.py`; each run of the CI (step « JavaScript coverage ») |
| `SYS-QA-21` | `.github/workflows/tests.yml`; `tests/conftest.py` (`--shard`) |
| `SYS-QA-22` | `tests/shared/test_nightly_report.py`; the run of `.github/workflows/nightly.yml` (artifact nightly-report) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-27 | First version; replaces `tests/TEST_PLAN.md` (v1.26.0). |
| 1.1 | 2026-12-08 | One reference match for every test (`SYS-QA-13`); the Capture v1 is derived from it. |
| 1.2 | 2026-12-08 | Visual baselines compared on Linux only, failing screenshots published by the CI (`SYS-QA-14`). |
| 1.3 | 2026-12-08 | The reference records the opponent as the capture does (a scoring attack or a fault, nothing else); the generator drops the other opponent contacts. |
| 1.4 | 2026-12-08 | The PNG baselines of the timeline (1536×1024, 1024×768, 412×915) come from the screenshots of the CI on the reference match (`SYS-QA-14`). |
| 1.5 | 2026-12-08 | The reference is made to demonstrate every feature: outside hitters #3, #6, #8, #12, opposites #9, #16 and middles #10, #15 have a readable momentum (`SYS-QA-13`); scores and opponent data unchanged. |
| 1.6 | 2026-12-09 | The demonstration match `statistics/data/match_demo_v3.json` (library, TEST mode) is distinct from the test reference of `SYS-QA-13`, which the tests alone read. |
| 1.7 | 2026-12-10 | The demonstration match is `statistics/data/match_demo_v4.json` (`SYS-QA-13`). |
| 1.8 | 2026-12-13 | TEST_SYS (`SYS-QA-15`): the manual test plan of the server features becomes an automated end-to-end suite against the test project; the CI installs WebKit too. |
| 1.9 | 2026-12-13 | `SYS-QA-15`: the two expected failures of TEST_SYS (SYS-SHARE-02, -16) are built and their marks removed. |
| 1.10 | 2026-12-13 | `SYS-QA-15`: TEST_SYS covers SYS-SHARE-13 (send a local match once) and -24 (active club, needs `SUPABASE_DB_URL`). |
| 1.11 | 2026-12-16 | `SYS-QA-14`: every screenshot of a visual test is compared before it fails; `tools/wmn_replay.py`. |
| 1.12 | 2026-12-21 | Audit lots C and E: CSS guard in the CI (`SYS-QA-07`); gate in parallel (`SYS-QA-16`); `pytest.ini`, missing baselines fail (`SYS-QA-17`); TEST_SYS every night (`SYS-QA-18`); targeted tests before a push (`SYS-QA-19`); short-lived states checked without a race (§5); `SYS-QA-02` states the test files that still import each other. |
| 1.13 | 2026-12-21 | Audit lot D: the specification checker also refuses a requirement ID that does not exist, a dead link, a module without a valid `Spec:` header, a header that differs from the last line of the history and a « Not built » in a Current specification (`SYS-QA-11`); no source manifest any more, git holds the files and their hashes (`SYS-QA-10`). |
| 1.14 | 2026-12-21 | Audit lot E, the rest: helpers shared by tests moved to helper modules, no test file imports another or a `conftest.py` (`SYS-QA-02`); the targeted tests follow helpers through other helpers (`SYS-QA-19`); the fixed waits of `tests/test_sys/test_supporters.py` become waits on the state of the server or of the page (`wait_until`). |
| 1.15 | 2026-12-22 | Push gate made lighter: `--quick` and the rerun of failed tests alone with a quarantine (`-19`, details in `SYS-FACTORY-41`, `-42`). |
| 1.16 | 2026-12-27 | Lot C review (audit 2026-12-27): admin/ folder in -01; admin_support.py and clubs_support.py in -02; -07 says the database workflow applies the missing migrations and runs pgTAP (SYS-FACTORY-52). |
| 1.17 | 2026-12-27 | Audit lot D: JavaScript coverage of the browser tests measured in the CI with a floor (SYS-QA-20); the WebKit layout check of TEST_SYS measures the spectator page once drawn, not at its load event (nightly failures of 2026-12-24). |
| 1.18 | 2026-12-27 | SYS-QA-20: floor of the JavaScript coverage set at 90 % after the first measure of the CI (92.4 %, 42 627 of 46 149 lines of code). |
| 1.19 | 2026-12-31 | Browser tests of the CI in three parallel shards with cached browsers, coverage merged after them (`-21`). |
| 1.20 | 2026-12-31 | Nightly non-regression run with an HTML report by mail (`-22`). |
