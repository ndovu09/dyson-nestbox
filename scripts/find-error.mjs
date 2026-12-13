#!/usr/bin/env node
// Where does an error code come from? (1.29.0, for debugging)
//   npm run errors -- live_locked        – where the server raises it, and what the browser shows for it
//   npm run errors                       – every code, with the number of places it is raised
// It reads the source: fail(status, 'code') in server/ and the messages in web/js/core.js (errorText).
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const want = process.argv[2];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
const raised = new Map(); // code -> [{ file, line, status }]
for (const f of walk(path.join(root, 'server'))) {
  fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
    for (const m of l.matchAll(/fail\((\d{3}),\s*'([a-z0-9_]+)'/g)) {
      if (!raised.has(m[2])) raised.set(m[2], []);
      raised.get(m[2]).push({ file: path.relative(root, f), line: i + 1, status: Number(m[1]) });
    }
  });
}
const core = fs.readFileSync(path.join(root, 'web/js/core.js'), 'utf8');
// 1.30.2: the code is escaped, so a typed code can only ever be matched as plain text.
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const shown = (code) => core.match(new RegExp(`\\n\\s*${esc(code)}: t\\('((?:[^'\\\\]|\\\\.)*)'`))?.[1] || null;
if (want) {
  const places = raised.get(want) || [];
  console.log(places.length ? `"${want}" is raised in ${places.length} place(s):` : `"${want}" is not raised with fail() in server/ – check the spelling, or search: grep -rn "${want}" server web/js`);
  for (const p of places) console.log(`  ${p.file}:${p.line}  (HTTP ${p.status})`);
  console.log(`The browser shows: ${shown(want) ? `"${shown(want)}"` : '(no message of its own – a general error text)'}`);
} else {
  for (const [code, places] of [...raised].sort()) console.log(`${code.padEnd(34)} ${String(places.length).padStart(3)}  ${shown(code) ? '' : '(no message in core.js)'}`);
}
