"""Synchronized capture (slice A2): the local journal feeds the outbox; a fake server stands in for Supabase."""
import json
from setup_support import finish_wizard, open_wizard

SERVER = """
window.__shareCalls = []; window.__calls = []; window.__stored = []; window.__offline = false; window.__created = [];
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc();
    c.from = function () {
      var q = { select: function () { return q; }, eq: function () { return q; }, order: function () { return q; },
        then: function (ok, err) { return Promise.resolve({ data: [] }).then(ok, err); } };
      return q;
    };
    c.rpc = function (name, args) {
      window.__calls.push(name);
      if (window.__offline) return Promise.reject(new TypeError('Failed to fetch'));
      if (name === 'create_share_link') { window.__shareCalls.push(args.p_match_id); return Promise.resolve({ data: 'd4'.repeat(24) }); }
      if (name === 'register_match_team') {
        window.__teams = (window.__teams || []).concat([args]);
        if (window.__teamRefused) return Promise.resolve({ error: { message: 'TEAM_NOT_GIVEN' } });
        return Promise.resolve({ data: 'team-1' });
      }
      if (name === 'create_match') { window.__created.push(args.p_id); return Promise.resolve({ data: args.p_id }); }
      if (!args || !args.p_events) return Promise.resolve({ data: [] });
      var acks = [];
      args.p_events.forEach(function (e) {
        var known = window.__stored.filter(function (s) { return s.eventId === e.eventId; })[0];
        if (!known) { window.__stored.push(e); }
        acks.push({ eventId: e.eventId, status: 'ACKNOWLEDGED', idempotentReplay: !!known });
      });
      return Promise.resolve({ data: { acks: acks, acceptedUpTo: window.__stored.length } });
    };
    return c;
  };
})();
"""


def start_synchronized_match(browser, extra=""):
    # The init script that builds the fake server must run after the supabase stub: open_wizard registers the stub first.
    page, errors = open_wizard(browser, signed_in=True)
    page.add_init_script(SERVER + extra)
    match = finish_wizard(page)  # reloads into the capture screen with the init scripts in place
    # The match is on the server (MATCH_CREATED, MATCH_STARTED), nothing waits in the outbox and the capture screen shows
    # its dot: a state, not a fixed time, which a busy machine could overrun.
    page.wait_for_function(
        "window.__stored && window.__stored.some(e => e.eventType === 'MATCH_STARTED')"
        " && window.VolleySyncCapture.outbox().items.length === 0 && !!document.querySelector('#syncDot')",
        timeout=10000,
    )
    return page, errors, match


def add_event(page, event_id):
    page.evaluate(
        """id => { const k = window.VolleyDomain.STORAGE.captureEvents;
          const list = JSON.parse(localStorage.getItem(k) || '[]');
          list.push({ id: list.length + 1, eventId: id, set: 1, action: 'attack', result: 'point', player: 3 });
          localStorage.setItem(k, JSON.stringify(list));
          window.dispatchEvent(new Event('volleylive:events-changed')); }""",
        event_id,
    )
    page.wait_for_timeout(250)


def remove_event(page, event_id):
    page.evaluate(
        """id => { const k = window.VolleyDomain.STORAGE.captureEvents;
          const list = JSON.parse(localStorage.getItem(k) || '[]').filter(e => e.eventId !== id);
          localStorage.setItem(k, JSON.stringify(list));
          window.dispatchEvent(new Event('volleylive:events-changed')); }""",
        event_id,
    )
    page.wait_for_timeout(250)


def stored_ids(page):
    return page.evaluate("window.__stored.map(e => e.eventId)")


def test_a_synchronized_match_is_created_on_the_server_then_its_events_follow(browser):
    page, errors, match = start_synchronized_match(browser)
    assert page.evaluate("window.__created") == [match["capture"]["serverMatchId"]]
    assert stored_ids(page)[0] == "match-" + match["capture"]["serverMatchId"]
    assert page.evaluate("window.__stored.map(e => e.eventType)") == ["MATCH_CREATED", "MATCH_STARTED"]
    add_event(page, "e1")
    add_event(page, "e2")
    assert stored_ids(page)[2:] == ["e1", "e2"]
    assert page.evaluate("window.__stored[0].eventType") == "MATCH_CREATED"
    assert page.evaluate("window.__stored[2].eventType") == "ACTION_RECORDED"
    assert page.evaluate("window.VolleySyncCapture.outbox().items.length") == 0
    assert page.evaluate("window.VolleySyncStatus.pending") == 0
    assert errors == []


def test_offline_events_wait_then_arrive_in_order_without_duplicate(browser):
    page, errors, _ = start_synchronized_match(browser)
    page.evaluate("window.__offline = true")
    for n in range(1, 6):
        add_event(page, f"o{n}")
    assert page.evaluate("window.VolleySyncCapture.outbox().items.length") == 5
    assert page.evaluate("window.VolleySyncStatus.state") == "OFFLINE"
    assert "HORS LIGNE" in page.locator("#homeAccountPill").inner_text()
    assert [i for i in stored_ids(page) if i.startswith("o")] == []
    page.evaluate("window.__offline = false; window.dispatchEvent(new Event('online'))")
    page.wait_for_timeout(500)
    ids = [i for i in stored_ids(page) if i.startswith("o")]
    assert ids == ["o1", "o2", "o3", "o4", "o5"]
    assert len(stored_ids(page)) == len(set(stored_ids(page)))
    assert page.evaluate("window.VolleySyncCapture.outbox().items.length") == 0
    assert errors == []


def test_undo_before_sending_leaves_no_trace_undo_after_sending_sends_a_cancellation(browser):
    page, errors, _ = start_synchronized_match(browser)
    page.evaluate("window.__offline = true")
    add_event(page, "u1")
    add_event(page, "u2")
    remove_event(page, "u2")  # not sent: taken back
    assert [i["eventId"] for i in page.evaluate("window.VolleySyncCapture.outbox().items")] == ["u1"]
    page.evaluate("window.__offline = false; window.dispatchEvent(new Event('online'))")
    page.wait_for_timeout(500)
    assert "u2" not in stored_ids(page)
    remove_event(page, "u1")  # already sent: cancelled by a new event
    page.wait_for_timeout(300)
    types = page.evaluate("window.__stored.map(e => e.eventType)")
    assert types[-1] == "EVENT_VOIDED"
    assert page.evaluate("window.__stored[window.__stored.length - 1].payload.voids") == "u1"
    assert errors == []


def test_a_local_match_never_calls_the_server(browser):
    page, errors = open_wizard(browser, signed_in=True)
    page.add_init_script(SERVER)
    page.click('[data-capture-mode="local"]')
    finish_wizard(page)
    page.wait_for_timeout(400)
    add_event(page, "l1")
    assert [c for c in page.evaluate("window.__calls") if c not in ("my_subscriptions", "my_live_matches")] == []
    assert page.evaluate("window.VolleySyncCapture.outbox()") is None
    assert errors == []


def test_a_change_of_the_match_travels_once_as_match_updated(browser):
    page, errors, match = start_synchronized_match(browser)
    types = lambda: page.evaluate("window.__stored.map(e => e.eventType)")  # noqa: E731
    assert types() == ["MATCH_CREATED", "MATCH_STARTED"]
    page.evaluate("window.VolleySyncCapture.reconcileNow()")
    page.wait_for_timeout(200)
    assert types() == ["MATCH_CREATED", "MATCH_STARTED"], "an unchanged match sends nothing"
    page.evaluate(
        """() => { const k = window.VolleyDomain.STORAGE.captureMatch;
          const m = JSON.parse(localStorage.getItem(k)); m.currentSet = 2; m.subs = [{ out: 3, in: 8, set: 1 }];
          localStorage.setItem(k, JSON.stringify(m));
          window.dispatchEvent(new Event('volleylive:events-changed')); }"""
    )
    page.wait_for_timeout(300)
    assert types() == ["MATCH_CREATED", "MATCH_STARTED", "MATCH_UPDATED"]
    sent = page.evaluate("window.__stored[2].payload.match")
    assert sent["currentSet"] == 2 and sent["subs"][0]["in"] == 8
    assert page.evaluate("window.__stored[0].payload.match.currentSet") == 1, "the first version is not altered afterwards"
    page.evaluate("window.VolleySyncCapture.reconcileNow()")
    page.wait_for_timeout(200)
    assert types() == ["MATCH_CREATED", "MATCH_STARTED", "MATCH_UPDATED"], "sent once"
    assert errors == []


def test_a_completed_match_sends_match_ended_once(browser):
    page, errors, _ = start_synchronized_match(browser)
    page.evaluate(
        """() => { const k = window.VolleyDomain.STORAGE.captureMatch;
          const m = JSON.parse(localStorage.getItem(k)); m.status = 'completed';
          localStorage.setItem(k, JSON.stringify(m));
          window.dispatchEvent(new Event('volleylive:events-changed')); }"""
    )
    page.wait_for_timeout(300)
    page.evaluate("window.VolleySyncCapture.reconcileNow()")
    page.wait_for_timeout(200)
    types = page.evaluate("window.__stored.map(e => e.eventType)")
    assert types.count("MATCH_ENDED") == 1
    assert types.index("MATCH_UPDATED") < types.index("MATCH_ENDED")
    assert errors == []


def test_the_capture_screen_shows_a_dot_and_a_banner_only_when_needed(browser):
    page, errors, match = start_synchronized_match(browser)
    dot = page.locator("#syncDot")
    assert dot.count() == 1 and dot.get_attribute("data-tone") == "ok"
    assert page.locator("#syncBanner").count() == 0
    page.evaluate("window.__offline = true")
    add_event(page, "e1")
    page.wait_for_timeout(1500)
    assert dot.get_attribute("data-tone") == "bad"
    assert "HORS LIGNE" in page.locator("#syncBanner").inner_text()
    dot.click(force=True)
    assert "Synchronisation" in page.locator("#syncBubble").inner_text()
    dot.click(force=True)
    assert page.locator("#syncBubble").count() == 0
    assert errors == []


def test_a_local_match_shows_no_synchronization_indicator(browser):
    page, errors = open_wizard(browser, signed_in=False)
    finish_wizard(page)
    page.wait_for_timeout(400)
    assert page.locator("#syncDot").count() == 0 and page.locator("#syncBanner").count() == 0
    assert errors == []


def test_the_person_recording_shares_the_match_from_the_sync_bubble(browser):
    page, errors, match = start_synchronized_match(browser)
    page.locator("#syncDot").click(force=True)
    page.locator("[data-sync-share]").click()
    page.wait_for_timeout(400)
    assert page.locator("#matchShareDialog").is_visible()
    assert "PARTAGER LE MATCH" in page.locator("#matchShareDialog").inner_text()
    page.locator("[data-share-create]").click()
    page.wait_for_timeout(500)
    assert page.evaluate("window.__shareCalls") == [match["capture"]["serverMatchId"]]
    assert "spectator.html#share=" + "d4" * 24 in page.locator("[data-share-link]").inner_text()
    assert page.locator("#syncBubble").count() == 0
    assert errors == []


def test_the_person_recording_shares_the_match_from_the_options_menu(browser):
    page, errors, match = start_synchronized_match(browser)
    page.locator("[data-runtime-options]").click()
    button = page.locator("[data-runtime-share]")
    assert button.is_visible()
    button.click()
    page.wait_for_timeout(400)
    assert page.locator("#matchShareDialog").is_visible()
    page.locator("[data-share-create]").click()
    page.wait_for_timeout(500)
    assert page.evaluate("window.__shareCalls") == [match["capture"]["serverMatchId"]]
    assert errors == []


def test_a_local_match_offers_no_share_line_in_the_options_menu(browser):
    page, errors = open_wizard(browser, signed_in=False)
    finish_wizard(page)
    page.wait_for_timeout(400)
    page.locator("[data-runtime-options]").click()
    assert page.locator("[data-runtime-share]").is_hidden()
    assert errors == []


def test_the_team_of_the_match_is_told_to_the_server_once(browser):
    page, errors, match = start_synchronized_match(browser)
    page.wait_for_timeout(500)
    teams = page.evaluate("window.__teams")
    assert teams == [{"p_match_id": match["capture"]["serverMatchId"], "p_name": match["team"]["name"]}]
    add_event(page, "e1")
    add_event(page, "e2")
    assert len(page.evaluate("window.__teams")) == 1, "not at every flush"
    assert page.evaluate("window.VolleySyncCapture.outbox().teamRegistered") is True
    assert errors == []


def test_a_team_that_is_not_given_is_told_once_and_the_notice_closes(browser):
    # Migration 044 (UI-ADMIN-60): the server refuses a team that is not given to the coach; the capture goes on, the
    # banner says so until it is tapped, and the team is not asked again.
    page, errors, match = start_synchronized_match(browser, "window.__teamRefused = true;")
    page.wait_for_function("window.VolleySyncCapture.outbox().teamNotGiven === true", timeout=10000)
    banner = page.locator("#syncBanner")
    page.wait_for_function("!!document.querySelector('#syncBanner')")
    assert "ÉQUIPE NON CONFIÉE" in banner.inner_text() and "administrateur" in banner.text_content()
    banner.click(force=True)
    assert page.locator("#syncBanner").count() == 0
    add_event(page, "e1")
    page.wait_for_timeout(500)
    assert len(page.evaluate("window.__teams")) == 1, "not asked again"
    assert page.evaluate("window.__stored.some(e => e.eventId === 'e1')") is True, "the capture goes on"
    assert errors == []
