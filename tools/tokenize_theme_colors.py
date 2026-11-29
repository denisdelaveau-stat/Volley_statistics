"""Turn the literal colours of a stylesheet into theme tokens that fall back to the original colour.

Usage: python tools/tokenize_theme_colors.py [file.css] [prefix] [wrap]   (coach.css cv; match-hub.css mh wrap)

Each opaque hex colour becomes var(--<prefix>-<role>, #original), so the default theme (Nuit) renders exactly as
before (the tokens are undefined there) and css/themes.css only has to define about ten tokens per theme.
Roles come from the CSS property and the colour itself: page background, surfaces, lines, text, muted text, accent,
ink (dark text on the accent), and the good / watch / bad status colours. Orange court colours, light backgrounds
(role pastels), translucent colours and colours already inside var() are kept. Safe to run again: already tokenised
values are skipped.
With "wrap", a background or border made of translucent colours or a gradient is wrapped as a whole:
var(--<prefix>-panel | surface | line | accent, <original value>).
"""
from __future__ import annotations

import colorsys
import re
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
PATH = ROOT / (sys.argv[1] if len(sys.argv) > 1 else "coach.css")
PREFIX = sys.argv[2] if len(sys.argv) > 2 else "cv"
WRAP = len(sys.argv) > 3 and sys.argv[3] == "wrap"
RGBA = re.compile(r"rgba?\((\d+),\s*(\d+),\s*(\d+)")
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


def inside_var(value, position):
    depth, var_depths = 0, []
    for i, ch in enumerate(value[:position]):
        if ch == "(":
            depth += 1
            if value[max(0, i - 3):i] == "var":
                var_depths.append(depth)
        elif ch == ")":
            if var_depths and var_depths[-1] == depth:
                var_depths.pop()
            depth -= 1
    return bool(var_depths)


def whole_role(prop, value):
    """Role of a translucent or gradient background / border taken as a whole, from the mean of its colours."""
    colours = [tuple(int(v) / 255 for v in m.groups()) for m in RGBA.finditer(value)]
    colours += [rgb(m.group(0)) for m in HEX.finditer(value)]
    if not colours:
        return None
    mean = tuple(sum(c[i] for c in colours) / len(colours) for i in range(3))
    hue, light, sat = colorsys.rgb_to_hls(*mean)
    hue *= 360
    if sat > 0.35 and (hue < 45 or hue > 330):
        return None  # orange / red accents keep their colour
    if prop.startswith("border"):
        return "line"
    if sat > 0.3 and 240 <= hue < 300:
        return "accent"  # violet of the library
    if luminance(mean) > 0.12:
        return None
    return "panel" if "gradient" in value else "surface"


def wrap_value(prop, value):
    if not (prop.startswith("background") or prop.startswith("border")):
        return value
    if "rgba" not in value and "gradient" not in value:
        return value
    if "var(--" in value and "gradient" not in value:
        return value
    important = ""
    core = value.rstrip()
    if core.endswith("!important"):
        core, important = core[: -len("!important")].rstrip(), " !important"
    r = whole_role(prop, core)
    if not r:
        return value
    if prop.startswith("border") and prop not in ("border-color", "border-top-color", "border-bottom-color"):
        # Keep the width and style outside: border: 1px solid <colour>.
        m = re.match(r"(\S+\s+(?:solid|dashed|dotted)\s+)(.+)$", core)
        if not m:
            return value
        return f"{m.group(1)}var(--{PREFIX}-{r}, {m.group(2)}){important}"
    return f"var(--{PREFIX}-{r}, {core}){important}"


def tokenise_value(prop, value):
    if f"--{PREFIX}-" in value:
        return value
    if WRAP:
        wrapped = wrap_value(prop, value)
        if wrapped != value:
            return wrapped
    out, last = [], 0
    for m in HEX.finditer(value):
        start = m.start()
        if inside_var(value, start):
            continue  # already a var() fallback
        r = role(prop, m.group(0))
        if not r:
            continue
        out.append(value[last:start] + f"var(--{PREFIX}-{r}, {m.group(0)})")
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
        if new == value:
            return m.group(0)
        count += new.count(f"var(--{PREFIX}-") - value.count(f"var(--{PREFIX}-")
        return m.group(0).replace(value, new)

    css = DECL.sub(replace, css)
    PATH.write_text(css, encoding="utf-8", newline="")
    print(f"{count} colours tokenised in {PATH.name}")


if __name__ == "__main__":
    main()
