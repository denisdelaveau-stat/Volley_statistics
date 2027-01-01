"""Report of the nightly non-regression run (SYS-QA-22): reads the JUnit files of every part of the run (unit tests,
browser shards, reruns of the failures), the npm audit and the quarantine list, and writes one HTML page: the verdict,
the time of each part, the list of the problems to handle, then every test with its time. The mail carries the page
(tools/send_report.py).

    python tools/nightly_report.py --junit results --audit audit.json --out report.html --commit SHA --run-url URL

Every value from the files is escaped: a test name or a message never becomes markup.
"""
from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SLOW_SECONDS = 15.0
OUTCOMES = {"success": "réussi", "failure": "échec", "cancelled": "annulé", "skipped": "non lancé"}
QUARANTINE_DAYS = 7


def esc(value) -> str:
    return html.escape(str(value), quote=True)


def part_name(path: Path) -> str:
    """unit.xml -> « Tests unitaires »; browser-0.xml -> « Navigateur, partie 1 sur 3 »; rerun-0.xml is not a part."""
    stem = path.stem
    if stem == "unit":
        return "Tests unitaires"
    m = re.fullmatch(r"browser-(\d+)", stem)
    if m:
        return "Navigateur, partie %d sur 3" % (int(m.group(1)) + 1)
    return stem


def read_cases(path: Path) -> list[dict]:
    cases = []
    try:
        root = ET.parse(path).getroot()
    except (ET.ParseError, OSError) as error:
        return [{"file": path.name, "name": "(fichier de résultats illisible)", "time": 0.0, "status": "failed",
                 "message": str(error)}]
    for case in root.iter("testcase"):
        file = where(case.get("file"), case.get("classname"))
        name = case.get("name") or ""
        status, message = "passed", ""
        for tag in ("failure", "error"):
            node = case.find(tag)
            if node is not None:
                status = "failed"
                message = (node.get("message") or "") + "\n" + (node.text or "")
        skipped = case.find("skipped")
        if status == "passed" and skipped is not None:
            status, message = "skipped", skipped.get("message") or (skipped.text or "")
        try:
            time = float(case.get("time") or 0)
        except ValueError:
            time = 0.0
        cases.append({"file": file, "name": name, "time": time, "status": status,
                      "message": message.strip()})
    return cases


def where(file: str | None, classname: str | None) -> str:
    """The file of a test, relative to the repository: node gives an absolute path, pytest a dotted class name
    (tests.home.test_help_page, or tests.home.test_x.TestClass)."""
    if file:
        file = file.replace("\\", "/")
        return file[file.find("tests/"):] if "tests/" in file else file
    parts = (classname or "").split(".")
    while parts and parts[-1][:1].isupper():
        parts.pop()
    return "/".join(parts) + ".py" if parts else ""


def case_id(case: dict) -> str:
    return case["file"] + "::" + case["name"]


def _expired(today: dt.date, path: Path) -> list[str]:
    out = []
    if not path.exists():
        return out
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        m = re.match(r"(\S+)\s+(\d{4}-\d{2}-\d{2})\s*(.*)", line.strip())
        if m and (today - dt.date.fromisoformat(m.group(2))).days > QUARANTINE_DAYS:
            out.append("%s (depuis le %s : %s)" % (m.group(1), m.group(2), m.group(3)))
    return out


def quarantine_expired(today: dt.date) -> list[str]:
    return _expired(today, ROOT / "tests" / "quarantine.txt")


def audit_findings(path: Path | None) -> list[str]:
    if not path or not path.exists():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8") or "{}")
    except json.JSONDecodeError:
        return ["npm audit : résultat illisible"]
    out = []
    for name, item in sorted((data.get("vulnerabilities") or {}).items()):
        out.append("%s : faille %s (%s)" % (name, item.get("severity", "?"), "directe" if item.get("isDirect") else
                                             "indirecte"))
    return out


def build(junit_dir: Path, audit: Path | None, commit: str, run_url: str, steps: dict, today: dt.date) -> tuple[str, bool]:
    parts, reruns = [], {}
    for path in sorted(junit_dir.rglob("*.xml")):
        if path.stem.startswith("rerun-"):
            for case in read_cases(path):
                reruns[case_id(case)] = case["status"]
        else:
            parts.append((part_name(path), path, read_cases(path)))
    every = [c for _, _, cases in parts for c in cases]
    failed = [c for c in every if c["status"] == "failed"]
    real = [c for c in failed if reruns.get(case_id(c)) != "passed"]
    flaky = [c for c in failed if reruns.get(case_id(c)) == "passed"]
    skipped = [c for c in every if c["status"] == "skipped"]
    slow = sorted((c for c in every if c["time"] >= SLOW_SECONDS), key=lambda c: -c["time"])
    expired = quarantine_expired(today)
    advisories = audit_findings(audit)
    failed_steps = [name for name, outcome in steps.items() if outcome not in ("success", "skipped")]
    green = not real and not failed_steps and bool(every)

    problems = []
    for c in real:
        problems.append(("Échec", case_id(c), c["message"][:1500]))
    for name in failed_steps:
        problems.append(("Étape en échec", name, "Résultat : %s (voir le journal du run)." % OUTCOMES.get(steps[name], steps[name])))
    if not every:
        problems.append(("Aucun résultat", "les tests n'ont produit aucun fichier de résultats", ""))
    for c in flaky:
        problems.append(("Instable", case_id(c), "Échoue avec les autres, passe seul : à stabiliser."))
    for item in expired:
        problems.append(("Quarantaine expirée", item, "Plus de %d jours : corriger le test." % QUARANTINE_DAYS))
    for item in advisories:
        problems.append(("Dépendance", item, "npm audit"))
    for c in slow[:15]:
        problems.append(("Lent", case_id(c), "%.1f s (seuil %d s)" % (c["time"], SLOW_SECONDS)))
    for c in skipped:
        problems.append(("Ignoré", case_id(c), c["message"][:300]))

    total = sum(c["time"] for c in every)
    color = "#1b7f3b" if green else "#b3261e"
    verdict = "VERT : aucune régression" if green else "ROUGE : %d échec(s) à traiter" % (len(real) + len(failed_steps))
    out = ['<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Nightly Non Regression</title>',
           ('<style>body{font:14px/1.45 -apple-system,Segoe UI,Arial,sans-serif;color:#1d2433;margin:0;padding:16px;'
            'background:#f5f6f8}h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:22px 0 8px}'
            'table{border-collapse:collapse;width:100%;background:#fff;margin-bottom:8px}'
            'th,td{border:1px solid #d9dce3;padding:4px 8px;text-align:left;vertical-align:top}'
            'th{background:#eef0f4}td.n{text-align:right;white-space:nowrap}.ok{color:#1b7f3b}.ko{color:#b3261e}'
            '.sk{color:#8a6d00}pre{white-space:pre-wrap;margin:0;font:12px Consolas,monospace}</style></head><body>'),
           '<h1>Nightly Non Regression</h1>',
           '<p style="font-size:16px;font-weight:700;color:%s">%s</p>' % (color, esc(verdict)),
           '<p>%s · commit <code>%s</code>%s</p>' % (esc(today.isoformat()), esc(commit[:7]),
                                                    ' · <a href="%s">le run sur GitHub</a>' % esc(run_url) if run_url
                                                    else ''),
           ('<h2>Résumé</h2><table><tr><th>Partie</th><th>Tests</th><th>Réussis</th><th>Échecs</th><th>Ignorés</th>'
            '<th>Temps cumulé</th></tr>')]
    for name, _, cases in parts:
        out.append('<tr><td>%s</td><td class="n">%d</td><td class="n ok">%d</td><td class="n ko">%d</td>'
                   '<td class="n sk">%d</td><td class="n">%s</td></tr>' % (
                       esc(name), len(cases), sum(c["status"] == "passed" for c in cases),
                       sum(c["status"] == "failed" for c in cases), sum(c["status"] == "skipped" for c in cases),
                       duration(sum(c["time"] for c in cases))))
    out.append('<tr><th>Total</th><th class="n">%d</th><th class="n">%d</th><th class="n">%d</th><th class="n">%d</th>'
               '<th class="n">%s</th></tr></table>' % (
                   len(every), sum(c["status"] == "passed" for c in every), len(failed), len(skipped), duration(total)))
    if steps:
        out.append('<table><tr><th>Étape</th><th>Résultat</th></tr>')
        for name, outcome in steps.items():
            cls = "ok" if outcome == "success" else "sk" if outcome == "skipped" else "ko"
            out.append('<tr><td>%s</td><td class="%s">%s</td></tr>' % (esc(name), cls, esc(OUTCOMES.get(outcome, outcome))))
        out.append('</table>')

    out.append('<h2>Problèmes à traiter (%d)</h2>' % len(problems))
    if problems:
        out.append('<table><tr><th>Type</th><th>Quoi</th><th>Détail</th></tr>')
        for kind, what, detail in problems:
            out.append('<tr><td>%s</td><td>%s</td><td><pre>%s</pre></td></tr>' % (esc(kind), esc(what), esc(detail)))
        out.append('</table>')
    else:
        out.append('<p class="ok">Aucun.</p>')

    out.append('<h2>Les 25 tests les plus lents</h2><table><tr><th>Test</th><th>Temps</th></tr>')
    for c in sorted(every, key=lambda c: -c["time"])[:25]:
        out.append('<tr><td>%s</td><td class="n">%.2f s</td></tr>' % (esc(case_id(c)), c["time"]))
    out.append('</table>')

    out.append('<h2>Tous les tests (%d)</h2>' % len(every))
    for name, _, cases in parts:
        out.append('<h3>%s</h3><table><tr><th>Fichier</th><th>Test</th><th>Résultat</th><th>Temps</th></tr>' % esc(name))
        for c in sorted(cases, key=lambda c: (c["file"], c["name"])):
            cls, label = {"passed": ("ok", "réussi"), "failed": ("ko", "échec"), "skipped": ("sk", "ignoré")}[c["status"]]
            out.append('<tr><td>%s</td><td>%s</td><td class="%s">%s</td><td class="n">%.2f s</td></tr>' % (
                esc(c["file"]), esc(c["name"]), cls, label, c["time"]))
        out.append('</table>')
    out.append('</body></html>')
    return "\n".join(out), green


def duration(seconds: float) -> str:
    seconds = int(round(seconds))
    return "%d min %02d s" % divmod(seconds, 60) if seconds >= 60 else "%d s" % seconds


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--junit", type=Path, required=True, help="folder of the JUnit files (searched recursively)")
    ap.add_argument("--audit", type=Path, help="output of npm audit --json")
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--commit", default="")
    ap.add_argument("--run-url", default="")
    ap.add_argument("--step", action="append", default=[], metavar="NAME=OUTCOME",
                    help="outcome of a job of the run (success, failure, cancelled, skipped); repeatable")
    args = ap.parse_args(argv)
    steps = dict(s.split("=", 1) for s in args.step)
    page, green = build(args.junit, args.audit, args.commit, args.run_url, steps, dt.date.today())
    args.out.write_text(page, encoding="utf-8")
    print("nightly_report: %s, %s" % ("green" if green else "red", args.out))
    return 0


if __name__ == "__main__":
    sys.exit(main())
