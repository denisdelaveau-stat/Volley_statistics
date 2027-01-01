"""TEST_SYS helpers shared by the test files and by conftest.py: the run's accounts and keys, the simulated devices,
the spectator page, the database commands. The test files import from here, never from conftest.py (two files are
named conftest.py in the suite: importing one by name depends on which pytest loaded last)."""
import json
import os
import re
import secrets
import subprocess
import sys
import urllib.request
from functools import lru_cache
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "support"))
from helpers import APP_URI, ROOT  # noqa: E402,F401
from setup_support import LIBRARY, finish_wizard  # noqa: E402,F401


PASSWORD = "Pw" + secrets.token_hex(8)  # random, in memory only, new at every run


KEY = os.environ.get("TEST_SYS_KEY") or os.environ.get("E2E_SUPABASE_KEY", "")


# The project of the build (js/sync-config.js, PROJECT: the only one a link may use, audit D1).
URL = os.environ.get("TEST_SYS_URL") or "https://%s.supabase.co" % re.search(
    r"var PROJECT = '([a-z0-9]+)'", (ROOT / "js" / "sync-config.js").read_text(encoding="utf-8")
).group(1)


# bypass_csp: the waits use wait_for_function, which Playwright evaluates with eval, refused by the pages' policy
# (SYS-SEC-14); tests/shared/test_csp.py checks the real policy.
VIEWPORTS = {
    "iphone": {"viewport": {"width": 390, "height": 844}, "has_touch": True, "is_mobile": True, "bypass_csp": True},
    "ipad": {"viewport": {"width": 1024, "height": 768}, "has_touch": True, "bypass_csp": True},
    "pc": {"viewport": {"width": 1366, "height": 800}, "bypass_csp": True},
}


KEY_LOOKS_REAL = bool(re.fullmatch(r"sb_publishable_[A-Za-z0-9_\-]{16,}|eyJ[A-Za-z0-9_\-.]{40,}", KEY))


needs_server = pytest.mark.skipif(
    not KEY_LOOKS_REAL,
    reason="set TEST_SYS_KEY to the real public key (sb_publishable_ followed by about 30 characters, "
    "not the three dots of the example), as typed in Settings",
)


CREATED = set()


RUN = secrets.token_hex(3)


TEST = {"id": "0000"}  # renewed for every test (autouse fixture _own_accounts of conftest.py): each test has its own accounts


def account_email(who):
    return f"sys-{RUN}{TEST['id']}-{who}@example.com"


class Device:
    def __init__(self, context, page, name):
        self.context, self.page, self.name = context, page, name
        self.errors = []
        page.on("pageerror", lambda error: self.errors.append(str(error)))

    # ---- account
    def sign_in(self, who):
        """Signs in as one of the run's fictional accounts, creating it the first time it is used."""
        email = account_email(who)
        ensure_account(who)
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
        sync_btn = p.locator('[data-capture-mode="synchronized"]')
        for attempt in range(3):
            # the session comes back asynchronously after a reload (the app may reload once more into the home): the
            # wizard renders « synchronisé » disabled when it opens before the session, and does not draw it again
            p.wait_for_function("() => !!(window.VolleyAccount && window.VolleyAccount.signedIn())", timeout=20000)
            p.click("#homeSetupCapture")
            p.click("#setupMatchCapture")
            p.click("#homeNew")
            p.wait_for_timeout(300)  # the hub of a match in progress opens after the click
            if p.locator("#matchHubDecision").is_visible():  # a match is in progress: save it and start the new one
                p.click("#matchHubSaveStart")
            p.click("#suNext")  # « Que vas-tu saisir ? » : COMPLET by default
            p.select_option("#suTeamSelect", team)
            p.fill("#suOpp", opponent)
            try:  # club_storage is read when the screen opens; the card may be drawn again meanwhile
                p.wait_for_function(
                    "() => { const b = document.querySelector('[data-capture-mode=\"synchronized\"]');"
                    " return !!b && !b.disabled; }", timeout=6000)
                ready = True
            except Exception:  # not there or still disabled: the checks below, then the wizard again
                ready = False
            if ready:
                break
            assert not p.locator(".su-quota.full").count(), (
                "club quota full on the test project: " + p.locator(".su-quota").inner_text())
            p.goto(APP_URI)  # opened before the session, or another screen: open the wizard again
            p.wait_for_timeout(800)
        else:
            raise AssertionError("synchronised capture not available after three tries; the screen says: "
                                 + p.locator("body").inner_text()[:400].replace("\n", " | "))
        sync_btn.click()  # 1.1: the scorer chooses « synchronisé »
        assert p.locator('[data-capture-mode="synchronized"]').get_attribute("aria-pressed") == "true"
        stopped = ""
        try:
            match = finish_wizard(p)
        except Exception as error:  # the app reloads into the capture screen while the helper reads the storage
            match, stopped = None, str(error)[:600]  # said below when the match never comes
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
        ) + p.evaluate(
            "() => { const s = document.querySelector('[data-setup-step]'), n = document.querySelector('#suNext'),"
            " m = document.querySelector('#suMsg'); return '\\nstep ' + (s && s.dataset.setupStep) + ', next disabled '"
            " + (n && n.disabled) + ', message: ' + (m && m.textContent); }"
        ) + "\nthe helper stopped on: " + (stopped or "nothing")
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


@lru_cache(maxsize=1)
def confirmation_required():
    """« Confirm email » of the project: on, a sign-up signs nobody in before the link of the e-mail (SYS-SHARE-51)."""
    request = urllib.request.Request(URL + "/auth/v1/settings", headers={"apikey": KEY})
    with urllib.request.urlopen(request, timeout=20) as answer:
        return not json.load(answer)["mailer_autoconfirm"]


def add_account(who, confirmed=True):
    """The account written in the database: no e-mail leaves for an address that does not exist."""
    r = subprocess.run(
        ["node", str(Path(__file__).parent / "db.mjs"), "account-add" + ("" if confirmed else "-unconfirmed"), account_email(who)],
        capture_output=True, text=True, timeout=60, env={**os.environ, "TEST_SYS_PASSWORD": PASSWORD},
    )
    assert r.returncode == 0, r.stderr
    CREATED.add(account_email(who))


def ensure_account(who):
    if account_email(who) not in CREATED and confirmation_required():
        add_account(who)


def platform_admin(action, who="paul"):
    db("admin-" + action, account_email(who))


def notification(match_id):
    return json.loads(db("notification", match_id))


def subscribe(device, link, who="samir"):
    """A device with no configuration opens the link and creates (or signs in to) the supporter account."""
    pc = device("pc", configured=False, hash=link)
    dialog = pc.page.locator("#supporterDialog")
    dialog.wait_for(state="visible", timeout=15000)
    supporter_sign_in(pc, who)
    return pc, dialog


def supporter_sign_in(dev, who):
    """Fills the supporter form of the link (creates the account the first time) and waits for « Mes équipes ». The
    auth server limits sign-ups and sign-ins per period: on « rate limit » the form is sent again after 15 s, as
    Device.sign_in does."""
    ensure_account(who)
    new = account_email(who) not in CREATED
    for attempt in range(6):
        dev.page.fill("#supEmail", account_email(who))
        dev.page.fill("#supPassword", PASSWORD)
        if new and not dev.page.locator("#supAge").is_checked():
            dev.page.locator("#supAge").check()  # « J'ai 15 ans ou plus » to create the account (SYS-SHARE-26)
        dev.page.locator("[data-sup-up]" if new else "[data-sup-in]").click()
        try:
            dev.page.wait_for_function(
                "() => document.querySelector('[data-sup-team]') || /rate limit/i.test("
                "(document.getElementById('supporterDialog') || {}).innerText || '')",
                timeout=15000,
            )
        except Exception:
            break  # wait_for_teams below reports what the dialog shows
        if dev.page.locator("[data-sup-team]").count():
            break
        dev.page.wait_for_timeout(15000)
    CREATED.add(account_email(who))
    wait_for_teams(dev)


def server_row(dev, opponent):
    dev.open_library()
    dev.refresh_server()
    row = dev.row(opponent)
    assert row.count() == 1
    row.click()
    return row


def create_match_link(dev):
    dev.page.click("#libraryShare")
    sheet = dev.page.locator("#matchShareDialog")
    sheet.wait_for(state="visible")
    sheet.locator("[data-share-create]").click()
    dev.page.wait_for_selector("[data-share-link]", timeout=15000)
    url = dev.page.locator("[data-share-link]").inner_text().strip()
    return sheet, url


def wait_until(page, check, what, timeout=15000, step=250):
    """Waits until check() is true (a state of the server or of the page), checking every `step` ms; fails after
    `timeout` ms naming `what`. Replaces the fixed waits of the suite."""
    for _ in range(max(1, timeout // step)):
        if check():
            return
        page.wait_for_timeout(step)
    assert check(), f"still not true after {timeout} ms: {what}"


def followed_teams(dev):
    """Names of the teams this supporter follows, as the server sees them."""
    subs = dev.rpc("my_subscriptions", {}) or []
    return [t["name"] for c in subs if isinstance(c, dict) for t in c.get("teams", []) if t.get("followed")]


def wait_for_teams(dev, timeout=15000):
    """Waits for the teams of « Mes équipes » in the supporter dialog; on a timeout the failure says what the dialog
    shows instead (a message of the server, the sign-in form...)."""
    try:
        dev.page.wait_for_selector("[data-sup-team]", timeout=timeout)
    except Exception:
        dialog = dev.page.locator("#supporterDialog")
        shown = " ".join(dialog.inner_text().split()) if dialog.count() and dialog.is_visible() else "(dialog hidden)"
        raise AssertionError(f"{dev.name}: no team after {timeout} ms; the dialog shows: {shown[:400]}; errors: {dev.errors}")
