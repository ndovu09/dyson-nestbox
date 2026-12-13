// Fuzz target: PNG cleaning (server/files.js stripPng) – text, time and EXIF chunks never survive.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { stripPng } from '../../server/files.js';
import { cleanedOnce, must } from '../check.js';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const DROPPED = new Set(['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME']);

export function fuzz(data) {
  // Uploads reach stripPng only after the file was recognised as a PNG, so give every input the signature.
  const input = Buffer.concat([SIGNATURE, data]);
  const out = cleanedOnce(stripPng, input, 'PNG');
  if (!out) return;
  for (let i = 8; i + 8 <= out.length;) {
    const type = out.toString('latin1', i + 4, i + 8);
    must(!DROPPED.has(type), `PNG: ${type} chunk left`);
    if (type === 'IEND') break;
    i += 12 + out.readUInt32BE(i);
  }
}
