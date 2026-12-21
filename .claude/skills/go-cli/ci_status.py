"""CI status of a branch or a commit of Volley Horizon, read from the GitHub API (SYS-FACTORY-12).

    python .claude/skills/go-cli/ci_status.py [branch|sha]     (default: the current branch)

Without a token the API allows 60 calls an hour: this script makes 1 call per run, plus 2 per failed job. The token
of the GITHUB_PAT (or GITHUB_TOKEN) environment variable is used when present: 5000 calls an hour; never stored in a
file. Prints, in French, each run of
the commit, and for a failure the failed steps and the annotations of the job."""
from __future__ import annotations

import json
import os
import subprocess
import sys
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


def main():
    target = sys.argv[1] if len(sys.argv) > 1 else git("branch", "--show-current")
    sha = None
    for ref in ("origin/" + target, target):
        try:
            sha = git("rev-parse", "--verify", "--quiet", ref + "^{commit}")
            break
        except subprocess.CalledProcessError:
            continue
    if not sha:
        sys.exit(f"Ni branche ni commit connu : {target} (faire git fetch ?)")
    runs = get(f"{API}/actions/runs?head_sha={sha}&per_page=20").get("workflow_runs", [])
    print(f"Commit {sha[:7]} ({target})")
    if not runs:
        print("Aucun passage de CI : la CI ne tourne que sur une PR et sur main (ouvrir la PR pour la lancer).")
        return
    for run in runs:
        state = run["conclusion"] or run["status"]
        print(f"- {run['name']} ({run['event']}) : {state}")
        if run["conclusion"] != "failure":
            continue
        for job in get(run["jobs_url"]).get("jobs", []):
            if job["conclusion"] != "failure":
                continue
            for step in job["steps"]:
                if step["conclusion"] == "failure":
                    print(f"    étape en échec : {step['name']}")
            for a in get(f"{API}/check-runs/{job['id']}/annotations"):
                if a.get("annotation_level") == "failure" and "Process completed" not in a["message"]:
                    print(f"    {a['path']}:{a['start_line']} {a['message'][:700]}")


if __name__ == "__main__":
    main()
