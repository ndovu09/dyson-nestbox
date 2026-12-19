// African Storybook books in English (1.43.0): the list that ships with Dyson-Nestbox, reading a story file, the
// credits, and bringing a book in – every file checked against the list, and a picture on every page.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { loadConfig } from '../server/config.js';
import { createApp } from '../server/app.js';
import { sha256, randomToken } from '../server/security.js';
import { ASB, readList, pagesFrom, creditsOf, ageOf, textUrl, imageUrl, ASB_HOSTS, sha256 as fileHash } from '../server/books/asb.js';

const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const hex = (c) => c.repeat(64);

test('1.43.0: the African Storybook list that ships with Dyson-Nestbox', () => {
  assert.equal(ASB.books.length, 227, 'every entry of server/books/african-storybook.json passes the checks');
  const file = JSON.parse(fs.readFileSync(new URL('../server/books/african-storybook.json', import.meta.url), 'utf8'));
  assert.equal(file.books.length, ASB.books.length, 'no entry was left out by readList');
  assert.equal(ASB.text.repo, 'global-asp/asp-source');
  assert.equal(ASB.images.repo, 'global-asp/asp-imagebank');
  assert.match(ASB.text.commit, /^[0-9a-f]{40}$/, 'a fixed commit, so the files cannot change under the list');
  assert.match(ASB.images.commit, /^[0-9a-f]{40}$/);
  assert.equal(new Set(ASB.books.map((b) => b.id)).size, ASB.books.length);
  for (const b of ASB.books) {
    assert.equal(b.licence, 'CC BY 4.0', b.id);
    assert.equal(b.images.length, b.pages + 1, `${b.id}: the cover and one picture for every page`);
    assert.ok(b.pages >= 1 && b.text && b.pictures, `${b.id}: has pages and names the people who made it`);
    assert.ok([1, 2, 3, 4].includes(b.level));
    assert.ok(textUrl(ASB, b).startsWith(`https://raw.githubusercontent.com/global-asp/asp-source/${ASB.text.commit}/en/${b.id}_`));
    for (const [f] of b.images) assert.match(imageUrl(ASB, b, f), new RegExp(`^https://raw\\.githubusercontent\\.com/global-asp/asp-imagebank/${ASB.images.commit}/medium/${b.id}/\\d+\\.jpg$`));
  }
  assert.ok(ASB.books.some((b) => b.title === 'A very tall man' && b.pages === 11 && b.level === 1));
  assert.deepEqual(ASB_HOSTS, ['raw.githubusercontent.com']);
});

test('1.43.0: a list that does not look right opens no other address', () => {
  const ok = { text: { repo: 'global-asp/asp-source', commit: 'a'.repeat(40), path: 'en/' }, images: { repo: 'global-asp/asp-imagebank', commit: 'b'.repeat(40), path: 'medium/' } };
  const book = { id: '0001', file: '0001_a-very-tall-man.md', sha256: hex('c'), title: 'A very tall man', text: 'A', pictures: 'B', licence: 'CC BY 4.0', level: 1, pages: 1, images: [['01.jpg', hex('d')], ['02.jpg', hex('e')]] };
  assert.equal(readList({ ...ok, books: [book] }).books.length, 1);
  for (const bad of [{ file: '../../etc/passwd.md' }, { file: '0002_x.md' }, { sha256: 'x' }, { licence: 'CC BY-NC 4.0' }, { level: 9 }, { pages: 2 }, { images: [['01.jpg', hex('d')], ['../02.jpg', hex('e')]] },
    { images: [['01.jpg', hex('d')]], pages: 0 }, { title: '' }, { id: '1' }]) {
    assert.equal(readList({ ...ok, books: [{ ...book, ...bad }] }).books.length, 0, JSON.stringify(bad));
  }
  assert.equal(readList({ ...ok, books: [book, book] }).books.length, 1, 'an id only once');
  assert.deepEqual(readList({ ...ok, text: { ...ok.text, commit: 'main' }, books: [book] }).books, [], 'a branch name is not a fixed commit');
  assert.deepEqual(readList({ ...ok, images: { ...ok.images, repo: 'evil/../x' }, books: [book] }).books, []);
  assert.deepEqual(readList(null).books, []);
});

test('1.43.0: reading a story file, the credits and the age band', () => {
  const md = '# Anansi and Turtle\n\n##\nOne day, Anansi the spider picked\nsome yams from his garden.\nThey were extra beautiful.\n\n##\n"Oh, no!"\nthought Anansi. "Who can that be?"\nBut he opened the door.\n\n##\n* License: [CC-BY]\n* Text: Ghanaian folktale\n';
  assert.deepEqual(pagesFrom(md), ['One day, Anansi the spider picked some yams from his garden.\nThey were extra beautiful.', '"Oh, no!" thought Anansi. "Who can that be?"\nBut he opened the door.']);
  assert.deepEqual(pagesFrom('# T\r\n\r\n##\r\nA b.\r\nC d.\r\n\r\n##\r\n* x'), ['A b.\nC d.']);
  assert.deepEqual(pagesFrom('no pages here'), []);
  const c = creditsOf({ id: '0005', text: 'Ghanaian folktale', pictures: 'Wiehan de Jager', translation: '', adaptation: 'Jane Doe' });
  for (const part of ['Text: Ghanaian folktale', 'Pictures: Wiehan de Jager', 'Adaptation: Jane Doe', 'africanstorybook.org', 'Saide', 'CC BY 4.0', 'creativecommons.org/licenses/by/4.0', 'story 0005']) assert.ok(c.includes(part), part);
  assert.ok(!c.includes('Translation:'), 'an empty name is left out');
  assert.deepEqual([1, 2, 3, 4].map(ageOf), ['5-6', '5-6', '7-8', '9-10']);
  // The real first story, as the list describes it
  const tall = ASB.books.find((b) => b.id === '0001');
  assert.equal(tall.images.length, 12);
});

function png(w, h, seed) {
  const row = w * 3 + 1, raw = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * row + 1 + x * 3; raw[o] = (x * seed) & 255; raw[o + 1] = (y * 3) & 255; raw[o + 2] = seed; }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('1.43.0: bringing in an African Storybook book – checked files, a picture on every page, credits, for any country', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-asb-'));
  dirs.push(dataDir);
  const app = createApp(loadConfig({ dataDir, baseUrl: 'https://nestbox.school-a.example', jobsEnabled: false, demoEnabled: false, starterBooksSha256: '' }));
  app.db.meta('setup_token_hash', sha256('setup-secret-asb'));
  const server = http.createServer(app.handle);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const call = async (token, method, url, body) => {
      const res = await fetch(base + url, { method, headers: { 'X-Nestbox': '1', 'Content-Type': 'application/json', ...(token ? { Cookie: `nb_session=${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await res.text();
      let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
      return { status: res.status, json, text };
    };
    const setup = await call(null, 'POST', '/api/setup', { setupToken: 'setup-secret-asb', schoolName: 'Lower Basic School', firstName: 'Ada', lastName: 'Admin', email: 'ada@school.example', password: 'long enough password', lang: 'en', operator: 'School' });
    assert.equal(setup.status, 200, setup.text);
    const db = app.db;
    db.run("UPDATE schools SET country = 'GM'"); // a Gambian school: the books do not depend on the country
    const session = (id, two = 0) => { const t = randomToken(32); db.run("INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,'full',?,600,?)", sha256(t), id, new Date(Date.now() + 864e5).toISOString(), two); return t; };
    const adminId = db.get("SELECT id FROM users WHERE email = 'ada@school.example'").id;
    db.run("UPDATE users SET totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", adminId);
    const tom = db.insert("INSERT INTO users(school_id, role, first_name, last_name, email, status, password_hash) VALUES (1,'teacher','Tom','T','tom@school.example','active','x')");
    const mia = db.insert("INSERT INTO users(school_id, role, first_name, last_name, status, password_hash) VALUES (1,'pupil','Mia','J','active','x')");
    const t = { admin: session(adminId, 1), teacher: session(tom), pupil: session(mia) };

    // A list of our own, with files we serve from here: two stories, the second with a picture that does not match.
    const md = '# The little goat\n\n##\nA little goat ran\nup the hill.\n\n##\nShe saw the sea.\nThe end.\n\n##\n* License: [CC-BY]\n';
    const pics = [png(80, 80, 1), png(80, 80, 2), png(80, 80, 3)];
    const commit = (c) => c.repeat(40);
    const list = readList({
      text: { repo: 'global-asp/asp-source', commit: commit('1'), path: 'en/' }, images: { repo: 'global-asp/asp-imagebank', commit: commit('2'), path: 'medium/' },
      books: [
        { id: '9001', file: '9001_the-little-goat.md', sha256: fileHash(Buffer.from(md)), title: 'The little goat', text: 'Amina Writer', pictures: 'Kofi Painter', licence: 'CC BY 4.0', level: 1, pages: 2,
          images: pics.map((p, i) => [`0${i + 1}.jpg`, fileHash(p)]) },
        { id: '9002', file: '9002_the-little-goat.md', sha256: fileHash(Buffer.from(md)), title: 'Changed on the way', text: 'A', pictures: 'B', licence: 'CC BY 4.0', level: 3, pages: 2,
          images: pics.map((p, i) => [`0${i + 1}.jpg`, i === 2 ? '0'.repeat(64) : fileHash(p)]) },
      ],
    });
    assert.equal(list.books.length, 2);
    app.asbList = list;
    const asked = [];
    let offline = false;
    app.fetchUrl = async (url, max, hosts) => {
      asked.push(url);
      assert.deepEqual(hosts, ['raw.githubusercontent.com'], 'only GitHub’s file host');
      if (offline) throw Object.assign(new Error('offline'), { code: 'import_failed_network' });
      const u = new URL(url);
      assert.equal(u.hostname, 'raw.githubusercontent.com');
      if (u.pathname.endsWith('.md')) return Buffer.from(md);
      const m = u.pathname.match(/\/(\d+)\.jpg$/);
      return pics[Number(m[1]) - 1];
    };

    // Who may see the list and bring books in
    assert.equal((await call(t.pupil, 'GET', '/api/books/african')).status, 403);
    const cat = (await call(t.teacher, 'GET', '/api/books/african')).json;
    assert.deepEqual(cat.books.map((b) => [b.id, b.level, b.age, b.pages, b.bookId]), [['9001', 1, '5-6', 2, null], ['9002', 3, '7-8', 2, null]]);
    assert.equal((await call(t.teacher, 'POST', '/api/books/african/import', { id: '0000' })).json.error, 'asb_not_in_list');
    assert.equal((await call(t.pupil, 'POST', '/api/books/african/import', { id: '9001' })).status, 403);

    // A good book: every page gets its picture, the first picture is the cover, the credits name everyone
    const started = (await call(t.teacher, 'POST', '/api/books/african/import', { id: '9001' })).json.book;
    assert.equal(started.status, 'importing');
    assert.equal(started.asb, '9001');
    await app.bookImports();
    let d = (await call(t.teacher, 'GET', `/api/books/${started.id}`)).json;
    assert.equal(d.book.status, 'review', 'staff look through it before pupils read it: ' + d.book.importError);
    assert.equal(d.book.lang, 'en');
    assert.equal(d.book.age, '5-6');
    assert.equal(d.book.author, 'Amina Writer');
    assert.equal(d.book.illustrator, 'Kofi Painter');
    assert.ok(d.book.credits.includes('CC BY 4.0') && d.book.credits.includes('africanstorybook.org') && d.book.credits.includes('Pictures: Kofi Painter'));
    assert.deepEqual(d.pages.map((p) => p.text), ['A little goat ran up the hill.', 'She saw the sea.\nThe end.']);
    assert.ok(d.pages.every((p) => p.image && p.imageFileId), 'every page has its picture');
    assert.ok(d.book.cover && !d.pages.some((p) => p.image === d.book.cover), 'the cover is its own picture');
    const stored = (id) => db.get('SELECT * FROM files WHERE id = ?', id);
    assert.equal(stored(d.pages[0].imageFileId).purpose, 'book_image', 'the pictures are stored by the school: pupils load nothing from GitHub');
    assert.equal(asked.length, 4, 'one text file and three pictures');
    assert.ok(asked.every((u) => u.startsWith('https://raw.githubusercontent.com/global-asp/')));
    assert.equal((await call(t.teacher, 'POST', '/api/books/african/import', { id: '9001' })).json.error, 'book_already_imported');
    const again = (await call(t.teacher, 'GET', '/api/books/african')).json.books[0];
    assert.equal(again.bookId, started.id);
    assert.equal(again.bookStatus, 'review');
    // Published, given to a class, read by a pupil – and it may be kept on the pupil's device (1.42.0)
    assert.equal((await call(t.teacher, 'POST', `/api/books/${started.id}/publish`, {})).status, 200);
    const cls = db.insert("INSERT INTO classes(school_id, name, qr_token) VALUES (1, 'Grade 2', 'qr-asb')");
    db.run('INSERT INTO class_staff(class_id, user_id) VALUES (?,?)', cls, tom);
    db.run('INSERT INTO class_pupils(class_id, pupil_id) VALUES (?,?)', cls, mia);
    db.run('UPDATE schools SET consent_required = 0');
    assert.equal((await call(t.teacher, 'PUT', `/api/books/${started.id}/classes`, { classIds: [cls] })).status, 200);
    const read = (await call(t.pupil, 'GET', `/api/bookshelf/${started.id}`)).json;
    assert.equal(read.pages.length, 2);
    assert.ok(read.pages.every((p) => p.image && p.image.startsWith('/files/')));
    assert.equal(read.book.canKeep, true);
    assert.ok(read.book.credits.includes('Amina Writer'));

    // A picture that does not match the list: nothing is kept, not even the pictures already stored
    const files = db.get('SELECT COUNT(*) AS n FROM files').n;
    const bad = (await call(t.teacher, 'POST', '/api/books/african/import', { id: '9002' })).json.book;
    await app.bookImports();
    d = (await call(t.teacher, 'GET', `/api/books/${bad.id}`)).json;
    assert.equal(d.book.status, 'failed');
    assert.equal(d.book.importError, 'asb_changed');
    assert.equal(d.pages.length, 0);
    assert.equal(db.get('SELECT COUNT(*) AS n FROM files').n, files, 'the two pictures stored before the bad one were removed again');

    // No connection: failed, and it can be tried again
    db.run('DELETE FROM books WHERE id = ?', started.id);
    offline = true;
    const off = (await call(t.teacher, 'POST', '/api/books/african/import', { id: '9001' })).json.book;
    await app.bookImports();
    assert.equal((await call(t.teacher, 'GET', `/api/books/${off.id}`)).json.book.importError, 'asb_unreachable');
    offline = false;
    const retry = (await call(t.teacher, 'POST', '/api/books/african/import', { id: '9001' })).json.book;
    await app.bookImports();
    assert.equal((await call(t.teacher, 'GET', `/api/books/${retry.id}`)).json.book.status, 'review');
    assert.equal(db.get("SELECT COUNT(*) AS n FROM books WHERE source = 'asb' AND source_ref = '9001'").n, 1, 'the failed copy was replaced');

    // A text file that does not match: refused before any picture is fetched
    app.asbList = readList({ text: { repo: 'global-asp/asp-source', commit: commit('1'), path: 'en/' }, images: { repo: 'global-asp/asp-imagebank', commit: commit('2'), path: 'medium/' },
      books: [{ ...list.books[0], id: '9003', file: '9003_x.md', sha256: '0'.repeat(64) }] });
    asked.length = 0;
    const wrong = (await call(t.teacher, 'POST', '/api/books/african/import', { id: '9003' })).json.book;
    await app.bookImports();
    assert.equal((await call(t.teacher, 'GET', `/api/books/${wrong.id}`)).json.book.importError, 'asb_changed');
    assert.equal(asked.length, 1);

    // Books switched off: the list and the import are refused
    assert.equal((await call(t.admin, 'PUT', '/api/admin/settings', { featuresOff: ['books'] })).status, 200);
    assert.equal((await call(t.teacher, 'GET', '/api/books/african')).json.error, 'feature_off');
  } finally { server.close(); app.db.close(); }
});
