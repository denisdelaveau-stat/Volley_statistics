"""tools/js_coverage.py (SYS-QA-20): the lines of code of a file, the merge of the workers and the floor."""
from __future__ import annotations

import base64
import importlib.util
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("js_coverage_tool", ROOT / "tools" / "js_coverage.py")
js_coverage = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(js_coverage)


def dump(folder, name, path, cells):
    cells = np.array(cells, dtype=bool)
    data = {path: {"size": int(cells.size), "bits": base64.b64encode(np.packbits(cells).tobytes()).decode("ascii")}}
    (folder / f"{name}.json").write_text(json.dumps(data), encoding="utf-8")


def test_comments_and_blank_lines_are_not_code_and_offsets_count_utf16_units():
    text = "// note\nvar a = 1;\n\n/* block\n still */\n  b(); // ⚽\nc('🏐');\n"
    lines = js_coverage.code_lines(text)
    assert [text.encode("utf-16-le")[2 * s : 2 * e].decode("utf-16-le").strip() for s, e in lines] == [
        "var a = 1;",
        "b(); // ⚽",
        "c('🏐');",
    ]


def test_a_character_run_by_any_worker_is_covered_and_the_floor_fails_the_run(tmp_path, capsys):
    dump(tmp_path, "gw0", "js/a.js", [1, 0, 0, 0])
    dump(tmp_path, "gw1", "js/a.js", [0, 0, 1, 0])
    merged = js_coverage.merge(tmp_path)
    assert merged["js/a.js"].tolist() == [True, False, True, False]
    assert js_coverage.main([str(tmp_path), "--min", "101"]) == 1
    assert "Sous le plancher" in capsys.readouterr().out


def test_the_app_files_leave_out_tests_libraries_data_and_the_service_worker():
    files = js_coverage.app_files()
    assert "runtime-input.js" in files and "js/admin.js" in files
    assert not [f for f in files if f.startswith(("tests/", "vendor/", "js/i18n/", "tools/")) or f == "sw.js"]


def test_a_page_script_url_gives_its_path_in_the_repository_on_any_system():
    import js_coverage as page_coverage  # tests/support, on the path through tests/conftest.py

    assert page_coverage._relative((ROOT / "js" / "shared-dom.js").as_uri()) == "js/shared-dom.js"
    assert page_coverage._relative((ROOT / "tests" / "support" / "blank.html").as_uri()) is None
    assert page_coverage._relative("https://example.org/a.js") is None
