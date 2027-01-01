"""The user guides in the 9 languages (SYS-I18N-21): each translation keeps the structure of the English guide, every
picture it shows exists, and its PDF is in site/downloads (tools/guide_pdf.py)."""
from __future__ import annotations

import ast
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
# GUIDES of tools/guide_pdf.py, read from its source: importing it needs « markdown » and Playwright, which the test
# jobs do not install.
GUIDES = next(
    ast.literal_eval(node.value)
    for node in ast.parse((ROOT / "tools" / "guide_pdf.py").read_text(encoding="utf-8")).body
    if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "GUIDES"
)

GUIDES_DIR = ROOT / "docs" / "guides"


def shape(text: str):
    """What a translation must keep: the headings levels, the pictures in order, the rows and columns of each table."""
    heads = [len(m.group(1)) for m in re.finditer(r"^(#{1,3}) ", text, re.M)]
    # The same picture, whatever the language it was taken in (img/en/x.jpg or img/de/x.jpg).
    imgs = [re.sub(r"img/[a-z]{2}/", "img/*/", i) for i in re.findall(r'<img src="([^"]+)"', text)]
    tables, rows = [], []
    for line in text.splitlines() + [""]:
        if line.startswith("|"):
            rows.append(line.count("|"))
        elif rows:
            tables.append(tuple(rows))
            rows = []
    return heads, imgs, tables


def test_the_nine_languages_have_a_guide():
    assert sorted(GUIDES) == sorted(["fr", "en", "de", "it", "es", "pl", "el", "tr", "nl"])


@pytest.mark.parametrize("lang", [code for code in GUIDES if code not in ("fr", "en")])
def test_each_translation_keeps_the_structure_of_the_english_guide(lang):
    english = shape((GUIDES_DIR / GUIDES["en"][0]).read_text(encoding="utf-8"))
    text = (GUIDES_DIR / GUIDES[lang][0]).read_text(encoding="utf-8")
    heads, imgs, tables = shape(text)
    assert heads == english[0], "headings"
    assert imgs == english[1], "pictures"
    assert tables == english[2], "tables"
    assert "2027" in text.split("</div>", 1)[0], "date of the version on the cover"


@pytest.mark.parametrize("lang", list(GUIDES))
def test_every_picture_and_the_pdf_exist(lang):
    src, pdf, _ = GUIDES[lang]
    text = (GUIDES_DIR / src).read_text(encoding="utf-8")
    for img in re.findall(r'<img src="([^"]+)"', text):
        assert (GUIDES_DIR / img).resolve().is_file(), img
    assert (ROOT / "site" / "downloads" / pdf).is_file(), pdf
    assert not re.search(r"\bgratuit|\bfree\b", text, re.I), "never « gratuit » / « free » in public texts"


@pytest.mark.parametrize("lang", [code for code in GUIDES if code != "fr"])
def test_a_picture_taken_in_the_language_of_the_guide_is_the_one_shown(lang):
    # SYS-I18N-23: img/<lang>/<name> when that screenshot exists, else the English one.
    text = (GUIDES_DIR / GUIDES[lang][0]).read_text(encoding="utf-8")
    for img in re.findall(r'<img src="([^"]+)"', text):
        own = (GUIDES_DIR / re.sub(r"img/[a-z]{2}/", f"img/{lang}/", img)).resolve()
        assert f"img/{lang}/" in img or not own.is_file(), (img, "has a picture in its own language")
