# Runs TEST_SYS, the whole end-to-end suite (replaces the manual test plan). From the repository folder:
#   powershell -ExecutionPolicy Bypass -File tests/test_sys/run.ps1            # everything; the checks that need the database
#                                                                               # are skipped without SUPABASE_DB_URL
#   powershell -ExecutionPolicy Bypass -File tests/test_sys/run.ps1 -DbOnly    # only the checks that need the database
# Asks for the PUBLIC key once per terminal. With -DbOnly it also asks for the database connection (SUPABASE_DB_URL, as for
# pgTAP) if it is not set: the value is typed hidden, kept in this terminal only, never written to a file, and the run
# stops if it is empty. The report lists every check that ran or was skipped.
param([switch]$DbOnly)
if (-not $env:TEST_SYS_KEY) {
  $env:TEST_SYS_KEY = (Read-Host "Cle publique (sb_publishable_...)").Trim()
}
if ($DbOnly -and -not $env:SUPABASE_DB_URL) {
  $secure = Read-Host "SUPABASE_DB_URL (saisie masquee, gardee dans ce terminal seulement)" -AsSecureString
  $env:SUPABASE_DB_URL = [System.Net.NetworkCredential]::new("", $secure).Password
  if (-not $env:SUPABASE_DB_URL) { Write-Host "Aucune connexion saisie : arret."; exit 2 }
}
if (-not $env:SUPABASE_DB_URL) {
  Write-Host "SUPABASE_DB_URL absent : les essais qui demandent la base seront ignores."
}
if ($DbOnly) {
  python -m pytest tests/test_sys -m db -v -rs
} else {
  python -m pytest tests/test_sys -v -rs
}
exit $LASTEXITCODE
