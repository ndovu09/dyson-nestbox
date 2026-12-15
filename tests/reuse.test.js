// REUSE (1.34.3): every licence named in the source files' SPDX lines and in REUSE.toml has its text in LICENSES/,
// and LICENSES/ holds no text that nothing uses. The full check – that every single file is covered – is `reuse lint`
// (FSFE's tool, run by api.reuse.software for the README badge, or by hand: pipx run reuse lint).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['node_modules', 'data', '.git', 'LICENSES', 'corpus', 'findings', 'out']);
const CODE = /\.(js|mjs|cjs|sh|ya?ml|css|html|kt|kts|swift|py|toml|xml)$|^(Dockerfile|gradlew)$/;

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else if (CODE.test(e.name)) yield p;
  }
}
/** Licence ids in an SPDX expression ("EUPL-1.2 AND CC-BY-NC-SA-4.0" → both). */
const ids = (expr) => expr.replace(/[()]/g, ' ').split(/\s+/).filter((w) => w && !/^(AND|OR|WITH)$/.test(w));

test('1.34.3: REUSE – every licence used has its text in LICENSES/, and every text there is used', () => {
  const used = new Set();
  const toml = fs.readFileSync(path.join(ROOT, 'REUSE.toml'), 'utf8');
  for (const [, expr] of toml.matchAll(/^SPDX-License-Identifier\s*=\s*"([^"]+)"/gm)) ids(expr).forEach((id) => used.add(id));
  for (const file of walk(ROOT)) {
    // A file's own lines are at the top; REUSE-IgnoreStart/End blocks only mention the tags.
    const head = fs.readFileSync(file, 'utf8').split('\n').slice(0, 40).join('\n')
      .replace(/REUSE-IgnoreStart[\s\S]*?REUSE-IgnoreEnd/g, '');
    // REUSE-IgnoreStart (the pattern below mentions the SPDX tag; it is not this file's own)
    for (const [, expr] of head.matchAll(/SPDX-License-Identifier:\s*([A-Za-z0-9.+\-() ]+?)\s*(?:-->|\*\/|$)/gm)) {
      ids(expr).forEach((id) => used.add(id));
    }
    // REUSE-IgnoreEnd
  }
  const texts = new Set(fs.readdirSync(path.join(ROOT, 'LICENSES')).map((f) => f.replace(/\.txt$/, '')));
  for (const id of used) assert.ok(texts.has(id), `LICENSES/${id}.txt is missing (run: reuse download ${id})`);
  for (const id of texts) assert.ok(used.has(id), `LICENSES/${id}.txt is not used by any file`);
  assert.ok(used.has('EUPL-1.2'));
});

test('1.34.3: REUSE – LICENSES/EUPL-1.2.txt is the same licence as LICENSE', () => {
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const a = norm(fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8'));
  const b = norm(fs.readFileSync(path.join(ROOT, 'LICENSES/EUPL-1.2.txt'), 'utf8'));
  assert.match(a, /EUROPEAN UNION PUBLIC LICEN[CS]E v\. ?1\.2/i);
  assert.match(b, /EUROPEAN UNION PUBLIC LICEN[CS]E v\. ?1\.2/i);
});
