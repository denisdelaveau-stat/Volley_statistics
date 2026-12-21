"""SYS-SERVER-14, part of TEST_SYS that needs no server: it runs in every test run and in the CI."""
import re
import subprocess

from sys_support import ROOT


def test_server_14_no_secret_in_the_repository():
    """The service-role key, a secret key or a database password never enter the repository (tracked files)."""
    files = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True).stdout.split()
    patterns = [
        re.compile(r"sb_secret_[A-Za-z0-9_\-]{16,}"),
        re.compile(r"postgres(?:ql)?://[^\s:@'\"]+:(?![A-Z_\-]+@|\[)[^\s@'\"<…]{6,}@"),  # MOT_DE_PASSE, [YOUR-…] are examples
        re.compile(r"eyJ[A-Za-z0-9_\-]{10,}\.eyJ[A-Za-z0-9_\-]*cm9sZSI6InNlcnZpY2Vfcm9sZS[A-Za-z0-9_\-]*"),
    ]
    found = []
    for f in files:
        path = ROOT / f
        if path.suffix.lower() in (".png", ".jpg", ".pdf", ".ico", ".woff2", ".zip") or not path.is_file():
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        found += [f"{f}: {m.group(0)[:20]}…" for p in patterns for m in p.finditer(text)]
    assert found == [], ("SYS-SERVER-14", found)
