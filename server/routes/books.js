// Reading books (1.19.0). A school's book library: the starter list of public-domain children's books
// (1.20.0: from the starter-books file the server downloads once from Codeberg – no requests to
// gutenberg.org – or from a book's ZIP staff upload), books that
// come with Dyson-Nestbox, and books staff make page by page with their own words and pictures. Every
// imported or edited page goes through a word check; staff read what it finds before pupils see the book.
// Teachers give books to classes. Pupils read page by page, with the text as big as they like; their
// place is kept, and teachers see how far each pupil has read next to the rest of the mark book.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fail, readJson, readBody } from '../http.js';
import { requireUser, requireStaff, requireClass, accessibleClass, pupilClassIds, pupilName, isStaff, fullName } from '../perms.js';
import { featureOn } from '../features.js';
import { checkText } from '../books/wordcheck.js';
import * as G from '../books/gutenberg.js';
import { hasFfmpeg, runFfmpeg, sniff } from '../files.js';
import { fileURLToPath } from 'node:url';
import { fetchOut } from '../fetchout.js';
import { ASB, ASB_HOSTS, textUrl, imageUrl, sha256 as sha256Of, pagesFrom, creditsOf, ageOf, inLang, langsOf } from '../books/asb.js';
import { schoolLangs } from '../contentlangs.js';
import { packInfo, bookFromPack, installPack, bodyToFile, downloadToFile, PUBLISHED, packPath, expectedSha256 } from '../books/pack.js';
import { isContentLang } from '../../web/js/contentlangs.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(here, '..', '..', 'web');
export const CATALOGUE = JSON.parse(fs.readFileSync(path.join(here, '..', 'books', 'catalogue.json'), 'utf8')).books;
export const BUILTIN = ['captain-sharko'];
const LANGS = { includes: isContentLang }; // 1.44.0: every content language (web/js/contentlangs.js)
const AGES = ['5-6', '7-8', '9-10', ''];
const MAX_PAGES = 800;
const MAX_TEXT = 6000;
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
const nowIso = () => new Date().toISOString();

/** The first day a starter-list book may be used in France and Luxembourg: 1 January, 71 years after the last of its people died.
 *  1.20.0: someone officially recorded as "mort pour la France" (marked "mpf": true in the list) adds 30 years in France
 *  (Intellectual Property Code art. L123-10), so their books wait until 100 years after their death. */
export function freeFrom(entry) {
  const people = entry.people || [];
  if (!people.length || people.some((p) => !Number.isInteger(p.died))) return null;
  return `${Math.max(...people.map((p) => p.died + (p.mpf ? 101 : 71)))}-01-01`;
}
const isFree = (entry, day = new Date().toISOString().slice(0, 10)) => { const f = freeFrom(entry); return !!f && f <= day; };

/** Who made a book, for the credits line. */
function creditsFor(entry) {
  const names = (role) => entry.people.filter((p) => p.role === role).map((p) => `${p.name} (†${p.died}${p.mpf ? ', mort pour la France' : ''})`).join(', ');
  return [names('author') && `Text: ${names('author')}`, names('translator') && `Translation: ${names('translator')}`, names('illustrator') && `Pictures: ${names('illustrator')}`,
    `Public domain in France and Luxembourg. Digital edition: Project Gutenberg, ebook #${entry.ebook} (gutenberg.org).`].filter(Boolean).join(' · ');
}

const parseFlags = (s) => { try { const v = JSON.parse(s || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

/** Built-in books (web/books/<slug>/book.json) are added to every school the first time its library is opened. */
export function installBuiltins(db, schoolId) {
  for (const slug of BUILTIN) {
    let b;
    try { b = JSON.parse(fs.readFileSync(path.join(WEB_ROOT, 'books', slug, 'book.json'), 'utf8')); } catch { continue; }
    const have = db.get("SELECT * FROM books WHERE school_id = ? AND source = 'builtin' AND source_ref = ?", schoolId, slug);
    if (have) {
      // A newer copy came with an update (1.19.2: a picture on every page): pages are replaced, the book's
      // id – and so the classes it is given to and pupils' places – stay.
      if (have.builtin_version !== String(b.version || '')) db.tx(() => {
        db.run('DELETE FROM book_pages WHERE book_id = ?', have.id);
        b.pages.forEach((p, i) => db.run('INSERT INTO book_pages(book_id, position, text, image_url, image_alt, flags) VALUES (?,?,?,?,?,?)',
          have.id, i, String(p.text || ''), p.image || null, String(p.alt || ''), JSON.stringify(checkText(p.text, b.lang))));
        db.run('UPDATE books SET title = ?, author = ?, illustrator = ?, credits = ?, cover_url = ?, builtin_version = ?, updated_at = ? WHERE id = ?',
          b.title, b.author || '', b.illustrator || '', b.credits || '', b.cover || null, String(b.version || ''), nowIso(), have.id);
      });
      continue;
    }
    db.tx(() => {
      const id = db.insert(`INSERT INTO books(school_id, title, author, illustrator, lang, age, source, source_ref, credits, status, cover_url, published_at, builtin_version)
        VALUES (?,?,?,?,?,?, 'builtin', ?, ?, 'published', ?, ?, ?)`, schoolId, b.title, b.author || '', b.illustrator || '', b.lang || 'en', b.age || '', slug, b.credits || '', b.cover || null, nowIso(), String(b.version || ''));
      b.pages.forEach((p, i) => db.run('INSERT INTO book_pages(book_id, position, text, image_url, image_alt, flags) VALUES (?,?,?,?,?,?)',
        id, i, String(p.text || ''), p.image || null, String(p.alt || ''), JSON.stringify(checkText(p.text, b.lang))));
    });
  }
}

/** For the mark book and report notes: what each pupil is reading in these classes. */
export function booksFor(db, pupilId, classIds) {
  const books = db.all(`SELECT DISTINCT b.id, b.title, (SELECT COUNT(*) FROM book_pages WHERE book_id = b.id) AS pages FROM books b JOIN book_classes bc ON bc.book_id = b.id
    WHERE bc.class_id IN ${inList(classIds)} AND b.status = 'published' ORDER BY b.title`, ...classIds);
  const prog = new Map(db.all('SELECT * FROM book_progress WHERE pupil_id = ?', pupilId).map((p) => [p.book_id, p]));
  const list = books.map((b) => {
    const p = prog.get(b.id);
    return { id: b.id, title: b.title, pages: b.pages, page: p ? p.page + 1 : 0, furthest: p ? p.furthest + 1 : 0, finished: !!p?.finished_at, finishedAt: p?.finished_at || null, updatedAt: p?.updated_at || null };
  });
  // Books finished at any time, also ones no longer given to the class
  const finished = db.get('SELECT COUNT(*) AS n FROM book_progress WHERE pupil_id = ? AND finished_at IS NOT NULL', pupilId).n;
  return { books: list, finished, reading: list.filter((b) => b.page && !b.finished).length, words: wordsByLang(db, pupilId) };
}

/** A pupil's own words, by language: { en: [{ word, sentence, at }], fr: [...] }. */
export function wordsByLang(db, pupilId) {
  const out = {};
  for (const w of db.all('SELECT word, lang, sentence, created_at FROM pupil_words WHERE pupil_id = ? ORDER BY created_at DESC', pupilId)) (out[w.lang] ||= []).push({ word: w.word, sentence: w.sentence, at: w.created_at });
  return out;
}

const SPELLING_LANGS = LANGS; // 1.44.0: words from books make a spelling list in any content language
const MAX_SPELLING = 30; // like a teacher's list: the newest 30 words
/**
 * The pupil's own spelling list for one language ("Words from my books"): the newest words they picked,
 * in their class, seen only by them. Removed when it has no words left.
 */
export function syncWordSpelling(db, pupil, lang) {
  const school = db.get('SELECT * FROM schools WHERE id = ?', pupil.school_id);
  if (!SPELLING_LANGS.includes(lang) || !featureOn(school, 'spelling')) return null;
  const words = db.all('SELECT word, sentence FROM pupil_words WHERE pupil_id = ? AND lang = ? ORDER BY created_at DESC, id DESC LIMIT ?', pupil.id, lang, MAX_SPELLING).reverse();
  let list = db.get('SELECT * FROM spelling_lists WHERE words_of = ? AND lang = ?', pupil.id, lang);
  const classes = pupilClassIds(db, pupil.id);
  if (!words.length || !classes.length) { if (list) db.run('DELETE FROM spelling_lists WHERE id = ?', list.id); return null; }
  db.tx(() => {
    if (!list) {
      const id = db.insert('INSERT INTO spelling_lists(school_id, class_id, title, lang, words_of) VALUES (?,?,?,?,?)', pupil.school_id, classes[0], 'Words from my books', lang, pupil.id);
      db.run('INSERT INTO spelling_pupils(list_id, pupil_id) VALUES (?,?)', id, pupil.id);
      list = db.get('SELECT * FROM spelling_lists WHERE id = ?', id);
    } else if (!classes.includes(list.class_id)) db.run('UPDATE spelling_lists SET class_id = ? WHERE id = ?', classes[0], list.id);
    db.run('DELETE FROM spelling_words WHERE list_id = ?', list.id);
    words.forEach((w, i) => db.run('INSERT INTO spelling_words(list_id, position, word, sentence) VALUES (?,?,?,?)', list.id, i, w.word, w.sentence.slice(0, 200)));
  });
  return list.id;
}

/** A word as it goes into the list: letters (with ' and -) only; small letters unless it is a name (or German). */
export function cleanWord(raw, sentence = '', lang = 'en') {
  let w = String(raw ?? '').normalize('NFC').replace(/[’‘`´]/g, "'").replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').slice(0, 40);
  if (lang === 'fr') w = w.replace(/^(?:l|d|j|m|n|s|t|c|qu|jusqu|lorsqu|puisqu)'(?=\p{L})/iu, ''); // l'œuf → œuf
  if (!/^\p{L}[\p{L}'-]*$/u.test(w) || w.length < 2) return null;
  if (lang === 'de' || lang === 'lb') return w; // nouns start with a capital letter
  if (w[0] === w[0].toLocaleUpperCase() && w.slice(1) === w.slice(1).toLocaleLowerCase()) {
    // A capital in the middle of a sentence means a name (Sharko, Dusty); at the start it does not
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const mid = new RegExp(`[^.!?…"“«\\s]\\s+${esc}(?![\\p{L}])`, 'u').test(String(sentence));
    if (!mid) w = w.toLocaleLowerCase(lang);
  } else if (w === w.toLocaleUpperCase() && w.length > 1) w = w.toLocaleLowerCase(lang);
  return w;
}

export function register(r, app) {
  // Requests to other websites (1.20.0: only the library's ISBN look-ups and covers use it; books no longer come
  // from gutenberg.org). Tests replace it: app.fetchUrl(url, maxBytes, hosts) → Buffer.
  app.fetchUrl ||= async (url, maxBytes, hosts = []) => {
    // 1.20.0: redirects are checked before they are followed (fetchout.js)
    try { return await fetchOut(url, { hosts, maxBytes, timeoutMs: 60000 }); } catch (e) {
      throw Object.assign(e, { code: { not_found: 'import_not_found', too_large: 'import_too_large' }[e.code] || 'import_failed_network', reason: e.code });
    }
  };
  // Admin → Health and the starter list: is the starter-books file on this server? (1.20.0)
  app.starterPack = () => ({ ...packInfo(app.cfg), download: packJob });
  let packJob = null; // { state: 'downloading'|'failed'|'done', error, started }
  let queue = Promise.resolve();
  const enqueue = (fn) => { queue = queue.then(fn, fn); return queue; };
  app.bookImports = () => queue; // tests wait for this

  const canEdit = (u, b) => u.role === 'admin' || b.created_by === u.id || (u.role === 'teacher' && b.source !== 'own');
  const requireBook = (ctx, { edit = false } = {}) => {
    const u = requireStaff(ctx);
    const b = ctx.db.get('SELECT * FROM books WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!b) fail(404, 'not_found');
    if (edit && !canEdit(u, b)) fail(403, 'forbidden');
    return b;
  };
  const touch = (db, id) => db.run('UPDATE books SET updated_at = ? WHERE id = ?', nowIso(), id);
  const pageImage = (p) => (p.image_file ? `/files/${p.image_file}` : p.image_url || null);
  const coverOf = (db, b) => (b.cover_file ? `/files/${b.cover_file}` : b.cover_url || (() => { const p = db.get('SELECT image_file, image_url FROM book_pages WHERE book_id = ? AND (image_file IS NOT NULL OR image_url IS NOT NULL) ORDER BY position LIMIT 1', b.id); return p ? pageImage(p) : null; })());
  const bookOut = (db, u, b) => {
    const counts = db.get("SELECT COUNT(*) AS pages, SUM(CASE WHEN flags != '[]' THEN 1 ELSE 0 END) AS flagged FROM book_pages WHERE book_id = ?", b.id);
    const classes = db.all('SELECT class_id FROM book_classes WHERE book_id = ?', b.id).map((x) => x.class_id).filter((id) => accessibleClass(db, u, id));
    const author = b.created_by ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', b.created_by) : null;
    return {
      id: b.id, title: b.title, author: b.author, illustrator: b.illustrator, lang: b.lang, age: b.age, source: b.source, ebook: b.source === 'gutenberg' ? Number(b.source_ref) : null, asb: b.source === 'asb' ? b.source_ref : null,
      status: b.status, importError: b.import_error, pages: counts.pages, flagged: counts.flagged || 0, cover: coverOf(db, b), credits: b.credits,
      canEdit: canEdit(u, b), mine: b.created_by === u.id, madeBy: author ? fullName(author) : null, classIds: classes, createdAt: b.created_at, updatedAt: b.updated_at, publishedAt: b.published_at,
    };
  };
  const pageOut = (p) => ({ id: p.id, position: p.position, text: p.text, image: pageImage(p), imageFileId: p.image_file, imageAlt: p.image_alt, flags: parseFlags(p.flags) });
  const renumber = (db, bookId) => db.all('SELECT id FROM book_pages WHERE book_id = ? ORDER BY position, id', bookId).forEach((p, i) => db.run('UPDATE book_pages SET position = ? WHERE id = ?', i, p.id));
  // Only a school's own book pictures may be put on a page.
  const ownImage = (ctx, fileId) => {
    if (!fileId) return null;
    const f = ctx.db.get("SELECT id FROM files WHERE id = ? AND school_id = ? AND purpose = 'book_image'", String(fileId), ctx.user.school_id);
    if (!f) fail(400, 'bad_file');
    return f.id;
  };

  // ---- The library (staff) ----------------------------------------------------------------------
  r.get('/api/books', (ctx) => {
    const u = requireStaff(ctx);
    installBuiltins(ctx.db, u.school_id);
    const rows = ctx.db.all("SELECT * FROM books WHERE school_id = ? AND (status != 'draft' OR created_by = ? OR ? = 'admin') ORDER BY title COLLATE NOCASE", u.school_id, u.id, u.role);
    return { books: rows.map((b) => bookOut(ctx.db, u, b)) };
  });

  // 1.20.0: before /api/books/:id
  r.get('/api/books/pack', (ctx) => {
    const u = requireStaff(ctx);
    return { pack: app.starterPack(), published: { version: PUBLISHED.version, url: PUBLISHED.url, verified: !!expectedSha256(app.cfg) }, admin: u.role === 'admin' };
  });
  r.get('/api/books/catalogue', (ctx) => {
    const u = requireStaff(ctx);
    const have = new Map(ctx.db.all("SELECT id, source_ref, status FROM books WHERE school_id = ? AND source = 'gutenberg'", u.school_id).map((b) => [Number(b.source_ref), b]));
    return {
      books: CATALOGUE.map((e) => ({ ebook: e.ebook, title: e.title, lang: e.lang, age: e.age, people: e.people, pictures: e.pictures, drop: e.drop || [], notes: e.notes || [],
        freeFrom: freeFrom(e), free: isFree(e), bookId: have.get(e.ebook)?.id || null, bookStatus: have.get(e.ebook)?.status || null })),
      demo: !!ctx.demo, pack: app.starterPack(), packAdmin: u.role === 'admin',
    };
  });

  // 1.43.0: African Storybook books in English – for every school, whatever its country.
  app.asbList ||= ASB; // tests put a list of their own here
  // 1.44.0: in the school's content languages that have stories (English, and translations into French and Portuguese)
  const asbRef = (id, lang) => (lang === 'en' ? id : `${id}-${lang}`);
  const asbLangs = (school) => schoolLangs(school).filter((l) => app.asbList.books.some((e) => langsOf(e).includes(l)));
  r.get('/api/books/african', (ctx) => {
    const u = requireStaff(ctx);
    const langs = asbLangs(ctx.school);
    const lang = langs.includes(ctx.query.lang) ? ctx.query.lang : langs.includes('en') ? 'en' : langs[0] || 'en';
    const have = new Map(ctx.db.all("SELECT id, source_ref, status FROM books WHERE school_id = ? AND source = 'asb'", u.school_id).map((b) => [b.source_ref, b]));
    return {
      lang, langs: langs.map((l) => ({ lang: l, count: app.asbList.books.filter((e) => langsOf(e).includes(l)).length })),
      books: app.asbList.books.filter((e) => langsOf(e).includes(lang)).map((e) => {
        const v = inLang(e, lang), b = have.get(asbRef(e.id, lang));
        return { id: e.id, lang, title: v.title, text: e.text, pictures: e.pictures, translation: v.translation, adaptation: e.adaptation, level: e.level, age: ageOf(e.level),
          pages: e.pages, words: v.words || e.words, otherLangs: langsOf(e).filter((l) => l !== lang && langs.includes(l)), bookId: b?.id || null, bookStatus: b?.status || null };
      }),
      demo: !!ctx.demo,
    };
  });

  // How far each pupil of a class has read the books given to it.
  r.get('/api/books/progress', (ctx) => {
    requireStaff(ctx);
    const c = requireClass(ctx, ctx.query.classId);
    const books = ctx.db.all(`SELECT b.* FROM books b JOIN book_classes bc ON bc.book_id = b.id WHERE bc.class_id = ? ORDER BY bc.assigned_at DESC, b.title`, c.id)
      .map((b) => ({ ...bookOut(ctx.db, ctx.user, b) }));
    const ids = books.map((b) => b.id);
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", c.id).map((p) => {
      const progress = {};
      for (const x of ctx.db.all(`SELECT * FROM book_progress WHERE pupil_id = ? AND book_id IN ${inList(ids)}`, p.id, ...ids)) {
        progress[x.book_id] = { page: x.page + 1, furthest: x.furthest + 1, pages: x.pages, finished: !!x.finished_at, finishedAt: x.finished_at, updatedAt: x.updated_at };
      }
      return { id: p.id, name: pupilName(p), avatar: p.avatar, progress, words: wordsByLang(ctx.db, p.id) };
    });
    return { class: { id: c.id, name: c.name }, books, pupils };
  });

  r.post('/api/books', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const title = clip(b.title, 200);
    if (!title) fail(400, 'missing_fields');
    const id = ctx.db.insert('INSERT INTO books(school_id, title, author, illustrator, lang, age, source, credits, created_by) VALUES (?,?,?,?,?,?,?,?,?)',
      u.school_id, title, clip(b.author, 200), clip(b.illustrator, 200), LANGS.includes(b.lang) ? b.lang : 'en', AGES.includes(b.age) ? b.age : '', 'own', clip(b.credits, 500), u.id);
    app.audit(ctx, 'book_created', id);
    return { book: bookOut(ctx.db, u, ctx.db.get('SELECT * FROM books WHERE id = ?', id)) };
  });

  r.get('/api/books/:id', (ctx) => {
    const b = requireBook(ctx);
    const pages = ctx.db.all('SELECT * FROM book_pages WHERE book_id = ? ORDER BY position, id', b.id).map(pageOut);
    return { book: bookOut(ctx.db, ctx.user, b), pages };
  });

  r.put('/api/books/:id', async (ctx) => {
    const b = requireBook(ctx, { edit: true });
    const x = await readJson(ctx.req);
    const title = x.title !== undefined ? clip(x.title, 200) : b.title;
    if (!title) fail(400, 'missing_fields');
    const coverFile = x.coverFileId === undefined ? b.cover_file : x.coverFileId ? ownImage(ctx, x.coverFileId) : null;
    ctx.db.run('UPDATE books SET title = ?, author = ?, illustrator = ?, lang = ?, age = ?, credits = ?, cover_file = ?, updated_at = ? WHERE id = ?',
      title, x.author !== undefined ? clip(x.author, 200) : b.author, x.illustrator !== undefined ? clip(x.illustrator, 200) : b.illustrator,
      LANGS.includes(x.lang) ? x.lang : b.lang, AGES.includes(x.age) ? x.age : b.age, x.credits !== undefined ? clip(x.credits, 1000) : b.credits, coverFile, nowIso(), b.id);
    return { book: bookOut(ctx.db, ctx.user, ctx.db.get('SELECT * FROM books WHERE id = ?', b.id)) };
  });

  r.del('/api/books/:id', (ctx) => {
    const b = requireBook(ctx, { edit: true });
    if (b.source === 'builtin') fail(400, 'book_builtin'); // hide it from pupils instead
    if (b.status === 'importing') fail(409, 'book_importing');
    const files = ctx.db.all("SELECT f.id, f.path FROM files f WHERE f.purpose = 'book_image' AND (f.id IN (SELECT image_file FROM book_pages WHERE book_id = ?) OR f.id = ?)", b.id, b.cover_file || '');
    ctx.db.tx(() => {
      ctx.db.run('DELETE FROM books WHERE id = ?', b.id);
      // Pictures go too, unless another book uses them
      for (const f of files) {
        if (ctx.db.get('SELECT 1 AS x FROM book_pages WHERE image_file = ? UNION SELECT 1 FROM books WHERE cover_file = ?', f.id, f.id)) continue;
        app.files.removePaths([f.path]);
        ctx.db.run('DELETE FROM files WHERE id = ?', f.id);
      }
    });
    app.audit(ctx, 'book_deleted', `${b.id} ${b.title}`.slice(0, 120));
    return { ok: true };
  });

  // ---- Pages ----------------------------------------------------------------------------------
  const cleanText = (s) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_TEXT);
  r.post('/api/books/:id/pages', async (ctx) => {
    const b = requireBook(ctx, { edit: true });
    const x = await readJson(ctx.req);
    const count = ctx.db.get('SELECT COUNT(*) AS n FROM book_pages WHERE book_id = ?', b.id).n;
    if (count >= MAX_PAGES) fail(400, 'book_too_long');
    const text = cleanText(x.text);
    const image = ownImage(ctx, x.imageFileId);
    if (!text && !image) fail(400, 'missing_fields');
    const at = Number.isInteger(x.after) ? x.after + 0.5 : count; // after a page, or at the end
    const id = ctx.db.insert('INSERT INTO book_pages(book_id, position, text, image_file, image_alt, flags) VALUES (?,?,?,?,?,?)', b.id, at, text, image, clip(x.imageAlt, 300), JSON.stringify(checkText(text, b.lang)));
    renumber(ctx.db, b.id);
    touch(ctx.db, b.id);
    return { page: pageOut(ctx.db.get('SELECT * FROM book_pages WHERE id = ?', id)) };
  });

  r.put('/api/books/:id/pages/:pageId', async (ctx) => {
    const b = requireBook(ctx, { edit: true });
    const p = ctx.db.get('SELECT * FROM book_pages WHERE id = ? AND book_id = ?', Number(ctx.params.pageId), b.id);
    if (!p) fail(404, 'not_found');
    const x = await readJson(ctx.req);
    const text = x.text !== undefined ? cleanText(x.text) : p.text;
    let file = p.image_file, url = p.image_url;
    if (x.imageFileId !== undefined) { file = ownImage(ctx, x.imageFileId); if (file || x.imageFileId === null) url = null; }
    if (!text && !file && !url) fail(400, 'missing_fields');
    // A page someone has read and kept as it is counts as checked
    const flags = x.checked ? [] : checkText(text, b.lang);
    ctx.db.run('UPDATE book_pages SET text = ?, image_file = ?, image_url = ?, image_alt = ?, flags = ? WHERE id = ?', text, file, url, x.imageAlt !== undefined ? clip(x.imageAlt, 300) : p.image_alt, JSON.stringify(flags), p.id);
    touch(ctx.db, b.id);
    return { page: pageOut(ctx.db.get('SELECT * FROM book_pages WHERE id = ?', p.id)) };
  });

  r.del('/api/books/:id/pages/:pageId', (ctx) => {
    const b = requireBook(ctx, { edit: true });
    const p = ctx.db.get('SELECT * FROM book_pages WHERE id = ? AND book_id = ?', Number(ctx.params.pageId), b.id);
    if (!p) fail(404, 'not_found');
    ctx.db.run('DELETE FROM book_pages WHERE id = ?', p.id);
    renumber(ctx.db, b.id);
    touch(ctx.db, b.id);
    return { ok: true };
  });

  r.put('/api/books/:id/order', async (ctx) => {
    const b = requireBook(ctx, { edit: true });
    const { pageIds } = await readJson(ctx.req);
    const have = ctx.db.all('SELECT id FROM book_pages WHERE book_id = ?', b.id).map((p) => p.id);
    if (!Array.isArray(pageIds) || pageIds.length !== have.length || !have.every((id) => pageIds.includes(id))) fail(400, 'bad_order');
    ctx.db.tx(() => pageIds.forEach((id, i) => ctx.db.run('UPDATE book_pages SET position = ? WHERE id = ?', i, id)));
    touch(ctx.db, b.id);
    return { ok: true };
  });

  // Publishing: pages the word check flagged must have been read (and changed or kept) first.
  r.post('/api/books/:id/publish', async (ctx) => {
    const b = requireBook(ctx, { edit: true });
    const x = await readJson(ctx.req);
    if (x.publish === false) {
      ctx.db.run("UPDATE books SET status = 'review', updated_at = ? WHERE id = ?", nowIso(), b.id);
      app.audit(ctx, 'book_unpublished', b.id);
      return { book: bookOut(ctx.db, ctx.user, ctx.db.get('SELECT * FROM books WHERE id = ?', b.id)) };
    }
    if (!['draft', 'review', 'published'].includes(b.status)) fail(409, 'book_importing');
    const n = ctx.db.get('SELECT COUNT(*) AS n FROM book_pages WHERE book_id = ?', b.id).n;
    if (!n) fail(400, 'book_empty');
    const flagged = ctx.db.get("SELECT COUNT(*) AS n FROM book_pages WHERE book_id = ? AND flags != '[]'", b.id).n;
    if (flagged && !x.checked) fail(409, 'book_flagged', { flagged });
    ctx.db.run("UPDATE books SET status = 'published', published_at = COALESCE(published_at, ?), updated_at = ? WHERE id = ?", nowIso(), nowIso(), b.id);
    app.audit(ctx, 'book_published', `${b.id}${flagged ? ' checked ' + flagged : ''}`);
    return { book: bookOut(ctx.db, ctx.user, ctx.db.get('SELECT * FROM books WHERE id = ?', b.id)) };
  });

  // ---- Giving books to classes ----------------------------------------------------------------------
  r.put('/api/books/:id/classes', async (ctx) => {
    const b = requireBook(ctx);
    const x = await readJson(ctx.req);
    const ids = (Array.isArray(x.classIds) ? x.classIds : []).map(Number).filter((id) => accessibleClass(ctx.db, ctx.user, id));
    if (x.on !== false && b.status !== 'published') fail(409, 'book_not_published');
    for (const id of ids) {
      if (x.on === false) ctx.db.run('DELETE FROM book_classes WHERE book_id = ? AND class_id = ?', b.id, id);
      else ctx.db.run('INSERT OR IGNORE INTO book_classes(book_id, class_id, assigned_by) VALUES (?,?,?)', b.id, id, ctx.user.id);
    }
    return { book: bookOut(ctx.db, ctx.user, b) };
  });

  // ---- Importing from the starter list ---------------------------------------------------------------
  const entryFor = (ebook) => CATALOGUE.find((e) => e.ebook === Number(ebook));
  const startImport = (ctx, entry) => {
    const u = ctx.user;
    if (!isFree(entry)) fail(400, 'book_not_free_yet', { from: freeFrom(entry) });
    const old = ctx.db.get("SELECT * FROM books WHERE school_id = ? AND source = 'gutenberg' AND source_ref = ?", u.school_id, String(entry.ebook));
    if (old && old.status !== 'failed') fail(409, 'book_already_imported', { bookId: old.id });
    if (old) ctx.db.run('DELETE FROM books WHERE id = ?', old.id);
    const names = (role) => entry.people.filter((p) => p.role === role).map((p) => p.name).join(', ');
    const id = ctx.db.insert(`INSERT INTO books(school_id, title, author, illustrator, lang, age, source, source_ref, credits, status, created_by)
      VALUES (?,?,?,?,?,?, 'gutenberg', ?, ?, 'importing', ?)`, u.school_id, entry.title, names('author') || names('translator'), names('illustrator'), entry.lang, entry.age, String(entry.ebook), creditsFor(entry), u.id);
    app.audit(ctx, 'book_import_started', `${id} #${entry.ebook}`);
    return id;
  };

  r.post('/api/books/import', async (ctx) => {
    requireStaff(ctx);
    const x = await readJson(ctx.req);
    const entry = entryFor(x.ebook);
    if (!entry) fail(404, 'book_not_in_list');
    if (!isFree(entry)) fail(400, 'book_not_free_yet', { from: freeFrom(entry) });
    // 1.20.0: from the starter-books file on this server, never from gutenberg.org
    const zip = bookFromPack(app.cfg, entry.ebook);
    if (!zip) fail(409, 'starter_pack_missing');
    let id;
    try { id = startImport(ctx, entry); } catch (e) { zip.close(); throw e; }
    const job = { db: ctx.db, user: ctx.user, demo: ctx.demo };
    enqueue(() => importBook(job, id, entry, zip).finally(() => zip.close()));
    return { book: bookOut(ctx.db, ctx.user, ctx.db.get('SELECT * FROM books WHERE id = ?', id)) };
  }, { noDemo: true });

  // ---- African Storybook (1.43.0) -------------------------------------------------------------------
  r.post('/api/books/african/import', async (ctx) => {
    const u = requireStaff(ctx);
    const x = await readJson(ctx.req);
    const entry = app.asbList.books.find((e) => e.id === String(x.id ?? ''));
    const lang = x.lang === undefined ? 'en' : String(x.lang);
    const v = entry && inLang(entry, lang);
    if (!entry || !v) fail(404, 'asb_not_in_list');
    if (!asbLangs(ctx.school).includes(lang)) fail(400, 'lang_not_used'); // 1.44.0: a language the school does not use
    const ref = asbRef(entry.id, lang);
    const old = ctx.db.get("SELECT * FROM books WHERE school_id = ? AND source = 'asb' AND source_ref = ?", u.school_id, ref);
    if (old && old.status !== 'failed') fail(409, 'book_already_imported', { bookId: old.id });
    if (old) ctx.db.run('DELETE FROM books WHERE id = ?', old.id);
    const id = ctx.db.insert(`INSERT INTO books(school_id, title, author, illustrator, lang, age, source, source_ref, credits, status, created_by)
      VALUES (?,?,?,?,?,?, 'asb', ?, ?, 'importing', ?)`, u.school_id, v.title, entry.text, entry.pictures, lang, ageOf(entry.level), ref, creditsOf(entry, lang), u.id);
    app.audit(ctx, 'book_import_started', `${id} asb ${ref}`);
    const job = { db: ctx.db, user: ctx.user, demo: ctx.demo };
    enqueue(() => importAsb(job, id, entry, lang));
    return { book: bookOut(ctx.db, u, ctx.db.get('SELECT * FROM books WHERE id = ?', id)) };
  }, { noDemo: true });

  /** Fetches one story and its pictures, keeps them only if every file matches the list, and puts one picture on every page. */
  async function importAsb(job, bookId, entry, lang = 'en') {
    const { db } = job;
    const list = app.asbList;
    const failWith = (code) => db.run("UPDATE books SET status = 'failed', import_error = ?, updated_at = ? WHERE id = ?", String(code).slice(0, 60), nowIso(), bookId);
    const fetchChecked = async (url, want, maxBytes) => {
      let buf;
      try { buf = await app.fetchUrl(url, maxBytes, ASB_HOSTS); } catch { throw Object.assign(new Error('asb_unreachable'), { code: 'asb_unreachable' }); }
      if (!Buffer.isBuffer(buf) || sha256Of(buf) !== want) throw Object.assign(new Error('asb_changed'), { code: 'asb_changed' });
      return buf;
    };
    const saved = [];
    try {
      const v = inLang(entry, lang);
      const md = (await fetchChecked(textUrl(list, entry, lang), v.sha256, 512 * 1024)).toString('utf8');
      const pages = pagesFrom(md);
      if (pages.length !== entry.pages || !pages.every((p) => p)) return failWith('asb_changed');
      // The cover is the first picture; page n has picture n + 1. Every page must get its picture, or nothing is kept.
      for (const [file, want] of entry.images) {
        if (!db.get('SELECT 1 AS x FROM books WHERE id = ?', bookId)) throw Object.assign(new Error('gone'), { code: 'gone' });
        const buf = await fetchChecked(imageUrl(list, entry, file), want, 3 * 1024 * 1024);
        const id = await saveBookImage(job, buf, `${entry.id}-${file}`);
        if (!id) throw Object.assign(new Error('asb_picture_missing'), { code: 'asb_picture_missing' });
        saved.push(id);
      }
      if (!db.get('SELECT 1 AS x FROM books WHERE id = ?', bookId)) throw Object.assign(new Error('gone'), { code: 'gone' });
      db.tx(() => {
        pages.forEach((text, i) => db.run('INSERT INTO book_pages(book_id, position, text, image_file, image_alt, flags) VALUES (?,?,?,?,?,?)',
          bookId, i, clip(text, MAX_TEXT), saved[i + 1], '', JSON.stringify(checkText(text, lang))));
        db.run("UPDATE books SET status = 'review', import_error = NULL, cover_file = ?, updated_at = ? WHERE id = ?", saved[0], nowIso(), bookId);
      });
    } catch (e) {
      // Pictures already stored for a story that could not be finished are removed again.
      for (const id of saved) {
        const f = db.get('SELECT * FROM files WHERE id = ?', id);
        if (f) { app.files.removePaths([f.path]); db.run('DELETE FROM files WHERE id = ?', id); }
      }
      if (e.code !== 'gone') failWith(e.code || 'asb_unreachable');
    }
  }

  // ---- The starter-books file (1.20.0) ---------------------------------------------------------------
  r.post('/api/books/pack/download', (ctx) => {
    requireUser(ctx, ['admin']);
    if (packJob?.state === 'downloading') return { download: packJob };
    const url = app.cfg.starterBooksUrl || PUBLISHED.url;
    const hosts = [new URL(url).hostname, ...(PUBLISHED.hosts || [])];
    const tmp = path.join(path.dirname(packPath(app.cfg)), `.download-${Date.now()}.zip`);
    fs.mkdirSync(path.dirname(tmp), { recursive: true, mode: 0o700 });
    packJob = { state: 'downloading', started: nowIso() };
    app.audit(ctx, 'starter_books_download', url);
    (app.downloadPack || downloadToFile)(url, tmp, { hosts, maxBytes: 3 * 1024 * 1024 * 1024 })
      .then(({ sha256 }) => { installPack(app.cfg, tmp, { sha256 }); packJob = { state: 'done', sha256 }; })
      .catch((e) => { try { fs.unlinkSync(tmp); } catch {} packJob = { state: 'failed', error: e.code || 'pack_download_failed' }; });
    return { download: packJob };
  }, { noDemo: true });
  r.post('/api/books/pack/upload', async (ctx) => {
    requireUser(ctx, ['admin']);
    const tmp = path.join(path.dirname(packPath(app.cfg)), `.upload-${Date.now()}.zip`);
    fs.mkdirSync(path.dirname(tmp), { recursive: true, mode: 0o700 });
    const { sha256 } = await bodyToFile(ctx.req, tmp, 3 * 1024 * 1024 * 1024).catch((e) => fail(413, e.code === 'too_large' ? 'too_large' : 'upload_failed'));
    try { installPack(app.cfg, tmp, { sha256 }); } catch (e) { try { fs.unlinkSync(tmp); } catch {} fail(400, e.code || 'pack_bad_file'); }
    app.audit(ctx, 'starter_books_upload', sha256);
    return { pack: app.starterPack(), sha256 };
  }, { noDemo: true });

  // A book from Project Gutenberg's "Download HTML (zip)" file, which staff downloaded themselves.
  r.post('/api/books/import-file', async (ctx) => {
    requireStaff(ctx);
    const entry = entryFor(ctx.query.ebook);
    if (!entry) fail(404, 'book_not_in_list');
    const buf = await readBody(ctx.req, 40 * 1024 * 1024); // 1.20.0: 40 MB is plenty for a picture book
    let files;
    try { files = await G.readZipAsync(buf, { maxFiles: 400, maxBytes: 80 * 1024 * 1024 }); } catch { fail(400, 'book_bad_zip'); }
    const html = G.htmlInZip(files);
    if (!html) fail(400, 'book_bad_zip');
    const meta = G.readMeta(G.decodeHtml(files.get(html.name)));
    if (!G.sameTitle(meta.title, entry.title)) fail(400, 'import_wrong_book', { found: meta.title.slice(0, 120) });
    const id = startImport(ctx, entry);
    const job = { db: ctx.db, user: ctx.user, demo: ctx.demo };
    enqueue(() => importBook(job, id, entry, { files, html }));
    return { book: bookOut(ctx.db, ctx.user, ctx.db.get('SELECT * FROM books WHERE id = ?', id)) };
  }, { noDemo: true });

  async function importBook(job, bookId, entry, zip) {
    const { db } = job;
    const failWith = (code) => db.run("UPDATE books SET status = 'failed', import_error = ?, updated_at = ? WHERE id = ?", String(code).slice(0, 60), nowIso(), bookId);
    // 1.47.0: a book from the starter pack is unpacked off the main thread (ZipOnDisk.getAsync); an uploaded ZIP is
    // already unpacked in memory (a Map).
    const read = (name) => (zip.files.getAsync ? zip.files.getAsync(name) : zip.files.get(name));
    try {
      const raw = await read(zip.html.name);
      if (!raw) return failWith('book_bad_zip');
      const html = G.decodeHtml(raw);
      const meta = G.readMeta(html);
      if (!G.sameTitle(meta.title, entry.title)) return failWith('import_wrong_book');
      const blocks = G.dropSections(G.toBlocks(G.storyPart(html)), entry.drop);
      const pages = G.paginate(blocks, { age: entry.age, maxPages: MAX_PAGES });
      if (!pages.some((p) => p.text)) return failWith('import_no_text');
      // Pictures: each one once, from the book's own folder only.
      const images = new Map();
      let total = 0;
      if (entry.pictures) {
        const srcs = [...new Set(pages.map((p) => p.image?.src).filter(Boolean))].slice(0, 250);
        for (const src of srcs) {
          if (!db.get('SELECT 1 AS x FROM books WHERE id = ?', bookId)) return; // deleted meanwhile
          let buf = null;
          try {
            const name = G.zipPath(zip.html.dir, src); buf = name ? await read(name) : null;
          } catch { buf = null; }
          if (!buf) continue;
          total += buf.length;
          if (total > 150 * 1024 * 1024) break;
          const id = await saveBookImage(job, buf, src.split('/').pop());
          if (id) images.set(src, id);
        }
      }
      if (!db.get('SELECT 1 AS x FROM books WHERE id = ?', bookId)) return;
      // A first page that is only a picture is the cover.
      let cover = null;
      if (pages[0] && !pages[0].text && pages[0].image && images.has(pages[0].image.src)) { cover = images.get(pages[0].image.src); }
      db.tx(() => {
        let n = 0;
        for (const p of pages) {
          const image = p.image ? images.get(p.image.src) || null : null;
          if (!p.text && !image) continue;
          db.run('INSERT INTO book_pages(book_id, position, text, image_file, image_alt, flags) VALUES (?,?,?,?,?,?)', bookId, n++, p.text, image, clip(p.image?.alt, 300), JSON.stringify(checkText(p.text, entry.lang)));
        }
        db.run("UPDATE books SET status = 'review', import_error = NULL, cover_file = ?, updated_at = ? WHERE id = ?", cover, nowIso(), bookId);
      });
    } catch (e) {
      failWith(e.code || 'import_failed_network');
    }
  }

  /** Stores one picture: JPEG and PNG as they are (without metadata); GIF, and very large pictures, through ffmpeg when it is there. */
  async function saveBookImage(job, buf, name) {
    const ctx = { db: job.db, user: job.user, demo: job.demo };
    const gif = buf.subarray(0, 4).toString('latin1') === 'GIF8';
    const mime = gif ? 'image/gif' : sniff(buf);
    if (!['image/jpeg', 'image/png', 'image/gif'].includes(mime)) return null;
    const size = G.imageSize(buf);
    if (size && size.w < 64 && size.h < 64) return null; // ornaments and dividers
    if (gif || (size && size.w > 1600)) {
      if (!(await hasFfmpeg(app.cfg))) { if (gif) return null; }
      else {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-book-'));
        const input = path.join(dir, 'in'), out = path.join(dir, mime === 'image/jpeg' ? 'out.jpg' : 'out.png');
        try {
          fs.writeFileSync(input, buf, { mode: 0o600 });
          if (await runFfmpeg(app.cfg, ['-y', '-i', input, '-frames:v', '1', '-vf', "scale='min(1400,iw)':-2", ...(mime === 'image/jpeg' ? ['-q:v', '3'] : []), out], 60000)) buf = fs.readFileSync(out);
          else if (gif) return null;
        } finally { fs.rmSync(dir, { recursive: true, force: true }); }
      }
    }
    try { return (await app.files.save(ctx, { buffer: buf, purpose: 'book_image', name: String(name || 'picture').slice(0, 80) })).id; } catch { return null; }
  }

  // ---- Pupils: my words (1.19.2) ------------------------------------------------------------------
  const wordOut = (db, w) => ({ id: w.id, word: w.word, lang: w.lang, sentence: w.sentence, book: w.book_id ? db.get('SELECT title FROM books WHERE id = ?', w.book_id)?.title || null : null, at: w.created_at });
  const spellingIds = (db, pupilId) => Object.fromEntries(db.all('SELECT id, lang FROM spelling_lists WHERE words_of = ?', pupilId).map((l) => [l.lang, l.id]));
  r.get('/api/words', (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    return { words: ctx.db.all('SELECT * FROM pupil_words WHERE pupil_id = ? ORDER BY created_at DESC', u.id).map((w) => wordOut(ctx.db, w)), spelling: spellingIds(ctx.db, u.id) };
  });
  r.post('/api/words', async (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const x = await readJson(ctx.req);
    let lang = LANGS.includes(x.lang) ? x.lang : 'en', bookId = null;
    if (x.bookId) {
      const b = pupilBooks(ctx.db, u).find((y) => y.id === Number(x.bookId));
      if (!b) fail(404, 'not_found');
      bookId = b.id; lang = b.lang;
    }
    const sentence = clip(x.sentence, 300);
    const word = cleanWord(x.word, sentence, lang);
    if (!word) fail(400, 'not_a_word');
    if (ctx.db.get('SELECT COUNT(*) AS n FROM pupil_words WHERE pupil_id = ?', u.id).n >= 1000) fail(400, 'too_many_words');
    const old = ctx.db.get('SELECT * FROM pupil_words WHERE pupil_id = ? AND lang = ? AND word = ?', u.id, lang, word);
    if (!old) ctx.db.run('INSERT INTO pupil_words(school_id, pupil_id, word, lang, sentence, book_id) VALUES (?,?,?,?,?,?)', u.school_id, u.id, word, lang, sentence, bookId);
    const spellingListId = syncWordSpelling(ctx.db, u, lang);
    const w = ctx.db.get('SELECT * FROM pupil_words WHERE pupil_id = ? AND lang = ? AND word = ?', u.id, lang, word);
    return { word: wordOut(ctx.db, w), added: !old, spellingListId };
  });
  r.del('/api/words/:id', (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const w = ctx.db.get('SELECT * FROM pupil_words WHERE id = ? AND pupil_id = ?', Number(ctx.params.id), u.id);
    if (!w) fail(404, 'not_found');
    ctx.db.run('DELETE FROM pupil_words WHERE id = ?', w.id);
    syncWordSpelling(ctx.db, u, w.lang);
    return { ok: true };
  });

  // ---- Pupils: the bookshelf and the reader -----------------------------------------------------------
  const pupilBooks = (db, u) => {
    const ids = pupilClassIds(db, u.id);
    return db.all(`SELECT DISTINCT b.* FROM books b JOIN book_classes bc ON bc.book_id = b.id WHERE bc.class_id IN ${inList(ids)} AND b.status = 'published' AND b.school_id = ? ORDER BY bc.assigned_at DESC`, ...ids, u.school_id);
  };
  const requireReadable = (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const b = pupilBooks(ctx.db, u).find((x) => x.id === Number(ctx.params.id));
    if (!b) fail(404, 'not_found');
    return b;
  };

  r.get('/api/bookshelf', (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const books = pupilBooks(ctx.db, u).map((b) => {
      const p = ctx.db.get('SELECT * FROM book_progress WHERE pupil_id = ? AND book_id = ?', u.id, b.id);
      const pages = ctx.db.get('SELECT COUNT(*) AS n FROM book_pages WHERE book_id = ?', b.id).n;
      return { id: b.id, title: b.title, author: b.author, lang: b.lang, age: b.age, cover: coverOf(ctx.db, b), pages, page: p ? Math.min(p.page, pages - 1) + 1 : 0, finished: !!p?.finished_at };
    });
    return { books };
  });

  r.get('/api/bookshelf/:id', (ctx) => {
    const b = requireReadable(ctx);
    const pages = ctx.db.all('SELECT * FROM book_pages WHERE book_id = ? ORDER BY position, id', b.id).map((p) => ({ text: p.text, image: pageImage(p), imageAlt: p.image_alt }));
    const p = ctx.db.get('SELECT * FROM book_progress WHERE pupil_id = ? AND book_id = ?', ctx.user.id, b.id);
    // 1.42.0: a book from a public collection may be kept on the device for reading offline; a book the school
    // wrote itself may show its children, and a kept book can be read without signing in.
    return { book: { id: b.id, title: b.title, author: b.author, illustrator: b.illustrator, lang: b.lang, age: b.age, credits: b.credits, cover: coverOf(ctx.db, b), canKeep: b.source !== 'own' }, pages,
      page: p ? Math.min(p.page, Math.max(0, pages.length - 1)) : 0, finished: !!p?.finished_at };
  });

  r.put('/api/bookshelf/:id/progress', async (ctx) => {
    const b = requireReadable(ctx);
    const x = await readJson(ctx.req);
    const pages = ctx.db.get('SELECT COUNT(*) AS n FROM book_pages WHERE book_id = ?', b.id).n;
    const page = Math.max(0, Math.min(pages - 1, Math.floor(Number(x.page) || 0)));
    // The sample pupil (pupil view) reads too, but is left out of results.
    const t = nowIso();
    const old = ctx.db.get('SELECT * FROM book_progress WHERE pupil_id = ? AND book_id = ?', ctx.user.id, b.id);
    const last = page >= pages - 1;
    if (!old) ctx.db.run('INSERT INTO book_progress(pupil_id, book_id, page, furthest, pages, updated_at, finished_at) VALUES (?,?,?,?,?,?,?)', ctx.user.id, b.id, page, page, pages, t, last ? t : null);
    else ctx.db.run('UPDATE book_progress SET page = ?, furthest = MAX(furthest, ?), pages = ?, updated_at = ?, finished_at = COALESCE(finished_at, ?) WHERE pupil_id = ? AND book_id = ?', page, page, pages, t, last ? t : null, ctx.user.id, b.id);
    return { page, finished: !!(old?.finished_at || last) };
  });

  app.booksFor = booksFor;
}
