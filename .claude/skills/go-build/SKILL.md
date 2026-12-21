---
name: go-build
description: GO BUILD — commit the work of the current change on its branch, stamp the build number, push (the pre-push hook runs the targeted tests) and report the build. Use only when the user types GO BUILD or /go-build.
disable-model-invocation: true
argument-hint: "[short subject of the commit]"
---

# GO BUILD (SYS-FACTORY-11)

Report in French, one short line each minute while the push runs.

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
- The pre-commit hook (`tools/stamp_build.py`) stamps the build into `index.html` and `sw.js`: read it back with
  `grep -o "build [0-9]*" index.html | head -1`.

## 3. Push
- `git push -u origin <branch>` in the background, output to a log in the scratchpad; the pre-push hook
  (`.githooks/pre-push`) runs `tools/targeted_tests.py`: several minutes when a shared file changed.
- Do not edit files of the working tree while it runs (the hook tests the working tree).
- In a separate worktree, first link `node_modules` from the main checkout
  (`New-Item -ItemType Junction -Path <worktree>\node_modules -Target D:\Git\Volley_statistics\node_modules`),
  otherwise the CSS guard and ESLint fail.
- Hook failure: read the failures. Timeouts of `page.goto` under load: rerun the failed tests alone; if they pass,
  push again and say so. A real failure: stop and report; never `--no-verify`.

## 4. Report
Branch, commit, build number, the result of the hook (passed / skipped), and « tu peux ouvrir la PR ». Never wait for
the CI (that is GO CLI), never open or merge the pull request unless asked, never push to `main`.
