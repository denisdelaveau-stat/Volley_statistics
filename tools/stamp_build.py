"""Stamp the build number into a copy of the app, at deployment (SYS-FACTORY-51).

    python tools/stamp_build.py --ci <build> [--root DIR]

Run by the workflow .github/workflows/pages.yml on the files it is about to publish. The files of the repository carry
the neutral build « dev » and are never stamped by a commit: two branches no longer touch the same lines, so merging
one after the other does not conflict any more (it did on index.html and sw.js with the stamp of each commit).

- index.html: the label of Settings shows "Version <VERSION> · build <n>".
- sw.js: the cache name gets "-b<n>", so installed phones download the new version after each deployment.
The build number is the number of commits of main at the deployment (it grows with every merge).
"""
from __future__ import annotations

import argparse
import html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def rewrite(path: Path, pattern: str, replacement: str) -> None:
    text = path.read_text(encoding="utf-8")
    new, count = re.subn(pattern, lambda _m: replacement, text, count=1)
    if count != 1:
        raise SystemExit(f"stamp_build: pattern not found in {path.name}")
    if new != text:
        path.write_bytes(new.encode("utf-8"))


def stamp(root: Path, build: str) -> None:
    version = (root / "VERSION").read_text(encoding="utf-8").strip()
    label = f"Version {html.escape(version)} · build {html.escape(build)}"
    rewrite(
        root / "index.html",
        r'<div class="home-version" id="appVersion"[^>]*>[^<]*</div>',
        f'<div class="home-version" id="appVersion">{label}</div>',
    )
    rewrite(root / "sw.js", r"var CACHE = '[^']*';", f"var CACHE = 'volley-horizon-v{version}-b{build}';")


def main(argv: list[str]) -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--ci", required=True, help="build number to stamp (a number, or « dev »)")
    ap.add_argument("--root", default=str(ROOT), help="folder holding index.html, sw.js and VERSION")
    args = ap.parse_args(argv)
    if not re.fullmatch(r"\d+|dev", args.ci):
        raise SystemExit("stamp_build: the build must be a number or « dev »")
    stamp(Path(args.root), args.ci)
    print(f"stamp_build: build {args.ci} in {args.root}")


if __name__ == "__main__":
    main(sys.argv[1:])
