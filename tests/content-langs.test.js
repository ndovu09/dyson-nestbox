// Content languages per school and The Gambia's curriculum (1.44.0): the list of languages, what a school chooses,
// tasks, spelling lists, reading passages and books in those languages, African Storybook translations, and the
// framework of The Gambia's Lower Basic Learning Achievement Targets.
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
import { CONTENT_LANGS, DEFAULT_CONTENT_LANGS, cleanContentLangs, isContentLang, langNames, VOICED, pickVoice } from '../web/js/contentlangs.js';
import { BUILTIN_FRAMEWORKS } from '../server/standards/builtin.js';
import { ASB, readList, textUrl, inLang, creditsOf, langsOf, sha256 as fileHash } from '../server/books/asb.js';

const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

test('1.44.0: the content languages and what is stored', () => {
  assert.deepEqual(Object.keys(CONTENT_LANGS), ['en', 'fr', 'de', 'lb', 'pt', 'it', 'dyo', 'mnk', 'mfv', 'fuc', 'srr', 'snk', 'wo']);
  assert.deepEqual(DEFAULT_CONTENT_LANGS, ['en', 'fr', 'de', 'lb'], 'a school that chose nothing keeps what it had before 1.44.0');
  assert.deepEqual(cleanContentLangs(''), DEFAULT_CONTENT_LANGS);
  assert.deepEqual(cleanContentLangs('not json'), DEFAULT_CONTENT_LANGS);
  assert.deepEqual(cleanContentLangs('[]'), DEFAULT_CONTENT_LANGS, 'never empty');
  assert.deepEqual(cleanContentLangs('["wo","en","xx","wo","mnk"]'), ['en', 'mnk', 'wo'], 'known codes, once, in the list’s order');
  assert.deepEqual(cleanContentLangs(['fuc', 42, null, 'constructor', '__proto__']), ['fuc']);
  assert.equal(isContentLang('toString'), false);
  assert.deepEqual(langNames(['mnk', 'xx', 'en']), { mnk: 'Mandinka', en: 'English' });
  for (const c of ['dyo', 'mnk', 'mfv', 'fuc', 'srr', 'snk', 'wo']) assert.ok(!VOICED.includes(c), `${c}: teachers record it`);
  // Reading aloud never uses another language's voice
  const v = [{ lang: 'mn-MN', localService: true }, { lang: 'sr-RS', localService: true }, { lang: 'sn-ZW', localService: true }, { lang: 'en-US', localService: true }, { lang: 'en_GB', localService: false }, { lang: 'fr-CA', localService: false }, { lang: 'fr-FR', localService: false }];
  for (const c of ['mnk', 'srr', 'snk', 'dyo', 'fuc', 'mfv', 'wo']) assert.equal(pickVoice(v, c), null, c);
  assert.equal(pickVoice(v, 'en-GB').lang, 'en_GB', 'the exact locale first');
  assert.equal(pickVoice(v, 'en-IE').lang, 'en-US', 'then the same language, on the device first');
  assert.equal(pickVoice(v, 'fr-FR').lang, 'fr-FR');
  assert.equal(pickVoice(v, 'lb-LU'), null);
  assert.equal(pickVoice(null, 'en'), null);
});

test('1.44.0: The Gambia’s Lower Basic framework – grades and core subjects, without the handbooks’ wording', () => {
  const gm = BUILTIN_FRAMEWORKS.find((f) => f.key === 'gm-lat');
  assert.equal(gm.country, 'GM');
  assert.match(gm.source, /^https:\/\/www\.edugambia\.gm\//, 'the Ministry of Basic and Secondary Education’s own site');
  assert.equal(gm.standards.length, 20, 'grades 1–4: English, Mathematics, Integrated Studies; grades 5–6: English, Mathematics, Science, Social and Environmental Studies');
  assert.deepEqual(gm.standards.filter((s) => s.band === 'gm1').map((s) => s.code), ['G1-EN', 'G1-MA', 'G1-IS']);
  assert.deepEqual(gm.standards.filter((s) => s.band === 'gm6').map((s) => s.code), ['G6-EN', 'G6-MA', 'G6-SC', 'G6-SES']);
  for (const s of gm.standards) for (const l of ['en', 'fr', 'de', 'lb']) assert.ok(s.text[l] && s.text[l].length < 120, `${s.code} ${l}`);
});

test('1.44.0: African Storybook translations share the English pictures', () => {
  const fr = ASB.books.filter((b) => b.translations.fr), pt = ASB.books.filter((b) => b.translations.pt);
  assert.equal(fr.length, 72);
  assert.equal(pt.length, 51);
  const anansi = ASB.books.find((b) => b.id === '0005');
  assert.deepEqual(langsOf(anansi), ['en', 'fr', 'pt']);
  assert.ok(textUrl(ASB, anansi, 'fr').startsWith(`https://raw.githubusercontent.com/global-asp/asp-source/${ASB.text.commit}/fr/0005_`));
  assert.ok(textUrl(ASB, anansi, 'pt').includes('/pt/0005_'));
  assert.equal(textUrl(ASB, anansi, 'wo'), null, 'no address for a language the story is not in');
  assert.equal(inLang(anansi, 'de'), null);
  assert.equal(inLang(anansi, 'fr').title, 'Anansi et Tortue');
  const c = creditsOf({ ...anansi, translations: { fr: { ...anansi.translations.fr, translation: 'Anne Traductrice' } } }, 'fr');
  assert.ok(c.includes('Translation: Anne Traductrice') && c.includes('story 0005 (fr)'));
  assert.ok(!creditsOf(anansi, 'en').includes('(fr)'));
  // A translation that does not look right is dropped
  const base = { text: { repo: 'global-asp/asp-source', commit: 'a'.repeat(40), path: 'en/' }, images: { repo: 'global-asp/asp-imagebank', commit: 'b'.repeat(40), path: 'medium/' } };
  const one = { id: '0001', file: '0001_x.md', sha256: 'c'.repeat(64), title: 'T', text: 'A', pictures: 'B', licence: 'CC BY 4.0', level: 1, pages: 1, images: [['01.jpg', 'd'.repeat(64)], ['02.jpg', 'e'.repeat(64)]] };
  const tr = (x) => readList({ ...base, books: [{ ...one, translations: x }] }).books[0].translations;
  assert.deepEqual(Object.keys(tr({ fr: { file: '0001_y.md', sha256: 'f'.repeat(64), title: 'T' } })), ['fr']);
  assert.deepEqual(tr({ wo: { file: '0001_y.md', sha256: 'f'.repeat(64), title: 'T' } }), {}, 'only French and Portuguese for now');
  assert.deepEqual(tr({ fr: { file: '../0001_y.md', sha256: 'f'.repeat(64), title: 'T' } }), {});
  assert.deepEqual(tr({ fr: { file: '0002_y.md', sha256: 'f'.repeat(64), title: 'T' } }), {});
  assert.deepEqual(tr('junk'), {});
});

function png(seed) {
  const w = 80, hgt = 80, row = w * 3 + 1, raw = Buffer.alloc(row * hgt);
  for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) raw[y * row + 1 + x * 3] = (x * seed) & 255;
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(hgt, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('1.44.0: a school chooses its languages; tasks, spelling, reading, books and translated stories follow', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-langs-'));
  dirs.push(dataDir);
  const app = createApp(loadConfig({ dataDir, baseUrl: 'https://nestbox.school-a.example', jobsEnabled: false, demoEnabled: false, starterBooksSha256: '' }));
  app.db.meta('setup_token_hash', sha256('setup-secret-langs'));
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
    assert.equal((await call(null, 'POST', '/api/setup', { setupToken: 'setup-secret-langs', schoolName: 'Lower Basic School', firstName: 'Ada', lastName: 'Admin', email: 'ada@school.example', password: 'long enough password', lang: 'en', operator: 'School' })).status, 200);
    const db = app.db;
    const session = (id, two = 0) => { const t = randomToken(32); db.run("INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,'full',?,600,?)", sha256(t), id, new Date(Date.now() + 864e5).toISOString(), two); return t; };
    const adminId = db.get("SELECT id FROM users WHERE email = 'ada@school.example'").id;
    db.run("UPDATE users SET totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", adminId);
    db.run('UPDATE schools SET consent_required = 0');
    const tom = db.insert("INSERT INTO users(school_id, role, first_name, last_name, email, status, password_hash) VALUES (1,'teacher','Tom','T','tom@school.example','active','x')");
    const mia = db.insert("INSERT INTO users(school_id, role, first_name, last_name, status, password_hash) VALUES (1,'pupil','Mia','J','active','x')");
    const cls = db.insert("INSERT INTO classes(school_id, name, qr_token) VALUES (1, 'Grade 2', 'qr-langs')");
    db.run('INSERT INTO class_staff(class_id, user_id) VALUES (?,?)', cls, tom);
    db.run('INSERT INTO class_pupils(class_id, pupil_id) VALUES (?,?)', cls, mia);
    const t = { admin: session(adminId, 1), teacher: session(tom), pupil: session(mia) };

    // Before a choice: the four languages of Luxembourg, and The Gambia's framework is off (the country is Luxembourg)
    assert.deepEqual((await call(t.teacher, 'GET', '/api/me')).json.school.contentLangs, ['en', 'fr', 'de', 'lb']);
    assert.ok(!(await call(t.teacher, 'GET', '/api/standards')).json.frameworks.some((f) => f.key === 'gm-lat'));

    // The admin chooses; a teacher cannot; nonsense and an empty list change nothing
    assert.equal((await call(t.teacher, 'PUT', '/api/admin/settings', { contentLangs: ['en', 'mnk'] })).status, 403);
    assert.equal((await call(t.admin, 'PUT', '/api/admin/settings', { contentLangs: [] })).status, 200);
    assert.equal((await call(t.admin, 'PUT', '/api/admin/settings', { contentLangs: 'mnk' })).status, 200);
    assert.deepEqual((await call(t.admin, 'GET', '/api/admin/settings')).json.settings.contentLangs, ['en', 'fr', 'de', 'lb']);
    assert.equal((await call(t.admin, 'PUT', '/api/admin/settings', { contentLangs: ['wo', 'en', 'mnk', 'xx'], country: 'GM' })).status, 200);
    const adminView = (await call(t.admin, 'GET', '/api/admin/settings')).json;
    assert.deepEqual(adminView.settings.contentLangs, ['en', 'mnk', 'wo']);
    assert.equal(adminView.contentLangChoices.mnk, 'Mandinka');
    assert.deepEqual((await call(t.pupil, 'GET', '/api/me')).json.school.contentLangs, ['en', 'mnk', 'wo']);

    // Now a Gambian school: its framework is on by default
    const gm = (await call(t.teacher, 'GET', '/api/standards')).json.frameworks.find((f) => f.key === 'gm-lat');
    assert.equal(gm.standards.length, 20);
    assert.ok((await call(t.teacher, 'GET', '/api/standards')).json.bands.gm4);

    // A task in English and Mandinka; a language the school does not use is dropped
    const task = (await call(t.teacher, 'POST', '/api/assignments', { classId: cls, title: 'Count the mangoes', instructions: { en: 'Count the mangoes.', mnk: 'Mango ñiŋ jaate.', lb: 'Zielt d’Mangoen.' }, ican: { mnk: 'n ye mango jaate', xx: 'no' } })).json.assignment;
    assert.deepEqual(task.instructions, { en: 'Count the mangoes.', mnk: 'Mango ñiŋ jaate.' });
    assert.deepEqual(task.ican, { mnk: 'n ye mango jaate' });
    const seen = (await call(t.pupil, 'GET', '/api/assignments')).json.assignments.find((a) => a.id === task.id);
    assert.equal(seen.instructions.mnk, 'Mango ñiŋ jaate.', 'pupils get every language of the task');
    // The school stops using Mandinka: the task keeps its Mandinka text when it is changed
    await call(t.admin, 'PUT', '/api/admin/settings', { contentLangs: ['en', 'wo'] });
    const changed = (await call(t.teacher, 'PUT', `/api/assignments/${task.id}`, { title: 'Count the mangoes!', instructions: { en: 'Count the mangoes!', mnk: 'Mango ñiŋ jaate!' } })).json.assignment;
    assert.equal(changed.instructions.mnk, 'Mango ñiŋ jaate!');

    // Spelling lists, reading passages and books in Wolof
    const sp = (await call(t.teacher, 'POST', '/api/spelling', { classId: cls, title: 'Baat yi', lang: 'wo', words: [{ word: 'xale' }, { word: 'ndox' }] }));
    assert.equal(sp.status, 200, sp.text);
    assert.equal(sp.json.list.lang, 'wo');
    assert.equal((await call(t.teacher, 'POST', '/api/spelling', { classId: cls, title: 'Mots', lang: 'fr', words: [{ word: 'eau' }] })).json.list.lang, 'en', 'French is not one of this school’s languages any more');
    const rd = await call(t.teacher, 'POST', '/api/reading', { classId: cls, title: 'Xale yi', body: 'Xale yi dañu dem ekool.', lang: 'wo' });
    assert.equal(rd.status, 200, rd.text);
    assert.equal(db.get('SELECT lang FROM reading_passages WHERE id = ?', rd.json.id).lang, 'wo');
    const bk = await call(t.teacher, 'POST', '/api/books', { title: 'Sama dëkk', lang: 'wo', age: '5-6' });
    assert.equal(bk.json.book.lang, 'wo');
    assert.equal((await call(t.teacher, 'POST', '/api/books', { title: 'Odd', lang: 'xx' })).json.book.lang, 'en');

    // African Storybook: the school's languages that have stories; French only once the school uses it
    let cat = (await call(t.teacher, 'GET', '/api/books/african')).json;
    assert.deepEqual(cat.langs.map((x) => x.lang), ['en']);
    assert.equal((await call(t.teacher, 'POST', '/api/books/african/import', { id: '0005', lang: 'fr' })).json.error, 'lang_not_used');
    await call(t.admin, 'PUT', '/api/admin/settings', { contentLangs: ['en', 'fr', 'wo'] });
    cat = (await call(t.teacher, 'GET', '/api/books/african?lang=fr')).json;
    assert.deepEqual(cat.langs.map((x) => x.lang), ['en', 'fr']);
    assert.equal(cat.lang, 'fr');
    assert.equal(cat.books.length, 72);
    assert.ok(cat.books.every((b) => b.lang === 'fr'));
    // Bring in a French story with files we serve here, checked like the English ones
    const md = '# Un homme très grand\n\n##\nSa houe était trop\ncourte.\n\n##\nSa porte était trop basse.\n\n##\n* License: [CC-BY]\n';
    const pics = [png(1), png(2), png(3)];
    const mk = (b) => readList({ text: { repo: 'global-asp/asp-source', commit: '1'.repeat(40), path: 'en/' }, images: { repo: 'global-asp/asp-imagebank', commit: '2'.repeat(40), path: 'medium/' }, books: [b] });
    app.asbList = mk({ id: '9001', file: '9001_tall.md', sha256: '0'.repeat(64), title: 'A very tall man', text: 'Cornelius Gulere', pictures: 'Catherine Groenewald', licence: 'CC BY 4.0', level: 1, pages: 2,
      images: pics.map((p, i) => [`0${i + 1}.jpg`, fileHash(p)]), translations: { fr: { file: '9001_grand.md', sha256: fileHash(Buffer.from(md)), title: 'Un homme très grand', translation: 'Anne Traductrice' } } });
    const asked = [];
    app.fetchUrl = async (url) => { asked.push(url); const u = new URL(url); if (u.pathname.endsWith('.md')) return Buffer.from(md); return pics[Number(u.pathname.match(/(\d+)\.jpg$/)[1]) - 1]; };
    const fr = (await call(t.teacher, 'POST', '/api/books/african/import', { id: '9001', lang: 'fr' })).json.book;
    await app.bookImports();
    const d = (await call(t.teacher, 'GET', `/api/books/${fr.id}`)).json;
    assert.equal(d.book.status, 'review', d.book.importError);
    assert.equal(d.book.lang, 'fr');
    assert.equal(d.book.title, 'Un homme très grand');
    assert.deepEqual(d.pages.map((p) => p.text), ['Sa houe était trop courte.', 'Sa porte était trop basse.']);
    assert.ok(d.pages.every((p) => p.imageFileId), 'the English story’s pictures, one on every page');
    assert.ok(d.book.credits.includes('Translation: Anne Traductrice'));
    assert.ok(asked[0].includes('/fr/9001_grand.md'));
    // The English one is a different book of the school
    const listed = (await call(t.teacher, 'GET', '/api/books/african?lang=en')).json.books[0];
    assert.equal(listed.bookId, null);
    assert.deepEqual(listed.otherLangs, ['fr']);
  } finally { server.close(); app.db.close(); }
});
