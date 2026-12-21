"""Code shared by tests lives in helper modules (SYS-QA-02, audit lot E): no test file takes a helper from another test
file or from a conftest.py (two files are named conftest.py: importing one by name depends on which pytest loaded
last), and no test file changes sys.path to reach another folder of tests."""
from __future__ import annotations

import re

from helpers import ROOT

TESTS = ROOT / "tests"
FORBIDDEN = re.compile(r"^\s*(from|import)\s+(test_\w+|conftest)\b|sys\.path\.insert", re.M)


def test_no_test_file_imports_another_test_file_or_a_conftest():
    found = []
    for path in sorted(TESTS.rglob("*.py")):
        if "__pycache__" in path.parts or path.name == "conftest.py" or path == TESTS / "test_sys" / "sys_support.py":
            continue
        for match in FORBIDDEN.finditer(path.read_text(encoding="utf-8")):
            found.append(f"{path.relative_to(ROOT).as_posix()}: {match.group(0).strip()}")
    assert found == []
