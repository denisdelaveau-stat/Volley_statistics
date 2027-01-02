"""The club pages of the stand-in server with the marks of migration 055 (SYS-SHARE-56): Biot U15 is entered by the staff,
Biot Seniors F is shared by a supporter; one result of each kind, and one of the federation without a mark."""
import json

from clubs_support import BIOT, CONFIG, IPHONE_13, MATCH, SERVER, team_results, v2_page
from spectator_support import SPECTATOR_URI, live_rows

STAFF = {"certified": True}
SUPPORTER = {"certified": False, "byIndividual": True}
OTHER = "4c1f0a52-3c1d-4e0b-9a37-2f6d8c1e7a92"


def marked(staff=STAFF, supporter=SUPPORTER):
    """(directory, club page, results of the teams)."""
    page = v2_page()
    page["teams"][0]["live"].update(staff)
    page["teams"][1]["live"] = {"matchId": OTHER, "title": "Biot Seniors F_vs_Cannes_2026-12-18",
                                "score": {"set": 2, "a": 18, "b": 21}, **supporter}
    page["results"][0].update(staff)
    page["results"][1].update(supporter, mvp=None)
    page["results"].append({**page["results"][1], "matchId": None, "opponent": "Fédéral VB", "official": True})
    for k in ("certified", "byIndividual"):
        page["results"][2].pop(k, None)
    results = team_results()
    results["t-sen"][0].update(staff)
    results["t-sen"][1].update(supporter, mvp=None)
    directory = [{"clubId": BIOT, "name": "AS Biot Volley", "city": "Biot", "publicTeams": 2,
                  "live": [{**t["live"], "team": t["name"]} for t in page["teams"]]}]
    return directory, page, results


def open_marked(browser, hash_="#clubs", viewport=IPHONE_13, match=None, lang="fr", data=None):
    """The Spectator View of a signed-in follower; match: the marks that public_match answers."""
    directory, club, results = data or marked()
    page = browser.new_page(viewport=viewport, bypass_csp=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(SERVER)
    page.add_init_script("""if (!window.__marked) { window.__marked = true;
      window.__session = { user: { id: 'u1', email: 'camille@exemple.fr' } };
      window.__dir = %s; window.__page = %s; window.__results = %s; window.__rows = %s;
      var make = window.supabase.createClient, marks = %s;
      window.supabase.createClient = function () {
        var c = make.apply(this, arguments), rpc = c.rpc;
        c.rpc = function (name) { var r = rpc.apply(c, arguments);
          return name === 'public_match' ? r.then(function (x) { if (x.data) Object.assign(x.data, marks); return x; }) : r; };
        return c; }; }""" % tuple(json.dumps(x) for x in (directory, club, results, live_rows(2), match or {})))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);"
                         "localStorage.setItem('volleyLive.language.v1', %s);" % (json.dumps(CONFIG), json.dumps(json.dumps(lang))))
    page.goto(SPECTATOR_URI + hash_)
    return page, errors


__all__ = ["MATCH", "OTHER", "STAFF", "SUPPORTER", "marked", "open_marked"]
