"""PDF of the database guide: docs/BASE_DE_DONNEES.md -> docs/VollEYes_Base_de_donnees.pdf.

    python tools/db_pdf.py

Needs the Python package « markdown » and Playwright (Chromium). The Mermaid diagrams are drawn in the page by the
Mermaid library (loaded from jsDelivr), so the run needs the network."""
from __future__ import annotations

import html
import re
from pathlib import Path

import markdown
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "docs" / "BASE_DE_DONNEES.md"
OUT = ROOT / "docs" / "VollEYes_Base_de_donnees.pdf"
MERMAID = "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"

CSS = """
@page { size: A4; margin: 16mm 14mm 18mm; }
body { font: 10pt/1.45 'Segoe UI', Arial, sans-serif; color: #10233f; }
h1 { font-size: 21pt; color: #071a34; border-bottom: 3px solid #f2a900; padding-bottom: 6px; }
h2 { font-size: 14pt; color: #071a34; margin-top: 22px; border-bottom: 1px solid #c9d3e3; padding-bottom: 3px; break-after: avoid; }
h3 { font-size: 11.5pt; color: #0b3d75; margin-top: 16px; break-after: avoid; }
table { border-collapse: collapse; width: 100%; margin: 8px 0 12px; font-size: 8.6pt; }
th, td { border: 1px solid #c9d3e3; padding: 3px 5px; vertical-align: top; text-align: left; }
th { background: #eef2f8; }
tr { break-inside: avoid; }
code { font: 8.6pt Consolas, monospace; background: #f2f4f8; padding: 0 2px; border-radius: 2px; }
pre { background: #f2f4f8; padding: 8px; font-size: 8.4pt; white-space: pre-wrap; }
.mermaid { break-inside: avoid; text-align: center; margin: 10px 0; }
.mermaid svg { max-height: 245mm; height: auto; }
.brand { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; }
.brand img { height: 30px; }
"""


def main():
    text = SRC.read_text(encoding="utf-8")
    blocks = []

    def keep(m):
        # The table schema has two hubs (accounts, clubs) and some thirty tables: drawn left to right it stays tall
        # and readable on a portrait page, top to bottom it becomes a thin strip.
        blocks.append(m.group(1).replace("erDiagram\n", "erDiagram\n  direction LR\n", 1))
        return f"\n\nMERMAIDBLOCK{len(blocks) - 1}\n\n"

    text = re.sub(r"```mermaid\n(.*?)```", keep, text, flags=re.S)
    body = markdown.markdown(text, extensions=["tables", "fenced_code"])
    for i, b in enumerate(blocks):
        body = body.replace(f"<p>MERMAIDBLOCK{i}</p>", f'<div class="mermaid">{html.escape(b)}</div>')
    logo = (ROOT / "images" / "brand" / "volleyes-light.svg").as_uri()
    page_html = f"""<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>{CSS}</style>
<script src="{MERMAID}"></script></head><body><div class="brand"><img src="{logo}" alt="VollEYes"></div>{body}
<script>mermaid.initialize({{ startOnLoad: false, theme: 'neutral' }});
mermaid.run().then(() => {{ document.body.dataset.ready = '1'; }});</script></body></html>"""
    tmp = ROOT / "docs" / ".db_pdf.html"
    tmp.write_text(page_html, encoding="utf-8")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page()
            page.goto(tmp.as_uri())
            page.wait_for_selector("body[data-ready='1']", timeout=30000)
            page.pdf(path=str(OUT), format="A4", print_background=True, display_header_footer=True,
                     header_template="<span></span>",
                     footer_template="<div style='font:8px Arial;width:100%;text-align:center;color:#6b7a90'>"
                                     "VollEYes · Base de données · <span class='pageNumber'></span>/<span class='totalPages'></span></div>",
                     margin={"top": "16mm", "bottom": "18mm", "left": "14mm", "right": "14mm"})
            browser.close()
    finally:
        tmp.unlink(missing_ok=True)
    print(OUT.relative_to(ROOT), OUT.stat().st_size // 1024, "Ko")


if __name__ == "__main__":
    main()
