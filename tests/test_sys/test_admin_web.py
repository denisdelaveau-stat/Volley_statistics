"""Manual plan part 16 automated: the web administration page against the real server (players, teams, memberships,
rights of each account). Needs SUPABASE_DB_URL for the fictional platform administrator « paul »."""
import re

from playwright.sync_api import expect

from sys_support import CREATED, PASSWORD, ROOT, account_email, needs_database, needs_server

pytestmark = needs_server
ADMIN_URI = (ROOT / "admin.html").as_uri()


def admin_page(device, who, password=None):
    if account_email(who) not in CREATED:
        device("pc", who)  # creates the fictional account the first time
    dev = device("pc")
    p = dev.page
    dev.answer = ""
    dev.calls = {}  # every call to the server of this page: its status, « no answer » until it has one
    p.on("request", lambda r: dev.calls.__setitem__(r, "no answer") if "/rest/v1/" in r.url or "/auth/v1/" in r.url else None)
    p.on("response", lambda r: dev.calls.__setitem__(r.request, r.status) if r.request in dev.calls else None)
    p.on("requestfailed", lambda r: dev.calls.__setitem__(r, f"failed: {r.failure}") if r in dev.calls else None)
    p.on("dialog", lambda d: d.accept(dev.answer) if d.type == "prompt" else d.accept())
    p.goto(ADMIN_URI)
    p.wait_for_selector("#adForm", timeout=15000)
    p.fill("#adEmail", account_email(who))
    p.fill("#adPass", password or PASSWORD)
    p.locator("#adForm button[type=submit]").click()
    return dev


def console_drawn(dev, selector="nav a[data-page=overview]"):
    """The console is drawn once the server has answered its ten calls or so: on a slow day of the test project one of
    them takes more than 15 s (PR 177). When it is still not drawn, the failure says what was missing."""
    try:
        dev.page.wait_for_selector(selector, timeout=45000)
    except Exception:
        late = [f"{r.url.split('/v1/')[-1].split('?')[0]}: {a}" for r, a in dev.calls.items() if not (isinstance(a, int) and a < 400)]
        raise AssertionError(
            f"the console was not drawn; server: {late or 'every call answered'}; page: {dev.page.inner_text('body')[:300]!r}"
        )


def ask(dev, answer):
    dev.answer = answer


def create(p, dev, selector):
    """The creation windows of the console (name field): open, fill with the last ask(), confirm."""
    p.locator(selector).first.click()
    p.fill("#adF_name", dev.answer)
    p.click("#adFormOk")


def rows_count(p, n, timeout=30000):
    # The list is drawn again after each answer of the remote server: wait for the expected number of rows, never a pause.
    p.wait_for_function("n => document.querySelectorAll('tr.row').length === n", arg=n, timeout=timeout)


def row_with_number(p, name, number, timeout=30000):
    # The number of the player is in the round badge of his card (UI-ADMIN-67), the position in the pill.
    loc = p.locator("tr.row").filter(has_text=name).filter(has=p.locator(".ad-av", has_text=re.compile(r"^%s$" % number)))
    loc.first.wait_for(timeout=timeout)
    return loc.first


def row_with(p, *texts, timeout=30000):
    # The row that shows all these texts, once the server data is drawn (e.g. a number changed: « #12 »).
    loc = p.locator("tr.row")
    for t in texts:
        loc = loc.filter(has_text=t)
    loc.first.wait_for(timeout=timeout)
    return loc.first


def team_column(p, name):
    # The name of a team is in the header of its column; the drop zone (.ad-drop) below holds only its players.
    return p.locator("section.ad-col[data-team]", has=p.locator("header b", has_text=name))


def test_16_login_form_wrong_password_and_account_without_club(device):
    dev = device("pc")
    dev.page.goto(ADMIN_URI)
    dev.page.wait_for_selector("#adForm", timeout=15000)  # 16.2
    assert "Connexion à la console" in dev.page.inner_text("body")  # sign-in screen A (UI-ADMIN-39)
    bad = admin_page(device, "samir", password="wrong-password-1")
    bad.page.wait_for_selector("text=E-mail ou mot de passe incorrect.", timeout=15000)  # 16.3
    nobody = admin_page(device, "samir")  # 16.15: a supporter (or any account without a club to manage)
    nobody.page.wait_for_url("**/index.html", timeout=15000)  # never the console (UI-ADMIN-74)
    assert nobody.errors == []


def open_club(dev, club_id):
    """The console is drawn; with several clubs the club is opened from the page Clubs (UI-ADMIN-50, 2026-12-31)."""
    console_drawn(dev)
    p = dev.page
    if p.locator("nav a[data-page=clubs]").inner_text().strip() != "Club":
        p.locator("nav a[data-page=clubs]").click()
        p.locator("tr.row[data-row='%s']" % club_id).click()
        p.wait_for_selector("nav a[data-page=clubs].on")


@needs_database
def test_16_login_and_the_club_of_the_admin(club, device):
    dev = admin_page(device, "alice")
    open_club(dev, club["club"])  # 16.4
    assert dev.page.locator("#adClub").count() == 0  # no club selector in the top bar (UI-ADMIN-50)
    assert dev.page.locator(".ad-top .ad-clubname").count() == 1
    dev.page.locator("#adOut").click()  # 16.18
    dev.page.wait_for_selector("#adForm", timeout=20000)  # the sign-out goes through the server, slow at times


@needs_database
def test_16_players_teams_memberships(club, device, run_id):
    dev = admin_page(device, "alice")
    p = dev.page
    open_club(dev, club["club"])
    team = f"E2E équipe {run_id}"
    p.locator("nav a[data-page=team-list]").click()
    p.wait_for_selector("#adNewTeam", timeout=20000)  # the data of the club is loaded and the teams page drawn
    # Keep every answer of the server to the administration calls and every message shown (the toast fades in 2.4 s),
    # so that a failure says what the server answered.
    seen = []
    p.on("response", lambda r: seen.append(f"{r.status} {r.url.split('/rpc/')[-1]}") if "/rpc/admin_" in r.url else None)
    p.evaluate(
        "() => { window.__toasts = []; new MutationObserver(() => window.__toasts.push(document.getElementById('adminToast')"
        ".textContent)).observe(document.getElementById('adminToast'), { childList: true, characterData: true, subtree: true }); }"
    )
    ask(dev, team)
    create(p, dev, "#adNewTeam")  # 16.5
    p.locator("nav a[data-page=teams]").click()  # the new team opens its sheet on the list: to the board (Composition)
    drop = team_column(p, team).locator(".ad-drop")
    try:
        drop.wait_for(timeout=30000)
    except Exception:
        toasts = p.evaluate("() => window.__toasts")
        raise AssertionError(
            f"the team was not drawn; server: {seen}; messages: {toasts}; club: {p.locator('.ad-top .ad-clubname').inner_text() if p.locator('.ad-top .ad-clubname').count() else '?'!r} (expected {club['club']!r})"
        )
    p.locator("nav a[data-page=team-list]").click()  # the creation is on the page Équipes (UI-ADMIN-64)
    ask(dev, team)
    create(p, dev, "#adAddTeam, #adNewTeam")  # 16.6
    p.wait_for_selector("#adFormErr:text('Une équipe du club porte déjà ce nom.')", timeout=10000)  # the window keeps the message
    p.click("#adFormNo")
    p.locator("nav a[data-page=players]").click()
    player = f"Joueur E2E {run_id}"
    ask(dev, player)
    create(p, dev, "#adAdd, #adNew")  # 16.7
    p.wait_for_selector("#adDrawer.on", timeout=10000)
    p.locator("#adClose").click()
    p.locator("nav a[data-page=teams]").click()
    p.locator("#adPoolBox summary").click()  # the players of the club are folded by default (UI-ADMIN-44)
    p.locator(".ad-pool .ad-chip", has_text=player).drag_to(drop)  # 16.8
    chip = drop.locator(".ad-chip", has_text=player)
    chip.wait_for(timeout=10000)
    assert "1" in chip.inner_text()
    p.locator(".ad-pool .ad-chip", has_text=player).drag_to(drop)  # 16.9
    p.wait_for_selector("text=Ce joueur est déjà dans cette équipe.", timeout=10000)
    p.locator("nav a[data-page=players]").click()
    p.fill("#adQ", player)  # 16.13
    rows_count(p, 1)
    p.locator("tr.row").click()
    p.locator("#adDrawer [data-field=number]").first.fill("12")  # 16.10
    p.locator("#adDrawer [data-field=number]").first.dispatch_event("change")
    p.wait_for_selector("text=Enregistré", timeout=10000)
    row_with_number(p, player, "12")  # « Enregistré » comes before the list is drawn again with the server data
    p.locator("#adClose").click()  # the open sheet of the player would catch the drag of the next step
    p.locator("#adDrawer.on").wait_for(state="detached", timeout=10000)
    other = f"E2E autre {run_id}"  # 16.11 and 16.12: a second team with another player numbered 12
    p.locator("nav a[data-page=team-list]").click()
    ask(dev, other)
    create(p, dev, "#adAddTeam, #adNewTeam")
    p.locator("nav a[data-page=teams]").click()  # the new team opens its sheet on the list: back to the board
    second = team_column(p, other).locator(".ad-drop")
    second.wait_for(timeout=10000)
    p.locator(".ad-pool .ad-chip", has_text=player).drag_to(second)  # 16.12: keeps its position, a free number
    second.locator(".ad-chip", has_text=player).wait_for(timeout=10000)
    mate = f"Coéquipier E2E {run_id}"
    p.locator("nav a[data-page=players]").click()
    ask(dev, mate)
    create(p, dev, "#adAdd, #adNew")
    p.wait_for_selector("#adDrawer.on", timeout=10000)
    p.locator("#adClose").click()
    p.locator("nav a[data-page=teams]").click()
    p.fill("#adQ", mate)  # the search is shared by both pages: it still holds the first player
    p.locator(".ad-pool .ad-chip", has_text=mate).drag_to(drop)
    drop.locator(".ad-chip", has_text=mate).wait_for(timeout=10000)
    p.locator("nav a[data-page=players]").click()
    p.fill("#adQ", mate)
    row_with(p, mate).click()
    p.locator("#adDrawer [data-field=number]").first.fill("12")
    p.locator("#adDrawer [data-field=number]").first.dispatch_event("change")
    p.wait_for_selector("text=Ce numéro est déjà pris dans cette équipe.", timeout=10000)  # 16.11
    p.locator("#adClose").click()
    p.fill("#adQ", player)
    # 16.12: one player in the two teams (the names of the two teams are in the tooltip of his card, UI-ADMIN-67)
    row = row_with(p, player)
    expect(row).to_have_attribute("title", re.compile(re.escape(other)), timeout=30000)
    expect(row).to_have_attribute("title", re.compile(re.escape(team)), timeout=30000)
    p.reload()  # 16.17: the data comes from the server
    open_club(dev, club["club"])
    p.locator("nav a[data-page=players]").click()  # the console opens on its overview (UI-ADMIN-11)
    p.fill("#adQ", player)
    row_with(p, player)  # the card shows the number of one of the two teams: the sheet holds both
    rows_count(p, 1)
    p.locator("tr.row").click()
    p.wait_for_function("[...document.querySelectorAll('#adDrawer [data-field=number]')].some(i => i.value === '12')", timeout=30000)
    p.locator("#adDelPlayer").click()  # 16.14 (confirmed by the dialog handler)
    p.fill("#adQ", player)
    rows_count(p, 0)
    p.locator("nav a[data-page=team-list]").click()  # renaming and deleting a team are on the page Équipes (UI-ADMIN-64)
    p.locator("tr.row", has_text=team).click()
    p.locator("#adDeleteTeam").click()  # confirmed by the dialog handler
    p.locator("tr.row", has_text=team).wait_for(state="detached", timeout=30000)


@needs_database
def test_16_rights_of_the_other_accounts(club, device):
    bruno = admin_page(device, "bruno")  # 16.16: no club of his own, never Alice's
    bruno.page.wait_for_url("**/index.html", timeout=15000)  # UI-ADMIN-74
    paul = admin_page(device, "paul")  # 16.20: the platform administrator sees every club
    console_drawn(paul, "nav a[data-page=clubs]")
    paul.page.locator("nav a[data-page=clubs]").click()
    paul.page.wait_for_selector("tr.row[data-row='%s']" % club["club"], timeout=15000)  # the list is drawn after a reply


@needs_database
def test_16_19_narrow_window_keeps_the_list_usable(club, device):
    dev = admin_page(device, "alice")
    open_club(dev, club["club"])
    dev.page.set_viewport_size({"width": 760, "height": 900})
    dev.page.wait_for_timeout(400)
    # The menu is folded behind the ☰ button above the page: every screen stays reachable, the list keeps its search.
    dev.page.locator("#adMenu").click()
    dev.page.locator("nav a[data-page=players]").click()
    assert dev.page.locator("#adQ").is_visible()
    dev.page.locator("#adMenu").click()
    box = dev.page.locator("nav").bounding_box()
    assert box["width"] <= 760 and box["y"] < dev.page.locator("#adQ").bounding_box()["y"]
    assert dev.page.evaluate("document.documentElement.scrollWidth") <= 760
