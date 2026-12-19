"""TEST_SYS: end-to-end suite on the REAL test server (replaces the manual test plan TO_DO/SYS-MANUAL-TESTS).

Several "devices" (iPhone, iPad, PC) are independent browser contexts: separate storage, session and viewport, all
running the working copy of the application against the Supabase test project.

No password is needed: every run creates its own fictional accounts (sys-<run>-alice@example.com ...) with a random
password that lives only in memory. The only input is the PUBLIC key, the same one typed in Settings:

    $env:TEST_SYS_KEY = "sb_publishable_..."
    python -m pytest tests/test_sys -v

The matches are deleted at the end of their test. With SUPABASE_DB_URL set, the accounts of the run and the clubs
only they are in are deleted at the end of the run (db.mjs cleanup); without it they stay in the test project.
Not covered here: the platform-admin account (it can only be granted by SQL, see the manual plan part C)."""
import json
import os
import re
import secrets
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "support"))
from helpers import APP_URI, ROOT  # noqa: E402

# The team of the club, as the « Gestion des équipes » screen stores it (fictional players).
LIBRARY = """() => localStorage.setItem('volleyCapture.library.v1', JSON.stringify({team:{
  'Antibes U18': {team:'Antibes U18', roster:[1,2,3,4,5,6,7,8], info:{
    1:{name:'Setter',pos:'setter'}, 2:{name:'Libero',pos:'libero'}, 3:{name:'OH 1',pos:'oh'}, 4:{name:'MB 1',pos:'mb'},
    5:{name:'OH 2',pos:'oh'}, 6:{name:'MB 2',pos:'mb'}, 7:{name:'Opposite',pos:'opp'}, 8:{name:'Reserve OH',pos:'oh'}}}}}))"""


def finish_wizard(page):
    """The last steps of the new match wizard: line-up, first rally, start. Returns the stored match (or None)."""
    page.click("#suNext")
    page.click("#suNext")
    for role, number in (("setter", 1), ("oh1", 3), ("mb1", 4), ("opp", 7), ("oh2", 5), ("mb2", 6), ("libero", 2)):
        page.click(f'[data-rotation-role="{role}"]')
        page.click(f'[data-lineup-player="{number}"]')
    page.click('[data-first="reception"]')
    page.click("#suNext")
    page.wait_for_timeout(400)
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1'))")

PASSWORD = "Pw" + secrets.token_hex(8)  # random, in memory only, new at every run
KEY = os.environ.get("TEST_SYS_KEY") or os.environ.get("E2E_SUPABASE_KEY", "")
# The project of the build (js/sync-config.js, PROJECT: the only one a link may use, audit D1).
URL = os.environ.get("TEST_SYS_URL") or "https://%s.supabase.co" % re.search(
    r"var PROJECT = '([a-z0-9]+)'", (ROOT / "js" / "sync-config.js").read_text(encoding="utf-8")
).group(1)


VIEWPORTS = {
    "iphone": {"viewport": {"width": 390, "height": 844}, "has_touch": True, "is_mobile": True},
    "ipad": {"viewport": {"width": 1024, "height": 768}, "has_touch": True},
    "pc": {"viewport": {"width": 1366, "height": 800}},
}

KEY_LOOKS_REAL = bool(re.fullmatch(r"sb_publishable_[A-Za-z0-9_\-]{16,}|eyJ[A-Za-z0-9_\-.]{40,}", KEY))

needs_server = pytest.mark.skipif(
    not KEY_LOOKS_REAL,
    reason="set TEST_SYS_KEY to the real public key (sb_publishable_ followed by about 30 characters, "
    "not the three dots of the example), as typed in Settings",
)


CREATED = set()
RUN = secrets.token_hex(3)
TEST = {"id": "0000"}  # renewed for every test (autouse fixture below): each test has its own accounts


def account_email(who):
    return f"sys-{RUN}{TEST['id']}-{who}@example.com"


@pytest.fixture(scope="session", autouse=True)
def _clean_up_the_run():
    """The fictional accounts of this run, and the clubs only they are in, are deleted once the run is over (they used
    to pile up in the test project: 200 clubs in the admin console on 2026-12-18). Needs the database itself."""
    yield
    if not os.environ.get("SUPABASE_DB_URL"):
        return
    try:
        print("\n" + db("cleanup", RUN, "--yes"))
    except Exception as error:  # the run is over: a failed clean-up is reported, never a failed test
        print(f"\nTEST_SYS clean-up failed: {error}")


@pytest.fixture(autouse=True)
def _own_accounts():
    """Accounts are per test: a team, a subscription or a link made by one test never changes the next one."""
    TEST["id"] = secrets.token_hex(2)
    yield


class Device:
    def __init__(self, context, page, name):
        self.context, self.page, self.name = context, page, name
        self.errors = []
        page.on("pageerror", lambda error: self.errors.append(str(error)))

    # ---- account
    def sign_in(self, who):
        """Signs in as one of the run's fictional accounts, creating it the first time it is used."""
        email = account_email(who)
        call = "signIn" if email in CREATED else "signUp"
        for attempt in range(6):  # the auth server limits sign-ups per minute: wait and try again
            ok = self.page.evaluate(
                "([f, e, p]) => window.VolleyAccount[f](e, p).then(r => r)", [call, email, PASSWORD]
            )
            if ok.get("ok") or "rate limit" not in str(ok.get("error", "")).lower():
                break
            self.page.wait_for_timeout(15000)
        assert ok and ok.get("ok"), f"{self.name}: {call} refused for {email}: {ok}"
        assert not ok.get("needsConfirmation"), "turn 'Confirm email' off on the test project"
        CREATED.add(email)
        self.page.wait_for_function("!!(window.VolleyAccount.userId && window.VolleyAccount.userId())")
        self.email = email
        return self

    def sign_out(self):
        self.page.evaluate("window.VolleyAccount.signOut()")

    # ---- capture
    def seed_team(self):
        self.page.evaluate(LIBRARY)
        self.page.evaluate(
            "() => { const k = 'volleyCapture.library.v1'; const l = JSON.parse(localStorage.getItem(k));"
            " l.team['Antibes U15'] = Object.assign({}, l.team['Antibes U18'], { team: 'Antibes U15' });"
            " localStorage.setItem(k, JSON.stringify(l)); }"
        )
        self.page.reload()
        self.page.wait_for_timeout(300)

    def start_synchronized_match(self, opponent, team="Antibes U18"):
        p = self.page
        if p.evaluate("!!localStorage.getItem('volleyCapture.match.v1')"):  # a match is open: back to the home
            p.goto(APP_URI)
            p.wait_for_timeout(500)
        p.click("#homeSetupCapture")
        p.click("#setupMatchCapture")
        p.click("#homeNew")
        if p.locator("#matchHubDecision").is_visible():  # a match is in progress: save it and start the new one
            p.click("#matchHubSaveStart")
        p.click("#suNext")  # « Que vas-tu saisir ? » : COMPLET by default
        p.select_option("#suTeamSelect", team)
        p.fill("#suOpp", opponent)
        p.click('[data-capture-mode="synchronized"]')  # 1.1: the scorer chooses « synchronisé »
        assert p.locator('[data-capture-mode="synchronized"]').get_attribute("aria-pressed") == "true"
        try:
            match = finish_wizard(p)
        except Exception:  # the app reloads into the capture screen while the helper reads the storage
            match = None
        for _ in range(30):  # the final step waits for the server and the app then reloads: read until it is stable
            if match:
                break
            p.wait_for_timeout(500)
            try:
                match = p.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1'))")
            except Exception:
                match = None
        assert match, "the match was not created; screen says: " + p.evaluate(
            "[...document.querySelectorAll('[role=status],[role=alert],.error,.su-error,#suCapture')].map(e => e.innerText).join(' | ')"
        )
        assert match["capture"]["mode"] == "synchronized", match["capture"]
        self.wait_synced()
        return match

    def add_event(self, event_id):
        self.page.evaluate(
            """id => { const k = window.VolleyDomain.STORAGE.captureEvents;
              const list = JSON.parse(localStorage.getItem(k) || '[]');
              list.push({ id: list.length + 1, eventId: id, set: 1, action: 'attack', result: 'point', player: 3 });
              localStorage.setItem(k, JSON.stringify(list));
              window.dispatchEvent(new Event('volleylive:events-changed')); }""",
            event_id,
        )

    def remove_event(self, event_id):
        self.page.evaluate(
            """id => { const k = window.VolleyDomain.STORAGE.captureEvents;
              localStorage.setItem(k, JSON.stringify(JSON.parse(localStorage.getItem(k) || '[]').filter(e => e.eventId !== id)));
              window.dispatchEvent(new Event('volleylive:events-changed')); }""",
            event_id,
        )

    def wait_synced(self, timeout=30000):
        self.page.wait_for_function(
            "window.VolleySyncCapture && window.VolleySyncCapture.outbox().items.length === 0"
            " && window.VolleySyncStatus && window.VolleySyncStatus.pending === 0",
            timeout=timeout,
        )

    # ---- library
    def open_library(self, mode="insights"):
        self.page.evaluate("m => window.VolleyMatchHub.openLibrary('library', m)", mode)
        self.page.wait_for_timeout(400)

    def refresh_server(self):
        self.page.click("#libraryServerRefresh")
        self.page.wait_for_function(
            "!document.getElementById('matchLibraryStatus').textContent.includes('Actualisation')", timeout=20000
        )

    def row(self, text):
        return self.page.locator("[data-library-row]", has_text=text)

    def rpc(self, name, args):
        return self.page.evaluate(
            """async ([url, key, name, args]) => {
              const k = Object.keys(localStorage).find(n => /^sb-.*-auth-token$/.test(n));
              const token = JSON.parse(localStorage.getItem(k)).access_token;
              const r = await fetch(url + '/rest/v1/rpc/' + name, { method: 'POST',
                headers: { apikey: key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
              return r.ok ? await r.json().catch(() => null) : { status: r.status, error: await r.text() };
            }""",
            [URL, KEY, name, args],
        )

    # ---- the coach's « Supporters » sheet
    def open_supporters(self):
        self.open_library()
        self.page.click("#librarySupporters")
        self.page.locator("#matchShareDialog").wait_for(state="visible")
        self.page.wait_for_selector("[data-team-level]", timeout=15000)
        return self.page.locator("#matchShareDialog")

    def close_sheet(self):
        self.page.keyboard.press("Escape")
        self.page.wait_for_timeout(300)

    def team_row(self, team="Antibes U18"):
        return self.page.locator("#matchShareDialog li[data-team]", has_text=team).first

    def set_level(self, level, team="Antibes U18"):
        """The three levels of a team (slice S4): NONE, LINK, PUBLIC."""
        button = self.team_row(team).locator("[data-level='%s']" % level)
        if button.get_attribute("aria-checked") != "true":
            team_id = button.get_attribute("data-team-level")
            button.click()
            self.page.wait_for_function(
                "([id, l]) => { const b = document.querySelector(`[data-team-level='${id}'][data-level='${l}']`); "
                "return b && b.getAttribute('aria-checked') === 'true'; }",
                arg=[team_id, level],
            )

    def set_followable(self, on, team="Antibes U18"):
        level = self.team_row(team).locator("[aria-checked='true']").get_attribute("data-level")
        if on and level == "NONE":
            self.set_level("LINK", team)
        elif not on and level != "NONE":
            self.set_level("NONE", team)

    def create_subscription_link(self):
        self.page.locator("#matchShareDialog [data-share-create]").click()
        self.page.wait_for_selector("[data-share-link]")
        url = self.page.locator("[data-share-link]").inner_text().strip()
        return url[url.index("#"):]

    def end_match(self):
        """The scorer ends the match (status completed): the device sends MATCH_ENDED."""
        self.page.evaluate(
            """() => { const k = 'volleyCapture.match.v1'; const m = JSON.parse(localStorage.getItem(k));
              m.status = 'completed'; localStorage.setItem(k, JSON.stringify(m));
              window.dispatchEvent(new Event('volleylive:events-changed')); }"""
        )
        self.wait_synced()

    # ---- the server as seen by this device's session (what the database rules let it read)
    def rest(self, path):
        return self.page.evaluate(
            """async ([url, key, path]) => {
              const k = Object.keys(localStorage).find(n => /^sb-.*-auth-token$/.test(n));
              const token = k ? JSON.parse(localStorage.getItem(k)).access_token : key;
              const r = await fetch(url + '/rest/v1/' + path, { headers: { apikey: key, Authorization: 'Bearer ' + token } });
              return r.ok ? await r.json() : { status: r.status };
            }""",
            [URL, KEY, path],
        )


SPECTATOR_URI = (ROOT / "spectator.html").as_uri()


RECORD_DOCS = """(() => { let v; window.__docs = [];
  Object.defineProperty(window, 'VolleySpectator', { configurable: true, get() { return v; }, set(x) {
    v = x;
    if (x && x.setLive && !x.__recorded) {
      const o = x.setLive;
      x.setLive = function (d) { window.__docs.push(d); return o.apply(this, arguments); };
      x.__recorded = true;
    } } }); })();"""


def open_spectator(context, hash):
    """Opens the read-only view of a link in this context; records every document the view receives, from the first."""
    page = context.new_page()
    page.add_init_script(RECORD_DOCS)
    page.goto(SPECTATOR_URI + hash)
    page.wait_for_function("!!(window.VolleySpectator && window.VolleySpectator.setLive)")
    return page


def share_state(page):
    el = page.locator("#shareState")
    return el.inner_text().strip() if el.count() else ""


@pytest.fixture(scope="session")
def run_id():
    return RUN


@pytest.fixture
def device(_chromium):
    """device('iphone'|'ipad'|'pc', who=None): a fresh, configured device, signed in as the run's account "alice", "bruno", ... when given."""
    contexts = []

    def make(kind, who=None, role="admin", configured=True, hash=""):
        context = _chromium.new_context(**VIEWPORTS[kind])
        contexts.append(context)
        page = context.new_page()
        page.goto(APP_URI)
        page.evaluate(
            "([cfg, role]) => { localStorage.clear(); sessionStorage.clear();"
            " if (cfg) localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify(cfg));"
            " localStorage.setItem('volleyLive.role.v1', JSON.stringify(role)); sessionStorage.setItem('vhSplashShown', '1'); }",
            [{"url": URL, "key": KEY} if configured else None, role],
        )
        if hash:  # a new document, as when the link is opened from a message (a hash change alone does not reload)
            page.goto("about:blank")
            page.goto(APP_URI + hash)
        else:
            page.reload()
        page.wait_for_function("!!window.VolleyAccount")
        page.evaluate("window.VolleyAccount.ready()")
        d = Device(context, page, kind)
        if who:
            d.sign_in(who)
        return d

    yield make
    for context in contexts:
        context.close()


@pytest.fixture
def live_match(device, run_id):
    """Alice's iPhone has started a synchronized match against a unique opponent and recorded five points."""
    phone = device("iphone", "alice")
    phone.seed_team()
    opponent = f"E2E-{run_id}"
    match = phone.start_synchronized_match(opponent)
    for n in range(1, 6):
        phone.add_event(f"{run_id}-p{n}")
    phone.wait_synced()
    yield phone, opponent, match["capture"]["serverMatchId"]
    phone.rpc("delete_match", {"p_match_id": match["capture"]["serverMatchId"]})  # leaves the test project clean


DB_URL_SET = bool(os.environ.get("SUPABASE_DB_URL"))
_skip_without_database = pytest.mark.skipif(
    not DB_URL_SET,
    reason="set SUPABASE_DB_URL (as for pgTAP) so the suite can make its fictional « paul » platform administrator",
)


def needs_database(fn):
    """Skipped without SUPABASE_DB_URL, and marked `db` so that run.ps1 -DbOnly can run just these checks."""
    return pytest.mark.db(_skip_without_database(fn))


def db(*args):
    r = subprocess.run(
        ["node", str(Path(__file__).parent / "db.mjs"), *args], capture_output=True, text=True, timeout=60
    )
    assert r.returncode == 0, r.stderr
    return r.stdout


def platform_admin(action, who="paul"):
    db("admin-" + action, account_email(who))


def notification(match_id):
    return json.loads(db("notification", match_id))


@pytest.fixture
def club(live_match, device):
    """A real club: « paul » (platform administrator for this test only) lets Alice create clubs; Alice turns her
    personal environment, which holds the live match, into a club, then invites « chloe » as SCORER."""
    phone, opponent, match_id = live_match
    paul = device("pc", "paul")
    platform_admin("add")
    try:
        assert paul.rpc("grant_club_creation", {"p_user": phone.rest("profiles?select=id")[0]["id"], "p_allowed": True}) is None
        club_id = phone.rpc("convert_personal_club", {})
        assert isinstance(club_id, str), club_id
        yield {"phone": phone, "paul": paul, "club": club_id, "opponent": opponent, "match": match_id}
    finally:
        platform_admin("remove")


@pytest.fixture
def club_with_link(live_match, device):
    """Alice's iPad has made « Antibes U18 » followable and created a subscription link."""
    phone, opponent, match_id = live_match
    pad = device("ipad", "alice")
    pad.open_supporters()
    pad.set_followable(True)
    link = pad.create_subscription_link()
    pad.close_sheet()
    return phone, pad, opponent, match_id, link


def subscribe(device, link, who="samir"):
    """A device with no configuration opens the link and creates (or signs in to) the supporter account."""
    pc = device("pc", configured=False, hash=link)
    dialog = pc.page.locator("#supporterDialog")
    dialog.wait_for(state="visible", timeout=15000)
    pc.page.fill("#supEmail", account_email(who))
    pc.page.fill("#supPassword", PASSWORD)
    if account_email(who) not in CREATED:
        pc.page.locator("#supAge").check()  # « J'ai 15 ans ou plus » to create the account (SYS-SHARE-26)
    pc.page.locator("[data-sup-in]" if account_email(who) in CREATED else "[data-sup-up]").click()
    CREATED.add(account_email(who))
    pc.page.wait_for_selector("[data-sup-team]", timeout=15000)
    return pc, dialog


def pytest_configure(config):
    config.addinivalue_line("markers", "db: needs the database connection (SUPABASE_DB_URL)")
