"""Quick checks of one changed file, in a few seconds (SYS-FACTORY-40): the cheap errors are seen at once, not at the push.

    python tools/quick_check.py FILE...      # check these files (also from a shell script)
    (hook) .claude/settings.json PostToolUse # Claude Code gives the edited file as JSON on stdin

By file:
  - js/**/*.js, *.js at the root: ESLint and Prettier on the file, then the i18n keys (tests/unit/i18n.test.js), since
    a script may use or stop using a text key;
  - js/i18n/*.js: the i18n keys;
  - css/**/*.css: no new duplicate selector or !important (tools/check_css.mjs) and Prettier;
  - docs/**/*.md: the spec rules (tests/unit/specs.test.js) and Prettier; Backlog/*.md: Prettier;
  - *.html of the app: the i18n keys;
  - tests/**/*.js: ESLint and Prettier, as the CI;
  - tests/**/*.py and tools/*.py: Python compiles it.
Silent when everything passes. On a failure it prints the first lines of each failed check on stderr and exits 2, so
Claude Code shows them to Claude right after the edit. Never changes a file."""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WIN = sys.platform == "win32"
TAIL = 25  # lines kept from a failed check


def run(label, cmd):
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace", shell=WIN)
    if r.returncode == 0:
        return None
    out = (r.stdout + r.stderr).strip().splitlines()
    # node --test: keep the failing assertions, not the passing list.
    keep = [l for l in out if not l.lstrip().startswith(("✔", "ℹ"))] or out
    return f"[{label}]\n" + "\n".join(keep[:TAIL])


def checks_for(rel):
    p = Path(rel)
    if rel.startswith(("node_modules/", ".git/", "site/", "tests/visual_baselines/")):
        return []
    if p.suffix == ".js" and not rel.startswith("tests/"):
        if rel.startswith("js/i18n/"):
            return [("i18n", ["node", "--test", "tests/unit/i18n.test.js"])]
        return [
            ("eslint", ["npx", "eslint", "--no-warn-ignored", "--max-warnings", "0", rel]),
            ("prettier", ["npx", "prettier", "--check", rel]),
            ("i18n", ["node", "--test", "tests/unit/i18n.test.js"]),
        ]
    if p.suffix == ".js":  # a unit test: linted and formatted as the CI does (npm run lint, prettier --check .)
        return [
            ("eslint", ["npx", "eslint", "--no-warn-ignored", "--max-warnings", "0", rel]),
            ("prettier", ["npx", "prettier", "--check", rel]),
        ]
    if p.suffix == ".css" and rel.startswith("css/"):
        return [("css", ["node", "tools/check_css.mjs", rel]), ("prettier", ["npx", "prettier", "--check", rel])]
    if p.suffix == ".md" and rel.startswith("docs/"):
        return [("specs", ["node", "--test", "tests/unit/specs.test.js"]), ("prettier", ["npx", "prettier", "--check", rel])]
    if p.suffix == ".md" and rel.startswith("Backlog/"):
        return [("prettier", ["npx", "prettier", "--check", rel])]
    if p.suffix == ".html" and "/" not in rel:
        return [("i18n", ["node", "--test", "tests/unit/i18n.test.js"])]
    if p.suffix == ".py" and rel.startswith(("tests/", "tools/")):
        return [("python", [sys.executable, "-m", "py_compile", rel])]
    return []


def relative(path):
    try:
        return Path(path).resolve().relative_to(ROOT).as_posix()
    except (ValueError, OSError):
        return None


def main(argv):
    files = argv[1:]
    if not files:  # hook: the tool input on stdin
        try:
            data = json.load(sys.stdin)
        except (ValueError, OSError):
            return 0
        f = (data.get("tool_input") or {}).get("file_path")
        files = [f] if f else []
    todo, seen = [], set()
    for f in files:
        rel = relative(f)
        if not rel or not (ROOT / rel).exists():
            continue
        for label, cmd in checks_for(rel):
            key = (label, tuple(cmd))
            if key not in seen:
                seen.add(key)
                todo.append((f"{label} · {rel}", cmd))
    failures = [msg for msg in (run(label, cmd) for label, cmd in todo) if msg]
    if failures:
        sys.stderr.reconfigure(encoding="utf-8")
        print("Contrôle rapide en échec (SYS-FACTORY-40) :\n" + "\n\n".join(failures), file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
