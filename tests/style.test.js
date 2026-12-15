// The code style rules a program can check (1.32.0, scripts/check-style.mjs) – part of `npm test`, so Codeberg
// refuses a pull request that breaks them. `npm run lint` lists the problems with their lines.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAll, checkText } from '../scripts/check-style.mjs';

test('1.32.0: code style – every file follows the rules in CONTRIBUTING.md', async () => {
  const { files, problems } = await checkAll();
  assert.ok(files > 150, `only ${files} files found`);
  assert.deepEqual(problems.map((p) => `${p.file}${p.line ? ':' + p.line : ''} ${p.rule}`), [], 'run npm run lint for details');
});

test('1.32.0: code style – the checker catches what it should, and not code in strings or comments', () => {
  const rules = (rel, text) => checkText(rel, text).map((p) => p.rule);
  // REUSE-IgnoreStart (these lines mention the SPDX tags, they are not this file's own)
  const head = '// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors\n// SPDX-License-Identifier: EUPL-1.2\n';
  assert.deepEqual(rules('server/x.js', head + 'const a = 1;\n'), []);
  assert.ok(rules('server/x.js', '// SPDX-License-Identifier: EUPL-1.2\nconst a = 1;\n').some((r) => r.includes('copyright')), '1.33.0: the copyright line is required');
  assert.ok(rules('web/apps/type/x.js', 'const a = 1;\n').some((r) => r.includes('licence')), '1.33.0: practice apps too');
  assert.ok(rules('web/x.html', '<p>hi</p>  \n').some((r) => r.includes('copyright')) && !rules('web/x.html', '<p>hi</p>  \n').some((r) => r.includes('trailing')), 'HTML: headers yes, spacing no');
  assert.ok(rules('a.yml', 'a: 1 \n').includes('trailing spaces'));
  assert.ok(rules('a.yml', 'a: 1\r\n').some((r) => r.includes('CRLF')));
  assert.ok(rules('a.yml', 'a: 1').some((r) => r.includes('newline')));
  assert.ok(rules('a.sh', '\techo hi\n').some((r) => r.includes('tab')));
  assert.ok(rules('a.sh', '<<<<<<< HEAD\n').some((r) => r.includes('merge-conflict')));
  assert.deepEqual(rules('a.sh', '#!/bin/sh\n# SPDX-FileCopyrightText: 2026 X\n# SPDX-License-Identifier: EUPL-1.2\nset -eu\n'), []);
  assert.ok(rules('a.sh', 'set -eu\n').some((r) => r.includes('#!')));
  assert.ok(rules('a.sh', '#!/bin/sh\necho hi\n').some((r) => r.includes('set -u')));
  const spdx = '// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors\n// SPDX-License-Identifier: EUPL-1.2\n';
  // REUSE-IgnoreEnd
  assert.ok(rules('server/x.js', spdx + 'eval(s);\n').some((r) => r.includes('eval')));
  assert.ok(rules('server/x.js', spdx + 'const f = new Function("return 1");\n').some((r) => r.includes('Function')));
  assert.ok(rules('server/x.js', spdx + 'debug' + 'ger;\n').some((r) => r.includes('debugger')));
  assert.deepEqual(rules('server/x.js', spdx + "const s = 'eval(x)'; // eval(y)\nobj.eval(z);\n"), [], 'strings, comments and methods are fine');
});
