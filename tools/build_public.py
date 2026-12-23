"""Builds the two folders published on Cloudflare Pages (Backlog/CLOUDFLARE-PAGES.md): `dist/app` (the application, with
only its public files) and `dist/site` (the public site of site/). Nothing else of the repository is published: no
docs/, supabase/, tests/, tools/, Backlog/.

    python tools/build_public.py                       # both folders in dist/
    python tools/build_public.py --app-url https://app.example.org/   # the site links to the privacy page of the app
    python tools/build_public.py --exclude models      # leave out a path (the voice model, see below)

Cloudflare Pages refuses a file over 25 MiB: the build stops and names it. The French voice model
(models/vosk-model-small-fr-0.22.tar.gz, 40 MB) is over the limit; it has to be hosted elsewhere (modelUrl in
js/voice-engine.js) and left out with --exclude models. Check: every file listed by sw.js must exist in dist/app.
"""
import argparse
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LIMIT = 25 * 1024 * 1024
APP_DIRS = ("css", "js", "icons", "images", "sounds", "statistics", "vendor", "models")
APP_ROOT_SUFFIXES = (".html", ".js", ".css", ".webmanifest")
NOT_PUBLISHED_ROOT = ("eslint.config.js",)
# Not used by the pages of the site (artwork of the old name « Foresight »): 25 MB left out of the published folder.
NOT_PUBLISHED_SITE = ("site/img/foresight",)
PAGES_BASE = "https://denisdelaveau-stat.github.io/Volley_statistics/"


def copy_tree(src, dst, excluded):
    for path in sorted(src.rglob("*")):
        rel = path.relative_to(ROOT).as_posix()
        if path.is_dir() or "__pycache__" in path.parts or any(rel == e or rel.startswith(e + "/") for e in excluded):
            continue
        target = dst / path.relative_to(src)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, target)


def build_app(out, excluded):
    app = out / "app"
    for path in sorted(ROOT.iterdir()):
        if (path.is_file() and path.suffix in APP_ROOT_SUFFIXES and path.name not in excluded
                and path.name not in NOT_PUBLISHED_ROOT):
            app.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, app / path.name)
    for name in APP_DIRS:
        if (ROOT / name).is_dir() and name not in excluded:
            copy_tree(ROOT / name, app / name, excluded)
    return app


def build_site(out, app_url):
    site = out / "site"
    copy_tree(ROOT / "site", site, NOT_PUBLISHED_SITE)
    if app_url:
        base = app_url if app_url.endswith("/") else app_url + "/"
        for page in site.rglob("*.html"):
            text = page.read_text(encoding="utf-8")
            if PAGES_BASE in text:
                page.write_text(text.replace(PAGES_BASE, base), encoding="utf-8")
    return site


def problems(app, site):
    found = []
    for folder in (app, site):
        for path in sorted(folder.rglob("*")):
            if path.is_file() and path.stat().st_size > LIMIT:
                found.append("%s is %d MiB, over the 25 MiB limit of Cloudflare Pages" % (
                    path.relative_to(folder.parent).as_posix(), path.stat().st_size // 1024 // 1024))
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    listed = re.search(r"var ASSETS = \[(.*?)\];", sw, re.S).group(1)
    for ref in re.findall(r"'([^']+)'", listed):
        if ref != "./" and not (app / ref).is_file():
            found.append("sw.js lists %s, missing from the app folder" % ref)
    return found


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", default="dist")
    parser.add_argument("--app-url", default="", help="address of the app, used by the site for the privacy page")
    parser.add_argument("--exclude", action="append", default=[], help="a path of the repository to leave out")
    args = parser.parse_args(argv)
    out = Path(args.out) if Path(args.out).is_absolute() else ROOT / args.out
    if out.exists():
        shutil.rmtree(out)
    excluded = tuple(e.strip("/") for e in args.exclude)
    app, site = build_app(out, excluded), build_site(out, args.app_url)
    found = problems(app, site)
    for line in found:
        print("ERROR:", line, file=sys.stderr)
    files = sum(1 for p in out.rglob("*") if p.is_file())
    print("%s: %d files (app + site)%s" % (out, files, "" if not found else ", %d problem(s)" % len(found)))
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
