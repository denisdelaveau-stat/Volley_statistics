"""The folders published on Cloudflare Pages (tools/build_public.py, Backlog/CLOUDFLARE-PAGES.md): the application and the
site, with nothing of the development side; every file the service worker lists is there; a file over the 25 MiB limit
of Cloudflare Pages stops the build."""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def build(out, *args):
    return subprocess.run([sys.executable, "tools/build_public.py", "--out", str(out), *args], cwd=ROOT,
                          capture_output=True, text=True)


def test_the_app_folder_holds_the_application_and_none_of_the_development_side(tmp_path):
    run = build(tmp_path, "--exclude", "models")
    assert run.returncode == 0, run.stdout + run.stderr
    app = tmp_path / "app"
    for name in ("index.html", "spectator.html", "admin.html", "privacy.html", "sw.js", "manifest.webmanifest",
                 "js/sync-config.js", "css/splash.css", "icons/icon-192.png"):
        assert (app / name).is_file(), name
    for name in ("Backlog", "docs", "supabase", "tests", "tools", "node_modules", "package.json", "README.md",
                 "serve_local.py", "AVANCEMENT.md", "eslint.config.js", "site", "models"):
        assert not (app / name).exists(), name + " must not be published"


def test_the_site_folder_is_the_site_and_links_the_privacy_page_of_the_app(tmp_path):
    run = build(tmp_path, "--exclude", "models", "--app-url", "https://app.example.org")
    assert run.returncode == 0, run.stdout + run.stderr
    for page in ("index.html", "en/index.html"):
        html = (tmp_path / "site" / page).read_text(encoding="utf-8")
        assert "https://app.example.org/privacy.html" in html and "github.io" not in html
    assert (tmp_path / "site" / "downloads" / "VolleyHorizon_Guide_Utilisateur_FR.pdf").is_file()


def test_a_file_over_the_cloudflare_limit_stops_the_build_and_is_named(tmp_path):
    run = build(tmp_path)
    model = ROOT / "models" / "vosk-model-small-fr-0.22.tar.gz"  # only there once fetched (tools/fetch_voice_model.py)
    if model.is_file() and model.stat().st_size > 25 * 1024 * 1024:
        assert run.returncode == 1 and "vosk-model-small-fr-0.22.tar.gz" in run.stderr
    else:
        assert run.returncode == 0, run.stderr


REF = "abcdefghij0123456789"
KEY = "sb_publishable_" + "AbCdEf0123456789_-" * 2


def test_a_production_build_writes_its_own_project_and_key_in_the_copy_only(tmp_path):
    before = (ROOT / "js" / "sync-config.js").read_text(encoding="utf-8")
    run = build(tmp_path, "--exclude", "models", "--project", REF, "--key", KEY)
    assert run.returncode == 0, run.stdout + run.stderr
    built = (tmp_path / "app" / "js" / "sync-config.js").read_text(encoding="utf-8")
    assert "var PROJECT = '%s';" % REF in built and "var KEY = '%s';" % KEY in built
    assert "ihnbrgiidyrejisvcysj" not in built, "the test project is gone from the built copy"
    assert (ROOT / "js" / "sync-config.js").read_text(encoding="utf-8") == before, "the repository is not touched"


def test_a_secret_key_or_half_a_setting_is_refused_and_nothing_is_built(tmp_path):
    for args in (["--project", REF, "--key", "sb_secret_" + "x" * 30],
                 ["--project", REF, "--key", "eyJhbGciOiJIUzI1NiJ9." + "x" * 40],
                 ["--project", "not a ref", "--key", KEY],
                 ["--project", REF],
                 ["--key", KEY]):
        run = build(tmp_path, "--exclude", "models", *args)
        assert run.returncode != 0 and "ERROR" in run.stderr, args
    assert not (tmp_path / "app").exists(), "refused before anything is built"
