"""Progress of a long run for the Monitor tool (SYS-FACTORY-43).

Follows the log of a push (or of tools/targeted_tests.py) and prints one short French line per event, nothing else:
- palier : every 25 % of a pytest run (from the « [ 50%] » marks of pytest -q);
- échec  : each « FAILED » / « ERROR » line of pytest and each « ✖ » test of node --test, once per test (never a count
  of characters);
- reprise : each verdict of the rerun of a failed test alone (flaky, quarantined, real failure; SYS-FACTORY-41);
- résultat : the end of the push or of the tests, then the script stops.

Usage: python .claude/skills/go-build/progress.py <log> [--timeout 1800]
Each printed line becomes one notification; a run without failure gives at most five lines.
"""

import argparse
import re
import sys
import time
from pathlib import Path

PERCENT = re.compile(r"\[\s*(\d{1,3})%\]\s*$")
FAILED = re.compile(r"^(?:FAILED|ERROR) (\S+?)(?: - (.*))?$")
NODE_FAILED = re.compile(r"^✖ (?!failing tests)(.+?)(?: \([\d.]+ms\))?$")
SUMMARY = re.compile(r"^=*\s*(\d+ (?:passed|failed).*?) in [\d.]+s")
END_OK = re.compile(r"^\s+(?:\* \[new branch\]|\+?\s*[0-9a-f]+\.\.\.?[0-9a-f]+)\s+\S+ -> \S+|^Everything up-to-date")
END_KO = re.compile(r"^error: failed to push")
RETRY = re.compile(r"^(Instable|Échec réel|Quarantaine expirée)")


def events(line, state):
    """Return the lines to print for one line of the log; state holds the last step and the failures seen."""
    out = []
    m = PERCENT.search(line)
    if m:
        step = int(m.group(1)) // 25 * 25
        if step > state["step"] and step < 100:
            state["step"] = step
            out.append(f"palier : tests à {step} %")
        if int(m.group(1)) >= 100:
            state["step"] = 0  # a later pytest run of the same push starts again
    m = FAILED.match(line.strip()) or NODE_FAILED.match(line.strip())
    if m and m.group(1) not in state["failed"]:
        state["failed"].add(m.group(1))
        out.append(f"échec : {m.group(1)}" + (f" — {m.group(2)[:120]}" if m.lastindex > 1 and m.group(2) else ""))
    if RETRY.match(line.strip()):
        out.append(f"reprise : {line.strip()[:160]}")
    m = SUMMARY.match(line.strip())
    if m:
        out.append(f"tests : {m.group(1)}")
    if END_KO.search(line):
        out.append(f"résultat : push arrêté ({len(state['failed'])} test(s) en échec)")
        state["done"] = True
    elif END_OK.search(line):
        out.append("résultat : push réussi")
        state["done"] = True
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("log")
    ap.add_argument("--timeout", type=int, default=1800)
    args = ap.parse_args()
    path = Path(args.log)
    state = {"step": 0, "failed": set(), "done": False}
    start, pos, rest = time.time(), 0, ""
    while time.time() - start < args.timeout:
        if path.exists():
            with path.open(encoding="utf-8", errors="replace") as f:
                f.seek(pos)
                chunk = f.read()
                pos = f.tell()
            lines = (rest + chunk).split("\n")
            rest = lines.pop()
            for line in lines:
                for e in events(line.rstrip("\r"), state):
                    print(e, flush=True)
                if state["done"]:
                    return 0
        time.sleep(2)
    print("résultat : pas de fin dans le journal après le délai", flush=True)
    return 2


if __name__ == "__main__":
    sys.exit(main())
