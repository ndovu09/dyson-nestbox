// Writes the small starting examples (seeds) each fuzz target begins from: fuzz/seeds/<target>/. Run once after
// changing a target: node fuzz/make-seeds.mjs. Every seed is made up here – no real photos, names or records.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { titleToRecord, writeIso2709, writeMarcXml } from '../server/library/marc.js';

const dir = path.join(path.dirname(new URL(import.meta.url).pathname), 'seeds');
const put = (target, name, data) => { fs.mkdirSync(path.join(dir, target), { recursive: true }); fs.writeFileSync(path.join(dir, target, name), data); };
const SECRET = Buffer.from('NESTBOX-GPS-49.4669N-6.1236E'); // a made-up location that must never survive

// JPEG: SOI, APP0, APP1 (EXIF with the location), COM, DQT, SOF, SOS + data, EOI, then a "motion photo" trailer.
const seg = (m, p) => { const h = Buffer.from([0xff, m, 0, 0]); h.writeUInt16BE(p.length + 2, 2); return Buffer.concat([h, p]); };
const jpeg = (extra = []) => Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1')),
  seg(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), SECRET])), seg(0xfe, SECRET), ...extra, seg(0xdb, Buffer.alloc(65, 1)),
  seg(0xc0, Buffer.from([8, 0, 1, 0, 1, 1, 1, 0x11, 0])), seg(0xda, Buffer.from([1, 1, 0, 0, 0x3f, 0])), Buffer.from([0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56]),
  Buffer.from([0xff, 0xd9])]);
put('jpeg', 'exif-comment.jpg', jpeg());
put('jpeg', 'motion-photo-trailer.jpg', Buffer.concat([jpeg([seg(0xe2, Buffer.concat([Buffer.from('MPF\0'), SECRET]))]), Buffer.from('ftypmp42'), SECRET]));
put('jpeg', 'fill-bytes.jpg', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xff, 0xff]), seg(0xe1, SECRET).subarray(1), Buffer.from([0xff, 0xd9])]));

// PNG (without the 8-byte signature: the target adds it): IHDR, tEXt, eXIf, IDAT, IEND.
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(Buffer.concat([Buffer.from(type, 'latin1'), data])) >>> 0); return Buffer.concat([len, Buffer.from(type, 'latin1'), data, crc]); };
put('png', 'text-exif.bin', Buffer.concat([chunk('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0])), chunk('tEXt', Buffer.concat([Buffer.from('Comment\0'), SECRET])),
  chunk('eXIf', SECRET), chunk('IDAT', zlib.deflateSync(Buffer.from([0, 0]))), chunk('IEND', Buffer.alloc(0))]));

// WebP: VP8X (EXIF and XMP flags on), VP8 data, EXIF, XMP. The first byte is even, so the target adds the RIFF header.
const riff = (type, data) => { const h = Buffer.alloc(8); h.write(type, 0, 'latin1'); h.writeUInt32LE(data.length, 4); return Buffer.concat([h, data, data.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]); };
const vp8x = Buffer.alloc(10); vp8x[0] = 0x0c;
put('webp', 'exif-xmp.bin', Buffer.concat([riff('VP8X', vp8x), riff('VP8 ', Buffer.alloc(30, 2)), riff('EXIF', SECRET), riff('XMP ', SECRET)]));

// CSV: a made-up class list with the awkward cases (quotes, semicolons, a BOM, accents, Windows line ends).
put('csv', 'class-list.csv', '﻿first_name;last_name;year_group;class;guardian_email\r\nZoé;"Muller; Junior";P2;"2B ""Owls""";parent@example.org\r\nMax;Dupont;P2;2B;\r\n');
put('csv', 'commas.csv', 'first_name,last_name,class\n"Ana, Maria",Silva,3A\n');

// Markdown: links, emphasis, lists, a table, raw HTML and script links that must be neutralised.
put('markdown', 'page.md', '# Welcome\n\nRead the [guide](/docs/guide.md) or [write to us](mailto:office@example.org).\n\n- **bold** and *italic*\n- [x](javascript:alert(1)) <img src=x onerror=alert(1)>\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n> quote\n\n```\ncode <script>\n```\n');

// MARC: one made-up title with two copies, as ISO 2709 and as MARCXML.
const title = { title: 'Le petit nid', author: 'Martin, Léa', isbn: '9780000000002', year: 2024, lang: 'fr', shelfmark: '843.92', created_at: '2026-01-05T10:00:00Z', publisher: 'Éditions Exemple', price_cents: 1250 };
const rec = titleToRecord(title, [{ barcode: 'NB0001', shelfmark: '843.92' }, { barcode: 'NB0002' }]);
put('marc', 'title.mrc', writeIso2709([rec]));
put('marc', 'title.xml', writeMarcXml([rec]));

// Sealed values and encrypted files: two bytes that choose where to change or cut, then the content.
put('sealed', 'short.bin', Buffer.from([0x12, 0x34, ...Buffer.from('JBSWY3DPEHPK3PXP')]));
put('files', 'two-chunks.bin', Buffer.concat([Buffer.from([0x80, 0x01]), Buffer.alloc(70000, 0x61)]));
put('files', 'empty.bin', Buffer.from([0, 0]));
console.log('Seeds written to', dir);
