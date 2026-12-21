---
name: test-sys
description: TEST_SYS — run the end-to-end suite tests/test_sys against the Supabase test project with the public key given by the user, and report the failures and the skipped database checks. Use when the user types TEST_SYS or /test-sys, or when a change to sync, sharing, supporters or admin is finished (ask for the key then).
argument-hint: "<public key sb_publishable_...>"
---

# TEST_SYS (SYS-FACTORY-15)

1. The key: `$ARGUMENTS` (a public key `sb_publishable_...`). Missing: stop and ask the user for it. Never read it
   from a file, never write it to one, never put it in a commit or a log you keep (SYS-FACTORY-02).
2. Run it for this command only, in parallel when pytest-xdist is installed:
   `TEST_SYS_KEY=<key> python -m pytest tests/test_sys -v -rs -n auto > <scratchpad>/test_sys.log 2>&1`
   in the background, or through the `test-runner` subagent with that command (the log is long).
   Follow the run with a few short lines in French (each failure, about every 25 %).
3. `SUPABASE_DB_URL` is never asked for: when it is not set, the checks marked `db` are skipped; list them.
   The database checks alone: the user runs `tests/test_sys/run.ps1 -DbOnly` in a terminal of their own.
4. Report in French: passed / failed / skipped / xfail counts; each failure with its assertion and likely cause;
   a strict xfail is a requirement not built yet (none left on 2026-12-21; `tests/test_sys/README.md`), not a failure.
5. A failure from the change: fix it and rerun the failed tests alone. Then the automatic chain goes on (go-spec,
   go-build).
