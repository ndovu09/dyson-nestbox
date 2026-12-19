// The QR engine (1.41.0: versions 1–40, four error-correction levels) and the rules of the QR code maker: what goes
// into Wi-Fi, contact and e-mail codes, many codes from a list, colour checks, thermal labels and A4 sticker sheets.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { qrEncode, encodeQr, byteCapacity, maxBytes, byteLength, qrSvgString, qrPath, QR_LEVELS } from '../web/js/qr.js';
import { wifiText, vcardText, mailtoText, linkFix, parseList, LIST_MAX, contrast, colourProblems, thermalPlan, SHEETS, A4, cleanSheet, sheetPages, labelLayout } from '../web/js/qrcontent.js';

const hash = (m) => crypto.createHash('sha256').update(m.map((r) => Array.from(r, (v) => (v ? 1 : 0)).join('')).join('\n')).digest('hex').slice(0, 16);

test('1.41.0: the new engine draws the codes the app already printed exactly as before', () => {
  // made by the engine of 1.40.0 (versions 1–10, level M): class codes, letters and labels already on paper stay valid
  const before = {
    A: [21, 'bc9009ae87ca68f1'], 'https://dyson-nestbox.fr/': [25, '02c86de11eed1d7b'], 'https://dyson-nestbox.fr/#/invite/ABCDEFGHJKMNPQRS': [33, 'a1ecd09950354f0e'],
    'Lëtzebuerg – école fondamentale ✓ 日本': [33, '808fd9fcb7c66dc2'], ['x'.repeat(100)]: [41, '898a791db8daf879'],
    'https://nestbox.school-a.example/#/risks/black__amp__decker_corded_jigsaw_729': [37, 'e18d7ce354112a76'], ['y'.repeat(213)]: [57, '3bb4dc258df63cd7'],
  };
  for (const [text, [size, h]] of Object.entries(before)) {
    const m = encodeQr(text);
    assert.equal(m.length, size, text.slice(0, 30));
    assert.equal(hash(m), h, text.slice(0, 30));
    assert.equal(typeof m[0][0], 'boolean', 'still a matrix of true and false');
  }
  // what the old engine refused (214 bytes and more) is now simply a bigger code
  assert.equal(qrEncode('z'.repeat(214)).version, 11);
  assert.equal(encodeQr('z'.repeat(2331)).length, 177);
  assert.throws(() => encodeQr('z'.repeat(2332)), /too long/);
});

test('1.41.0: every version and level has the right size, capacity, finder patterns and format information', () => {
  assert.deepEqual(QR_LEVELS, ['L', 'M', 'Q', 'H']);
  // capacities in bytes from the QR Code specification (ISO/IEC 18004, table 7)
  assert.deepEqual(['L', 'M', 'Q', 'H'].map((l) => byteCapacity(1, l)), [17, 14, 11, 7]);
  assert.deepEqual(['L', 'M', 'Q', 'H'].map((l) => byteCapacity(10, l)), [271, 213, 151, 119]);
  assert.deepEqual(['L', 'M', 'Q', 'H'].map((l) => byteCapacity(27, l)), [1465, 1125, 805, 625]);
  assert.deepEqual(['L', 'M', 'Q', 'H'].map((l) => maxBytes(l)), [2953, 2331, 1663, 1273]);
  assert.equal(byteLength('é✓日'), 8, 'the length that counts is in UTF-8 bytes');
  const FORMAT = { L: 1, M: 0, Q: 3, H: 2 };
  for (const ecl of QR_LEVELS) {
    for (let v = 1; v <= 40; v++) {
      const text = 'k'.repeat(byteCapacity(v, ecl)); // exactly full
      const q = qrEncode(text, { ecl });
      assert.deepEqual([q.version, q.size, q.ecl, q.bytes, q.capacity], [v, 17 + 4 * v, ecl, text.length, text.length], `${ecl}${v}`);
      const m = q.modules;
      // three finder patterns: a dark 7 × 7 ring, a light ring, a dark 3 × 3 centre
      for (const [ox, oy] of [[0, 0], [q.size - 7, 0], [0, q.size - 7]]) {
        for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
          const d = Math.max(Math.abs(x - 3), Math.abs(y - 3));
          assert.equal(m[oy + y][ox + x], d === 2 ? 0 : 1, `${ecl}${v} finder at ${ox},${oy}`);
        }
      }
      assert.equal(m[q.size - 8][8], 1, 'the dark module');
      for (let i = 8; i < q.size - 8; i++) assert.equal(m[6][i], i % 2 === 0 ? 1 : 0, 'timing pattern');
      // the 15 format bits beside the top-left finder, unmasked, give the level and the mask that was chosen
      let bits = 0;
      const at = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
      at.forEach(([x, y], i) => { bits |= m[y][x] << i; });
      const data = (bits ^ 0x5412) >>> 10;
      assert.deepEqual([data >>> 3, data & 7], [FORMAT[ecl], q.mask], `${ecl}${v} format information`);
      if (v + 1 <= 40) assert.equal(qrEncode(text + 'k', { ecl }).version, v + 1, 'one byte more needs the next version');
    }
  }
  // a higher level is used only when asked, and only when it costs no size
  assert.equal(qrEncode('hello', { ecl: 'L' }).ecl, 'L');
  assert.equal(qrEncode('hello', { ecl: 'L', boost: true }).ecl, 'H');
  assert.equal(qrEncode('hello', { ecl: 'L', boost: true }).version, 1);
  assert.equal(qrEncode('hello', { ecl: 'nonsense' }).ecl, 'M');
  assert.equal(qrEncode('').version, 1);
});

test('1.41.0: the SVG of a code – one rectangle per run, colours checked, text never markup', () => {
  const q = qrEncode('https://dyson-nestbox.fr/');
  const d = qrPath(q.modules, 4);
  let dark = 0; for (const row of q.modules) for (const v of row) dark += v;
  const drawn = [...d.matchAll(/h(\d+)v1/g)].reduce((n, x) => n + Number(x[1]), 0);
  assert.equal(drawn, dark, 'every dark module is drawn once');
  assert.match(d, /^M4 4h7v1h-7z/, 'the top-left finder starts after the quiet zone');
  const svg = qrSvgString('A', { dark: '#123456', light: '#fefefe', size: 300, title: 'Wi-Fi <guest> & "staff"' });
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 29 29" width="300" height="300"/);
  assert.match(svg, /<title>Wi-Fi &lt;guest&gt; &amp; &quot;staff&quot;<\/title>/);
  assert.match(svg, /fill="#fefefe"\/><path d="[^"]+" fill="#123456"\/><\/svg>$/);
  const odd = qrSvgString('A', { dark: 'red" onload="x', light: 'url(#a)' });
  assert.match(odd, /fill="#ffffff"\/><path d="[^"]+" fill="#000000"/, 'anything but #rrggbb falls back to black on white');
  assert.doesNotMatch(odd, /onload|url\(/);
  // the engine makes its codes on the device: no network, no storage, nothing run from text
  const src = fs.readFileSync(new URL('../web/js/qr.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../web/js/qrcontent.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|localStorage|eval\(|new Function|import\(/);
});

test('1.41.0: Wi-Fi, contact and e-mail codes, and the missing https://', () => {
  assert.equal(wifiText({ ssid: 'School Guest', password: 'p4ss', security: 'WPA' }), 'WIFI:T:WPA;S:School Guest;P:p4ss;;');
  assert.equal(wifiText({ ssid: 'A;B,C:D\\E"F', password: 'x;y', security: 'WPA' }), 'WIFI:T:WPA;S:A\\;B\\,C\\:D\\\\E\\"F;P:x\\;y;;', 'the five special characters are escaped');
  assert.equal(wifiText({ ssid: 'Open', password: 'ignored', security: 'nopass' }), 'WIFI:T:nopass;S:Open;;', 'an open network has no password field');
  assert.equal(wifiText({ ssid: 'Hidden', password: 'p', security: 'WEP', hidden: true }), 'WIFI:T:WEP;S:Hidden;P:p;H:true;;');
  assert.equal(wifiText({ ssid: 'X', password: 'p', security: 'made up' }), 'WIFI:T:WPA;S:X;P:p;;');
  assert.equal(wifiText({ ssid: '  ', password: 'p' }), '');

  const card = vcardText({ first: 'Anne', last: 'Muller, PhD', org: 'École A; Luxembourg', title: 'Head teacher', phone: '+352 12 34 56', email: 'anne@ecole-a.lu', url: 'https://ecole-a.lu' });
  assert.deepEqual(card.split('\r\n'), ['BEGIN:VCARD', 'VERSION:3.0', 'N:Muller\\, PhD;Anne;;;', 'FN:Anne Muller\\, PhD', 'ORG:École A\\; Luxembourg', 'TITLE:Head teacher', 'TEL;TYPE=VOICE:+352 12 34 56', 'EMAIL;TYPE=INTERNET:anne@ecole-a.lu', 'URL:https://ecole-a.lu', 'END:VCARD']);
  assert.match(vcardText({ org: 'School office' }), /\r\nN:;;;;\r\nFN:School office\r\n/, 'N and FN are always there');
  assert.doesNotMatch(vcardText({ first: 'A\r\nEND:VCARD\r\nBEGIN:VCARD', last: 'B' }), /\r\nEND:VCARD\r\nBEGIN/, 'a line break typed into a field cannot start a second card');
  assert.equal(vcardText({ title: 'only a title' }), '');

  assert.equal(mailtoText({ to: 'office@ecole-a.lu', subject: 'Absence: Mia & Tom', body: 'Hello,\nMia is ill.' }), 'mailto:office@ecole-a.lu?subject=Absence%3A%20Mia%20%26%20Tom&body=Hello%2C%0AMia%20is%20ill.');
  assert.equal(mailtoText({ to: 'office@ecole-a.lu' }), 'mailto:office@ecole-a.lu');
  assert.equal(mailtoText({}), '');

  assert.equal(linkFix('ecole-a.lu/menu'), 'https://ecole-a.lu/menu');
  assert.equal(linkFix('www.example.org'), 'https://www.example.org');
  for (const fine of ['https://ecole-a.lu', 'mailto:a@b.lu', 'Room 12', 'tel:113', '', 'WIFI:T:WPA;S:x;;']) assert.equal(linkFix(fine), '', fine);
});

test('1.41.0: many codes from a list – labels, separators, the pattern, and the limit', () => {
  const r = parseList('Room 12 ; https://ecole-a.lu/rooms/12\nLibrary\thttps://ecole-a.lu/library\nGym | https://ecole-a.lu/gym\n\n# a comment\nWorkshop\n  Hall ;  ', 'https://ecole-a.lu/r/{n}?name={label}');
  assert.deepEqual(r.items, [
    { label: 'Room 12', content: 'https://ecole-a.lu/rooms/12' }, { label: 'Library', content: 'https://ecole-a.lu/library' }, { label: 'Gym', content: 'https://ecole-a.lu/gym' },
    { label: 'Workshop', content: 'https://ecole-a.lu/r/4?name=Workshop' }, { label: 'Hall', content: 'https://ecole-a.lu/r/5?name=Hall' },
  ]);
  assert.deepEqual(parseList('Mia M.\nTom T.').items, [{ label: 'Mia M.', content: 'Mia M.' }, { label: 'Tom T.', content: 'Tom T.' }], 'without a pattern the code holds the label');
  assert.deepEqual(parseList('a;b;c').items, [{ label: 'a', content: 'b;c' }], 'only the first separator splits, so a text may hold semicolons');
  assert.deepEqual(parseList('https://ecole-a.lu/a|b').items[0].label, 'https://ecole-a.lu/a|b', 'a bar inside an address is not a separator');
  const big = parseList(Array.from({ length: LIST_MAX + 7 }, (_, i) => `Item ${i + 1}`).join('\n'));
  assert.deepEqual([big.items.length, big.tooMany], [LIST_MAX, 7]);
  assert.deepEqual(parseList('').items, []);
});

test('1.41.0: colours that scanners cannot read are caught; thermal labels use whole printer dots', () => {
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
  assert.equal(contrast('#777777', '#777777'), 1);
  assert.deepEqual(colourProblems('#000000', '#ffffff'), []);
  assert.deepEqual(colourProblems('#5c3219', '#fff8ee'), [], 'the school’s brown on cream is fine');
  assert.deepEqual(colourProblems('#ffffff', '#000000'), ['inverted']);
  assert.deepEqual(colourProblems('#ffd966', '#ffffff'), ['low_contrast']);
  assert.deepEqual(colourProblems('#eeeeee', '#cccccc'), ['inverted', 'low_contrast']);
  assert.deepEqual(colourProblems('red', '#ffffff'), ['low_contrast'], 'not a colour: treated as unreadable');

  // a 48 mm label on a 203 dpi printer is 384 dots wide; a version 2 code with its margin is 33 modules: 11 dots each
  assert.deepEqual(thermalPlan(33, 203, 48), { dpi: 203, mm: 48, labelPx: 384, dots: 11, codePx: 363, codeMm: 45.4, ok: true });
  assert.deepEqual([thermalPlan(33, 300, 48).labelPx, thermalPlan(33, 300, 48).dots], [567, 17]);
  const dense = thermalPlan(185, 203, 48); // version 40
  assert.deepEqual([dense.dots, dense.ok], [2, false], 'under 3 dots a module the label is refused');
  assert.equal(thermalPlan(33, 999, 48).dpi, 203);
  assert.deepEqual([thermalPlan(33, 203, 5).mm, thermalPlan(33, 203, 500).mm], [15, 120]);
});

test('1.41.0: sticker sheets fit A4 exactly, fill row by row, start part-way and nudge', () => {
  for (const s of SHEETS) {
    const width = 2 * s.left + s.cols * s.w + (s.cols - 1) * s.gapX;
    const height = 2 * s.top + s.rows * s.h + (s.rows - 1) * s.gapY;
    assert.ok(Math.abs(width - A4.w) < 0.05 && Math.abs(height - A4.h) < 0.05, `sheet ${s.id}: ${width} × ${height}`);
    assert.ok(cleanSheet(s), `sheet ${s.id} fits`);
  }
  assert.deepEqual(SHEETS.map((s) => [s.id, s.cols * s.rows]), [['21', 21], ['24', 24], ['14', 14], ['8', 8], ['65', 65], ['cut', 12]]);
  const s21 = SHEETS[0];
  const pages = sheetPages(s21, 23);
  assert.deepEqual(pages.map((p) => p.length), [21, 2]);
  assert.deepEqual(pages[0][0], { n: 0, x: 7.2, y: 15.15, w: 63.5, h: 38.1 });
  assert.deepEqual([pages[0][1].x, pages[0][3].x, pages[0][3].y], [73.25, 7.2, 53.25], 'left to right, then the next row');
  assert.deepEqual([pages[0][20].x, pages[0][20].y], [139.3, 243.75], 'the last sticker of the sheet');
  assert.deepEqual([pages[1][0].n, pages[1][0].x, pages[1][0].y], [21, 7.2, 15.15]);
  // a sheet with four stickers already used
  const part = sheetPages(s21, 20, { startAt: 5 });
  assert.deepEqual([part.map((p) => p.length), part[0][0].x, part[0][0].y], [[17, 3], 73.25, 53.25]);
  assert.equal(sheetPages(s21, 3, { startAt: 999 })[0][0].y, 243.75, 'never past the last sticker');
  // a printer that prints 1 mm low and half a millimetre to the left
  assert.deepEqual([sheetPages(s21, 1, { nudgeX: -0.5, nudgeY: 1 })[0][0].x, sheetPages(s21, 1, { nudgeX: -0.5, nudgeY: 1 })[0][0].y], [6.7, 16.15]);
  assert.equal(sheetPages(s21, 1, { nudgeX: 400 })[0][0].x, 17.2, 'a nudge is at most 10 mm');
  assert.deepEqual(sheetPages(s21, 0), []);
  // a sheet typed in by hand
  assert.deepEqual(cleanSheet({ cols: 4, rows: 10, w: 48.5, h: 25.4, left: 8, top: 21.5, gapX: 0, gapY: 0 }), { id: 'custom', cols: 4, rows: 10, w: 48.5, h: 25.4, left: 8, top: 21.5, gapX: 0, gapY: 0, outline: false });
  assert.equal(cleanSheet({ cols: 4, rows: 10, w: 60, h: 25.4, left: 8, top: 21.5 }), null, 'four labels of 60 mm do not fit across A4');
  assert.equal(cleanSheet({ cols: 'x', rows: null }).cols, 3, 'nonsense falls back to a usable sheet');
  // the code sits beside the text on a wide label and above it on a square one, and always inside the label
  const wide = labelLayout(63.5, 38.1);
  assert.deepEqual([wide.side, wide.code < 38.1, wide.code + wide.text + 3 * wide.pad <= 63.5 + 0.01], [true, true, true]);
  const square = labelLayout(60, 60);
  assert.deepEqual([square.side, square.code + square.text + 2 * square.pad <= 60.01], [false, true]);
  const small = labelLayout(38.1, 21.2);
  assert.ok(small.side && small.code >= 15, 'a 17 mm code still fits the smallest label');
  assert.equal(labelLayout(38.1, 21.2, false).text, 0);
});
