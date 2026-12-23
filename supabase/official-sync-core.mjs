// Core of the official FFVolley calendar job (docs/specs/SYS-OFFICIAL.md, slice CO3), without network nor database of
// its own: supabase/official-sync.mjs gives it the database and the page reader; the unit test gives fakes.
// For each source due (asked for, or not read for 20 hours): fetch the page within strict limits, read it with
// VolleyFfv (js/ffv-parser.js), then either record the teams of the pool (a page to confirm) or import the matches and
// the standings of the confirmed team. A failure records a short code, never the page.
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';

export const LIMITS = { bytes: 1024 * 1024, timeoutMs: 15000, pauseMs: 2000 };
export const USER_AGENT = 'VolleyHorizon-calendar/1.0';

export function loadParser(file) {
  if (!globalThis.VolleyFfv) runInThisContext(readFileSync(file, 'utf8'), { filename: file });
  return globalThis.VolleyFfv;
}

// Reads a page: the address must be an official calendar address (checked again here), no redirection is followed,
// the answer must be HTML, 1 MB and 15 s at most. Throws an Error whose message is a short code.
export async function fetchPage(F, url, fetchImpl = fetch, limits = LIMITS) {
  const checked = F.checkUrl(url);
  if (!checked.ok) throw new Error('BAD_URL');
  let res;
  try {
    res = await fetchImpl(checked.url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(limits.timeoutMs),
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
    });
  } catch (e) {
    throw new Error(e && e.name === 'TimeoutError' ? 'TIMEOUT' : 'UNREACHABLE', { cause: e });
  }
  if (res.status >= 300 && res.status < 400) throw new Error('REDIRECT');
  if (!res.ok) throw new Error('HTTP_' + res.status);
  const type = res.headers.get('content-type') || '';
  if (type && !/text\/html/i.test(type)) throw new Error('NOT_HTML');
  const declared = +(res.headers.get('content-length') || 0);
  if (declared > limits.bytes) throw new Error('TOO_LARGE');
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limits.bytes) {
      await reader.cancel().catch(() => {});
      throw new Error('TOO_LARGE');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.length;
  }
  return F.decode(bytes, type);
}

// db: { due(), preview(id, label, teams), apply(id, label, teams, fixtures, standings), error(id, code) }
export async function syncAll({ F, db, fetchImpl = fetch, limits = LIMITS, sleep, log = () => {} }) {
  const pause = sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const sources = await db.due();
  const report = { read: 0, previews: 0, imports: 0, errors: 0 };
  for (let i = 0; i < sources.length; i++) {
    const s = sources[i];
    if (i) await pause(limits.pauseMs); // one page at a time, gently (SYS-OFFICIAL-05)
    try {
      const parsed = F.parse(await fetchPage(F, s.url, fetchImpl, limits));
      report.read++;
      if (!parsed.matches.length && !parsed.standings.length) throw new Error('NOTHING_READ');
      const label = parsed.poolLabel || '';
      if (s.state !== 'VERIFIED') {
        await db.preview(s.id, label, parsed.teams);
        report.previews++;
        log(`${s.id}: ${parsed.teams.length} équipes à confirmer`);
        continue;
      }
      const team = F.forTeam(parsed, s.officialTeam);
      if (!team.found) throw new Error('TEAM_NOT_FOUND');
      const result = await db.apply(s.id, label, parsed.teams, team.fixtures, team.standings);
      report.imports++;
      log(
        `${s.id}: ${result.added} ajoutés, ${result.changed} modifiés, ${team.standings.length} lignes de classement`
      );
    } catch (e) {
      const code = /^[A-Z_0-9]{2,40}$/.test(e.message) ? e.message : 'READ_FAILED';
      await db.error(s.id, code);
      report.errors++;
      log(`${s.id}: ${code}`);
    }
  }
  return report;
}
