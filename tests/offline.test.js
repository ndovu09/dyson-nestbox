// Low data and offline (1.42.0): the rules the browser follows (who may keep pages and for how long, which pages,
// which results wait to be sent, photo sizes, the data counter), what the server adds for them, and the service
// worker's list of files the app needs to open without a connection.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../server/config.js';
import { createApp } from '../server/app.js';
import { sha256, randomToken } from '../server/security.js';
import { lowDataOn, photoPlan, pollMs, keepMinutes, KEEP_MINUTES, keepable, fresh, bookKeepable, bookFresh, BOOK_DAYS, laterable, laterAdd, laterPrune, laterFor, LATER_MAX, LATER_DAYS,
  addUsage, usageSums, dayKey, fmtBytes, USAGE_DAYS } from '../web/js/offline-rules.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const DAY = 86400000;

test('1.42.0: low-data mode – the device decides, then the school, then the browser’s data saver', () => {
  assert.equal(lowDataOn(), false);
  assert.equal(lowDataOn({ school: true }), true);
  assert.equal(lowDataOn({ saveData: true }), true);
  assert.equal(lowDataOn({ device: 'off', school: true, saveData: true }), false, 'a person can switch it off for their device');
  assert.equal(lowDataOn({ device: 'on' }), true);
  assert.equal(lowDataOn({ device: 'junk', school: false }), false);
  assert.deepEqual(photoPlan(false), { maxSide: 1600, quality: 0.85 });
  assert.deepEqual(photoPlan(true), { maxSide: 1024, quality: 0.7 });
  assert.equal(pollMs(30000, false), 30000);
  assert.equal(pollMs(30000, true), 150000);
  assert.equal(pollMs(5000, true), 60000, 'never more often than once a minute');
});

test('1.42.0: who may keep pages on a device, and for how long', () => {
  const me = (role, more = {}) => ({ user: { id: 7, role }, school: { featuresOff: [] }, sessionKind: 'full', demo: false, ...more });
  assert.equal(keepMinutes(me('parent')), 7 * 24 * 60);
  for (const role of ['teacher', 'support', 'specialist']) assert.equal(keepMinutes(me(role)), 12 * 60, role);
  for (const role of ['admin', 'pupil', 'platform', 'it']) assert.equal(keepMinutes(me(role)), 0, `${role} keeps no pages`);
  assert.equal(keepMinutes(me('parent', { demo: true })), 0, 'not in the demo');
  assert.equal(keepMinutes(me('parent', { sessionKind: 'pupil' })), 0, 'not after a class code');
  assert.equal(keepMinutes(me('teacher', { preview: true })), 0, 'not in the pupil view');
  assert.equal(keepMinutes(me('teacher', { switchView: { to: 'staff' } })), 0, 'not in the parent view');
  assert.equal(keepMinutes(me('parent', { school: { featuresOff: ['offline_reading'] } })), 0, 'not when the school switched it off');
  assert.equal(keepMinutes(null), 0);
  assert.equal(keepMinutes({ user: null }), 0);
  // Kept pages never outlive the session they came from (server/app.js: parents 30 days, staff 12 hours without use).
  const rules = fs.readFileSync(path.join(root, 'server/app.js'), 'utf8');
  assert.match(rules, /parent: \(\) => \[30 \* 24 \* 60, 90 \* 24 \* 60\]/);
  assert.match(rules, /staff: \(\) => \[12 \* 60, 7 \* 24 \* 60\]/);
  assert.ok(KEEP_MINUTES.parent <= 30 * 24 * 60 && KEEP_MINUTES.teacher <= 12 * 60);

  assert.equal(fresh(1000, 1, 1000 + 60000), true);
  assert.equal(fresh(1000, 1, 1000 + 60001), false);
  assert.equal(fresh(5000, 10, 1000), false, 'a copy from the future is not trusted');
  assert.equal(fresh(NaN, 10, 1000), false);
  assert.equal(fresh(1000, 0, 1000), false);
});

test('1.42.0: which pages may be kept – reading only, and never the private ones', () => {
  for (const url of ['/api/me', '/api/announcements', '/api/events', '/api/events/12', '/api/meetings', '/api/classes/3', '/api/teacher/today', '/api/posts?pupilId=4', '/api/posts?classId=1&status=pending',
    '/api/assignments?pupilId=4', '/api/pupils/4/next-steps', '/api/praise?pupilId=4', '/api/home-reading/4', '/api/spelling', '/api/spelling/9', '/api/times', '/api/times/me', '/api/times/2']) {
    assert.equal(keepable('GET', url), true, url);
  }
  for (const url of ['/api/threads', '/api/threads/5', '/api/messaging/contacts', '/api/forms/mine', '/api/plans/pupil/4', '/api/plan-leads', '/api/admin/users', '/api/admin/settings', '/api/admin/audit', '/api/risks', '/api/risks/3',
    '/api/markbook', '/api/consent/4', '/api/lending/child/4', '/api/clubs', '/api/export', '/api/report/4', '/api/comments/pending', '/api/meetings/slots/3/notes', '/api/meetings/evenings/2', '/api/classes/3/cards',
    '/api/classes/3/seating', '/api/health', '/api/cover', '/api/training', '/api/files/waiting', '/api/pupils/4/book', '/api/me/totp/setup', '/api/spelling/9/results', '/api/times/2/results', '/api/meX', '/files/abc', '/api/videos']) {
    assert.equal(keepable('GET', url), false, url);
  }
  assert.equal(keepable('POST', '/api/announcements'), false, 'only reading');
  assert.equal(keepable('PUT', '/api/me'), false);
});

test('1.42.0: books kept on a device – public collections only, for 30 days', () => {
  assert.equal(bookKeepable({ id: 1, canKeep: true }), true);
  assert.equal(bookKeepable({ id: 1, canKeep: false }), false);
  assert.equal(bookKeepable({ id: 1 }), false, 'without the server’s word, no');
  assert.equal(bookKeepable(null), false);
  const now = Date.UTC(2027, 0, 31);
  assert.equal(bookFresh(now - BOOK_DAYS * DAY, now), true);
  assert.equal(bookFresh(now - BOOK_DAYS * DAY - 1, now), false);
});

test('1.42.0: results that wait to be sent – practice only, each person’s own, 14 days', () => {
  for (const p of ['/api/times/attempt', '/api/spelling/12/attempt', '/api/phonics/attempts']) assert.equal(laterable(p), true, p);
  for (const p of ['/api/posts', '/api/spelling/12', '/api/spelling/x/attempt', '/api/times/attempt/1', '/api/admin/users', '/api/threads/1', '/api/phonics/checks']) assert.equal(laterable(p), false, p);
  const now = Date.UTC(2026, 11, 19);
  let list = laterAdd([], { userId: 4, path: '/api/times/attempt', body: { game: 'sprint' }, now });
  list = laterAdd(list, { userId: 5, path: '/api/phonics/attempts', body: {}, now: now + 1 });
  assert.equal(list.length, 2);
  assert.equal(laterAdd(list, { userId: 4, path: '/api/posts', body: {}, now }).length, 2, 'a path that is not practice is refused');
  assert.equal(laterAdd(list, { userId: 0, path: '/api/times/attempt', body: {}, now }).length, 2, 'nobody signed in: refused');
  assert.deepEqual(laterFor(list, 4, now).map((x) => x.path), ['/api/times/attempt'], 'nobody sends anybody else’s');
  assert.equal(laterFor(list, 4, now + LATER_DAYS * DAY).length, 1);
  assert.equal(laterFor(list, 4, now + LATER_DAYS * DAY + 1).length, 0, 'too old to matter');
  assert.deepEqual(laterPrune([{ userId: 4, path: '/api/admin/users', savedAt: now }, null, 'junk', { path: '/api/times/attempt', savedAt: now }], now), [], 'what was tampered with is dropped');
  assert.deepEqual(laterAdd('junk', { userId: 4, path: '/api/times/attempt', body: 1, now }).length, 1);
  let many = [];
  for (let i = 0; i < LATER_MAX + 20; i++) many = laterAdd(many, { userId: 4, path: '/api/times/attempt', body: { i }, now: now + i });
  assert.equal(many.length, LATER_MAX);
  assert.equal(many[0].body.i, 20, 'the oldest go first');
});

test('1.42.0: the data counter – days, sums and plain sizes', () => {
  assert.equal(dayKey(new Date(2026, 11, 9, 23, 59)), '2026-12-09');
  let log = addUsage({}, '2026-12-19', 1500);
  log = addUsage(log, '2026-12-19', 500.4);
  log = addUsage(log, '2026-12-14', 1000);
  log = addUsage(log, '2026-11-25', 4000);
  log = addUsage(log, '2026-10-01', 9000);
  assert.deepEqual(usageSums(log, '2026-12-19'), { today: 2000, week: 3000, month: 7000 });
  assert.deepEqual(usageSums(log, '2026-12-20'), { today: 0, week: 3000, month: 7000 });
  assert.deepEqual(usageSums(addUsage(log, '2026-12-25', 77), '2026-12-19'), { today: 2000, week: 3000, month: 7000 }, 'a day in the future is not counted');
  assert.deepEqual(addUsage({ junk: 5, '2026-12-19': -3, '2026-12-18': 'x', '2026-12-17': 9 }, '2026-12-19', 0), { '2026-12-17': 9 }, 'only days with real numbers stay');
  assert.deepEqual(addUsage(null, 'not a day', 100), {});
  let long = {};
  for (let i = 0; i < 60; i++) long = addUsage(long, dayKey(new Date(2026, 0, 1 + i)), 10);
  assert.equal(Object.keys(long).length, USAGE_DAYS, 'old days are forgotten');
  assert.equal(Object.keys(long)[0], dayKey(new Date(2026, 0, 1 + 60 - USAGE_DAYS)));
  assert.equal(fmtBytes(0), '0 B');
  assert.equal(fmtBytes(999), '999 B');
  assert.equal(fmtBytes(12400), '12 KB');
  assert.equal(fmtBytes(3440000), '3.4 MB');
  assert.equal(fmtBytes(3440000, 'fr'), '3,4 Mo');
  assert.equal(fmtBytes(12400, 'fr'), '12 ko');
  assert.equal(fmtBytes(3440000, 'de'), '3,4 MB');
  assert.equal(fmtBytes(1.25e9), '1.3 GB');
  assert.equal(fmtBytes(-5), '0 B');
  assert.equal(fmtBytes('junk'), '0 B');
});

test('1.42.0: the service worker lists every file the app needs to open, and never keeps personal data itself', () => {
  const sw = fs.readFileSync(path.join(root, 'web/sw.js'), 'utf8');
  const shell = new Set(JSON.parse(sw.match(/const SHELL = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"')));
  // Every module the start page loads, directly or through another module (dynamic import() calls come later, online).
  const seen = new Set();
  const walk = (f) => {
    if (seen.has(f)) return;
    seen.add(f);
    const src = fs.readFileSync(path.join(root, 'web', f), 'utf8');
    for (const m of src.matchAll(/^\s*import\s+(?:[^'"]*?from\s+)?['"](\.[^'"]+)['"]/gm)) walk(path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1])));
  };
  walk('js/app.js');
  assert.ok(seen.size > 60, 'the walk found the app’s modules');
  assert.deepEqual([...seen].map((f) => '/' + f).filter((f) => !shell.has(f)), [], 'modules missing from SHELL in web/sw.js: without them the app cannot open offline');
  for (const f of shell) if (f !== '/') assert.ok(fs.existsSync(path.join(root, 'web', f)), `${f} is listed in SHELL but does not exist: the worker would fail to install`);
  assert.match(sw, /\^\\\/\(api\|files\|pack\|auth\|\\\.well-known\)\\\//, 'the worker still never answers /api or /files from a cache');
  assert.match(sw, /!k\.startsWith\('nestbox-kept-'\)/, 'kept pages and books survive an update of the app');
  // The page keeps things only through kept.js, and wipes the pages at sign-out and when the session is refused.
  const common = fs.readFileSync(path.join(root, 'web/js/views/common.js'), 'utf8');
  assert.match(common, /await post\('\/api\/logout'\)\.catch\(\(\) => \{\}\);\n\s+await wipeKeptPages\(\);/);
  assert.match(fs.readFileSync(path.join(root, 'web/js/core.js'), 'utf8'), /sign_in_required' && state\.me\) \{ state\.me = null; offlineHooks\?\.wipe\(\);/);
});

async function start() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-offline-'));
  dirs.push(dataDir);
  const app = createApp(loadConfig({ dataDir, baseUrl: 'https://nestbox.school-a.example', jobsEnabled: false, demoEnabled: false, starterBooksSha256: '' }));
  app.db.meta('setup_token_hash', sha256('setup-secret-offline'));
  const server = http.createServer(app.handle);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (token, method, url, body) => {
    const res = await fetch(base + url, { method, headers: { 'X-Nestbox': '1', 'Content-Type': 'application/json', ...(token ? { Cookie: `nb_session=${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, json, text };
  };
  const setup = await call(null, 'POST', '/api/setup', { setupToken: 'setup-secret-offline', schoolName: 'School A', firstName: 'Ada', lastName: 'Admin', email: 'ada@school-a.example', password: 'long enough password', lang: 'en', operator: 'School A' });
  assert.equal(setup.status, 200, setup.text);
  const db = app.db;
  const session = (id, twoStep = 0, kind = 'full') => { const t = randomToken(32); db.run('INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,?,?,600,?)', sha256(t), id, kind, new Date(Date.now() + DAY).toISOString(), twoStep); return t; };
  const adminId = db.get("SELECT id FROM users WHERE email = 'ada@school-a.example'").id;
  db.run('UPDATE schools SET consent_required = 0');
  db.run("UPDATE users SET totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", adminId);
  const person = (role, first) => db.insert("INSERT INTO users(school_id, role, first_name, last_name, email, status, password_hash) VALUES (1,?,?,?,?,'active','x')", role, first, 'Test', role === 'pupil' ? null : `${first.toLowerCase()}@school-a.example`);
  const tom = person('teacher', 'Tom'), awa = person('parent', 'Awa'), mia = person('pupil', 'Mia');
  const cls = db.insert("INSERT INTO classes(school_id, name, qr_token) VALUES (1, 'Class 3', 'qr-offline-test')");
  db.run('INSERT INTO class_staff(class_id, user_id) VALUES (?,?)', cls, tom);
  db.run('INSERT INTO class_pupils(class_id, pupil_id) VALUES (?,?)', cls, mia);
  db.run('INSERT INTO parent_links(parent_id, pupil_id, responsible) VALUES (?,?,1)', awa, mia);
  const book = (title, source) => {
    const id = db.insert("INSERT INTO books(school_id, title, author, lang, age, source, status, created_by) VALUES (1,?,'A. Writer','en','7-8',?,'published',?)", title, source, tom);
    db.run("INSERT INTO book_pages(book_id, position, text) VALUES (?,0,'Once upon a time.')", id);
    db.run('INSERT INTO book_classes(book_id, class_id, assigned_by) VALUES (?,?,?)', id, cls, tom);
    return id;
  };
  const ids = { tom, awa, mia, cls, gutenberg: book('From Project Gutenberg', 'gutenberg'), builtin: book('From the starter list', 'builtin'), own: book('Our class trip', 'own') };
  const t = { admin: session(adminId, 1), teacher: session(tom), parent: session(awa), pupil: session(mia), pupilCode: session(mia, 0, 'pupil') };
  return { app, call, t, ids, stop: () => { server.close(); db.close(); } };
}

test('1.42.0: the school’s low-data default, the switch for offline reading, and which books may be kept', async () => {
  const s = await start();
  try {
    const { call, t, ids } = s;
    // The default: off, and reading offline allowed.
    let me = (await call(t.parent, 'GET', '/api/me')).json;
    assert.equal(me.school.lowData, false);
    assert.equal(me.sessionKind, 'full');
    assert.equal(keepMinutes(me), 7 * 24 * 60, 'the rules read the server’s answer as it is');
    assert.equal(keepMinutes((await call(t.teacher, 'GET', '/api/me')).json), 12 * 60);
    assert.equal(keepMinutes((await call(t.admin, 'GET', '/api/me')).json), 0);
    assert.equal(keepMinutes((await call(t.pupil, 'GET', '/api/me')).json), 0);
    assert.equal((await call(t.pupilCode, 'GET', '/api/me')).json.sessionKind, 'pupil');

    // Only an admin changes the school's default.
    assert.equal((await call(t.teacher, 'PUT', '/api/admin/settings', { lowData: true })).status, 403);
    assert.equal((await call(t.admin, 'PUT', '/api/admin/settings', { lowData: true })).status, 200);
    assert.equal((await call(t.admin, 'GET', '/api/admin/settings')).json.settings.lowData, 1);
    me = (await call(t.parent, 'GET', '/api/me')).json;
    assert.equal(me.school.lowData, true, 'every device of the school follows, unless it chose otherwise');
    assert.equal(lowDataOn({ device: '', school: me.school.lowData }), true);
    assert.equal((await call(t.admin, 'PUT', '/api/admin/settings', { lowData: false })).status, 200);
    assert.equal((await call(t.pupil, 'GET', '/api/me')).json.school.lowData, false);

    // Reading offline is a feature the school can switch off; it is listed with the others.
    const settings = (await call(t.admin, 'GET', '/api/admin/settings')).json;
    assert.ok(settings.features.list.some((f) => f.key === 'offline_reading' && f.group === 'families'));
    assert.equal((await call(t.admin, 'PUT', '/api/admin/settings', { featuresOff: ['offline_reading'] })).status, 200);
    me = (await call(t.parent, 'GET', '/api/me')).json;
    assert.deepEqual(me.school.featuresOff, ['offline_reading']);
    assert.equal(keepMinutes(me), 0);
    assert.equal((await call(t.parent, 'GET', '/api/announcements')).status, 200, 'switching it off refuses no request: the pages are simply not kept');
    assert.equal((await call(t.admin, 'PUT', '/api/admin/settings', { featuresOff: [] })).status, 200);

    // A book from a public collection may be kept; one the school wrote may not.
    for (const [key, can] of [['gutenberg', true], ['builtin', true], ['own', false]]) {
      const b = (await call(t.pupil, 'GET', `/api/bookshelf/${ids[key]}`)).json;
      assert.equal(b.book.canKeep, can, key);
      assert.equal(bookKeepable(b.book), can, key);
      assert.equal(b.book.age, '7-8', 'the reader on the device needs the age for the size of the letters');
    }

    // Every page on the list of pages that may be kept exists and answers the person it is meant for.
    for (const url of ['/api/me', '/api/announcements', '/api/events', '/api/meetings', `/api/posts?pupilId=${ids.mia}`, `/api/assignments?pupilId=${ids.mia}`, `/api/pupils/${ids.mia}/next-steps`,
      `/api/praise?pupilId=${ids.mia}`, `/api/home-reading/${ids.mia}`, `/api/spelling?pupilId=${ids.mia}`, `/api/times?pupilId=${ids.mia}`]) {
      assert.equal(keepable('GET', url), true, url);
      const res = await call(t.parent, 'GET', url);
      assert.equal(res.status, 200, `parent ${url}: ${res.text}`);
    }
    for (const url of ['/api/teacher/today', `/api/classes/${ids.cls}`, `/api/posts?classId=${ids.cls}&status=pending`, '/api/events', '/api/meetings']) {
      assert.equal(keepable('GET', url), true, url);
      assert.equal((await call(t.teacher, 'GET', url)).status, 200, `teacher ${url}`);
    }

    // A result kept on the device arrives later exactly as it would have arrived at once.
    const sent = await call(t.pupilCode, 'POST', '/api/times/attempt', { setId: null, tables: [2], game: 'sprint', items: [{ t: 2, f: 3, op: 'x', given: 6, ms: 900 }] });
    assert.equal(sent.status, 200, sent.text);
    assert.equal(laterable('/api/times/attempt'), true);
  } finally { s.stop(); }
});
