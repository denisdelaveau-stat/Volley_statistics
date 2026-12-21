"""CI status of a branch or a commit of Volley Horizon, read from the GitHub API (SYS-FACTORY-12).

    python .claude/skills/go-cli/ci_status.py [branch|sha]          (default: the current branch)
    python .claude/skills/go-cli/ci_status.py [branch|sha] --wait   watch until every run is finished (SYS-FACTORY-19)

--wait reads the runs every 90 s (--interval) for at most 30 min (--timeout), prints one line only when a state
changes, then the final report. Exit code: 0 all green, 1 a failure, 2 timeout or no run. Started in the background
after each push, so nobody waits for it.

Without a token the API allows 60 calls an hour: this script makes 1 call per run, plus 2 per failed job. The token
of the GITHUB_PAT (or GITHUB_TOKEN) environment variable is used when present: 5000 calls an hour; never stored in a
file. Prints, in French, each run of
the commit, and for a failure the failed steps and the annotations of the job."""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

REPO = "denisdelaveau-stat/Volley_statistics"
API = f"https://api.github.com/repos/{REPO}"


def get(url):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "volley-horizon-factory"}
    token = os.environ.get("GITHUB_PAT") or os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = "Bearer " + token
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=20) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 403:
            sys.exit("Limite de l'API GitHub atteinte (60 appels par heure sans jeton, 5000 avec GITHUB_PAT) : réessayer plus tard.")
        raise


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout.strip()


def resolve(target):
    for ref in ("origin/" + target, target):
        try:
            return git("rev-parse", "--verify", "--quiet", ref + "^{commit}")
        except subprocess.CalledProcessError:
            continue
    sys.exit(f"Ni branche ni commit connu : {target} (faire git fetch ?)")


def report(sha, target, runs):
    print(f"Commit {sha[:7]} ({target})")
    if not runs:
        print("Aucun passage de CI : la CI ne tourne que sur une PR et sur main (ouvrir la PR pour la lancer).")
        return 2
    code = 0
    for run in runs:
        state = run["conclusion"] or run["status"]
        print(f"- {run['name']} ({run['event']}) : {state}")
        if run["conclusion"] != "failure":
            continue
        code = 1
        for job in get(run["jobs_url"]).get("jobs", []):
            if job["conclusion"] != "failure":
                continue
            print(f"    job {job['name']} (id {job['id']}) {job['html_url']}")
            for step in job["steps"]:
                if step["conclusion"] == "failure":
                    print(f"    étape en échec : {step['name']}")
            for a in get(f"{API}/check-runs/{job['id']}/annotations"):
                if a.get("annotation_level") == "failure" and "Process completed" not in a["message"]:
                    print(f"    {a['path']}:{a['start_line']} {a['message'][:700]}")
    return code


def runs_of(sha):
    return get(f"{API}/actions/runs?head_sha={sha}&per_page=20").get("workflow_runs", [])


def main():
    # UTF-8 output even when redirected to a file on Windows (else the accents come out in cp1252).
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("target", nargs="?")
    ap.add_argument("--wait", action="store_true")
    ap.add_argument("--interval", type=int, default=90)
    ap.add_argument("--timeout", type=int, default=1800)
    args = ap.parse_args()
    target = args.target or git("branch", "--show-current")
    sha = resolve(target)
    runs = runs_of(sha)
    if args.wait:
        start, seen = time.time(), {}
        while True:
            for run in runs:
                state = run["conclusion"] or run["status"]
                if seen.get(run["id"]) != state:
                    seen[run["id"]] = state
                    print(f"[{int(time.time() - start) // 60} min] {run['name']} : {state}", flush=True)
            # No run after 3 min: no pull request, the CI will not start.
            done = runs and all(r["status"] == "completed" for r in runs)
            if done or (not runs and time.time() - start > 180):
                break
            if time.time() - start > args.timeout:
                print(f"Délai de {args.timeout // 60} min dépassé : la CI tourne encore.")
                report(sha, target, runs)
                return 2
            time.sleep(args.interval)
            runs = runs_of(sha)
    return report(sha, target, runs)


if __name__ == "__main__":
    sys.exit(main())
