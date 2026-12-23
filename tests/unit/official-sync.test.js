// Core of the official calendar job (supabase/official-sync-core.mjs, spec docs/specs/SYS-OFFICIAL.md, slice CO3), with a
// fake site and a fake database: limits of the reading, preview then import, failures recorded as short codes.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..', '..');
const URL_OK = 'https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=2026/2027&codent=LICA&poule=PMA';
const PAGE =
  '<div>PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A</div>' +
  '<table><tr><th></th><th>Equipes</th><th>Points</th><th>Jou.</th><th>Gag.</th><th>Per.</th></tr>' +
  '<tr><td>1</td><td>VB Estuaire</td><td>22</td><td>9</td><td>8</td><td>1</td></tr>' +
  '<tr><td>2</td><td>AS Biot Volley</td><td>19</td><td>9</td><td>6</td><td>3</td></tr></table>' +
  '<table><tr><td>PMAR084</td><td>24/01/27</td><td>20:00</td><td>AS Biot Volley</td><td></td><td>VB Estuaire</td>' +
  '<td></td><td>Salle Oc\u00e9ane</td></tr></table>';

let core, F;
test.before(async () => {
  core = await import(pathToFileURL(path.join(ROOT, 'supabase', 'official-sync-core.mjs')).href);
  F = core.loadParser(path.join(ROOT, 'js', 'ffv-parser.js'));
});

function site(answers) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init });
    const a = answers.shift();
    if (a instanceof Error) throw a;
    return new Response(a.body === undefined ? Buffer.from(PAGE, 'latin1') : a.body, {
      status: a.status || 200,
      headers: a.headers || { 'content-type': 'text/html; charset=iso-8859-1' },
    });
  };
  return { impl, calls };
}
function fakeDb(sources) {
  const log = [];
  return {
    log,
    due: async () => sources,
    preview: async (id, label, teams) => log.push(['preview', id, label, teams]),
    apply: async (id, label, teams, fixtures, standings) => {
      log.push(['apply', id, fixtures, standings]);
      return { added: fixtures.length, changed: 0 };
    },
    error: async (id, code) => log.push(['error', id, code]),
  };
}
const fast = { bytes: 1024 * 1024, timeoutMs: 1000, pauseMs: 0 };

test('a page not confirmed yet: the teams of the pool are recorded for the administrator', async () => {
  const db = fakeDb([{ id: 's1', url: URL_OK, state: 'PENDING', officialTeam: null }]);
  const { impl, calls } = site([{}]);
  const r = await core.syncAll({ F, db, fetchImpl: impl, limits: fast });
  assert.deepEqual(r, { read: 1, previews: 1, imports: 0, errors: 0 });
  assert.deepEqual(db.log[0].slice(0, 3), ['preview', 's1', 'PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A']);
  assert.deepEqual([...db.log[0][3]], ['VB Estuaire', 'AS Biot Volley']);
  assert.equal(calls[0].init.redirect, 'manual', 'no redirection is followed');
  assert.equal(calls[0].init.headers['User-Agent'], core.USER_AGENT);
});

test('a confirmed page: the matches of the team and the standings with its row marked', async () => {
  const db = fakeDb([{ id: 's1', url: URL_OK, state: 'VERIFIED', officialTeam: 'AS Biot Volley' }]);
  const r = await core.syncAll({ F, db, fetchImpl: site([{}]).impl, limits: fast });
  assert.equal(r.imports, 1);
  const [, , fixtures, standings] = db.log[0];
  assert.equal(fixtures[0].code, 'PMAR084');
  assert.equal(fixtures[0].venue, 'Salle Océane', 'windows-1252 read');
  assert.deepEqual(
    standings.map((s) => [s.position, s.me]),
    [
      [1, false],
      [2, true],
    ]
  );
});

test('failures are short codes: redirection, error status, not HTML, too large, unreachable, team not on the page', async () => {
  const sources = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({
    id,
    url: URL_OK,
    state: 'VERIFIED',
    officialTeam: 'AS Biot Volley',
  }));
  sources[5].officialTeam = 'Inconnu VB';
  const db = fakeDb(sources);
  const { impl } = site([
    { status: 302, body: '', headers: { location: 'https://ailleurs.example/' } },
    { status: 503, body: 'x' },
    { headers: { 'content-type': 'application/pdf' } },
    { body: 'x'.repeat(2000) },
    new TypeError('fetch failed'),
    {},
  ]);
  const r = await core.syncAll({ F, db, fetchImpl: impl, limits: { ...fast, bytes: 1000 } });
  assert.equal(r.errors, 6);
  assert.deepEqual(
    db.log.map((l) => l[2]),
    ['REDIRECT', 'HTTP_503', 'NOT_HTML', 'TOO_LARGE', 'UNREACHABLE', 'TEAM_NOT_FOUND']
  );
});

test('an address that is not an official calendar is never fetched', async () => {
  const db = fakeDb([
    {
      id: 'x',
      url: 'https://ffvbbeach.org.evil.example/ffvbapp/resu/vbspo_calendrier.php?saison=2026/2027&codent=A&poule=B',
      state: 'PENDING',
    },
  ]);
  const { impl, calls } = site([{}]);
  await core.syncAll({ F, db, fetchImpl: impl, limits: fast });
  assert.equal(calls.length, 0);
  assert.deepEqual(db.log[0], ['error', 'x', 'BAD_URL']);
});

test('pages are read one at a time with a pause between them', async () => {
  const pauses = [];
  const db = fakeDb([
    { id: 's1', url: URL_OK, state: 'PENDING' },
    { id: 's2', url: URL_OK, state: 'PENDING' },
  ]);
  await core.syncAll({
    F,
    db,
    fetchImpl: site([{}, {}]).impl,
    limits: { ...fast, pauseMs: 2000 },
    sleep: async (ms) => pauses.push(ms),
  });
  assert.deepEqual(pauses, [2000]);
});
