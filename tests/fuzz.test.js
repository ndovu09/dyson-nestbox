// Fuzz and property tests for the parsers and the encryption that protect pupils' data.
// No dependencies: Node's own test runner and a seeded random generator.
//
//   npm test                                   – runs these with a small number of cases
//   FUZZ_RUNS=20000 node --test tests/fuzz.test.js          – a longer run (the weekly CI job)
//   FUZZ_SEED=123456 node --test tests/fuzz.test.js         – repeat a failing run exactly
//
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { sniff, stripJpeg, stripPng, stripWebp } from '../server/files.js';
import { parseCsv } from '../server/roster/sources.js';
import { renderMarkdown } from '../server/markdown.js';
import { encrypt, decrypt } from '../server/security.js';
import { encryptBuffer, openStored } from '../server/filecrypt.js';

const RUNS = Number(process.env.FUZZ_RUNS || 300);
const SEED = Number(process.env.FUZZ_SEED || crypto.randomInt(1, 2 ** 31));
console.log(`fuzz: FUZZ_SEED=${SEED} FUZZ_RUNS=${RUNS}`);

// mulberry32: small, fast, repeatable.
function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)); // inclusive
  const pick = (arr) => arr[int(0, arr.length - 1)];
  const bytes = (n) => Buffer.from(Array.from({ length: n }, () => int(0, 255)));
  const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = int(0, i); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  return { next, int, pick, bytes, shuffle };
}

// A location that must never survive an upload. Random bytes will not contain it by chance.
const SECRET = Buffer.from('NESTBOX-GPS-49.4669N-6.1236E');
const leaks = (buf) => Buffer.isBuffer(buf) && buf.includes(SECRET);
const withSecret = (r) => Buffer.concat([r.bytes(r.int(0, 20)), SECRET, r.bytes(r.int(0, 20))]);
const fail = (what, input) => `${what} (FUZZ_SEED=${SEED}); input starts ${input.subarray(0, 48).toString('hex')}`;

// ---------------------------------------------------------------- file type sniffing

test('fuzz: sniff never throws on random bytes', () => {
  const r = rng(SEED);
  for (let n = 0; n < RUNS * 10; n++) {
    const buf = r.bytes(r.int(0, 40));
    const out = sniff(buf);
    assert.ok(out === null || typeof out === 'string');
  }
});

// ---------------------------------------------------------------- JPEG metadata

const seg = (marker, payload) => {
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([head, payload]);
};
function jpeg(r, { junk = false } = {}) {
  const kept = () => r.pick([
    () => seg(0xe0, Buffer.concat([Buffer.from('JFIF\0'), r.bytes(9)])), // APP0
    () => seg(0xe2, r.bytes(r.int(1, 60))), // APP2 (ICC profile)
    () => seg(0xdb, r.bytes(65)), // quantisation table
    () => seg(0xc4, r.bytes(r.int(17, 40))), // Huffman table
    () => seg(0xc0, r.bytes(15)), // start of frame
  ])();
  const dropped = () => r.pick([
    () => seg(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), withSecret(r)])), // EXIF
    () => seg(0xe1, Buffer.concat([Buffer.from('http://ns.adobe.com/xap/1.0/\0'), withSecret(r)])), // XMP
    () => seg(0xfe, withSecret(r)), // comment
    () => seg(r.pick([0xec, 0xed, 0xee, 0xef]), withSecret(r)), // APP12–15
  ])();
  const segs = r.shuffle([...Array.from({ length: r.int(1, 5) }, kept), ...Array.from({ length: r.int(1, 3) }, dropped)]);
  const parts = [Buffer.from([0xff, 0xd8])];
  for (const s of segs) {
    // A damaged file: stray bytes between segments (they start with a byte that cannot begin a marker).
    if (junk && r.next() < 0.5) parts.push(Buffer.from(Array.from({ length: r.int(1, 4) }, () => r.int(0, 0xfe))));
    // JPEG allows any number of 0xFF fill bytes before a marker (ITU-T T.81, B.1.1.2).
    if (r.next() < 0.3) parts.push(Buffer.alloc(r.int(1, 3), 0xff));
    parts.push(s);
  }
  const scan = r.bytes(r.int(10, 200)).map((b) => (b === 0xff ? 0x00 : b));
  parts.push(Buffer.from([0xff, 0xda, 0x00, 0x08]), r.bytes(6), scan, Buffer.from([0xff, 0xd9]));
  return Buffer.concat(parts);
}

test('fuzz: valid JPEGs (including fill bytes) never keep EXIF, XMP or comments', () => {
  const r = rng(SEED);
  for (let n = 0; n < RUNS; n++) {
    const input = jpeg(r);
    const out = stripJpeg(input);
    assert.ok(!leaks(out), fail('location metadata kept in a valid JPEG', input));
  }
});

test('fuzz: damaged JPEGs are refused or cleaned, never stored with their metadata', () => {
  const r = rng(SEED + 1);
  for (let n = 0; n < RUNS; n++) {
    const input = jpeg(r, { junk: true });
    let out;
    try { out = stripJpeg(input); } catch { continue; } // refusing is fine
    assert.ok(out === null || !leaks(out), fail('location metadata kept in a damaged JPEG', input));
  }
});

test('fuzz: nothing after the end of a JPEG is kept (motion-photo videos, trailers), nor metadata between scans', () => {
  const r = rng(SEED + 9);
  const trailer = () => r.pick([
    () => Buffer.concat([Buffer.from('\0\0\0\x18ftypmp42', 'latin1'), r.bytes(r.int(0, 40)), Buffer.from('udta\xa9xyz', 'latin1'), SECRET]), // a phone's motion-photo video
    () => Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), withSecret(r)])), Buffer.from([0xff, 0xd9])]), // a second picture (depth/gain map)
    () => withSecret(r), // any trailer
  ])();
  for (let n = 0; n < RUNS; n++) {
    let input = jpeg(r);
    // Progressive JPEGs have several scans; a metadata segment between them must go too.
    if (r.next() < 0.5) {
      const eoi = input.length - 2;
      const more = Buffer.concat([seg(0xfe, withSecret(r)), Buffer.from([0xff, 0xda, 0x00, 0x08]), r.bytes(6), r.bytes(r.int(5, 50)).map((b) => (b === 0xff ? 0 : b))]);
      input = Buffer.concat([input.subarray(0, eoi), more, input.subarray(eoi)]);
    }
    if (r.next() < 0.2) input = Buffer.concat([input.subarray(0, input.length - 2), Buffer.from([0xff, 0xe2]), Buffer.from([0, 8]), Buffer.from('MPF\0'), r.bytes(2), input.subarray(input.length - 2)]);
    input = Buffer.concat([input, trailer()]);
    const out = stripJpeg(input);
    assert.ok(out, fail('valid JPEG with a trailer refused', input));
    assert.ok(!leaks(out), fail('data after the end of a JPEG kept', input));
    assert.deepEqual([...out.subarray(-2)], [0xff, 0xd9], fail('the JPEG no longer ends with its end marker', input));
  }
});

// ---------------------------------------------------------------- PNG metadata

const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
};
function png(r) {
  const kept = () => r.pick([
    () => chunk('gAMA', r.bytes(4)), () => chunk('pHYs', r.bytes(9)), () => chunk('IDAT', r.bytes(r.int(1, 120))),
  ])();
  const dropped = () => chunk(r.pick(['tEXt', 'iTXt', 'zTXt', 'eXIf']), withSecret(r));
  const body = r.shuffle([...Array.from({ length: r.int(1, 4) }, kept), ...Array.from({ length: r.int(1, 3) }, dropped)]);
  const tail = r.next() < 0.3 ? withSecret(r) : Buffer.alloc(0); // data after IEND
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', r.bytes(13)), ...body, chunk('IEND', Buffer.alloc(0)), tail]);
}

test('fuzz: PNGs never keep text or EXIF chunks', () => {
  const r = rng(SEED + 2);
  for (let n = 0; n < RUNS; n++) {
    const input = png(r);
    const out = stripPng(input);
    assert.ok(!leaks(out), fail('metadata kept in a PNG', input));
  }
});

// ---------------------------------------------------------------- WebP metadata

const riff = (type, data) => {
  const head = Buffer.alloc(8); head.write(type, 0, 'latin1'); head.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, data, data.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]);
};
function webp(r) {
  const vp8x = Buffer.alloc(10); r.bytes(10).copy(vp8x); vp8x[0] |= 0x0c; // EXIF and XMP flags on
  const kept = [riff('VP8X', vp8x), riff('VP8 ', r.bytes(r.int(10, 150)))];
  const dropped = Array.from({ length: r.int(1, 2) }, () => riff(r.pick(['EXIF', 'XMP ']), withSecret(r)));
  const body = Buffer.concat([kept[0], ...r.shuffle([kept[1], ...dropped])]);
  const head = Buffer.alloc(12); head.write('RIFF', 0, 'latin1'); head.writeUInt32LE(body.length + 4, 4); head.write('WEBP', 8, 'latin1');
  return Buffer.concat([head, body]);
}

test('fuzz: WebP files never keep EXIF or XMP, and the flags are cleared', () => {
  const r = rng(SEED + 3);
  for (let n = 0; n < RUNS; n++) {
    const input = webp(r);
    const out = stripWebp(input);
    assert.ok(out, fail('valid WebP refused', input));
    assert.ok(!leaks(out), fail('metadata kept in a WebP', input));
    assert.equal(out[20] & 0x0c, 0, fail('EXIF/XMP flags left on', input));
  }
});

test('fuzz: random bytes after a WebP header are refused or parsed, never crash', () => {
  const r = rng(SEED + 4);
  for (let n = 0; n < RUNS; n++) {
    const input = Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBP', 'latin1'), r.bytes(r.int(0, 80))]);
    const out = stripWebp(input);
    assert.ok(out === null || Buffer.isBuffer(out));
  }
});

// ---------------------------------------------------------------- CSV import

test('fuzz: CSV import never throws and always returns rows', () => {
  const r = rng(SEED + 5);
  const alphabet = ['a', 'é', ' ', '"', '""', ',', ';', '\n', '\r', '\r\n', '﻿', 'first_name', '0', '\u0000'];
  for (let n = 0; n < RUNS; n++) {
    const text = Array.from({ length: r.int(0, 300) }, () => r.pick(alphabet)).join('');
    const rows = parseCsv(text);
    assert.ok(Array.isArray(rows));
    for (const row of rows) assert.equal(typeof row, 'object');
  }
});

test('CSV import of a large awkward file stays fast', () => {
  const text = 'first_name;last_name\n' + '"a"";b";"'.repeat(40000) + '\n';
  const t0 = Date.now();
  parseCsv(text);
  assert.ok(Date.now() - t0 < 2000, 'parseCsv took more than 2 s');
});

// ---------------------------------------------------------------- Markdown (built-in documentation)

// The same rule as the documentation's link filter: web, mail, anchors and local paths only.
const linkFilter = (u) => (/^(https?:|mailto:)/i.test(u) || u.startsWith('#') || u.startsWith('/') ? u : /^[a-z][a-z0-9+.-]*:/i.test(u) ? null : u);

test('fuzz: Markdown never produces scripts, event handlers or script links', () => {
  const r = rng(SEED + 6);
  const parts = ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '<svg onload=alert(1)>', '<iframe src=//x>',
    '[x](javascript:alert(1))', '![a](data:text/html,<script>alert(1)</script>)', '[y](JaVaScRiPt:alert(1))',
    '<a href="javascript:alert(1)">z</a>', 'https://x.test/"onmouseover="alert(1)', '`<b>`', '**', '*', '_', '|', '| a | b |\n|---|---|\n',
    '---', '> ', '- ', '1. ', '    ', '\n', '\n\n', '"', "'", '<', '>', '&', '](', '[', ']', '(', ')', '#', '## ', 'text', '<details>', '<p onclick=alert(1)>'];
  for (let n = 0; n < RUNS; n++) {
    const md = Array.from({ length: r.int(1, 30) }, () => r.pick(parts)).join('');
    const { html } = renderMarkdown(md, linkFilter);
    const msg = `unsafe HTML from Markdown (FUZZ_SEED=${SEED}): ${JSON.stringify(md)}`;
    assert.doesNotMatch(html, /<(script|svg|iframe|img|object|embed|style|form|input|math|base|meta)\b/i, msg);
    for (const tag of html.match(/<[a-z][^>]*>/gi) || []) assert.doesNotMatch(tag, /\son\w+\s*=/i, msg);
    for (const [, href] of html.matchAll(/href="([^"]*)"/gi)) assert.doesNotMatch(href.replace(/&[a-z]+;/gi, ''), /^\s*(javascript|data|vbscript):/i, msg);
  }
});

test('Markdown: control characters never smuggle a script link through (found by fuzzing, 1.31.1)', () => {
  for (const link of [undefined, linkFilter, (u) => u]) {
    for (const md of ['[x](j\u0000avascript:alert(1))', '[x](\u0001javascript:alert(1))', '[x](java\u0000script:alert(1))',
      '![a](\u001fjavascript:alert(1))', '[x](javascript\u007f:alert(1))']) {
      const { html } = renderMarkdown(md, link);
      assert.doesNotMatch(html, /[\u0000-\u001f\u007f]/, `control character left in the HTML: ${JSON.stringify(html)}`);
      // What a browser reads: entities decoded, whitespace and control characters ignored. (NUL is now U+FFFD,
      // so "j\u0000avascript:" ends as the harmless relative address "j\ufffdavascript:".)
      for (const [, href] of html.matchAll(/href="([^"]*)"/gi)) {
        assert.doesNotMatch(href.replace(/&[a-z]+;|[\s\u0000-\u001f\u007f]/gi, ''), /^(javascript|vbscript|data):/i, `${JSON.stringify(md)} → ${html}`);
      }
    }
  }
  assert.doesNotMatch(renderMarkdown('[x](x-js+1:alert(1)) [y](vbscript:msgbox(1))').html, /href=/, 'the default rule drops other schemes');
  // The default rule still keeps ordinary links.
  assert.match(renderMarkdown('[a](https://example.lu) [b](/docs/) [c](#top) [d](mailto:office@example.lu) [e](guide.md)').html,
    /href="https:\/\/example\.lu".*href="\/docs\/".*href="#top".*href="mailto:office@example\.lu".*href="guide\.md"/);
});

// ---------------------------------------------------------------- encryption

test('fuzz: sealed secrets open only unchanged, with the right key and purpose', () => {
  const r = rng(SEED + 7);
  const master = crypto.randomBytes(32);
  for (let n = 0; n < RUNS; n++) {
    const plain = r.bytes(r.int(0, 300));
    const blob = encrypt(master, 'totp', plain);
    assert.deepEqual(decrypt(master, 'totp', blob), plain);
    const bad = Buffer.from(blob); const at = r.int(3, bad.length - 1); bad[at] ^= 1 << r.int(0, 7);
    assert.throws(() => decrypt(master, 'totp', bad), undefined, `changed byte ${at} was not noticed`);
    assert.throws(() => decrypt(master, 'backup', blob), undefined, 'opened with the wrong purpose');
    assert.throws(() => decrypt(crypto.randomBytes(32), 'totp', blob), undefined, 'opened with the wrong key');
  }
});

test('fuzz: encrypted files fail loudly when a byte is changed or the file is cut short', () => {
  const r = rng(SEED + 8);
  const key = crypto.randomBytes(32);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-fuzz-'));
  const file = path.join(dir, 'f');
  const runs = Math.max(20, Math.floor(RUNS / 10));
  try {
    for (let n = 0; n < runs; n++) {
      const plain = r.bytes(r.pick([0, 1, r.int(2, 1000), 65536, 65537, r.int(65538, 200000)]));
      const sealed = encryptBuffer(key, plain);
      fs.writeFileSync(file, sealed);
      assert.ok(openStored(key, file).readAll().equals(plain), 'round trip failed');

      const changed = Buffer.from(sealed); const at = r.int(4, changed.length - 1); changed[at] ^= 1 << r.int(0, 7);
      fs.writeFileSync(file, changed);
      assert.throws(() => openStored(key, file).readAll(), undefined, `changed byte ${at} of ${sealed.length} was not noticed`);

      const cut = r.int(4, sealed.length - 1);
      fs.writeFileSync(file, sealed.subarray(0, cut));
      assert.throws(() => openStored(key, file).readAll(), undefined, `file cut to ${cut} of ${sealed.length} bytes was not noticed`);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('1.49.1: a stored file cut at any point is refused, also 1 to 16 bytes into a chunk (found by fuzzing)', () => {
  const key = crypto.randomBytes(32);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-cut-'));
  const file = path.join(dir, 'f');
  const CHUNK = 65536, HEAD = 12, TAG = 16;
  try {
    for (const len of [CHUNK, CHUNK + 1, 2 * CHUNK, 2 * CHUNK + 5, 3 * CHUNK]) {
      const plain = crypto.randomBytes(len);
      const sealed = encryptBuffer(key, plain);
      fs.writeFileSync(file, sealed);
      assert.ok(openStored(key, file).readAll().equals(plain), 'round trip of ' + len);
      // every cut near a chunk's start and end, where the arithmetic is delicate
      const cuts = new Set();
      for (let k = 0; HEAD + k * (CHUNK + TAG) < sealed.length; k++) for (let d = -2; d <= TAG + 2; d++) cuts.add(HEAD + k * (CHUNK + TAG) + d);
      for (let d = 1; d <= TAG + 2; d++) cuts.add(sealed.length - d);
      for (const cut of cuts) {
        if (cut < 4 || cut >= sealed.length) continue;
        fs.writeFileSync(file, sealed.subarray(0, cut));
        assert.throws(() => openStored(key, file).readAll(), undefined, `a ${len}-byte file cut to ${cut} of ${sealed.length} bytes was not noticed`);
      }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('1.30.2: AES-GCM never accepts a shortened authentication tag (sealed values and stored files)', async () => {
  const sec = await import('../server/security.js');
  const master = crypto.randomBytes(32);
  const blob = sec.encrypt(master, 'files', Buffer.from('hello'));
  assert.equal(sec.decrypt(master, 'files', blob).toString(), 'hello');
  // Cut short anywhere inside the tag, or with the tag shortened to 4, 8 or 12 bytes and no data: always refused.
  for (let n = 3; n < 31; n++) assert.throws(() => sec.decrypt(master, 'files', blob.subarray(0, n)), undefined, `cut at ${n}`);
  for (const tagLen of [4, 8, 12]) {
    const short = Buffer.concat([blob.subarray(0, 15), blob.subarray(15, 15 + tagLen)]);
    assert.throws(() => sec.decrypt(master, 'files', short), undefined, `tag of ${tagLen} bytes`);
  }
  // Node itself: with authTagLength 16, a 4-byte tag is refused outright.
  const d = crypto.createDecipheriv('aes-256-gcm', crypto.randomBytes(32), crypto.randomBytes(12), { authTagLength: 16 });
  assert.throws(() => d.setAuthTag(Buffer.alloc(4)));
});
