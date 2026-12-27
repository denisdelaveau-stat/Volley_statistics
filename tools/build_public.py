"""Builds the two folders published on Cloudflare Pages (Backlog/CLOUDFLARE-PAGES.md): `dist/app` (the application, with
only its public files) and `dist/site` (the public site of site/). Nothing else of the repository is published: no
docs/, supabase/, tests/, tools/, Backlog/.

    python tools/build_public.py                       # both folders in dist/
    python tools/build_public.py --app-url https://app.example.org/   # the site links to the privacy page of the app
    python tools/build_public.py --exclude models      # leave out a path (the voice model, see below)
    python tools/build_public.py --project <ref> --key sb_publishable_...   # the Supabase project of this build

The project and the key written in js/sync-config.js are those of the test project. A production build sets its own
with --project and --key, or with the variables VOLLEY_SUPABASE_PROJECT and VOLLEY_SUPABASE_KEY (the settings of the
Cloudflare project): only the copy in dist/app changes, never the repository. Only a PUBLISHABLE key is accepted (a
secret or service key must never reach a browser); both or none are needed.

Cloudflare Pages refuses a file over 25 MiB: the build stops and names it. The French voice model
(models/vosk-model-small-fr-0.22.tar.gz, 40 MB, not in the repository: tools/fetch_voice_model.py) is over the limit
when it was fetched; it has to be hosted elsewhere (modelUrl in js/voice-engine.js) and left out with --exclude models. Check: every file listed by sw.js must exist in dist/app.
"""
import argparse
import os
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LIMIT = 25 * 1024 * 1024
APP_DIRS = ("css", "js", "icons", "images", "sounds", "statistics", "vendor", "models")
APP_ROOT_SUFFIXES = (".html", ".js", ".css", ".webmanifest")
NOT_PUBLISHED_ROOT = ("eslint.config.js",)
PAGES_BASE = "https://denisdelaveau-stat.github.io/Volley_statistics/"
PROJECT_REF = re.compile(r"^[a-z0-9]{20}$")
PUBLISHABLE_KEY = re.compile(r"^sb_publishable_[A-Za-z0-9_-]{20,}$")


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


def check_supabase(project, key):
    """Refuses a bad project or a key that is not publishable, before anything is built."""
    if not PROJECT_REF.match(project or ""):
        raise SystemExit("ERROR: the project must be the 20 letters and digits of the Supabase project reference")
    if not PUBLISHABLE_KEY.match(key or ""):
        raise SystemExit("ERROR: only a publishable key (sb_publishable_...) can go in the browser files; "
                         "a secret or service key is refused")


def set_supabase(app, project, key):
    """Writes the project and the key of this build in the copy of js/sync-config.js (SYS-SERVER, SYS-SEC)."""
    path = app / "js" / "sync-config.js"
    text = path.read_text(encoding="utf-8")
    for name, value in (("PROJECT", project), ("KEY", key)):
        text, count = re.subn(r"(var %s = ')[^']*(';)" % name, lambda m: m.group(1) + value + m.group(2), text)
        if count != 1:
            raise SystemExit("ERROR: js/sync-config.js has no single « var %s = '...'; » line to replace" % name)
    path.write_text(text, encoding="utf-8")


def build_site(out, app_url):
    site = out / "site"
    copy_tree(ROOT / "site", site, ())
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
    parser.add_argument("--project", default=os.environ.get("VOLLEY_SUPABASE_PROJECT", ""),
                        help="Supabase project reference of this build (default: the one of js/sync-config.js)")
    parser.add_argument("--key", default=os.environ.get("VOLLEY_SUPABASE_KEY", ""),
                        help="its publishable key (sb_publishable_...)")
    args = parser.parse_args(argv)
    if bool(args.project) != bool(args.key):
        raise SystemExit("ERROR: --project and --key go together (or neither: the project of js/sync-config.js)")
    if args.project:
        check_supabase(args.project, args.key)
    out = Path(args.out) if Path(args.out).is_absolute() else ROOT / args.out
    if out.exists():
        shutil.rmtree(out)
    excluded = tuple(e.strip("/") for e in args.exclude)
    app, site = build_app(out, excluded), build_site(out, args.app_url)
    if args.project:
        set_supabase(app, args.project, args.key)
    found = problems(app, site)
    for line in found:
        print("ERROR:", line, file=sys.stderr)
    files = sum(1 for p in out.rglob("*") if p.is_file())
    print("%s: %d files (app + site)%s%s" % (out, files, ", Supabase project " + args.project if args.project else "",
                                              "" if not found else ", %d problem(s)" % len(found)))
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
