---
name: go-cli
description: GO CLI — check the CI (GitHub Actions) of the last push of the current branch, or of a given branch or commit, and explain any failure. Use only when the user types GO CLI or /go-cli.
disable-model-invocation: true
argument-hint: "[branch|sha]"
allowed-tools: Bash(python .claude/skills/go-cli/ci_status.py:*), Bash(git fetch:*), Bash(git rev-parse:*)
---

# GO CLI (SYS-FACTORY-12)

The user says « CLI » for the CI. Report in French, short.

1. `git fetch -q --prune origin`
2. `python .claude/skills/go-cli/ci_status.py $ARGUMENTS` (no argument: the current branch). The script makes one call
   to the GitHub API per run and two per failed job (60 calls an hour without a token; `GITHUB_TOKEN` is used when set).
3. Report each workflow: Tests, TEST_SYS database, Pages.
   - No run: the CI runs only on a pull request and on `main`; say so, nothing else to do.
   - Run in progress: say it; do not poll in a loop (rule: never wait for the CI after a push). One more check
     only if the user asks.
   - Failure: give the failed step and the assertion. Reproduce the failing test locally when possible. If it is a
     flake (timeout under load), say so with the evidence (passes alone). If it is a real fault, propose the fix and
     wait for the user, unless the user asked to fix it.
4. When the GitHub MCP server is connected (SYS-FACTORY-30) it may replace the script; the script stays the fallback.

Never merge a pull request, never push to `main` (SYS-FACTORY-03).
