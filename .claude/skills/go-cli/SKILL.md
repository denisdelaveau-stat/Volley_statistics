---
name: go-cli
description: GO CLI — check the CI (GitHub Actions) of the last push of the current branch, or of a given branch or commit, and explain any failure. Use when the user types GO CLI (as plain text) or /go-cli. Read only: never commits, pushes or changes a pull request.
argument-hint: "[branch|sha]"
allowed-tools: Bash(python .claude/skills/go-cli/ci_status.py:*), Bash(git fetch:*), Bash(git rev-parse:*), mcp__github__actions_list, mcp__github__actions_get, mcp__github__get_job_logs, mcp__github__list_pull_requests, mcp__github__pull_request_read
---

# GO CLI (SYS-FACTORY-12)

The user says « CLI » for the CI. Report in French, short.

1. `git fetch -q --prune origin`
2. `python .claude/skills/go-cli/ci_status.py $ARGUMENTS` (no argument: the current branch): one call to the GitHub
   API per run and two per failed job (5000 calls an hour with the token of `GITHUB_PAT`, 60 without).
   For more than the summary (the full log of a failed job, the pull request of the branch), use the GitHub MCP
   server (`.mcp.json`, SYS-FACTORY-30): `actions_list`, `actions_get`, `get_job_logs`, `list_pull_requests`,
   `pull_request_read`.
3. Report each workflow: Tests, TEST_SYS database, Pages.
   - No run: the CI runs only on a pull request and on `main`; say so, nothing else to do.
   - Run in progress: say it, and if no watcher runs for this commit, start one in the background
     (`ci_status.py <branch> --wait`, SYS-FACTORY-19); never a foreground wait.
   - Success: one line in French, nothing else.
   - Failure (decided by the product owner on 2026-12-21: fix and push again): read the failed step and the
     assertion (the full log with `get_job_logs` when the annotations are not enough), reproduce the test locally.
     A flake (timeout under load, passes alone): say so with that evidence; the token cannot rerun a job, so the
     product owner reruns it on GitHub or the next push does. A real fault of the change: fix it, then the automatic
     chain again (go-test, go-spec, go-build), and say it in one line. A visible fix stops on the before/after page.
     A fault that predates the branch (also red on `main`): report it, do not fix it unasked.
4. When the GitHub MCP server is not connected (token expired, server down), the script alone is enough
   (SYS-FACTORY-33).

Never merge a pull request, never push to `main` (SYS-FACTORY-03).
