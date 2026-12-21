// Match report model (js/report-model.js) and HTML renderer (js/report-html.js): same figures as the Coach View,
// invariants, determinism, data quality, takeaways, escaping and a player page without the other players.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, plain } = require('./load-browser-scripts');

const {
  VolleyReportModel: M,
  VolleyReportHtml: H,
  VolleySetSummary: S,
} = loadBrowserScripts(
  'js/shared-dom.js',
  'js/shared-domain.js',
  'js/coach-set-summary-model.js',
  'js/report-model.js',
  'js/report-html.js'
);

// One rally: our serve or reception, a terminal action of ours or of A.
let nextId = 0;
function rally(winner, server, cause, player, action, result, rotation) {
  const id = ++nextId;
  const r = {
    winner,
    server,
    rotation: rotation || 1,
    cause,
    actions: [{ id: String(id), player: player == null ? 'A' : player, action, result, scoreA: 0, scoreB: 0 }],
    attacks:
      action === 'attack' && player != null
        ? [
            {
              playerId: String(player),
              outcome: result === 'point' ? 'KILL' : result === 'error' ? 'ERROR' : 'IN_PLAY',
            },
          ]
        : [],
  };
  if (player != null && ['K', 'S', 'B', 'a', 's', 'r'].indexOf(cause) > -1) r.playerId = String(player);
  return r;
}
function scored(list) {
  let us = 0,
    opp = 0;
  list.forEach((r) => {
    if (r.winner === 'US') us++;
    else opp++;
    r.scoreUs = us;
    r.scoreOpp = opp;
    r.actions.forEach((a) => {
      a.scoreA = us;
      a.scoreB = opp;
    });
  });
  return list;
}
function setOf(n, wins, losses) {
  const list = [];
  for (let i = 0; i < wins; i++) list.push(rally('US', i % 2 ? 'US' : 'OPP', 'K', 11, 'attack', 'point', (i % 6) + 1));
  for (let i = 0; i < losses; i++)
    list.push(
      i % 3 ? rally('OPP', 'OPP', 'k', null, 'attack', 'point', 2) : rally('OPP', 'US', 'a', 4, 'attack', 'error', 2)
    );
  return { setNo: n, rallies: scored(list) };
}
function input(extra) {
  nextId = 0;
  const sets = [setOf(1, 25, 20), setOf(2, 18, 25)];
  const events = [];
  sets.forEach((s) =>
    s.rallies.forEach((r) => r.actions.forEach((a) => events.push(Object.assign({ set: s.setNo }, a))))
  );
  events.push({ id: 'pending', set: 3, player: 11, action: 'service', result: 'neutral', scoreA: 0, scoreB: 0 });
  return Object.assign(
    {
      match: {
        id: 'm1',
        name: 'Test',
        date: '2026-11-15',
        us: 'As Cannes',
        them: 'Fréjus',
        roster: [
          { number: 11, name: 'Tristan', position: 'opp' },
          { number: 4, name: 'Mathys', position: 'mb' },
          { number: 8, name: 'Sacha', position: 'libero' },
        ],
      },
      sets,
      events,
      timeouts: [{ set: 1, team: 'US', afterRally: 10 }],
      subs: [],
      appVersion: 'test',
      generatedAt: '2026-11-29T21:00:00Z',
    },
    extra || {}
  );
}

test('SHA-256 of the canonical serialisation', () => {
  assert.equal(M.sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(M.sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(M.canonical({ b: 1, a: [2, { d: null, c: 'x' }] }), '{"a":[2,{"c":"x","d":null}],"b":1}');
});

test('the model: scores, same figures as the end-of-set card, invariants, data quality', () => {
  const m = M.build(input());
  assert.equal(m.schemaVersion, 1);
  assert.deepEqual(plain(m.match.sets), [
    { setNo: 1, us: 25, them: 20, won: true },
    { setNo: 2, us: 18, them: 25, won: false },
  ]);
  assert.deepEqual(plain(m.match.setsWon), { us: 1, them: 1 });
  assert.equal(m.match.rallies, 88);
  // Side-out of set 1 equals the end-of-set card on the same rallies.
  const card = S.build({ rallies: input().sets[0].rallies });
  assert.equal(m.kpis.sets[0].values.so.n, card.so.n);
  assert.equal(m.kpis.sets[0].values.so.d, card.so.d);
  assert.equal(m.kpis.match.so.n, m.kpis.sets[0].values.so.n + m.kpis.sets[1].values.so.n);
  // Reception never recorded: NA, not 0 %.
  assert.equal(m.kpis.match.rec.value, null);
  assert.equal(m.invariants.ok, true);
  assert.deepEqual(plain(m.dataQuality.excluded), { pending: 1, invalid: 0 });
  assert.equal(m.dataQuality.entries, 89);
  assert.equal(m.dataQuality.used, 88);
  assert.ok(m.takeaways.length >= 1 && m.takeaways.length <= 5);
  // Players: one list of entries; totals and per set come from it; the libero without action is left out.
  const p11 = m.players.find((p) => p.id === '11');
  assert.equal(p11.totals.kills, 43);
  assert.equal(p11.totals.attack.n, 43);
  assert.equal(p11.entries.length, p11.totals.actions);
  assert.equal(
    m.players.find((p) => p.id === '8'),
    undefined
  );
});

test('deterministic: the same events give the same model, only the generation time differs', () => {
  const a = M.build(input()),
    b = M.build(input({ generatedAt: '2026-12-01T08:00:00Z' }));
  assert.equal(a.generation.logHash, b.generation.logHash);
  assert.notEqual(a.generation.id, b.generation.id);
  const strip = (m) => Object.assign({}, plain(m), { generation: null });
  assert.deepEqual(strip(a), strip(b));
  // A different event changes the log hash.
  const changed = input();
  changed.sets[0].rallies[0].actions[0].player = 4;
  assert.notEqual(M.build(changed).generation.logHash, a.generation.logHash);
});

test('a corrupted model fails its invariants', () => {
  const m = M.build(input());
  m.players[0].totals.actions += 1;
  m.kpis.match.so.n += 1;
  m.match.sets[0].us = NaN;
  const r = M.check(m);
  assert.equal(r.ok, false);
  assert.ok(r.failures.indexOf('perSet:so') > -1);
  assert.ok(r.failures.some((f) => f.indexOf(':entries') > -1));
  assert.ok(r.failures.some((f) => f.indexOf('number:') === 0));
  assert.deepEqual(plain(M.build({ sets: [] })), { error: 'noRally' });
});

test('HTML: self-contained, no network, escaped texts, player page without the other players', () => {
  const evil = input();
  evil.match.us = 'A</script><b>&"';
  evil.match.roster[0].name = '<img src=x onerror=alert(1)>';
  const m = M.build(evil);
  const t = (k, p) => k + (p ? JSON.stringify(p) : '');
  const html = H.render(m, { t, lang: 'fr' });
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /https?:\/\//);
  assert.doesNotMatch(html, /<img src=x/);
  // The embedded model cannot close its script element.
  const json = html.split('<script type="application/json" id="report-model">')[1].split('</script>')[0];
  assert.doesNotMatch(json, /<\//);
  assert.equal(JSON.parse(json).generation.logHash, m.generation.logHash);
  assert.match(html, /data-figure-id="match.so"/);
  assert.match(html, /id="player-11"/);
  // Player page: the same hash, this player only.
  const page = H.render(m, { t, lang: 'fr', player: '4' });
  assert.match(page, /id="player-4"/);
  assert.doesNotMatch(page, /id="player-11"/);
  assert.doesNotMatch(page, /Tristan|&lt;img/);
  assert.ok(page.indexOf(m.generation.logHash) > -1);
  assert.equal(H.fileName(m, null, 'html'), 'VolleyHorizon_Report_2026-11-15_Ascriptb_vs_Frejus.html');
  assert.equal(H.fileName(m, m.players[0], 'html'), 'VolleyHorizon_Player_2026-11-15_4_Mathys.html');
});
