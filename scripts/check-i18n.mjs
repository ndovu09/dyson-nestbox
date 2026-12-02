// Lists interface strings that are missing or stale in web/i18n/*.json.
// Usage: npm run i18n            (report)
//        npm run i18n -- --write (add missing keys with the English text, marked for translation)
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p);
  }
})(path.join(root, 'web/js'));

const keys = new Set();
const re = /\bt\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  let m;
  while ((m = re.exec(s))) keys.add(m[2].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, '\n'));
}

const write = process.argv.includes('--write');
let problems = 0;
const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');
for (const lang of ['fr', 'de', 'lb', 'pt', 'it']) {
  const file = path.join(root, 'web/i18n', `${lang}.json`);
  const dict = JSON.parse(fs.readFileSync(file, 'utf8'));
  const missing = [...keys].filter((k) => !(k in dict));
  const stale = Object.keys(dict).filter((k) => !keys.has(k));
  const broken = Object.entries(dict).filter(([k, v]) => ph(k) !== ph(v)).map(([k]) => k);
  console.log(`${lang}: ${keys.size - missing.length}/${keys.size} translated, ${missing.length} missing, ${stale.length} unused, ${broken.length} with wrong {placeholders}`);
  for (const k of missing) console.log(`  missing: ${k}`);
  for (const k of broken) console.log(`  placeholders: ${k}`);
  problems += missing.length + broken.length;
  if (write) {
    for (const k of missing) dict[k] = k; // English fallback until translated
    for (const k of stale) delete dict[k];
    const sorted = Object.fromEntries(Object.keys(dict).sort().map((k) => [k, dict[k]]));
    fs.writeFileSync(file, JSON.stringify(sorted, null, 1) + '\n');
  }
}
process.exitCode = problems && !write ? 1 : 0;
