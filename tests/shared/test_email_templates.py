"""The e-mails of the sign-in in the 9 languages (SYS-I18N-22): the templates are what tools/email_templates.py gives,
each holds one branch per language chosen by `.Data.lang`, and an account without a language keeps the French then
English text."""
from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
KINDS = ["magic-link", "confirm-signup", "recovery"]
LANGS = ["de", "it", "es", "pl", "el", "tr", "nl", "en"]


def read(kind):
    return (ROOT / "supabase" / "email-templates" / f"{kind}.html").read_text(encoding="utf-8")


def branches(text):
    """{lang: html} of the template, as Supabase would fill it (« fr » for the default branch)."""
    body = text.split('{{ $l := printf "%v" .Data.lang }}', 1)[1].split("{{ end }}", 1)[0]
    parts = re.split(r'\{\{ (?:if|else if) eq \$l "([a-z]{2})" \}\}|\{\{ else \}\}', body)
    out, i = {}, 1
    while i < len(parts):
        lang = parts[i] or "fr"
        out[lang] = parts[i + 1]
        i += 2
    return out


def test_the_templates_are_what_the_generator_gives():
    r = subprocess.run([sys.executable, str(ROOT / "tools" / "email_templates.py"), "--check"], capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr


@pytest.mark.parametrize("kind", KINDS)
def test_one_branch_per_language_each_with_its_link(kind):
    found = branches(read(kind))
    assert sorted(found) == sorted(LANGS + ["fr"])
    for lang, html in found.items():
        assert html.count("{{ .ConfirmationURL }}") == 2, lang  # the main button and the one of the second language
        assert html.count("<h1") == 1 and html.count("<h2") == 1, lang
        assert not re.search(r"gratuit|\bfree\b", html, re.I), lang
    assert "Voll<span" in read(kind) and read(kind).count("{{ end }}") == 1


@pytest.mark.parametrize("kind", KINDS)
def test_an_account_without_a_language_keeps_french_then_english(kind):
    fr = branches(read(kind))["fr"]
    assert fr.index("<h1") < fr.index("<hr") < fr.index("<h2")
    assert re.search(r"Votre lien|Confirmez|Choisissez", fr.split("<hr", 1)[0])
    assert re.search(r"Your VollEYes|Confirm your|Choose a new", fr.split("<hr", 1)[1])
