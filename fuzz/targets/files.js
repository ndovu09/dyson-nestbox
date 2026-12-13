// Fuzz target: encrypted files on disk (server/filecrypt.js – uploads, photos, videos, backups). A stored file
// reads back unchanged; a changed byte or a file cut short is always noticed, in any chunk.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { encryptBuffer, openStored } from '../../server/filecrypt.js';
import { must, mustRefuse } from '../check.js';

const KEY = Buffer.alloc(32, 9);
const FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nb-fuzz-')), 'f');

export function fuzz(data) {
  if (data.length < 2) return;
  const where = data.readUInt16BE(0), plain = data.subarray(2);
  const sealed = encryptBuffer(KEY, plain);
  fs.writeFileSync(FILE, sealed);
  must(openStored(KEY, FILE).readAll().equals(plain), 'files: reads back unchanged');
  if (sealed.length <= 4) return;
  const at = 4 + (where % (sealed.length - 4));
  const changed = Buffer.from(sealed); changed[at] ^= 1 << (where >> 13);
  fs.writeFileSync(FILE, changed);
  mustRefuse(() => openStored(KEY, FILE).readAll(), `files: changed byte ${at} is noticed`);
  fs.writeFileSync(FILE, sealed.subarray(0, at));
  mustRefuse(() => openStored(KEY, FILE).readAll(), `files: a file cut to ${at} bytes is noticed`);
}
