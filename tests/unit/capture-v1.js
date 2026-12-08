// Capture v1 (« volley-live-capture », one event per rally) derived from the single reference match
// (statistics/data/match_record_reference.json). There is no separate v1 file: the capture format is tested on the
// same match as the unified one. Python twin: tests/support/capture_v1.py (keep both in step).
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const POSITION = { OH: 'oh', MB: 'mb', SET: 'setter', OPP: 'opp', LIB: 'libero' };
const ACTION = {
  SERVICE: 'service',
  RECEPTION: 'reception',
  ATTACK: 'attack',
  BLOCK: 'block',
  DEFENSE: 'defense',
  SET: 'set',
  FREEBALL: 'freeball',
};

function captureFromReference(v2, uptoSet) {
  v2 = v2 || JSON.parse(fs.readFileSync(path.join(ROOT, 'statistics/data/match_record_reference.json'), 'utf8'));
  const ours = v2.match.ourTeamId;
  const mine = v2.players.filter((p) => p.teamId === ours);
  const number = {};
  mine.forEach((p) => (number[p.playerId] = p.number));
  const role = {};
  mine.forEach((p) => (role[p.number] = p.role));
  const first = v2.sets[0];
  const zones = {};
  ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].forEach((z) => (zones[z] = number[first.startingLineup[z]]));
  const byRole = (r) =>
    Object.values(zones)
      .filter((n) => role[n] === r)
      .sort((a, b) => a - b);
  const oh = byRole('OH'),
    mb = byRole('MB');
  const libero = mine.filter((p) => p.role === 'LIB').map((p) => p.number)[0];
  const terminal = {};
  v2.rallies.forEach((r) => (terminal[r.terminalEventId] = r));
  const events = [];
  const subs = [];
  const done = {};
  const base = Date.parse((v2.match.matchDate || '2015-01-25') + 'T11:25:00.000Z');
  const ours_ = (e) => e.teamId === ours && e.playerId && e.actionType !== 'OPPONENT_ACTION';
  const ordered = v2.events.slice().sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const byRally = {};
  ordered.forEach((e) => {
    if (e.rallyId) (byRally[e.rallyId] = byRally[e.rallyId] || []).push(e);
  });
  ordered.forEach((e) => {
    if (e.eventType === 'SUBSTITUTION' && e.teamId === ours) {
      subs.push({
        set: e.setNumber,
        at: done[e.setNumber] || 0,
        out: number[e.playerOutId],
        in: number[e.playerInId],
        ts: new Date(base + events.length * 40000).toISOString(),
      });
      return;
    }
    const rally = terminal[e.eventId];
    if (!rally) return;
    // The decisive action: our point (attack, block, service) when we win it, our error when we lose it by one,
    // otherwise the opponent's (« adverse »): a point of theirs, or an error of theirs.
    const weWon = rally.winnerTeamId === ours;
    const acts = byRally[rally.rallyId];
    const lost = ours_(e) && e.evaluation === 'ERROR' ? e : null;
    const pick = weWon ? acts.filter((x) => ours_(x) && x.evaluation === 'POINT').pop() || null : lost;
    const ts = new Date(base + events.length * 40000).toISOString();
    done[rally.setNumber] = (done[rally.setNumber] || 0) + 1;
    events.push({
      id: events.length + 1,
      set: rally.setNumber,
      timestamp: ts,
      time: ts.slice(11, 19),
      action: pick ? ACTION[pick.actionType] : 'adverse',
      result: pick ? (pick.evaluation === 'POINT' ? 'point' : 'error') : weWon ? 'error' : 'point',
      player: pick ? number[pick.playerId] : 'A',
      winningTeam: weWon ? 'team1' : 'team2',
      pointOrigin: pick
        ? pick.evaluation === 'POINT'
          ? 'earned'
          : 'opponent_error'
        : weWon
          ? 'opponent_error'
          : 'earned',
      scoreA: rally.scoreAfter.our,
      scoreB: rally.scoreAfter.opponent,
    });
  });
  const lastSet = v2.sets[(uptoSet || v2.sets.length) - 1];
  const keptEvents = uptoSet ? events.filter((e) => e.set <= uptoSet) : events;
  const keptSubs = uptoSet ? subs.filter((x) => x.set <= uptoSet) : subs;
  return {
    format: 'volley-live-capture',
    version: 1,
    savedAt: new Date(base).toISOString(),
    match: {
      id: v2.match.matchId,
      name: v2.match.name,
      status: 'in_progress',
      createdAt: new Date(base).toISOString(),
      team: {
        name: v2.teams.find((t) => t.teamId === ours).name,
        players: mine.map((p) => p.number).sort((a, b) => a - b),
        roster: mine
          .map((p) => ({ number: p.number, name: p.name, position: POSITION[p.role] }))
          .sort((a, b) => a.number - b.number),
      },
      opponent: { name: v2.teams.find((t) => t.teamId !== ours).name },
      startingLineup: {
        oh1: oh[0],
        oh2: oh[1],
        mb1: mb[0],
        mb2: mb[1],
        setter: byRole('SET')[0],
        opposite: byRole('OPP')[0],
        libero: libero,
      },
      startingRotation: zones,
      firstRally: { antibesState: first.initialServingTeamId === ours ? 'service' : 'reception' },
      format: v2.match.rules,
      currentSet: lastSet.setNumber,
      subs: keptSubs,
    },
    score: { team1: lastSet.finalScore.our, team2: lastSet.finalScore.opponent },
    events: keptEvents,
    chartData: [],
  };
}

module.exports = { captureFromReference };
