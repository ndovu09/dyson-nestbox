// Property-based test (fast-check, 1.34.0): any table written as CSV – with commas, quotes, line breaks and
// non-Latin letters inside its cells – is read back by the roster import exactly as it was written (trimmed, as the
// import trims). Runs in CI next to the Jazzer.js fuzzing (.github/workflows/fuzz.yml); see docs/security/fuzzing.md.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { parseCsv } from '../../server/roster/sources.js';

const HEAD = ['first_name', 'last_name', 'class', 'parent1_email'];
const quote = (s) => `"${s.replaceAll('"', '""')}"`;

// Cells mix ordinary text with the characters a CSV reader can get wrong.
const cell = fc.array(fc.oneof(
  fc.string({ unit: 'grapheme', maxLength: 6 }),
  fc.constantFrom(',', ';', '"', '""', '\n', '\r\n', ' ', 'é', 'ß', 'Ë', '👋', ' '),
), { maxLength: 6 }).map((parts) => parts.join(''));

test('a table written as CSV is read back unchanged', () => {
  fc.assert(fc.property(fc.array(fc.tuple(cell, cell, cell, cell), { maxLength: 12 }), fc.boolean(), (rows, crlf) => {
    const nl = crlf ? '\r\n' : '\n';
    const text = [HEAD.join(','), ...rows.map((r) => r.map(quote).join(','))].join(nl) + nl;
    const want = rows
      .filter((r) => r.some((c) => c.trim() !== '')) // rows with only blanks are skipped by the import
      .map((r) => Object.fromEntries(HEAD.map((h, i) => [h, r[i].trim()])));
    assert.deepEqual(parseCsv(text), want);
  }), { numRuns: 500 });
});
