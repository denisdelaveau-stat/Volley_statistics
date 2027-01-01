"""PDF of the user guides: docs/guides/GUIDE_UTILISATEUR_FR.md and USER_GUIDE_<CODE>.md (9 languages) -> site/downloads/.

    python tools/guide_pdf.py [fr en de it es pl el tr nl]

The screenshots are files of docs/guides/img/<lang>/ (taken by tools/site_shots.py, names guide_*) and of site/img/
(the pictures of the public site). Needs the Python package « markdown » and Playwright (Chromium); PyMuPDF writes the title and author."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from db_pdf import ROOT, render  # noqa: E402

GUIDES = {
    "fr": ("GUIDE_UTILISATEUR_FR.md", "VollEYes_Guide_Utilisateur_FR.pdf", "VollEYes · Guide utilisateur"),
    "en": ("USER_GUIDE_EN.md", "VollEYes_User_Guide_EN.pdf", "VollEYes · User guide"),
    # The 7 other languages of the app (SYS-I18N-21): translated from the English guide, English screenshots for now.
    "de": ("USER_GUIDE_DE.md", "VollEYes_User_Guide_DE.pdf", "VollEYes · Benutzerhandbuch"),
    "it": ("USER_GUIDE_IT.md", "VollEYes_User_Guide_IT.pdf", "VollEYes · Guida utente"),
    "es": ("USER_GUIDE_ES.md", "VollEYes_User_Guide_ES.pdf", "VollEYes · Guía del usuario"),
    "pl": ("USER_GUIDE_PL.md", "VollEYes_User_Guide_PL.pdf", "VollEYes · Przewodnik użytkownika"),
    "el": ("USER_GUIDE_EL.md", "VollEYes_User_Guide_EL.pdf", "VollEYes · Οδηγός χρήσης"),
    "tr": ("USER_GUIDE_TR.md", "VollEYes_User_Guide_TR.pdf", "VollEYes · Kullanım kılavuzu"),
    "nl": ("USER_GUIDE_NL.md", "VollEYes_User_Guide_NL.pdf", "VollEYes · Gebruikershandleiding"),
}

CSS = """
.cover { break-after: page; }
.cover h1 { font-size: 30pt; border: 0; margin: 40mm 0 4px; }
.cover .sub { font-size: 13pt; color: #0b3d75; margin: 0 0 6px; }
.cover .meta { color: #6b7a90; font-size: 9pt; margin: 0 0 18mm; }
.brand img { height: 44px; }
h2 { break-before: page; }
.cover + h2 { break-before: auto; }
.shots { display: grid; gap: 8mm; margin: 6px 0 14px; break-inside: avoid; justify-content: center; }
.shots.one { grid-template-columns: 95mm; }
.shots.two { grid-template-columns: repeat(2, 80mm); }
.shots.three { grid-template-columns: repeat(3, 54mm); }
.shots figure { margin: 0; }
.shots img { width: 100%; max-height: 105mm; object-fit: contain; object-position: top; border-radius: 6px;
  border: 1px solid #c9d3e3; background: #071a34; display: block; }
.shots figcaption { font-size: 8.4pt; color: #4a5b74; margin-top: 3px; font-style: italic; }
"""


def main():
    langs = sys.argv[1:] or list(GUIDES)
    for lang in langs:
        src, out, footer = GUIDES[lang]
        pdf = ROOT / "site" / "downloads" / out
        render(ROOT / "docs" / "guides" / src, pdf, footer, lang, CSS)
        stamp(pdf, footer.replace(" · ", " – "))


def stamp(pdf, title):
    """Title and author in the properties of the PDF (Chromium leaves them empty). Needs PyMuPDF; skipped without it."""
    try:
        import pymupdf
    except ImportError:
        print("PyMuPDF missing: the PDF properties stay empty")
        return
    doc = pymupdf.open(pdf)
    doc.set_metadata({**doc.metadata, "title": title, "author": "VollEYes", "subject": title})
    doc.saveIncr()
    doc.close()


if __name__ == "__main__":
    main()
