# Runs TEST_SYS, the whole end-to-end suite (replaces the manual test plan). From the repository folder:
#   powershell -ExecutionPolicy Bypass -File tests/test_sys/run.ps1
# Asks for the PUBLIC key once per terminal. The database connection (SUPABASE_DB_URL, as for pgTAP) is optional: without
# it, the checks that need the database (platform administrator, notifications queue, pgTAP) are skipped.
if (-not $env:TEST_SYS_KEY) {
  $env:TEST_SYS_KEY = (Read-Host "Cle publique (sb_publishable_...)").Trim()
}
if (-not $env:SUPABASE_DB_URL) {
  Write-Host "SUPABASE_DB_URL absent : les essais qui demandent la base seront ignores."
}
python -m pytest tests/test_sys -v -rs
