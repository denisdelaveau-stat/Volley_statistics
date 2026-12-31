"""The nightly backup of the database (SYS-SEC-19, tools/backup/backup.sh, .github/workflows/backup.yml): the script is
valid shell, the dump is restored and its counts compared before anything is stored, it is encrypted before it leaves
the runner, the backups are kept 30 days, a pull request never stores a backup, and the private key and the secrets
are never in the repository."""
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = (ROOT / "tools" / "backup" / "backup.sh").read_text(encoding="utf-8")
FLOW = (ROOT / ".github" / "workflows" / "backup.yml").read_text(encoding="utf-8")


@pytest.mark.skipif(not shutil.which("bash"), reason="bash is not installed")
def test_the_script_is_valid_shell():
    assert subprocess.run(["bash", "-n", str(ROOT / "tools" / "backup" / "backup.sh")]).returncode == 0


def test_the_dump_is_restored_and_checked_before_it_is_encrypted_and_stored():
    order = [SCRIPT.index(step) for step in ("pg_dump ", "pg_restore ", "the backup does not restore", "age --encrypt",
                                              "aws s3 cp")]
    assert order == sorted(order)
    assert 'rm -f "$work/db.pgc"' in SCRIPT and "trap 'rm -rf \"$work\"' EXIT" in SCRIPT
    # Only the encrypted file and the manifest of counts are uploaded.
    uploads = re.findall(r'aws s3 cp [^\n]*"(\$work/[^"]+)"', SCRIPT)
    assert uploads == ["$work/db.pgc.age", "$work/manifest.json"]


def test_the_backups_are_kept_thirty_days_in_the_eu():
    assert 'KEEP_DAYS: "30"' in FLOW and "${KEEP_DAYS:-30}" in SCRIPT
    # The endpoint is the EU jurisdiction of R2 (a regular expression on the line, not a substring test).
    assert re.search(r'^endpoint="https://\$\{R2_ACCOUNT_ID\}\.eu\.r2\.cloudflarestorage\.com"$', SCRIPT, re.M)


def test_a_pull_request_never_stores_a_backup_and_the_secrets_stay_secrets():
    assert "github.event_name != 'pull_request' && secrets.BACKUP_AGE_RECIPIENT || ''" in FLOW
    for name in ("BACKUP_DB_URL", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"):
        assert "secrets.%s" % name in FLOW
    assert not re.search(r"echo[^\n]*\$(DB_URL|R2_SECRET_ACCESS_KEY|R2_ACCESS_KEY_ID)", SCRIPT)
    tracked = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True).stdout.split()
    assert not [f for f in tracked if f.endswith(".key") or f.endswith(".pgc") or f.endswith(".pgc.age")]
