// Project Gutenberg books for the reading shelf (server/books/gutenberg.js): character sets, the book's details,
// the story between the START and END lines, blocks, left-out sections, pages, pictures and ZIP files (1.33.0).
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  decodeHtml, readMeta, storyPart, toBlocks, dropSections, paginate, pictureUrl, imageSize, readZip, readZipAsync,
  htmlInZip, zipPath, sameTitle,
} from '../server/books/gutenberg.js';
import { ZipWriter } from '../server/zip.js';

test('1.33.0: books – text in the character set the page declares', () => {
  const latin = Buffer.concat([Buffer.from('<meta charset="iso-8859-1"><p>'), Buffer.from([0x63, 0x61, 0x66, 0xe9]), Buffer.from('</p>')]);
  assert.match(decodeHtml(latin), /café/);
  assert.match(decodeHtml(Buffer.from('<meta charset="utf-8"><p>café</p>')), /café/);
  assert.match(decodeHtml(Buffer.from('<meta charset="no-such-charset"><p>café</p>')), /café/, 'an unknown charset falls back to UTF-8');
  assert.match(decodeHtml(Buffer.from('<p>ohne Angabe: Größe</p>')), /Größe/);
});

test('1.33.0: books – title, author and language from meta tags, header lines or the title', () => {
  assert.deepEqual(readMeta('<meta name="dc.title" content="Le Petit Prince"><meta name="dc.creator" content="Saint-Exupéry"><meta name="dc.language" content="fr">'),
    { title: 'Le Petit Prince', author: 'Saint-Exupéry', lang: 'fr' });
  assert.deepEqual(readMeta('<pre>Title: Grimms Märchen\nAuthor: Brüder Grimm\nLanguage: German\n</pre>'), { title: 'Grimms Märchen', author: 'Brüder Grimm', lang: 'de' });
  assert.deepEqual(readMeta('<title>The Project Gutenberg eBook of Peter Pan, by J. M. Barrie</title><p>Language: English</p>'), { title: 'Peter Pan', author: '', lang: 'en' });
  assert.equal(readMeta('<meta name="dc.language" content="Italiano">').lang, 'it');
  assert.deepEqual(readMeta(''), { title: '', author: '', lang: '' });
});

test('1.33.0: books – only the story, between START and END, without the licence sections', () => {
  const book = '<body><p>header</p>*** START OF THE PROJECT GUTENBERG EBOOK X ***<p>Once upon a time.</p>*** END OF THE PROJECT GUTENBERG EBOOK X ***<p>licence</p>';
  assert.equal(storyPart(book).replace(/<[^>]+>/g, ''), 'Once upon a time.');
  assert.match(storyPart('<html><body class="x"><p>Just a story.</p></body>'), /Just a story/, 'no markers: from the body on');
  assert.doesNotMatch(storyPart('<body><p>story</p>*** END OF THIS PROJECT GUTENBERG EBOOK Y ***licence'), /licence/);
  assert.doesNotMatch(storyPart('<section class="pg-header">who made it</section><p>story</p>'), /who made it/);
});

test('1.33.0: books – blocks: headings, paragraphs, pictures and poems; page numbers and scripts left out', () => {
  const html = `<h2>Chapter <span class="pagenum">12</span>One</h2>
    <p>It was a <i>dark</i> &amp; stormy night.<a class="fnanchor" href="#f1">[1]</a></p>
    <p>[Illustration: a ship]</p><img src="images/ship.jpg" alt="[Illustration: A ship]"><img src="data:image/png;base64,AA" alt="x">
    <pre>Roses are red,
  violets are blue.</pre><script>var x = 1;</script><style>p{}</style><br/><p>— — —</p><p>Line one<br>line two</p>`;
  assert.deepEqual(toBlocks(html), [
    { type: 'h', level: 2, text: 'Chapter One' },
    { type: 'p', text: 'It was a dark & stormy night.' },
    { type: 'img', src: 'images/ship.jpg', alt: 'A ship' },
    { type: 'p', text: 'Roses are red,\nviolets are blue.' },
    { type: 'p', text: 'Line one\nline two' },
  ]);
  assert.deepEqual(toBlocks('</pre></script><p>unbalanced closing tags are harmless</p>'), [{ type: 'p', text: 'unbalanced closing tags are harmless' }]);
});

test('1.33.0: books – contents lists, notes and named chapters are left out, with everything under them', () => {
  const blocks = [
    { type: 'h', level: 2, text: 'Contents' }, { type: 'p', text: 'Chapter one\nChapter two' },
    { type: 'h', level: 2, text: 'Chapter One' }, { type: 'p', text: 'The story starts here and goes on for a while with many many words in it.' },
    { type: 'h', level: 2, text: 'Preface by the editor' }, { type: 'p', text: 'Left out.' }, { type: 'h', level: 3, text: 'A sub-part' }, { type: 'p', text: 'Also left out.' },
    { type: 'h', level: 2, text: "Transcriber's note" }, { type: 'p', text: 'Typos fixed.' },
    { type: 'h', level: 2, text: 'Chapter Two' }, { type: 'p', text: 'I 1\nII 5\nIII 9\nIV 12\nV 20\nVI 33' },
    { type: 'p', text: 'More story.' },
  ];
  const kept = dropSections(blocks, ['preface']).map((b) => b.text);
  assert.deepEqual(kept, ['Chapter One', 'The story starts here and goes on for a while with many many words in it.', 'Chapter Two', 'More story.']);
  assert.equal(dropSections(blocks, null).length, kept.length + 4, 'no names: only lists and notes go');
});

test('1.33.0: books – pages fit the age group; a picture starts a page; long paragraphs split at sentence ends', () => {
  const words = (n) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
  const blocks = [
    { type: 'h', level: 1, text: 'One' }, { type: 'h', level: 2, text: 'Part A' },
    { type: 'p', text: words(30) }, { type: 'p', text: words(30) },
    { type: 'img', src: 'a.jpg', alt: 'A' }, { type: 'img', src: 'b.jpg', alt: 'B' }, { type: 'p', text: words(10) },
    { type: 'p', text: Array.from({ length: 12 }, () => words(9) + '.').join(' ') },
  ];
  const pages = paginate(blocks, { age: '5-6' });
  assert.ok(pages[0].text.startsWith('# One\n\n# Part A'), 'headings stay together');
  assert.ok(pages.some((p) => p.image?.src === 'a.jpg' && !p.text), 'a picture with nothing after it gets its own page');
  assert.ok(pages.some((p) => p.image?.src === 'b.jpg' && p.text.startsWith('w0')), 'words after a picture go with it');
  assert.ok(pages.every((p) => (p.text.match(/\S+/g) || []).length <= 45 * 1.6 + 10));
  assert.equal(paginate(blocks, { maxPages: 1 }).length, 1);
  assert.ok(paginate(blocks, { age: 'unknown' }).length >= 1, 'unknown age: the default page size');
  assert.deepEqual(paginate([]), []);
});

test('1.33.0: books – pictures only from the book\'s own folder on Project Gutenberg', () => {
  assert.equal(pictureUrl('images/a.jpg', 1234), 'https://www.gutenberg.org/cache/epub/1234/images/a.jpg');
  assert.equal(pictureUrl('https://www.gutenberg.org/files/1234/1234-h/images/b.png', 1234), 'https://www.gutenberg.org/files/1234/1234-h/images/b.png');
  assert.equal(pictureUrl('https://evil.example/a.jpg', 1234), null);
  assert.equal(pictureUrl('http://www.gutenberg.org/cache/epub/1234/a.jpg', 1234), null);
  assert.equal(pictureUrl('/cache/epub/999/a.jpg', 1234), null, 'another book');
  assert.equal(pictureUrl('images/a.svg', 1234), null);
  assert.equal(pictureUrl('http://[bad', 1234), null);
});

test('1.33.0: books – picture sizes of PNG, GIF and JPEG', () => {
  const png = Buffer.alloc(26); png.write('\x89PNG', 0, 'latin1'); png.writeUInt32BE(300, 16); png.writeUInt32BE(200, 20);
  assert.deepEqual(imageSize(png), { w: 300, h: 200 });
  const gif = Buffer.alloc(12); gif.write('GIF89a', 0, 'latin1'); gif.writeUInt16LE(40, 6); gif.writeUInt16LE(30, 8);
  assert.deepEqual(imageSize(gif), { w: 40, h: 30 });
  const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x04, 0x00, 0x00]);
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0x2c, 0x01, 0x90, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0x00, 0xff, 0xd0]), app0, sof]);
  assert.deepEqual(imageSize(jpeg), { w: 400, h: 300 });
  assert.equal(imageSize(Buffer.from([0xff, 0xd8, 0xff, 0xd9, 0, 0, 0, 0, 0, 0, 0, 0])), null, 'no frame header');
  assert.equal(imageSize(Buffer.from('plain text, not a picture')), null);
});

test('1.33.0: books – ZIP files: stored and deflated, folders skipped, limits and broken files refused', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-zip-'));
  const file = path.join(dir, 'b.zip');
  const z = new ZipWriter(file);
  z.add('book/', Buffer.alloc(0), { compress: false });
  z.add('book/index.html', Buffer.from('<h1>Title</h1>' + '<p>story</p>'.repeat(100)), { compress: true });
  z.add('book/images/a.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xd9]), { compress: false });
  z.add('__MACOSX/._index.html', Buffer.from('<p>junk</p>'), { compress: false });
  z.close();
  const buf = fs.readFileSync(file);
  for (const files of [readZip(buf), await readZipAsync(buf)]) {
    assert.deepEqual([...files.keys()].sort(), ['__MACOSX/._index.html', 'book/images/a.jpg', 'book/index.html']);
    assert.match(files.get('book/index.html').toString(), /story/);
    assert.deepEqual(htmlInZip(files), { name: 'book/index.html', dir: 'book/' });
  }
  for (const read of [readZip, readZipAsync]) {
    await assert.rejects(async () => read(Buffer.from('not a zip file at all, just text that is long enough')), /not_zip/);
    await assert.rejects(async () => read(buf, { maxFiles: 1 }), /zip_too_many_files/);
    await assert.rejects(async () => read(buf, { maxBytes: 10 }), /zip_too_large/);
    const broken = Buffer.from(buf); broken.writeUInt32LE(0, buf.readUInt32LE(buf.length - 6)); // the central directory's first entry
    await assert.rejects(async () => read(broken), /bad_zip/);
  }
  assert.equal(htmlInZip(new Map([['a.jpg', Buffer.alloc(1)]])), null);
  assert.deepEqual(htmlInZip(new Map([['index.htm', Buffer.alloc(3)]])), { name: 'index.htm', dir: '' });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('1.33.0: books – picture paths inside a ZIP never leave it', () => {
  assert.equal(zipPath('book/', 'images/a%20b.jpg?x=1#top'), 'book/images/a b.jpg');
  assert.equal(zipPath('book/html/', '../images/a.jpg'), 'book/images/a.jpg');
  assert.equal(zipPath('', '../a.jpg'), null);
  assert.equal(zipPath('book/', '/etc/passwd'), null);
  assert.equal(zipPath('book/', 'https://x.example/a.jpg'), null);
  assert.equal(zipPath('', './a%zz.jpg'), 'a%zz.jpg', 'bad escapes are kept as written');
});

test('1.33.0: books – a loose title match finds the right book and refuses another', () => {
  assert.equal(sameTitle('The Adventures of Tom Sawyer', 'Adventures of Tom Sawyer, The'), true);
  assert.equal(sameTitle('Le Petit Prince', 'Petit prince'), true);
  assert.equal(sameTitle('Alice’s Adventures in Wonderland', 'Alice in Wonderland'), true);
  assert.equal(sameTitle('Peter Pan', 'Moby Dick'), false);
  assert.equal(sameTitle('', 'Peter Pan'), false);
  assert.equal(sameTitle('The', 'A'), false, 'only little words: nothing to compare');
});
