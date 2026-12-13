// Fuzz target: WebP cleaning (server/files.js stripWebp) – EXIF and XMP chunks and their VP8X flags never survive.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { stripWebp } from '../../server/files.js';
import { cleanedOnce, must } from '../check.js';

export function fuzz(data) {
  // Most inputs get a RIFF/WEBP header so the fuzzer spends its time inside the chunk parser.
  const input = data.length && data[0] & 1 ? data
    : Buffer.concat([Buffer.from('RIFF', 'latin1'), Buffer.from([data.length & 0xff, 0, 0, 0]), Buffer.from('WEBP', 'latin1'), data]);
  const out = cleanedOnce(stripWebp, input, 'WebP');
  if (!out) return;
  for (let i = 12; i + 8 <= out.length;) {
    const type = out.toString('latin1', i, i + 4), len = out.readUInt32LE(i + 4);
    must(type !== 'EXIF' && type !== 'XMP ', `WebP: ${type.trim()} chunk left`);
    // A VP8X chunk too short to hold its flags byte has no flags (the byte after it belongs to the next chunk).
    if (type === 'VP8X' && len >= 1 && i + 8 < out.length) must((out[i + 8] & 0x0c) === 0, 'WebP: EXIF/XMP flags left on');
    i += 8 + len + (len & 1);
  }
}
