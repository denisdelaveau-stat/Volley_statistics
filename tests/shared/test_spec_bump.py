"""tools/spec_bump.py (SYS-FACTORY-53): the next version, the history row at the end, today's review date, and a
requirement and its traceability row after the last of their kind; on a copy of a real spec."""
import importlib.util
import shutil

from helpers import ROOT

_spec = importlib.util.spec_from_file_location("spec_bump", ROOT / "tools" / "spec_bump.py")
spec_bump = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(spec_bump)

UI_LANGUAGE = None
TEST_ROLE = None


def copy(tmp_path, monkeypatch):
    shutil.copy(ROOT / "docs" / "specs" / "UI-ADMIN.md", tmp_path / "UI-ADMIN.md")
    monkeypatch.setattr(spec_bump, "SPECS", tmp_path)


def test_the_version_the_history_and_the_review_date(tmp_path, monkeypatch):
    copy(tmp_path, monkeypatch)
    path, text, old, new = spec_bump.bump("UI-ADMIN", "A change.", today="2027-01-02")
    a, b = old.split(".")
    assert new == f"{a}.{int(b) + 1}"
    lines = text.split("\n")
    assert f"| Version | {new} |" in lines and "| Last review | 2027-01-02 |" in lines
    history = [l for l in lines if l.startswith("| ") and l.split("|")[2].strip()[:4].isdigit() and "-" in l.split("|")[2]]
    assert history[-1] == f"| {new} | 2027-01-02 | A change. |", "the new row closes the history"
    assert spec_bump.next_version("1.21", True) == "2.0"


def test_a_requirement_and_its_traceability_follow_the_last_of_their_kind(tmp_path, monkeypatch):
    copy(tmp_path, monkeypatch)
    _, text, _, _ = spec_bump.bump("UI-ADMIN", "New.", req=("UI-ADMIN-99", "**Title.** Text.", "Product owner"),
                                   trace=("UI-ADMIN-99", "`tests/x.py`"), today="2027-01-02")
    lines = text.split("\n")
    r = lines.index("| `UI-ADMIN-99` | **Title.** Text. | Product owner |")
    t = lines.index("| `UI-ADMIN-99` | `tests/x.py` |")
    assert lines[r - 1].startswith("| `UI-ADMIN-") and r < t
    assert not lines[r + 1].startswith("| `UI-ADMIN-"), "after the last requirement row"
