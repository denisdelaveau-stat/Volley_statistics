// UI-WIZARD-14 to -16: the planned match of the New Match screen (js/planned-match.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../../js/planned-match.js');

const t = (key, v) =>
  ({
    'planned.today': `today ${v && v.time}`,
    'planned.home': 'Home',
    'planned.away': 'Away',
    'planned.title': 'Planned match',
    'planned.chosen': 'Planned match',
    'planned.other': `Other (${v && v.n})`,
    'planned.pick': `Choose (${v && v.n})`,
    'planned.none': 'Unplanned match',
    'planned.noneHint': 'By hand',
  })[key];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function at(day, hour) {
  const d = new Date(2027, 0, day, hour, 0, 0, 0);
  return d.toISOString();
}
const NOW = new Date(2027, 0, 10, 9, 0).getTime();
const LIST = [
  { id: 'b', opponent: 'VB Estuaire', startsAt: at(13, 16), home: false, status: 'POSTPONED' },
  { id: 'a', opponent: 'Les <Mouettes>', startsAt: at(10, 14), home: true, venue: 'Salle Océane', status: 'SCHEDULED' },
  { id: 'c', opponent: 'Annulé', startsAt: at(10, 11), status: 'CANCELLED' },
];

test('the match of the day is the first usable one of today; cancelled ones are never offered', () => {
  assert.deepEqual(
    P.usable(LIST).map((p) => p.id),
    ['a', 'b']
  );
  assert.equal(P.ofDay(LIST, NOW).id, 'a');
  assert.equal(P.ofDay(LIST, new Date(2027, 0, 11, 9).getTime()), null);
  assert.equal(P.ofDay(null, NOW), null);
});

test('when and where, and what the match keeps', () => {
  assert.equal(P.when(LIST[1], NOW, t, 'fr'), 'today 14:00');
  assert.match(P.when(LIST[0], NOW, t, 'fr'), /13\/01 · 16:00$/);
  assert.equal(P.details(LIST[1], t), 'Home · Salle Océane');
  assert.equal(P.details(LIST[0], t), 'Away');
  assert.deepEqual(P.forMatch(LIST[1]), {
    id: 'a',
    startsAt: LIST[1].startsAt,
    home: true,
    venue: 'Salle Océane',
    competition: null,
  });
});

test('the card: nothing without planned matches, the chosen one with its links, the list, and escaping', () => {
  assert.equal(P.cardHtml({ list: [] }, NOW, t, esc), '');
  const chosen = P.cardHtml({ list: LIST, chosen: LIST[1], picking: false }, NOW, t, esc);
  assert.match(chosen, /Les &lt;Mouettes> · today 14:00/);
  assert.match(chosen, /data-planned-more>Other \(1\)/);
  assert.match(chosen, /data-planned-none>Unplanned match/);
  const none = P.cardHtml({ list: LIST, chosen: null, picking: false }, NOW, t, esc);
  assert.match(none, /Choose \(2\)/);
  const list = P.cardHtml({ list: LIST, chosen: LIST[1], picking: true }, NOW, t, esc);
  assert.equal((list.match(/data-planned-id=/g) || []).length, 2);
  assert.match(list, /aria-pressed="true"><b>Les &lt;Mouettes>/);
});
