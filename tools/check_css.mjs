// CSS guard (audit lot C, point 5): no new duplicate selector (stylelint `no-duplicate-selectors`) and no new
// `!important`, file by file, against the counts recorded in tools/css-baseline.json. The existing ones are tolerated
// until they are cleaned up; a count that goes down is welcome and lowers the baseline with `--update`.
// Usage: node tools/check_css.mjs [--update] [files…]   (no file: every CSS file of the application)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import stylelint from 'stylelint';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = path.join(ROOT, 'tools', 'css-baseline.json');
const args = process.argv.slice(2);
const update = args.includes('--update');
const asked = args.filter((a) => a !== '--update').map((f) => path.relative(ROOT, path.resolve(f)).replace(/\\/g, '/'));

function appFiles(dir = ROOT, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'site', 'docs', 'tests'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) appFiles(full, out);
    else if (entry.name.endsWith('.css')) out.push(path.relative(ROOT, full).replace(/\\/g, '/'));
  }
  return out.sort();
}

const files = (asked.length ? asked : appFiles()).filter(
  (f) => f.endsWith('.css') && fs.existsSync(path.join(ROOT, f))
);
const { results } = await stylelint.lint({
  files: files.map((f) => path.join(ROOT, f)),
  config: { rules: { 'no-duplicate-selectors': true } },
});

const counts = {};
for (const r of results) {
  const file = path.relative(ROOT, r.source).replace(/\\/g, '/');
  const css = fs.readFileSync(r.source, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  counts[file] = {
    duplicates: r.warnings.filter((w) => w.rule === 'no-duplicate-selectors').length,
    important: (css.match(/!important/g) || []).length,
  };
}

// Read at once, without checking first that the file exists: it could change between the check and the read.
let baseline = {};
try {
  baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
let failed = false;
for (const file of update ? [] : Object.keys(counts).sort()) {
  const now = counts[file];
  const was = baseline[file] || { duplicates: 0, important: 0 };
  for (const key of ['duplicates', 'important']) {
    if (now[key] > was[key]) {
      failed = true;
      console.error(`${file}: ${now[key]} ${key} (baseline ${was[key]}).`);
      if (key === 'duplicates') {
        for (const r of results.filter((x) => x.source.replace(/\\/g, '/').endsWith(file)))
          for (const w of r.warnings) console.error(`  ${file}:${w.line} ${w.text}`);
      }
    } else if (now[key] < was[key] && !update) {
      console.log(`${file}: ${key} ${was[key]} → ${now[key]}, run « node tools/check_css.mjs --update ».`);
    }
  }
}

if (update) {
  const next = asked.length ? { ...baseline, ...counts } : counts;
  fs.writeFileSync(BASELINE, JSON.stringify(next, null, 2) + '\n');
  console.log('tools/css-baseline.json updated.');
} else if (failed) {
  console.error(
    'CSS: a new duplicate selector or a new !important. Merge the rule into the existing one, or raise the specificity instead.'
  );
  process.exit(1);
} else {
  console.log(`CSS OK: ${files.length} files, no new duplicate selector or !important.`);
}
