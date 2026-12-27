---
name: go-build
description: GO BUILD — commit the work of the current change on its branch, push (the pre-push hook runs the targeted tests) and report the commit. Use automatically at the end of each finished change (after the targeted tests and the spec update), or when the user types GO BUILD or /go-build. Never on main, never with --no-verify; a visible change waits for the product owner's OK on the before/after page first.
argument-hint: "[short subject of the commit]"
---

# GO BUILD (SYS-FACTORY-11)

Report in French: one short line per progress notification while the push runs (section 3).

## 0. When (automatic chain, SYS-FACTORY-18)
Run it on your own once a change the user asked for is finished, in this order: targeted tests
(`tools/targeted_tests.py`), specs brought in step with the code, then this skill. A visible change (CSS, layout,
visible text) first goes through the before-after skill and waits for the product owner's OK. Not for a draft, an
exploration or a set of lettered proposals waiting for a choice. After the push the CI is watched in the background
(section 5), never by waiting. Opening a pull request and merging stay on request. The web step (GO WEB) runs by itself when the site changed, once the pages it links to are live on main (memory web-auto-update).

## 1. Check the branch
- `git branch --show-current`. On `main`: stop, say « pas de commit sur main », propose a branch name
  (snake_case, from the subject of the work) and wait.
- `git status --short`: look at every file. Only the files of the current change go in the commit. A file that
  belongs to another piece of work (another branch, a draft) is set aside first (copy to the scratchpad, then
  restore it on its own branch later) and named in the report.
- Never commit: `.env`, keys, `.claude/settings.local.json`, `.claude/scheduled_tasks.lock`, screenshots.

## 2. Commit
- `git add` the files of the change; `git commit -F -` with a message in English: a subject line, a blank line, then
  what changed and why, the tests run and their counts, the specs touched. End with the attribution line given by
  the session.
- A commit stamps nothing: the build number is stamped at deployment by `.github/workflows/pages.yml`
  (SYS-FACTORY-51), the files keep « build dev ». Report the commit, not a build number.

## 3. Push
- `git push -u origin <branch>` in the background, output to a log in the scratchpad; the pre-push hook
  (`.githooks/pre-push`) runs `tools/targeted_tests.py --quick` (SYS-FACTORY-42): the unit tests and the browser
  tests named after the changed files, 1 to 2 minutes; the CI runs the whole suite after the push.
- Board (SYS-FACTORY-45): `python tools/progress_board.py start push_<build> "Push <branch> (build <n>)" --log <log>`;
  the board closes the row at the end of the log. No row for the CI watcher: its result is reported in the
  conversation (lot A of the audit of 2026-12-27, less noise on the board). At each step of a task, `progress <id> <pct>` (SYS-FACTORY-47); a row that
  another one replaces is removed at once.
- Rule (SYS-FACTORY-49): the board is up to date at all times, for every request and not only the push: rows added
  before the work starts, steps declared, rows closed at the end. The reminder of the `UserPromptSubmit` hook gives its state.
- Progress (SYS-FACTORY-43): start the Monitor tool at once on
  `python .claude/skills/go-build/progress.py <log>`; each line it prints is one notification (palier at 25 %, each
  failed test by name, each verdict of a rerun alone, the result). Relay them in one short French line; no other
  polling of the log.
- Meanwhile (SYS-FACTORY-44): go on with work that does not touch the working tree (next spec draft, mock-ups, a
  `reviewer` subagent on the diff), or hand a long run to the `test-runner` subagent.
- Do not edit files of the working tree while it runs (the hook tests the working tree).
- In a separate worktree, first link `node_modules` from the main checkout
  (`New-Item -ItemType Junction -Path <worktree>\node_modules -Target D:\Git\Volley_statistics\node_modules`),
  otherwise the CSS guard and ESLint fail.
- Hook failure: the hook already reruns each failed test alone (SYS-FACTORY-41). « Échec réel »: fix it. « Instable
  probable »: fix the test (wait for the page, the state it reads), or, when the fix is not in this change, add it to
  `tests/quarantine.txt` (node id, date, reason; 7 days at most) in the commit and say so. Never `--no-verify`.

## 4. Report
Branch, commit, the result of the hook (passed / skipped), and « vous pouvez ouvrir la PR » when the branch
has none. Never open or merge the pull request unless asked, never push to `main`.

## 5. Watch the CI (SYS-FACTORY-19)
Right after a successful push, start in the background (Bash `run_in_background`, never a foreground wait):
`python .claude/skills/go-cli/ci_status.py <branch> --wait > <scratchpad>/ci_<build>.log 2>&1`, and nothing after
it on the line: the exit code of the task is the script's (0 green, 1 failure, 2 timeout or no run).
Go on with the work. When it ends, the notification brings the result: handle it with the go-cli skill (step 3).
A newer push makes the older watcher useless: stop it by its task id.
