/* Volley Horizon — reader of an official FFVolley calendar page (pure: no DOM, no network, no storage).
   Spec: docs/specs/SYS-OFFICIAL.md (slice CO2).

   The page « vbspo_calendrier.php » of www.ffvbbeach.org is server HTML in windows-1252 with, on the same page, the
   standings of the pool and every match of the pool (code such as PMAA006, date jj/mm/aa, time, home team, away team,
   sets, points, referees, gym). Referees are personal data: they are never read (SYS-OFFICIAL-09).

     VolleyFfv.checkUrl(url)            -> { ok: true, url, season, codent, pool, team } | { ok: false, reason }
     VolleyFfv.decode(bytes, type)      -> the text of the page (windows-1252 unless the type says utf-8)
     VolleyFfv.parse(html)              -> { poolLabel, teams, standings, matches, warnings }
     VolleyFfv.forTeam(parsed, name)    -> { fixtures, standings, found } for one team of the pool
     VolleyFfv.sameTeam(a, b)           -> true when two team names are the same once spaces, case and accents are put aside
     VolleyFfv.shortPool(label)         -> « Pré-Nationale M · Poule A » for « PMA - CHAMPIONNAT PRE NATIONAL MASCULIN
                                           POULE A »; the code « PMA » when the level is not recognised
     VolleyFfv.niceName(name)           -> « Nice Volley-Ball » for « NICE VOLLEY-BALL » (acronyms kept in capitals)

   standings: [{ position, team, points, played, won, lost }] in the official order (never sorted again)
   matches:   [{ code, date: 'YYYY-MM-DD', time: 'HH:MM' | null, home, away, setsHome, setsAway, venue, status }]
   status:    'SCHEDULED' | 'PLAYED' | 'POSTPONED' | 'CANCELLED' */
(function (root) {
  'use strict';

  var HOSTS = ['www.ffvbbeach.org', 'ffvbbeach.org'];
  var PAGE = '/ffvbapp/resu/vbspo_calendrier.php';
  var CODE = /^[A-Z0-9]{2,6}[AR]\d{3}$/;
  var DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/;
  var TIME = /^(\d{1,2})\s*[:hH]\s*(\d{2})$/;
  var GYM = /\b(salle|gymnase|gymn|complexe|halle|palais|espace|stade|cosec|dojo|arena|centre sportif|plaine)\b/i;
  var ENTITIES = {
    nbsp: ' ',
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    eacute: 'é',
    egrave: 'è',
    ecirc: 'ê',
    agrave: 'à',
    acirc: 'â',
    ccedil: 'ç',
    ocirc: 'ô',
    icirc: 'î',
    iuml: 'ï',
    ucirc: 'û',
    ugrave: 'ù',
    Eacute: 'É',
    Egrave: 'È',
    laquo: '«',
    raquo: '»',
    rsquo: '’',
    deg: '°',
  };

  function checkUrl(input) {
    var url;
    try {
      url = new URL(String(input || '').trim());
    } catch (e) {
      return { ok: false, reason: 'NOT_A_URL' };
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return { ok: false, reason: 'NOT_A_URL' };
    if (HOSTS.indexOf(url.hostname.toLowerCase()) < 0) return { ok: false, reason: 'NOT_FFVOLLEY' };
    if (url.username || url.password || (url.port && url.port !== '443' && url.port !== '80'))
      return { ok: false, reason: 'NOT_FFVOLLEY' };
    if (url.pathname.toLowerCase() !== PAGE) return { ok: false, reason: 'NOT_A_CALENDAR' };
    var q = url.searchParams,
      season = q.get('saison') || '',
      codent = q.get('codent') || '',
      pool = q.get('poule') || '';
    if (!/^\d{4}\/\d{4}$/.test(season) || !/^[A-Za-z0-9]{2,12}$/.test(codent) || !/^[A-Za-z0-9]{1,8}$/.test(pool))
      return { ok: false, reason: 'NOT_A_CALENDAR' };
    var team = q.get('equipe');
    // The address is rebuilt from the parts read, on https: nothing else from the input is fetched.
    var clean =
      'https://www.ffvbbeach.org' +
      PAGE +
      '?saison=' +
      encodeURIComponent(season) +
      '&codent=' +
      encodeURIComponent(codent.toUpperCase()) +
      '&poule=' +
      encodeURIComponent(pool.toUpperCase()) +
      '&calend=COMPLET' +
      (team && /^\d{1,4}$/.test(team) ? '&equipe=' + team : '');
    return {
      ok: true,
      url: clean,
      season: season,
      codent: codent.toUpperCase(),
      pool: pool.toUpperCase(),
      team: team && /^\d{1,4}$/.test(team) ? +team : null,
    };
  }

  function decode(bytes, type) {
    var charset = /charset\s*=\s*"?([\w-]+)/i.exec(String(type || ''));
    var name = charset && /^utf-?8$/i.test(charset[1]) ? 'utf-8' : 'windows-1252';
    return new TextDecoder(name).decode(bytes);
  }

  function entity(m, body) {
    if (body.charAt(0) === '#') {
      var n = body.charAt(1).toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    return Object.prototype.hasOwnProperty.call(ENTITIES, body) ? ENTITIES[body] : m;
  }
  function text(html) {
    return String(html)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, entity)
      .replace(/[\s\u00a0]+/g, ' ')
      .trim();
  }
  function fold(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }
  function sameTeam(a, b) {
    return !!a && fold(a) === fold(b);
  }

  // Every table row of the page as a list of cell texts (nested tables are read row by row too).
  function rows(html) {
    var out = [],
      clean = String(html)
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' '),
      tr = /<tr\b[^>]*>([\s\S]*?)(?=<tr\b|<\/table\b|$)/gi,
      m;
    while ((m = tr.exec(clean))) {
      var cells = [],
        td = /<t([dh])\b[^>]*>([\s\S]*?)(?=<t[dh]\b|<\/tr\b|$)/gi,
        c;
      while ((c = td.exec(m[1]))) cells.push(text(c[2]));
      if (cells.length) out.push(cells);
    }
    return out;
  }

  function num(s) {
    var v = String(s || '').replace(',', '.');
    return /^-?\d+(\.\d+)?$/.test(v) ? +v : null;
  }

  function standingsOf(all, warnings) {
    var head = -1,
      col = {};
    for (var i = 0; i < all.length && head < 0; i++) {
      var f = all[i].map(fold);
      if (f.indexOf('points') >= 0 && (f.indexOf('jou') >= 0 || f.indexOf('joues') >= 0)) {
        head = i;
        f.forEach(function (h, k) {
          if (h === 'points' && col.points == null) col.points = k;
          if ((h === 'jou' || h === 'joues') && col.played == null) col.played = k;
          if ((h === 'gag' || h === 'gagnes') && col.won == null) col.won = k;
          if ((h === 'per' || h === 'perdus') && col.lost == null) col.lost = k;
        });
      }
    }
    if (head < 0) {
      warnings.push('NO_STANDINGS');
      return [];
    }
    var out = [],
      width = all[head].length;
    for (var r = head + 1; r < all.length; r++) {
      var cells = all[r],
        pos = parseInt(String(cells[0]).replace(/\D+$/, ''), 10);
      if (!(pos > 0) || !/^\d+\.?$/.test(cells[0])) break;
      // The rank may have its own cell even when the header has no cell for it: the numbers are read from the right.
      var shift = Math.max(0, cells.length - width),
        at = function (k) {
          return k == null ? null : num(cells[k + shift]);
        },
        team = cells[1],
        played = at(col.played),
        // The site leaves a zero empty (« 0 won » is a blank cell): with the matches played known, blank means 0.
        zero = function (k) {
          var v = at(k);
          return v == null && k != null && played != null && !String(cells[k + shift] || '').trim() ? 0 : v;
        };
      out.push({
        position: pos,
        team: team,
        points: at(col.points),
        played: played,
        won: zero(col.won),
        lost: zero(col.lost),
      });
    }
    if (!out.length) warnings.push('NO_STANDINGS');
    return out;
  }

  function isTeamCell(s, teams) {
    for (var i = 0; i < teams.length; i++) if (sameTeam(s, teams[i])) return teams[i];
    return null;
  }

  function matchOf(cells, teams) {
    var code = null,
      date = null,
      time = null,
      names = [],
      score = [],
      venue = null,
      after = false;
    cells.forEach(function (raw) {
      var s = raw.trim(),
        d,
        t;
      if (!s) return;
      if (!code && CODE.test(s)) {
        code = s;
        return;
      }
      if (!date && (d = DATE.exec(s))) {
        var y = d[3].length === 2 ? 2000 + +d[3] : +d[3];
        date = y + '-' + ('0' + d[2]).slice(-2) + '-' + ('0' + d[1]).slice(-2);
        return;
      }
      if (!time && (t = TIME.exec(s))) {
        time = ('0' + t[1]).slice(-2) + ':' + t[2];
        return;
      }
      var known = isTeamCell(s, teams);
      if (known && names.length < 2) {
        names.push(known);
        after = true;
        return;
      }
      // The sets won: one digit beside each team (home 3, away 0), or « 3/0 » after both.
      if (after && score.length < 2 && /^\d$/.test(s)) {
        score.push(+s);
        return;
      }
      if (names.length === 2 && !score.length && /^\d\s*[-/:]\s*\d$/.test(s)) {
        score = s.split(/\s*[-/:]\s*/).map(Number);
        return;
      }
      if (!venue && GYM.test(s) && s.length <= 120) venue = s;
    });
    if (!code || !date) return null;
    // Teams not in the standings (a page without standings): the first two plain texts after the time.
    if (names.length < 2) {
      names = [];
      var seenTime = false;
      cells.forEach(function (raw) {
        var s = raw.trim();
        if (TIME.test(s) || DATE.test(s)) seenTime = true;
        else if (
          seenTime &&
          names.length < 2 &&
          s &&
          !CODE.test(s) &&
          num(s) == null &&
          !GYM.test(s) &&
          /[A-Za-zÀ-ÿ]/.test(s)
        )
          names.push(s);
      });
    }
    if (names.length < 2) return null;
    var line = fold(cells.join(' ')),
      status = score.length === 2 && score[0] + score[1] > 0 ? 'PLAYED' : 'SCHEDULED';
    if (/\b(reporte|remis)\b/.test(line)) status = 'POSTPONED';
    if (/\bannule\b/.test(line)) status = 'CANCELLED';
    if (time === '00:00') time = null;
    return {
      code: code,
      date: date,
      time: time,
      home: names[0],
      away: names[1],
      setsHome: status === 'PLAYED' ? score[0] : null,
      setsAway: status === 'PLAYED' ? score[1] : null,
      venue: venue,
      status: status,
    };
  }

  function poolLabelOf(html) {
    var t = text(html),
      m =
        /\b([A-Z0-9]{2,6})\s*-\s*((?:CHAMPIONNAT|COUPE|CRITERIUM|CRITÉRIUM|TROPH)[^|]{3,90}?(?:POULE\s+[A-Z0-9]+|$))/.exec(
          t
        );
    return m ? (m[1] + ' - ' + m[2]).trim() : null;
  }

  function parse(html) {
    var warnings = [],
      all = rows(html || ''),
      standings = standingsOf(all, warnings),
      teams = standings.map(function (s) {
        return s.team;
      }),
      matches = [],
      seen = {};
    all.forEach(function (cells) {
      var m = matchOf(cells, teams);
      if (m && !seen[m.code]) {
        seen[m.code] = 1;
        matches.push(m);
      }
    });
    if (!matches.length) warnings.push('NO_MATCHES');
    if (!teams.length)
      matches.forEach(function (m) {
        [m.home, m.away].forEach(function (n) {
          if (!isTeamCell(n, teams)) teams.push(n);
        });
      });
    return {
      poolLabel: poolLabelOf(html || ''),
      teams: teams,
      standings: standings,
      matches: matches,
      warnings: warnings,
    };
  }

  // The level of a pool label, written out (SYS-OFFICIAL-13): the site writes « PMA - CHAMPIONNAT PRE NATIONAL
  // MASCULIN POULE A », five lines in a header on a phone.
  var LEVELS = [
    [/\bPRE[\s-]*NATIONALE?\b/, 'Pré-Nationale'],
    [/\bNATIONALE?\s*(\d)\b/, 'Nationale $1'],
    [/\bELITE\b/, 'Élite'],
    [/\bREGIONALE?\s*(\d)\b/, 'Régionale $1'],
    [/\bREGIONALE?\b/, 'Régionale'],
    [/\bDEPARTEMENTALE?\s*(\d)\b/, 'Départementale $1'],
    [/\bDEPARTEMENTALE?\b/, 'Départementale'],
  ];
  function shortPool(label) {
    var full = String(label || '').trim(),
      dash = full.match(/^([A-Z0-9]{2,6})\s+-\s+(.*)$/),
      code = dash ? dash[1] : '',
      rest = (dash ? dash[2] : full)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase(),
      level = '';
    for (var i = 0; i < LEVELS.length && !level; i++) {
      var m = rest.match(LEVELS[i][0]);
      if (m) level = m[0].replace(LEVELS[i][0], LEVELS[i][1]);
    }
    if (!level) return code || full;
    var sex = /\bMASCULINE?S?\b/.test(rest) ? ' M' : /\bFEMININE?S?\b/.test(rest) ? ' F' : '',
      pool = rest.match(/\bPOULE\s+([A-Z0-9]{1,3})\b/);
    return level + sex + (pool ? ' · Poule ' + pool[1] : '');
  }

  // Capitals and small letters for a name written in capitals only (SYS-OFFICIAL-14): every word starts with a
  // capital, the small words stay small, and the acronyms stay as written (VB, AS, V.B., ASPTT…). A name that already has
  // small letters is kept as written.
  var ACRONYMS = ['AS', 'ASPTT', 'US', 'UA', 'SC', 'VC', 'CS', 'ES', 'AL', 'AJ', 'OGC', 'ASM', 'CA', 'UGS', 'RC', 'SA'];
  var SMALL = ['DE', 'DU', 'DES', 'LA', 'LE', 'LES', 'ET', 'EN', 'SUR', 'AUX', 'AU'];
  function word(w, first) {
    if (!w) return w;
    if (/[.\d]/.test(w) || ACRONYMS.indexOf(w) >= 0 || !/[AEIOUYÀÂÄÉÈÊËÎÏÔÖÙÛÜ]/.test(w)) return w;
    if (!first && SMALL.indexOf(w) >= 0) return w.toLowerCase();
    var apos = w.match(/^([LD])['’](.+)$/);
    if (apos) return (first ? apos[1] : apos[1].toLowerCase()) + "'" + word(apos[2], true);
    return w
      .split('-')
      .map(function (part) {
        return part.charAt(0) + part.slice(1).toLowerCase();
      })
      .join('-');
  }
  function niceName(name) {
    var s = String(name == null ? '' : name);
    if (/[a-zà-ÿ]/.test(s)) return s;
    return s
      .split(/\s+/)
      .map(function (w, i) {
        return word(w, i === 0);
      })
      .join(' ');
  }

  function forTeam(parsed, name) {
    var competition = shortPool(parsed.poolLabel);
    var fixtures = parsed.matches
      .filter(function (m) {
        return sameTeam(m.home, name) || sameTeam(m.away, name);
      })
      .map(function (m) {
        var home = sameTeam(m.home, name);
        return {
          code: m.code,
          date: m.date,
          time: m.time,
          timeTbc: !m.time,
          home: home,
          opponent: niceName(home ? m.away : m.home),
          venue: m.venue == null ? m.venue : niceName(m.venue),
          competition: competition,
          status: m.status,
          setsFor: m.status === 'PLAYED' ? (home ? m.setsHome : m.setsAway) : null,
          setsAgainst: m.status === 'PLAYED' ? (home ? m.setsAway : m.setsHome) : null,
        };
      });
    return {
      found:
        fixtures.length > 0 ||
        parsed.standings.some(function (s) {
          return sameTeam(s.team, name);
        }),
      fixtures: fixtures,
      standings: parsed.standings.map(function (s) {
        return {
          position: s.position,
          team: niceName(s.team),
          points: s.points,
          played: s.played,
          won: s.won,
          lost: s.lost,
          me: sameTeam(s.team, name),
        };
      }),
    };
  }

  root.VolleyFfv = {
    checkUrl: checkUrl,
    decode: decode,
    parse: parse,
    forTeam: forTeam,
    sameTeam: sameTeam,
    shortPool: shortPool,
    niceName: niceName,
  };
})(typeof window !== 'undefined' ? window : globalThis);
