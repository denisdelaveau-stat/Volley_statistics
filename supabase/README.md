# supabase/ — database of VolleyLive (migrations applied to the test project)

**Guide de référence complet (en français) : [GUIDE_SUPABASE.md](GUIDE_SUPABASE.md)** — toutes les étapes de configuration, toutes les commandes, le contenu de la base, la sécurité, la recette pour tout refaire.

Projects: `volleylive-test` (throw-away, migrations 001 to 018 applied, tests green) and `volleylive-dev` (no migration yet); Frankfurt, PostgreSQL 17, Free plan. Specs:
`docs/specs/SYS-SHARE.md`, server as built in `docs/specs/SYS-SERVER.md`, what remains in `Backlog/APRES-1.0.md`.

| File | Slice | Content |
|---|---|---|
| `migrations/001_core.sql` | A | profiles, personal environment, matches, append-only events, share links; the writing function `ingest_events`; read-only RLS policies; privileges denied by default |
| `migrations/002_clubs_and_roles.sql` | B | right to create a club (platform administrator), club creation, conversion, members |
| `tests/database/*.test.sql` | A, B | pgTAP isolation tests (three users, two clubs, anonymous link viewer) |

## Rules

- No client writes a table: every write goes through a function that checks the account and its role.
- Anonymous sessions (link viewers) are never members; they read one match through `shared_match()`.
- The service-role key and the database password are never in the repository or in the client code. The browser
  uses the publishable key only.
- A change of schema is a new numbered migration, reviewed before it is applied.

## Status

Slice A1 (2026-12-11): both migrations apply on the throw-away project `volleylive-test`, and the 55 pgTAP assertions
pass (`node supabase/tests/run-remote.mjs`, Docker-free runner; `supabase test db` needs Docker). Latency and offline
replay are measured with `supabase/spike/latency.html` (results in docs/specs/SYS-SERVER.md, `SYS-SERVER-13`).

## Known points to settle

- Events are readable by COACH and ADMIN only; a SCORER does not read them (SYS-SHARE §6.4, open point 1).
- `shared_match()` has no publication filter yet (slice A3).
- Realtime: « Postgres changes » for coaches, polling of `shared_match()` for link viewers (decided in A1).
- `matches.owner_id` restricts the deletion of an account that owns matches; the rule is decided in A4.
- Teams and players are not in the schema yet: their data model needs its own spec.
