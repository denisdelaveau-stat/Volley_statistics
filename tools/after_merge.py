"""After a pull request is merged on GitHub (SYS-FACTORY-54, lot A of the audit of 2026-12-27): one command instead of
five. Fetches, puts the local `main` on `origin/main` (fast-forward only), then deletes the branch of the pull request,
locally and on GitHub, but only when `origin/main` contains it. Never touches `main` on GitHub, never forces.

    python tools/after_merge.py              # the current branch
    python tools/after_merge.py some_branch  # a given branch
    python tools/after_merge.py --dry-run    # says what it would do
"""
from __future__ import annotations

import argparse
import subprocess
import sys


def git(*args, check=True):
    r = subprocess.run(["git", *args], capture_output=True, text=True)
    if check and r.returncode:
        raise SystemExit(f"git {' '.join(args)}: {r.stderr.strip() or r.stdout.strip()}")
    return r.stdout.strip()


def merged(branch: str) -> bool:
    """The tip of the branch is in origin/main (a merge commit or a fast-forward)."""
    return subprocess.run(["git", "merge-base", "--is-ancestor", branch, "origin/main"]).returncode == 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("branch", nargs="?")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args(argv)
    git("fetch", "--prune", "origin")
    branch = a.branch or git("branch", "--show-current")
    if branch in ("", "main"):
        branch = ""
    if branch and git("rev-parse", "--verify", "--quiet", branch, check=False) == "":
        raise SystemExit(f"no local branch « {branch} »")
    if branch and not merged(branch):
        raise SystemExit(f"« {branch} » is not in origin/main yet: nothing deleted (is the pull request merged?)")
    plan = ["checkout main", "merge --ff-only origin/main"]
    if branch:
        plan += [f"branch -d {branch}"]
        if git("ls-remote", "--heads", "origin", branch, check=False):
            plan += [f"push origin --delete {branch}"]
    if a.dry_run:
        print("\n".join("git " + p for p in plan))
        return 0
    git("checkout", "main")
    git("merge", "--ff-only", "origin/main")
    if branch:
        git("branch", "-d", branch)
        if git("ls-remote", "--heads", "origin", branch, check=False):
            git("push", "origin", "--delete", branch)
    print(f"main = {git('log', '-1', '--format=%h %s')}" + (f" · « {branch} » supprimée (locale et GitHub)" if branch else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
