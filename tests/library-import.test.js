// The school library's lookups and imports (1.33.0): ISBNs, catalogue answers merged in the school's order, covers
// ranked by size, and CSV, Excel and MARC files read with any column names. All catalogue answers here are made up.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normaliseIsbn, to10, lookupIsbn, imageSize, rankCovers } from '../server/library/isbn.js';
import { parseTable, parseXlsx, sniffFormat, readMarc, guessMapping, guessKind, parseDay, mapRows, marcRows } from '../server/library/transfer.js';
import { titleToRecord, writeIso2709, writeMarcXml } from '../server/library/marc.js';
import { buildXlsx, buildCsv, sheetNames } from '../server/xlsx.js';

test('1.33.0: library – ISBNs: 10 and 13 digits, hyphens, add-ons, check digits', () => {
  assert.equal(normaliseIsbn('0-306-40615-2'), '9780306406157');
  assert.equal(normaliseIsbn('978-0-306-40615-7'), '9780306406157');
  assert.equal(normaliseIsbn('978030640615751234'), '9780306406157', 'with a 5-digit add-on');
  assert.equal(normaliseIsbn('080442957x'), normaliseIsbn('080442957X'));
  assert.ok(normaliseIsbn('080442957X'));
  assert.equal(normaliseIsbn('0306406153'), null, 'wrong check digit');
  assert.equal(normaliseIsbn('9780306406158'), null);
  assert.equal(normaliseIsbn('12345'), null);
  assert.equal(normaliseIsbn('X306406152'), null);
  assert.equal(normaliseIsbn(null), null);
  assert.equal(to10('9780306406157'), '0306406152');
  assert.equal(to10(normaliseIsbn('080442957X')), '080442957X', 'check digit X');
  assert.equal(to10('9791234567896'), null, '979 numbers have no 10-digit form');
});

/** A fake web: each address answers with text, or throws when it is a function that throws. */
function web(pages) {
  const asked = [];
  const get = async (url, hosts) => {
    asked.push({ url, hosts });
    const key = Object.keys(pages).find((k) => url.startsWith(k));
    if (!key) throw new Error('not found');
    const v = pages[key];
    return Buffer.isBuffer(v) ? v : Buffer.from(typeof v === 'string' ? v : JSON.stringify(v));
  };
  return { get, asked };
}
const ISBN = '9780306406157';

test('1.33.0: library – a lookup merges the catalogues in order and keeps the longest description in the book\'s language', async () => {
  const marc = writeMarcXml([titleToRecord({ title: 'Le nid', author: 'Martin, Léa', isbn: ISBN, lang: 'fr', publisher: 'Éditions Exemple', year: 2024 })]);
  const w = web({
    [`https://openlibrary.org/api/books?bibkeys=ISBN:${ISBN}`]: { [`ISBN:${ISBN}`]: { title: 'The Nest', authors: [{ name: 'Lea Martin' }], publishers: [{ name: 'Example Press' }], publish_date: 'May 2021', number_of_pages: '32', subjects: [{ name: 'Birds' }], cover: { large: 'https://covers.openlibrary.org/b/id/1-L.jpg' } } },
    [`https://openlibrary.org/isbn/${ISBN}.json`]: { works: [{ key: '/works/OL123W' }] },
    'https://openlibrary.org/works/OL123W.json': { description: { value: 'A short <b>English</b> description of the book &amp; its birds.' } },
    'https://catalogue.bnf.fr/': marc,
    'https://www.googleapis.com/books/v1/volumes?q=': { items: [{ id: 'abcdef12', volumeInfo: { title: 'The Nest (Google)', language: 'en', pageCount: 40 }, saleInfo: { listPrice: { currencyCode: 'EUR', amount: 12.5 } } }] },
    'https://www.googleapis.com/books/v1/volumes/abcdef12': { volumeInfo: { title: 'The Nest', publisher: 'Google Publisher', categories: ['Juvenile Fiction'] } },
  });
  const r = await lookupIsbn(ISBN, ['openlibrary', 'bnf', 'nonsense', 'google'], w.get, { googleKey: 'K' });
  assert.equal(r.title, 'The Nest');
  assert.equal(r.origin.title, 'openlibrary');
  assert.equal(r.year, '2021');
  assert.equal(r.pages, 32);
  assert.equal(r.lang, 'fr', 'the first source that knows it');
  assert.equal(r.priceCents, 1250, 'Google\'s euro price');
  assert.deepEqual(r.from, ['openlibrary', 'bnf', 'google']);
  assert.match(r.summary, /English description of the book & its birds/);
  assert.deepEqual(r.covers, ['https://covers.openlibrary.org/b/id/1-L.jpg', `https://covers.openlibrary.org/b/isbn/${ISBN}-L.jpg?default=false`]);
  assert.ok(w.asked.some((a) => a.url.includes('&key=K')), 'the school\'s Google key');
  assert.ok(w.asked.every((a) => a.hosts.every((h) => !h.includes('/'))), 'only host names');

  assert.equal(await lookupIsbn(ISBN, ['openlibrary', 'google'], web({}).get), null, 'nobody knows it');
  const edDesc = web({
    [`https://openlibrary.org/api/books?bibkeys=ISBN:${ISBN}`]: { [`ISBN:${ISBN}`]: { title: 'Only OL' } },
    [`https://openlibrary.org/isbn/${ISBN}.json`]: { description: 'A description written on the edition itself, long enough.' },
  });
  const ol = await lookupIsbn(ISBN, ['openlibrary'], edDesc.get);
  assert.match(ol.summary, /written on the edition/);
  assert.equal(ol.pages, undefined);
});

test('1.33.0: library – the Library of Congress is asked again with the 10-digit number', async () => {
  const marc = writeMarcXml([titleToRecord({ title: 'Old Book', author: 'Writer, Old', isbn: '0306406152', year: 1990 })]);
  const w = web({ 'https://lx2.loc.gov/sru/lcdb?version=1.1&operation=searchRetrieve&query=bath.isbn%3D0306406152': marc, 'https://lx2.loc.gov/': '<searchRetrieveResponse/>' });
  const r = await lookupIsbn(ISBN, ['loc'], w.get);
  assert.equal(r.title, 'Old Book');
  assert.equal(w.asked.length, 2);
});

test('1.33.0: library – picture sizes and covers: the biggest real picture first, placeholders dropped', async () => {
  const png = (w, h, size = 2000) => { const b = Buffer.alloc(size); b[0] = 0x89; b[1] = 0x50; b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
  const webp = (kind) => {
    const b = Buffer.alloc(2000); b.write('RIFF', 0, 'ascii'); b.write('WEBP', 8, 'ascii'); b.write(kind, 12, 'ascii');
    if (kind === 'VP8X') { b.writeUIntLE(299, 24, 3); b.writeUIntLE(199, 27, 3); }
    if (kind === 'VP8 ') { b.writeUInt16LE(300, 26); b.writeUInt16LE(200, 28); }
    if (kind === 'VP8L') b.writeUInt32LE((299) | (199 << 14), 21);
    return b;
  };
  for (const k of ['VP8X', 'VP8 ', 'VP8L']) assert.deepEqual(imageSize(webp(k)), { w: 300, h: 200 }, k);
  assert.equal(imageSize(webp('ABCD')), null);
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0x00, 0xff, 0x01, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00]), Buffer.from([0xff, 0xc2, 0x00, 0x11, 0x08, 0x00, 0x64, 0x00, 0x50, 0x03]), Buffer.alloc(20)]);
  assert.deepEqual(imageSize(jpeg), { w: 80, h: 100 });
  assert.equal(imageSize(Buffer.alloc(10)), null);
  assert.equal(imageSize(null), null);
  const w = web({ 'https://a/': png(400, 600), 'https://b/': png(800, 1200), 'https://c/': png(1, 1), 'https://d/': png(400, 600, 100), 'https://f/': Buffer.alloc(3000) });
  const ranked = await rankCovers({ covers: ['https://a/', 'https://b/', 'https://c/', 'https://d/', 'https://e/', 'https://f/'], coverFrom: ['openlibrary', 'bnf'] }, w.get);
  assert.deepEqual(ranked.map((c) => [c.url, c.w, c.from]), [['https://b/', 800, 'bnf'], ['https://a/', 400, 'openlibrary']]);
  assert.deepEqual(await rankCovers({ covers: ['https://f/'] }, w.get), [{ url: 'https://f/', from: '', w: 0, h: 0 }], 'an unknown format of a real size is kept');
  assert.deepEqual(await rankCovers(null, w.get), []);
});

test('1.33.0: library – tables: separators, quotes, line ends, spreadsheet formulas made harmless', () => {
  assert.deepEqual(parseTable('﻿Title;Author\r\n"Le ""nid""";Martin\r\n\r\n;\r\n=SUM(A1);\'=cmd\n'), { head: ['Title', 'Author'], rows: [['Le "nid"', 'Martin'], ['=SUM(A1)', '=cmd']] });
  assert.deepEqual(parseTable('a\tb\n1\t2'), { head: ['a', 'b'], rows: [['1', '2']] });
  assert.deepEqual(parseTable('a,b\n"multi\nline",x\n3'), { head: ['a', 'b'], rows: [['multi\nline', 'x'], ['3', '']] });
  assert.deepEqual(parseTable(''), { head: [], rows: [] });
});

test('1.33.0: library – Excel files: shared and inline text, numbers, gaps between cells', () => {
  const buf = buildXlsx([{ name: 'Books', rows: [['ISBN', 'Title', 'Pages'], [ISBN, 'Fish & <Chips>', 32], ['', 'Gap', null]] }]);
  assert.deepEqual(parseXlsx(buf), { head: ['ISBN', 'Title', 'Pages'], rows: [[ISBN, 'Fish & <Chips>', '32'], ['', 'Gap', '']] });
  assert.equal(sniffFormat(buf), 'xlsx');
  assert.throws(() => parseXlsx(buildCsvZip()), /bad_xlsx/);
});
import { ZipWriter } from '../server/zip.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
function buildCsvZip() {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nb-x-')), 'a.zip');
  const z = new ZipWriter(f); z.add('readme.txt', 'no sheets here'); z.close();
  return fs.readFileSync(f);
}

test('1.33.0: library – a file\'s format from its content, and MARC read either way', () => {
  const rec = titleToRecord({ title: 'Le nid', author: 'Martin, Léa', isbn: ISBN, lang: 'fr' }, [{ barcode: 'NB1', location: 'Shelf A' }, { barcode: 'NB2' }]);
  const iso = writeIso2709([rec]);
  const xml = Buffer.from(writeMarcXml([rec]));
  assert.equal(sniffFormat(iso), 'marc');
  assert.equal(sniffFormat(xml), 'marcxml');
  assert.equal(sniffFormat(Buffer.from('title,author\n')), 'table');
  assert.equal(sniffFormat(Buffer.from('anything'), 'export.MRC'), 'marc');
  assert.equal(sniffFormat(Buffer.from('<html><p>not a catalogue</p></html>')), 'table');
  for (const r of [readMarc(iso, 'marc'), readMarc(xml, 'marcxml')]) {
    const rows = marcRows(r.records);
    assert.deepEqual(rows.map((x) => [x.title, x.barcode]), [['Le nid', 'NB1'], ['Le nid', 'NB2']]);
  }
  const noCopies = marcRows([titleToRecord({ title: 'Alone' }), titleToRecord({ author: 'No title' })]);
  assert.deepEqual(noCopies.map((x) => x.title), ['Alone']);
});

test('1.33.0: library – columns are guessed from their names, and the kind of file from its columns', () => {
  const head = ['Borrower name', 'Book barcode', 'Due date', 'Date issued', 'Class'];
  assert.equal(guessKind(head), 'loans');
  assert.equal(guessMapping(head, 'loans').due, 2);
  assert.equal(guessKind(['ISBN', 'Title', 'Author']), 'catalogue');
  assert.equal(guessKind(['Card number', 'Surname', 'Forename']), 'cards');
  assert.equal(guessKind(['Colour', 'Size']), 'catalogue', 'nothing recognised: a catalogue');
  assert.deepEqual(guessMapping(['Main title of book'], 'nonsense'), {});
  const m = guessMapping(['Prénom', 'NOM', 'Klasse'], 'cards');
  assert.deepEqual([m.firstName, m.lastName, m.className], [0, 1, 2], 'French and German column names');
  assert.deepEqual(mapRows({ rows: [['a', 'b']] }, { title: 1, author: -1, x: null }), [{ _row: 2, title: 'b' }]);
});

test('1.33.0: library – dates in the forms library systems export them', () => {
  assert.equal(parseDay('2026-12-07'), '2026-12-07');
  assert.equal(parseDay('07/12/2026'), '2026-12-07', 'day first');
  assert.equal(parseDay('7.12.26'), '2026-12-07');
  assert.equal(parseDay('46363'), '2026-12-07', 'an Excel day number');
  assert.equal(parseDay('7 Dec 2026'), '2026-12-07');
  assert.equal(parseDay('2026-13-01'), '');
  assert.equal(parseDay('31/12/1850'), '', 'before 1990');
  assert.equal(parseDay('soon'), '');
  assert.equal(parseDay(''), '');
});

test('1.33.0: spreadsheets – sheet names made valid and unique; CSV cells quoted and formulas disarmed', () => {
  assert.deepEqual(sheetNames(['Books', 'books', 'A/B:C*?', '', 'x'.repeat(40), 'x'.repeat(40)]),
    ['Books', 'books (2)', 'A B C', 'Sheet', 'x'.repeat(31), 'x'.repeat(27) + ' (2)']);
  assert.equal(buildCsv([['=1+1', 5, -3, 'a,b', 'say "hi"', null, '@x', 'line\nbreak']]).toString('utf8'),
    '﻿\'=1+1,5,-3,"a,b","say ""hi""",,\'@x,"line\nbreak"\r\n');
});
