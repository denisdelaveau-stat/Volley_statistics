"""Replay recorded matches through « Ce qui compte maintenant » (What Matters Now) and list what the card would show.

UI-SPECTATOR-NOW-75: the thresholds, cooldowns and samples are tuned on recorded matches. The matches carry no time per
rally, so each rally lasts `--rally-seconds` (30 s by default: a set of about 45 rallies in about 25 minutes); the
policy is stepped every second between two rallies, so the lifetimes and cooldowns expire as on a live page.

    python tools/wmn_replay.py                      # the reference match and the demo match, one line per insight
    python tools/wmn_replay.py --summary            # counts per set and per type only
    python tools/wmn_replay.py --config '{"threshold": 75}'   # with configuration overrides (merged with the defaults)
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
MATCHES = {
    "reference": ROOT / "statistics/data/match_record_reference.json",
    "demo": ROOT / "statistics/data/match_demo_v4.json",
}

REPLAY_JS = """
([doc, over, rallySeconds]) => {
  const P = window.VolleySpectatorParts, W = window.VolleyWmn;
  const cfg = W.config(Object.assign({}, (window.VolleySpectatorConfig || {}).insights || {}, over || {}));
  const sets = [...new Set(doc.rallies.map(r => r.setNumber))].sort((a, b) => a - b);
  const out = [];
  let t = 0;
  for (const set of sets) {
    const policy = W.policy(cfg);
    const inSet = doc.rallies.filter(r => r.setNumber === set);
    let shownId = null;
    for (let k = 1; k <= inSet.length; k++) {
      const d = JSON.parse(JSON.stringify(doc));
      const keep = doc.rallies.filter(r => r.setNumber < set).concat(inSet.slice(0, k));
      const ids = new Set(keep.map(r => r.rallyId));
      d.rallies = keep;
      d.events = doc.events.filter(e => !e.rallyId || ids.has(e.rallyId));
      d.match.lifecycleStatus = 'IN_PROGRESS'; d.match.status = 'IN_PROGRESS'; d.match.currentSetNumber = set;
      d.sets = doc.sets.filter(s => s.setNumber <= set).map(s => Object.assign({}, s));
      const last = d.sets[d.sets.length - 1]; last.status = 'IN_PROGRESS'; delete last.finalScore;
      const m = P.build(d, set);
      const input = { set: m.currentSet, rallies: m.rallies, setsWon: m.sets, rules: m.rules, history: m.history || [] };
      const candidates = W.detect(input, cfg);
      const r = m.rallies[m.rallies.length - 1];
      for (let s = 0; s < rallySeconds; s++) {
        const shown = policy.step(candidates, (t + s) * 1000);
        const id = shown ? shown.id : null;
        if (id !== shownId) {
          if (shown) out.push({ set, rally: k, home: r.homeScore, away: r.awayScore, type: shown.type,
            priority: shown.priority, relevance: Math.round(shown.relevanceScore), team: shown.team || '', id: shown.id });
          shownId = id;
        }
      }
      t += rallySeconds;
    }
    out.push({ set, end: inSet.length });
  }
  return out;
}
"""


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--match", choices=[*MATCHES, "all"], default="all")
    ap.add_argument("--config", default="{}", help="JSON overrides of the insights configuration")
    ap.add_argument("--rally-seconds", type=int, default=30)
    ap.add_argument("--summary", action="store_true")
    args = ap.parse_args()
    over = json.loads(args.config)
    names = list(MATCHES) if args.match == "all" else [args.match]
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(locale="fr-FR", locale="fr-FR")
        page.goto((ROOT / "spectator.html").as_uri())
        page.wait_for_function("window.VolleySpectatorParts && window.VolleyWmn")
        for name in names:
            doc = json.loads(MATCHES[name].read_text(encoding="utf-8"))
            rows = page.evaluate(REPLAY_JS, [doc, over, args.rally_seconds])
            print(f"== {name}")
            per_set: dict[int, list] = {}
            for row in rows:
                per_set.setdefault(row["set"], []).append(row)
            for s, items in per_set.items():
                shown = [x for x in items if "type" in x]
                end = next(x["end"] for x in items if "end" in x)
                types = Counter(x["type"] for x in shown)
                print(f"  set {s}: {len(shown)} insights over {end} rallies  " + ", ".join(f"{k} {v}" for k, v in types.most_common()))
                if not args.summary:
                    for x in shown:
                        print(f"     r{x['rally']:>2} {x['home']:>2}-{x['away']:<2} {x['priority']:<8} {x['relevance']:>3}  {x['type']:<20} {x['team']}")
        browser.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
