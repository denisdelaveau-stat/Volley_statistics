"""Progress board of the work in progress (SYS-FACTORY-45).

Keeps the list of the tasks of the session in .claude/progress/tasks.json (local, not versioned) and writes, every
minute, a French table into AVANCEMENT.md at the root of the repository (not versioned either), which the product
owner keeps open in the Markdown preview of VS Code: the preview follows the file, so it is always up to date, even
when Claude is silent.

    python tools/progress_board.py add ID "Titre" [--estimate MIN]     # a task to do, with its estimate in minutes
    python tools/progress_board.py start ID ["Titre"] [--log FILE] [--estimate MIN]
    python tools/progress_board.py progress ID PCT                     # progress reached at a step (re-estimation)
    python tools/progress_board.py done ID | block ID "raison" | remove ID
    python tools/progress_board.py clear                                # drop the finished tasks
    python tools/progress_board.py render                               # write AVANCEMENT.md once
    python tools/progress_board.py watch [--every 60]                   # rewrite it every minute
    python tools/progress_board.py daemon                               # watch in a detached process (SessionStart hook)
    python tools/progress_board.py statusline                           # status line of Claude Code (reads its JSON)
    python tools/progress_board.py remind                               # state of the board, for the UserPromptSubmit hook

Rule (SYS-FACTORY-49): the board is up to date at all times. Every request of the product owner gets its rows before
the work starts; each step is declared (progress) and each row is closed (done, block, remove) when it ends. The
UserPromptSubmit hook prints the state of the board into Claude's context at each message, as a reminder.

Usage of the plan (SYS-FACTORY-48): Claude Code gives the use of its limits (5-hour session, week) only to the status
line command, on its standard input. The « statusline » command keeps them in .claude/progress/usage.json and the
board shows them on its first line, with the reset times and the time they were read.

Percent and time left of a running task:
- with --log (a push, a test run): the last « [ NN%] » of pytest in the log; the end of the push (« -> » line, « error:
  failed to push ») or of pytest (« N passed in Xs ») closes the task on its own; time left = elapsed × (100 − p) / p;
- without a log: the progress declared at the last step (« progress »), the time left = elapsed × (100 − p) / p;
  else elapsed against the corrected estimate; past it, a quarter of the elapsed time more (at least 2 min), marked
  « réestimé » (SYS-FACTORY-47). Every minute the board computes again; a running task without news for 20 min is
  marked « à vérifier ».
"""

import argparse
import datetime
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STATE_DIR = ROOT / ".claude" / "progress"
TASKS = STATE_DIR / "tasks.json"
USAGE = STATE_DIR / "usage.json"  # last limits read by the status line (SYS-FACTORY-48)
PID = STATE_DIR / "watch.pid"
HISTORY = STATE_DIR / "history.json"  # estimate against actual time of finished tasks, kept across sessions
# Calibration (SYS-FACTORY-46): the estimates are multiplied by the median ratio actual / estimate of the last finished
# tasks. Before three tasks are measured, the prior of 2026-12-22 applies: MVP M2 was estimated at 2 h and took about
# 35 min, the progress board at 40 min and took about 20 min, the M2 mock-ups at 20 min and took 4 min.
PRIOR = 0.3
SAMPLES = 10
# Re-estimation (SYS-FACTORY-47): a running task past its corrected estimate is given a quarter of its elapsed time more
# (at least 2 min), and a running task without news for this long is flagged « à vérifier ».
STALE_MIN = 20
BOARD = ROOT / "AVANCEMENT.md"
IDLE_STOP_HOURS = 6  # the detached watcher stops after this long without a running task

PERCENT = re.compile(r"\[\s*(\d{1,3})%\]\s*$")
END_OK = re.compile(r"^\s+(?:\* \[new branch\]|\+?\s*[0-9a-f]+\.\.\.?[0-9a-f]+)\s+\S+ -> \S+|^Everything up-to-date|^=*\s*\d+ passed(?!.*failed).* in [\d.]+s")
END_KO = re.compile(r"^error: failed to push|^=*\s*\d+ failed.* in [\d.]+s")
LABEL = {"todo": "à faire", "running": "en cours", "done": "fait", "blocked": "bloqué", "failed": "échec"}
ORDER = {"running": 0, "blocked": 1, "failed": 1, "todo": 2, "done": 3}


def now():
    return datetime.datetime.now().replace(microsecond=0)


def load():
    try:
        return json.loads(TASKS.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []


def save(tasks):
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    tmp = TASKS.with_suffix(".tmp")
    tmp.write_text(json.dumps(tasks, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp, TASKS)


def find(tasks, tid):
    for t in tasks:
        if t["id"] == tid:
            return t
    return None


def minutes(value):
    m = int(round(value))
    return f"{m // 60} h {m % 60:02d}" if m >= 60 else f"{m} min"


def read_log(path):
    """(percent or None, 'ok' / 'ko' / None) from the log of a running task."""
    try:
        lines = Path(path).read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return None, None
    pct, end = None, None
    for line in lines:
        m = PERCENT.search(line)
        if m:
            pct = min(int(m.group(1)), 100)
        if END_KO.search(line.strip()):
            end = "ko"
        elif END_OK.search(line.strip()) and end != "ko":
            end = "ok"
    return pct, end


def load_history():
    try:
        return json.loads(HISTORY.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []


def factor(history=None):
    """(factor, number of measured tasks): the median of actual / estimate of the last tasks, else the prior."""
    samples = [h["actual"] / h["estimate"] for h in (load_history() if history is None else history)[-SAMPLES:]
               if h.get("estimate") and h.get("actual") is not None]
    if len(samples) < 3:
        return PRIOR, len(samples)
    samples.sort()
    mid = len(samples) // 2
    median = samples[mid] if len(samples) % 2 else (samples[mid - 1] + samples[mid]) / 2
    return min(3.0, max(0.1, median)), len(samples)


def record(t, at):
    """Keeps estimate and actual time of a finished task measured against its estimate (no log, at least 1 min)."""
    if not t.get("estimate") or t.get("log") or not t.get("started"):
        return
    if str(t.get("id", "")).startswith("ci_"):  # a CI run waits on GitHub: it says nothing of Claude's estimates
        return
    actual = (at - datetime.datetime.fromisoformat(t["started"])).total_seconds() / 60
    if actual < 1:
        return
    history = load_history() + [{"id": t["id"], "estimate": t["estimate"], "actual": round(actual, 1), "date": at.date().isoformat()}]
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    HISTORY.write_text(json.dumps(history[-100:], ensure_ascii=False, indent=1), encoding="utf-8")


def measure(t, at, k=1.0):
    """Updates a running task from its log; returns (percent, elapsed min, left min or None, note).
    note: '' (on track), 'réestimé' (the time left is computed again from the time spent) or 'à vérifier' (stale)."""
    started = datetime.datetime.fromisoformat(t["started"]) if t.get("started") else None
    ended = datetime.datetime.fromisoformat(t["ended"]) if t.get("ended") else None
    elapsed = ((ended or at) - started).total_seconds() / 60 if started else 0
    est = t.get("estimate") * k if t.get("estimate") else None
    if t["state"] == "done":
        return 100, elapsed, 0, ""
    if t["state"] in ("todo", "blocked", "failed"):
        return None, elapsed, est if t["state"] == "todo" else None, ""
    pct, end = read_log(t["log"]) if t.get("log") else (None, None)
    if end:
        t["state"], t["ended"] = ("done" if end == "ok" else "failed"), at.isoformat()
        return measure(t, at, k)
    if pct:
        left = elapsed * (100 - pct) / pct if pct < 100 else 0
        return pct, elapsed, left, ""
    updated = datetime.datetime.fromisoformat(t.get("updated") or t["started"]) if t.get("started") else at
    stale = (at - updated).total_seconds() / 60 > STALE_MIN
    said = t.get("pct")
    if said and 0 < said < 100 and (elapsed >= 1 or not est):  # the progress Claude declared at a step: the rest at the pace measured so far
        return said, elapsed, elapsed * (100 - said) / said, "à vérifier" if stale else "réestimé"
    if est:
        left = est - elapsed
        note = "à vérifier" if stale else ""
        if left <= 0:  # past the estimate: re-estimated from the time spent, never « 0 »
            left, note = max(2.0, elapsed * 0.25), note or "réestimé"
        return min(95, int(100 * elapsed / (elapsed + left))), elapsed, left, note
    return None, elapsed, None, "à vérifier" if stale else ""


def remind(tasks=None, at=None):
    """One reminder line for Claude (UserPromptSubmit hook, SYS-FACTORY-49)."""
    at = at or now()
    tasks = load() if tasks is None else tasks
    running = [t for t in tasks if t["state"] == "running"]
    todo = [t for t in tasks if t["state"] == "todo"]
    stamps = [t.get("updated") or t.get("started") or t.get("added") for t in tasks]
    stamps = [datetime.datetime.fromisoformat(s) for s in stamps if s]
    ago = minutes((at - max(stamps)).total_seconds() / 60) if stamps else None
    if not running and not todo:
        state = "aucune tâche en cours ni à faire"
    else:
        state = f"{len(running)} en cours ({'; '.join(t['title'] for t in running) or '—'}), {len(todo)} à faire"
    return (f"Tableau AVANCEMENT.md (SYS-FACTORY-49) : {state}"
            + (f", dernière mise à jour il y a {ago}" if ago else "")
            + ". Avant d'agir : ajoute les tâches de ce message (add/start avec estimation), déclare chaque étape "
              "(progress), ferme ce qui est fini (done/block/remove).")


def read_limits(data):
    """The two windows of the plan from the status line JSON: {"session"|"week": {"pct", "resets"}}."""
    limits = (data or {}).get("rate_limits") or {}
    out = {}
    for key, name in (("five_hour", "session"), ("seven_day", "week")):
        w = limits.get(key) or {}
        if w.get("used_percentage") is not None:
            out[name] = {"pct": float(w["used_percentage"]), "resets": w.get("resets_at")}
    return out


def statusline(stdin=None):
    try:
        data = json.loads((stdin or sys.stdin).read() or "{}")
    except ValueError:
        data = {}
    limits = read_limits(data)
    if limits:
        STATE_DIR.mkdir(parents=True, exist_ok=True)
        USAGE.write_text(json.dumps({"at": now().isoformat(), **limits}), encoding="utf-8")
        render()
    print(usage_text(limits) if limits else "Usage : pas encore relevé")
    return 0


def usage_text(limits, at=None):
    def reset(value, fmt):
        if not value:
            return ""
        return " (reset " + datetime.datetime.fromtimestamp(float(value)).strftime(fmt) + ")"
    parts = []
    if "session" in limits:
        parts.append(f"session (5 h) {limits['session']['pct']:.0f} % consommés{reset(limits['session'].get('resets'), '%H:%M')}")
    if "week" in limits:
        parts.append(f"semaine {limits['week']['pct']:.0f} % consommés{reset(limits['week'].get('resets'), '%d/%m %H:%M')}")
    return "Usage : crédits Claude, " + " · ".join(parts) + (f" — relevé à {at:%H:%M}" if at else "")


def usage_line():
    try:
        u = json.loads(USAGE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return ("**Usage** : pas encore relevé (part des crédits Claude consommée, sur la session de 5 h et sur la "
                "semaine). Claude Code ne donne ces chiffres qu'à sa ligne d'état, que l'extension "
                "VS Code ne fait pas tourner : lance `claude` dans un terminal à la racine du projet ; après sa première "
                "réponse, les deux pourcentages s'affichent ici.")
    text = usage_text(u, datetime.datetime.fromisoformat(u["at"]))
    return "**Usage** :" + text[len("Usage :"):]


def render(tasks=None, at=None):
    at = at or now()
    tasks = load() if tasks is None else tasks
    rows, total = [], 0.0
    k, measured = factor()
    # A finished task leaves the board (product owner, 2026-12-22); blocked and failed ones stay until removed.
    for t in sorted((t for t in tasks if t["state"] != "done"), key=lambda t: (ORDER.get(t["state"], 9), t.get("added", ""))):
        pct, elapsed, left, note = measure(t, at, k)
        if left and t["state"] in ("running", "todo"):
            total += left
        bar = "▓" * (pct // 10) + "░" * (10 - pct // 10) if pct is not None else ""
        left_txt = "—" if t["state"] in ("done", "blocked", "failed") else (f"~{minutes(left)}" if left is not None else "?")
        if note:
            left_txt += f" ({note})"
        reason = t.get("reason") if t["state"] in ("blocked", "failed") else None
        state = LABEL.get(t["state"], t["state"]) + (f" ({reason})" if reason else "")
        rows.append(f"| {t['title']} | {state} | {bar} {pct if pct is not None else '—'}{' %' if pct is not None else ''} | "
                    f"{minutes(elapsed) if t.get('started') else '—'} | {left_txt} |")
    running = sum(t["state"] == "running" for t in tasks)
    head = [
        "# Avancement",
        "",
        usage_line(),
        "",
        f"Mis à jour à **{at:%H:%M}** (chaque minute) · {running} en cours · temps restant estimé : **{minutes(total) if total else '—'}**",
        "",
        f"_Estimations corrigées ×{k:.2f}".replace(".", ",")
        + (f" d'après les {measured} dernières tâches finies._" if measured >= 3 else " (facteur de départ, mesuré le 2026-12-22)._"),
        "",
        "| Tâche | État | Avancement | Écoulé | Reste |",
        "|---|---|---|---|---|",
    ]
    if not rows:
        rows = ["| (aucune tâche) | | | | |"]
    text = "\n".join(head + rows) + "\n\n_Ouvrir l'aperçu : Ctrl+Maj+V sur ce fichier. Source : SYS-FACTORY-45._\n"
    if not BOARD.exists() or BOARD.read_text(encoding="utf-8") != text:
        BOARD.write_text(text, encoding="utf-8")
    return text


def watch(every):
    idle_since = time.time()
    me = Path(__file__).resolve()
    born = me.stat().st_mtime
    while True:
        # This script was changed (a new version of the board): a new watcher runs the new code, this one stops.
        if me.stat().st_mtime != born:
            PID.unlink(missing_ok=True)
            return daemon()
        tasks = load()
        before = json.dumps(tasks)
        render(tasks)
        if json.dumps(tasks) != before:
            save(tasks)  # a task closed from its log stays closed
        if any(t["state"] == "running" for t in tasks):
            idle_since = time.time()
        elif time.time() - idle_since > IDLE_STOP_HOURS * 3600:
            return 0
        time.sleep(every)


def alive(pid):
    if os.name == "nt":
        out = subprocess.run(["tasklist", "/FI", f"PID eq {pid}", "/NH"], capture_output=True, text=True).stdout
        return str(pid) in out
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def daemon():
    """Starts one detached watcher (none when one already runs); returns at once, prints nothing (hook)."""
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    try:
        if alive(int(PID.read_text())):
            return 0
    except (OSError, ValueError):
        pass
    flags = 0x00000008 | 0x00000200 if os.name == "nt" else 0  # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP
    proc = subprocess.Popen([sys.executable, str(Path(__file__).resolve()), "watch"], cwd=ROOT, creationflags=flags,
                            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                            start_new_session=os.name != "nt")
    PID.write_text(str(proc.pid))
    return 0


def main(argv=None):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")  # the hooks read UTF-8 (Windows consoles default to cp1252)
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("add"); a.add_argument("id"); a.add_argument("title"); a.add_argument("--estimate", type=float)
    s = sub.add_parser("start"); s.add_argument("id"); s.add_argument("title", nargs="?"); s.add_argument("--log"); s.add_argument("--estimate", type=float)
    d = sub.add_parser("done"); d.add_argument("id")
    g = sub.add_parser("progress"); g.add_argument("id"); g.add_argument("pct", type=int)
    b = sub.add_parser("block"); b.add_argument("id"); b.add_argument("reason")
    r = sub.add_parser("remove"); r.add_argument("id")
    sub.add_parser("clear"); sub.add_parser("render"); sub.add_parser("daemon"); sub.add_parser("statusline"); sub.add_parser("remind")
    w = sub.add_parser("watch"); w.add_argument("--every", type=int, default=60)
    args = ap.parse_args(argv)
    if args.cmd == "watch":
        return watch(args.every)
    if args.cmd == "daemon":
        return daemon()
    if args.cmd == "statusline":
        return statusline()
    if args.cmd == "remind":
        print(remind())
        return 0
    tasks, at = load(), now().isoformat()
    t = find(tasks, getattr(args, "id", None)) if hasattr(args, "id") else None
    if args.cmd == "add":
        if not t:
            t = {"id": args.id, "added": at, "state": "todo"}
            tasks.append(t)
        t.update(title=args.title, estimate=args.estimate)
    elif args.cmd == "start":
        if not t:
            t = {"id": args.id, "added": at, "title": args.title or args.id}
            tasks.append(t)
        if t.get("state") != "running" or not t.get("started"):  # a task already running keeps its start
            t["started"] = at
        t.update(state="running", reason=None)
        t.pop("ended", None)
        if args.estimate is not None:
            t.pop("pct", None)  # a new estimate replaces the declared progress
        for key in ("title", "log", "estimate"):
            if getattr(args, key) is not None:
                t[key] = getattr(args, key)
    elif args.cmd == "progress":
        if not t:
            print(f"Tâche inconnue : {args.id}", file=sys.stderr)
            return 1
        t["pct"] = max(0, min(99, args.pct))
    elif args.cmd in ("done", "block"):
        if not t:
            print(f"Tâche inconnue : {args.id}", file=sys.stderr)
            return 1
        if args.cmd == "done" and t.get("state") == "running":
            record(t, now())
        t["state"], t["ended"] = ("done", at) if args.cmd == "done" else ("blocked", at)
        if args.cmd == "block":
            t["reason"] = args.reason
        else:
            t.pop("reason", None)
    elif args.cmd == "remove":
        tasks = [x for x in tasks if x["id"] != args.id]
    elif args.cmd == "clear":
        tasks = [x for x in tasks if x["state"] != "done"]
    if t is not None and args.cmd != "remove":
        t["updated"] = at  # any news of a task: it is not stale
    save(tasks)
    render(tasks)
    save(tasks)
    return 0


if __name__ == "__main__":
    sys.exit(main())
