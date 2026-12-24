"""Console, « Demandes » (platform, migrations 029 and 034): the requests received from the public page with a count in the
menu; no approval any more (the club is created when the person clicks the link of the e-mail): the administrator can
send the e-mail again or cancel a request with a reason, and suspend a club."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

REQUESTS = """
  window.__reqs = [
    { id: 'q1', name: 'Volley Club Exemple', city: 'Nice', email: 'responsable@exemple.fr', state: 'PENDING', createdAt: '2026-12-22T10:00:00Z' },
    { id: 'q2', name: 'AS Exemple', city: 'Cannes', email: 'autre@exemple.fr', state: 'APPROVED', createdAt: '2026-12-20T10:00:00Z', attached: false }
  ];
  rpc.admin_me = function () { return ok({ platform: true }); };
  rpc.admin_club_requests = function () { return ok(JSON.parse(JSON.stringify(window.__reqs))); };
  rpc.admin_decide_club_request = function (a) {
    var q = window.__reqs.filter(function (x) { return x.id === a.p_id; })[0];
    q.state = a.p_approve ? 'APPROVED' : 'REFUSED'; q.reason = a.p_reason;
    return ok(null);
  };
"""


def open_requests(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript",
               body=FAKE_ACCOUNT.replace("  window.VolleyAccount = {", REQUESTS + "  window.VolleyAccount = {")))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    return page, errors


def calls(page, name):
    return page.evaluate("(n) => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def test_the_menu_counts_the_requests_waiting_and_the_page_lists_them(browser):
    page, errors = open_requests(browser)
    link = page.locator("nav a[data-page=requests]")
    page.wait_for_function("document.querySelector('nav a[data-page=requests] i') && document.querySelector('nav a[data-page=requests] i').textContent === '1'")
    link.click()
    page.wait_for_selector("tr.row")
    assert page.locator("tr.row").count() == 1  # « En attente » is the filter when something waits
    assert "Volley Club Exemple" in page.locator("main").inner_text()
    page.click("[data-req=ALL]")
    assert page.locator("tr.row").count() == 2
    assert errors == []


def test_a_waiting_request_has_no_approval_button_only_resend_and_cancel(browser):
    page, errors = open_requests(browser)
    page.locator("nav a[data-page=requests]").click()
    page.locator("tr.row", has_text="Volley Club Exemple").click()
    assert page.locator("#adApprove").count() == 0
    assert page.locator("#adResend").count() == 1 and page.locator("#adRefuse").count() == 1
    assert "clique sur le lien" in page.locator("#adDetail, .ad-detail").first.inner_text()
    assert errors == []


def test_a_request_is_cancelled_with_a_reason_and_sends_no_e_mail(browser):
    page, errors = open_requests(browser)
    page.locator("nav a[data-page=requests]").click()
    page.locator("tr.row", has_text="Volley Club Exemple").click()
    page.click("#adRefuse")
    page.fill("#adF_reason", "Doublon")
    page.click("#adFormOk")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('annulée') >= 0")
    assert calls(page, "admin_decide_club_request") == [{"p_id": "q1", "p_approve": False, "p_reason": "Doublon"}]
    assert page.evaluate("window.__invites.length") == 0
    assert errors == []


def test_the_confirmation_e_mail_can_be_sent_again_with_the_link_to_the_console(browser):
    page, errors = open_requests(browser)
    page.evaluate("window.__inviteAnswer = { ok: false, error: 'rate limit' }")
    page.locator("nav a[data-page=requests]").click()
    page.locator("tr.row", has_text="Volley Club Exemple").click()
    page.click("#adResend")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('pas parti') >= 0")
    page.evaluate("window.__inviteAnswer = null")
    page.click("#adResend")
    page.wait_for_function("window.__invites.length === 2")
    email, back = page.evaluate("window.__invites[1]")
    assert email == "responsable@exemple.fr" and back.endswith("/admin.html?bienvenue=1"), back
    assert errors == []


def test_a_created_club_can_still_be_sent_the_e_mail_again(browser):
    page, errors = open_requests(browser)
    page.locator("nav a[data-page=requests]").click()
    page.click("[data-req=APPROVED]")
    page.locator("tr.row", has_text="AS Exemple").click()
    page.click("#adResend")
    page.wait_for_function("window.__invites.length === 1")
    assert page.evaluate("window.__invites[0][0]") == "autre@exemple.fr"
    assert errors == []


def test_the_list_is_filtered_by_state_with_a_pill_and_the_steps_of_the_request(browser):
    page, errors = open_requests(browser)
    page.locator("nav a[data-page=requests]").click()
    page.wait_for_selector("tr.row")
    chips = page.locator(".ad-fchip").all_inner_texts()
    assert chips == ["À confirmer · 1", "Clubs créés · 1", "Annulées · 0", "Toutes · 2"]
    assert page.locator(".ad-fchip.on").inner_text() == "À confirmer · 1"
    assert page.locator("tr.row .ad-ps.w").count() == 1
    page.locator("tr.row").click()
    assert "Demande reçue" in page.locator(".ad-steps").inner_text()
    assert page.locator(".ad-steps li.ok").count() == 1  # received; the e-mail is not confirmed yet
    page.click("[data-req=APPROVED]")
    page.locator("tr.row").click()
    assert page.locator(".ad-steps li.ok").count() == 2  # received, e-mail confirmed and club created
    assert errors == []


def test_a_cancelled_request_stays_in_view_with_its_new_state(browser):
    page, errors = open_requests(browser)
    page.locator("nav a[data-page=requests]").click()
    page.locator("tr.row", has_text="Volley Club Exemple").click()
    page.click("#adRefuse")
    page.click("#adFormOk")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('annulée') >= 0")
    assert page.locator(".ad-fchip.on").inner_text().startswith("Toutes")
    assert page.locator("tr.row", has_text="Volley Club Exemple").locator(".ad-ps.b").count() == 1
    assert errors == []
