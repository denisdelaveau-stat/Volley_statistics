"""Generator of the public site: site/index.html (French) and site/<code>/index.html for the 8 other languages.

Sources (edit these, never the generated pages):
- tools/site/template.html  the page, one tag or text per line; the lines are joined with nothing, so a line keeps its
                            spaces exactly. Placeholders:
                              {{lang}}  the code of the language (fr, en, de, it, es, pl, el, tr, nl)
                              {{root}}  '' for the French page, '../' for the others (site/<code>/)
                              {{img}}   the folder of the screenshots of the language (site/img/<code>/); a picture
                                        missing there is taken from site/img/en/ (own_images)
                              {{key}}   a text of tools/site/content.json, in the language of the page
                              {{langmenu}}, {{langfoot}}  the choice of language (variant E, SYS-I18N-15): the menu
                                        « FR ▾ » of the header and every language in the footer, each with its flag;
                                        only the languages that have a page are listed
- tools/site/content.json   { key: { "fr": ..., "en": ..., "de": ... } } (the 9 languages), HTML text (entities allowed), in the order of the page.
- site/style.css, site/img/, site/downloads/: plain files, used as they are.

Usage:
  python tools/site_gen.py           write the nine pages
  python tools/site_gen.py --check   exit 1 when a committed page differs from what the sources give
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools" / "site"
# The 9 languages of the product, in their order and in their own language (SYS-I18N-01); same flags as the app.
LANGUAGES = [("fr", "Français"), ("en", "English"), ("de", "Deutsch"), ("it", "Italiano"), ("es", "Español"),
             ("pl", "Polski"), ("el", "Ελληνικά"), ("tr", "Türkçe"), ("nl", "Nederlands")]
PAGES = {code: ROOT / "site" / ("index.html" if code == "fr" else code + "/index.html") for code, _ in LANGUAGES}
PREFIX = {code: "" if code == "fr" else "../" for code, _ in LANGUAGES}
# Screenshots of the app: site/img/<code>/ for each language; a picture not taken in that language is the English one.
IMG_DIR = ROOT / "site" / "img"
IMG_PATH = re.compile(r"img/([a-z]{2})/([\w.-]+)")


def own_images(page: str, lang: str) -> str:
    """img/<lang>/<name> where that file exists, else img/en/<name>."""

    def pick(m: re.Match) -> str:
        code, name = m.groups()
        return m.group(0) if code != lang or (IMG_DIR / code / name).exists() else "img/en/" + name

    return IMG_PATH.sub(pick, page)


def _bands(colours: list[str], vertical: bool = False) -> str:
    n = len(colours)
    if vertical:
        return "".join('<rect x="%d" width="1" height="%g" fill="%s"/>' % (i, n * 2 / 3, c) for i, c in enumerate(colours))
    return "".join('<rect y="%d" width="%g" height="1" fill="%s"/>' % (i, n * 3 / 2, c) for i, c in enumerate(colours))


FLAGS = {
    "fr": ("0 0 3 2", _bands(["#0055a4", "#fff", "#ef4135"], True)),
    "en": ("0 0 60 30", '<rect width="60" height="30" fill="#012169"/><path d="M0 0l60 30M60 0L0 30" stroke="#fff"'
           ' stroke-width="6"/><path d="M0 0l60 30M60 0L0 30" stroke="#c8102e" stroke-width="2.4"/><path d="M30 0v30M0'
           ' 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#c8102e" stroke-width="6"/>'),
    "de": ("0 0 4.5 3", _bands(["#000", "#dd0000", "#ffce00"])),
    "it": ("0 0 3 2", _bands(["#009246", "#fff", "#ce2b37"], True)),
    "es": ("0 0 3 2", '<rect width="3" height="2" fill="#aa151b"/><rect y=".5" width="3" height="1" fill="#f1bf00"/>'),
    "pl": ("0 0 3 2", '<rect width="3" height="2" fill="#dc143c"/><rect width="3" height="1" fill="#fff"/>'),
    "el": ("0 0 27 18", '<rect width="27" height="18" fill="#0d5eaf"/><path d="M0 3h27M0 9h27M0 15h27" stroke="#fff"'
           ' stroke-width="2"/><rect width="10" height="10" fill="#0d5eaf"/><path d="M5 0v10M0 5h10" stroke="#fff"'
           ' stroke-width="2"/>'),
    "tr": ("0 0 30 20", '<rect width="30" height="20" fill="#e30a17"/><circle cx="11" cy="10" r="5" fill="#fff"/>'
           '<circle cx="12.25" cy="10" r="4" fill="#e30a17"/><path fill="#fff" d="M15.6 10l3.9-1.3-2.4 3.3V8l2.4'
           ' 3.3z"/>'),
    "nl": ("0 0 4.5 3", _bands(["#ae1c28", "#fff", "#21468b"])),
}


def flag(code: str) -> str:
    box, body = FLAGS[code]
    return ('<svg class="lang-flag" viewBox="%s" preserveAspectRatio="none" aria-hidden="true" focusable="false">%s'
            "</svg>" % (box, body))


def page_of(target: str, lang: str) -> str:
    """Address of the page in `target` seen from the page in `lang`."""
    return PREFIX[lang] + ("index.html" if target == "fr" else target + "/index.html")


def language_choice(lang: str, content: dict) -> tuple[str, str]:
    """The menu of the header and the list of the footer (variant E of the product owner, 2026-12-31)."""
    offered = [(code, name) for code, name in LANGUAGES if code in PAGES]
    label, choose = content["head.09"][lang], content["head.10"][lang]
    items = "".join(
        '<li><a href="%s" hreflang="%s" lang="%s" data-lang-link%s>%s<span>%s</span><small>%s</small></a></li>'
        % (page_of(code, lang), code, code, ' aria-current="page"' if code == lang else "", flag(code), name,
           code.upper())
        for code, name in offered
    )
    current = dict(LANGUAGES)[lang]
    menu = (
        '<div class="langsel"><button type="button" class="lang" aria-haspopup="true" aria-expanded="false"'
        ' aria-controls="langMenu" aria-label="%s : %s">%s%s<span aria-hidden="true"> ▾</span></button>'
        '<ul class="langmenu" id="langMenu" hidden aria-label="%s">%s</ul></div>'
        % (choose, current, flag(lang), lang.upper(), label, items)
    )
    foot = '<nav class="langfoot" aria-label="%s">%s</nav>' % (
        label,
        "".join(
            '<a href="%s" hreflang="%s" lang="%s" data-lang-link%s>%s%s</a>'
            % (page_of(code, lang), code, code, ' aria-current="page"' if code == lang else "", flag(code), name)
            for code, name in offered
        ),
    )
    return menu, foot
PLACEHOLDER = re.compile(r"\{\{([\w.-]+)\}\}")


def load() -> tuple[str, dict]:
    template = (SRC / "template.html").read_text(encoding="utf-8")
    content = json.loads((SRC / "content.json").read_text(encoding="utf-8"))
    return template, content


def render(lang: str, template: str, content: dict) -> str:
    page = "".join(template.splitlines())  # CRLF or LF: git may check the template out either way
    missing: list[str] = []
    menu, foot = language_choice(lang, content)

    def fill(match: re.Match) -> str:
        key = match.group(1)
        if key == "lang":
            return lang
        if key == "root":
            return PREFIX[lang]
        if key == "img":
            return lang
        if key == "langmenu":
            return menu
        if key == "langfoot":
            return foot
        if key not in content or lang not in content[key]:
            missing.append(key)
            return ""
        return content[key][lang]

    page = own_images(PLACEHOLDER.sub(fill, page), lang)
    if missing:
        raise SystemExit("site_gen: no %s text for %s" % (lang, ", ".join(missing)))
    return page


def unused(template: str, content: dict) -> list[str]:
    used = set(PLACEHOLDER.findall(template)) | {"head.09", "head.10"}  # the labels of the choice of language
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
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(page, encoding="utf-8", newline="")
            print("site_gen: wrote " + str(path.relative_to(ROOT)))
    if differs:
        print("site_gen: generated pages out of date (run python tools/site_gen.py): " + ", ".join(differs))
        return 1
    if check:
        print("site_gen: the %d pages match their sources" % len(PAGES))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
