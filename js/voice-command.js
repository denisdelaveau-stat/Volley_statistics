/* VolleyLive voice capture — command grammar (UI-CAPTURE-VOICE): « PLAYER ACTION RESULT », for example « 12 attaque
   point », « 4 réception bonne », « A service faute ». French and English words are both accepted, whatever the
   recognition language, and normalised to the capture's own ids (players: roster number or 'A'; actions: service,
   reception, set, attack, block, defense, freeball; results: point, neutral, error). A serve or a reception left in
   play carries its quality (« bon », « moyen » : positive, poor). Pure functions, no DOM:
   tests/unit/voice-command.test.js.
   Spec: docs/specs/UI-CAPTURE-VOICE.md. */
(function () {
  'use strict';
  // Thresholds of the recognition confidence (UI-CAPTURE-VOICE-06), to be calibrated on real gym recordings.
  var CONFIG = { accept: 0.85, confirm: 0.65 };

  var UNITS = {
    zero: 0,
    un: 1,
    une: 1,
    deux: 2,
    trois: 3,
    quatre: 4,
    cinq: 5,
    six: 6,
    sept: 7,
    huit: 8,
    neuf: 9,
    dix: 10,
    onze: 11,
    douze: 12,
    treize: 13,
    quatorze: 14,
    quinze: 15,
    seize: 16,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
  };
  var TENS = {
    vingt: 20,
    trente: 30,
    quarante: 40,
    cinquante: 50,
    soixante: 60,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90,
  };
  // Words the recogniser often writes for a lone number at the start of a command.
  var NUMBER_HOMOPHONES = { cette: 7, sete: 7, oui: 8, dis: 10, to: 2, too: 2, for: 4, ate: 8 };
  var FILLERS = ['numero', 'number', 'no', 'n', 'joueur', 'joueuse', 'player', 'le', 'la', 'the'];
  var OPPONENT = ['a', 'adversaire', 'adverse', 'opponent', 'opponents', 'eux', 'them'];
  var TEAM = ['équipe', 'equipe', 'team', 'nous', 'us'];
  var ACTION_WORDS = {
    service: 'service',
    serve: 'service',
    serves: 'service',
    servir: 'service',
    reception: 'reception',
    receive: 'reception',
    recep: 'reception',
    passe: 'set',
    set: 'set',
    setting: 'set',
    attaque: 'attack',
    attack: 'attack',
    smash: 'attack',
    spike: 'attack',
    hit: 'attack',
    frappe: 'attack',
    bloc: 'block',
    block: 'block',
    contre: 'block',
    defense: 'defense',
    defence: 'defense',
    dig: 'defense',
    relance: 'freeball',
    freeball: 'freeball',
  };
  var ACTION_PAIRS = { 'free ball': 'freeball', 'free balle': 'freeball' };
  // Result words; `only` limits a specific word to some actions (an ace is a serve, a kill an attack or a block).
  // Actions graded on the quality of the reception (VolleyDomain.grading).
  var GRADED_ACTIONS = ['service', 'reception'];
  var RESULT_WORDS = {
    point: { result: 'point' },
    points: { result: 'point' },
    gagnant: { result: 'point' },
    gagne: { result: 'point' },
    winner: { result: 'point' },
    score: { result: 'point' },
    ace: { result: 'point', only: ['service'] },
    as: { result: 'point', only: ['service'] },
    kill: { result: 'point', only: ['attack', 'block'] },
    continue: { result: 'neutral' },
    neutre: { result: 'neutral' },
    neutral: { result: 'neutral' },
    positive: { result: 'neutral', grade: 'positive' },
    positif: { result: 'neutral', grade: 'positive' },
    parfait: { result: 'neutral', grade: 'positive' },
    parfaite: { result: 'neutral', grade: 'positive' },
    perfect: { result: 'neutral', grade: 'positive' },
    bon: { result: 'neutral', grade: 'positive' },
    bonne: { result: 'neutral', grade: 'positive' },
    good: { result: 'neutral', grade: 'positive' },
    moyen: { result: 'neutral', grade: 'poor', only: GRADED_ACTIONS },
    moyenne: { result: 'neutral', grade: 'poor', only: GRADED_ACTIONS },
    average: { result: 'neutral', grade: 'poor', only: GRADED_ACTIONS },
    mauvaise: { result: 'neutral', grade: 'poor', only: ['reception'] },
    poor: { result: 'neutral', grade: 'poor', only: ['reception'] },
    perdu: { result: 'error', only: ['reception'] },
    lost: { result: 'error', only: ['reception'] },
    faute: { result: 'error' },
    erreur: { result: 'error' },
    error: { result: 'error' },
    fault: { result: 'error' },
    dehors: { result: 'error' },
    out: { result: 'error' },
    filet: { result: 'error' },
    miss: { result: 'error' },
  };
  // One-word command: undo the last record, as the « Annuler » button (UI-CAPTURE-VOICE-14).
  var UNDO_WORDS = ['annule', 'annul', 'annuler', 'annulation', 'undo', 'cancel'];
  var RESULT_PAIRS = { 'en jeu': 'neutral', 'in play': 'neutral' };
  // Same rule as the POKER capture: « point » only ends the rally for a serve, an attack or a block.
  var POINT_ACTIONS = ['service', 'attack', 'block'];

  function tokens(text) {
    return String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[#°]/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }
  // A number from 0 to 99 at the start of `list`: digits, or French / English words. Returns { value, used }.
  function readNumber(list) {
    var w = list[0];
    if (w == null) return null;
    if (/^\d{1,2}$/.test(w)) return { value: Number(w), used: 1 };
    if (NUMBER_HOMOPHONES[w] != null) return { value: NUMBER_HOMOPHONES[w], used: 1 };
    // « quatre vingt dix sept », « soixante et onze », « vingt trois », « twenty three »
    if (w === 'quatre' && list[1] === 'vingt') {
      var rest = readNumber(
        list.slice(2).filter(function (x, i) {
          return !(i === 0 && x === 'et');
        })
      );
      if (rest && rest.value < 20) return { value: 80 + rest.value, used: 2 + rest.used };
      return { value: 80, used: 2 };
    }
    if (TENS[w] != null) {
      var i = 1,
        next = list[1];
      if (next === 'et' || next === 'and') {
        i = 2;
        next = list[2];
      }
      var unit = next == null ? null : /^\d$/.test(next) ? Number(next) : UNITS[next];
      // soixante-dix-neuf (60 + 10 + 9), soixante et onze (60 + 11)
      if (w === 'soixante' && next === 'dix') {
        var after = list[i + 1] == null ? null : UNITS[list[i + 1]];
        if (after != null && after > 0 && after < 10) return { value: 70 + after, used: i + 2 };
      }
      if (w === 'soixante' && unit != null && unit >= 10 && unit < 20) return { value: 60 + unit, used: i + 1 };
      if (unit != null && unit < 10) return { value: TENS[w] + unit, used: i + 1 };
      return { value: TENS[w], used: 1 };
    }
    if (UNITS[w] != null) {
      // dix sept / dix huit / dix neuf
      if (w === 'dix' && UNITS[list[1]] != null && UNITS[list[1]] >= 7 && UNITS[list[1]] <= 9)
        return { value: 10 + UNITS[list[1]], used: 2 };
      return { value: UNITS[w], used: 1 };
    }
    return null;
  }
  function readAction(list) {
    if (list.length >= 2 && ACTION_PAIRS[list[0] + ' ' + list[1]])
      return { id: ACTION_PAIRS[list[0] + ' ' + list[1]], used: 2 };
    if (list[0] && ACTION_WORDS[list[0]]) return { id: ACTION_WORDS[list[0]], used: 1 };
    return null;
  }
  function readResult(list) {
    if (list.length >= 2 && RESULT_PAIRS[list[0] + ' ' + list[1]])
      return { id: RESULT_PAIRS[list[0] + ' ' + list[1]], used: 2, word: list[0] + ' ' + list[1] };
    var r = list[0] && RESULT_WORDS[list[0]];
    return r ? { id: r.result, only: r.only, grade: r.grade, used: 1, word: list[0] } : null;
  }

  /* One transcript → { ok, command: { author, action, result, quality? } or { undo: true }, tokens, error,
     playerNumber }.
     opts.roster: the roster numbers (strings or numbers). Errors: empty, player, playerNotFound, action, status,
     statusForAction, extra. Nothing is guessed: an unknown or missing part is an error. */
  function parse(transcript, opts) {
    var list = tokens(transcript),
      roster = ((opts && opts.roster) || []).map(String),
      out = { ok: false, transcript: String(transcript || ''), tokens: { player: null, action: null, result: null } };
    while (list.length && FILLERS.indexOf(list[0]) > -1) list.shift();
    if (!list.length) return Object.assign(out, { error: 'empty' });
    if (list.length === 1 && UNDO_WORDS.indexOf(list[0]) > -1) {
      out.ok = true;
      out.command = { undo: true };
      return out;
    }
    var author,
      // PLAYER entry mode (js/entry-mode.js): the followed player is the author unless another one is said; « équipe »
      // names another player of our team (T).
      byDefault = opts && opts.defaultAuthor ? String(opts.defaultAuthor) : null;
    if (OPPONENT.indexOf(list[0]) > -1) {
      author = 'A';
      list.shift();
    } else if (byDefault && TEAM.indexOf(list[0]) > -1) {
      author = 'T';
      list.shift();
    } else if (byDefault && !readNumber(list)) {
      author = byDefault;
    } else {
      var n = readNumber(list);
      if (!n) return Object.assign(out, { error: 'player' });
      list = list.slice(n.used);
      out.playerNumber = n.value;
      if (roster.indexOf(String(n.value)) < 0) {
        out.tokens.player = String(n.value);
        return Object.assign(out, { error: 'playerNotFound' });
      }
      author = String(n.value);
    }
    out.tokens.player = author;
    var action = readAction(list);
    if (action) {
      list = list.slice(action.used);
      out.tokens.action = action.id;
    } else if (author !== 'A' || !readResult(list)) {
      // A player always needs an action; the opponent may score or concede without one (« A point »).
      return Object.assign(out, { error: 'action' });
    }
    var result = readResult(list);
    if (!result) return Object.assign(out, { error: 'status' });
    list = list.slice(result.used);
    out.tokens.result = result.id;
    if (list.length) return Object.assign(out, { error: 'extra' });
    var actionId = action ? action.id : null;
    if (result.only && result.only.indexOf(actionId) < 0) return Object.assign(out, { error: 'statusForAction' });
    if (actionId && result.id === 'point' && POINT_ACTIONS.indexOf(actionId) < 0)
      return Object.assign(out, { error: 'statusForAction' });
    if (!actionId && result.id === 'neutral') return Object.assign(out, { error: 'action' });
    var graded = GRADED_ACTIONS.indexOf(actionId) > -1;
    // A serve or a reception left in play is always graded: « continue » alone is refused.
    if (graded && result.id === 'neutral' && !result.grade) return Object.assign(out, { error: 'statusForAction' });
    out.ok = true;
    out.command = { author: author, action: actionId, result: result.id };
    if (graded && result.grade) out.command.quality = out.tokens.quality = result.grade;
    return out;
  }

  /* The recogniser's alternatives [{ transcript, confidence }] → a decision (UI-CAPTURE-VOICE-06):
     - accept: the best alternative parses and its confidence is high (or not given by the browser);
     - confirm: it parses with a medium confidence, or only a lower alternative parses;
     - reject: nothing parses, or the confidence is too low. The error is the one of the best alternative. */
  function decide(alternatives, opts) {
    var cfg = (opts && opts.config) || CONFIG,
      list = (alternatives || []).filter(function (a) {
        return a && String(a.transcript || '').trim();
      });
    if (!list.length) return { decision: 'reject', error: 'empty', parsed: null, confidence: null };
    var first = parse(list[0].transcript, opts);
    for (var i = 0; i < list.length; i++) {
      var p = i === 0 ? first : parse(list[i].transcript, opts),
        c = typeof list[i].confidence === 'number' && list[i].confidence > 0 ? list[i].confidence : null;
      if (!p.ok) continue;
      if (c != null && c < cfg.confirm) return { decision: 'reject', error: 'lowConfidence', parsed: p, confidence: c };
      var decision = i === 0 && (c == null || c >= cfg.accept) ? 'accept' : 'confirm';
      return { decision: decision, parsed: p, confidence: c, alternative: i };
    }
    return { decision: 'reject', error: first.error, parsed: first, confidence: list[0].confidence || null };
  }

  // Words the speech engine may hear (js/voice-engine.js): the French command vocabulary, so the recogniser chooses
  // only among them. Numbers 0–99 in words, the actions, the results, the opponent and « annule ».
  var GRAMMAR = (function () {
    var units = ['un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf'],
      words = [
        'zéro',
        'une',
        'dix',
        'onze',
        'douze',
        'treize',
        'quatorze',
        'quinze',
        'seize',
        'dix-sept',
        'dix-huit',
        'dix-neuf',
        'vingt',
        'trente',
        'quarante',
        'cinquante',
        'soixante',
        'soixante-dix',
        'quatre-vingt',
        'quatre-vingts',
        'et',
      ].concat(units);
    ['vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'quatre-vingt'].forEach(function (ten) {
      units.forEach(function (u) {
        words.push(ten + '-' + u);
      });
    });
    return words.concat([
      'a',
      'adversaire',
      'numéro',
      'service',
      'réception',
      'passe',
      'attaque',
      'smash',
      'bloc',
      'contre',
      'défense',
      'relance',
      'point',
      'gagnant',
      'ace',
      'kill',
      'continue',
      'neutre',
      'positive',
      'parfaite',
      'bon',
      'bonne',
      'moyen',
      'moyenne',
      'mauvaise',
      'perdu',
      'faute',
      'erreur',
      'dehors',
      'filet',
      'annule',
      'annuler',
    ]);
  })();

  window.VolleyVoiceCommand = {
    GRAMMAR: GRAMMAR,
    CONFIG: CONFIG,
    tokens: tokens,
    readNumber: readNumber,
    readAction: readAction,
    readResult: readResult,
    parse: parse,
    decide: decide,
  };
})();
