// Nightly health check (SYS-SERVER-20, migration 017): reads public.health_report on the project of
// HEALTH_DB_URL and fails when the report holds an alert, so that GitHub e-mails the product owner.
// Also a dev tool: the connection string is read from the environment, never stored.
//   PowerShell:  $env:HEALTH_DB_URL = "postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres"
//   then:        node supabase/health-check.mjs
// HEALTH_DB_LIMIT_BYTES: the database size of the plan (8 GB on the Pro plan by default; 500 MB on the Free plan).
// Exit codes: 0 no alert, 1 at least one alert, 2 no connection string or no report.
import pg from 'pg';

const url = process.env.HEALTH_DB_URL;
if (!url) {
  console.error('HEALTH_DB_URL is not set.');
  process.exit(2);
}
const limit = Number(process.env.HEALTH_DB_LIMIT_BYTES || 8 * 1024 ** 3);
const inCi = !!process.env.GITHUB_ACTIONS;

const LABEL = {
  DB_SIZE: 'base de données à 80 % ou plus de la limite du forfait',
  CLUB_QUOTA: 'club à 80 % ou plus de son quota de matchs',
  NOTIFICATION_STUCK: 'notification de début de match en attente depuis plus de 10 minutes',
  LIVE_SILENT: 'match en direct sans nouvel événement depuis 2 heures',
  SYNC_REJECTED: 'événement refusé signalé par un appareil (24 dernières heures)',
};

function list(rows, show) {
  return rows.length ? rows.map(show).join(', ') : 'aucun';
}

function mb(bytes) {
  return (bytes / 1024 ** 2).toFixed(0) + ' Mo';
}

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
let report;
try {
  await client.connect();
  report = (await client.query('select public.health_report($1::bigint) as r', [limit])).rows[0].r;
} catch (e) {
  console.error('No report: ' + e.message);
  process.exit(2);
} finally {
  await client.end().catch(() => {});
}

const lines = [
  'Santé du service, ' + report.checkedAt,
  '- base de données : ' + mb(report.db.bytes) + ' / ' + mb(report.db.limitBytes),
  '- clubs proches du quota : ' + list(report.clubsNearQuota, (c) => `${c.club} ${c.used}/${c.quota}`),
  '- notifications bloquées : ' + list(report.stuckNotifications, (n) => `${n.title} (${n.club})`),
  '- directs sans nouvelles : ' + list(report.silentLive, (m) => `${m.title} (${m.club})`),
  '- refus de synchro : ' + report.rejections.lastDay + ' en 24 h, ' + report.rejections.total + ' en 7 jours',
  '- activité : ' +
    report.activity.events24h +
    ' événements en 24 h, ' +
    report.activity.notificationsSent7d +
    ' notifications en 7 jours, ' +
    report.activity.live +
    ' en direct',
];
console.log(lines.join('\n'));
for (const a of report.alerts) {
  const text = 'Alerte ' + a + ' : ' + (LABEL[a] || a);
  console.log(inCi ? '::error::' + text : text);
}
process.exit(report.alerts.length ? 1 : 0);
