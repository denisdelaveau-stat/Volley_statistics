---
name: go-spec
description: GO SPEC — bring the specifications in docs/specs up to date with the current change (requirements, traceability, version, history), then check them. Use automatically at the end of each finished change, after go-test and before go-build, or when the user types GO SPEC or /go-spec.
allowed-tools: Bash(node --test tests/unit/specs.test.js), Bash(npx prettier:*), Bash(git diff:*), Bash(git status:*)
---

# GO SPEC (SYS-FACTORY-13)

Step 2 of the automatic chain (SYS-FACTORY-18). Edits spec files only; the commit is go-build's.

1. `python tools/spec_freshness.py --since origin/main` (SYS-FACTORY-57) lists the specs whose sources the branch
   changed and that it did not touch; each spec's header names its `Source of truth`. A spec listed there is read
   against the change; « no requirement changes » is written only after reading the diff of its sources.
   `python tools/spec_freshness.py` alone lists every spec whose sources really changed after its `Last review`.
2. For each spec touched:
   - add or rewrite the requirement rows (`SYS-XXX-NN`, never reuse a number), in English;
   - trace every new requirement in the acceptance section (a test file or « Manual: ... »);
   - add a history row; the header `Version` equals the last history row; `Last review` = today: do all three with
     `python tools/spec_bump.py <SPEC> "<change>" [--req ID TEXT SOURCE] [--trace ID TESTS]` (SYS-FACTORY-53), never by hand;
   - a built item leaves `Backlog/` (`Backlog/` holds everything still to do: release 1.0 in `Backlog/RELEASE-1.0.md`, after 1.0 in `Backlog/APRES-1.0.md`, drafts in `Backlog/future-specs/`).
3. `node --test tests/unit/specs.test.js` (numbering, traceability, versions) and
   `npx prettier --check docs/` (`--write` on the files you changed only).
4. Report in French in one line: the specs touched and their new version. No commit.
