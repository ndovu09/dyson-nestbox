// Property-based test (fast-check, 1.34.0): encrypted values and files open unchanged with the right key and purpose,
// and are refused after any single changed bit, when cut short, or under another purpose.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { encrypt, decrypt } from '../../server/security.js';

const key = fc.uint8Array({ minLength: 32, maxLength: 32 }).map((a) => Buffer.from(a));
const plain = fc.uint8Array({ maxLength: 512 }).map((a) => Buffer.from(a));

test('sealed data opens unchanged, and any change is refused', () => {
  fc.assert(fc.property(key, plain, fc.nat(), fc.integer({ min: 0, max: 7 }), (k, p, at, bit) => {
    const blob = encrypt(k, 'notes', p);
    assert.ok(decrypt(k, 'notes', blob).equals(p));
    const changed = Buffer.from(blob); changed[at % blob.length] ^= 1 << bit;
    assert.throws(() => decrypt(k, 'notes', changed));
    assert.throws(() => decrypt(k, 'notes', blob.subarray(0, at % blob.length)));
    assert.throws(() => decrypt(k, 'files', blob));
  }), { numRuns: 300 });
});
