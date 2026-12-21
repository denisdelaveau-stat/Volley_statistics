// Deploys an Edge Function without the Supabase CLI (its Windows binary is blocked by Windows application control,
// « spawn UNKNOWN », GUIDE_SUPABASE §12), through the Management API.
//   node supabase/deploy-function.mjs notify-match-start            # shows what would be sent
//   node supabase/deploy-function.mjs notify-match-start --yes      # deploys
// Needs SUPABASE_ACCESS_TOKEN (a personal access token: dashboard, Account, Access Tokens), typed by the user in the
// terminal and never written to a file. The project is SUPABASE_PROJECT_REF, else the test project. The function keeps
// verify_jwt off: its access check is the WEBHOOK_SECRET header (§5.6). Secrets and the webhook are not touched.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [slug, flag] = process.argv.slice(2);
const ref = process.env.SUPABASE_PROJECT_REF || 'ihnbrgiidyrejisvcysj';
if (!slug) {
  console.error('Usage: node supabase/deploy-function.mjs <function> [--yes]');
  process.exit(2);
}
const dir = join('supabase', 'functions', slug);
const files = readdirSync(dir).filter((name) => /\.(ts|js|mjs|json)$/.test(name));
if (!files.includes('index.ts')) {
  console.error(`No ${dir}/index.ts`);
  process.exit(2);
}
console.log(`Project ${ref}, function ${slug}: ${files.join(', ')}`);
if (flag !== '--yes') {
  console.log('Nothing sent. Add --yes to deploy.');
  process.exit(0);
}
const token = (process.env.SUPABASE_ACCESS_TOKEN || '').trim();
if (!token) {
  console.error('SUPABASE_ACCESS_TOKEN is not set.');
  process.exit(2);
}
const form = new FormData();
form.append('metadata', JSON.stringify({ name: slug, entrypoint_path: 'index.ts', verify_jwt: false }));
for (const name of files) {
  form.append('file', new Blob([readFileSync(join(dir, name))], { type: 'application/typescript' }), name);
}
const url = `https://api.supabase.com/v1/projects/${ref}/functions/deploy?slug=${encodeURIComponent(slug)}`;
const response = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
const text = await response.text();
if (!response.ok) {
  console.error(`Refused (${response.status}): ${text.slice(0, 400)}`);
  process.exit(1);
}
let body = {};
try {
  body = JSON.parse(text);
} catch {
  /* not JSON */
}
console.log(`Deployed ${slug}: version ${body.version ?? '?'}, status ${body.status ?? '?'}`);
