# Volley Horizon v1.29.0

Offline-first volleyball capture, coach, spectator, library and reporting application. It is a progressive web app made of classic browser scripts: there is no build step.

## Run locally

```bash
python3 serve_local.py
```

## Structure

- `index.html`: Home, setup, live capture, Match Hub and Match Library, Coach View. `spectator.html`: Spectator View (a shared match, a club link, the followed teams). `admin.html`: administration console (clubs, teams, members). `privacy.html`: privacy notice.
- `js/`: application modules (shared helpers and domain, capture, charts, Coach and Spectator views). Root `*.js` files are page controllers.
- `statistics/`: shared data adapter (validation and conversions) and reference fixtures.
- `vendor/`: the bundled libraries (`supabase/`, `qrcode/`, `vosk/`); `models/`: the French speech model of the voice capture (Vosk, 42 MB, downloaded by the app on demand).
- `supabase/`: the server (database migrations, the `notify-match-start` function, pgTAP tests) and its guides (`supabase/README.md`, `supabase/GUIDE_SUPABASE.md`); `docs/specs/SYS-SERVER.md` describes it.
- `site/`: the marketing site (GitHub Pages).
- `docs/specs/SYS-ARCH.md`: module map, load order and shared contracts; `docs/specs/SYS-DATA.md`: storage. Start there.
- `docs/specs/`: the specifications, one per interface, feature or rule set (FIVB rules: DOM-MATCH, DOM-LINEUP, DOM-ROTATION, DOM-LIBERO, DOM-SUBS), on one template, with numbered requirements traced to the tests; `tests/unit/specs.test.js` checks them. Index and conventions: `docs/specs/README.md`.
- `tests/`: Playwright acceptance suite and approved gate. `tests/unit/` holds the `node:test` unit tests of the pure modules.
- `tools/`: build stamp and version bump, targeted tests, CSS guard, CI helpers.
- `docs/archive/`: release history and superseded specifications. `Backlog/`: requirements not implemented yet.

## Develop and validate

JavaScript tooling (Node.js 20 or later):

```bash
npm ci
npm run lint          # ESLint, no warning allowed
npm run format        # Prettier (JavaScript and CSS; HTML is hand-formatted)
npm run format:check
npm run test:unit     # node:test unit tests (tests/unit)
```

Acceptance gate (Python 3 with `pytest`, `pytest-xdist`, `pytest-timeout`, `playwright` (Chromium), `numpy`, `pillow`, `python-docx` and `jsonschema`):

```bash
bash tests/run_gate.sh
```

With `pytest-xdist` installed the gate runs on every core (about 6 minutes on 4 cores, 17 without it); `pytest-timeout` fails a test that hangs for more than 2 minutes (`pytest.ini`).

CI (`.github/workflows/tests.yml`) runs the syntax check, ESLint, Prettier, the CSS guard, the unit tests and the acceptance gate on every pull request and every push to `main`; the server suite TEST_SYS runs every night (`test-sys-nightly.yml`). Before a push, the hook `.githooks/pre-push` runs the tests related to the change (`tools/targeted_tests.py`). Run `npm run format` before committing JavaScript changes.

Set `CHROMIUM_PATH` to use a specific Chromium binary; otherwise Playwright's bundled Chromium is used. Visual baselines in `tests/visual_baselines/` were captured with Linux Chromium. On other platforms, six pixel comparisons can exceed their thresholds because of font rendering; CI on Linux is the reference.

## Rules for contributors

- Every non-constant value inserted with `innerHTML` goes through `VolleyDom.esc()`, or use `textContent` (`tests/shared/test_html_escaping.py`).
- Storage keys and shared role labels come from `VolleyDomain`. Read stored JSON with `VolleyDomain.readStored()`, which reports corrupted values instead of hiding them.
- User-visible text goes through `VolleyI18n.t()` (or `data-i18n` in HTML), with the French and English texts in `js/i18n/fr.js` and `js/i18n/en.js`. `npm run test:unit` fails if a key is missing in one language.
- Rotation, libero and substitution rules live only in `js/index-rotation.js` and `js/index-substitution-rules.js`, with their unit tests.
- Each new `js/` or `css/` file must be added to `ASSETS` in `sw.js`, or offline use breaks.

## Release

```bash
python tools/bump_version.py 1.29.0   # VERSION, service-worker cache, Home version label, this README
```

The build number (the number of commits) is stamped in `index.html` and `sw.js` by the commit hook (`tools/stamp_build.py`). Release documents: `RELEASE_NOTES.md`, `CHANGELOG.md`; a release is a git tag (`v1.29.0`). Earlier versions are in `docs/archive/release-history/`.
