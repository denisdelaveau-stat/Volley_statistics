"""The report and the mail of the nightly non-regression run (SYS-QA-22, tools/nightly_report.py, tools/send_report.py):
the verdict, the problems to handle (a real failure, an unstable test that passes alone, a failed job, a skipped test,
a slow test, an expired quarantine, a vulnerable dependency), every test with its time, the text escaped; the mail has
the subject « Nightly Non Regression » and is not sent without its secrets."""
import datetime as dt
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def _tool(name):
    spec = importlib.util.spec_from_file_location(name + "_tool", ROOT / "tools" / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


nightly_report = _tool("nightly_report")
send_report = _tool("send_report")

UNIT = """<?xml version="1.0"?><testsuites>
<testcase name="adds" time="0.01" classname="test" file="D:\\repo\\tests\\unit\\a.test.js"/>
<testcase name="&lt;b&gt;escaped&lt;/b&gt;" time="0.02" classname="test" file="/home/runner/work/x/tests/unit/b.test.js"/>
</testsuites>"""
BROWSER = """<?xml version="1.0"?><testsuites><testsuite name="pytest">
<testcase classname="tests.home.test_x" name="test_ok" time="20.5"/>
<testcase classname="tests.home.test_x" name="test_real" time="1"><failure message="assert 1 == 2">trace</failure></testcase>
<testcase classname="tests.home.test_x.TestGroup" name="test_unstable" time="2"><failure message="timeout"/></testcase>
<testcase classname="tests.home.test_y" name="test_skip" time="0"><skipped message="needs the server"/></testcase>
</testsuite></testsuites>"""
RERUN = """<?xml version="1.0"?><testsuites><testsuite name="pytest">
<testcase classname="tests.home.test_x" name="test_real" time="1"><failure message="assert 1 == 2"/></testcase>
<testcase classname="tests.home.test_x.TestGroup" name="test_unstable" time="2"/>
</testsuite></testsuites>"""


def results(tmp_path):
    (tmp_path / "junit-unit").mkdir()
    (tmp_path / "junit-unit" / "unit.xml").write_text(UNIT, encoding="utf-8")
    (tmp_path / "junit-browser-0").mkdir()
    (tmp_path / "junit-browser-0" / "browser-0.xml").write_text(BROWSER, encoding="utf-8")
    (tmp_path / "junit-browser-0" / "rerun-0.xml").write_text(RERUN, encoding="utf-8")
    audit = tmp_path / "audit.json"
    audit.write_text(json.dumps({"vulnerabilities": {"left-pad": {"severity": "high", "isDirect": True}}}))
    return audit


def test_the_report_gives_the_verdict_the_problems_and_every_test(tmp_path, monkeypatch):
    audit = results(tmp_path)
    quarantine = tmp_path / "quarantine.txt"
    quarantine.write_text("# comment\ntests/home/test_z.py::test_old  2026-12-01  page read before load\n", encoding="utf-8")
    monkeypatch.setattr(nightly_report, "quarantine_expired", lambda today: nightly_report._expired(today, quarantine))
    page, green = nightly_report.build(tmp_path, audit, "88fc795abcdef", "", {"Base de données": "failure"},
                                       dt.date(2026, 12, 31))
    assert not green and "ROUGE : 2 échec(s) à traiter" in page
    problems = page[page.index("Problèmes à traiter"):page.index("Les 25 tests")]
    assert "Échec</td><td>tests/home/test_x.py::test_real" in problems and "assert 1 == 2" in problems
    assert "Instable</td><td>tests/home/test_x.py::test_unstable" in problems
    assert "Étape en échec</td><td>Base de données" in problems
    assert "Lent</td><td>tests/home/test_x.py::test_ok" in problems
    assert "Ignoré</td><td>tests/home/test_y.py::test_skip" in problems and "needs the server" in problems
    assert "Quarantaine expirée" in problems and "Dépendance</td><td>left-pad : faille high (directe)" in problems
    assert "Tous les tests (6)" in page and "tests/unit/a.test.js" in page and "Navigateur, partie 1 sur 3" in page
    assert "<b>escaped</b>" not in page and "&lt;b&gt;escaped&lt;/b&gt;" in page


def test_a_night_without_failure_is_green_and_a_night_without_results_is_not(tmp_path):
    (tmp_path / "unit.xml").write_text(UNIT, encoding="utf-8")
    page, green = nightly_report.build(tmp_path, None, "abc", "", {"Tests": "success"}, dt.date(2026, 12, 31))
    assert green and "VERT : aucune régression" in page and "Problèmes à traiter (0)" in page
    empty = tmp_path / "empty"
    empty.mkdir()
    page, green = nightly_report.build(empty, None, "abc", "", {}, dt.date(2026, 12, 31))
    assert not green and "Aucun résultat" in page


def test_the_mail_has_its_subject_the_page_and_the_attachment_and_needs_its_secrets(tmp_path, monkeypatch, capsys):
    msg = send_report.message("<p>ok</p>", "ci@example.org", "owner@example.org")
    assert msg["Subject"] == "Nightly Non Regression"
    assert [p.get_content_type() for p in msg.iter_parts()] == ["multipart/alternative", "text/html"]
    assert msg.get_payload()[1].get_filename() == "report.html"
    for key in ("SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "MAIL_TO"):
        monkeypatch.delenv(key, raising=False)
    page = tmp_path / "report.html"
    page.write_text("<p>ok</p>", encoding="utf-8")
    assert send_report.main([str(page)]) == 1
    assert "secrets missing" in capsys.readouterr().err
