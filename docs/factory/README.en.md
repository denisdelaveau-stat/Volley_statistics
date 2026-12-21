# Volley Horizon software factory

[Version française](README.fr.md) · Specification: [SYS-FACTORY](../specs/SYS-FACTORY.md) · Last update: 2026-12-21

This document describes how the application is built day to day by the product owner and Claude Code, and each
component that automates that work: the **skills**, the **subagents**, the **MCP servers** and the **git hooks**
already in place. The scope was reduced on 2026-12-21 (one developer, one machine): see §6. For each one: its role, its files, what it may do, and how it talks to the others.

## 1. Overview

```mermaid
flowchart LR
    PO([Product owner<br/>GO keywords]) -->|GO BUILD, GO CLI...| CC[Claude Code<br/>main session]
    CC -->|loads| SK[Skills<br/>.claude/skills]
    CC -->|delegates| SA[Subagents<br/>test-runner, reviewer]
    CC -->|calls| MCP[GitHub MCP server<br/>.mcp.json]
    CC -->|git commit / push| GIT[(git repository<br/>working branch)]
    GIT -->|pre-commit| STAMP[stamp_build.py<br/>build number]
    GIT -->|pre-push| TT[targeted_tests.py<br/>targeted tests]
    GIT -->|push| GH[(GitHub<br/>PR, CI, Pages)]
    MCP --> GH
    CC -. after 1.0, read only .-> SB[(Supabase)]
    PO -->|opens and merges the PR| GH
```

Three rules run through the whole diagram:

- **The product owner decides, Claude executes.** Each GO command does what it names and nothing more. Only the
  product owner opens and merges a pull request; `main` is protected.
- **Everything is versioned.** Skills, subagents and MCP configuration are files of the repository, reviewed
  in a PR. Claude's memory keeps only decisions and the state of the work.
- **No secret in a file.** Keys and tokens come from environment variables; the TEST_SYS public key is given for one
  command and never written; `SUPABASE_DB_URL` is never asked for.

## 2. State of the components

| Component | File | Role | State |
|---|---|---|---|
| pre-commit hook | `.githooks/pre-commit` → `tools/stamp_build.py` | Writes the build number into `index.html` and `sw.js` | In place |
| pre-push hook | `.githooks/pre-push` → `tools/targeted_tests.py` | Runs the tests of the changed files; blocks the push on a failure | In place |
| Skill `go-build` | `.claude/skills/go-build/SKILL.md` | GO BUILD: commit, build, push, report | Delivered (F1) |
| Skill `go-cli` | `.claude/skills/go-cli/` (`ci_status.py`) | GO CLI: state of the CI and cause of a failure | Delivered (F1) |
| Skill `before-after` | `.claude/skills/before-after/` (`shots.py`, `compare.py`) | Before/after screenshots and validation page | Delivered (F1) |
| Skills `go-test`, `go-spec`, `test-sys`, `audit-lot` | `.claude/skills/…` | The other commands and procedures | Delivered (F3) |
| Subagents `test-runner`, `reviewer` | `.claude/agents/*.md` | Verbose tests and review outside the conversation | Delivered (F3) |
| GitHub MCP server | `.mcp.json`, `.claude/settings.json` | PRs, CI, logs, annotations | Delivered (F2) |
| Supabase MCP server | `.mcp.json` | Read only: logs, state of migrations | After 1.0 (F4) |

## 3. Skills

A skill is a folder `.claude/skills/<name>/` with a `SKILL.md` file: a header (name, description, allowed tools) then
the instructions, sometimes with scripts. Claude loads it when the product owner types `/<name>`, or when its
description matches the task. Since 2026-12-21 the GO keywords are optional (SYS-FACTORY-18): at the end of each finished change Claude runs the
targeted tests, brings the specs in step, commits and pushes on the branch (`go-build`), and watches the CI in
the background (`ci_status.py --wait`, SYS-FACTORY-19): green, one line; red, it fixes and pushes again. A visible change stops first for the before/after page. Pull requests,
merges, GO WEB and `main` stay on request.

### 3.1 `go-build` — GO BUILD

```mermaid
sequenceDiagram
    actor PO as Product owner
    participant CC as Claude Code
    participant G as git (branch)
    participant H1 as pre-commit<br/>stamp_build.py
    participant H2 as pre-push<br/>targeted_tests.py
    participant GH as GitHub
    PO->>CC: GO BUILD
    CC->>G: current branch?
    alt branch = main
        CC-->>PO: refused « no commit on main » + proposed branch name
    else working branch
        CC->>G: git add (files of the change only)
        CC->>G: git commit (message in English)
        G->>H1: before the commit
        H1-->>G: build N written into index.html and sw.js
        CC->>G: git push (in the background)
        G->>H2: before the push
        H2-->>G: targeted tests: OK or FAILED
        alt OK
            G->>GH: branch pushed
            CC-->>PO: branch, commit, build N, « you can open the PR »
        else FAILED
            CC->>CC: reruns the failed tests alone
            CC-->>PO: proven flake → push again; real fault → report, no --no-verify
        end
    end
```

Details:

- A file that does not belong to the change is set aside before the commit, then restored on its own branch.
- In a separate worktree, `node_modules` is first linked to the main checkout, otherwise the CSS guard fails.
- GO BUILD never waits for the CI in the foreground: it starts a watcher in the background (SYS-FACTORY-19).

### 3.2 `go-cli` — GO CLI

`ci_status.py [branch|sha]` reads the GitHub API: one call per run, two more per failed job (60 calls an hour
without a token; `GITHUB_TOKEN` is used when set). It prints each workflow (Tests, TEST_SYS database, Pages) and, for
a failure, the step and the assertion.

```mermaid
flowchart TD
    A[GO CLI] --> B[git fetch]
    B --> C[ci_status.py]
    C -->|no run| D[« the CI runs only on a PR and on main »]
    C -->|in progress| E[say so, no waiting loop]
    C -->|success| F[all green]
    C -->|failure| G[step + assertion]
    G --> H{reproduced alone?}
    H -->|passes alone| I[load flake, with the evidence]
    H -->|fails| J[cause + proposed fix]
    C -.->|later| K[GitHub MCP server<br/>the script stays the fallback]
```

### 3.3 `before-after` — before/after screenshots

Rule of the product owner: no visual change is committed before he has seen it.

```mermaid
flowchart LR
    M[(main)] -->|git worktree add| WB[« before » worktree]
    BR[(working branch)] --> WA[« after » working copy]
    WB -->|shots.py| PB[before screenshots]
    WA -->|shots.py| PA[after screenshots]
    PB --> CMP[compare.py<br/>pixel by pixel]
    PA --> CMP
    CMP --> P[private page<br/>before left, after right]
    P --> PO([Product owner validates])
    PO -->|yes| COMMIT[GO BUILD]
    PO -->|no| FIX[adjust]
```

- `shots.py ROOT OUT --only home,coach,capture,spectator` uses the test helpers of each side (same data). Devices:
  iPhone 13 (390 × 844), iPad landscape and portrait, computer; Coach View on iPad only.
- Two runs of the same code give identical pixels: any difference is a real change.
- `compare.py` crops the changed area and writes `index.html`, published as a private page.

### 3.4 Other skills (F3)

| Skill | Command | What it does |
|---|---|---|
| `go-test` | GO TEST | `tools/targeted_tests.py` on the working copy; report: counts and each failure with its cause |
| `go-spec` | GO SPEC | Updates the specs touched (requirements, traceability, version = last history row, `Last review`), runs `specs.test.js`; no commit |
| `test-sys` | TEST_SYS / GO SYS | `tests/test_sys` against the test server, public key passed to the command; says what is skipped without `SUPABASE_DB_URL` |
| `audit-lot` | « let's do lot X » | Branch, work, then removes the lot from the plan and updates the specs |

## 4. Subagents

A subagent is a file `.claude/agents/<name>.md`: a header (name, description, tools, model) then its instructions.
The main session hands it a task; it works in its own context and returns only its report. Only two, where they keep
the conversation from filling up.

```mermaid
flowchart TB
    CC[Main session] -->|« run these tests »| TR[test-runner<br/>light model, shell + read]
    CC -->|« review this diff before GO BUILD »| RV[reviewer<br/>read only]
    TR -->|counts + explained failures| CC
    RV -->|ranked findings| CC
    CC -->|the only one to change files| GIT[(repository)]
```

| Subagent | Tools | Receives | Returns |
|---|---|---|---|
| `test-runner` | shell, read | a list of tests | counts, and for each failure: test, assertion, likely cause; the logs stay out of the conversation |
| `reviewer` | read | a diff | ranked findings: HTML escaping, texts in both languages, storage keys, 44 px targets, text of 11 px or more, secrets, specs touched |

## 5. MCP servers

An MCP server gives Claude tools for a service. They are declared in `.mcp.json` at the root of the repository;
tokens are written there as `${VARIABLE}` and read from the product owner's environment.

```mermaid
flowchart LR
    CC[Claude Code] --> GHM[GitHub MCP]
    GHM -->|fine-grained token, this repo only| GH[(GitHub<br/>PRs, Actions)]
    GHM -. off? .-> CI[fallback: ci_status.py]
    CC -. after 1.0 .-> SBM[Supabase MCP<br/>--read-only, one project]
    SBM --> SBP[(Supabase production)]
```

| Server | When | Used for | Limits |
|---|---|---|---|
| GitHub | now (F2) | read PRs, CI runs, logs, annotations; open a PR when asked | fine-grained token limited to this repository (PRs write, Actions read); never a merge or a push to `main` |
| Supabase | after 1.0 (F4) | logs of the functions (`notify-match-start`), state of migrations | `--read-only`, a single `--project-ref`; migrations are still applied by the product owner or the CI |

Each server can be turned off without breaking a skill: the skill falls back to the shell.

### 5.1 Configuration of the GitHub server (delivered)

`.mcp.json`:

```json
{
  "mcpServers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/",
      "headers": {
        "Authorization": "Bearer ${GITHUB_PAT}",
        "X-MCP-Toolsets": "pull_requests,actions,repos"
      }
    }
  }
}
```

- **Token**: `GITHUB_PAT`, an environment variable of the Windows user (never in a file). Fine-grained token of 90
  days limited to `Volley_statistics`: Pull requests read and write; Actions, Contents and Commit statuses read only.
  `ci_status.py` uses it too (5,000 calls an hour instead of 60).
- **Tools**: the `X-MCP-Toolsets` filter keeps 33 tools out of 50 (PRs, Actions, repository).
- **Two barriers** against writing:

```mermaid
flowchart LR
    C[Claude wants to merge<br/>or push through MCP] --> D{.claude/settings.json}
    D -->|deny| X1[refused before the call]
    D -->|if the call went out anyway| T{token rights}
    T -->|Contents read only| X2[refused by GitHub]
    L[Claude reads a PR,<br/>a CI run, a log] --> A{.claude/settings.json}
    A -->|allow| OK[answer from GitHub]
```

| Rule of `.claude/settings.json` | Tools |
|---|---|
| allow (no question) | `actions_list`, `actions_get`, `get_job_logs`, `list_pull_requests`, `pull_request_read`, `search_pull_requests`, `get_commit`, `list_commits`, `list_branches`, `ci_status.py` |
| ask (the product owner confirms) | `create_pull_request`, `update_pull_request` |
| deny (never) | `merge_pull_request`, `push_files`, `create_or_update_file`, `delete_file`, `create_branch`, `create_repository`, `fork_repository`, `actions_run_trigger`, `update_pull_request_branch`, `git push origin main`, `git push --no-verify` |

When the token expires: create a new one with the same settings, replace the value of `GITHUB_PAT`, restart VS Code.
Meanwhile GO CLI works with `ci_status.py` alone (60 calls an hour).

## 6. Left out for now

Decision of 2026-12-21: one developer, one machine.

| Component | Why not now | When to reconsider |
|---|---|---|
| Plugin | the files of `.claude/` already come with `git clone` | a second machine or a contributor |
| Playwright MCP server | the pytest suite and the skill `before-after` already open and photograph the screens | not needed while those two are enough |
| Subagents `ci-doctor`, `spec-writer` | the skills `go-cli` and `go-spec` do that work | if their report grows too long for the conversation |

## 7. The full cycle of a change

```mermaid
sequenceDiagram
    actor PO as Product owner
    participant CC as Claude Code
    participant BA as before-after
    participant GB as go-build
    participant GC as go-cli
    participant GH as GitHub
    PO->>CC: « let's do lot X »
    CC->>CC: branch from main, work, targeted tests
    opt visual change
        CC->>BA: before/after screenshots
        BA-->>PO: private page
        PO-->>CC: validated
    end
    PO->>CC: GO TEST
    CC-->>PO: counts, failures explained
    PO->>GB: GO BUILD
    GB->>GH: push (after the targeted tests)
    GB-->>PO: build N, « you can open the PR »
    PO->>GH: opens the PR
    PO->>GC: GO CLI
    GC->>GH: state of the CI
    GC-->>PO: green, or cause of the failure
    PO->>GH: merges
    PO->>CC: « delete the merged branches »
```

## 8. Security

| Forbidden | Safeguard |
|---|---|
| Commit or push to `main` | protected branch on GitHub; `go-build` refuses; `.claude/settings.json` denies `git push origin main` |
| `git push --no-verify` | instruction of `go-build`; `.claude/settings.json` denies `git push --no-verify` |
| Secret in a file | environment variables; `${VAR}` in `.mcp.json`; search for key prefixes before each tooling PR |
| Writing to production through MCP | `--read-only` and a single `--project-ref` |
| Claude merging a PR | no skill or subagent merges; `merge_pull_request` denied; the token has no Contents write right |

## 9. Delivery

| Slice | Content | State |
|---|---|---|
| F1 | skills `go-build`, `go-cli`, `before-after`; this documentation | Delivered |
| F2 | GitHub MCP server, `.claude/settings.json` | Delivered |
| F3 | subagents `test-runner` and `reviewer`; skills `go-test`, `go-spec`, `test-sys`, `audit-lot` | Delivered |
| F4 | Supabase MCP server, read only | After 1.0 |

This documentation is updated at each delivered slice, together with the SYS-FACTORY specification.
