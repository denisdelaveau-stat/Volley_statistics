# Security policy

VollEYes holds the data of volleyball clubs, their players (some of them minors) and their supporters. A security
problem is treated before any other work.

## Reporting a vulnerability

Please do not open a public issue. Use the private report of GitHub instead: the **Security** tab of this repository,
then **Report a vulnerability**. Give the page or function concerned, the steps to reproduce it and what an attacker
could reach.

- We answer within 72 hours, and tell you what we will do and when.
- A confirmed problem is fixed before anything else, then published in the release notes once every user has the fix.
- Please do not access, change or delete data that is not yours, and do not test against other people's accounts or
  run load tests (denial of service). Testing with your own accounts and your own club is welcome.

## Supported versions

Only the version served at the address of the application is supported: every device updates itself to it.

## What protects the data

- **Isolation in the database.** Every table has row level security; a club never reads another club's data, and a
  person sees only their own data, the public data and the clubs they follow. An automated test signs in as several
  clubs and people on every change and fails on any row or answer that crosses these limits
  (`supabase/tests/database/zz_isolation.test.sql`).
- **A small surface without an account.** A visitor reads no table; the few functions open to visitors are reviewed one
  by one, capped in size and rate limited when they write. A new one fails the tests until it is reviewed.
- **No foreign code in the pages.** A Content-Security-Policy allows scripts from the application only: no inline
  script, no eval, no plugin; the only outside frame is the Twitch player of a match video.
- **Supply chain.** Dependencies are locked, audited on every change and updated by Dependabot; the GitHub Actions are
  pinned to a commit; CodeQL analyses the code every week and on every change; secret scanning with push protection
  is on.
- **Secrets.** The pages hold only the publishable key of the server; no private key is ever stored in this
  repository.
