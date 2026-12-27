---
name: audit-lot
description: Start and carry a lot of Backlog/AUDIT-PLAN.md to the end — branch from up-to-date main, the work, tests, specs, then the lot leaves the plan. Use when the user types /audit-lot or asks to take the next lot of the audit.
disable-model-invocation: true
argument-hint: "<lot, e.g. A3>"
---

# Audit lot (SYS-FACTORY-16)

Starting a lot is the product owner's choice: only on their request.

1. Read `Backlog/AUDIT-PLAN.md` and the lot `$ARGUMENTS` (none given: list the lots left and ask which one).
   The source of each point is the report named at the top of the plan (`docs/archive/AUDIT-2026-12-27.md` for the plan of 2026-12-27).
2. `git fetch origin`, then a new branch from `origin/main`, named in snake_case after the lot (`audit_lot_a3`).
   Uncommitted work of another task: set it aside first and name it in the report.
3. Do the work, point by point. A point that needs a decision of the product owner: lettered proposals, wait.
4. At the end of each point, the automatic chain (SYS-FACTORY-18): go-test, go-spec, go-build. A visible change
   stops on the before/after page.
5. When the lot is done: remove it from `Backlog/AUDIT-PLAN.md` (Backlog = open work only), keep the
   « what is done » line of the plan's header up to date, and report in French what is left of the audit.
   The pull request is opened by the product owner (or by Claude when asked).
