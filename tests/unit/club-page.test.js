// The pure parts of the club page v2 (js/spectator-club-page.js, UI-SPECTATOR-21): dates in Paris time, the « J-x »
// countdown by calendar day, the initials of the logo placeholder and the MVP texts.
const test = require('node:test');
const assert = require('node:assert');
const CP = require('../../js/spectator-club-page.js');

const t = (key, vars) => {
  const texts = {
    'clubPage.mvpPlayer': '🏅 MVP #{n} {name}',
    'clubPage.mvpTeam': '🏅 MVP Toute l’équipe',
    'clubPage.mvpNone': 'Pas de MVP attribué',
  };
  return (texts[key] || key).replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? vars[k] : m));
};

test('a date is shown in Paris time, whatever the time zone of the device', () => {
  const w = CP.when('2027-01-10T13:00:00Z', 'fr');
  assert.strictEqual(w.time, '14:00');
  assert.strictEqual(w.day, '10');
  assert.match(w.text, /^dim\. 10 janv\. · 14:00$/);
  assert.strictEqual(CP.when('2027-07-10T12:00:00Z', 'fr').time, '14:00', 'summer time');
});

test('J-x counts calendar days in Paris: late evening is already the next day', () => {
  assert.strictEqual(CP.daysTo('2027-01-13T19:00:00Z', '2027-01-10T08:00:00Z'), 3);
  assert.strictEqual(CP.daysTo('2027-01-10T22:30:00Z', '2027-01-10T08:00:00Z'), 0, '23:30 in Paris is still today');
  assert.strictEqual(CP.daysTo('2027-01-10T23:30:00Z', '2027-01-10T08:00:00Z'), 1, '00:30 in Paris is tomorrow');
});

test('the initials of the logo placeholder and the MVP texts', () => {
  assert.strictEqual(CP.initials('Club Atlantique'), 'CA');
  assert.strictEqual(CP.initials('Océane'), 'OC');
  assert.strictEqual(CP.initials('  '), '?');
  assert.strictEqual(CP.mvpText({ type: 'PLAYER', number: 9, name: 'Lina' }, t), '🏅 MVP #9 Lina');
  assert.strictEqual(CP.mvpText({ type: 'TEAM' }, t), '🏅 MVP Toute l’équipe');
  assert.strictEqual(CP.mvpText({ type: 'NONE' }, t), 'Pas de MVP attribué');
  assert.strictEqual(CP.mvpText(null, t), '', 'not decided: nothing');
});
