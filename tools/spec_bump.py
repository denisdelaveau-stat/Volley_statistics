"""Bring a spec of docs/specs up to date in one command (SYS-FACTORY-53, lot A of the audit of 2026-12-27): the next
version, the history row at the end of the table, the « Last review » date of today; optionally a new requirement
(section 4) and its traceability row (section 9), each after the last row of its kind. It replaces the hand edits that
put history rows out of order or left an old review date.

    python tools/spec_bump.py UI-ADMIN "Staff list in sections by role (`-69`)."
    python tools/spec_bump.py UI-ADMIN "…" --req "UI-ADMIN-71" "**Title** (product owner …). Text." "Product owner" \\
                                          --trace "UI-ADMIN-71" "`tests/admin/test_x.py::test_y`"
    python tools/spec_bump.py SYS-SERVER "…" --major        # 1.21 -> 2.0
    python tools/spec_bump.py UI-ADMIN "…" --dry-run        # prints the changed lines, writes nothing

Then `node --test tests/unit/specs.test.js` checks the spec as usual.
"""
from __future__ import annotations

import argparse
import datetime as dt
import re
import sys
from pathlib import Path

SPECS = Path(__file__).resolve().parent.parent / "docs" / "specs"


def next_version(v: str, major: bool) -> str:
    m = re.match(r"(\d+)\.(\d+)", v)
    if not m:
        raise SystemExit(f"version « {v} » is not of the form X.Y")
    a, b = int(m.group(1)), int(m.group(2))
    return f"{a + 1}.0" if major else f"{a}.{b + 1}"


def last_row_index(lines: list[str], start: int, end: int, prefix: str) -> int:
    found = -1
    for i in range(start, end):
        if lines[i].startswith(prefix):
            found = i
    return found


def section(lines: list[str], number: int) -> tuple[int, int]:
    start = next((i for i, l in enumerate(lines) if re.match(rf"## {number}\. ", l)), -1)
    if start < 0:
        raise SystemExit(f"no section « ## {number}. » in the spec")
    end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("## ")), len(lines))
    return start, end


def bump(spec: str, change: str, *, major=False, req=None, trace=None, today=None):
    path = SPECS / f"{spec}.md"
    if not path.exists():
        raise SystemExit(f"{path} does not exist")
    text = path.read_text(encoding="utf-8")
    lines = text.split("\n")
    today = today or dt.date.today().isoformat()
    vi = next((i for i, l in enumerate(lines) if l.startswith("| Version |")), -1)
    ri = next((i for i, l in enumerate(lines) if l.startswith("| Last review |")), -1)
    if vi < 0 or ri < 0:
        raise SystemExit("the head table has no « Version » or « Last review » row")
    old = lines[vi].split("|")[2].strip()
    new = next_version(old, major)
    lines[vi] = f"| Version | {new} |"
    lines[ri] = f"| Last review | {today} |"
    reqs = [req] if req and isinstance(req[0], str) else (req or [])
    traces = [trace] if trace and isinstance(trace[0], str) else (trace or [])
    for q in reqs:
        s, e = section(lines, 4)
        family = "| `" + q[0].rsplit("-", 1)[0] + "-"
        at = last_row_index(lines, s, e, family)
        if at < 0:
            raise SystemExit(f"no requirement row « {family} » in section 4")
        lines.insert(at + 1, f"| `{q[0]}` | {q[1]} | {q[2]} |")
    for q in traces:
        s, e = section(lines, 9)
        family = "| `" + q[0].rsplit("-", 1)[0] + "-"
        at = last_row_index(lines, s, e, family)
        if at < 0:
            raise SystemExit(f"no traceability row « {family} » in section 9")
        lines.insert(at + 1, f"| `{q[0]}` | {q[1]} |")
    hs = next((i for i, l in enumerate(lines) if l.startswith("| Version | Date | Change |")), -1)
    if hs < 0:
        raise SystemExit("no history table « | Version | Date | Change | »")
    at = hs + 1
    while at + 1 < len(lines) and lines[at + 1].startswith("|"):
        at += 1
    lines.insert(at + 1, f"| {new} | {today} | {change} |")
    return path, "\n".join(lines), old, new


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("spec", help="spec id, e.g. UI-ADMIN")
    ap.add_argument("change", help="the history text of this version")
    ap.add_argument("--major", action="store_true")
    ap.add_argument("--req", nargs=3, action="append", metavar=("ID", "TEXT", "SOURCE"), help="repeatable")
    ap.add_argument("--trace", nargs=2, action="append", metavar=("ID", "TESTS"), help="repeatable")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args(argv)
    path, text, old, new = bump(a.spec, a.change, major=a.major, req=a.req, trace=a.trace)
    if a.dry_run:
        before = set(path.read_text(encoding="utf-8").split("\n"))
        print("\n".join(l for l in text.split("\n") if l not in before))
        return 0
    path.write_text(text, encoding="utf-8")
    print(f"{a.spec}: {old} -> {new}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
