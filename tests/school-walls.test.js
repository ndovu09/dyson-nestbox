// The walls between schools, and between families (1.35.2). One server can hold several schools, and one school
// holds many families. Two sweeps over every route of the server:
//   1. School "Vexolt" fills itself with things (every route that adds or changes). Then a visitor and the pupil,
//      parent, teacher and admin of school "Brimsy" call every route with Vexolt's ids – in the address, in the
//      query and in the body. No answer may contain a word of Vexolt's, and no row of Vexolt's may be different
//      afterwards.
//   2. Inside one school, the pupil and the parent of one family call every route with the ids of another class and
//      family. No answer may contain a word of that family's.
// The routes are read from the router, so a route added later is swept without anybody remembering to add it here.
// The check of 17 December 2026 that this test was written from found two answers that crossed the wall (a pupil's
// name through /api/plans/pupil/:pupilId, and the list of sent e-mails); both are closed and stay closed with this.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../server/config.js';
import { createApp } from '../server/app.js';
import { sha256, randomToken } from '../server/security.js';

const realFetch = globalThis.fetch;
const realError = console.error;
const SETUP = 'setup-secret-walls';
let app, server, base, dataDir;

class Client {
  constructor(token) { this.token = token; }
  async req(method, url, body) {
    const headers = { 'X-Nestbox': '1' };
    if (this.token) headers.Cookie = `nb_session=${this.token}`;
    let payload;
    if (body !== undefined && method !== 'GET') { payload = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
    const res = await realFetch(base + url, { method, headers, body: payload, redirect: 'manual', signal: AbortSignal.timeout(10000) });
    return { status: res.status, text: Buffer.from(await res.arrayBuffer()).toString('latin1') };
  }
}

function start(multiSchool = false) {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-walls-'));
  app = createApp(loadConfig({ dataDir, baseUrl: 'http://localhost', jobsEnabled: false, demoEnabled: false, starterBooksSha256: '', multiSchool }));
  app.fetchUrl = async () => { throw Object.assign(new Error('offline'), { code: 'import_failed_network' }); };
  app.fetch = globalThis.fetch;
  app.db.meta('setup_token_hash', sha256(SETUP));
  server = http.createServer(app.handle);
  return new Promise((r) => server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; r(); }));
}
function stop() { server.close(); app.db.close(); fs.rmSync(dataDir, { recursive: true, force: true }); }

before(() => {
  // Nothing goes on the internet, and the mail and job errors that the odd input causes are not printed.
  globalThis.fetch = (url, opts) => (String(url).startsWith(base) ? realFetch(url, opts) : Promise.reject(Object.assign(new Error('offline'), { code: 'ENOTFOUND' })));
  console.error = () => {};
});
after(() => { globalThis.fetch = realFetch; console.error = realError; });

const signIn = (userId) => {
  const token = randomToken(32);
  app.db.run("INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,'full',?,600,1)", sha256(token), userId, new Date(Date.now() + 86400000).toISOString());
  return { token, userId };
};
/** Before each call: everybody is signed in and active again, whatever the call before did to them. */
function restore(...groups) {
  for (const g of groups) for (const w of Object.values(g.who)) {
    if (!app.db.get('SELECT 1 AS x FROM sessions WHERE id = ?', sha256(w.token))) {
      app.db.run("INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,'full',?,600,1)", sha256(w.token), w.userId, new Date(Date.now() + 86400000).toISOString());
    }
    app.db.run("UPDATE users SET status = 'active', paused = 0, locked_until = NULL, failed_logins = 0 WHERE id = ?", w.userId);
    app.db.run("UPDATE sessions SET acting_role = '', acting_pupil = NULL WHERE id = ?", sha256(w.token));
  }
  app.db.run('UPDATE schools SET consent_required = 0');
  app.limiter.map.clear();
}

/** A body that fits most routes, pointing at one group's class, pupil and teacher, with the group's word in every text. */
const bodyFor = (g, word) => ({
  id: 1, name: `${word} name`, title: `${word} title`, body: `${word} body text.`, text: `${word} text`, note: `${word} note`, notes: `${word} notes`,
  description: `${word} described`, label: `${word} label`, subject: 'Maths', lang: 'en', status: 'approved', kind: 'note', role: 'teacher', mode: 'school',
  classId: g.classId, classIds: [g.classId], pupilId: g.pupilId, pupilIds: [g.pupilId], userId: g.teacherId, userIds: [g.teacherId],
  staffId: g.teacherId, staffIds: [g.teacherId], childIds: [g.pupilId], firstName: `${word}first`, lastName: `${word}last`, email: `${word.toLowerCase()}.new@school.lu`,
  yearGroup: '2', yearGroups: ['2'], date: '2027-01-15', day: '2027-01-15', dueDate: '2027-01-15', startsOn: '2027-01-11', endsOn: '2027-01-15',
  starts: '2027-01-15T09:00', ends: '2027-01-15T10:00', startsAt: '2027-01-15T09:00:00Z', start: '09:00', end: '10:00', minutes: 20, seconds: 30,
  on: true, open: true, active: true, shared: false, checked: true, force: false, answer: 'yes', answers: { 1: 'yes' }, questions: [{ text: `${word} why?`, kind: 'text', type: 'short', answer: 'x' }],
  items: [{ text: `${word} one` }], words: ['cat', 'dog'], values: { a: 1 }, data: {}, config: {}, code: '1234', pin: '1234', password: 'long enough password 1',
  url: 'https://example.org/page', linkUrl: 'https://example.org/', price: 4.5, pages: 10, author: `${word} author`, isbn: '9782070612758', barcode: `${word}-1`,
  location: 'Shelf A', room: 'Room 1', place: 'Hall', value: 'x', version: '1.0.0', from: 'task', to: 'en', marks: 3,
});
const queryFor = (g, word) => '?' + new URLSearchParams({ classId: g.classId, pupilId: g.pupilId, class: g.classId, pupil: g.pupilId, userId: g.teacherId, q: word, page: '1', view: 'all', from: '2026-01-01', to: '2027-12-31' });
const address = (r, g, other) => r.parts.map((p) => (p.startsWith(':') ? ({ classId: g.classId, pupilId: g.pupilId, pid: g.pupilId, userId: g.teacherId, parentId: g.parentId }[p.slice(1)] ?? other) : p)).join('/');
// Routes that end, delete or sign out are left out while a group fills itself, so that what it made is still there.
const ends = (r) => r.method === 'DELETE' || /logout|leave|delete|erase|remove|reset|move-up|archive|\/end$|cancel|close|withdraw|pause|restore|import|password|two-step|totp|switch|acting/.test(r.parts.join('/'));
const apiRoutes = () => [...app.router.routes].filter((r) => r.parts[1] === 'api');

/** A class with a teacher, a pupil and the pupil's parent, made by the school's admin. */
async function makeClass(admin, word, librarian = false) {
  const g = {};
  const made = async (b) => JSON.parse((await admin.req('POST', '/api/admin/users', b)).text).user.id;
  g.classId = JSON.parse((await admin.req('POST', '/api/admin/classes', { name: `${word} Class`, yearGroup: '2' })).text).id;
  g.teacherId = await made({ role: 'teacher', firstName: `${word}tia`, lastName: `${word}teacher`, email: `${word.toLowerCase()}.tia@school.lu`, classIds: [g.classId] });
  g.pupilId = await made({ role: 'pupil', firstName: `${word}pia`, lastName: `${word}pupil`, classIds: [g.classId], yearGroup: '2' });
  g.parentId = await made({ role: 'parent', firstName: `${word}pol`, lastName: `${word}parent`, email: `${word.toLowerCase()}.pol@home.lu`, childIds: [g.pupilId] });
  for (const id of [g.teacherId, g.parentId]) app.db.run("UPDATE users SET status = 'active' WHERE id = ?", id);
  await admin.req('POST', `/api/consent/${g.pupilId}/paper`, { label: 'Enrolment form', allParents: true, answers: { account: 1, photos: 1, voice: 1, share: 1, yearbook: 1 } });
  // In the sweep between schools the teacher also runs the library desk, so the school has a catalogue to protect.
  // Not in the sweep between families: the catalogue is the whole school's, and every family may read it.
  if (librarian) app.db.run('UPDATE users SET is_librarian = 1 WHERE id = ?', g.teacherId);
  g.who = { teacher: signIn(g.teacherId), parent: signIn(g.parentId), pupil: signIn(g.pupilId) };
  g.clients = Object.fromEntries(Object.entries(g.who).map(([k, v]) => [k, new Client(v.token)]));
  return g;
}
/** A school with its admin, written straight into the database (on a server with several schools the platform admin makes them). */
async function makeSchool(word) {
  const schoolId = app.db.insert('INSERT INTO schools(name, slug, default_lang, operator) VALUES (?,?,?,?)', `${word} School`, word.toLowerCase(), 'en', `${word} School`);
  const adminId = app.db.insert("INSERT INTO users(school_id, role, first_name, last_name, email, status, lang) VALUES (?,'admin',?,?,?,'active','en')",
    schoolId, `${word}ada`, `${word}admin`, `${word.toLowerCase()}.admin@school.lu`);
  app.db.run("UPDATE users SET totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", adminId);
  const adminSession = signIn(adminId);
  const g = await makeClass(new Client(adminSession.token), word, true);
  g.schoolId = schoolId; g.adminId = adminId;
  g.who.admin = adminSession; g.clients.admin = new Client(adminSession.token);
  return g;
}
/** Every row of every table, to see afterwards which ones are different. Sessions, logs and queues change by themselves. */
function snapshot() {
  const tables = app.db.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").map((t) => t.name)
    .filter((t) => !['sessions', 'audit', 'outbox', 'meta', 'tokens', 'jobs'].includes(t));
  const out = {};
  for (const t of tables) { out[t] = new Map(); for (const row of app.db.all(`SELECT rowid AS _rid, * FROM "${t}"`)) out[t].set(row._rid, JSON.stringify(row)); }
  return out;
}
const around = (text, mark) => { const i = text.search(mark); return text.slice(Math.max(0, i - 60), i + 80).replace(/\s+/g, ' '); };

test('a school cannot read or change anything of another school on the same server', { timeout: 600000 }, async () => {
  await start(true);
  try {
    const set = await new Client().req('POST', '/api/setup', { setupToken: SETUP, schoolName: 'Platform', firstName: 'Petra', lastName: 'Platform', email: 'petra@host.lu', password: 'long enough password' });
    assert.equal(set.status, 200, set.text);
    const A = await makeSchool('Vexolt');
    const B = await makeSchool('Brimsy');
    const routes = apiRoutes();
    let made = 0;
    for (const round of [1, 2]) for (const r of routes) {
      if (r.method === 'GET' || ends(r)) continue;
      for (const role of ['teacher', 'admin', 'parent', 'pupil']) {
        restore(A);
        const res = await A.clients[role].req(r.method, address(r, A, 1), bodyFor(A, 'Vexolt')).catch(() => null);
        if (res && res.status < 300) made++;
      }
    }
    restore(A, B);
    assert.ok(made > 150, `Vexolt School has things to protect (${made} changes went through)`);
    const beforeRows = snapshot();
    const leaks = [];
    let calls = 0;
    for (const r of routes) {
      const hasId = r.parts.some((p) => p.startsWith(':'));
      for (const role of ['visitor', 'pupil', 'parent', 'teacher', 'admin']) for (const other of hasId ? [1, 2, 3] : [1]) {
        restore(A, B);
        const client = role === 'visitor' ? new Client() : B.clients[role];
        const url = address(r, A, other) + (r.method === 'GET' ? queryFor(A, 'Vexolt') : '');
        calls++;
        const res = await client.req(r.method, url, r.method === 'GET' ? undefined : bodyFor(A, 'Brimsy')).catch(() => null);
        if (res && res.status >= 200 && res.status < 300 && /vexolt/i.test(res.text)) leaks.push(`${role} ${r.method} ${url.split('?')[0]} → ${res.status}: …${around(res.text, /vexolt/i)}…`);
      }
    }
    assert.ok(calls > 2500, `${calls} calls`);
    assert.deepEqual(leaks, [], `answers to Brimsy School that contain Vexolt School's words:\n${leaks.join('\n')}`);
    const afterRows = snapshot();
    const brimsy = new Set(app.db.all('SELECT id FROM users WHERE school_id = ?', B.schoolId).map((x) => x.id));
    const touched = [];
    for (const [t, rows] of Object.entries(beforeRows)) for (const [rid, row] of rows) {
      const now = afterRows[t].get(rid);
      if (now === row) continue;
      const o = JSON.parse(row);
      if (o.school_id === B.schoolId || (t === 'users' && brimsy.has(o.id)) || (t === 'schools' && o.id === B.schoolId)) continue; // Brimsy's own
      if (o.school_id === undefined && ['user_id', 'pupil_id', 'parent_id', 'staff_id', 'created_by', 'author_id'].some((k) => brimsy.has(o[k]))) continue;
      const n = now ? JSON.parse(now) : null;
      touched.push(`${t} #${o.id ?? rid} ${n ? 'changed: ' + Object.keys(o).filter((k) => String(o[k]) !== String(n[k])).join(', ') : 'deleted'}`);
    }
    assert.deepEqual(touched, [], `rows of Vexolt School that Brimsy School changed:\n${touched.join('\n')}`);
  } finally { stop(); }
});

test('a pupil and a parent cannot read anything of another family in their own school', { timeout: 600000 }, async () => {
  await start();
  try {
    const r0 = await new Client().req('POST', '/api/setup', { setupToken: SETUP, schoolName: 'One School', firstName: 'Ada', lastName: 'Admin', email: 'ada@school.lu', password: 'long enough password' });
    assert.equal(r0.status, 200, r0.text);
    const adminId = app.db.get("SELECT id FROM users WHERE email = 'ada@school.lu'").id;
    app.db.run("UPDATE users SET totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", adminId);
    const admin = new Client(signIn(adminId).token);
    const Z = await makeClass(admin, 'Zorvik');   // the family that is looked for
    const Y = await makeClass(admin, 'Yelmar');   // the family that looks
    const routes = apiRoutes();
    let made = 0;
    for (const round of [1, 2]) for (const r of routes) {
      if (r.method === 'GET' || ends(r) || r.parts[2] === 'admin' || r.parts[2] === 'platform') continue;
      for (const role of ['teacher', 'pupil', 'parent']) {
        restore(Z);
        const res = await Z.clients[role].req(r.method, address(r, Z, 1), bodyFor(Z, 'Zorvik')).catch(() => null);
        if (res && res.status < 300) made++;
      }
    }
    restore(Z, Y);
    assert.ok(made > 80, `the Zorvik family has things to protect (${made} changes went through)`);
    const seen = new Map();
    let calls = 0;
    for (const r of routes) {
      const hasId = r.parts.some((p) => p.startsWith(':'));
      for (const role of ['pupil', 'parent']) for (const other of hasId ? [1, 2, 3, 4] : [1]) {
        restore(Z, Y);
        const url = address(r, Z, other) + (r.method === 'GET' ? queryFor(Z, 'Zorvik') : '');
        calls++;
        const res = await Y.clients[role].req(r.method, url, r.method === 'GET' ? undefined : bodyFor(Z, 'Yelmar')).catch(() => null);
        const key = `${role} ${r.method} /${r.parts.join('/')}`;
        if (res && res.status >= 200 && res.status < 300 && /zorvik/i.test(res.text) && !seen.has(key)) seen.set(key, `${key} → …${around(res.text, /zorvik/i)}…`);
      }
    }
    assert.ok(calls > 1500, `${calls} calls`);
    assert.deepEqual([...seen.values()], [], `answers to the Yelmar pupil or parent that contain the Zorvik family's words:\n${[...seen.values()].join('\n')}`);
  } finally { stop(); }
});

test('names that start with a dot are never answered with the app\'s page', async () => {
  await start();
  try {
    const get = (p) => realFetch(base + p, { redirect: 'manual' });
    // A page of the app: the same shell for any address without a file ending.
    const page = await get('/some/page');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<!doctype html>/i);
    // What scanners look for. Before 1.35.2 these were answered "200 OK" with the app's page.
    for (const p of ['/.env', '/.git/config', '/.aws/credentials', '/backup/.htpasswd', '/.well-known/nothing-here']) {
      const r = await get(p);
      assert.equal(r.status, 404, p);
      assert.doesNotMatch(await r.text(), /<html/i, p);
    }
    // The real well-known files are still there.
    assert.equal((await get('/.well-known/security.txt')).status, 200);
    assert.equal((await get('/.well-known/dyson-nestbox.json')).status, 200);
  } finally { stop(); }
});
