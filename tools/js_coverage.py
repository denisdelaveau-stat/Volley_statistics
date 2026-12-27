"""JavaScript coverage report of the browser tests (audit lot D, SYS-QA-20).

The browser tests write one file per worker when VH_COVERAGE names a folder (tests/support/js_coverage.py). This tool
merges them and counts, for each file of the app, the lines that hold code (not blank, not only a comment) and those
the tests ran. A file no test loaded counts at 0 %. It prints the total and the least covered files, writes a Markdown
report with --report, and fails (exit 1) when the total is below --min.

    VH_COVERAGE=coverage-js bash tests/run_gate.sh
    python tools/js_coverage.py coverage-js --report coverage-js/report.md --min 70
"""

import argparse
import base64
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
# Not code of the pages: the service worker (not loaded from file://), libraries, data (statistics/data, the i18n
# dictionaries), tests and tools.
SKIPPED = (
    "tests/", "vendor/", "node_modules/", "site/", "tools/", "supabase/", "statistics/data/", ".claude/", "docs/",
    "js/i18n/",
)
SKIPPED_FILES = {"eslint.config.js", "sw.js"}


def app_files():
    out = subprocess.run(["git", "ls-files", "*.js"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return sorted(
        f for f in out.split() if not f.startswith(SKIPPED) and f not in SKIPPED_FILES
    )


def merge(folder):
    covered = {}
    for dump in sorted(Path(folder).glob("*.json")):
        for path, item in json.loads(dump.read_text(encoding="utf-8")).items():
            cells = np.unpackbits(np.frombuffer(base64.b64decode(item["bits"]), dtype=np.uint8))[: item["size"]]
            cells = cells.astype(bool)
            covered[path] = covered[path] | cells if path in covered and covered[path].size == cells.size else cells
    return covered


def code_lines(text):
    """(start, end) in UTF-16 code units of each line that holds code; comment-only lines are left out."""
    lines, offset, in_block = [], 0, False
    for line in text.splitlines(keepends=True):
        size = len(line.encode("utf-16-le")) // 2
        stripped = line.strip()
        is_code = bool(stripped)
        if in_block:
            is_code = False
            if "*/" in stripped:
                in_block = False
                is_code = bool(stripped.split("*/", 1)[1].strip())
        elif stripped.startswith("//"):
            is_code = False
        elif stripped.startswith("/*"):
            is_code = False
            if "*/" not in stripped[2:]:
                in_block = True
            else:
                is_code = bool(stripped.split("*/", 1)[1].strip())
        if is_code:
            # Leading spaces are never in a range of their own: measure from the first character of the line.
            indent = len(line) - len(line.lstrip())
            lines.append((offset + indent, offset + size))
        offset += size
    return lines


def measure(covered):
    rows = []
    for path in app_files():
        text = (ROOT / path).read_text(encoding="utf-8")
        lines = code_lines(text)
        cells = covered.get(path)
        hit = 0
        if cells is not None:
            hit = sum(1 for start, end in lines if cells[start:end].any())
        rows.append((path, len(lines), hit))
    return rows


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("folder", help="the folder named by VH_COVERAGE")
    ap.add_argument("--report", help="write a Markdown report there")
    ap.add_argument("--min", type=float, default=0, help="floor of the total, in percent")
    args = ap.parse_args(argv)
    if not any(Path(args.folder).glob("*.json")):
        print(f"Aucune mesure dans {args.folder} : les tests ont-ils tourné avec VH_COVERAGE ?")
        return 2
    rows = measure(merge(args.folder))
    total = sum(r[1] for r in rows)
    hit = sum(r[2] for r in rows)
    pct = 100.0 * hit / total if total else 0.0
    worst = sorted((r for r in rows if r[1]), key=lambda r: (r[2] / r[1], -r[1]))
    print(f"Couverture JavaScript des tests navigateur : {pct:.1f} % ({hit} / {total} lignes de code, {len(rows)} fichiers)")
    for path, lines, done in worst[:10]:
        print(f"  {100.0 * done / lines:5.1f} %  {path} ({done} / {lines})")
    if args.report:
        out = [
            "# Couverture JavaScript des tests navigateur",
            "",
            f"Total : **{pct:.1f} %** ({hit} / {total} lignes de code). Plancher : {args.min:.0f} %.",
            "",
            "| Fichier | Lignes de code | Lignes exécutées | % |",
            "|---|---:|---:|---:|",
        ]
        out += [f"| `{p}` | {n} | {d} | {100.0 * d / n:.1f} |" for p, n, d in worst]
        Path(args.report).write_text("\n".join(out) + "\n", encoding="utf-8")
    if pct < args.min:
        print(f"Sous le plancher de {args.min:.0f} %.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
