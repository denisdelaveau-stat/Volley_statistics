"""Capture v1 (« volley-live-capture », one event per rally) derived from the single reference match
(statistics/data/match_record_reference.json). There is no separate v1 file: the capture format is tested on the same
match as the unified one. JS twin: tests/unit/capture-v1.js (keep both in step)."""
from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REFERENCE = ROOT / "statistics/data/match_record_reference.json"
POSITION = {"OH": "oh", "MB": "mb", "SET": "setter", "OPP": "opp", "LIB": "libero"}
ACTION = {"SERVICE": "service", "RECEPTION": "reception", "ATTACK": "attack", "BLOCK": "block",
          "DEFENSE": "defense", "SET": "set", "FREEBALL": "freeball"}


def reference_v2() -> dict:
    return json.loads(REFERENCE.read_text(encoding="utf-8"))


_DAY = "2015-01-25"


def _iso(ms_from_base: int, day: str | None = None) -> str:
    """The match day of the reference (v2 match.matchDate), 11:25 UTC, plus the offset."""
    base = datetime.fromisoformat((day or _DAY) + "T11:25:00+00:00").astimezone(timezone.utc)
    return (base + timedelta(milliseconds=ms_from_base)).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def capture_v1(v2: dict | None = None, upto_set: int | None = None) -> dict:
    """upto_set: keep the sets 1 to upto_set only (a match stopped at the end of that set)."""
    v2 = v2 or reference_v2()
    global _DAY
    _DAY = v2["match"].get("matchDate") or "2015-01-25"
    ours = v2["match"]["ourTeamId"]
    mine = [p for p in v2["players"] if p["teamId"] == ours]
    number = {p["playerId"]: p["number"] for p in mine}
    role = {p["number"]: p["role"] for p in mine}
    first = v2["sets"][0]
    zones = {z: number[first["startingLineup"][z]] for z in ("p1", "p2", "p3", "p4", "p5", "p6")}

    def by_role(r):
        return sorted(n for n in zones.values() if role[n] == r)

    oh, mb = by_role("OH"), by_role("MB")
    libero = next(p["number"] for p in mine if p["role"] == "LIB")
    terminal = {r["terminalEventId"]: r for r in v2["rallies"]}
    ordered = sorted(v2["events"], key=lambda e: e["sequenceNumber"])
    by_rally: dict = {}
    for e in ordered:
        if e.get("rallyId"):
            by_rally.setdefault(e["rallyId"], []).append(e)

    def is_ours(e):
        return e["teamId"] == ours and e.get("playerId") and e["actionType"] != "OPPONENT_ACTION"

    events, subs, done = [], [], {}
    for e in ordered:
        if e["eventType"] == "SUBSTITUTION" and e["teamId"] == ours:
            subs.append({"set": e["setNumber"], "at": done.get(e["setNumber"], 0), "out": number[e["playerOutId"]],
                         "in": number[e["playerInId"]], "ts": _iso(len(events) * 40000)})
            continue
        rally = terminal.get(e["eventId"])
        if not rally:
            continue
        we_won = rally["winnerTeamId"] == ours
        if we_won:
            points = [x for x in by_rally[rally["rallyId"]] if is_ours(x) and x["evaluation"] == "POINT"]
            pick = points[-1] if points else None
        else:
            pick = e if is_ours(e) and e["evaluation"] == "ERROR" else None
        ts = _iso(len(events) * 40000)
        done[rally["setNumber"]] = done.get(rally["setNumber"], 0) + 1
        events.append({
            "id": len(events) + 1, "set": rally["setNumber"], "timestamp": ts, "time": ts[11:19],
            "action": ACTION[pick["actionType"]] if pick else "adverse",
            "result": ("point" if pick["evaluation"] == "POINT" else "error") if pick else ("error" if we_won else "point"),
            "player": number[pick["playerId"]] if pick else "A",
            "winningTeam": "team1" if we_won else "team2",
            "pointOrigin": ("earned" if pick["evaluation"] == "POINT" else "opponent_error") if pick else ("opponent_error" if we_won else "earned"),
            "scoreA": rally["scoreAfter"]["our"], "scoreB": rally["scoreAfter"]["opponent"],
        })
    last = v2["sets"][-1]
    if upto_set:
        last = v2["sets"][upto_set - 1]
        events = [e for e in events if e["set"] <= upto_set]
        subs = [x for x in subs if x["set"] <= upto_set]
    return {
        "format": "volley-live-capture", "version": 1, "savedAt": _iso(0),
        "match": {
            "id": v2["match"]["matchId"], "name": v2["match"]["name"], "status": "in_progress", "createdAt": _iso(0),
            "team": {
                "name": next(t["name"] for t in v2["teams"] if t["teamId"] == ours),
                "players": sorted(p["number"] for p in mine),
                "roster": sorted(({"number": p["number"], "name": p["name"], "position": POSITION[p["role"]]} for p in mine),
                                 key=lambda r: r["number"]),
            },
            "opponent": {"name": next(t["name"] for t in v2["teams"] if t["teamId"] != ours)},
            "startingLineup": {"oh1": oh[0], "oh2": oh[1], "mb1": mb[0], "mb2": mb[1], "setter": by_role("SET")[0],
                               "opposite": by_role("OPP")[0], "libero": libero},
            "startingRotation": zones,
            "firstRally": {"antibesState": "service" if first["initialServingTeamId"] == ours else "reception"},
            "format": v2["match"]["rules"], "currentSet": last["setNumber"], "subs": subs,
        },
        "score": {"team1": last["finalScore"]["our"], "team2": last["finalScore"]["opponent"]},
        "events": events, "chartData": [],
    }
