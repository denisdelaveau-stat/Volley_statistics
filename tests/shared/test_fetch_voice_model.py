"""tools/fetch_voice_model.py (SYS-ARCH-01): the voice model comes from its GitHub release, checked by its SHA-256."""
from __future__ import annotations

import hashlib
import importlib.util
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("fetch_voice_model", ROOT / "tools" / "fetch_voice_model.py")
fetch_voice_model = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(fetch_voice_model)


def test_the_model_is_written_only_when_its_digest_is_the_expected_one(tmp_path):
    source = tmp_path / "source.bin"
    source.write_bytes(b"model bytes")
    good = hashlib.sha256(b"model bytes").hexdigest()
    target = fetch_voice_model.fetch(tmp_path / "out", url=source.as_uri(), expected=good)
    assert target.read_bytes() == b"model bytes"
    # Already there and right: kept as it is.
    assert fetch_voice_model.fetch(tmp_path / "out", url="file:///nowhere", expected=good) == target
    with pytest.raises(SystemExit, match="Empreinte inattendue"):
        fetch_voice_model.fetch(tmp_path / "bad", url=source.as_uri(), expected="0" * 64)
    assert not list((tmp_path / "bad").iterdir())


def test_the_release_and_the_app_name_the_same_file():
    engine = (ROOT / "js" / "voice-engine.js").read_text(encoding="utf-8")
    assert "modelUrl: 'models/" + fetch_voice_model.NAME + "'" in engine
    assert fetch_voice_model.URL.endswith("/releases/download/voice-model-fr-0.22/" + fetch_voice_model.NAME)
    assert "tools/fetch_voice_model.py --dest _site/models" in (ROOT / ".github" / "workflows" / "pages.yml").read_text(
        encoding="utf-8"
    )
