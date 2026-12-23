"""Stamp the current branch and build number into the app before each commit.

Run by the pre-commit hook (.githooks/pre-commit). The build number is the number of commits on the current
branch once this commit is made, so it grows with every commit (and therefore with every push).

- index.html: the Home version label shows "Version <VERSION> · build <n>", the branch in its tooltip.
- sw.js: the cache name gets "-b<n>", so installed phones download the new version after each push.
"""
from __future__ import annotations

import html
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()


def rewrite(path: Path, pattern: str, replacement: str) -> None:
    text = path.read_text(encoding="utf-8")
    new, count = re.subn(pattern, replacement, text, count=1)
    if count != 1:
        raise SystemExit(f"stamp_build: pattern not found in {path.name}")
    if new != text:
        path.write_bytes(new.encode("utf-8"))


def main() -> None:
    branch = git("rev-parse", "--abbrev-ref", "HEAD")
    # During a merge, the commits being merged count too, so merging a branch never lowers the build number.
    heads = ["HEAD"]
    if (ROOT / ".git" / "MERGE_HEAD").exists():
        heads.append("MERGE_HEAD")
    try:
        count = int(git("rev-list", "--count", *heads))
    except subprocess.CalledProcessError:  # first commit of the repository
        count = 0
    build = count + 1
    version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
    # The users read the version and the build; the branch stays in the tooltip for testing (passe 1.0 saisie, S03).
    # A pull request merged on GitHub keeps the label of its branch, so the label must already be the public one.
    label = f"Version {html.escape(version)} · build {build}"
    rewrite(
        ROOT / "index.html",
        r'<div class="home-version" id="appVersion"[^>]*>[^<]*</div>',
        f'<div class="home-version" id="appVersion" title="{html.escape(branch)}">{label}</div>',
    )
    rewrite(ROOT / "sw.js", r"var CACHE = '[^']*';", f"var CACHE = 'volley-horizon-v{version}-b{build}';")
    git("add", "index.html", "sw.js")
    print(f"stamp_build: {branch} · build {build}")


if __name__ == "__main__":
    main()
