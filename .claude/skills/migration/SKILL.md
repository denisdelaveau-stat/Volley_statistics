---
name: migration
description: Write a Supabase migration of Volley Horizon end to end — the SQL file, its pgTAP checks, the specs, and its application to the TEST project by the CI. Use whenever a change needs a new table, column, function or policy on the server.
---

# Migration (SYS-FACTORY-55)

Report in French. A migration is a contract with the product owner's data: write it carefully, test it on the TEST
project, never on production.

1. **Number and name.** The next free number of `supabase/migrations/` (`049_<what>.sql`, snake_case, never reused).
   Head comment: what it does, why (who decided, when), « Needs 001 to <previous> ».
2. **Write it** against the latest definitions: a `create or replace` starts from the newest version of the function
   (`git grep -n "function public.<name>" supabase/migrations` and take the highest number). `security definer`,
   `set search_path = ''`, every check of rights first (`can_manage_club`, `is_member`, `sees_team` …, `NOT_FOUND`
   rather than a hint that the row exists), `revoke … from public, anon` then `grant … to authenticated`.
3. **pgTAP** in `supabase/tests/database/<number>_<what>.test.sql`: `begin; select plan(n);`, fictional ids built
   on the number (`49494949-…`), one check per rule and per refusal (`throws_ok`), `rollback`. Remember that row-level
   security hides the rows of a club from a non-member: count as the right account.
4. **Specs.** `python tools/spec_bump.py SYS-SERVER "Migration <n>: …" --req SYS-SERVER-<k> "…" "UI-…" --trace
   SYS-SERVER-<k> "pgTAP `<file>` (<n> checks: …)"`, and the same for the UI spec that uses it.
5. **The TEST project.** Do not ask the product owner to apply it: the job « TEST_SYS database » applies every
   migration missing on the TEST project before its checks (`node supabase/apply-remote.mjs --yes --baseline`,
   SYS-FACTORY-52). A failure there is a failure of the migration: read the log, fix, push again.
6. **Production** stays by hand, by the product owner, and only after the merge: list the migrations to apply in the
   report (« pour la production : 041 à <n> ensemble »).
