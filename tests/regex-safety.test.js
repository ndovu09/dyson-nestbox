// No regular expression in the code may be able to take exponential time on unlucky input (ReDoS) – 1.30.2.
// What makes a regex slow is nested repetition: a repeated group that itself contains a repetition, like (a+)+
// or (\s*x)*. This test finds every regex literal in server/, web/js/, scripts/ and deploy/ and fails on that
// shape, unless it is listed below with the reason it is safe. (It replaces Semgrep's njsscan regex_dos rule,
// which flags every regex that sees any input, so its real warnings were lost among hundreds of harmless ones.)
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

// Reviewed: nested repetition, but each repeated part must start with a character the part before cannot match,
// so there is only one way to read any input – linear time (1.30.2: timed on 100,000-character adversarial input:
// every one under 7 ms, growing in step with the input).
const REVIEWED = new Map([
  ['server/markdown.js', [
    '^\\s*([-*_])(\\s*\\1){2,}\\s*$', // each repeat must take one -, * or _ (\1), never a space
    '^\\s*\\|?\\s*:?-{2,}:?\\s*(\\|\\s*:?-{2,}:?\\s*)*\\|?\\s*$', // table separator: each repeat starts with |
  ]],
  ['server/routes/auth.js', ['^([0-9A-F]{2}:){31}[0-9A-F]{2}$']], // a certificate fingerprint: exactly 32 groups
  ['server/routes/videos.js', ['^\\d{1,2}(:\\d{1,2}){1,2}$']], // at most 8 characters, every repeat starts with ':'
  ['web/js/views/public.js', ['(https:\\/\\/[^\\s<>"]+[^\\s<>".,;:!?)]|[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+)']], // each repeat starts with '.', which [\w-] cannot match
]);

/** Regex literals in a source file (after ( , = : [ ! & | ? { } ; =>, or return). */
function literals(src) {
  return [...src.matchAll(/(?<=[(,=:[!&|?{};]\s*|=>\s*|return\s+)\/((?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+)\/[dgimsuvy]*/g)].map((m) => m[1]);
}

/** True when a quantified group contains a quantifier (escapes and character classes are ignored). */
export function nestedRepetition(re) {
  const s = re.replace(/\\./g, 'x').replace(/\[[^\]]*\]/g, 'x');
  const stack = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(') stack.push(false);
    else if (c === ')') {
      const inner = stack.pop() || false;
      const quantified = /[*+{]/.test(s[i + 1] || '');
      if (quantified && inner) return true;
      if (stack.length && (inner || quantified)) stack[stack.length - 1] = true;
    } else if (c === '*' || c === '+' || (c === '{' && /\d/.test(s[i + 1] || ''))) {
      if (stack.length) stack[stack.length - 1] = true;
    }
  }
  return false;
}

test('the ReDoS check itself finds nested repetition and passes simple patterns', () => {
  for (const bad of ['(a+)+', '(\\s*x)*', '^(\\w+\\s?)*$', '(a|aa)+b{1,}(c*)+']) assert.ok(nestedRepetition(bad), bad);
  for (const ok of ['^\\d+$', '(a|b)+', '[a-z]+@[a-z]+', '\\p{L}', '^(?:l|d)\'(?=\\p{L})', '([^/?]+)']) assert.ok(!nestedRepetition(ok), ok);
});

test('no regular expression in the code can take exponential time (ReDoS)', () => {
  const files = [];
  for (const d of ['server', 'web/js', 'scripts', 'deploy']) {
    for (const f of fs.readdirSync(path.join(root, d), { recursive: true })) if (/\.m?js$/.test(f)) files.push(path.join(d, f));
  }
  const found = [];
  let count = 0;
  for (const f of files) {
    for (const re of literals(fs.readFileSync(path.join(root, f), 'utf8'))) {
      count++;
      if (nestedRepetition(re) && !(REVIEWED.get(f) || []).includes(re)) found.push(`${f}: /${re}/`);
    }
  }
  assert.ok(count > 500, `only ${count} regular expressions found – is the search still working?`);
  assert.deepEqual(found, [], 'Nested repetition (can be very slow on unlucky input). Rewrite it, or if every repeat must start with a character the part before cannot match, add it to REVIEWED with the reason.');
});

test('the reviewed patterns are still in the code (remove them from the list when they go)', () => {
  for (const [f, list] of REVIEWED) {
    const found = literals(fs.readFileSync(path.join(root, f), 'utf8'));
    for (const re of list) assert.ok(found.includes(re), `${f}: /${re}/ is no longer there`);
  }
});
