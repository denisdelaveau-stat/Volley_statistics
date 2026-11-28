"""Turn the literal colours of coach.css into theme tokens that fall back to the original colour.

Usage: python tools/tokenize_coach_colors.py

Each opaque hex colour becomes var(--cv-<role>, #original), so the default theme (Nuit) renders exactly as before
(the tokens are undefined there) and css/themes.css only has to define about ten --cv-* tokens per theme.
Roles come from the CSS property and the colour itself: page background, surfaces, lines, text, muted text, accent,
ink (dark text on the accent), and the good / watch / bad status colours. Orange court colours, light backgrounds
(role pastels), translucent colours and colours already inside var() are kept. Safe to run again: already tokenised
values are skipped.
"""
from __future__ import annotations

import colorsys
import re
from pathlib import Path

PATH = Path(__file__).resolve().parents[1] / "coach.css"
HEX = re.compile(r"#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b")
DECL = re.compile(r"(?P<prop>[a-z-]+)\s*:\s*(?P<value>[^;{}]+);")
PROPS = {
    "background", "background-color", "background-image", "border", "border-color", "border-top", "border-bottom",
    "border-left", "border-right", "border-top-color", "border-bottom-color", "outline", "outline-color", "color",
    "box-shadow", "fill", "stroke", "text-shadow", "caret-color",
}


def rgb(hex_colour):
    h = hex_colour[1:]
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def luminance(c):
    def lin(v):
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4

    r, g, b = (lin(v) for v in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def role(prop, hex_colour):
    c = rgb(hex_colour)
    hue, light, sat = colorsys.rgb_to_hls(*c)
    hue *= 360
    lum = luminance(c)
    saturated = sat > 0.45 and 0.15 < light < 0.85
    if saturated and 15 <= hue < 38:
        return None  # orange court
    if saturated and 80 <= hue < 170:
        return "good"
    if saturated and 38 <= hue < 62:
        return "watch"
    if saturated and (hue >= 335 or hue < 15):
        return "bad"
    if saturated and 172 <= hue < 200 and lum > 0.3:
        return "accent"
    if prop in ("color", "caret-color", "fill"):
        if lum > 0.55:
            return "text"
        if lum > 0.2:
            return "muted"
        if lum < 0.06:
            return "ink"
        return "muted"
    if prop.startswith("border") or prop.startswith("outline") or prop == "stroke":
        return "line" if lum < 0.3 else "text"
    if prop.startswith("background") or prop in ("box-shadow", "text-shadow"):
        if lum < 0.012:
            return "bg"
        if lum < 0.035:
            return "surface"
        if lum < 0.12:
            return "surface-2"
        return None  # light backgrounds: role pastels, white tiles
    return None


def tokenise_value(prop, value):
    if "var(--cv-" in value:
        return value
    out, last = [], 0
    for m in HEX.finditer(value):
        start = m.start()
        # Colours that are already a var() fallback stay as they are.
        if value.rfind("var(", 0, start) > value.rfind(")", 0, start):
            continue
        r = role(prop, m.group(0))
        if not r:
            continue
        out.append(value[last:start] + f"var(--cv-{r}, {m.group(0)})")
        last = m.end()
    return "".join(out) + value[last:]


def main():
    css = PATH.read_text(encoding="utf-8")
    count = 0

    def replace(m):
        nonlocal count
        prop, value = m.group("prop"), m.group("value")
        if prop not in PROPS or prop.startswith("--"):
            return m.group(0)
        new = tokenise_value(prop, value)
        if new != value:
            count += new.count("var(--cv-") - value.count("var(--cv-")
        return f"{prop}: {new};"

    css = DECL.sub(replace, css)
    PATH.write_text(css, encoding="utf-8", newline="")
    print(f"{count} colours tokenised in {PATH.name}")


if __name__ == "__main__":
    main()
