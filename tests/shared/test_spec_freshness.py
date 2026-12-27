"""tools/spec_freshness.py (SYS-FACTORY-57): the sources of a spec are read from its header, and a spec is late when
one of them really changed after its « Last review »."""
from __future__ import annotations

import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("spec_freshness", ROOT / "tools" / "spec_freshness.py")
spec_freshness = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(spec_freshness)


def test_the_sources_are_the_paths_of_the_header_and_a_bare_file_name_is_found_in_the_repository():
    text = (
        "| Last review | 2026-12-27 |\n"
        "| Source of truth | `tools/spec_bump.py`, `049_security_pass.sql` (functions), `window.VolleyAdmin`, `js/`,"
        " `missing/nowhere.js` |\n"
    )
    assert spec_freshness.header(text, "Last review") == "2026-12-27"
    assert spec_freshness.sources(text) == ["js", "supabase/migrations/049_security_pass.sql", "tools/spec_bump.py"]


def test_every_spec_has_a_review_date_and_sources_and_the_report_names_only_real_changes():
    rows = spec_freshness.specs()
    assert len(rows) > 40
    for name, day, paths in rows:
        assert len(day) == 10 and paths, name
    for late in spec_freshness.late():
        assert late["lines"] > 0 and late["commits"], late["spec"]
