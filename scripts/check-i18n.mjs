// Lists interface strings that are missing or stale in web/i18n/*.json.
// Usage: npm run i18n            (report)
//        npm run i18n -- --write (add missing keys with the English text, marked for translation)
//        npm run i18n -- --strict (1.30.1, used by the tests on Codeberg: also fails on a sentence still in English –
//                                  three words or more, the same as the English, i.e. a --write copy nobody translated)
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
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
const strict = process.argv.includes('--strict');
// A sentence of three words or more that is the same as the English is a --write copy nobody has translated yet.
const untranslated = (k, v) => k === v && (k.match(/\p{L}{2,}/gu) || []).length >= 3;
let problems = 0;
const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');
for (const lang of ['fr', 'de', 'lb', 'pt', 'it']) {
  const file = path.join(root, 'web/i18n', `${lang}.json`);
  const dict = JSON.parse(fs.readFileSync(file, 'utf8'));
  const missing = [...keys].filter((k) => !(k in dict));
  const stale = Object.keys(dict).filter((k) => !keys.has(k));
  const broken = Object.entries(dict).filter(([k, v]) => ph(k) !== ph(v)).map(([k]) => k);
  const english = strict ? Object.entries(dict).filter(([k, v]) => keys.has(k) && untranslated(k, v)).map(([k]) => k) : [];
  console.log(`${lang}: ${keys.size - missing.length}/${keys.size} translated, ${missing.length} missing, ${stale.length} unused, ${broken.length} with wrong {placeholders}`);
  for (const k of missing) console.log(`  missing: ${k}`);
  for (const k of broken) console.log(`  placeholders: ${k}`);
  for (const k of english) console.log(`  still in English: ${k}`);
  problems += missing.length + broken.length + english.length;
  if (write) {
    for (const k of missing) dict[k] = k; // English fallback until translated
    for (const k of stale) delete dict[k];
    const sorted = Object.fromEntries(Object.keys(dict).sort().map((k) => [k, dict[k]]));
    fs.writeFileSync(file, JSON.stringify(sorted, null, 1) + '\n');
  }
}
process.exitCode = problems && !write ? 1 : 0;
