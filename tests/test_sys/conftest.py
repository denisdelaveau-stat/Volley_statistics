"""TEST_SYS: end-to-end suite on the REAL test server (replaces the manual test plan Backlog/SYS-MANUAL-TESTS).

Several "devices" (iPhone, iPad, PC) are independent browser contexts: separate storage, session and viewport, all
running the working copy of the application against the Supabase test project.

No password is needed: every run creates its own fictional accounts (sys-<run>-alice@example.com ...) with a random
password that lives only in memory. The only input is the PUBLIC key, the same one typed in Settings:

    $env:TEST_SYS_KEY = "sb_publishable_..."
    python -m pytest tests/test_sys -v

The matches are deleted at the end of their test. With SUPABASE_DB_URL set, the accounts of the run and the clubs
only they are in are deleted at the end of the run (db.mjs cleanup); without it they stay in the test project.
Not covered here: the platform-admin account (it can only be granted by SQL, see the manual plan part C)."""
import os
import secrets

import pytest

from sys_support import APP_URI, KEY, RUN, TEST, URL, VIEWPORTS, Device, db, platform_admin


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
        if role:
            # The accounts of the run have no club: the app makes them PARTICULIER (js/role-account.js, UI-HOME-32). The
            # device keeps the role the test needs, whatever the account answers; role=None leaves the app decide.
            context.add_init_script(
                "document.addEventListener('volleylive:role', e => { if (e.detail !== '%s') window.VolleyRole.set('%s'); });"
                % (role, role)
            )
        page = context.new_page()
        page.goto(APP_URI)
        page.evaluate(
            "([cfg, role]) => { localStorage.clear(); sessionStorage.clear();"
            " if (cfg) localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify(cfg));"
            " if (role) localStorage.setItem('volleyLive.role.v1', JSON.stringify(role)); sessionStorage.setItem('vhSplashShown', '1'); }",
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


def pytest_configure(config):
    config.addinivalue_line("markers", "db: needs the database connection (SUPABASE_DB_URL)")
