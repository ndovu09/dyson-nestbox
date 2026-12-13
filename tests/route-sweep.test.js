// Every route, every role, odd input (1.33.0): each of the server's routes is called as a visitor, a pupil, a parent,
// a teacher and an admin, with an empty body, a plausible body, a body of the wrong types, a body that is not an
// object, and an id that does not exist. Whatever comes in, the server must answer with a status below 500 – a
// mistake by the caller is the caller's (4xx), never a server error – and must keep working afterwards.
// This is the dynamic analysis run before every release (docs/developers/releasing.md), alongside the fuzzer.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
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

let app, server, base, dataDir;
const realFetch = globalThis.fetch;
const SETUP = 'setup-secret-sweep';
const ids = {};

// Nothing goes on the internet: only requests to the test server itself are let through.
globalThis.fetch = (url, opts) => (String(url).startsWith(base) ? realFetch(url, opts) : Promise.reject(Object.assign(new Error('offline'), { code: 'ENOTFOUND' })));

class Client {
  constructor(token) { this.token = token; }
  async req(method, url, body, { raw } = {}) {
    const headers = { 'X-Nestbox': '1' };
    if (this.token) headers.Cookie = `nb_session=${this.token}`;
    let payload;
    if (raw !== undefined) { payload = raw; headers['Content-Type'] = 'application/json'; }
    else if (body !== undefined && method !== 'GET') { payload = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
    const res = await realFetch(base + url, { method, headers, body: payload, redirect: 'manual', signal: AbortSignal.timeout(10000) });
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json().catch(() => null) : await res.arrayBuffer();
    return { status: res.status, data };
  }
}

/** A session made straight in the database, so each role is signed in (with two-step sign-in done) for the whole sweep. */
function signIn(userId) {
  const token = randomToken(32);
  app.db.run("INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,'full',?,600,1)", sha256(token), userId, new Date(Date.now() + 86400000).toISOString());
  return { token, userId };
}
/** Before each route: the people are signed in and active again, whatever the route before did to them. */
function restore(who) {
  for (const w of Object.values(who)) {
    if (!w) continue;
    if (!app.db.get('SELECT 1 AS x FROM sessions WHERE id = ?', sha256(w.token))) {
      app.db.run("INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,'full',?,600,1)", sha256(w.token), w.userId, new Date(Date.now() + 86400000).toISOString());
    }
    app.db.run("UPDATE users SET status = 'active', paused = 0, locked_until = NULL, failed_logins = 0 WHERE id = ?", w.userId);
    app.db.run("UPDATE sessions SET acting_role = '', acting_pupil = NULL WHERE id = ?", sha256(w.token));
  }
  // The pupil's family has agreed, and the teacher runs the library desk too, so the routes behind those checks are reached.
  app.db.run('UPDATE schools SET consent_required = 0');
  if (ids.teacherId) app.db.run('UPDATE users SET is_librarian = 1 WHERE id = ?', ids.teacherId);
  app.limiter.map.clear();
}

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-sweep-'));
  const cfg = loadConfig({ dataDir, baseUrl: 'http://localhost', jobsEnabled: false, demoEnabled: false, starterBooksSha256: '' });
  app = createApp(cfg);
  app.fetchUrl = async () => { throw Object.assign(new Error('offline'), { code: 'import_failed_network' }); };
  app.fetch = globalThis.fetch;
  app.db.meta('setup_token_hash', sha256(SETUP));
  server = http.createServer(app.handle);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); app.db.close(); fs.rmSync(dataDir, { recursive: true, force: true }); globalThis.fetch = realFetch; });

const PLAUSIBLE = () => ({
  id: 1, name: 'Sweep test', title: 'Sweep test', body: 'Hello from the sweep.', text: 'Hello', note: 'A note', notes: 'Notes',
  description: 'Described', label: 'Label', subject: 'Maths', lang: 'en', status: 'approved', kind: 'note', role: 'teacher', mode: 'school',
  classId: ids.classId, classIds: [ids.classId], pupilId: ids.pupilId, pupilIds: [ids.pupilId], userId: ids.teacherId, userIds: [ids.teacherId],
  staffId: ids.teacherId, staffIds: [ids.teacherId], childIds: [ids.pupilId], firstName: 'Sam', lastName: 'Sweep', email: 'sam.sweep@school.lu',
  yearGroup: '2', yearGroups: ['2'], date: '2027-01-15', day: '2027-01-15', dueDate: '2027-01-15', startsOn: '2027-01-11', endsOn: '2027-01-15',
  starts: '2027-01-15T09:00', ends: '2027-01-15T10:00', startsAt: '2027-01-15T09:00:00Z', start: '09:00', end: '10:00', minutes: 20, seconds: 30,
  on: true, open: true, active: true, shared: true, checked: true, force: false, answer: 'yes', answers: { 1: 'yes' }, questions: [{ text: 'Why?', kind: 'text' }],
  items: [{ text: 'One' }], words: ['cat', 'dog'], values: { a: 1 }, data: {}, config: {}, code: '1234', pin: '1234', password: 'long enough password 1',
  url: 'https://example.org/page', linkUrl: 'https://example.org/', price: 4.5, pages: 10, author: 'An Author', isbn: '9782070612758', barcode: 'SW-1',
  location: 'Shelf A', room: 'Room 1', place: 'Hall', value: 'x', version: '1.0.0', from: 'task', to: 'en', who: 'all', targets: ['all'], marks: 3,
});
const WRONG = () => Object.fromEntries(Object.keys(PLAUSIBLE()).map((k, i) => [k, [{}, [], 'x'.repeat(5000), -1, null, true, 1e308][i % 7]]));
const paramValue = (name) => ({ classId: ids.classId, pupilId: ids.pupilId, pid: ids.pupilId, userId: ids.teacherId, parentId: ids.parentId }[name] ?? 1);

test('setup: a school with an admin, a teacher, a parent and a pupil', async () => {
  const anon = new Client();
  const r = await anon.req('POST', '/api/setup', { setupToken: SETUP, schoolName: 'Sweep School', firstName: 'Ada', lastName: 'Admin', email: 'ada@school.lu', password: 'long enough password' });
  assert.equal(r.status, 200);
  ids.adminId = app.db.get("SELECT id FROM users WHERE email = 'ada@school.lu'").id;
  app.db.run("UPDATE users SET totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", ids.adminId);
  const admin = new Client(signIn(ids.adminId).token);
  ids.classId = (await admin.req('POST', '/api/admin/classes', { name: 'Robin Class', yearGroup: '2' })).data.id;
  ids.teacherId = (await admin.req('POST', '/api/admin/users', { role: 'teacher', firstName: 'Tia', lastName: 'Teacher', email: 'tia@school.lu', classIds: [ids.classId] })).data.user.id;
  ids.pupilId = (await admin.req('POST', '/api/admin/users', { role: 'pupil', firstName: 'Pia', lastName: 'Pupil', classIds: [ids.classId], yearGroup: '2' })).data.user.id;
  ids.parentId = (await admin.req('POST', '/api/admin/users', { role: 'parent', firstName: 'Pol', lastName: 'Parent', email: 'pol@home.lu', childIds: [ids.pupilId] })).data.user.id;
  for (const id of [ids.teacherId, ids.parentId]) app.db.run("UPDATE users SET status = 'active' WHERE id = ?", id);
  assert.equal((await admin.req('POST', `/api/consent/${ids.pupilId}/paper`, { label: 'Enrolment form', allParents: true, answers: { account: 1, photos: 1, voice: 1, share: 1, yearbook: 1 } })).status, 200);
  assert.ok(ids.classId && ids.teacherId && ids.pupilId && ids.parentId);
});

test('every route answers every role and every odd input without a server error', { timeout: 600000 }, async () => {
  const who = { admin: signIn(ids.adminId), teacher: signIn(ids.teacherId), parent: signIn(ids.parentId), pupil: signIn(ids.pupilId) };
  const clients = { visitor: new Client(), ...Object.fromEntries(Object.entries(who).map(([k, v]) => [k, new Client(v.token)])) };
  // Routes that change who is signed in go last; deletions go after everything else.
  const order = (r) => (r.method === 'DELETE' ? 2 : /logout|leave|delete-account|erase/.test(r.parts.join('/')) ? 1 : 0);
  const routes = [...app.router.routes].filter((r) => r.parts[1] === 'api').sort((a, b) => order(a) - order(b));
  const problems = [];
  let calls = 0;
  // Two rounds: the second finds the things the first one made (a post, a book, a meeting…) and goes further into them.
  for (const round of [1, 2]) for (const r of routes) {
    const fill = (bad) => r.parts.map((p) => (p.startsWith(':') ? (bad ? encodeURIComponent(bad) : paramValue(p.slice(1))) : p)).join('/');
    const tries = [['visitor', fill(), undefined]];
    for (const role of round === 1 ? ['pupil', 'parent', 'teacher', 'admin'] : ['teacher', 'admin']) {
      tries.push([role, fill(), {}], [role, fill(), PLAUSIBLE()]);
      if (r.method !== 'GET') tries.push([role, fill(), WRONG()], [role, fill(), undefined, '[1,2,3]'], [role, fill(), undefined, '{"broken":']);
      if (r.parts.some((p) => p.startsWith(':'))) tries.push([role, fill('999999'), {}], [role, fill('x y%'), {}]);
    }
    for (const [role, url, body, raw] of tries) {
      restore(who);
      const q = r.method === 'GET' && body ? '?' + new URLSearchParams({ classId: ids.classId, pupilId: ids.pupilId, q: 'a', page: '1', view: 'all', format: 'csv', lang: 'fr', from: '2027-01-01', to: '2027-01-31' }) : '';
      calls++;
      let res;
      try { res = await clients[role].req(r.method, url + q, body, { raw }); } catch (e) { problems.push(`${role} ${r.method} ${url}: ${e.name}`); continue; }
      if (res.status >= 500) problems.push(`${role} ${r.method} ${url}${raw ? ' (raw ' + raw + ')' : body && Object.keys(body).length ? ' (body)' : ''}: ${res.status} ${res.data?.error || ''}`);
    }
  }
  assert.ok(calls > 10000, `${calls} calls`);
  assert.deepEqual(problems, [], `server errors:\n${problems.join('\n')}`);
  restore(who);
  assert.equal((await clients.admin.req('GET', '/api/me')).status, 200, 'the server still works afterwards');
});
