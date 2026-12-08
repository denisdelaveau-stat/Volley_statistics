"""Builds the interface-validation reference match from the Braslovce archive.

Input : the Braslovce archive as received (Braslovce_vs_Nova_KBM_Branik_2015-01-25.VolleyLive_v1.25.0.json), given as
        the only argument. It is not kept in the repository: the single reference is the output below.
Output: statistics/data/match_record_reference.json (+ statistics/data/reference-fixture.js)

What is kept from the archive: every rally (serving team, winner, score before / after), the rotation of our team,
the opponent events and the kind of every action (type, evaluation). The match therefore keeps the same score
dynamic.

What is rebuilt for our team (Braslovce):
- the roster in play: 2 main outside hitters (06, 12) and one that comes in (08), 1 main opposite (09) and one that
  comes in (16), 2 middles (10, 15), 1 setter (04), 1 libero (01);
- the substitutions (legal: same position, a starter comes back once, at most 6 per set);
- the libero: in for the back-row middle (P5 / P6 when we serve, P1 too when we receive);
- who plays each action, by zone at the start of the rally: server = P1, receivers = libero + outside hitters,
  attackers = front row + back-row attack of the opposite and pipe of the outside hitters, blockers = front row;
- a set before every attack that has none;
- scripted arcs (form going down / up per player and per set) that produce the coach alerts.

Deterministic: same input, same output (fixed seed). Run: python tools/build_reference_fixture.py <path of the archive>
"""

import copy
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else None
OUT = ROOT / 'statistics/data/match_record_reference.json'

JS = ROOT / 'statistics/data/reference-fixture.js'
US = 'team-br4'
P = lambda n: 'team-br4-p%02d' % n  # noqa: E731

S, L = P(4), P(1)
OH_A, OH_B, OH_SUB = P(6), P(12), P(8)
OH_C, OH_D, OH_E = P(3), P(5), P(11)  # rotation outside hitters (squad of seven)
OPP_A, OPP_SUB = P(9), P(16)
MB_A, MB_B = P(10), P(15)
ROLE = {S: 'SET', L: 'LIB', OH_A: 'OH', OH_B: 'OH', OH_SUB: 'OH', OH_C: 'OH', OH_D: 'OH', OH_E: 'OH', OPP_A: 'OPP', OPP_SUB: 'OPP', MB_A: 'MB', MB_B: 'MB'}
FRONT = ('p2', 'p3', 'p4')
BACK = ('p1', 'p5', 'p6')

# Substitutions: (set, first rally played by the substitute, player out, player in). The starter comes back in the
# same position (second line of a pair). Rally numbers are those of the archive.
SUBS = [
    (2, 25, OH_B, OH_SUB),  # 16-8: 12 is struggling (reception, attack error, blocked) -> 08 comes in
    (2, 14, OPP_A, OPP_SUB),  # the main opposite is rested for the rest of the set
    (3, 36, OH_B, OH_SUB),  # 20-15: 12 has just made a third attack error in a row -> 08 comes back in
    # Squad rotation, so that several outside hitters and both opposites have a readable sample (a trend needs 10 actions).
    (2, 10, OH_A, OH_C), (2, 30, OH_C, OH_A),  # 03 spells 06
    (3, 4, OH_A, OH_C), (3, 14, OH_C, OH_A),  # 03 spells 06
    (3, 18, OH_A, OH_SUB), (3, 30, OH_SUB, OH_A),  # 08 spells 06
    (3, 24, OPP_A, OPP_SUB),  # 16 plays the end of set 3 (09 is tiring)
]

# Attacks played by a given player (rally id -> attacker of each of our attacks, in order; None = free choice), and
# players kept off the attack in a span of rallies (set, first, last), so that the scripted arcs do happen.
ATTACKER = {
    's2-r006': [P(12)],
    's2-r007': [P(12), None, None],
    's2-r022': [P(12)],  # attack out
    's2-r024': [None, P(12)],  # blocked
    's2-r036': [P(16)],  # first point of the substitute opposite (zone 2)
    's3-r036': [P(8)],  # 08 back in: kill from zone 2
    's3-r025': [P(12)],  # error 1
    's3-r028': [P(12)],  # error 2
    's3-r035': [None, None, P(12)],  # error 3 -> errorStreak, then substituted
}
# Receiver forced on a rally: the opponent targets the substitute 08 at the end of set 3 (insight « serve target »).
RECEIVER = {'s3-r036': P(8), 's3-r040': P(8), 's3-r042': P(8)}
NO_ATTACK = {P(12): [(2, 8, 24), (3, 26, 35)]}

# Form per player and per set: (kill factor, error factor) applied to the attacker weights; reception form is
# (good factor, bad factor). Values above 1 make the outcome more likely for this player.
ATTACK_FORM = {
    OH_A: {1: (0.5, 1.4), 2: (0.9, 1.0), 3: (3.5, 0.3)},  # 06: slow start, rises through the match
    OH_B: {1: (1.5, 0.6), 2: (0.1, 4.0), 3: (0.6, 2.5)},  # 12: good set 1, collapses in set 2, fragile in set 3
    OH_SUB: {2: (1.8, 0.4), 3: (1.4, 0.6)},  # 08: comes in hot
    OPP_A: {1: (1.6, 0.6), 2: (1.2, 0.8), 3: (0.8, 2.0)},  # 09: main scorer, tires in set 3
    OH_C: {1: (0.6, 1.5), 2: (1.8, 0.5)},  # 03: shaky in set 1, then settles
    OPP_SUB: {2: (1.2, 1.0), 3: (1.0, 1.0)},
    MB_A: {1: (2.0, 0.6), 2: (1.8, 0.7), 3: (1.6, 0.8)},  # 10: efficient quick attacker
    MB_B: {1: (1.4, 0.9), 2: (1.2, 1.0), 3: (0.8, 1.6)},
    S: {1: (0.6, 1.0), 2: (0.6, 1.0), 3: (0.6, 1.0)},
}
RECEPTION_FORM = {
    L: {1: (1.4, 0.6), 2: (1.3, 0.7), 3: (0.8, 1.4)},  # libero: solid, then unstable at the end of set 3
    OH_A: {1: (1.0, 1.0), 2: (1.1, 0.9), 3: (1.2, 0.8)},
    OH_B: {1: (1.1, 0.9), 2: (0.3, 3.0), 3: (0.7, 1.8)},  # 12: reception breaks down in set 2
    OH_SUB: {2: (1.0, 1.0), 3: (1.0, 1.0)},
}

# Targeted edits (rally id -> list of (index of our action in the rally, field, value)): rare, each one documented.
FORCE = {}

# Corrections of archive events that do not make a playable sequence (applied before the rebuild).
PATCH = {
    # An opponent « service point » and our « reception error » in the middle of a rally: the opponent's poor dig
    # goes over as a free ball, which we play back.
    's1-r033': {
        'evt-0213': {'actionType': 'FREEBALL', 'evaluation': 'NEUTRAL', 'quality': 'positive'},
        'evt-0214': {'actionType': 'FREEBALL', 'evaluation': 'NEUTRAL', 'quality': 'positive'},
    },
    # Reception then « block » of ours then opponent point: reception poor -> set -> attack out.
    's3-r028': {'evt-0720': {'actionType': 'ATTACK', 'evaluation': 'ERROR', 'quality': 'error'}},
    # « Attack point » of ours in a rally the opponent wins: the attack was out.
    's1-r023': {'evt-0157': {'evaluation': 'ERROR', 'quality': 'error'}},
    # Our block « in play » then opponent point: the block goes out.
    's2-r038': {'evt-0519': {'evaluation': 'ERROR', 'quality': 'error'}},
}


def rng_for(*key):
    return random.Random('|'.join(str(k) for k in key))


def pick(rng, weighted):
    weighted = [(p, w) for p, w in weighted if w > 0]
    total = sum(w for _, w in weighted)
    x = rng.random() * total
    for p, w in weighted:
        x -= w
        if x <= 0:
            return p
    return weighted[-1][0]


def zone_of(zones, pid):
    for z, v in zones.items():
        if v == pid:
            return z
    return None


def main():
    if SRC is None or not SRC.exists():
        sys.exit('usage: python tools/build_reference_fixture.py <Braslovce archive .json>')
    src = json.loads(SRC.read_text(encoding='utf-8'))
    out = copy.deepcopy(src)

    # ---------------------------------------------------------------- line-ups
    # Base rotation of every rally: the archive's, with the middle-blocker « substitutions » of the archive undone
    # (an outside hitter replaced the middle 15 at the service: not a realistic pattern).
    lineups = {lv['lineupVersionId']: lv for lv in out['lineups']}
    rallies = sorted(out['rallies'], key=lambda r: (r['setNumber'], r['rallyNumber']))
    court = {}  # rallyId -> zones (real players)
    for r in rallies:
        zones = dict(lineups[r['lineupVersionId']]['zones'])
        for z, v in zones.items():
            if v in (P(5), P(8)):
                zones[z] = MB_B
        court[r['rallyId']] = zones
    # Our substitutions.
    for set_no, first, pout, pin in SUBS:
        for r in rallies:
            if r['setNumber'] == set_no and r['rallyNumber'] >= first:
                z = zone_of(court[r['rallyId']], pout)
                if z:
                    court[r['rallyId']][z] = pin

    def on_court(r):
        zones = dict(court[r['rallyId']])
        serving = r['servingTeamId'] == US
        for z in ('p5', 'p6') if serving else ('p1', 'p5', 'p6'):
            if ROLE.get(zones[z]) == 'MB':
                zones[z] = L
        return zones

    for r in rallies:
        lv = lineups[r['lineupVersionId']]
        lv['zones'] = dict(court[r['rallyId']])
        played = on_court(r)
        lv['onCourtPlayerIds'] = [played[z] for z in ('p1', 'p2', 'p3', 'p4', 'p5', 'p6')]
        lv['source'] = 'INFERRED'
        r['onCourtPlayerIds'] = list(lv['onCourtPlayerIds'])
        setter_zone = zone_of(court[r['rallyId']], S)
        r['setterRotationAtStart'] = setter_zone.upper()
    for st in out['sets']:
        first = next(r for r in rallies if r['setNumber'] == st['setNumber'])
        st['startingLineup'] = dict(court[first['rallyId']])
        st['lineupVerified'] = True

    # ---------------------------------------------------------------- events
    events = sorted(out['events'], key=lambda e: e['sequenceNumber'])
    by_rally = {}
    for e in events:
        if e.get('rallyId'):
            by_rally.setdefault(e['rallyId'], []).append(e)
    # Opponent substitutions and time-outs keep their place: they are attached to the rally that follows them.
    pending_before = {}
    loose = []
    for e in events:
        if e.get('rallyId'):
            if loose:
                pending_before.setdefault(e['rallyId'], []).extend(loose)
                loose = []
        elif e['eventType'] == 'SUBSTITUTION' and e['teamId'] == US:
            continue  # rebuilt below
        else:
            loose.append(e)
    for set_no, first, pout, pin in SUBS:
        rid = 's%d-r%03d' % (set_no, first)
        pending_before.setdefault(rid, []).append(
            {
                'eventId': None,
                'eventType': 'SUBSTITUTION',
                'matchId': src['match']['matchId'],
                'setId': 'set-%d' % set_no,
                'setNumber': set_no,
                'recordedAt': None,
                'status': 'ACTIVE',
                'provenance': 'SYNTHETIC',
                'teamId': US,
                'playerOutId': pout,
                'playerInId': pin,
            }
        )

    new_events = []
    terminal = {}

    def emit(e):
        new_events.append(e)

    for r in rallies:
        rid = r['rallyId']
        set_no = r['setNumber']
        rng = rng_for(rid)
        zones = on_court(r)
        real = court[rid]
        front = [zones[z] for z in FRONT]
        back = [zones[z] for z in BACK]
        for e in pending_before.get(rid, []):
            emit(dict(e))
        acts = [dict(e) for e in by_rally.get(rid, [])]
        for eid, changes in PATCH.get(rid, {}).items():
            next(x for x in acts if x['eventId'] == eid).update(changes)
        rebuilt = []
        attack_index = [0]
        poss = []  # our touches since the ball came over

        def ours(x):
            return x['teamId'] == US and x['actionType'] != 'OPPONENT_ACTION' and x.get('playerId')

        def digger(exclude=None):
            w = {'LIB': 1.0, 'OH': 0.7, 'OPP': 0.5, 'SET': 0.35, 'MB': 0.15}
            return pick(rng, [(p, w.get(ROLE.get(p), 0) * (1.0 if p in back else 0.35)) for p in zones.values() if p != exclude])

        def first_touch(template):
            # A possession never starts with a set: the dig (or the cover after a block touch) is recreated.
            d = dict(template)
            d.update(actionType='DEFENSE', evaluation='NEUTRAL', winnerTeamId=None, eventId=None, provenance='SYNTHETIC')
            d['playerId'] = digger()
            d['quality'] = 'positive' if rng.random() < 0.6 else 'poor'
            rebuilt.append(d)
            poss.append(d)

        for i, e in enumerate(acts):
            if not ours(e):
                rebuilt.append(e)
                poss = []
                continue
            t, ev = e['actionType'], e['evaluation']
            prev_ours = poss[-1] if poss else None
            nxt = acts[i + 1] if i + 1 < len(acts) else None
            rest = []
            for x in acts[i + 1 :]:
                if not ours(x):
                    break
                rest.append(x['actionType'])
            if t == 'SERVICE':
                e['playerId'] = real['p1']
            elif t == 'RECEPTION':
                cands = [(zones[z], {'LIB': 0.3, 'OH': 0.5}.get(ROLE.get(zones[z]), 0)) for z in zones]
                cands = [(p, w * form(RECEPTION_FORM, p, set_no, ev, e.get('quality'))) for p, w in cands]
                e['playerId'] = RECEIVER.get(rid) or pick(rng, cands)
                if e['playerId'] not in zones.values():
                    sys.exit('%s: forced receiver %s not on court' % (rid, e['playerId']))
                e['quality'] = reception_quality(rng, e, set_no, 'ATTACK' in rest)
            elif t in ('DEFENSE', 'FREEBALL'):
                e['playerId'] = digger()
            elif t == 'BLOCK':
                w = {'MB': 1.0, 'OPP': 0.6, 'OH': 0.5, 'SET': 0.35}
                e['playerId'] = pick(rng, [(p, w.get(ROLE.get(p), 0)) for p in front])
            elif t == 'SET':
                if not poss or poss[-1]['actionType'] == 'BLOCK':
                    first_touch(e)
                e['playerId'] = setter_for(poss[-1] if poss else None, zones)
            elif t == 'ATTACK':
                outcome = 'KILL' if ev == 'POINT' else 'ERROR' if ev == 'ERROR' else 'IN'
                if (
                    outcome == 'IN'
                    and nxt
                    and nxt['teamId'] != US
                    and nxt['actionType'] == 'BLOCK'
                    and nxt['evaluation'] == 'POINT'
                ):
                    outcome = 'BLOCKED'
                first_ball = bool(poss and poss[0]['actionType'] == 'RECEPTION')
                good_pass = first_ball and poss[0].get('quality') in ('perfect', 'positive')
                cands = []
                for z, p in zones.items():
                    role, w = ROLE.get(p), 0.0
                    if z in FRONT:
                        w = {'OH': 1.0, 'OPP': 1.05, 'MB': 0.6, 'SET': 0.05}.get(role, 0)
                        if role == 'MB':
                            w *= 2.2 if good_pass else 0.3 if first_ball else 0.6
                    else:
                        w = {'OPP': 0.6, 'OH': 0.22}.get(role, 0)
                    kf, xf = ATTACK_FORM.get(p, {}).get(set_no, (1.0, 1.0))
                    w *= kf if outcome == 'KILL' else xf if outcome in ('ERROR', 'BLOCKED') else 1.0
                    if any(s == set_no and a <= r['rallyNumber'] <= b for s, a, b in NO_ATTACK.get(p, [])):
                        w = 0
                    cands.append((p, w))
                forced = ATTACKER.get(rid, [])
                k = attack_index[0]
                attack_index[0] += 1
                attacker = forced[k] if k < len(forced) and forced[k] else pick(rng, cands)
                if attacker not in zones.values():
                    sys.exit('%s: forced attacker %s not on court' % (rid, attacker))
                if prev_ours and prev_ours['actionType'] == 'SET':
                    prev_ours['quality'] = set_quality(rng, set_no, outcome)
                elif attacker != S:
                    if not poss or poss[-1]['actionType'] == 'BLOCK':
                        first_touch(e)
                    s = dict(e)
                    s.update(
                        actionType='SET',
                        evaluation='NEUTRAL',
                        winnerTeamId=None,
                        eventId=None,
                        provenance='SYNTHETIC',
                        playerId=setter_for(poss[-1], zones),
                    )
                    s['quality'] = set_quality(rng, set_no, outcome)
                    rebuilt.append(s)
                    poss.append(s)
                e['playerId'] = attacker
            rebuilt.append(e)
            poss.append(e)
        for idx, field, value in FORCE.get(rid, []):
            [x for x in rebuilt if x['teamId'] == US and x.get('playerId')][idx][field] = value
        for e in rebuilt:
            emit(e)
        terminal[rid] = r['terminalEventId']

    # The capture records the opponent with two kinds of information only: an attack that scores, or a fault that gives
    # us the point (OPPONENT_ACTION, POINT or ERROR). Every other opponent contact is dropped; the terminal event of a
    # rally won or lost by the opponent keeps its place and becomes one of the two.
    terminal_ids = set(terminal.values())
    kept = []
    for e in new_events:
        if e['eventType'] == 'ACTION' and e['teamId'] != US:
            if e.get('eventId') not in terminal_ids:
                continue
            point = e.get('winnerTeamId') != US
            e.update(
                actionType='OPPONENT_ACTION',
                evaluation='POINT' if point else 'ERROR',
                quality='point' if point else 'error',
                playerId=None,
            )
        kept.append(e)
    new_events = kept

    # Renumber: event ids, sequence numbers, action order inside the rally, terminal event of the rally.
    old_to_new = {}
    order = {}
    for n, e in enumerate(new_events, 1):
        new_id = 'evt-%04d' % n
        if e.get('eventId'):
            old_to_new[e['eventId']] = new_id
        e['eventId'] = new_id
        e['sequenceNumber'] = n
        if e.get('rallyId'):
            order[e['rallyId']] = order.get(e['rallyId'], 0) + 1
            e['actionOrder'] = order[e['rallyId']]
    for r in rallies:
        r['terminalEventId'] = old_to_new[r['terminalEventId']]
    out['events'] = new_events
    out['live']['lastSequenceNumber'] = len(new_events)
    out['generatedAt'] = '2026-12-08T12:00:00.000Z'
    out['match']['name'] = 'Braslovče vs Nova KBM Branik (référence)'
    out['match']['status'] = 'TEST_FIXTURE'
    out['dataQuality'] = {
        'fixture': True,
        'lineupsVerified': True,
        'syntheticEvents': sum(1 for e in new_events if e.get('provenance') == 'SYNTHETIC'),
        'reference': {
            'purpose': 'Interface validation reference (Duel de poste, Analyse joueurs, alerts, momentum).',
            'source': SRC.name,
            'generator': 'tools/build_reference_fixture.py',
            'keeps': 'rallies, serving team, winner and score of every rally; the opponent as the capture records it (a scoring attack or a fault, nothing else)',
        },
        'unknownFields': [],
    }
    check(out, src)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    JS.write_text(
        '/* Generated from %s */\nwindow.VolleyReferenceFixture=%s;\n'
        % (OUT.name, json.dumps(out, ensure_ascii=False, separators=(',', ':'))),
        encoding='utf-8',
    )
    print('written', OUT.relative_to(ROOT), JS.relative_to(ROOT), len(new_events), 'events')


def form(table, p, set_no, ev, quality):
    good, bad = table.get(p, {}).get(set_no, (1.0, 1.0))
    if ev == 'ERROR' or quality in ('negative', 'poor'):
        return bad
    if quality in ('perfect', 'positive'):
        return good
    return 1.0


def reception_quality(rng, e, set_no, attack_follows):
    """Reception grade consistent with what follows (receptionGrade: perfect 3, positive 2, poor 1, negative 0).

    - no attack of ours follows (overpass, free ball sent back): negative (0) or poor (1);
    - an attack follows: good pass, positive (2) or perfect (3), or average pass, poor (1): the play goes on with a
      high ball. The share of good passes follows the form of the receiver.
    """
    if e['evaluation'] == 'ERROR':
        return 'error'
    if not attack_follows:
        return 'negative' if rng.random() < 0.6 else 'poor'
    good, bad = RECEPTION_FORM.get(e['playerId'], {}).get(set_no, (1.0, 1.0))
    p_good = max(0.1, min(0.9, 0.62 * good / (good + bad) * 2))
    if rng.random() < p_good:
        return 'perfect' if rng.random() < 0.35 else 'positive'
    return 'poor'


def setter_for(prev_ours, zones):
    # The setter sets, unless she played the first ball: then the libero (or the opposite) sets.
    if prev_ours and prev_ours['playerId'] == S and prev_ours['actionType'] in ('DEFENSE', 'RECEPTION', 'FREEBALL'):
        return L if L in zones.values() else next(p for p in zones.values() if ROLE.get(p) == 'OPP')
    return S


def set_quality(rng, set_no, outcome):
    # The setter drifts at the end of the match: more poor sets in set 3.
    poor = {1: 0.12, 2: 0.15, 3: 0.35}[set_no] + (0.15 if outcome in ('ERROR', 'BLOCKED') else 0)
    if rng.random() < poor:
        return 'poor' if rng.random() < 0.7 else 'negative'
    return 'perfect' if rng.random() < 0.6 else 'positive'


def check(out, src):
    """Invariants: the score dynamic of the archive, legal court, plausible actions."""
    errs = []
    a = {r['rallyId']: r for r in src['rallies']}
    lv = {x['lineupVersionId']: x for x in out['lineups']}
    ev_by_id = {e['eventId']: e for e in out['events']}
    for r in out['rallies']:
        o = a[r['rallyId']]
        for k in ('servingTeamId', 'winnerTeamId', 'scoreBefore', 'scoreAfter'):
            if r[k] != o[k]:
                errs.append('%s %s changed' % (r['rallyId'], k))
        t = ev_by_id[r['terminalEventId']]
        if t['rallyId'] != r['rallyId'] or t.get('winnerTeamId') != r['winnerTeamId']:
            errs.append('%s terminal event mismatch' % r['rallyId'])
        zones = lv[r['lineupVersionId']]['zones']
        if len(set(zones.values())) != 6:
            errs.append('%s duplicate player' % r['rallyId'])
        oncourt = set(r['onCourtPlayerIds'])
        for e in out['events']:
            pass
    rally_of = {r['rallyId']: r for r in out['rallies']}
    for e in out['events']:
        if e['eventType'] != 'ACTION' or e['teamId'] != US or not e.get('playerId'):
            continue
        r = rally_of[e['rallyId']]
        zones = lv[r['lineupVersionId']]['zones']
        on = r['onCourtPlayerIds']
        pid, t = e['playerId'], e['actionType']
        if pid not in on:
            errs.append('%s %s not on court (%s)' % (e['eventId'], pid, t))
        if t == 'SERVICE' and zones['p1'] != pid:
            errs.append('%s server not in P1' % e['eventId'])
        if pid == L and t in ('ATTACK', 'BLOCK', 'SERVICE'):
            errs.append('%s libero %s' % (e['eventId'], t))
        if t == 'BLOCK' and zone_of(zones, pid) not in FRONT:
            errs.append('%s back-row block' % e['eventId'])
        if t == 'ATTACK' and ROLE.get(pid) == 'MB' and zone_of(zones, pid) not in FRONT:
            errs.append('%s back-row middle attack' % e['eventId'])
    if errs:
        print('\n'.join(errs[:40]))
        sys.exit('check failed: %d problem(s)' % len(errs))


if __name__ == '__main__':
    main()
