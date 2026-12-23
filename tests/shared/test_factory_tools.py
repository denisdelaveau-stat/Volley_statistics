"""Tooling of the factory (SYS-FACTORY-40 to -43): the quick check after each edit, the quarantine of flaky tests and
the --quick push gate of tools/targeted_tests.py, the progress lines of a long push."""
import datetime
import importlib.util
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def load(name, rel):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_the_quick_check_picks_the_checks_by_kind_of_file():
    qc = load("quick_check", "tools/quick_check.py")
    labels = lambda rel: [label for label, _ in qc.checks_for(rel)]  # noqa: E731
    assert labels("js/match-mvp.js") == ["eslint", "prettier", "i18n"]
    assert labels("js/i18n/fr.js") == ["i18n"]
    assert "css" in labels("css/match-mvp.css")
    assert "specs" in labels("docs/specs/SYS-FACTORY.md")
    assert labels("tools/targeted_tests.py") == ["python"]
    assert labels("site/index.html") == [] and labels("node_modules/x/y.js") == []


def test_the_quick_check_hook_is_silent_when_right_and_blocks_with_exit_2_when_wrong():
    probe = ROOT / "tests" / "shared" / f"_quick_check_probe_{os.getpid()}.py"
    try:
        for source, code in (("x = 1\n", 0), ("def broken(:\n", 2)):
            probe.write_text(source, encoding="utf-8")
            hook = json.dumps({"tool_name": "Edit", "tool_input": {"file_path": str(probe)}})
            run = subprocess.run([sys.executable, "tools/quick_check.py"], cwd=ROOT, input=hook, capture_output=True,
                                 text=True, encoding="utf-8", timeout=60)
            assert run.returncode == code, run.stdout + run.stderr
            assert (run.stderr == "") == (code == 0)
            if code:
                assert "SYS-FACTORY-40" in run.stderr
    finally:
        probe.unlink(missing_ok=True)


def test_a_failure_that_passes_alone_blocks_unless_it_is_in_a_recent_quarantine(tmp_path, monkeypatch, capsys):
    tt = load("targeted_tests", "tools/targeted_tests.py")
    node = "tests/x/test_y.py::test_z"
    monkeypatch.setattr(tt, "QUARANTINE", tmp_path / "quarantine.txt")
    monkeypatch.setattr(tt, "run_pytest", lambda args: (0, []))  # passes alone
    (tmp_path / "quarantine.txt").write_text("# comment\n", encoding="utf-8")
    assert tt.retry_alone([node]) == 1
    today = datetime.date.today()
    (tmp_path / "quarantine.txt").write_text(f"{node}  {today}  slow page\n", encoding="utf-8")
    assert tt.quarantine() == {node: today}
    assert tt.retry_alone([node]) == 0
    old = today - datetime.timedelta(days=tt.QUARANTINE_DAYS + 1)
    (tmp_path / "quarantine.txt").write_text(f"{node}  {old}  slow page\n", encoding="utf-8")
    assert tt.retry_alone([node]) == 1
    monkeypatch.setattr(tt, "run_pytest", lambda args: (1, [node]))  # fails alone too: a real failure
    (tmp_path / "quarantine.txt").write_text(f"{node}  {today}  slow page\n", encoding="utf-8")
    assert tt.retry_alone([node]) == 1
    out = capsys.readouterr().out
    assert "Instable probable" in out and "Quarantaine expirée" in out and "Échec réel" in out


def test_the_quick_push_gate_keeps_the_screen_tests_named_after_the_file_only():
    tt = load("targeted_tests", "tools/targeted_tests.py")
    py_files = sorted(tt.TESTS.rglob("test_*.py"))
    unit_files = sorted((tt.TESTS / "unit").glob("*.test.js"))
    full, _ = tt.tests_for("coach.js", py_files, unit_files)
    quick, _ = tt.tests_for("coach.js", py_files, unit_files, quick=True)
    assert set(quick) <= set(full) and len(quick) < len(full) / 4
    assert tt.tests_for("js/coach-set-summary.js", py_files, unit_files, quick=True)[0] == {"tests/coach/test_set_summary.py"}
    assert "tests/unit/font-size.test.js" in tt.tests_for("css/spectator-clubs.css", py_files, unit_files, quick=True)[0]
    whole, notes = tt.tests_for("tests/conftest.py", py_files, unit_files, quick=True)
    assert whole == set() and notes  # the whole browser suite is left to the CI, and said


def test_the_progress_lines_count_failed_tests_not_characters():
    pg = load("progress", ".claude/skills/go-build/progress.py")
    state = {"step": 0, "failed": set(), "done": False}
    log = [
        "....E..F..   [ 26%]",
        "Error: something printed by a test, with F and E inside",
        "......       [ 52%]",
        "FAILED tests/a/test_b.py::test_c - AssertionError: x",
        "FAILED tests/a/test_b.py::test_c - AssertionError: x",
        "✖ every key used in the code exists (59.8ms)",
        "1 failed, 340 passed, 29 skipped in 356.20s (0:05:56)",
        "    async def run(self) -> R:",
        "error: failed to push some refs to 'https://github.com/o/r.git'",
    ]
    lines = [e for line in log for e in pg.events(line, state)]
    assert lines[:2] == ["palier : tests à 25 %", "palier : tests à 50 %"]
    assert sum(e.startswith("échec") for e in lines) == 2
    assert lines[-1] == "résultat : push arrêté (2 test(s) en échec)"
    state = {"step": 0, "failed": set(), "done": False}
    assert pg.events(" * [new branch]      match_mvp -> match_mvp", state) == ["résultat : push réussi"]
    assert pg.events("   24a92f1..ad18c8f  factory_speed -> factory_speed", state) == ["résultat : push réussi"]


def test_the_progress_board_shows_each_task_with_its_state_and_time_left(tmp_path, monkeypatch):
    pb = load("progress_board", "tools/progress_board.py")
    monkeypatch.setattr(pb, "STATE_DIR", tmp_path)
    monkeypatch.setattr(pb, "TASKS", tmp_path / "tasks.json")
    monkeypatch.setattr(pb, "BOARD", tmp_path / "AVANCEMENT.md")
    monkeypatch.setattr(pb, "HISTORY", tmp_path / "history.json")
    (tmp_path / "history.json").write_text(json.dumps([{"estimate": 10, "actual": 10}] * 3), encoding="utf-8")  # ×1
    log = tmp_path / "push.log"
    log.write_text("....   [ 25%]\n", encoding="utf-8")
    assert pb.main(["add", "m2", "MVP M2", "--estimate", "120"]) == 0
    assert pb.main(["start", "push", "Push", "--log", str(log)]) == 0
    assert pb.main(["start", "spec", "Spec", "--estimate", "30"]) == 0
    tasks = pb.load()
    t0 = datetime.datetime.fromisoformat(pb.find(tasks, "push")["started"])
    board = pb.render(tasks, at=t0 + datetime.timedelta(minutes=4))
    rows = {line.split(" | ")[0][2:]: line for line in board.splitlines() if line.startswith("| ") and "---" not in line}
    assert "en cours" in rows["Push"] and "25 %" in rows["Push"] and "~12 min" in rows["Push"]  # 4 min for 25 %
    assert "en cours" in rows["Spec"] and "~26 min" in rows["Spec"]
    assert "à faire" in rows["MVP M2"] and "~2 h 00" in rows["MVP M2"]
    assert "temps restant estimé : **2 h 38**" in board
    late = pb.render(tasks, at=t0 + datetime.timedelta(minutes=45))
    # Spec, past its estimate and without news for 45 min: re-estimated from the time spent, and flagged.
    assert "| Spec | en cours |" in late and "~11 min (à vérifier)" in late and "dépassé" not in late
    log.write_text("....   [100%]\n 342 passed, 29 skipped in 61.2s\n * [new branch]      b -> b\n", encoding="utf-8")
    pb.render(tasks)
    assert pb.find(tasks, "push")["state"] == "done"
    log.write_text("error: failed to push some refs\n", encoding="utf-8")
    assert pb.main(["start", "push"]) == 0 and pb.main(["block", "spec", "attend ton choix"]) == 0
    tasks = pb.load()
    pb.render(tasks)
    assert pb.find(tasks, "push")["state"] == "failed"
    assert "bloqué (attend ton choix)" in (tmp_path / "AVANCEMENT.md").read_text(encoding="utf-8")


def test_the_estimates_are_corrected_by_the_measured_ratio_of_finished_tasks(tmp_path, monkeypatch):
    pb = load("progress_board", "tools/progress_board.py")
    for name, value in (("STATE_DIR", tmp_path), ("TASKS", tmp_path / "tasks.json"), ("BOARD", tmp_path / "AVANCEMENT.md"),
                        ("HISTORY", tmp_path / "history.json")):
        monkeypatch.setattr(pb, name, value)
    assert pb.factor() == (pb.PRIOR, 0)  # nothing measured yet: the prior of 2026-12-22
    pb.main(["add", "m3", "MVP M3", "--estimate", "90"])
    assert f"~{pb.minutes(90 * pb.PRIOR)}" in pb.render()
    history = [{"estimate": 60, "actual": a} for a in (36, 60, 48, 600)]  # ratios 0.6, 1.0, 0.8, 10
    assert pb.factor(history) == (0.9, 4)  # median, so one outlier does not move it much
    assert pb.factor([{"estimate": 10, "actual": 100}] * 3) == (2.0, 3)  # clamped between 0.2 and 2
    assert pb.factor([{"estimate": 100, "actual": 5}] * 3) == (0.2, 3)
    # A task running again keeps its start; « done » records its actual time against its estimate.
    pb.main(["start", "m3"])
    tasks = pb.load()
    start = datetime.datetime.fromisoformat(pb.find(tasks, "m3")["started"])
    pb.main(["start", "m3", "--estimate", "60"])
    assert datetime.datetime.fromisoformat(pb.find(pb.load(), "m3")["started"]) == start
    tasks = pb.load()
    pb.find(tasks, "m3")["started"] = (start - datetime.timedelta(minutes=20)).isoformat()
    pb.save(tasks)
    pb.main(["done", "m3"])
    recorded = pb.load_history()[-1]
    assert recorded["estimate"] == 60 and 19.5 <= recorded["actual"] <= 21
    pb.main(["start", "ci_1", "CI", "--estimate", "40"])
    pb.main(["done", "ci_1"])
    assert len(pb.load_history()) == 1  # a CI run is not a measure of the estimates


def test_a_block_keeps_the_time_already_worked(tmp_path, monkeypatch):
    """SYS-FACTORY-50: blocking then starting again never resets the clock of a task."""
    pb = load("progress_board", "tools/progress_board.py")
    for name, value in (("STATE_DIR", tmp_path), ("TASKS", tmp_path / "tasks.json"), ("BOARD", tmp_path / "AVANCEMENT.md"),
                        ("HISTORY", tmp_path / "history.json")):
        monkeypatch.setattr(pb, name, value)
    pb.main(["start", "p3", "P3", "--estimate", "60"])
    tasks = pb.load()
    pb.find(tasks, "p3")["started"] = (pb.now() - datetime.timedelta(minutes=40)).isoformat()
    pb.save(tasks)
    pb.main(["block", "p3", "attend ton choix"])
    assert 39.5 <= pb.find(pb.load(), "p3")["spent"] <= 41
    assert "| 40 min |" in pb.render() or "| 41 min |" in pb.render()
    pb.main(["start", "p3"])
    tasks = pb.load()
    pb.find(tasks, "p3")["started"] = (pb.now() - datetime.timedelta(minutes=10)).isoformat()
    pb.save(tasks)
    pb.main(["done", "p3"])
    assert 49.5 <= pb.load_history()[-1]["actual"] <= 51
    # Under 10 min worked the pace is unknown: the share of the estimate still to do (not « 0 min »).
    pb.main(["start", "p4", "P4", "--estimate", "40"])
    tasks = pb.load()
    pb.find(tasks, "p4")["started"] = (pb.now() - datetime.timedelta(minutes=2)).isoformat()
    pb.save(tasks)
    pb.main(["progress", "p4", "70"])
    assert "~12 min" in pb.render() or "~11 min" in pb.render()


def test_the_time_left_is_estimated_again_as_the_work_goes(tmp_path, monkeypatch):
    pb = load("progress_board", "tools/progress_board.py")
    for name, value in (("STATE_DIR", tmp_path), ("TASKS", tmp_path / "tasks.json"), ("BOARD", tmp_path / "AVANCEMENT.md"),
                        ("HISTORY", tmp_path / "history.json")):
        monkeypatch.setattr(pb, name, value)
    (tmp_path / "history.json").write_text(json.dumps([{"estimate": 10, "actual": 10}] * 3), encoding="utf-8")  # ×1
    pb.main(["start", "m3", "M3", "--estimate", "30"])
    tasks = pb.load()
    t = pb.find(tasks, "m3")
    t0 = datetime.datetime.fromisoformat(t["started"])
    row = lambda board: [l for l in board.splitlines() if l.startswith("| M3 |")][0]  # noqa: E731
    assert "~20 min |" in row(pb.render(tasks, at=t0 + datetime.timedelta(minutes=10)))  # on track
    # Past the estimate with recent news: a quarter of the time spent more, « réestimé », never « 0 ».
    t["updated"] = (t0 + datetime.timedelta(minutes=35)).isoformat()
    assert "~10 min (réestimé)" in row(pb.render(tasks, at=t0 + datetime.timedelta(minutes=40)))
    # The progress declared at a step wins: 60 % after 12 min leaves 8 min.
    t["pct"], t["updated"] = 60, (t0 + datetime.timedelta(minutes=12)).isoformat()
    assert "60 %" in row(pb.render(tasks, at=t0 + datetime.timedelta(minutes=12))) and "~8 min (réestimé)" in row(
        pb.render(tasks, at=t0 + datetime.timedelta(minutes=12)))
    # No news for more than 20 min: « à vérifier ».
    assert "(à vérifier)" in row(pb.render(tasks, at=t0 + datetime.timedelta(minutes=40)))
    # The command « progress » records it, and a finished task no longer shows its old reason.
    assert pb.main(["progress", "m3", "50"]) == 0 and pb.find(pb.load(), "m3")["pct"] == 50
    pb.main(["block", "m3", "attend ton OK"])
    pb.main(["start", "m3"])
    pb.main(["done", "m3"])
    board = (tmp_path / "AVANCEMENT.md").read_text(encoding="utf-8")
    assert "attend" not in board
    # A finished task leaves the board (product owner, 2026-12-22).
    assert "| fait |" not in board


def test_the_status_line_prints_the_usage_of_the_plan_and_the_board_does_not(tmp_path, monkeypatch, capsys):
    import io

    pb = load("progress_board", "tools/progress_board.py")
    for name, value in (("STATE_DIR", tmp_path), ("TASKS", tmp_path / "tasks.json"), ("BOARD", tmp_path / "AVANCEMENT.md"),
                        ("HISTORY", tmp_path / "history.json")):
        monkeypatch.setattr(pb, name, value)
    # Signed in with an API key, or before the first answer: no limits.
    assert pb.statusline(io.StringIO('{"model": {"id": "x"}}')) == 0
    assert "pas encore relevé" in capsys.readouterr().out
    reset = datetime.datetime(2026, 12, 22, 15, 30).timestamp()
    data = {"rate_limits": {"five_hour": {"used_percentage": 42.4, "resets_at": reset},
                            "seven_day": {"used_percentage": 17, "resets_at": reset}}}
    assert pb.statusline(io.StringIO(json.dumps(data))) == 0
    assert capsys.readouterr().out.strip() == "Usage : crédits Claude, session (5 h) 42 % consommés (reset 15:30) · semaine 17 % consommés (reset 22/12 15:30)"
    # Only the week given: the session part is left out.
    assert pb.statusline(io.StringIO(json.dumps({"rate_limits": {"seven_day": {"used_percentage": 3}}}))) == 0
    assert capsys.readouterr().out.strip() == "Usage : crédits Claude, semaine 3 % consommés"
    # The board shows no usage (product owner, 2026-12-22: « enlève usage de la page avancement »).
    assert "Usage" not in pb.render([]) and not (tmp_path / "usage.json").exists()


def test_the_board_reminds_claude_of_its_state_at_each_message(tmp_path, monkeypatch):
    pb = load("progress_board", "tools/progress_board.py")
    for name, value in (("STATE_DIR", tmp_path), ("TASKS", tmp_path / "tasks.json"), ("BOARD", tmp_path / "AVANCEMENT.md"),
                        ("HISTORY", tmp_path / "history.json")):
        monkeypatch.setattr(pb, name, value)
    assert "aucune tâche en cours ni à faire" in pb.remind([])
    assert pb.main(["start", "srv", "Serveur", "--estimate", "40"]) == 0
    assert pb.main(["add", "app", "App", "--estimate", "20"]) == 0
    tasks = pb.load()
    t0 = datetime.datetime.fromisoformat(pb.find(tasks, "srv")["started"])
    line = pb.remind(tasks, at=t0 + datetime.timedelta(minutes=7))
    assert "1 en cours (Serveur), 1 à faire, dernière mise à jour il y a 7 min" in line and "progress" in line
    # A step declared at once: the time left keeps the estimate until a minute has passed, never « 0 ».
    assert pb.main(["progress", "srv", "10"]) == 0
    tasks = pb.load()
    row = [l for l in pb.render(tasks, at=t0).splitlines() if l.startswith("| Serveur")][0]
    assert "~0 min" not in row
    settings = json.loads((ROOT / ".claude" / "settings.json").read_text(encoding="utf-8"))
    assert "progress_board.py\\\" remind" in json.dumps(settings["hooks"]["UserPromptSubmit"]) or \
        "remind" in settings["hooks"]["UserPromptSubmit"][0]["hooks"][0]["command"]
