# SYS-FACTORY — Development factory: skills, subagents and MCP servers

| Field | Value |
|---|---|
| Spec ID | `SYS-FACTORY` |
| Status | Draft |
| Version | 1.22 |
| Applies to | VollEYes v1.29.0 |
| Last review | 2027-01-01 |
| Source of truth | `.claude/skills/`, `.claude/agents/`, `.claude/settings.json`, `.mcp.json`; also: `.githooks/`, `tools/targeted_tests.py`, `tools/quick_check.py`, `tests/quarantine.txt`, `tools/stamp_build.py`, `tests/run_gate.sh` |
| Related specs | `SYS-QA` (tests, gate, CI, targeted tests), `SYS-SEC` (secrets), `SYS-SERVER` (Supabase), `SYS-DESIGN` (before/after of visual changes) |

## 1. Purpose

The product owner and Claude Code build VollEYes with a fixed routine: keyword commands (GO TEST, GO BUILD,
GO SPEC, GO PUSH, GO CLI, GO WEB, TEST_SYS), one branch and one pull request per change, specifications kept in step
with the code, before/after screenshots before any visual change. Today the routine lives in Claude's memory and is
rebuilt in each session (scripts rewritten, rules recalled). This spec turns it into versioned tooling in the
repository, so that every session (and a future contributor) runs the same steps, with less context spent and fewer
omissions: **skills** for the commands, two **subagents** for verbose work, and **MCP servers** for GitHub now and
Supabase after release 1.0.

## 2. Scope

- In scope: the files under `.claude/` and `.mcp.json`, their rules of use, the order of delivery, the security rules
  that apply to them.
- Out of scope: the tests and the CI themselves (`SYS-QA`), the application code. The hooks of git (`.githooks/`) are
  in scope only for what the push gate runs (`-42`).
- Left out for now (decision of 2026-12-21, one developer on one machine): a **plugin** (the files of `.claude/` come
  with `git clone`; to reconsider when a second machine or a contributor arrives); a **Playwright MCP server** (the
  pytest suite and the skill `before-after` already open and photograph the screens); the subagents `ci-doctor` and
  `spec-writer` (the skills `go-cli` and `go-spec` do that work).

## 3. Definitions

| Term | Meaning |
|---|---|
| Skill | A folder `.claude/skills/<name>/` with a `SKILL.md` (front matter `name`, `description`, then instructions) and optional scripts. Called by `/<name>`, or loaded by Claude when its description matches the task. |
| Subagent | A file `.claude/agents/<name>.md` (front matter `name`, `description`, `tools`, `model`, then a system prompt): a separate Claude with its own context, which returns only its report. |
| MCP server | A tool server declared in `.mcp.json` (project) or in the user's settings: GitHub, later Supabase. |
| Keyword command | The words the product owner types: GO TEST, GO BUILD, GO SPEC, GO PUSH, GO CLI, GO WEB, TEST_SYS, GO HOME. |

## 4. Requirements

### 4.1 Common rules

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-FACTORY-01` | Every piece of tooling is a file versioned in the repository (`.claude/`, `.mcp.json`), reviewed in a pull request like code; nothing of the routine depends on Claude's memory alone. Memory keeps only decisions and the state of the work. | Product owner, 2026-12-21 |
| `SYS-FACTORY-02` | No tooling file holds a secret: keys and tokens are read from environment variables (`${VAR}` in `.mcp.json`) set by the product owner on his machine or in GitHub secrets. The TEST_SYS public key is passed to a command for one run and never written to disk; `SUPABASE_DB_URL` is never asked for. | `SYS-SEC`; product owner |
| `SYS-FACTORY-03` | No skill, subagent or MCP tool commits on `main`, merges a pull request or pushes with `--no-verify`; `main` changes only through a pull request the product owner opens and merges. | Branch protection; product owner |
| `SYS-FACTORY-04` | A keyword command does what it names and nothing more: GO TEST tests, GO BUILD commits and pushes, GO SPEC writes specs without a commit; a step that a command does not name is proposed, not done. | Product owner (« changes only on request ») |
| `SYS-FACTORY-05` | Messages to the product owner stay in French and short; the specs and code stay in English (`SYS-I18N` for the app). | Product owner |

### 4.2 Skills (one per keyword command, plus the recurring procedures)

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-FACTORY-10` | `/go-test` runs `tools/targeted_tests.py` on the working tree, then reports in French: counts, each failure with its cause; the full suite only when the selector says so (`js/shared-*`, `tests/conftest.py`). | `SYS-QA-19` |
| `SYS-FACTORY-11` | `/go-build` refuses to run on `main`; stages the work of the current change only, commits with a message in English that ends with the attribution line, pushes (the pre-push hook runs the targeted tests), and reports branch, commit and build. It never waits for the CI. In a separate worktree it links `node_modules` first, so the CSS guard and ESLint can run. | Workflow of 2026-12; incident of 2026-12-21 (build 523) |
| `SYS-FACTORY-12` | `/go-cli` reads the CI runs of the branch through the GitHub API (MCP server of `-30` when present, `ci_status.py` otherwise), and for a failure the failed step and its annotations; it says when no run exists because the CI runs only on pull requests and `main`. | `SYS-QA` |
| `SYS-FACTORY-13` | `/go-spec` updates the specs touched by the change: requirement rows, traceability, header version equal to the last history row, `Last review`; then runs `tests/unit/specs.test.js` and Prettier on `docs/`. No commit. | `SYS-QA-11` |
| `SYS-FACTORY-14` | `/before-after` takes screenshots of the screens touched by a visual change at `main` (worktree) and on the branch, for iPhone 13 (390 × 844), iPad (landscape and portrait) and computer, Nuit theme, Coach View on iPad only; compares them pixel by pixel; puts the changed screens side by side in one private page for the product owner and waits for his choice. Its scripts live in the skill folder, not in the scratchpad. | `SYS-DESIGN`; product owner (mock-ups before build) |
| `SYS-FACTORY-15` | `/test-sys` runs `tests/test_sys` against the test server with the public key given in the command, in parallel, and reports the failures; it says which tests were skipped for lack of `SUPABASE_DB_URL`. | `SYS-QA-18` |
| `SYS-FACTORY-16` | `/audit-lot` starts a lot of `Backlog/AUDIT-PLAN.md`: branch from the up-to-date base, work, then on completion removes the lot from the plan, updates the specs and states what is left. | Rule of 2026-12-20 (Backlog = open work only) |
| `SYS-FACTORY-17` | The keyword skills of the automatic chain (`go-test`, `go-spec`, `go-build`, `go-cli`) and `test-sys` may be loaded by Claude (no `disable-model-invocation`); the product owner can still type them. `audit-lot` starts a lot only on the product owner's request (`disable-model-invocation: true`). The limits that keep commits safe are the branch rule, the pre-push hook and the denied commands (`SYS-FACTORY-03`, `-04`), not the trigger. | `SYS-FACTORY-03`, `-04` |

### 4.3 Subagents

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-FACTORY-20` | `test-runner` (light model, tools: shell and read only) runs a given set of tests and returns only the counts and, for each failure, the test, the assertion and the likely cause; the logs stay out of the main conversation. | Context cost |
| `SYS-FACTORY-23` | `reviewer` (read only) reviews a diff before GO BUILD against the project's rules: HTML escaped (`VolleyDom.esc`), texts in both dictionaries, storage keys in `VolleyDomain.STORAGE`, touch targets of 44 px, text of 11 px or more, no secret, specs touched; it returns findings ranked by severity. | `SYS-SEC`, `SYS-I18N`, `SYS-ARCH-11`, `SYS-DESIGN` |
| `SYS-FACTORY-24` | Two subagents only (`-20`, `-23`); a subagent is started only for work that is long, parallel or verbose (test runs, CI logs, wide reviews); a short task stays in the main session. | Cost |

### 4.4 MCP servers (`.mcp.json`)

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-FACTORY-18` | **Automatic chain** (decided by the product owner on 2026-12-21): at the end of each finished change Claude runs, without a keyword, the targeted tests, the spec update, the commit and the push on the working branch (`go-build`), and watches the CI in the background (`-19`). A visible change waits for the product owner's OK on the before/after page before the push. Opening a pull request, merging, GO WEB and anything on `main` stay on request. | `SYS-FACTORY-03`, `-04`, `-20` |
| `SYS-FACTORY-19` | **CI watched after each push** (decided by the product owner on 2026-12-21): `go-build` starts `ci_status.py <branch> --wait` in the background (one read every 90 s, at most 30 min, a line only when a state changes; exit 0 green, 1 failure, 2 timeout or no run); the work goes on meanwhile. On a failure Claude reproduces it locally; a real fault of the change is fixed and pushed again through the chain (`-18`), a flake is shown to pass alone and left for a rerun (the token cannot rerun a job), a fault that predates the branch is reported only. | `SYS-FACTORY-12`, `-18`, `-30` |
| `SYS-FACTORY-25` | **Public site generated** (release 1.0, decided by the product owner on 2026-12-21): `site/index.html` and `site/en/index.html` are written by `tools/site_gen.py` from one template (`tools/site/template.html`, one tag or text per line, `{{lang}}`, `{{root}}`, `{{key}}`) and the French and English texts (`tools/site/content.json`); never edited by hand. Images and guides are files of `site/img/` and `site/downloads/`. `--check` fails when a committed page differs from its sources; a change of the site or its sources runs `tests/shared/test_site_gen.py` (targeted tests). GO WEB stays on request. | Release 1.0 §6 |
| `SYS-FACTORY-30` | **GitHub**: reads pull requests, CI runs, logs and annotations of `denisdelaveau-stat/Volley_statistics`, and may open a pull request when the product owner asks; remote server `https://api.githubcopilot.com/mcp/` limited to the toolsets `pull_requests`, `actions`, `repos`; its token is fine-grained, limited to this repository (pull requests: read and write; actions, contents, commit statuses: read only; 90 days), held in the user's environment variable `GITHUB_PAT`; the writing tools it does not need (merge, push of files, branches, workflow runs...) are denied in `.claude/settings.json`, and the token could not use them anyway. GO CLI uses it for logs and pull requests; `ci_status.py` uses the same token. | `SYS-FACTORY-02`, `-03` |
| `SYS-FACTORY-31` | **Supabase**, after release 1.0 only: read only (`--read-only`), bound to one project (`--project-ref`), for the logs of the functions and the state of the migrations. Migrations are still applied by the product owner or by the CI, never through the MCP server. | `SYS-SERVER`; `Backlog/RELEASE-1.0.md` §2 |
| `SYS-FACTORY-33` | Each MCP server can be turned off without breaking a skill: the skill falls back to the shell (`ci_status.py`, Python scripts). | Robustness |

### 4.5 Speed of the loop (decided by the product owner on 2026-12-22)

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-FACTORY-40` | **Quick check after each edit**: a `PostToolUse` hook of Claude Code (`.claude/settings.json`, edits and writes) runs `tools/quick_check.py` on the file edited, in a few seconds: ESLint, Prettier and the i18n keys for a script; the CSS guard and Prettier for a stylesheet; the spec rules and Prettier for a spec; ESLint and Prettier for a JavaScript test; Python compilation for a Python test or a tool. A file written from the shell does not start the hook: the push gate (`-42`) catches it. Silent when right; when wrong it prints the failure and exits 2, so Claude fixes it at once instead of at the push. | Reflection on the factory, 2026-12-22 |
| `SYS-FACTORY-41` | **Quarantine of flaky tests**: when tests fail, `tools/targeted_tests.py` reruns each failed test alone. A test that fails alone too is a real failure. A test that passes alone blocks too (« instable probable », to fix or to quarantine), unless it is listed in `tests/quarantine.txt` (node id, date, reason) since 7 days at most: then it is reported and does not block. An entry older than 7 days blocks again. | Pushes of 2026-12-22 (supporter, entry modes) |
| `SYS-FACTORY-42` | **Light push gate**: the pre-push hook runs `tools/targeted_tests.py --quick`: the unit tests and the browser tests whose name carries a word of the changed file, and the text-size floor test (`tests/unit/font-size.test.js`) for any stylesheet; never the whole browser suite (a change of `tests/conftest.py` leaves it to the CI and says so). ESLint and Prettier check the changed files with the scope of the CI (`npm run lint`, `prettier --check .`): the tests and the tools too, `.prettierignore` and unknown types skipped. The CI runs the whole suite and the database tests on the pull request; a red CI is fixed through the chain (`-19`). | Reflection on the factory, 2026-12-22; replaces the 5-6 minute pushes |
| `SYS-FACTORY-43` | **Progress notified**: a long push or test run is followed by the Monitor tool on `.claude/skills/go-build/progress.py <log>`, which prints one line per event: each 25 % of a pytest run, each failed test by name (never a count of characters), each verdict of a rerun alone, the result. Claude relays each line to the product owner in one short French line. | Rule « progress reported regularly » |
| `SYS-FACTORY-45` | **Progress board, always up to date** (decided by the product owner on 2026-12-22, variant A): `tools/progress_board.py` keeps the tasks of the session (`.claude/progress/tasks.json`, local) and rewrites `AVANCEMENT.md` at the root (local, not versioned) every minute: one row per task with its state (à faire, en cours, bloqué with the reason, échec; a finished task leaves the board, product owner 2026-12-22), a progress bar and percent, the time elapsed and the time left, then the total time left. A run with a log (push, tests) takes its percent from the log, time left = elapsed × (100 − p) / p, and closes itself at the end of the log; a task without a log is measured against its estimate and shows « dépassé » past it. A `SessionStart` hook starts one detached watcher per machine (stops after 6 hours without a running task). Claude adds the tasks of each request with an estimate, starts and closes them as the work goes; the product owner keeps the file open in the Markdown preview of VS Code. | Product owner, 2026-12-22 (« toujours savoir où on en est ») |
| `SYS-FACTORY-46` | **Estimates corrected by measure** (product owner, 2026-12-22: « les estimations semblent beaucoup trop longues »): when a task measured against its estimate is done, its actual time is kept with the estimate (`.claude/progress/history.json`, local, across sessions); the board multiplies every estimate by the median ratio actual / estimate of the last 10 such tasks (between 0.2 and 2 since 2026-12-22, product owner: « tu es complètement à côté sur les durées estimées »; the CI runs, ids `ci_…`, are not counted), and before 3 tasks are measured by the prior 1. The board says which factor it applies. A task started again while running keeps its start time. | Product owner, 2026-12-22 |
| `SYS-FACTORY-47` | **Estimates re-evaluated as the work goes** (product owner, 2026-12-22: « les temps estimés doivent être réévalués au cours du temps pour vérifier qu'ils sont cohérents »): every minute the board computes the time left again. At each step of a task Claude declares the progress reached (`progress ID PCT`); the time left is then elapsed × (100 − p) / p. A task past its corrected estimate gets a quarter of its elapsed time more (at least 2 min), marked « réestimé », never « 0 » nor « dépassé ». A running task without news for 20 min is marked « à vérifier ». A finished task no longer shows the reason it was blocked; a task replaced by another row is removed at once, so the total never counts the same work twice. | Product owner, 2026-12-22 |
| `SYS-FACTORY-48` | **Usage of the plan in the status line** (product owner, 2026-12-22: « dans la page avancement je veux voir en haut /usage », then « enlève usage de la page avancement »): Claude Code gives the use of its limits only to the status line command (`statusLine` in `.claude/settings.json`), on its standard input: `rate_limits.five_hour` and `rate_limits.seven_day`, each with `used_percentage` and `resets_at`. `progress_board.py statusline` prints « Usage : crédits Claude, session (5 h) X % consommés (reset HH:MM) · semaine Y % consommés (reset JJ/MM HH:MM) » as the status line, or « pas encore relevé » when Claude Code gave nothing; a window that is missing is left out. `AVANCEMENT.md` does not show it. | Product owner, 2026-12-22 |
| `SYS-FACTORY-49` | **Rule: the board is up to date at all times** (product owner, 2026-12-22: « la page avancement doit être à jour en permanence, écris-le comme règle de la software factory »). Every request gets its rows (`add`/`start` with an estimate) before the work starts, including mock-ups, server work and fixes, not only pushes; each step is declared (`progress`); each row is closed when its work ends (`done`, `block` with the reason, `remove` when another row replaces it). A `UserPromptSubmit` hook (`progress_board.py remind`) puts the state of the board in Claude's context at each message: tasks running and to do, and the minutes since the last update. A step declared in the first minute does not set the time left to 0: the estimate holds until a minute has passed. | Product owner, 2026-12-22 |
| `SYS-FACTORY-50` | **The clock of a task survives a block** (product owner, 2026-12-22: « les temps c'est n'importe quoi »: P3 showed 2 min worked after more than an hour, and the correction factor had fallen to ×0.10). `block` keeps the time of the current run in `spent`; `start` after it opens a new run; the time worked shown on the board and recorded at `done` is `spent` plus the current run. The history polluted by the reset clocks was cleared on 2026-12-22. Under 10 minutes worked, the pace is not measured yet: after a declared progress the time left is the share of the corrected estimate still to do (« reste 37 min ? » then « 0 min » for a mock-up nearly done). | Product owner, 2026-12-22 |
| `SYS-FACTORY-51` | **Build number stamped at deployment** (product owner, 2026-12-24, after the merge conflicts on `index.html` and `sw.js`). A commit no longer stamps anything (no pre-commit hook): the files of the repository carry the neutral build « dev » (`Version <v> · build dev`, cache `volley-horizon-v<v>-bdev`), so two branches never touch the same lines. The workflow `.github/workflows/pages.yml` publishes on GitHub Pages after each push to `main` only the public folders built by `tools/build_public.py` (the application at the root, the site under `site/`; no docs, tests or tools, checked by the workflow), with `tools/stamp_build.py --ci <number of commits of main>` applied to the copy it publishes: the label of Settings shows the real build and the cache name changes at each deployment, so installed phones update. Prerequisite, once: Settings > Pages > Source = « GitHub Actions ». | Conflicts of 2026-12-21 to 2026-12-24 |
| `SYS-FACTORY-44` | **Work in parallel**: while a push, a test run or screenshots run in the background, Claude goes on with work that does not touch the working tree; the before and after screenshots run at the same time; a wide diff is reviewed by `reviewer` while the tests run; a long or verbose run goes to `test-runner`. A short task stays in the main session (`-24`). | Reflection on the factory, 2026-12-22 |
| `SYS-FACTORY-52` | **The CI applies the migrations to the TEST project** (lot A of the audit, 2026-12-27). Before its checks, the job « TEST_SYS database » runs `node supabase/apply-remote.mjs --yes --baseline` on the TEST project: each missing migration is applied in its own transaction; those up to the number of `supabase/applied-baseline.txt` (048), applied by hand in the SQL editor, are only recorded. The product owner applies nothing on the TEST project any more; production stays by hand. | Product owner |
| `SYS-FACTORY-53` | **One command for a spec** (lot A, 2026-12-27). `tools/spec_bump.py <SPEC> "<change>"` sets the next version, adds the history row at the end of the table and sets « Last review » to today; `--req` and `--trace` (repeatable) add requirements and their traceability rows after the last of their kind; `--dry-run` writes nothing. go-spec uses it instead of hand edits. | Product owner |
| `SYS-FACTORY-54` | **One command after a merge** (lot A, 2026-12-27). `tools/after_merge.py [branch]` fetches, puts the local `main` on `origin/main` (fast-forward only) and deletes the branch locally and on GitHub only when `origin/main` contains it; never touches `main` on GitHub, never forces. | Product owner |
| `SYS-FACTORY-55` | **Skill `migration`** (lot A, 2026-12-27). Numbering, writing from the newest definitions, rights first, pgTAP per rule and refusal, specs with `spec_bump.py`, application to the TEST project by the CI (`-52`), production by hand after the merge. | Product owner |
| `SYS-FACTORY-56` | **Console captures in before-after** (lot A, 2026-12-27). `shots.py --only console` captures every page of the club console, the sheet of a match and the invitation window, in light and dark, on the in-memory data `CONSOLE_STUBS`: no capture script written by hand for a change of the console. | Product owner |
| `SYS-FACTORY-57` | **Spec freshness** (lot C of the audit of 2026-12-27). `tools/spec_freshness.py` reads the `Source of truth` of each spec and lists the specs whose sources really changed after their `Last review` (build stamps, blanks and line endings left out), with the commits since. With `--since REF` it lists the specs whose sources the branch changed and that the branch did not touch: the pre-push hook prints it as a reminder, never a stop, and the go-spec skill starts from it. A spec is marked reviewed only after the diff of its sources was read. | Audit of 2026-12-27, lot C |
| `SYS-FACTORY-58` | The CI installs the Playwright browsers and their system libraries with tools/ci_install_browsers.sh: each try is cut after a time limit (120 s for the libraries alone, 300 s with the browsers) and started again up to 3 times, the apt locks left by a cut try are cleared, and the man-db index is not rebuilt; the step itself stops after 12 minutes. A hang of apt on a slow mirror no longer holds a share for the whole job timeout. | tests.yml, test-sys-db.yml, test-sys-nightly.yml |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| `/go-build` on `main` | Refused with the reason; proposes a branch name. |
| Pre-push hook fails | `/go-build` stops, reports the failing test in French, never retries with `--no-verify`. A flaky test is fixed or quarantined (`-41`). |
| Quick check fails after an edit | Claude reads the message of the hook and fixes the file before going on (`-40`). |
| `tests/quarantine.txt` entry older than 7 days | The test blocks the push again until it is fixed and removed from the file (`-41`). |
| Worktree without `node_modules` | `/go-build` links the repository's `node_modules` before pushing (`SYS-FACTORY-11`). |
| GitHub MCP server missing or token expired | `/go-cli` uses `ci_status.py` on the public API (`SYS-FACTORY-33`). |
| TEST_SYS key not given | `/test-sys` stops and asks for it; it never reads it from a file. |
| A skill and memory disagree | The skill wins; the memory entry is corrected. |

## 6. Data

No application data. The tooling reads the repository, the GitHub API and, read only, the Supabase test project.
Secrets: environment variables only (`SYS-FACTORY-02`). Screenshots of `/before-after` go to the scratchpad and the
private comparison page, never to the repository.

## 7. Interface

| Path | Content |
|---|---|
| `.claude/skills/go-test/`, `go-build/`, `go-cli/`, `go-spec/`, `before-after/`, `test-sys/`, `audit-lot/` | `SKILL.md` and the skill's scripts (for example `before-after/shots.py`, `compare.py`, `page.py`) |
| `.claude/agents/test-runner.md`, `reviewer.md` | One subagent each |
| `.mcp.json` | `github` (HTTP, header `Authorization: Bearer ${GITHUB_PAT}`, toolsets `pull_requests,actions,repos`); `supabase` (read only) after release 1.0 |
| `tools/quick_check.py` | The quick check of one edited file (`-40`); as a hook it reads the JSON of the tool call on its input |
| `tests/quarantine.txt` | One flaky test per line: `node-id  YYYY-MM-DD  reason` (`-41`) |
| `tools/progress_board.py`, `AVANCEMENT.md` | The progress board (`-45`): `add`, `start`, `done`, `block`, `remove`, `clear`, `render`, `watch`, `daemon`; the board itself is local |
| `.claude/skills/go-build/progress.py` | Progress lines of a push log for the Monitor tool (`-43`) |
| `.claude/settings.json` | `hooks.PostToolUse` (`Edit|Write|MultiEdit` → `quick_check.py`, `-40`); `hooks.SessionStart` (`progress_board.py daemon`, `-45`); `enabledMcpjsonServers: [github]`; permissions: allow the reading tools of the GitHub server and `ci_status.py`; ask before creating or changing a pull request; deny merge, push of files, branch and repository creation, workflow runs, `git push origin main`, `git push --no-verify` |

## 8. Accessibility and language

Reports to the product owner: French, short, one status line at least every two minutes during long runs. Files of
the tooling (skills, agents, comments): English, like the code.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-FACTORY-01`, `-02` | Manual: review of the pull request of each slice; `git grep` finds no key (`sb_publishable_`, `ghp_`, `github_pat_`, `sbp_`) under `.claude/` and in `.mcp.json` |
| `SYS-FACTORY-03`, `-17` | Manual: `/go-build` on `main` is refused; the permissions of `.claude/settings.json` deny a push to `main` and `--no-verify` |
| `SYS-FACTORY-18` | Manual: one change carried to the end without a keyword: the targeted tests, the spec update, the commit and the push follow on their own; a visible change stops on the before/after page |
| `SYS-FACTORY-19` | Manual: after a push the watcher ends on its own with the CI result; `ci_status.py <sha> --wait` on a finished commit returns at once with exit 0 |
| `SYS-FACTORY-25` | `tests/shared/test_site_gen.py` (the pages are what the generator gives; every local file the pages link exists) |
| `SYS-FACTORY-04`, `-05` | Manual: one run of each keyword command, its steps compared with the requirement |
| `SYS-FACTORY-10` to `-16` | Manual: one real use of each skill on a lot of work (for example the next audit or release item), result noted in the pull request |
| `SYS-FACTORY-20`, `-23`, `-24` | Manual: one run of each subagent; the main conversation receives the report only |
| `SYS-FACTORY-40` to `-43` | `tests/shared/test_factory_tools.py` (checks chosen by kind of file, the hook silent or exit 2, the quarantine verdicts, the quick gate smaller than the full selection, the progress lines count failed tests); manual: one push followed to the end by its notifications |
| `SYS-FACTORY-45` | `tests/shared/test_factory_tools.py` (rows, states, percent and time left from a log or an estimate, « dépassé », closing from the log, total); manual: the board open in VS Code follows a push minute by minute |
| `SYS-FACTORY-46` | `tests/shared/test_factory_tools.py::test_the_estimates_are_corrected_by_the_measured_ratio_of_finished_tasks` (prior, median, clamp, start kept, time recorded) |
| `SYS-FACTORY-47` | `tests/shared/test_factory_tools.py::test_the_time_left_is_estimated_again_as_the_work_goes` (on track, re-estimated past the estimate, declared progress, « à vérifier », old reason gone) |
| `SYS-FACTORY-48` | `tests/shared/test_factory_tools.py::test_the_status_line_prints_the_usage_of_the_plan_and_the_board_does_not` (nothing read, both windows, one window, nothing on the board) |
| `SYS-FACTORY-49` | `tests/shared/test_factory_tools.py::test_the_board_reminds_claude_of_its_state_at_each_message` (empty board, running and to do with the minutes since the last update, no « 0 min » in the first minute, hook configured) |
| `SYS-FACTORY-50` | `tests/shared/test_factory_tools.py::test_a_block_keeps_the_time_already_worked` |
| `SYS-FACTORY-51` | `tests/shared/test_stamp_build.py` (the repository keeps « dev », the tool stamps a copy and refuses a bad build, the workflow stamps what it publishes); `tests/home/test_home.py` (the label) |
| `SYS-FACTORY-44` | Manual: during a push the next task goes on; before and after screenshots taken at the same time |
| `SYS-FACTORY-30`, `-31`, `-33` | Manual: `/mcp` lists the servers connected; GO CLI works with the GitHub server off (fallback); a write attempt through the Supabase server is refused |
| `SYS-FACTORY-52` | `.github/workflows/test-sys-db.yml`; Manual: the first pull request with a migration 049 shows « Applied 049_… » in the job log |
| `SYS-FACTORY-53` | `tests/shared/test_spec_bump.py` |
| `SYS-FACTORY-54` | Manual: used after the merge of the pull request of lot A |
| `SYS-FACTORY-55` | Manual: `.claude/skills/migration/SKILL.md`, followed for the next migration |
| `SYS-FACTORY-56` | Manual: `python .claude/skills/before-after/shots.py . <out> --only console` (40 captures, 2026-12-27) |
| `SYS-FACTORY-57` | `tests/shared/test_spec_freshness.py`; Manual: the reminder printed by `.githooks/pre-push` |
| `SYS-FACTORY-58` | The CI run of the branch (GO CLI): step « Install the browsers » of each share |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-21 | First version (draft), scope reduced by the product owner the same day: skills for the keyword commands and the recurring procedures, two subagents (`test-runner`, `reviewer`), the GitHub MCP server now and Supabase (read only) after release 1.0; no plugin and no Playwright MCP server for now. Delivery in slices F1 (skills `go-build`, `go-cli`, `before-after` and the documentation `docs/factory/`), F2 (GitHub MCP server), F3 (subagents and the other skills), F4 (Supabase MCP server, after 1.0). |
| 1.1 | 2026-12-21 | Slice F2: GitHub MCP server in `.mcp.json` (remote, toolsets limited, token `GITHUB_PAT`) and `.claude/settings.json` (writing tools denied); `ci_status.py` uses the same token (`-30`, section 7). |
| 1.2 | 2026-12-21 | `go-cli` is read only and no longer carries `disable-model-invocation`: « GO CLI » typed as plain text runs it (`-17`). |
| 1.3 | 2026-12-21 | Automatic chain: tests, specs, commit and push at the end of each change without a GO keyword; `go-build` loadable by Claude; stop for the before/after of a visible change (`-17`, `-18`). |
| 1.4 | 2026-12-21 | Slice F3: skills `go-test`, `go-spec`, `test-sys`, `audit-lot` and subagents `test-runner` (model haiku), `reviewer` (read only) in `.claude/skills/` and `.claude/agents/` (`-10`, `-13`, `-15`, `-16`, `-17`, `-20`, `-23`). |
| 1.5 | 2026-12-21 | CI watched in the background after each push (`ci_status.py --wait`), failures fixed and pushed again (`-18`, `-19`); `go-build` §5, `go-cli` step 3. |
| 1.6 | 2026-12-21 | Public site generator rewritten from the current site (`-25`); the three images of « Comment ça marche » are files; the guides of `site/downloads/` renamed Volley Horizon (the links were broken). |
| 1.7 | 2026-12-22 | Speed of the loop (§4.5): quick check after each edit (`-40`), quarantine of flaky tests (`-41`), light push gate `--quick` (`-42`), progress notified through the Monitor tool (`-43`), work in parallel (`-44`). Pre-push hook and skills `go-build`, `before-after` updated. |
| 1.8 | 2026-12-22 | Progress board `AVANCEMENT.md` rewritten every minute, with time left (`-45`); `SessionStart` hook. |
| 1.9 | 2026-12-22 | Estimates corrected by the measured ratio of finished tasks (`-46`); a running task keeps its start. |
| 1.10 | 2026-12-22 | Time left re-evaluated as the work goes: declared progress, re-estimation past the estimate, stale tasks flagged (`-47`). |
| 1.11 | 2026-12-22 | Usage of the plan (session and week) at the top of the progress board, read by the status line (`-48`). |
| 1.12 | 2026-12-22 | Rule: the board up to date at all times, reminder at each message (`-49`). |
| 1.13 | 2026-12-22 | A finished task leaves the board; the usage of the plan is shown in the status line only, no longer on the board (`-45`, `-48`). |
| 1.14 | 2026-12-22 | A block keeps the time worked (`-50`); correction factor between 0.5 and 2, prior 1 (`-46`). |
| 1.15 | 2026-12-22 | Correction factor floor lowered to 0.2 (`-46`); the push gate runs the text-size test for any stylesheet (`-42`). |
| 1.16 | 2026-12-24 | Build number stamped at deployment by the Pages workflow, no pre-commit stamp (`-51`); `-11` no longer reads a build. |
| 1.17 | 2026-12-25 | The push gate lints and formats the changed tests and tools as the CI does (`-42`); ESLint on a JavaScript test after each edit (`-40`). |
| 1.18 | 2026-12-27 | Lot A of the audit of 2026-12-27: the CI applies the migrations to the TEST project (`-52`), `tools/spec_bump.py` (`-53`), `tools/after_merge.py` (`-54`), skill `migration` (`-55`), console captures in before-after (`-56`). |
| 1.19 | 2026-12-27 | SYS-FACTORY-57: tools/spec_freshness.py, the alert when a source of a spec changes after its review (pre-push reminder, go-spec step 1); lot C of the audit of 2026-12-27. |
| 1.20 | 2026-12-27 | pages.yml also fetches the voice model into the published copy (tools/fetch_voice_model.py, SYS-ARCH-01); the build number stamping (-51) is unchanged. |
| 1.21 | 2026-12-31 | pages.yml publishes only the public folders of tools/build_public.py (`-51`). |
| 1.22 | 2027-01-01 | Browser install on CI: each try cut after a time limit and retried (apt hangs) |
