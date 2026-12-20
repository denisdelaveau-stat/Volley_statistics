"""GO TEST, targeted: runs only the tests related to the files changed, not the whole suite (the CI runs it on every push).

    python tools/targeted_tests.py               # files changed and not committed (else the last commit)
    python tools/targeted_tests.py --since REF   # files changed since a commit or branch, e.g. --since origin/main
    python tools/targeted_tests.py --range A B   # files changed between two commits (used by the pre-push hook)
    python tools/targeted_tests.py --list        # only print what would run

How a test is chosen, for each changed file:
  - a changed test runs itself;
  - js/<stem>.js, css/<stem>.css, <stem>.js at the root: tests/unit/<stem>.test.js, the unit tests that load the file,
    the pytest files that name the stem, and in the folder of the screen (spectator, coach, admin...) the files whose name
    carries a word of the stem (spectator-follow-stats -> tests/spectator/test_follow.py); no such file -> the whole folder;
  - a page (spectator.html...): the pytest files that open it;
  - i18n, specs, service worker: their own checks; supabase/: said, the database tests run in the CI only.
Lint and format checks run on the changed js files.
"""
import argparse
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TESTS = ROOT / "tests"
# First word of a file name -> folder of its screen tests.
FOLDER = {
    "spectator": "spectator",
    "supporter": "spectator",
    "coach": "coach",
    "admin": "admin",
    "index": "capture",
    "report": "capture",
    "voice": "capture",
    "runtime": "capture",
    "gamepad": "capture",
    "orientation": "capture",
    "team": "teams",
    "match": "home",
    "settings": "setup",
    "splash": "home",
    "sync": "test_sys",
    "push": "test_sys",
    "shared": "shared",
}
FIXED = {
    "sw.js": ["tests/unit/sw-push.test.js", "tests/capture/test_capture_regressions.py::test_pwa_cache_version_and_shell_assets"],
}
IGNORED = ("site/", "TO_DO/", "SOURCE_MANIFEST", "CHANGELOG", "RELEASE_NOTES", "README", "tests/visual_baselines/")


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8").stdout


def diff_args(since, rng):
    # The git diff arguments of the change: a range, a base, the work not committed, or else the last commit.
    if rng:
        return list(rng)
    if since:
        return [since]
    if (git("diff", "--name-only", "HEAD", "--") + git("ls-files", "--others", "--exclude-standard")).strip():
        return ["HEAD"]
    return ["HEAD~1", "HEAD"]


def changed_files(since, rng=None):
    if rng:
        names = git("diff", "--name-only", *rng, "--")
    elif since:
        names = git("diff", "--name-only", since, "--")
    else:
        names = git("diff", "--name-only", "HEAD", "--") + git("ls-files", "--others", "--exclude-standard")
        if not names.strip():
            names = git("diff", "--name-only", "HEAD~1", "HEAD", "--")
    return sorted({n.strip() for n in names.splitlines() if n.strip()})


def only_build_stamp(name, args):
    # The commit hook stamps the build number in index.html and sw.js: such a change tests nothing.
    diff = git("diff", *args, "--", name)
    lines = [l for l in diff.splitlines() if l[:1] in "+-" and not l.startswith(("+++", "---"))]
    return bool(lines) and all(re.search(r"build|b\d{3,}|-b\d+", l, re.I) for l in lines)


def text(path):
    try:
        return path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return ""


def tests_for(name, py_files, unit_files):
    picked, notes = set(), []
    path = Path(name)
    if name == "tests/conftest.py":
        notes.append("tests/conftest.py touche toute la suite : non-régression complète recommandée")
        return picked, notes
    if name.startswith("tests/") and path.name == "conftest.py":
        picked.update(f.relative_to(ROOT).as_posix() for f in sorted((ROOT / path.parent).glob("test_*.py")))
        return picked, notes
    if name.startswith(".github/workflows/"):
        notes.append(f"{name} : vérifié par le CI lui-même au prochain push (GO CLI)")
        return picked, notes
    if name.startswith("js/shared-"):
        notes.append(f"{name} est partagé par plusieurs écrans : non-régression complète recommandée avant la fusion")
    if name.startswith("tests/"):
        if path.suffix in (".py", ".js") and (path.name.startswith("test_") or path.name.endswith(".test.js")):
            picked.add(name)
        return picked, notes
    if name.startswith("supabase/"):
        notes.append(f"{name} : tests de base de données, lancés par le job CI TEST_SYS database (GO CLI après le push)")
        return picked, notes
    if name.startswith("js/i18n/"):
        picked.add("tests/unit/i18n.test.js")
        return picked, notes
    if name.startswith("docs/") and path.suffix == ".md":
        picked.add("tests/unit/specs.test.js")
        return picked, notes
    if name in FIXED:
        picked.update(FIXED[name])
        return picked, notes
    if path.suffix == ".html":
        for f in py_files:
            if path.name in text(f):
                picked.add(f.relative_to(ROOT).as_posix())
        return picked, notes
    if path.suffix not in (".js", ".css"):
        return picked, notes
    stem = path.stem
    unit = TESTS / "unit" / f"{stem}.test.js"
    if unit.exists():
        picked.add(unit.relative_to(ROOT).as_posix())
    for f in unit_files:
        if f"{stem}.js" in text(f):
            picked.add(f.relative_to(ROOT).as_posix())
    for f in py_files:
        if stem in text(f):
            picked.add(f.relative_to(ROOT).as_posix())
    words = stem.split("-")
    folder = FOLDER.get(words[0])
    if folder and (TESTS / folder).is_dir():
        own = sorted((TESTS / folder).glob("test_*.py"))
        rest = [w for w in words[1:] if len(w) > 2 and w not in ("model", "core", "config")]
        hit = [f for f in own if any(w in f.stem for w in rest)]
        for f in hit or own:
            picked.add(f.relative_to(ROOT).as_posix())
    return picked, notes


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--since")
    ap.add_argument("--range", nargs=2, metavar=("FROM", "TO"))
    ap.add_argument("--list", action="store_true")
    args = ap.parse_args()
    files = [f for f in changed_files(args.since, args.range) if not f.startswith(IGNORED)]
    dargs = diff_args(args.since, args.range)
    files = [f for f in files if not (f in ("index.html", "sw.js") and only_build_stamp(f, dargs))]
    py_files = sorted(TESTS.rglob("test_*.py"))
    unit_files = sorted((TESTS / "unit").glob("*.test.js"))
    picked, notes = set(), []
    for f in files:
        p, n = tests_for(f, py_files, unit_files)
        picked |= {x for x in p if (ROOT / x.split("::")[0]).exists()}
        notes += n
    units = sorted(x for x in picked if x.endswith(".js"))
    pys = sorted(x for x in picked if not x.endswith(".js"))
    js = [f for f in files if f.endswith(".js") and not f.startswith("tests/") and (ROOT / f).exists()]
    print("Fichiers modifiés :", ", ".join(files) or "aucun")
    print(f"Tests unitaires ({len(units)}) :", ", ".join(units) or "aucun")
    print(f"Tests pytest ({len(pys)}) :", ", ".join(pys) or "aucun")
    for n in notes:
        print("Note :", n)
    if args.list:
        return 0
    code = 0
    if js:
        code |= subprocess.run(["npx", "eslint", "--no-warn-ignored", "--max-warnings", "0", *js], cwd=ROOT, shell=sys.platform == "win32").returncode
        code |= subprocess.run(["npx", "prettier", "--check", *js], cwd=ROOT, shell=sys.platform == "win32").returncode
    css = [f for f in files if f.endswith(".css") and not f.startswith(("site/", "docs/", "tests/")) and (ROOT / f).exists()]
    if css:
        # No new duplicate selector or !important (audit lot C, point 5; baseline in tools/css-baseline.json).
        code |= subprocess.run(["node", "tools/check_css.mjs", *css], cwd=ROOT).returncode
        code |= subprocess.run(["npx", "prettier", "--check", *css], cwd=ROOT, shell=sys.platform == "win32").returncode
    if units:
        code |= subprocess.run(["node", "--test", *units], cwd=ROOT).returncode
    if pys:
        code |= subprocess.run([sys.executable, "-m", "pytest", "-q", "-rfE", "-p", "no:cacheprovider", *pys], cwd=ROOT).returncode
    print("RÉSULTAT :", "OK" if code == 0 else "ÉCHEC")
    return code


if __name__ == "__main__":
    sys.exit(main())
