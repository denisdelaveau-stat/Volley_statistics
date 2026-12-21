"""Compares two folders of screenshots and builds the page the product owner validates (skill before-after).

    python compare.py BEFORE AFTER OUT --title "Lot G : textes à 11 px minimum"

For each screen present on both sides: identical pixels -> listed as unchanged; otherwise the changed area (plus a
margin, at most 900 px high) is cropped on both sides and put side by side, before on the left, after on the right.
OUT receives the images and index.html (a dark page in French, grouped by area), ready for publish_files."""
from __future__ import annotations

import argparse
import html
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

AREAS = [("capture", "Saisie"), ("coach-", "Vue coach"), ("spectator", "Vue spectateur"), ("", "Accueil, analyses, bibliothèque, réglages")]
DEVICE = {"iphone": "iPhone 13", "ipadp": "iPad portrait", "ipad": "iPad paysage", "pc": "Ordinateur"}


def label(stem):
    parts = stem.split("-")
    dev = DEVICE.get(parts[1], parts[1]) if len(parts) > 1 else ""
    return f"{dev} · {' '.join(parts[2:])}"


def side_by_side(before, after, out_file):
    ib, ia = Image.open(before).convert("RGB"), Image.open(after).convert("RGB")
    w, h = max(ib.width, ia.width), max(ib.height, ia.height)
    cb, ca = Image.new("RGB", (w, h)), Image.new("RGB", (w, h))
    cb.paste(ib)
    ca.paste(ia)
    box = ImageChops.difference(cb, ca).getbbox()
    if not box:
        return False
    pad = 40
    x0, y0, x1, y1 = max(0, box[0] - pad), max(0, box[1] - pad), min(w, box[2] + pad), min(h, box[3] + pad)
    y1 = min(y1, y0 + 900)
    pb, pa = cb.crop((x0, y0, x1, y1)), ca.crop((x0, y0, x1, y1))
    gap = 16
    img = Image.new("RGB", (pb.width * 2 + gap, pb.height + 28), (255, 255, 255))
    d = ImageDraw.Draw(img)
    d.text((4, 6), "AVANT", fill=(200, 0, 0))
    d.text((pb.width + gap + 4, 6), "APRES", fill=(0, 140, 0))
    img.paste(pb, (0, 28))
    img.paste(pa, (pb.width + gap, 28))
    if img.width > 1600:
        img = img.resize((1600, int(img.height * 1600 / img.width)))
    img.save(out_file)
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("before")
    ap.add_argument("after")
    ap.add_argument("out")
    ap.add_argument("--title", default="Avant / après")
    ap.add_argument("--note", default="")
    args = ap.parse_args()
    before, after, out = Path(args.before), Path(args.after), Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    changed, same, missing = [], [], []
    for b in sorted(before.glob("*.png")):
        a = after / b.name
        if not a.exists():
            missing.append(b.stem)
        elif side_by_side(b, a, out / b.name):
            changed.append(b.stem)
        else:
            same.append(b.stem)
    groups = {}
    for stem in changed:
        area = next(name for key, name in AREAS if key in stem)
        groups.setdefault(area, []).append(stem)
    sections = "".join(
        f"<h2>{html.escape(area)} <small>{len(stems)} écran(s)</small></h2>"
        + "".join(
            f'<figure><figcaption>{html.escape(label(s))}</figcaption><img loading="lazy" src="{s}.png" '
            f'alt="Avant / après : {html.escape(label(s))}"></figure>'
            for s in stems
        )
        for area, stems in groups.items()
    )
    total = len(changed) + len(same)
    page = f"""<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(args.title)}</title>
<meta name="claude:search" content="Comparaison avant/après de captures d'écran d'une application de volley : chaque image montre l'avant à gauche et l'après à droite, groupées par écran.">
<style>:root{{color-scheme:dark;--bg:#101418;--ink:#eef1f4;--mut:#9aa6b2;--acc:#ffd84a}}
*{{box-sizing:border-box;min-width:0}}body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif;overflow-x:clip}}
header,main{{max-width:1240px;margin:auto;padding:24px max(16px,4vw)}}h1{{font-size:clamp(28px,4vw,44px);line-height:1.05;margin:0 0 12px}}
.k{{background:var(--acc);color:#101418;padding:14px 18px;border-radius:10px;display:inline-block;font-weight:700}}p{{color:var(--mut);max-width:70ch}}
h2{{margin:40px 0 12px;font-size:24px}}h2 small{{color:var(--mut);font-weight:400;font-size:15px}}figure{{margin:0 0 28px}}figcaption{{font-weight:700;margin-bottom:6px}}
img{{max-width:100%;border:1px solid #2a3440;border-radius:6px;background:#000}}</style></head><body>
<header><h1>{html.escape(args.title)}</h1><div class="k">{len(changed)} écrans changent sur {total}</div>
<p>{html.escape(args.note)} Chaque image : avant à gauche, après à droite. Les {len(same)} autres écrans sont identiques au pixel près.</p></header>
<main>{sections or "<p>Aucun écran ne change.</p>"}</main></body></html>"""
    (out / "index.html").write_text(page, encoding="utf-8")
    print(f"{len(changed)} écrans changent sur {total} ; identiques : {len(same)} ; absents après : {len(missing)}")
    for stem in changed:
        print("  change :", stem)
    for stem in missing:
        print("  absent :", stem)


if __name__ == "__main__":
    main()
