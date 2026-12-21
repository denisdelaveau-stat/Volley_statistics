"""Generator of the public site: site/index.html (French) and site/en/index.html (English).

Sources (edit these, never the generated pages):
- tools/site/template.html  the page, one tag or text per line; the lines are joined with nothing, so a line keeps its
                            spaces exactly. Placeholders:
                              {{lang}}  fr or en
                              {{root}}  '' for the French page, '../' for the English page (site/en/)
                              {{key}}   a text of tools/site/content.json, in the language of the page
- tools/site/content.json   { key: { "fr": ..., "en": ... } }, HTML text (entities allowed), in the order of the page.
- site/style.css, site/img/, site/downloads/: plain files, used as they are.

Usage:
  python tools/site_gen.py           write the two pages
  python tools/site_gen.py --check   exit 1 when a committed page differs from what the sources give
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools" / "site"
PAGES = {"fr": ROOT / "site" / "index.html", "en": ROOT / "site" / "en" / "index.html"}
PREFIX = {"fr": "", "en": "../"}
PLACEHOLDER = re.compile(r"\{\{([\w.-]+)\}\}")


def load() -> tuple[str, dict]:
    template = (SRC / "template.html").read_text(encoding="utf-8")
    content = json.loads((SRC / "content.json").read_text(encoding="utf-8"))
    return template, content


def render(lang: str, template: str, content: dict) -> str:
    page = "".join(template.splitlines())  # CRLF or LF: git may check the template out either way
    missing: list[str] = []

    def fill(match: re.Match) -> str:
        key = match.group(1)
        if key == "lang":
            return lang
        if key == "root":
            return PREFIX[lang]
        if key not in content or lang not in content[key]:
            missing.append(key)
            return ""
        return content[key][lang]

    page = PLACEHOLDER.sub(fill, page)
    if missing:
        raise SystemExit("site_gen: no %s text for %s" % (lang, ", ".join(missing)))
    return page


def unused(template: str, content: dict) -> list[str]:
    used = set(PLACEHOLDER.findall(template))
    return [k for k in content if k not in used]


def main(argv: list[str]) -> int:
    check = "--check" in argv
    template, content = load()
    spare = unused(template, content)
    if spare:
        print("site_gen: texts not used by the template: " + ", ".join(spare))
        return 1
    differs = []
    for lang, path in PAGES.items():
        page = render(lang, template, content)
        current = path.read_text(encoding="utf-8") if path.exists() else None
        if current == page:
            continue
        if check:
            differs.append(str(path.relative_to(ROOT)))
        else:
            path.write_text(page, encoding="utf-8", newline="")
            print("site_gen: wrote " + str(path.relative_to(ROOT)))
    if differs:
        print("site_gen: generated pages out of date (run python tools/site_gen.py): " + ", ".join(differs))
        return 1
    if check:
        print("site_gen: the two pages match their sources")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
