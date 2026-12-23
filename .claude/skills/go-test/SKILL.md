---
name: go-test
description: GO TEST — run the targeted tests of the current change (tools/targeted_tests.py) and report counts and failures in French. Use automatically at the end of each finished change, before go-spec and go-build, or when the user types GO TEST or /go-test.
argument-hint: "[--since REF]"
allowed-tools: Bash(python tools/targeted_tests.py:*), Bash(node --test:*), Bash(python -m pytest:*)
---

# GO TEST (SYS-FACTORY-10)

Step 1 of the automatic chain (SYS-FACTORY-18): go-test, then go-spec, then go-build.

1. `python tools/targeted_tests.py $ARGUMENTS --list` first: it tells what will run. With no argument it takes the
   files changed and not committed (else the last commit); `--since origin/main` takes the whole branch.
2. Short list (a few files): run `python tools/targeted_tests.py $ARGUMENTS` in the main session.
   Long or verbose run (a shared file, `js/shared-*`, `tests/conftest.py`, more than ~5 pytest files): give it to the
   `test-runner` subagent with the exact command, so the logs stay out of the conversation (SYS-FACTORY-24).
3. Report in French, one or two lines: counts (passed / failed / skipped) and, for each failure, the test, the
   assertion and the likely cause.
4. A failure caused by the change: fix it, then rerun only the failed tests. A timeout of `page.goto` under load: rerun
   the test alone; if it passes, say it was a flake with that evidence. A failure that predates the change: say so and
   go on; do not fix it unasked.

Do not run the whole targeted set twice: the pre-push hook runs `tools/targeted_tests.py` again as the gate
(SYS-FACTORY-42, the light gate). Here run only what the change adds or touches (the new test file, the files of the same screen) with
`python -m pytest <files> -x -q -p no:cacheprovider`, written to a log file in the scratchpad when it takes more than
a minute; read the log, never wait with `sleep`. Before pushing, search the tests for the behaviour that changed
(`grep` the selectors, the default tab, the text), because that is where a side effect shows up. The gate then
catches the rest.

Never the full suite on your own: the CI runs it on every pull request (`SYS-QA-19`). Never commit here.
