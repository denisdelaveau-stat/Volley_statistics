// Voice capture grammar (js/voice-command.js): « PLAYER ACTION RESULT » in French or English, roster check, the POKER
// rule for « point », no guess on unknown words, and the confidence decision (UI-CAPTURE-VOICE).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, plain } = require('./load-browser-scripts');

const { VolleyVoiceCommand: V } = loadBrowserScripts('js/voice-command.js');
const opts = { roster: [1, 2, 4, 7, 11, 12, 15, 20, 23] };
const cmd = (text) => {
  const r = V.parse(text, opts);
  return r.ok ? plain(r.command) : r.error;
};

test('numbers: digits and French / English words from 0 to 99', () => {
  const n = (text) => V.readNumber(V.tokens(text)).value;
  assert.equal(n('12'), 12);
  assert.equal(n('douze'), 12);
  assert.equal(n('vingt-trois'), 23);
  assert.equal(n('vingt et un'), 21);
  assert.equal(n('dix-sept'), 17);
  assert.equal(n('soixante-dix-neuf'), 79);
  assert.equal(n('soixante et onze'), 71);
  assert.equal(n('quatre-vingt-dix-sept'), 97);
  assert.equal(n('quatre-vingt-un'), 81);
  assert.equal(n('twenty three'), 23);
  assert.equal(n('seven'), 7);
});

test('valid commands in French and English, opponent included', () => {
  assert.deepEqual(cmd('12 attaque point'), { author: '12', action: 'attack', result: 'point' });
  assert.deepEqual(cmd('Douze, attaque, point.'), { author: '12', action: 'attack', result: 'point' });
  assert.deepEqual(cmd('numéro 4 réception parfaite'), {
    author: '4',
    action: 'reception',
    result: 'neutral',
    quality: 'positive',
  });
  // Serve and reception are graded: « bon » / « moyen » (serve), « bonne » / « mauvaise » / « perdu » (reception).
  assert.deepEqual(cmd('7 service bon'), { author: '7', action: 'service', result: 'neutral', quality: 'positive' });
  assert.deepEqual(cmd('7 service moyen'), { author: '7', action: 'service', result: 'neutral', quality: 'poor' });
  assert.deepEqual(cmd('4 réception mauvaise'), {
    author: '4',
    action: 'reception',
    result: 'neutral',
    quality: 'poor',
  });
  assert.deepEqual(cmd('4 réception perdu'), { author: '4', action: 'reception', result: 'error' });
  assert.equal(cmd('7 service continue'), 'statusForAction');
  assert.equal(cmd('12 attaque moyen'), 'statusForAction');
  assert.deepEqual(cmd('7 serve ace'), { author: '7', action: 'service', result: 'point' });
  assert.deepEqual(cmd('twelve spike kill'), { author: '12', action: 'attack', result: 'point' });
  assert.deepEqual(cmd('1 contre point'), { author: '1', action: 'block', result: 'point' });
  assert.deepEqual(cmd('15 free ball en jeu'), { author: '15', action: 'freeball', result: 'neutral' });
  assert.deepEqual(cmd('20 passe faute'), { author: '20', action: 'set', result: 'error' });
  assert.deepEqual(cmd('A service faute'), { author: 'A', action: 'service', result: 'error' });
  assert.deepEqual(cmd('adversaire point'), { author: 'A', action: null, result: 'point' });
  assert.deepEqual(cmd('opponent attack kill'), { author: 'A', action: 'attack', result: 'point' });
});

test('errors: nothing is guessed', () => {
  assert.equal(cmd(''), 'empty');
  assert.equal(cmd('attaque point'), 'player');
  assert.equal(cmd('97 attaque point'), 'playerNotFound');
  assert.equal(V.parse('97 attaque point', opts).playerNumber, 97);
  assert.equal(cmd('12 quelque chose point'), 'action');
  assert.equal(cmd('12 attaque'), 'status');
  assert.equal(cmd('12 attaque point bravo'), 'extra');
  // POKER rule: « point » only for a serve, an attack or a block; an ace is a serve, a kill an attack or a block.
  assert.equal(cmd('4 réception point'), 'statusForAction');
  assert.equal(cmd('12 attaque ace'), 'statusForAction');
  assert.equal(cmd('7 service kill'), 'statusForAction');
  assert.equal(cmd('A continue'), 'action');
  assert.equal(V.parse('12 attaque', opts).tokens.action, 'attack');
});

test('confidence: accept, confirm or reject; a lower alternative only asks for confirmation', () => {
  const d = (alts) => {
    const r = V.decide(alts, opts);
    return r.decision + (r.error ? ':' + r.error : '');
  };
  assert.equal(d([{ transcript: '12 attaque point', confidence: 0.94 }]), 'accept');
  assert.equal(d([{ transcript: '12 attaque point', confidence: 0 }]), 'accept'); // confidence not given
  assert.equal(d([{ transcript: '12 attaque point', confidence: 0.7 }]), 'confirm');
  assert.equal(d([{ transcript: '12 attaque point', confidence: 0.5 }]), 'reject:lowConfidence');
  assert.equal(
    d([
      { transcript: '12 attache point', confidence: 0.9 },
      { transcript: '12 attaque point', confidence: 0.8 },
    ]),
    'confirm'
  );
  assert.equal(d([{ transcript: '12 attache point', confidence: 0.9 }]), 'reject:action');
  assert.equal(d([]), 'reject:empty');
  assert.equal(V.decide([{ transcript: '12 attaque point', confidence: 0.94 }], opts).parsed.command.author, '12');
});

test('one-word command « annule » undoes the last record; only alone', () => {
  for (const word of ['annule', 'Annulé !', 'annuler', 'ANNUL', 'undo', 'cancel'])
    assert.deepEqual(cmd(word), { undo: true }, word);
  assert.equal(cmd('annule point'), 'player');
  assert.equal(V.decide([{ transcript: 'annule', confidence: 0.9 }], opts).decision, 'accept');
});
