// Reader of an official FFVolley calendar page (js/ffv-parser.js, spec docs/specs/SYS-OFFICIAL.md, slice CO2).
// The pages are MADE UP here, in the shape seen on the federation site (phase 0, 2026-12-23): no network, no real page.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScriptsWith, plain } = require('./load-browser-scripts');

// The sync script runs it in Node, the console in the browser: both have URL and TextDecoder.
const { VolleyFfv: F } = loadBrowserScriptsWith({ URL, TextDecoder }, 'js/ffv-parser.js');

const URL_OK =
  'https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=2026/2027&codent=LICA&poule=PMA&calend=COMPLET&equipe=6';

function standingsTable(rows) {
  return (
    '<table class="classement"><tr><th></th><th>Equipes</th><th>Points</th><th>Jou.</th><th>Gag.</th><th>Per.</th>' +
    '<th>F.</th><th>3-0</th><th>Set.P</th><th>Set.C</th></tr>' +
    rows
      .map(
        (r) =>
          `<tr><td>${r[0]}</td><td><b>${r[1]}</b></td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td>` +
          '<td>0</td><td>1</td><td>20</td><td>9</td></tr>'
      )
      .join('') +
    '</table>'
  );
}
const STANDINGS = [
  [1, 'VB Estuaire', 22, 9, 8, 1],
  [2, 'Les Albatros', 20, 9, 7, 2],
  [3, 'AS Biot Volley', 19, 9, 6, 3],
  [4, 'Les Mouettes', 15, 9, 5, 4],
  [5, 'C&ocirc;te Sauvage', 13, 9, 4, 5],
];
function matchRow(code, date, time, home, away, sets, extra) {
  return (
    `<tr><td>${code}</td><td>${date}</td><td>${time}</td><td>${home}</td><td>${sets ? sets[0] : ''}</td>` +
    `<td>${away}</td><td>${sets ? sets[1] : ''}</td><td>${sets ? '25:20, 25:18, 25:22' : ''}</td>` +
    `<td>DUPONT Jean / MARTIN Paul</td><td>${extra || ''}</td></tr>`
  );
}
function page(body) {
  return (
    '<html><head><meta http-equiv="Content-Type" content="text/html; charset=iso-8859-1"></head><body>' +
    '<div class="titre">PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A</div>' +
    body +
    '</body></html>'
  );
}
const MATCHES =
  '<table class="calendrier"><tr><th>Jo</th><th>Match</th><th>Date</th><th>Heure</th></tr>' +
  matchRow('PMAA006', '27/09/26', '20:00', 'AS Biot Volley', 'Les Mouettes', [3, 0], 'Salle Oc&eacute;ane') +
  matchRow('PMAA014', '04/10/26', '15:30', 'VB Estuaire', 'AS Biot Volley', [3, 1], 'Gymnase du Port') +
  matchRow('PMAR084', '24/01/27', '00:00', 'AS Biot Volley', 'Les Albatros', null, '') +
  matchRow(
    'PMAR091',
    '31/01/27',
    '18:00',
    'C&ocirc;te Sauvage',
    'AS Biot Volley',
    null,
    'Report&eacute; - Complexe Sud'
  ) +
  matchRow('PMAR095', '07/02/27', '20:00', 'AS Biot Volley', 'VB Estuaire', null, 'Annul&eacute;') +
  matchRow('PMAR099', '14/02/27', '20:00', 'Les Mouettes', 'Les Albatros', null, 'Salle Jean Moulin') +
  '</table>';

test('checkUrl keeps an official calendar address and rebuilds it on https', () => {
  const r = F.checkUrl(URL_OK.replace('https:', 'http:'));
  assert.equal(r.ok, true);
  assert.equal(r.season, '2026/2027');
  assert.equal(r.codent, 'LICA');
  assert.equal(r.pool, 'PMA');
  assert.equal(r.team, 6);
  assert.ok(r.url.startsWith('https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=2026%2F2027'));
});

test('checkUrl refuses another site, another page, a login in the address and a bad season', () => {
  assert.equal(F.checkUrl('pas une adresse').reason, 'NOT_A_URL');
  assert.equal(F.checkUrl('ftp://www.ffvbbeach.org/x').reason, 'NOT_A_URL');
  assert.equal(F.checkUrl(URL_OK.replace('www.ffvbbeach.org', 'ffvbbeach.org.evil.example')).reason, 'NOT_FFVOLLEY');
  assert.equal(F.checkUrl(URL_OK.replace('https://', 'https://me:pw@')).reason, 'NOT_FFVOLLEY');
  assert.equal(F.checkUrl(URL_OK.replace('www.ffvbbeach.org', 'www.ffvbbeach.org:8443')).reason, 'NOT_FFVOLLEY');
  assert.equal(F.checkUrl(URL_OK.replace('vbspo_calendrier', 'vbspo_autre')).reason, 'NOT_A_CALENDAR');
  assert.equal(F.checkUrl(URL_OK.replace('2026/2027', '2026')).reason, 'NOT_A_CALENDAR');
  assert.equal(F.checkUrl(URL_OK.replace('poule=PMA', 'poule=')).reason, 'NOT_A_CALENDAR');
});

test('decode reads windows-1252 by default and utf-8 when the header says so', () => {
  const latin = Buffer.from('Côte Sauvage · Salle Océane', 'latin1');
  assert.equal(F.decode(new Uint8Array(latin), 'text/html'), 'Côte Sauvage · Salle Océane');
  assert.equal(
    F.decode(new Uint8Array([0x96]), 'text/html; charset=iso-8859-1'),
    '–',
    'windows-1252, not plain latin-1'
  );
  assert.equal(F.decode(new Uint8Array(Buffer.from('Côte', 'utf8')), 'text/html; charset=UTF-8'), 'Côte');
});

test('parse: the pool label, the standings in the official order, the matches with their code', () => {
  const p = F.parse(page(standingsTable(STANDINGS) + MATCHES));
  assert.equal(p.poolLabel, 'PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A');
  assert.deepEqual(plain(p.standings[0]), { position: 1, team: 'VB Estuaire', points: 22, played: 9, won: 8, lost: 1 });
  assert.deepEqual(plain(p.standings.map((s) => s.team)), [
    'VB Estuaire',
    'Les Albatros',
    'AS Biot Volley',
    'Les Mouettes',
    'Côte Sauvage',
  ]);
  assert.deepEqual(plain(p.matches.map((m) => m.code)), [
    'PMAA006',
    'PMAA014',
    'PMAR084',
    'PMAR091',
    'PMAR095',
    'PMAR099',
  ]);
  assert.deepEqual(plain(p.warnings), []);
});

test('parse: a played match, a match without time, postponed and cancelled', () => {
  const m = Object.fromEntries(F.parse(page(standingsTable(STANDINGS) + MATCHES)).matches.map((x) => [x.code, x]));
  assert.deepEqual(plain(m.PMAA006), {
    code: 'PMAA006',
    date: '2026-09-27',
    time: '20:00',
    home: 'AS Biot Volley',
    away: 'Les Mouettes',
    setsHome: 3,
    setsAway: 0,
    venue: 'Salle Océane',
    status: 'PLAYED',
  });
  assert.equal(m.PMAR084.time, null, '00:00 means the time is not known yet');
  assert.equal(m.PMAR084.status, 'SCHEDULED');
  assert.equal(m.PMAR091.status, 'POSTPONED');
  assert.equal(m.PMAR095.status, 'CANCELLED');
});

test('the referees are never read', () => {
  const text = JSON.stringify(F.parse(page(standingsTable(STANDINGS) + MATCHES)));
  assert.ok(!/DUPONT|MARTIN/.test(text));
});

test('parse: a blank won or lost cell is 0 (the site leaves zeros empty), never a missing number', () => {
  const p = F.parse(page(standingsTable([...STANDINGS, [6, 'VB Océan', 0, 9, '', 9]]) + MATCHES));
  assert.deepEqual(plain(p.standings[5]), { position: 6, team: 'VB Océan', points: 0, played: 9, won: 0, lost: 9 });
});

test('forTeam: the fixtures of one team, home or away, and its row marked in the standings', () => {
  const t = F.forTeam(F.parse(page(standingsTable(STANDINGS) + MATCHES)), 'as biot  VOLLEY');
  assert.equal(t.found, true);
  assert.equal(t.fixtures.length, 5, 'not the match of two other teams');
  const away = t.fixtures.find((f) => f.code === 'PMAA014');
  assert.deepEqual(plain([away.home, away.opponent, away.setsFor, away.setsAgainst]), [false, 'VB Estuaire', 1, 3]);
  assert.equal(t.fixtures.find((f) => f.code === 'PMAR084').timeTbc, true);
  assert.deepEqual(plain(t.standings.filter((s) => s.me).map((s) => s.position)), [3]);
  assert.equal(F.forTeam(F.parse(page(standingsTable(STANDINGS) + MATCHES)), 'Inconnu VB').found, false);
});

test('a page without standings still gives the matches; a broken page gives warnings, never an error', () => {
  const p = F.parse(page(MATCHES));
  assert.deepEqual(plain(p.warnings), ['NO_STANDINGS']);
  assert.equal(p.matches.length, 6);
  assert.equal(p.matches[0].home, 'AS Biot Volley');
  const broken = F.parse('<table><tr><td>PMAA006<td>pas une date</table><div><<<');
  assert.deepEqual(plain(broken.warnings), ['NO_STANDINGS', 'NO_MATCHES']);
  assert.deepEqual(plain(F.parse('').matches), []);
});

test('the same match listed twice is kept once', () => {
  const p = F.parse(page(standingsTable(STANDINGS) + MATCHES + MATCHES));
  assert.equal(p.matches.length, 6);
});

test('shortPool: the level written out, the sex and the pool; the code when the level is not recognised', () => {
  assert.equal(F.shortPool('PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A'), 'Pré-Nationale M · Poule A');
  assert.equal(F.shortPool('R2F - CHAMPIONNAT REGIONAL 2 FEMININ POULE B'), 'Régionale 2 F · Poule B');
  assert.equal(F.shortPool('N3M - NATIONALE 3 MASCULINE POULE C'), 'Nationale 3 M · Poule C');
  assert.equal(F.shortPool('DMA - COUPE DES JEUNES'), 'DMA');
  assert.equal(F.shortPool(''), '');
});

test('niceName: capitals and small letters, acronyms and small words kept, mixed names untouched', () => {
  assert.equal(F.niceName('NICE VOLLEY-BALL'), 'Nice Volley-Ball');
  assert.equal(F.niceName('MANDELIEU LA NAPOULE V.B.'), 'Mandelieu la Napoule V.B.');
  assert.equal(F.niceName('AS CANNES VOLLEY-BALL'), 'AS Cannes Volley-Ball');
  assert.equal(F.niceName("ASS SPORTIVE DE L'ESTUAIRE"), "Ass Sportive de l'Estuaire");
  assert.equal(F.niceName('VB ESTUAIRE'), 'VB Estuaire');
  assert.equal(F.niceName('Les Mouettes'), 'Les Mouettes');
});

test('forTeam: names in capitals come out readable, each fixture carries the short pool name', () => {
  const html = page(
    standingsTable([
      [1, 'COTE SAUVAGE', 22, 9, 8, 1],
      [2, 'AS BIOT VOLLEY', 19, 9, 6, 3],
    ]) + MATCHES
  );
  const t = F.forTeam(F.parse(html), 'AS Biot Volley');
  assert.deepEqual(plain(t.standings.map((s) => s.team)), ['Cote Sauvage', 'AS Biot Volley']);
  assert.ok(t.standings[1].me);
  assert.ok(t.fixtures.every((f) => f.competition === 'Pré-Nationale M · Poule A'));
});
