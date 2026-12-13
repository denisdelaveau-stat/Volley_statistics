"""UI-SPECTATOR-13: the wordmark of the Spectator page and of the club list is « VOLLEY HORIZON »."""
from helpers import ROOT


def test_spectator_wordmark_and_club_list_header_use_the_product_name():
    page = (ROOT / "spectator.html").read_text(encoding="utf-8")
    assert "<strong>VOLLEY</strong><strong>HORIZON</strong>" in page
    share = (ROOT / "js" / "spectator-share.js").read_text(encoding="utf-8")
    assert "VOLLEY<span>HORIZON</span>" in share and "FORESIGHT" not in share.upper()
