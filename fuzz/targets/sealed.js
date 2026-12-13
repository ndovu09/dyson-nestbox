// Fuzz target: sealed values (server/security.js encrypt/decrypt – notes, concerns, two-step secrets, settings).
// What was sealed opens unchanged; one changed byte, a value cut short, or bytes that were never sealed are always
// refused (1.30.2: the 16-byte tag can never be shortened).
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { encrypt, decrypt } from '../../server/security.js';
import { must, mustRefuse } from '../check.js';

const KEY = Buffer.alloc(32, 7); // a fixed test key: the rules hold for any key

export function fuzz(data) {
  if (data.length < 2) return;
  const where = data.readUInt16BE(0), plain = data.subarray(2);
  const blob = encrypt(KEY, 'fuzz', plain);
  must(decrypt(KEY, 'fuzz', blob).equals(plain), 'sealed: opens unchanged');
  const changed = Buffer.from(blob); changed[where % blob.length] ^= 1 << (where >> 13);
  mustRefuse(() => decrypt(KEY, 'fuzz', changed), 'sealed: a changed byte is refused');
  mustRefuse(() => decrypt(KEY, 'fuzz', blob.subarray(0, where % blob.length)), 'sealed: a value cut short is refused');
  mustRefuse(() => decrypt(KEY, 'other', blob), 'sealed: another purpose cannot open it');
  mustRefuse(() => decrypt(KEY, 'fuzz', data), 'sealed: bytes that were never sealed are refused');
}
