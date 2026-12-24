"""Console, « Demandes » (platform, migration 029): the requests received from the public page with a count in the menu;
the administrator approves (the club is created) or refuses with a reason; a decided request has no buttons."""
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


def test_a_request_is_approved_and_the_club_list_is_read_again(browser):
    page, errors = open_requests(browser)
    page.locator("nav a[data-page=requests]").click()
    page.locator("tr.row", has_text="Volley Club Exemple").click()
    page.click("#adApprove")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('Demande validée') >= 0")
    assert calls(page, "admin_decide_club_request") == [{"p_id": "q1", "p_approve": True, "p_reason": None}]
    page.locator("tr.row", has_text="Volley Club Exemple").click()
    assert page.locator("#adApprove").count() == 0
    assert errors == []


def test_a_request_is_refused_with_a_reason(browser):
    page, errors = open_requests(browser)
    page.locator("nav a[data-page=requests]").click()
    page.locator("tr.row", has_text="Volley Club Exemple").click()
    page.click("#adRefuse")
    page.fill("#adF_reason", "Doublon")
    page.click("#adFormOk")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('refusée') >= 0")
    assert calls(page, "admin_decide_club_request") == [{"p_id": "q1", "p_approve": False, "p_reason": "Doublon"}]
    assert errors == []


def test_the_approval_sends_the_e_mail_with_the_link_to_the_console(browser):
    page, errors = open_requests(browser)
    page.locator("nav a[data-page=requests]").click()
    page.locator("tr.row", has_text="Volley Club Exemple").click()
    page.click("#adApprove")
    page.wait_for_function("window.__invites.length === 1")
    email, back = page.evaluate("window.__invites[0]")
    assert email == "responsable@exemple.fr"
    assert back.endswith("/admin.html?bienvenue=1"), back
    assert "E-mail envoyé" in page.locator("#adminToast").inner_text()
    assert errors == []


def test_an_e_mail_that_did_not_leave_can_be_sent_again(browser):
    page, errors = open_requests(browser)
    page.evaluate("window.__inviteAnswer = { ok: false, error: 'rate limit' }")
    page.locator("nav a[data-page=requests]").click()
    page.click("[data-req=APPROVED]")
    page.locator("tr.row", has_text="AS Exemple").click()
    page.click("#adResend")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('pas parti') >= 0")
    page.evaluate("window.__inviteAnswer = null")
    page.click("#adResend")
    page.wait_for_function("window.__invites.length === 2")
    assert page.evaluate("window.__invites.map(i => i[0])") == ["autre@exemple.fr", "autre@exemple.fr"]
    assert errors == []


def test_a_refusal_sends_no_e_mail(browser):
    page, _ = open_requests(browser)
    page.locator("nav a[data-page=requests]").click()
    page.locator("tr.row", has_text="Volley Club Exemple").click()
    page.click("#adRefuse")
    page.fill("#adModal input", "Doublon")
    page.click("#adModal button[type=submit]")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('refusée') >= 0")
    assert page.evaluate("window.__invites.length") == 0


def test_the_list_is_filtered_by_state_with_a_pill_and_the_steps_of_the_request(browser):
    page, errors = open_requests(browser)
    page.locator("nav a[data-page=requests]").click()
    page.wait_for_selector("tr.row")
    chips = page.locator(".ad-fchip").all_inner_texts()
    assert chips == ["En attente · 1", "Validées · 1", "Refusées · 0", "Toutes · 2"]
    assert page.locator(".ad-fchip.on").inner_text() == "En attente · 1"
    assert page.locator("tr.row .ad-ps.w").count() == 1
    page.locator("tr.row").click()
    assert "Demande reçue" in page.locator(".ad-steps").inner_text()
    assert page.locator(".ad-steps li.ok").count() == 1  # received; not created nor opened yet
    assert page.locator("#adApprove").inner_text().startswith("✓ Valider et envoyer l’e-mail")
    page.click("[data-req=APPROVED]")
    page.locator("tr.row").click()
    assert page.locator(".ad-steps li.ok").count() == 2  # received, club created
    assert errors == []


def test_a_decided_request_stays_in_view_with_its_new_state(browser):
    page, errors = open_requests(browser)
    page.locator("nav a[data-page=requests]").click()
    page.locator("tr.row", has_text="Volley Club Exemple").click()
    page.click("#adApprove")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('Demande validée') >= 0")
    assert page.locator(".ad-fchip.on").inner_text().startswith("Toutes")
    assert page.locator("tr.row", has_text="Volley Club Exemple").locator(".ad-ps.o").count() == 1
    assert errors == []
