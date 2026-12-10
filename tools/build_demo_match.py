"""Builds the demonstration match shown to the user (library and TEST mode): an invented five-set match.

Output: statistics/data/match_demo_v4.json (unified format v2.1). Teams and players are fictitious.
The automated tests keep their own reference (match_record_reference.json, tools/build_reference_fixture.py).

What makes it credible:
- 3-2 (25-22, 23-25, 25-19, 21-25, 15-12), each point scored by the serving or the receiving side as in a real match;
- a squad of 14: 2 setters, 4 outside hitters, 2 opposites, 3 middles, 2 liberos, in a 5-1;
- rotation on every side-out, the libero for the back-row middle, legal substitutions, time-outs after runs;
- rallies with several exchanges (reception or dig, set, attack, block);
- a form per player and per set, so that the match has players on the rise, steady and fading.
The opponent is recorded as the capture records it: a scoring attack or a fault.

Deterministic. Run: python tools/build_demo_match.py [seed]
"""

import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'statistics/data/match_demo_v4.json'
SEED = 14

MATCH_ID = 'demo-atl-med-v4'
US, THEM = 'team-atl', 'team-med'
P = lambda n: 'team-atl-p%02d' % n  # noqa: E731
O = lambda n: 'team-med-p%02d' % n  # noqa: E731
ZONES = ('p1', 'p2', 'p3', 'p4', 'p5', 'p6')
FRONT = ('p2', 'p3', 'p4')

SQUAD = [
    (1, 'ZOÉ GARNIER', 'LIB'),
    (2, 'CHLOÉ BERNARD', 'SET'),
    (4, 'MANON PETIT', 'OH'),
    (5, 'JULIE MERCIER', 'MB'),
    (7, 'LÉA MARTIN', 'SET'),
    (8, 'NINA LEROY', 'MB'),
    (9, 'CAMILLE ROUX', 'OH'),
    (10, 'SARAH LAMBERT', 'OPP'),
    (11, 'INÈS MOREAU', 'OH'),
    (12, 'CLARA DUBOIS', 'MB'),
    (13, 'LUCIE FAURE', 'LIB'),
    (14, 'JADE FONTAINE', 'OH'),
    (15, 'EMMA GIRARD', 'OPP'),
    (17, 'ALICE COLIN', 'MB'),
]
OPPONENTS = [
    (1, 'LIB'), (3, 'OH'), (4, 'MB'), (6, 'SET'), (7, 'OPP'), (8, 'OH'),
    (9, 'MB'), (10, 'OH'), (11, 'MB'), (12, 'SET'), (14, 'OPP'), (16, 'LIB'),
]  # fmt: skip
ROLE = {P(n): role for n, _, role in SQUAD}

SCORES = [(25, 22), (23, 25), (25, 19), (21, 25), (15, 12)]
FIRST_SERVE = [US, THEM, US, THEM, US]
# Starting line-up of every set, p1..p6: setter, outside, middle, opposite, outside, middle (5-1).
BASE = [7, 4, 5, 10, 11, 12]
STARTS = [
    BASE,
    [4, 5, 10, 11, 12, 7],
    BASE,
    [12, 7, 4, 5, 10, 11],
    BASE,
]
LIBERO = [1, 1, 1, 13, 1]
# Our substitutions: (set, points played in the set when it is made, player out, player in). A starter comes back
# once, for the player who replaced them; at most six per set.
SUBS = [
    (1, 30, 5, 8), (1, 40, 8, 5),
    (2, 18, 12, 8), (2, 26, 11, 9), (2, 40, 9, 11),
    (3, 10, 11, 9), (3, 20, 7, 2), (3, 34, 2, 7), (3, 30, 10, 15),
    (4, 8, 11, 14), (4, 14, 10, 15), (4, 20, 5, 17), (4, 34, 17, 5), (4, 30, 4, 9),
    (5, 14, 11, 9),
]  # fmt: skip

# Form per player: one factor per set (above 1 = more successes, fewer faults).
FORM = {
    4: (1.0, 0.9, 1.1, 0.8, 1.9),  # captain: rises in the tie-break
    11: (1.7, 1.2, 0.5, 0.5, 0.9),  # starts strong, then fades
    9: (1.0, 1.1, 1.8, 1.3, 1.4),  # the substitute who changes the match
    14: (1.0, 1.0, 1.0, 0.8, 1.0),
    10: (1.6, 1.4, 1.2, 0.5, 0.8),  # main scorer, tires
    15: (1.0, 1.0, 1.2, 1.7, 1.2),
    5: (0.7, 0.9, 1.2, 1.3, 1.8),  # block and attack rise
    12: (1.4, 1.1, 1.0, 0.9, 0.7),
    8: (1.0, 1.1, 1.0, 1.0, 1.0),
    17: (1.0, 1.0, 1.0, 1.2, 1.0),
    7: (1.2, 1.0, 1.1, 0.6, 1.6),  # the setter dips in set 4 and recovers
    2: (1.0, 1.0, 1.1, 1.0, 1.0),
    1: (1.0, 1.0, 1.3, 1.0, 1.6),
    13: (1.0, 1.0, 1.0, 1.2, 1.0),
}


def form(pid, set_no):
    return FORM.get(int(pid[-2:]), (1.0,) * 5)[set_no - 1]


def pick(rng, weighted):
    weighted = [(p, w) for p, w in weighted if w > 0]
    x = rng.random() * sum(w for _, w in weighted)
    for p, w in weighted:
        x -= w
        if x <= 0:
            return p
    return weighted[-1][0]


def score_path(rng, set_no):
    """Who wins every point of a set: the receiving side wins a point about six times out of ten."""
    ours, theirs = SCORES[set_no - 1]
    target = 15 if set_no == 5 else 25
    while True:
        serving, a, b, path = FIRST_SERVE[set_no - 1], 0, 0, []
        while not (max(a, b) >= target and abs(a - b) >= 2):
            side_out = rng.random() < 0.6
            winner = (THEM if serving == US else US) if side_out else serving
            path.append((serving, winner))
            a, b, serving = a + (winner == US), b + (winner == THEM), winner
        if (a, b) == (ours, theirs):
            return path


class Rally:
    """The contacts of one rally, built forward until the point that the score path gives."""

    def __init__(self, rng, set_no, serving, winner, zones, libero):
        self.rng, self.set_no, self.serving, self.winner = rng, set_no, serving, winner
        self.real = zones  # zone -> player, without the libero
        self.court = dict(zones)
        for z in ('p5', 'p6') if serving == US else ('p1', 'p5', 'p6'):
            if ROLE[self.court[z]] == 'MB':
                self.court[z] = libero
        self.setter = next(p for p in zones.values() if ROLE[p] == 'SET')
        self.actions = []
        self.last = None  # player of our latest contact, when the ball has not come back from the other side since

    def add(self, player, kind, evaluation, quality, ends=None):
        self.actions.append((US, player, kind, evaluation, quality, ends))
        self.last = None if kind == 'BLOCK' else player

    def opponent(self, scores):
        self.actions.append(
            (THEM, None, 'OPPONENT_ACTION', 'POINT' if scores else 'ERROR', 'point' if scores else 'error',
             THEM if scores else US)
        )  # fmt: skip

    def grade(self, pid, good_share, grades=('perfect', 'positive', 'poor', 'negative'), top=0.4):
        good = min(0.95, max(0.05, good_share * form(pid, self.set_no)))
        if self.rng.random() < good:
            return grades[0] if self.rng.random() < top else grades[1]
        return grades[2] if self.rng.random() < 0.75 else grades[3]

    def front(self):
        return [self.court[z] for z in FRONT]

    def receiver(self, failing=False):
        cands = []
        for z, p in self.court.items():
            w = {'LIB': 1.0, 'OH': 0.8}.get(ROLE[p], 0)
            f = form(p, self.set_no)
            cands.append((p, w / (f * f) if failing else w))
        return pick(self.rng, cands)

    def digger(self, failing=False):
        cands = []
        for z, p in self.court.items():
            w = {'LIB': 1.1, 'OH': 0.8, 'OPP': 0.6, 'SET': 0.45, 'MB': 0.2}[ROLE[p]] * (0.35 if z in FRONT else 1.0)
            cands.append((p, w / form(p, self.set_no) if failing else w))
        return pick(self.rng, cands)

    def blocker(self, outcome):
        cands = []
        for p in self.front():
            w = {'MB': 1.3, 'OPP': 0.6, 'OH': 0.55, 'SET': 0.3, 'LIB': 0}[ROLE[p]]
            f = form(p, self.set_no)
            cands.append((p, w * f * f if outcome == 'POINT' else w / f if outcome == 'ERROR' else w))
        return pick(self.rng, cands)

    def attacker(self, outcome, good_pass):
        cands = []
        for z, p in self.court.items():
            role = ROLE[p]
            if z in FRONT:
                w = {'OH': 1.0, 'OPP': 1.05, 'MB': 1.1 if good_pass else 0.3, 'SET': 0.04, 'LIB': 0}[role]
            else:
                w = {'OPP': 0.55, 'OH': 0.2}.get(role, 0)
            f = form(p, self.set_no)
            cands.append((p, w * f * f if outcome == 'KILL' else w / (f * f) if outcome == 'ERROR' else w))
        return pick(self.rng, cands)

    def build_up(self, first):
        """First touch (reception, dig or free ball) then the set; returns True after a good first ball."""
        if first == 'RECEPTION':
            p = self.receiver()
            # A side-out we win follows a good reception more often than one we lose: this is what gives « Attaque sous
            # pression » its two groups (good reception → first attack with a better efficiency, difficult otherwise).
            q = self.grade(p, 0.78 if self.winner == US else 0.42, top=0.6)
        else:
            p = self.last if first == 'DEFENSE' and self.last else self.digger()
            q = self.grade(p, 0.55, ('perfect', 'positive', 'poor', 'poor')) if first == 'DEFENSE' else 'positive'
        # A perfect reception is recorded ✓ (POINT), the others O (NEUTRAL): the grouping of « Attaque sous pression ».
        # A controlled dig is recorded ✓ too, otherwise « Défense » reads 0 % for everyone.
        controlled = (first == 'RECEPTION' and q == 'perfect') or (first == 'DEFENSE' and q in ('perfect', 'positive'))
        self.add(p, first, 'POINT' if controlled else 'NEUTRAL', q)
        setter = self.setter
        if p == setter:
            setter = next((x for x in self.court.values() if ROLE[x] == 'LIB'), None) or next(
                x for x in self.court.values() if ROLE[x] != 'SET'
            )
        self.add(setter, 'SET', 'NEUTRAL', self.grade(setter, 0.68))
        return q in ('perfect', 'positive')

    def attack(self, outcome, good_pass):
        p = self.attacker(outcome, good_pass)
        if outcome == 'KILL':
            self.add(p, 'ATTACK', 'POINT', 'perfect', US)
        elif outcome == 'ERROR':
            self.add(p, 'ATTACK', 'ERROR', 'error', THEM)
        else:
            self.add(p, 'ATTACK', 'NEUTRAL', self.grade(p, 0.35, ('positive', 'positive', 'poor', 'negative')))
        self.last = p

    def play(self):
        rng = self.rng
        won = self.winner == US
        if self.serving == US:
            server = self.real['p1']
            f = form(server, self.set_no)
            x = rng.random()
            if not won and x < 0.17 / f:
                self.add(server, 'SERVICE', 'ERROR', 'error', THEM)
                return
            if won and x < 0.18 * f:
                self.add(server, 'SERVICE', 'POINT', 'perfect', US)
                return
            self.add(server, 'SERVICE', 'NEUTRAL', self.grade(server, 0.5, ('positive', 'positive', 'poor', 'negative')))
            first = 'DEFENSE'
        else:
            x = rng.random()
            if won and x < 0.12:
                self.opponent(False)  # service fault
                return
            if not won and x < 0.12:
                self.add(self.receiver(failing=True), 'RECEPTION', 'ERROR', 'error', THEM)
                return
            first = 'RECEPTION'
        # Exchanges that go on, then the one that ends the rally.
        extra = 0
        while extra < 4 and rng.random() < 0.42:
            extra += 1
        possession = first
        for _ in range(extra):
            if possession == 'DEFENSE' and rng.random() < 0.45:
                self.add(self.blocker('IN'), 'BLOCK', 'NEUTRAL', 'positive' if rng.random() < 0.65 else 'poor')
            self.attack('IN', self.build_up(possession))
            possession = 'FREEBALL' if rng.random() < 0.1 else 'DEFENSE'
        x = rng.random()
        if possession == 'DEFENSE' and (x < (0.18 if won else 0.13)):
            outcome = 'POINT' if won else 'ERROR'
            self.add(self.blocker(outcome), 'BLOCK', outcome, 'perfect' if won else 'error', self.winner)
            return
        if possession == 'DEFENSE' and rng.random() < 0.3:
            self.add(self.blocker('IN'), 'BLOCK', 'NEUTRAL', 'positive' if rng.random() < 0.65 else 'poor')
        x = rng.random()
        if won:
            good = self.build_up(possession)
            if x < 0.8:
                self.attack('KILL', good)
            else:
                self.attack('IN', good)
                self.opponent(False)
        elif x < 0.28:
            self.attack('ERROR', self.build_up(possession))
        elif x < 0.36 and possession == 'DEFENSE':
            self.add(self.digger(failing=True), 'DEFENSE', 'ERROR', 'error', THEM)
        else:
            if rng.random() < 0.75:
                self.attack('IN', self.build_up(possession))
                self.add(self.digger(), 'DEFENSE', 'NEUTRAL', 'poor')
            self.opponent(True)


def build(seed=SEED):
    rng = random.Random(seed)
    events, rallies, lineups, sets = [], [], [], []

    def event(set_no, kind, **fields):
        n = len(events) + 1
        base = {
            'eventId': 'evt-%04d' % n,
            'eventType': kind,
            'matchId': MATCH_ID,
            'sequenceNumber': n,
            'setId': 'set-%d' % set_no,
            'setNumber': set_no,
            'recordedAt': None,
            'status': 'ACTIVE',
            'provenance': 'SYNTHETIC',
        }
        base.update(fields)
        events.append(base)
        return base

    for set_no in range(1, 6):
        zones = {z: P(n) for z, n in zip(ZONES, STARTS[set_no - 1])}
        libero = P(LIBERO[set_no - 1])
        starting = dict(zones)
        ours, theirs, run, timeouts = 0, 0, 0, {US: 0, THEM: 0}
        serving_before = FIRST_SERVE[set_no - 1]
        opp_sub_at = rng.randint(18, 30) if set_no < 5 else None
        for number, (serving, winner) in enumerate(score_path(rng, set_no), 1):
            if serving == US and serving_before == THEM:  # side-out: we rotate
                zones = {z: zones[ZONES[(i + 1) % 6]] for i, z in enumerate(ZONES)}
            serving_before = serving
            for s, at, out, into in SUBS:
                if s == set_no and at == number - 1:
                    z = next((k for k, v in zones.items() if v == P(out)), None)
                    if z is None:
                        sys.exit('set %d: #%d is not on court' % (set_no, out))
                    zones[z] = P(into)
                    event(set_no, 'SUBSTITUTION', teamId=US, playerOutId=P(out), playerInId=P(into))
            if opp_sub_at == number:
                event(set_no, 'SUBSTITUTION', teamId=THEM, playerOutId=O(3), playerInId=O(10))
            r = Rally(rng, set_no, serving, winner, dict(zones), libero)
            r.play()
            rid = 's%d-r%03d' % (set_no, number)
            lineup_id = 'lineup-' + rid
            on_court = [r.court[z] for z in ZONES]
            lineups.append(
                {
                    'lineupVersionId': lineup_id,
                    'setId': 'set-%d' % set_no,
                    'rallyId': rid,
                    'teamId': US,
                    'zones': dict(zones),
                    'onCourtPlayerIds': on_court,
                    'source': 'INFERRED',
                    'verified': False,
                }
            )
            before = {'our': ours, 'opponent': theirs}
            ours, theirs = ours + (winner == US), theirs + (winner == THEM)
            after = {'our': ours, 'opponent': theirs}
            terminal = None
            for order, (team, player, kind, evaluation, quality, ends) in enumerate(r.actions, 1):
                terminal = event(
                    set_no,
                    'ACTION',
                    rallyId=rid,
                    actionOrder=order,
                    teamId=team,
                    playerId=player,
                    actionType=kind,
                    evaluation=evaluation,
                    winnerTeamId=ends,
                    scoreBefore=before,
                    scoreAfter=after if ends else before,
                    lineupVersionId=lineup_id,
                    quality=quality,
                )
            if terminal['winnerTeamId'] != winner:
                sys.exit('%s: the last contact does not give the point' % rid)
            rallies.append(
                {
                    'rallyId': rid,
                    'setId': 'set-%d' % set_no,
                    'setNumber': set_no,
                    'rallyNumber': number,
                    'status': 'CLOSED',
                    'startedAt': None,
                    'endedAt': None,
                    'servingTeamId': serving,
                    'receivingTeamId': THEM if serving == US else US,
                    'phaseAtStart': 'SERVE' if serving == US else 'RECEPTION',
                    'setterRotationAtStart': next(z for z, v in zones.items() if ROLE[v] == 'SET').upper(),
                    'lineupVersionId': lineup_id,
                    'onCourtPlayerIds': on_court,
                    'scoreBefore': before,
                    'scoreAfter': after,
                    'winnerTeamId': winner,
                    'terminalEventId': terminal['eventId'],
                }
            )
            # A time-out after three points in a row of the other side, two at most per set.
            run = run + 1 if run > 0 and winner == US else run - 1 if run < 0 and winner == THEM else (1 if winner == US else -1)
            loser = US if run <= -3 else THEM if run >= 3 else None
            over = max(ours, theirs) >= (15 if set_no == 5 else 25) and abs(ours - theirs) >= 2
            if loser and timeouts[loser] < 2 and not over:
                timeouts[loser] += 1
                run = 0
                event(set_no, 'TIMEOUT', teamId=loser)
        sets.append(
            {
                'setId': 'set-%d' % set_no,
                'setNumber': set_no,
                'status': 'COMPLETED',
                'initialServingTeamId': FIRST_SERVE[set_no - 1],
                'startingLineup': starting,
                'setterPlayerId': P(7),
                'liberoPlayerId': libero,
                'lineupVerified': True,
                'finalScore': {'our': ours, 'opponent': theirs},
            }
        )

    players = [
        {'playerId': P(n), 'teamId': US, 'number': n, 'name': name, 'role': role, 'active': True}
        for n, name, role in SQUAD
    ] + [
        {'playerId': O(n), 'teamId': THEM, 'number': n, 'name': 'MED %d' % n, 'role': role, 'active': True}
        for n, role in OPPONENTS
    ]
    return {
        'format': 'volley-live',
        'schemaVersion': '2.1.0',
        'documentType': 'match',
        'generatedAt': '2026-12-08T21:00:00.000Z',
        'match': {
            'matchId': MATCH_ID,
            'name': 'Référence V4 · Atlantique – Méditerranée',
            'status': 'TEST_FIXTURE',
            'lifecycleStatus': 'COMPLETED',
            'ourTeamId': US,
            'opponentTeamId': THEM,
            'currentSetNumber': 5,
            'matchDate': '2026-12-08',
            'competition': 'Match de démonstration',
            'season': '2026/2027',
            'venue': 'Salle de démonstration',
            'rules': {'setsToWin': 3, 'setPoints': 25, 'decidingSetPoints': 15},
        },
        'teams': [
            {'teamId': US, 'side': 'OUR', 'name': 'Atlantique V4', 'shortName': 'ATL V4'},
            {'teamId': THEM, 'side': 'OPPONENT', 'name': 'Méditerranée', 'shortName': 'MED'},
        ],
        'players': players,
        'sets': sets,
        'lineups': lineups,
        'rallies': rallies,
        'events': events,
        'live': {
            'state': 'STALE',
            'lastSequenceNumber': len(events),
            'currentSetNumber': 5,
            'score': dict(sets[-1]['finalScore']),
        },
        'dataQuality': {
            'fixture': True,
            'lineupsVerified': True,
            'syntheticEvents': len(events),
            'reference': {
                'purpose': 'Demonstration match: invented teams and players.',
                'generator': 'tools/build_demo_match.py',
                'seed': seed,
            },
            'unknownFields': [],
        },
    }


if __name__ == '__main__':
    doc = build(int(sys.argv[1]) if len(sys.argv) > 1 else SEED)
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else OUT
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n')
    print('written', out.name, len(doc['rallies']), 'rallies', len(doc['events']), 'events')
