"""Portable PWA icon assets."""
import json,struct
from helpers import ROOT


def _png_size(path):
    data=path.read_bytes(); assert data[:8]==b"\x89PNG\r\n\x1a\n"; return struct.unpack(">II",data[16:24])


def test_supplied_artwork_drives_all_pwa_icons():
    expected={"icons/favicon-32.png":(32,32),"icons/apple-touch-icon.png":(180,180),"icons/icon-192.png":(192,192),"icons/icon-512.png":(512,512)}
    for rel,size in expected.items(): assert _png_size(ROOT/rel)==size
    html=(ROOT/"index.html").read_text(encoding="utf-8"); assert 'href="icons/apple-touch-icon.png"' in html and 'href="icons/favicon-32.png"' in html
    manifest=json.loads((ROOT/"manifest.webmanifest").read_text(encoding="utf-8")); assert [i["sizes"] for i in manifest["icons"]]==["192x192","512x512"]


PAGES = ("index.html", "spectator.html", "admin.html", "aide.html", "club-request.html", "connexion.html", "privacy.html",
         "rejoindre.html")


def test_every_page_and_header_uses_the_official_icon():
    # SYS-PWA-06 (product owner, 2026-12-31: « dans toutes les interfaces, si un icon est utilisé, c'est l'icon officiel »)
    for page in PAGES:
        html = (ROOT / page).read_text(encoding="utf-8")
        assert 'rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png"' in html, page
        assert 'href="icons/apple-touch-icon.png"' in html, page
    app = (ROOT / "index.html").read_text(encoding="utf-8") + (ROOT / "js" / "coach-live.js").read_text(encoding="utf-8")
    assert app.count('<img class="brand-icon" src="icons/icon-192.png"') == 3, "library, coach and live court headers"
    assert "VOLLEY <span>LIVE</span>" not in app and "library-brand-ball" not in app and "live-logo" not in app
