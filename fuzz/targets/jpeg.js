// Fuzz target: JPEG cleaning (server/files.js stripJpeg) – EXIF, XMP, comments, the MPF index and anything after
// the end of the image must never survive, and broken files are refused, never crash.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { stripJpeg, sniff } from '../../server/files.js';
import { cleanedOnce, must } from '../check.js';

const DROPPED = new Set([0xe1, 0xec, 0xed, 0xee, 0xef, 0xfe]); // APP1 (EXIF/XMP), APP12–15, COM

export function fuzz(data) {
  sniff(data); // must not throw either
  const out = cleanedOnce(stripJpeg, data, 'JPEG');
  if (!out) return;
  // Walk the header segments of the result (up to the first scan): none of the removed kinds may be left.
  let i = 2;
  while (i + 4 <= out.length && out[i] === 0xff) {
    let m = out[i + 1];
    while (m === 0xff && i + 2 < out.length) { i++; m = out[i + 1]; }
    if (m === 0xd9 || m === 0xda) break;
    if ((m >= 0xd0 && m <= 0xd8) || m === 0x01) { i += 2; continue; }
    must(!DROPPED.has(m), `JPEG: marker 0x${m.toString(16)} left in the header`);
    i += 2 + out.readUInt16BE(i + 2);
  }
  // Nothing after the end of the image: covered by cleanedOnce (a second pass would cut it off).
}
