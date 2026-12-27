"""Specs whose sources changed after their « Last review » date (SYS-FACTORY-57, lot C of the audit of 2026-12-27).

Each spec of docs/specs names its « Source of truth » files in its header. A spec is late when one of these files has
a commit dated after the « Last review » of the spec: the code may have moved away from what the spec says.

Usage:
  python tools/spec_freshness.py                 every late spec, with the commits after its review
  python tools/spec_freshness.py --since REF     only the specs whose sources changed since REF (a branch) and that
                                                 the same changes did not touch: the reminder of the pre-push hook
  python tools/spec_freshness.py --json          machine-readable list

Exit code 0 always: it is an alert, not a gate (the product owner decides what a spec must say).
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPECS = ROOT / "docs" / "specs"
SKIP_DIRS = {"node_modules", ".git", "docs", "tests", "vendor", "site"}
TOKEN = re.compile(r"`([^`\s]+)`")


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8").stdout


def header(text: str, field: str) -> str:
    m = re.search(r"^\| " + re.escape(field) + r" \| (.*) \|\s*$", text, re.M)
    return m.group(1) if m else ""


@lru_cache(maxsize=None)
def by_name() -> dict[str, list[Path]]:
    found: dict[str, list[Path]] = {}
    for path in ROOT.rglob("*"):
        if path.is_file() and not (set(path.relative_to(ROOT).parts[:-1]) & SKIP_DIRS):
            found.setdefault(path.name, []).append(path)
    return found


def sources(text: str) -> list[str]:
    """The files and folders named in the « Source of truth » cell, as paths relative to the root."""
    out: list[str] = []
    for token in TOKEN.findall(header(text, "Source of truth")):
        token = token.rstrip(",;:.")
        if not re.search(r"\.[a-z]{1,5}$|/$", token) or token.startswith(("window.", "http")):
            continue
        target = ROOT / token
        if target.exists():
            out.append(token.rstrip("/"))
            continue
        matches = by_name().get(Path(token).name, [])
        if len(matches) == 1:
            out.append(matches[0].relative_to(ROOT).as_posix())
    return sorted(set(out))


def commits_after(paths: list[str], day: str) -> list[tuple[str, str, str]]:
    """Commits (hash, date, subject) touching ``paths`` dated after ``day``, newest first, merges left out."""
    if not paths:
        return []
    log = git("log", "--no-merges", f"--since={day} 23:59:59", "--format=%h\t%cs\t%s", "--", *paths)
    return [tuple(line.split("\t", 2)) for line in log.splitlines() if line.count("\t") >= 2]


def specs() -> list[tuple[str, str, list[str]]]:
    out = []
    for path in sorted(SPECS.glob("*.md")):
        if not re.match(r"^(SYS|DOM|UI)-", path.name):
            continue
        text = path.read_text(encoding="utf-8")
        out.append((path.stem, header(text, "Last review"), sources(text)))
    return out


# Lines that change at every build or by the line endings only: not a change of the code a spec describes.
NOISE = r"build [0-9]+|build dev|bdev|-b[0-9]+|volley-horizon-v"


def changed_lines(paths: list[str], day: str) -> int:
    """Lines really changed in ``paths`` since the end of ``day`` (build stamps, blanks and line endings left out)."""
    base = git("rev-list", "-1", f"--before={day} 23:59:59", "HEAD").strip()
    if not base:
        return 0
    out = git("diff", "--numstat", "-w", "--ignore-cr-at-eol", "--ignore-blank-lines", "-I", NOISE, base, "HEAD", "--", *paths)
    total = 0
    for line in out.splitlines():
        added, removed = line.split("\t")[:2]
        if added != "-":
            total += int(added) + int(removed)
    return total


def late() -> list[dict]:
    rows = []
    for spec, day, paths in specs():
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", day):
            continue
        found = commits_after(paths, day)
        lines = changed_lines(paths, day) if found else 0
        if lines:
            rows.append({"spec": spec, "last_review": day, "lines": lines, "commits": [list(c) for c in found]})
    return rows


def since(ref: str) -> list[dict]:
    changed = set(git("diff", "--name-only", f"{ref}...HEAD").split()) | set(git("diff", "--name-only", "HEAD").split())
    rows = []
    for spec, day, paths in specs():
        if f"docs/specs/{spec}.md" in changed:
            continue
        hit = sorted(f for f in changed if any(f == p or f.startswith(p + "/") for p in paths))
        if hit:
            rows.append({"spec": spec, "last_review": day, "files": hit})
    return rows


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--since", metavar="REF")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    rows = since(args.since) if args.since else late()
    if args.json:
        print(json.dumps(rows, ensure_ascii=False, indent=1))
        return
    if not rows:
        print("Specs à jour : aucune source modifiée après la relecture." if not args.since
              else "Specs : aucune source de spec modifiée sans sa spec.")
        return
    if args.since:
        print(f"Rappel specs ({len(rows)}) : sources modifiées sur la branche, spec non touchée :")
        for r in rows:
            print(f"  {r['spec']} (relue le {r['last_review']}) : {', '.join(r['files'][:4])}")
        return
    print(f"{len(rows)} spec(s) dont une source a changé après la relecture :")
    for r in rows:
        print(f"- {r['spec']} (relue le {r['last_review']}, {r['lines']} ligne(s), {len(r['commits'])} commit(s))")
        for h, d, s in r["commits"][:6]:
            print(f"    {h} {d} {s[:110]}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
