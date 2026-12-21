// Pure helpers of notify-match-start, in plain JavaScript so that Node tests them (tests/unit/notify-lib.test.js) and
// the Edge Function (Deno) imports them as they are.

// Compares two secrets in a time that does not depend on where they differ (audit of 2026-12-19, lot A point 3): every
// byte of the longer one is looked at, and a length difference counts as a difference.
export function safeEqual(given, expected) {
  const enc = new TextEncoder();
  const a = enc.encode(String(given ?? '')),
    b = enc.encode(String(expected ?? ''));
  const n = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < n; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0 && b.length > 0;
}

// The text of the notification. « Antibes U18_vs_Nice_2026-12-12 » → « Antibes U18 – Nice ».
// START: « Match commencé ». END: « Fin du match : Biot U15 gagne », « Biot U15 – Nice : 3 sets à 1 (25-21, …) ».
export function payloadFor(data, kind, matchId) {
  const parts = String(data.title).split('_vs_');
  const home = parts[0],
    away = parts.length > 1 ? parts[1].replace(/_\d{4}-\d{2}-\d{2}$/, '') : '';
  const names = away ? home + ' – ' + away : String(data.title);
  if (kind !== 'END') return { title: 'Match commencé', body: names, matchId, tag: 'start-' + matchId };
  const r = data.result || { setsA: 0, setsB: 0, sets: [] };
  const winner = r.setsA > r.setsB ? home : r.setsB > r.setsA ? away : '';
  const points = (r.sets || []).map((x) => x.a + '-' + x.b).join(', ');
  return {
    title: winner ? 'Fin du match : ' + winner + ' gagne' : 'Fin du match',
    body: names + ' : ' + r.setsA + ' sets à ' + r.setsB + (points ? ' (' + points + ')' : ''),
    matchId,
    tag: 'end-' + matchId,
  };
}
