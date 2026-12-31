# SYS-PWA — Offline application, installation and updates

| Field | Value |
|---|---|
| Spec ID | `SYS-PWA` |
| Status | Current |
| Version | 1.12 |
| Applies to | VollEYes v1.30.0 |
| Last review | 2026-12-31 |
| Source of truth | `sw.js`, `manifest.webmanifest`, `spectator.webmanifest`, `js/index-pwa.js`, `icons/`, `VERSION`, `tools/bump_version.py` |
| Related specs | SYS-ARCH (files), SYS-DATA (storage durability), UI-HOME (install hint), SYS-DESIGN (icons), UI-SPECTATOR-19 (installable Spectator View), SYS-SHARE-42 and -49 (notifications) |

## 1. Purpose

Defines how VollEYes works without network once loaded, how it is installed on a phone or tablet Home screen, and
how an installed copy receives a new version.

## 2. Scope

- In scope: service worker cache, web app manifest, icons, install hint, persistent storage, update rule, display of
  push notifications.
- Out of scope: what the application stores (SYS-DATA); who receives a notification and when (SYS-SHARE).

## 3. Definitions

- App shell: the files needed to run the application (`ASSETS` in `sw.js`).
- Installed copy: the application added to the Home screen (standalone display).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-PWA-01` | Served over HTTPS (or `localhost`), both pages, `index.html` and `spectator.html`, register the same service worker (`sw.js`, through `js/index-pwa.js`) that stores the app shell in a cache named `volley-horizon-v<VERSION>-b<build>`. `admin.html` and `privacy.html` are in the app shell but register nothing. Opened from `file://`, the application runs without service worker. | Offline use |
| `SYS-PWA-02` | The app shell list contains every page, script, stylesheet, icon and reference file the application loads; a new file is added to `ASSETS` in the same change. Each file appears once and exists: `Cache.addAll()` rejects the whole install for a duplicate request or a missing file, and then no device can install or update the application. | Offline use |
| `SYS-PWA-03` | Once cached, every GET request is answered from the cache first, then from the network; a successful same-origin answer is added to the cache, except the speech engine and model (`vendor/vosk/`, `models/`), which `js/voice-engine.js` keeps in its own cache; without network, a page request falls back to `index.html`. | Offline use |
| `SYS-PWA-04` | A release changes `VERSION` (`tools/bump_version.py`), hence the cache name; on activation the new service worker deletes every older cache — except the speech model cache `volleylive-voice-model-v1`, kept across versions (UI-CAPTURE-VOICE-15) — and takes control of the open pages (`skipWaiting`, `clients.claim`). Between two releases, a changed `sw.js` reinstalls and refreshes the files of `ASSETS` in the same cache. The install reads every file from the server, bypassing the browser HTTP cache (`cache: "reload"`), so a new version is never installed with files of the previous one. | Updates |
| `SYS-PWA-05` | The manifest declares the name « VollEYes », short name « VollEYes », start URL `./index.html`, standalone display, any orientation, theme `#071a34` and background `#01030a`, and the 192 and 512 px icons. `spectator.html` links its own manifest, `spectator.webmanifest`: name « VollEYes · Spectateur », short name « Horizon », identifier and start URL `./spectator.html`, standalone display, any orientation, theme and background `#0A1628`, the same icons; both pages carry the Apple Home-screen tags (`apple-mobile-web-app-capable`, title « Horizon », `apple-touch-icon.png`). | Installability |
| `SYS-PWA-06` | Icons are square, opaque and borderless; the Home-screen artwork (`apple-touch-icon.png` and the manifest icons) comes from the supplied master `icons/icon-master-v2.png` (2026-12-31, product owner): the original icon (the ball in its gold ring, the gold glow and sparkles) with the ball of the official logo (enlarged four times by Real-ESRGAN) and without the blue strokes that went beyond the circle; the eye icon was tried and dropped the same day, less legible when small (its drawing stays in `images/brand/volleyes-icon-1440.png` and `volleyes-logo-1440.png`). The console, the public site and the headers of the app (match library, Coach View) use the same icon as their mark (`icons/icon-192.png`, rounded corners), and every page (app, Spectator View, console, Connexion, Rejoindre, demande de club, Aide, Confidentialité) shows it in the browser tab and on the iOS home screen (`favicon-32.png`, `apple-touch-icon.png`; product owner, 2026-12-31). | SYS-DESIGN |
| `SYS-PWA-07` | On iPhone and iPad, when the application is not installed, the Home screen shows how to add it to the Home screen. | iOS has no install prompt |
| `SYS-PWA-08` | The application asks the browser for persistent storage so that the recorded matches are not evicted. | Data durability |
| `SYS-PWA-09` | **New version** (audit D5, mock-up B, `js/update-prompt.js`). When a new service worker takes control of a page that already had one, a bubble « Nouvelle version prête · Recharger › » appears near the bottom of the screen, above the bottom bar of the library; a tap reloads the page. It never shows during a capture: it waits until a menu screen (Home, library, Coach View, Settings…) is shown. | Product owner, 2026-12-19 |
| `SYS-PWA-10` | **Notifications.** The service worker shows a received push message as a notification (title, text, the 192 px icon, one notification per match and kind through its tag); a tap opens the Spectator View on that match (`spectator.html#supporter=<match id>`), or Home when the message names no valid match. For release 1.0 no push service is deployed (no sending function, no key): the handlers are in place but no message arrives. | SYS-SHARE-42, -49 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Service worker registration fails | Console warning; the application still runs online. |
| Persistent storage refused | No message; the browser may evict data under storage pressure (iOS: data of a non-installed site may be cleared after a period without use). |
| File listed twice in `ASSETS`, or listed but absent | The install is rejected: the previous version stays (or none on a new device), nothing works offline and no update arrives. The unit test `sw-assets.test.js` fails. (A duplicate went unnoticed from 2026-12-14 to 2026-12-19.) |
| File missing from `ASSETS` | Works online; offline, only if it was fetched once before (runtime caching). The shell test fails. |

## 6. Data

Cache `volley-horizon-v<VERSION>-b<build>` (`VERSION` file and build number); the repository holds `-bdev`, the real build number is stamped at deployment (SYS-FACTORY-51). No match data is stored in the cache.

## 7. Interface

`sw.js` handles `install` (cache `ASSETS`), `activate` (delete older caches), `fetch` (`SYS-PWA-03`), `push` and
`notificationclick` (`SYS-PWA-10`).
`js/index-pwa.js`, loaded by both pages, registers it, shows `#homeInstall` (Home only) and calls `navigator.storage.persist()`.

## 8. Accessibility and language

The install hint is a Home-screen text translated like the others (`home.install*` keys, SYS-I18N).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-PWA-01`, `-02` | `tests/unit/sw-assets.test.js` (each file once, every file present, both pages and manifests precached); `tests/spectator/test_pwa.py::test_spectator_registers_the_worker_and_reopens_offline` (over `http://127.0.0.1`); `tests/capture/test_capture_regressions.py::test_pwa_cache_version_and_shell_assets`; `tests/spectator/test_compact_score_delta.py::test_offline_cache_and_four_visual_baselines`; `tests/teams/test_team_management.py` (Team Management files in the shell) |
| `SYS-PWA-03`, `-04` | Manual: install over HTTPS, go offline, reload (the application opens); release a new `VERSION`, reopen online (the old cache is deleted, new files served) |
| `SYS-PWA-05`, `-06` | `tests/spectator/test_pwa.py::test_the_manifest_opens_the_spectator_view`; `tests/shared/test_icon.py::test_manifest_html_and_service_worker_reference_correct_assets`, `::test_icons_are_full_square_opaque_and_borderless`; `tests/shared/test_pwa_icons.py::test_supplied_artwork_drives_all_pwa_icons`, `::test_every_page_and_header_uses_the_official_icon` |
| `SYS-PWA-07` | Manual: open on iPhone in Safari (hint shown), then from the Home screen (hint hidden) |
| `SYS-PWA-09` | `tests/home/test_update_prompt.py::test_no_bubble_until_a_new_version_is_ready`, `::test_on_home_the_bubble_offers_to_reload`, `::test_never_during_a_capture_then_shown_back_on_a_menu`, `::test_in_the_library_the_bubble_sits_above_the_bottom_bar`; manual: publish a build, keep the app open, the bubble appears |
| `SYS-PWA-08` | Manual: in the browser developer tools, the site storage is « persistent » after the first visit (browser support permitting) |
| `SYS-PWA-10` | `tests/unit/sw-push.test.js`; delivery by a push service: by hand, once it is deployed |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-27 | First version; replaces `docs/archive/superseded-specs/IOS_IMPLEMENTATION_SPEC.md` and `docs/archive/superseded-specs/INSTALL_IPHONE.md` (v1.6.10) and the service worker notes of `docs/archive/superseded-specs/IMPLEMENTATION_SPEC.md`. |
| 1.1 | 2026-11-30 | `-04`: the install bypasses the browser HTTP cache. |
| 1.2 | 2026-11-30 | `-03`, `-04`: the speech engine and model (42 MB) live in their own cache, kept across versions (UI-CAPTURE-VOICE-15). |
| 1.3 | 2026-12-19 | `-05`: the product is « Volley Horizon » (short name « Horizon »), background `#01030a` as shipped; the cache is named `volley-horizon-v<version>-b<build>`; the reference match and its fixture, used by the tests only, are no longer precached. |
| 1.4 | 2026-12-19 | `-09` « Nouvelle version prête » (audit D5, mock-up B chosen by the product owner). |
| 1.5 | 2026-12-19 | `-01`, `-05` the Spectator View registers the service worker and has its own manifest (audit lot A-2); `-02` each file of `ASSETS` once (a duplicate blocked every install since 2026-12-14). |
| 1.6 | 2026-12-21 | Audit lot D: `-10` the service worker shows push notifications (built, no push service deployed for 1.0); `-01` `admin.html` and `privacy.html` are precached without registering the worker. |
| 1.7 | 2026-12-24 | The build number of the cache name is stamped at deployment (the repository holds `-bdev`). |
| 1.8 | 2026-12-27 | Lot C review (audit 2026-12-27): version 1.30.0 and connexion.html, rejoindre.html added to ASSETS, as SYS-PWA-02 asks. No requirement changes. |
| 1.9 | 2026-12-31 | Name and short name « VollEYes » (`-05`); the three files of images/brand/ are precached. |
| 1.10 | 2026-12-31 | Icons: the eye of the official logo replaces the ball (SYS-PWA-06) |
| 1.11 | 2026-12-31 | Icons: the original icon with the ball of the official logo, nothing beyond the circle (SYS-PWA-06) |
| 1.12 | 2026-12-31 | The official icon in the headers of the library and the Coach View, and in the tab of every page (SYS-PWA-06) |
