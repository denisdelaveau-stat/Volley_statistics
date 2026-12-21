"""Manual plan part 0b automated: every pgTAP check of the database passes on the test project (the migrations are
applied, the rules hold). Needs SUPABASE_DB_URL, read by supabase/tests/run-remote.mjs from your environment."""
import subprocess

from sys_support import ROOT, needs_database


@needs_database
def test_0b_every_pgtap_check_passes_on_the_test_project():
    r = subprocess.run(
        ["node", str(ROOT / "supabase" / "tests" / "run-remote.mjs")], capture_output=True, text=True, timeout=300
    )
    lines = r.stdout.splitlines()
    failed = [line for line in lines if line.startswith("not ok")]
    assert r.returncode == 0 and not failed, failed or r.stderr[-500:]
    assert sum(line.startswith("ok") for line in lines) >= 138, "fewer checks than expected: a migration is missing?"
