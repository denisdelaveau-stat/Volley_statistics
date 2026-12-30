"""UI-SPECTATOR-13: the match page has no logo nor name (2026-12-28); the club list keeps « VollEYes »."""
from helpers import ROOT


def test_the_match_page_has_no_wordmark_and_the_club_list_header_uses_the_product_name():
    page = (ROOT / "spectator.html").read_text(encoding="utf-8")
    assert "brand-wordmark" not in page and "brand-logo" not in page and "spectator-brand" not in page
    share = (ROOT / "js" / "spectator-share.js").read_text(encoding="utf-8")
    assert 'src="images/brand/volleyes.svg" alt="VollEYes"' in share and "HORIZON" not in share.upper()
