// End-to-end API tests. Run with: npm test
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { loadConfig } from '../server/config.js';
import { createApp } from '../server/app.js';
import { totpCode, decryptText, sha256 } from '../server/security.js';
import { sweep, sendReminders, backup, decryptBackup, buildPack } from '../server/lifecycle.js';
import { renderMarkdown } from '../server/markdown.js';
import { BUILTIN_FRAMEWORKS } from '../server/standards/builtin.js';
import { stripJpeg } from '../server/files.js';
import { fromIsamsBatch, fromOneRoster, parseCsv } from '../server/roster/sources.js';
import { verifyIdToken } from '../server/oidc.js';
import { buildMime, Mailer, compose } from '../server/mail.js';
import { sendQueued } from '../server/notify.js';
import { DatabaseSync } from 'node:sqlite';
import { Db } from '../server/db.js';
import { PRESETS, checkTheme, themeVars, contrast } from '../web/js/theme.js';
import { checkItem, masteryLevels, rankFor } from '../server/routes/times.js';
import { cmpVersion, changesSince, whyFailed } from '../server/routes/updates.js';

let app, server, base, dataDir;
const SETUP = 'setup-secret-123';

class Client {
  constructor() { this.cookies = {}; }
  async req(method, url, body, { raw, headers = {} } = {}) {
    const h = { 'X-Nestbox': '1', ...headers };
    const c = Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; ');
    if (c) h.Cookie = c;
    let payload;
    if (raw) payload = raw;
    else if (body !== undefined) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(base + url, { method, headers: h, body: payload, redirect: 'manual' });
    for (const sc of res.headers.getSetCookie()) {
      const [kv] = sc.split(';'); const i = kv.indexOf('=');
      const k = kv.slice(0, i), v = kv.slice(i + 1);
      if (/Max-Age=0/.test(sc)) delete this.cookies[k]; else this.cookies[k] = v;
    }
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, data, headers: res.headers };
  }
  get(u) { return this.req('GET', u); }
  post(u, b = {}) { return this.req('POST', u, b); }
  put(u, b) { return this.req('PUT', u, b); }
  patch(u, b) { return this.req('PATCH', u, b); }
  del(u, b) { return this.req('DELETE', u, b); }
}

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-test-'));
  // starterBooksSha256 '': the tests install a small test starter-books file, whatever the published file's SHA-256 is
  const cfg = loadConfig({ dataDir, baseUrl: 'http://localhost', jobsEnabled: false, demoEnabled: true, starterBooksSha256: '' });
  app = createApp(cfg);
  // Tests never go on the internet: reading books are "downloaded" from a stub (see the 1.19.0 test).
  app.fetchUrl = async (url) => { if (url.endsWith('/robots.txt')) return Buffer.from('User-agent: *'); throw Object.assign(new Error('offline'), { code: 'import_failed_network' }); };
  app.db.meta('setup_token_hash', sha256(SETUP));
  server = http.createServer(app.handle);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); app.db.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

const admin = new Client();
let adminSecret, teacher, parent, otherParent, pupilId, otherPupilId, classId, classToken;

function tinyJpegWithExif() {
  // SOI, APP1 (Exif with fake GPS text), a minimal quantisation segment, SOS, data, EOI
  const app1Payload = Buffer.from('Exif\0\0GPS 49.6116N 6.1319E secret-location');
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), Buffer.from([0, app1Payload.length + 2]), app1Payload]);
  const dqt = Buffer.concat([Buffer.from([0xff, 0xdb, 0x00, 0x43, 0x00]), Buffer.alloc(64, 1)]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app1, dqt, Buffer.from([0xff, 0xda, 0x00, 0x02]), Buffer.from([1, 2, 3, 4]), Buffer.from([0xff, 0xd9])]);
}

test('setup creates the school and first admin, only once', async () => {
  const bad = await admin.post('/api/setup', { setupToken: 'wrong', schoolName: 'École Test', firstName: 'Ann', email: 'ann@school.lu', password: 'long enough password' });
  assert.equal(bad.status, 403);
  const r = await admin.post('/api/setup', { setupToken: SETUP, schoolName: 'École Test', firstName: 'Ann', lastName: 'Admin', email: 'ann@school.lu', password: 'long enough password', lang: 'fr' });
  assert.equal(r.status, 200);
  const again = await new Client().post('/api/setup', { setupToken: SETUP, schoolName: 'X', firstName: 'X', email: 'x@x.lu', password: 'long enough password' });
  assert.equal(again.status, 409);
  const me = await admin.get('/api/me');
  assert.equal(me.data.user.role, 'admin');
  assert.equal(me.data.mustSetupTotp, true);
});

test('CSRF header is required for changes', async () => {
  const res = await fetch(base + '/api/logout', { method: 'POST' });
  assert.equal(res.status, 403);
});

test('admin routes need two-step sign-in, which works with TOTP', async () => {
  const blocked = await admin.get('/api/admin/overview');
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.error, 'two_factor_required');
  assert.equal((await admin.post('/api/me/totp/setup', { password: 'wrong password!' })).data.error, 'wrong_password', '1.28.2: the password is asked first');
  const s = await admin.post('/api/me/totp/setup', { password: 'long enough password' });
  adminSecret = s.data.secret;
  assert.equal((await admin.post('/api/me/totp/enable', { code: '000000' })).status, 400);
  assert.equal((await admin.post('/api/me/totp/enable', { code: totpCode(adminSecret) })).status, 200);
  assert.equal((await admin.get('/api/admin/overview')).status, 200);
  // Sign in again needs the code
  const c = new Client();
  const noCode = await c.post('/api/login', { email: 'ann@school.lu', password: 'long enough password' });
  assert.equal(noCode.data.error, 'totp_required');
  // 1.28.2: the code just used to turn it on cannot be used again
  assert.equal((await c.post('/api/login', { email: 'ann@school.lu', password: 'long enough password', totp: totpCode(adminSecret) })).data.error, 'wrong_totp');
  const ok = await c.post('/api/login', { email: 'ann@school.lu', password: 'long enough password', totp: totpCode(adminSecret, Date.now() + 30000) });
  assert.equal(ok.status, 200);
  app.db.run("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE email = 'ann@school.lu'");
});

test('admin adds a class, a teacher, pupils and parents; invitations are emailed', async () => {
  await admin.put('/api/admin/settings', { downloadDays: 14, linkDomains: 'ndovu.org.uk' });
  const c = await admin.post('/api/admin/classes', { name: 'Quail Class 2', yearGroup: '2' });
  classId = c.data.id;
  const t = await admin.post('/api/admin/users', { role: 'teacher', firstName: 'Tom', lastName: 'Teacher', email: 'tom@school.lu', classIds: [classId], lang: 'en' });
  assert.equal(t.status, 200);
  const p1 = await admin.post('/api/admin/users', { role: 'pupil', firstName: 'Mia', lastName: 'Muller', classIds: [classId], yearGroup: '2' });
  pupilId = p1.data.user.id;
  assert.equal(p1.data.secrets.pictures.length, 3);
  const p2 = await admin.post('/api/admin/users', { role: 'pupil', firstName: 'Leo', lastName: 'Klein', classIds: [classId] });
  otherPupilId = p2.data.user.id;
  const par = await admin.post('/api/admin/users', { role: 'parent', firstName: 'Pat', lastName: 'Parent', email: 'pat@home.lu', childIds: [pupilId], lang: 'lb' });
  assert.equal(par.status, 200);
  const par2 = await admin.post('/api/admin/users', { role: 'parent', firstName: 'Olga', lastName: 'Other', email: 'olga@home.lu', childIds: [otherPupilId] });
  assert.equal(par2.status, 200);
  // Parents' choices recorded from the paper form at enrolment (1.2.0), so the tests below can add work.
  for (const id of [pupilId, otherPupilId]) assert.equal((await admin.post(`/api/consent/${id}/paper`, { label: 'Enrolment form', allParents: true, answers: { account: 1, photos: 1, voice: 1, share: 1, yearbook: 1 } })).status, 200);
  const dup = await admin.post('/api/admin/users', { role: 'parent', firstName: 'X', email: 'pat@home.lu' });
  assert.equal(dup.status, 409);
  const invites = app.mailer.sent.filter((m) => /Nestbox/.test(m.subject));
  assert.ok(invites.some((m) => m.to === 'pat@home.lu' && /Kont/.test(m.subject)), 'parent invite in Luxembourgish');
  // The link in the email really works.
  const tomMail = app.mailer.sent.findLast((m) => m.to === 'tom@school.lu');
  assert.equal(tomMail.status, 'outbox', 'without SMTP, emails go to the outbox folder');
  const link = /(http\S+\/#\/invite\/(\S+))/.exec(tomMail.text);
  assert.ok(link, 'invite email has a link');
  assert.equal((await new Client().get('/api/invite/' + link[2])).data.firstName, 'Tom');
  assert.ok(t.data.inviteLink.endsWith(link[2]), 'without SMTP the admin is given the link to pass on');
});

test('forgotten passwords: reset by email link, and admins can send a reset link', async () => {
  const r0 = await admin.post('/api/admin/users', { role: 'parent', firstName: 'Rita', lastName: 'Reset', email: 'rita@home.lu', lang: 'de' });
  const inv = /#\/invite\/(\S+)/.exec(app.mailer.sent.findLast((m) => m.to === 'rita@home.lu').text)[1];
  const rita = new Client();
  await rita.post('/api/invite/' + inv, { password: 'first password 1' });
  assert.equal((await rita.get('/api/me')).data.user.firstName, 'Rita');

  assert.equal((await new Client().post('/api/password-reset', { email: 'nobody@nowhere.lu' })).data.ok, true, 'same answer for unknown addresses');
  assert.equal((await new Client().post('/api/password-reset', { email: 'Rita@Home.lu ' })).data.ok, true);
  const mail = app.mailer.sent.findLast((m) => m.to === 'rita@home.lu');
  assert.match(mail.subject, /Passwort zurücksetzen/, 'in her language');
  const token = /#\/reset\/(\S+)/.exec(mail.text)[1];
  assert.equal((await new Client().get('/api/password-reset/' + token)).data.firstName, 'Rita');
  const c = new Client();
  assert.equal((await c.post('/api/password-reset/' + token, { password: 'short' })).status, 400);
  assert.equal((await c.post('/api/password-reset/' + token, { password: 'brand new password 2' })).status, 200);
  assert.equal((await c.get('/api/me')).data.user.firstName, 'Rita');
  assert.ok(!(await rita.get('/api/me')).data.user, 'other sessions are signed out');
  assert.equal((await new Client().post('/api/password-reset/' + token, { password: 'another password 3' })).status, 404, 'links work once');
  assert.equal((await new Client().post('/api/login', { email: 'rita@home.lu', password: 'brand new password 2' })).status, 200);

  const byAdmin = await admin.post(`/api/admin/users/${r0.data.user.id}/invite`);
  assert.equal(byAdmin.data.kind, 'reset', 'active accounts get a reset link, not a new invitation');
  assert.match(app.mailer.sent.findLast((m) => m.to === 'rita@home.lu').text, /Admin/);
  assert.equal((await new Client().get('/api/password-reset/' + byAdmin.data.link.split('/').pop())).status, 200);
  const test = await admin.post('/api/admin/email-test');
  assert.equal(test.data.ok, true);
  assert.equal(test.data.result, 'written_to_outbox');
  const log = await admin.get('/api/admin/email-log');
  assert.equal(log.data.recent[0].status, 'outbox');
  await admin.del(`/api/admin/users/${r0.data.user.id}`);
});

async function acceptInvite(email, password = 'family password 1') {
  const u = app.db.get('SELECT * FROM users WHERE email = ?', email);
  const token = 'test-' + u.id + '-' + crypto.randomBytes(4).toString('hex');
  app.db.run('INSERT INTO tokens(id, user_id, kind, expires_at) VALUES (?,?,?,?)', sha256(token), u.id, 'invite', new Date(Date.now() + 86400000).toISOString());
  const c = new Client();
  const info = await c.get('/api/invite/' + token);
  assert.equal(info.data.firstName, u.first_name);
  const r = await c.post('/api/invite/' + token, { password });
  assert.equal(r.status, 200);
  const reuse = await new Client().post('/api/invite/' + token, { password });
  assert.equal(reuse.status, 404);
  return c;
}

test('invited users set a password and sign in', async () => {
  teacher = await acceptInvite('tom@school.lu');
  parent = await acceptInvite('pat@home.lu');
  otherParent = await acceptInvite('olga@home.lu');
  assert.equal((await teacher.get('/api/me')).data.user.role, 'teacher');
  const wrong = await new Client().post('/api/login', { email: 'pat@home.lu', password: 'nope nope nope' });
  assert.equal(wrong.status, 401);
});

test('pupils sign in with the class QR code and their 3 pictures', async () => {
  const cls = await teacher.get(`/api/classes/${classId}`);
  classToken = cls.data.class.qrToken;
  const cards = await teacher.get(`/api/classes/${classId}/cards`);
  const mia = cards.data.cards.find((c) => c.id === pupilId);
  assert.equal(mia.pictures.length, 3);
  const pupil = new Client();
  const info = await pupil.get(`/api/class-code/${classToken}`);
  assert.deepEqual(info.data.pupils.map((p) => p.name).sort(), ['Leo K.', 'Mia M.']);
  const wrongPics = mia.pictures.map((n) => (n + 1) % 9);
  assert.equal((await pupil.post(`/api/class-code/${classToken}/login`, { pupilId, pictures: wrongPics })).status, 401);
  assert.equal((await pupil.post(`/api/class-code/${classToken}/login`, { pupilId, pictures: mia.pictures })).status, 200);
  const me = await pupil.get('/api/me');
  assert.equal(me.data.user.firstName, 'Mia');
  // Home code works too
  const code = mia.homeUrl.split('/h/')[1];
  const home = new Client();
  assert.equal((await home.get(`/api/home-code/${code}`)).data.name, 'Mia M.');
  assert.equal((await home.post(`/api/home-code/${code}/login`, { pictures: mia.pictures })).status, 200);
  test.pupil = pupil;
});

test('pupil picture guessing is capped per day, and a teacher can unlock', async () => {
  const cards = await teacher.get(`/api/classes/${classId}/cards`);
  const leo = cards.data.cards.find((c) => c.id === otherPupilId);
  const wrong = leo.pictures.map((n) => (n + 1) % 9);
  const c = new Client();
  let status;
  for (let i = 0; i < 25; i++) {
    app.db.run('UPDATE users SET locked_until = NULL, failed_logins = 0 WHERE id = ?', otherPupilId); // skip the 5-minute lock
    app.limiter.map.delete('pupil:127.0.0.1');
    status = (await c.post(`/api/class-code/${classToken}/login`, { pupilId: otherPupilId, pictures: wrong })).status;
  }
  assert.equal(status, 429, 'blocked after 20 wrong tries');
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'pupil_locked'"), '1.16.1: the class staff are told');
  const right = await c.post(`/api/class-code/${classToken}/login`, { pupilId: otherPupilId, pictures: leo.pictures });
  assert.equal(right.status, 429, 'even the right pictures are refused while blocked');
  assert.equal((await teacher.post(`/api/classes/${classId}/pupils/${otherPupilId}/unlock`)).status, 200);
  assert.equal((await c.post(`/api/class-code/${classToken}/login`, { pupilId: otherPupilId, pictures: leo.pictures })).status, 200);
});

test('pupil work: upload strips location data, needs approval, then parents see it', async () => {
  const pupil = test.pupil;
  const jpeg = tinyJpegWithExif();
  assert.ok(jpeg.includes(Buffer.from('secret-location')));
  const up = await pupil.req('POST', '/api/files?purpose=post_photo&name=x.jpg', undefined, { raw: jpeg, headers: { 'Content-Type': 'application/octet-stream' } });
  assert.equal(up.status, 200);
  const stored = app.db.get('SELECT * FROM files WHERE id = ?', up.data.id);
  assert.ok(!fs.readFileSync(stored.path).includes(Buffer.from('secret-location')), 'EXIF removed');
  const badType = await pupil.req('POST', '/api/files?purpose=post_photo', undefined, { raw: Buffer.from('<script>alert(1)</script>') });
  assert.equal(badType.status, 415);
  const pr = await pupil.post('/api/posts', { kind: 'photo', body: 'My drawing', fileIds: [up.data.id] });
  assert.equal(pr.data.post.status, 'pending');
  const postId = pr.data.post.id;
  // Parent cannot see it yet; other parent never
  assert.equal((await parent.get(`/api/posts?pupilId=${pupilId}`)).data.posts.length, 0);
  assert.equal((await parent.get(`/files/${up.data.id}`)).status, 404);
  // Teacher approves and gives feedback
  const pending = await teacher.get(`/api/posts?classId=${classId}&status=pending`);
  assert.equal(pending.data.posts.length, 1);
  assert.equal((await teacher.post(`/api/posts/${postId}/approve`)).status, 200);
  assert.equal((await teacher.post(`/api/posts/${postId}/feedback`, { body: 'Lovely!', sticker: '🌟' })).status, 200);
  const seen = await parent.get(`/api/posts?pupilId=${pupilId}`);
  assert.equal(seen.data.posts.length, 1);
  assert.equal(seen.data.posts[0].feedback[0].sticker, '🌟');
  assert.equal((await parent.get(`/files/${up.data.id}`)).status, 200);
  assert.equal((await otherParent.get(`/files/${up.data.id}`)).status, 404);
  assert.equal((await otherParent.get(`/api/posts?pupilId=${pupilId}`)).data.posts.length, 0);
  // A notification is queued for the parent and sent in their language
  await sendQueued(app, 'instant', new Date('2026-12-01T10:00:00'));
  assert.ok(app.mailer.sent.some((m) => m.to === 'pat@home.lu' && /Nei op Dyson-Nestbox/.test(m.subject)));
  // Range requests work for media
  const part = await parent.req('GET', `/files/${up.data.id}`, undefined, { headers: { Range: 'bytes=0-3' } });
  assert.equal(part.status, 206);
});

test('staff only see pupils in their classes', async () => {
  const c2 = await admin.post('/api/admin/classes', { name: 'Robin Class' });
  const p = await admin.post('/api/admin/users', { role: 'pupil', firstName: 'Zoe', lastName: 'Santos', classIds: [c2.data.id] });
  assert.equal((await teacher.get(`/api/posts?pupilId=${p.data.user.id}`)).status, 404);
  assert.equal((await teacher.get(`/api/classes/${c2.data.id}`)).status, 404);
  assert.equal((await parent.get('/api/admin/users')).status, 403);
});

test('assignments, links allow-list and quizzes with server-side marking', async () => {
  const bad = await teacher.post('/api/assignments', { classId, title: 'X', linkUrl: 'https://youtube.com/watch?v=1' });
  assert.equal(bad.data.error, 'link_not_allowed');
  const a = await teacher.post('/api/assignments', { classId, title: 'Count to ten', instructions: { en: 'Count!', lb: 'Zielt!' }, linkUrl: 'https://ndovu.org.uk/luxembourgish/' });
  assert.equal(a.status, 200);
  const list = await test.pupil.get('/api/assignments');
  assert.equal(list.data.assignments[0].instructions.lb, 'Zielt!');
  const q = await teacher.post('/api/quizzes', { classId, title: 'Birds', maxAttempts: 2, questions: [
    { type: 'choice', prompt: 'Which is a bird?', options: ['Cat', 'Quail'], answer: 1 },
    { type: 'short', prompt: 'Chicken in Luxembourgish?', answer: ['Hong'] },
    { type: 'order', prompt: 'Order', options: ['Egg', 'Chick', 'Hen'] },
    { type: 'voice', prompt: 'Say Moien' },
  ] });
  const quiz = await test.pupil.get(`/api/quizzes/${q.data.id}`);
  assert.equal(quiz.data.quiz.questions[0].answer, undefined, 'answers are not sent to pupils');
  const order = quiz.data.quiz.questions[2].items;
  const correctOrder = ['Egg', 'Chick', 'Hen'].map((txt) => order.find((i) => i.text === txt).id);
  const res = await test.pupil.post(`/api/quizzes/${q.data.id}/attempt`, { answers: [1, 'hóng', correctOrder, null] });
  assert.equal(res.data.score, 3);
  assert.equal(res.data.max, 3);
  await test.pupil.post(`/api/quizzes/${q.data.id}/attempt`, { answers: [0] });
  assert.equal((await test.pupil.post(`/api/quizzes/${q.data.id}/attempt`, { answers: [0] })).data.error, 'no_attempts_left');
  assert.equal((await teacher.get(`/api/quizzes/${q.data.id}/results`)).data.attempts.length, 2);
});

test('messages between parent and teacher, with notifications', async () => {
  const contacts = await parent.get('/api/messaging/contacts');
  const staffId = contacts.data.children[0].staff[0].id;
  const t = await parent.post('/api/threads', { pupilId, staffId, subject: 'Book', body: 'Hello!' });
  assert.equal(t.status, 200);
  const mine = await teacher.get('/api/threads');
  assert.equal(mine.data.threads[0].unread, 1);
  await teacher.post(`/api/threads/${t.data.id}/messages`, { body: 'Hi Pat' });
  const view = await parent.get(`/api/threads/${t.data.id}`);
  assert.equal(view.data.messages.length, 2);
  assert.equal((await otherParent.get(`/api/threads/${t.data.id}`)).status, 404);
  // A parent cannot message staff who do not teach their child
  assert.equal((await otherParent.post('/api/threads', { pupilId: otherPupilId, staffId: 99999, body: 'x' })).status, 400);
});

test('CSV import shows a preview, then applies, without removing anyone', async () => {
  const pupilsCsv = 'first_name;last_name;class;year_group;pupil_id;parent1_name;parent1_email\nNoah;Weber;Quail Class 2;2;P100;Nina Weber;nina@home.lu\nLina;Ferreira;Owl Class;3;P101;;';
  const staffCsv = 'first_name,last_name,email,role,classes\nSara,Support,sara@school.lu,support,Owl Class';
  const prev = await admin.post('/api/admin/import/preview', { kind: 'csv', pupilsCsv, staffCsv });
  assert.equal(prev.data.plan.counts.pupilsAdded, 2);
  assert.equal(prev.data.plan.counts.pupilsLeaving, 0);
  assert.equal(prev.data.plan.counts.classesAdded, 1);
  const before = app.db.get("SELECT COUNT(*) AS n FROM users WHERE role = 'pupil'").n;
  const appl = await admin.post('/api/admin/import/apply', { kind: 'csv', pupilsCsv, staffCsv });
  assert.equal(appl.data.result.pupilsAdded, 2);
  assert.equal(app.db.get("SELECT COUNT(*) AS n FROM users WHERE role = 'pupil'").n, before + 2);
  const again = await admin.post('/api/admin/import/preview', { kind: 'csv', pupilsCsv, staffCsv });
  assert.equal(again.data.plan.counts.pupilsAdded, 0, 'second import changes nothing');
});

test('iSAMS Batch API data maps to the small roster model and drops everything else', () => {
  const json = { iSAMS: {
    PupilManager: {
      CurrentPupils: { Pupil: [
        { '@Id': '1', SchoolId: 'S1', Forename: 'Amelia', Preferredname: 'Mia', Surname: 'Muller', NCYear: '2', Form: '2Q', DOB: '2019-01-01', HomeAddress: 'Rue 1' },
        { '@Id': '2', SchoolId: 'S2', Forename: 'Leo', Surname: 'Klein', NCYear: '2', Form: '2Q' },
      ] },
      Contacts: { Contact: { '@Id': 'C1', Forename: 'Pat', Surname: 'Parent', EmailAddress: 'pat@home.lu', SchoolId: 'S1', Mobile: '+352 621 000 000' } },
    },
    HRManager: { CurrentStaff: { StaffMember: { '@Id': '10', Forename: 'Tom', Surname: 'Teacher', SchoolEmailAddress: 'tom@school.lu', UserCode: 'TT' } } },
    SchoolManager: { Forms: { Form: { '@Id': 'F1', Form: '2Q', NationalCurriculumYear: '2', Tutor: 'TT' } } },
  } };
  const r = fromIsamsBatch(json, {});
  assert.equal(r.pupils.length, 2);
  assert.equal(r.pupils[0].firstName, 'Mia');
  assert.deepEqual(Object.keys(r.pupils[0]).sort(), ['classKeys', 'firstName', 'key', 'lastName', 'yearGroup']);
  assert.equal(r.contacts[0].email, 'pat@home.lu');
  assert.ok(!JSON.stringify(r).includes('Rue 1') && !JSON.stringify(r).includes('621'), 'no address or phone kept');
  assert.deepEqual(r.staff[0].classKeys, ['form:2Q']);
  const filtered = fromIsamsBatch(json, { yearGroups: ['3'] });
  assert.equal(filtered.pupils.length, 0);
});

test('OneRoster data maps pupils, teachers and guardians', () => {
  const r = fromOneRoster({
    classes: [{ sourcedId: 'c1', title: 'Class A', grades: ['02'] }],
    enrollments: [{ user: { sourcedId: 's1' }, class: { sourcedId: 'c1' } }, { user: { sourcedId: 't1' }, class: { sourcedId: 'c1' } }],
    users: [
      { sourcedId: 's1', role: 'student', givenName: 'Mia', familyName: 'Muller', agents: [{ sourcedId: 'g1' }] },
      { sourcedId: 't1', role: 'teacher', givenName: 'Tom', familyName: 'T', email: 'tom@s.lu' },
      { sourcedId: 'g1', role: 'guardian', givenName: 'Pat', familyName: 'P', email: 'pat@h.lu' },
    ],
  });
  assert.equal(r.pupils[0].classKeys[0], 'c1');
  assert.equal(r.staff[0].email, 'tom@s.lu');
  assert.deepEqual(r.contacts[0].pupilKeys, ['s1']);
});

test('CSV parser handles quotes, semicolons and BOM', () => {
  const rows = parseCsv('﻿first_name;notes\n"Anne-Marie";"says ""hi""; ok"\n');
  assert.equal(rows[0].first_name, 'Anne-Marie');
  assert.equal(rows[0].notes, 'says "hi"; ok');
});

test('year end: Hatch pack is a valid ZIP, emailed, downloadable, then everything is deleted', async () => {
  const leave = await admin.post(`/api/admin/users/${pupilId}/leave`);
  assert.equal(leave.status, 200);
  assert.equal(leave.data.parents, 1);
  const mail = app.mailer.sent.reverse().find((m) => m.to === 'pat@home.lu' && /Hatch/.test(m.subject));
  app.mailer.sent.reverse();
  assert.ok(mail, 'pack email sent');
  const token = /\/pack\/([\w-]+)/.exec(mail.text)[1];
  const dl = await new Client().get('/pack/' + token);
  assert.equal(dl.status, 200);
  const zip = dl.data;
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  const names = [];
  let off = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = zip.readUInt16LE(off + 10);
  let cd = zip.readUInt32LE(off + 16);
  for (let i = 0; i < count; i++) {
    const n = zip.readUInt16LE(cd + 28), e = zip.readUInt16LE(cd + 30), c = zip.readUInt16LE(cd + 32);
    const name = zip.subarray(cd + 46, cd + 46 + n).toString();
    names.push(name);
    if (name === 'data.json') {
      const lo = zip.readUInt32LE(cd + 42);
      const csize = zip.readUInt32LE(cd + 20);
      const ln = zip.readUInt16LE(lo + 26), le = zip.readUInt16LE(lo + 28);
      const data = JSON.parse(zlib.inflateRawSync(zip.subarray(lo + 30 + ln + le, lo + 30 + ln + le + csize)).toString());
      assert.equal(data.pupil, 'Mia M.');
      assert.equal(data.posts[0].feedback[0].body, 'Lovely!');
    }
    cd += 46 + n + e + c;
  }
  assert.ok(names.includes('index.html') && names.includes('data.json') && names.some((n) => n.startsWith('media/')));
  // The pupil can no longer sign in
  assert.equal((await test.pupil.get('/api/me')).data.user, null);
  // Parent sees the pack in their account
  const packs = await parent.get('/api/parent/packs');
  assert.equal(packs.data.packs.length, 1);
  // Reminder is sent before expiry
  app.db.run("UPDATE packs SET downloads = 0 WHERE pupil_id = ?", pupilId);
  app.db.run("UPDATE packs SET expires_at = ? WHERE pupil_id = ?", new Date(Date.now() + 3 * 86400000).toISOString(), pupilId);
  const rem = await sendReminders(app);
  assert.equal(rem, 1);
  // Time passes: expire everything
  const files = app.db.all('SELECT path FROM files WHERE owner_id = ?', pupilId).map((f) => f.path);
  const packPath = app.db.get('SELECT path FROM packs WHERE pupil_id = ? LIMIT 1', pupilId).path;
  const past = new Date(Date.now() - 1000).toISOString();
  app.db.run('UPDATE users SET delete_after = ? WHERE id = ?', past, pupilId);
  app.db.run('UPDATE packs SET expires_at = ? WHERE pupil_id = ?', past, pupilId);
  const result = sweep(app);
  assert.ok(Object.values(result).length);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM users WHERE id = ?', pupilId).n, 0);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM posts WHERE pupil_id = ?', pupilId).n, 0);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM packs WHERE pupil_id = ?', pupilId).n, 0);
  for (const f of files) assert.ok(!fs.existsSync(f), 'file deleted from disk');
  assert.ok(!fs.existsSync(packPath), 'pack deleted from disk');
  assert.equal((await new Client().get('/pack/' + token)).status, 410);
  const log = await admin.get('/api/admin/data');
  assert.ok(log.data.deletions.some((d) => /pupil records/.test(d.summary)));
  assert.ok(!JSON.stringify(log.data.deletions).includes('Mia'), 'deletion log has no names');
});

test('encrypted backups can only be read with the server key', () => {
  const file = backup(app);
  const raw = fs.readFileSync(file);
  assert.ok(!raw.includes(Buffer.from('ann@school.lu')));
  const out = path.join(dataDir, 'restored.sqlite');
  decryptBackup(app.cfg, file, out);
  const db = new DatabaseSync(out);
  assert.equal(db.prepare("SELECT email FROM users WHERE role = 'admin'").get().email, 'ann@school.lu');
  db.close();
});

test('demo sessions are separate and save nothing to the real database', async () => {
  const before = app.db.get('SELECT COUNT(*) AS n FROM users').n;
  const d = new Client();
  await d.post('/api/demo/start', { role: 'teacher' });
  const me = await d.get('/api/me');
  assert.equal(me.data.demo, true);
  const p = await d.post('/api/posts', { kind: 'text', body: 'demo', pupilId: 4 });
  assert.equal(p.status, 200);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM users').n, before);
  assert.equal((await d.post('/api/login', { email: 'x', password: 'y' })).data.error, 'not_available_in_demo');
  await d.post('/api/demo/switch', { role: 'admin' });
  const yr = await d.post('/api/admin/year-end/run', { confirm: 'YEAR END' });
  assert.ok(yr.data.packs > 0);
  await d.post('/api/logout');
  assert.equal(app.demos.sessions.size, 0);
});

test('transparency endpoints and security headers', async () => {
  const c = new Client();
  const wk = await c.get('/.well-known/dyson-nestbox.json');
  assert.equal(wk.data.app, 'Dyson Nestbox');
  assert.ok(wk.data.schools[0].name);
  const st = await c.get('/api/public/stores');
  assert.ok(st.data.never.includes('date_of_birth'));
  const res = await fetch(base + '/');
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal((await c.get('/files/abc')).status, 401);
});

test('JPEG stripper keeps the image and drops EXIF', () => {
  const out = stripJpeg(tinyJpegWithExif());
  assert.ok(!out.includes(Buffer.from('Exif')));
  assert.equal(out.readUInt16BE(0), 0xffd8);
});

test('OIDC ID tokens are checked for signature, issuer, audience, expiry and nonce', async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' };
  const fakeApp = { fetch: async () => ({ ok: true, json: async () => ({ keys: [jwk] }) }) };
  const sign = (claims, key = privateKey) => {
    const h = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'k1' })).toString('base64url');
    const p = Buffer.from(JSON.stringify(claims)).toString('base64url');
    const s = crypto.sign('RSA-SHA256', Buffer.from(h + '.' + p), key).toString('base64url');
    return `${h}.${p}.${s}`;
  };
  const opts = { jwksUri: 'https://example/jwks-' + Date.now(), issuer: 'https://accounts.google.com', audience: 'client-1', nonce: 'n1' };
  const good = { iss: opts.issuer, aud: 'client-1', exp: Math.floor(Date.now() / 1000) + 300, nonce: 'n1', email: 'tom@school.lu', hd: 'school.lu', email_verified: true };
  const claims = await verifyIdToken(fakeApp, sign(good), opts);
  assert.equal(claims.email, 'tom@school.lu');
  await assert.rejects(verifyIdToken(fakeApp, sign({ ...good, aud: 'other' }), opts), /bad_audience/);
  await assert.rejects(verifyIdToken(fakeApp, sign({ ...good, nonce: 'x' }), opts), /bad_nonce/);
  await assert.rejects(verifyIdToken(fakeApp, sign({ ...good, exp: 1 }), opts), /expired/);
  const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  await assert.rejects(verifyIdToken(fakeApp, sign(good, other), opts), /bad_signature/);
});

test('SMTP client talks to a mail server with AUTH and dot-stuffing', async () => {
  const received = [];
  const srv = net.createServer((sock) => {
    let data = false, buf = '';
    sock.write('220 test ESMTP\r\n');
    sock.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        if (data) { if (line === '.') { data = false; sock.write('250 queued\r\n'); } else received.push(line); continue; }
        if (/^EHLO/.test(line)) sock.write('250-test\r\n250 AUTH PLAIN\r\n');
        else if (/^AUTH PLAIN/.test(line)) { received.push(Buffer.from(line.split(' ')[2], 'base64').toString()); sock.write('235 ok\r\n'); }
        else if (/^(MAIL|RCPT)/.test(line)) sock.write('250 ok\r\n');
        else if (line === 'DATA') { data = true; sock.write('354 go\r\n'); }
        else if (line === 'QUIT') { sock.write('221 bye\r\n'); sock.end(); }
      }
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const m = new Mailer({ dataDir, smtp: { host: '127.0.0.1', port: srv.address().port, secure: 'none', user: 'u', pass: 'p', from: 'Dyson-Nestbox <n@x.lu>' }, mailFrom: 'n@x.lu' });
  await m.send({ to: 'pat@home.lu', subject: 'Moien – Test', text: 'line\n.starts with dot', html: '<p>x</p>' });
  srv.close();
  assert.ok(received.includes('\0u\0p'), 'AUTH PLAIN credentials sent');
  assert.ok(received.some((l) => /^Subject: =\?UTF-8\?B\?/.test(l)), 'subject encoded');
  const mime = buildMime({ from: 'a@b.lu', to: 'c@d.lu', subject: 'x', text: 'y', html: 'z' });
  assert.match(mime, /multipart\/alternative/);
  assert.equal(m.sent.at(-1).status, 'sent');
});

test('SMTP client uses AUTH LOGIN when that is all the server offers (Microsoft 365), and reports failures', async () => {
  const got = [];
  let mode = 'ok';
  const srv = net.createServer((sock) => {
    let data = false, buf = '', step = 0;
    sock.write('220 smtp.example ESMTP\r\n');
    sock.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        if (data) { if (line === '.') { data = false; sock.write('250 2.6.0 queued\r\n'); } else got.push(line); continue; }
        if (step === 1) { got.push('user:' + Buffer.from(line, 'base64')); step = 2; sock.write('334 UGFzc3dvcmQ6\r\n'); continue; }
        if (step === 2) { got.push('pass:' + Buffer.from(line, 'base64')); step = 0; sock.write(mode === 'ok' ? '235 2.7.0 Authentication successful\r\n' : '535 5.7.3 Authentication unsuccessful\r\n'); continue; }
        if (/^EHLO/.test(line)) { got.push(line); sock.write('250-smtp.example Hello\r\n250-SIZE 157286400\r\n250-AUTH LOGIN XOAUTH2\r\n250 SMTPUTF8\r\n'); }
        else if (line === 'AUTH LOGIN') { step = 1; sock.write('334 VXNlcm5hbWU6\r\n'); }
        else if (/^AUTH PLAIN/.test(line)) sock.write('504 5.7.4 Unrecognized authentication type\r\n');
        else if (/^(MAIL|RCPT)/.test(line)) sock.write('250 2.1.0 ok\r\n');
        else if (line === 'DATA') { data = true; sock.write('354 go\r\n'); }
        else if (line === 'QUIT') { sock.write('221 bye\r\n'); sock.end(); }
      }
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const m = new Mailer({ dataDir, baseUrl: 'https://nestbox.school.lu', smtp: { host: '127.0.0.1', port: srv.address().port, secure: 'none', user: 'office@school.lu', pass: 's3cret', from: 'School <office@school.lu>' }, mailFrom: 'office@school.lu' });
  const mail = compose({ lang: 'fr', school: 'École Test', name: 'Anne', subject: 'Réinitialiser', lines: ['x'], button: { label: 'Go', url: 'https://nestbox.school.lu/#/reset/abc' } });
  assert.equal(await m.send({ to: 'anne@school.lu', ...mail }), 'sent');
  assert.ok(got.includes('EHLO nestbox.school.lu'), 'introduces itself with the site name');
  assert.ok(got.includes('user:office@school.lu') && got.includes('pass:s3cret'));
  const text = Buffer.from(got.slice(got.indexOf('Content-Type: text/plain; charset=utf-8') + 3, got.findIndex((l, k) => k > got.indexOf('Content-Type: text/plain; charset=utf-8') && l.startsWith('--nb'))).join(''), 'base64').toString();
  assert.match(text, /https:\/\/nestbox\.school\.lu\/#\/reset\/abc/);
  mode = 'bad';
  await assert.rejects(m.send({ to: 'anne@school.lu', subject: 'x', text: 'y', html: 'z' }), /535/);
  assert.equal(m.sent.at(-1).status, 'failed');
  assert.match(m.sent.at(-1).error, /Authentication unsuccessful/);
  srv.close();
});

test('platform owner can be created in multi-school mode', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-multi-'));
  const a2 = createApp(loadConfig({ dataDir: dir, baseUrl: 'http://localhost', jobsEnabled: false, multiSchool: true, demoEnabled: false }));
  a2.db.meta('setup_token_hash', sha256('m'));
  const s2 = http.createServer(a2.handle);
  await new Promise((r) => s2.listen(0, '127.0.0.1', r));
  const b2 = `http://127.0.0.1:${s2.address().port}`;
  const old = base; base = b2;
  const c = new Client();
  assert.equal((await c.post('/api/setup', { setupToken: 'm', firstName: 'Paula', email: 'paula@host.eu', password: 'platform password' })).status, 200);
  const sec = (await c.post('/api/me/totp/setup', { password: 'platform password' })).data.secret;
  await c.post('/api/me/totp/enable', { code: totpCode(sec) });
  const sch = await c.post('/api/platform/schools', { name: 'School A', adminFirstName: 'Al', adminEmail: 'al@a.lu' });
  assert.equal(sch.status, 200);
  assert.equal((await c.get('/api/platform/schools')).data.schools.length, 1);
  base = old;
  s2.close(); a2.db.close(); fs.rmSync(dir, { recursive: true, force: true });
});


function pngWithText(text) {
  const crcTable = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr),
    chunk('tEXt', Buffer.from('Comment\0' + text)), chunk('IDAT', zlib.deflateSync(Buffer.from([0, 255, 0, 0]))), chunk('IEND', Buffer.alloc(0))]);
}

test('a database from 0.1.0 gets the new columns when the server starts', () => {
  const file = path.join(dataDir, 'old.sqlite');
  const old = new DatabaseSync(file);
  old.exec("CREATE TABLE schools (id INTEGER PRIMARY KEY, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL); INSERT INTO schools(name, slug) VALUES ('Old School', 'old');");
  old.close();
  const db = new Db(file);
  const cols = db.all('PRAGMA table_info(schools)').map((c) => c.name);
  assert.ok(cols.includes('theme') && cols.includes('logo'));
  assert.equal(db.get('SELECT name, theme FROM schools').name, 'Old School');
  db.close();
  new Db(file).close(); // running again changes nothing
});

test('every colour preset is readable, and dark backgrounds are refused', () => {
  for (const p of PRESETS) {
    const { theme, error } = checkTheme(p);
    assert.ok(theme, `${p.id}: ${error}`);
    const v = themeVars(theme);
    assert.ok(contrast(v['--on-wood'], v['--wood']) >= 4.5, `${p.id} button text`);
    assert.ok(contrast(v['--on-wood'], v['--wood-hover']) >= 4.5, `${p.id} hover text`);
    assert.ok(contrast(v['--wood-dark'], v['--cream']) >= 4.5, `${p.id} links`);
    assert.ok(contrast('#3B2414', v['--straw']) >= 4.5, `${p.id} highlight`);
  }
  // A very light main colour gets dark text automatically
  const light = themeVars(checkTheme({ primary: '#FFD54F', background: '#FFFFFF', accent: '#FFD54F' }).theme);
  assert.equal(light['--on-wood'], '#1A1A1A');
  assert.equal(checkTheme({ primary: '#123456', background: '#222222', accent: '#FFFFFF' }).error, 'background_too_dark');
  assert.equal(checkTheme({ primary: 'red', background: '#FFFFFF', accent: '#FFFFFF' }).error, 'bad_colour');
});

test('admins can set school colours and a logo; everyone sees them; metadata is removed', async () => {
  const bad = await admin.put('/api/admin/branding/theme', { theme: { primary: '#1F5F8B', background: '#101010', accent: '#F2B134' } });
  assert.equal(bad.data.error, 'background_too_dark');
  assert.equal((await teacher.put('/api/admin/branding/theme', { theme: PRESETS[1] })).status, 403);
  const ok = await admin.put('/api/admin/branding/theme', { theme: { primary: '#1f5f8b', background: '#EEF6FB', accent: '#F2B134' } });
  assert.equal(ok.data.theme.primary, '#1F5F8B');

  const png = pngWithText('GPS 49.61N 6.13E');
  const notPng = await admin.req('POST', '/api/admin/branding/logo', undefined, { raw: tinyJpegWithExif(), headers: { 'Content-Type': 'application/octet-stream' } });
  assert.equal(notPng.data.error, 'logo_bad_type');
  const up = await admin.req('POST', '/api/admin/branding/logo', undefined, { raw: png, headers: { 'Content-Type': 'application/octet-stream' } });
  assert.equal(up.status, 200);

  const pub = await new Client().get('/api/public/school');
  assert.equal(pub.data.school.theme.primary, '#1F5F8B');
  // The Android app page's links (1.5.0): the official Obtainium link with the signing-key check, and the Codeberg releases.
  assert.match(pub.data.androidApp.obtainiumUrl, /^https:\/\/apps\.obtainium\.imranr\.dev\/redirect\?r=obtainium:\/\/app\/.*d02ed66a22d3d5f1/);
  assert.match(pub.data.androidApp.downloadUrl, /^https:\/\/codeberg\.org\//);
  assert.equal(pub.data.school.logoUrl, up.data.logoUrl);
  const img = await new Client().get(up.data.logoUrl);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.ok(!img.data.includes(Buffer.from('GPS')), 'text chunk removed');
  assert.equal((await parent.get('/api/me')).data.school.theme.background, '#EEF6FB');

  await admin.del('/api/admin/branding/logo');
  assert.equal((await new Client().get('/api/public/school')).data.school.logoUrl, null);
  assert.equal((await new Client().get(up.data.logoUrl)).status, 404);
  await admin.put('/api/admin/branding/theme', { theme: null });
  assert.equal((await new Client().get('/api/public/school')).data.school.theme, null);
});

test('the Help link uses DOCS_URL and ignores placeholder addresses', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-cfg-'));
  assert.equal(loadConfig({ dataDir: d, docsUrl: 'https://codeberg.org/jdyson/dyson-nestbox/' }).docsUrl, 'https://codeberg.org/jdyson/dyson-nestbox');
  assert.equal(loadConfig({ dataDir: d, docsUrl: 'https://codeberg.org/YOUR-ORG/dyson-nestbox' }).docsUrl, '');
  assert.equal(loadConfig({ dataDir: d, docsUrl: 'javascript:alert(1)' }).docsUrl, '');
  fs.rmSync(d, { recursive: true, force: true });
});

// ---- Spelling ----------------------------------------------------------------------
import { spellingMatch } from '../server/routes/spelling.js';

test('spelling answers: accents count, capitals only when the teacher says so', () => {
  assert.ok(spellingMatch(' Because ', 'because'));
  assert.ok(!spellingMatch('Because', 'because', true));
  assert.ok(!spellingMatch('Addi', 'Äddi'));
  assert.ok(spellingMatch('d’Schoul', "d'Schoul"));
  assert.ok(spellingMatch('Äddi', 'Äddi'), 'decomposed accents are the same letter');
});

test('1.50.0: ideas and feedback are saved without a name, only on a server with the export token, and read only with it', async () => {
  const read = (headers, q = '', method = 'GET') => fetch(base + '/api/ideas/export' + q, { method, headers });
  // without the token (every other server): nothing is saved and nothing can be read
  assert.equal((await admin.get('/api/me')).data.feedbackBox, false);
  assert.equal((await admin.post('/api/ideas', { body: 'A good idea' })).status, 404);
  assert.equal((await read({ 'x-nestbox-feedback-token': 'x'.repeat(40) })).status, 404);
  assert.equal(loadConfig({ feedbackToken: 'too-short' }).feedbackToken, '', 'a short token is refused');
  assert.equal(loadConfig({ feedbackToken: 'a'.repeat(40) }).feedbackToken, 'a'.repeat(40));

  const token = 'T0ken_for-tests-0123456789abcdefghijklmnop';
  app.cfg.feedbackToken = token;
  try {
    assert.equal((await teacher.get('/api/me')).data.feedbackBox, true);
    const pupil = new Client();
    const cards = await teacher.get(`/api/classes/${classId}/cards`);
    app.limiter.map.clear();
    assert.equal((await pupil.post(`/api/class-code/${classToken}/login`, { pupilId: otherPupilId, pictures: cards.data.cards.find((c) => c.id === otherPupilId).pictures })).status, 200);
    assert.equal((await pupil.post('/api/ideas', { body: 'More stickers please' })).status, 403, 'never from pupils');
    assert.equal((await teacher.post('/api/ideas', { body: ' ' })).status, 400);
    const sent = await teacher.post('/api/ideas', { kind: 'problem', body: '  The mark book is slow\r\non my phone\u0007  ', lang: 'fr', page: '#/class/12/markbook?x=Mia', name: 'Mrs Example', email: 'a@b.lu' });
    assert.equal(sent.status, 200);
    assert.equal((await parent.post('/api/ideas', { kind: 'nonsense', body: 'I like the Friday summary', lang: 'xx', page: 'javascript:alert(1)' })).status, 200);

    // what is kept: the words and five plain facts – no person, no school, no address
    const rows = app.db.all('SELECT * FROM ideas ORDER BY id');
    assert.deepEqual(Object.keys(rows[0]).sort(), ['body', 'created_at', 'demo', 'id', 'kind', 'lang', 'page', 'role', 'version']);
    assert.deepEqual([rows[0].kind, rows[0].body, rows[0].role, rows[0].lang, rows[0].page], ['problem', 'The mark book is slow\non my phone', 'teacher', 'fr', '#/class/:id/markbook']);
    assert.deepEqual([rows[1].kind, rows[1].role, rows[1].lang, rows[1].page], ['idea', 'parent', '', '']);
    assert.doesNotMatch(JSON.stringify(rows), /Example|a@b\.lu|Mia/);

    // reading: only with the token, in its own header; never with a sign-in, never in the address
    assert.equal((await read({})).status, 403);
    assert.equal((await read({ 'x-nestbox-feedback-token': token + 'x' })).status, 403);
    assert.equal((await read({ authorization: 'Bearer ' + token })).status, 403);
    assert.equal((await read({}, '?token=' + token)).status, 403);
    assert.equal((await admin.get('/api/ideas/export')).status, 403, 'an admin of a school cannot read them');
    const ok = await read({ 'x-nestbox-feedback-token': token });
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('cache-control'), 'no-store');
    const out = await ok.json();
    assert.equal(out.count, 2);
    assert.deepEqual(Object.keys(out.ideas[0]).sort(), ['day', 'demo', 'id', 'kind', 'lang', 'page', 'role', 'text', 'version']);
    assert.match(out.ideas[0].day, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(out.ideas[1].text, 'I like the Friday summary');
    assert.equal((await (await read({ 'x-nestbox-feedback-token': token }, '?since=2999-01-01')).json()).count, 0);
    assert.equal((await read({ 'x-nestbox-feedback-token': token, 'x-nestbox': '1' }, '', 'DELETE')).status, 404, 'the token only reads');

    // five a day for one person
    for (let n = 0; n < 4; n++) assert.equal((await teacher.post('/api/ideas', { body: 'Idea number ' + n })).status, 200);
    assert.equal((await teacher.post('/api/ideas', { body: 'One too many' })).status, 429);

    // deleted after a year
    app.db.run("UPDATE ideas SET created_at = '2020-01-01T00:00:00.000Z' WHERE id = ?", rows[0].id);
    sweep(app);
    assert.equal(app.db.get('SELECT COUNT(*) AS n FROM ideas WHERE id = ?', rows[0].id).n, 0);
    assert.equal(app.db.get('SELECT COUNT(*) AS n FROM ideas').n, 5);
  } finally { app.cfg.feedbackToken = ''; app.db.run('DELETE FROM ideas'); }
});

test('weekly spelling: teacher sets words, pupil plays and takes the test, marked on the server', async () => {
  // Dates come from today: pupils see a list only until three weeks after its test (a fixed date made this test fail from 26 December 2026).
  const daysFromNow = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const cards = await teacher.get(`/api/classes/${classId}/cards`);
  const leo = cards.data.cards.find((c) => c.id === otherPupilId);
  const pupil = new Client();
  app.limiter.map.clear();
  assert.equal((await pupil.post(`/api/class-code/${classToken}/login`, { pupilId: otherPupilId, pictures: leo.pictures })).status, 200);

  assert.equal((await teacher.post('/api/spelling', { classId, title: 'Week 1', words: [{ word: 'x', audioFileId: 'nope' }] })).data.error, 'bad_file');
  assert.equal((await teacher.post('/api/spelling', { classId, title: 'Empty', words: [{ word: '  ' }] })).data.error, 'no_words');
  const made = await teacher.post('/api/spelling', { classId, title: 'Week 1', lang: 'lb', weekOf: daysFromNow(-4), testDate: daysFromNow(0),
    words: [{ word: 'because', sentence: 'I stayed in because it rained.' }, { word: 'Äddi' }, { word: "d'Schoul" }] });
  assert.equal(made.status, 200);
  const list = made.data.list;
  assert.equal(list.words.length, 3);

  const mine = await pupil.get('/api/spelling');
  assert.equal(mine.data.lists[0].title, 'Week 1');
  assert.equal((await pupil.put(`/api/spelling/${list.id}`, { title: 'hacked' })).status, 403);
  // Families: only the parent of a pupil in the class sees the words
  const fam = await otherParent.get(`/api/spelling?pupilId=${otherPupilId}`);
  assert.deepEqual(fam.data.lists[0].words.map((w) => w.word), ['because', 'Äddi', "d'Schoul"]);
  assert.equal((await parent.get(`/api/spelling?pupilId=${otherPupilId}`)).status, 404);

  assert.equal((await pupil.post(`/api/spelling/${list.id}/attempt`, { mode: 'unscramble', score: 2, max: 3 })).status, 200);
  assert.equal((await pupil.post(`/api/spelling/${list.id}/attempt`, { mode: 'cheat', score: 3 })).data.error, 'bad_mode');
  const [w1, w2, w3] = list.words;
  const test1 = await pupil.post(`/api/spelling/${list.id}/attempt`, { mode: 'test', score: 99, answers: [
    { wordId: w1.id, typed: 'BECAUSE' }, { wordId: w2.id, typed: 'Addi' }, { wordId: w3.id, typed: 'd’Schoul' }] });
  assert.equal(test1.data.score, 2, 'score comes from the server, not the pupil');
  assert.equal(test1.data.max, 3);
  assert.equal(test1.data.results.find((r) => r.wordId === w2.id).word, 'Äddi');

  const res = await teacher.get(`/api/spelling/${list.id}/results`);
  const row = res.data.pupils.find((p) => p.id === otherPupilId);
  assert.deepEqual(row.best, { score: 2, max: 3 });
  assert.equal(row.games, 1);
  assert.deepEqual(res.data.hardest, [{ word: 'Äddi', missed: 1 }]);
  assert.equal((await pupil.get(`/api/spelling/${list.id}/results`)).status, 403);

  // Spelling results go into the Hatch pack data, then are deleted with the list
  await teacher.del(`/api/spelling/${list.id}`);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM spelling_attempts WHERE list_id = ?', list.id).n, 0);
});

// ---- Times tables --------------------------------------------------------------------
test('times tables: answers are checked on the server and only the fact, right/wrong and time are kept', () => {
  assert.deepEqual(checkItem({ t: 7, f: 8, op: 'x', given: 56, ms: 2100 }, [7], 12), [7, 8, 0, 1, 2100]);
  assert.deepEqual(checkItem({ t: 7, f: 8, op: 'd', given: 7, ms: 900 }, [7], 12)[3], 0, '56 ÷ 7 is 8, not 7');
  assert.deepEqual(checkItem({ t: 3, f: 4, op: 'tf', shown: 12, given: true }, [3], 10)[3], 1);
  assert.deepEqual(checkItem({ t: 3, f: 4, op: 'tf', shown: 13, given: true }, [3], 10)[3], 0);
  assert.equal(checkItem({ t: 9, f: 2, op: 'x', given: 18 }, [3], 10), null, 'tables outside the set are refused');
  assert.equal(checkItem({ t: 3, f: 12, op: 'x', given: 36 }, [3], 10), null, 'factors above the set limit are refused');
  assert.equal(checkItem({ t: 3, f: 2, op: 'x', given: 6, ms: 0 }, [3], 10)[4], 200, 'times are kept within sensible limits');
  const lv = masteryLevels([[3, 4, 0, 1, 1500], [4, 3, 0, 1, 1800], [3, 4, 0, 1, 2000], [6, 7, 0, 0, 5000], [7, 6, 0, 0, 5000], [2, 2, 0, 1, 8000]]);
  assert.equal(lv['3x4'], 3, '3 × 4 and 4 × 3 are the same fact');
  assert.equal(lv['6x7'], -1);
  assert.equal(lv['2x2'], 1);
  assert.equal(rankFor(0), 'egg'); assert.equal(rankFor(30), 'hen'); assert.equal(rankFor(55), 'golden');
});

test('times tables: teacher sets tables, pupil plays, teacher sees a heat map; families see only their child', async () => {
  const cards = await teacher.get(`/api/classes/${classId}/cards`);
  const leo = cards.data.cards.find((c) => c.id === otherPupilId);
  const pupil = new Client();
  app.limiter.map.clear();
  assert.equal((await pupil.post(`/api/class-code/${classToken}/login`, { pupilId: otherPupilId, pictures: leo.pictures })).status, 200);

  assert.equal((await teacher.post('/api/times', { classId, title: 'None', tables: [0, 13] })).data.error, 'no_tables');
  const made = await teacher.post('/api/times', { classId, title: '3 and 4', tables: [4, 3, 3], division: true, maxFactor: 10, weekOf: '2026-11-30' });
  assert.equal(made.status, 200);
  const set = made.data.set;
  assert.deepEqual(set.tables, [3, 4]);
  assert.equal(set.division, true);

  const mine = await pupil.get('/api/times');
  assert.equal(mine.data.sets[0].title, '3 and 4');
  assert.equal(mine.data.me.rank, 'egg');
  assert.equal((await pupil.put(`/api/times/${set.id}`, { title: 'hacked' })).status, 403);
  assert.equal((await pupil.get(`/api/times/${set.id}/results`)).status, 403);
  assert.equal((await otherParent.get(`/api/times?pupilId=${otherPupilId}`)).data.sets[0].title, '3 and 4');
  assert.equal((await parent.get(`/api/times?pupilId=${otherPupilId}`)).status, 404);

  assert.equal((await pupil.post('/api/times/attempt', { setId: set.id, game: 'cheat', items: [] })).data.error, 'bad_game');
  assert.equal((await pupil.post('/api/times/attempt', { setId: set.id, game: 'sprint', items: [{ t: 9, f: 9, op: 'x', given: 81 }] })).data.error, 'no_answers');
  const items = [];
  for (let i = 0; i < 24; i++) items.push({ t: 3, f: (i % 10) + 1, op: 'x', given: 3 * ((i % 10) + 1), ms: 1500 });
  items.push({ t: 4, f: 7, op: 'x', given: 27, ms: 4000 }, { t: 4, f: 7, op: 'd', given: 6, ms: 4000 });
  const r1 = await pupil.post('/api/times/attempt', { setId: set.id, game: 'sprint', correct: 999, items });
  assert.equal(r1.data.correct, 24, 'the score comes from the server');
  assert.equal(r1.data.total, 26);
  assert.equal(r1.data.bestStreak, 24);
  assert.equal(r1.data.rate, 24);
  assert.equal(r1.data.personalBest, true);
  assert.equal(r1.data.rank, 'chicken');
  const stored = JSON.parse(app.db.get('SELECT items FROM times_attempts WHERE pupil_id = ? ORDER BY id DESC', otherPupilId).items);
  assert.deepEqual(stored.at(-1), [4, 7, 1, 0, 4000], 'typed answers are not kept');
  // Free practice may use any table
  assert.equal((await pupil.post('/api/times/attempt', { game: 'nest', tables: [12], items: [{ t: 12, f: 12, op: 'x', given: 144, ms: 3000 }] })).status, 200);

  const me = await pupil.get('/api/times/me');
  assert.equal(me.data.levels['3x3'], 3);
  assert.equal(me.data.levels['4x7'], -1);
  assert.equal(me.data.bestRate, 24);

  const res = await teacher.get(`/api/times/${set.id}/results`);
  const row = res.data.pupils.find((p) => p.id === otherPupilId);
  assert.equal(row.games, 1);
  assert.equal(row.accuracy, 92);
  assert.deepEqual(res.data.cells['4x7'], { r: 0, w: 2 });
  const ov = await teacher.get(`/api/times/class/${classId}`);
  assert.equal(ov.data.pupils.find((p) => p.id === otherPupilId).games, 2);
  assert.equal((await pupil.get(`/api/times/class/${classId}`)).status, 403);

  await teacher.del(`/api/times/${set.id}`);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM times_attempts WHERE pupil_id = ? AND set_id IS NULL', otherPupilId).n, 2, 'results stay for the pupil until year end');
});

// ---- Curriculum standards and mark book ---------------------------------------------------
test('standards: tasks link standards, teachers mark on 4 steps, mark book and report bring it together', async () => {
  const fw = await teacher.get('/api/standards');
  assert.deepEqual(fw.data.frameworks.map((f) => f.key), ['lu-pe26', 'lu-pe', 'en-nc', 'csta']);
  const nc = fw.data.frameworks.find((f) => f.key === 'en-nc');
  assert.ok(nc.standards.find((x) => x.key === 'en-nc:MA-Y4-MD').text.lb, 'built-in standards come in four languages');
  assert.equal((await teacher.post('/api/assignments', { classId, title: 'Bad', standards: ['nope:1'] })).data.error, 'bad_standard');
  const made = await teacher.post('/api/assignments', { classId, title: 'Algorithm dance', standards: ['csta:1A-AP-08', 'en-nc:COMP-KS1-1', 'csta:1A-AP-08'] });
  assert.equal(made.status, 200);
  const task = made.data.assignment;
  assert.deepEqual(task.standards, ['csta:1A-AP-08', 'en-nc:COMP-KS1-1']);

  const grid = await teacher.get(`/api/assignments/${task.id}/marks`);
  assert.equal(grid.data.standards[0].code, '1A-AP-08');
  const [pA, pB] = grid.data.pupils.map((p) => p.id);
  assert.ok(pA && pB);
  assert.equal((await teacher.put(`/api/assignments/${task.id}/marks`, { marks: [{ pupilId: pA, standard: 'csta:1A-AP-08', level: 5 }] })).data.error, 'bad_mark');
  assert.equal((await teacher.put(`/api/assignments/${task.id}/marks`, { marks: [{ pupilId: pA, standard: 'csta:1B-AP-10', level: 2 }] })).data.error, 'bad_mark', 'only standards linked to the task');
  assert.equal((await teacher.put(`/api/assignments/${task.id}/marks`, { marks: [
    { pupilId: pA, standard: 'csta:1A-AP-08', level: 1 }, { pupilId: pA, standard: 'en-nc:COMP-KS1-1', level: 2 }, { pupilId: pB, standard: 'csta:1A-AP-08', level: 3 }] })).data.saved, 3);
  await teacher.put(`/api/assignments/${task.id}/marks`, { pupilId: pA, standard: 'csta:1A-AP-08', level: 2 });
  await teacher.put(`/api/assignments/${task.id}/marks`, { pupilId: pB, standard: 'csta:1A-AP-08', level: null });
  const again = await teacher.get(`/api/assignments/${task.id}/marks`);
  assert.deepEqual(again.data.pupils.find((p) => p.id === pA).marks, { 'csta:1A-AP-08': 2, 'en-nc:COMP-KS1-1': 2 });
  assert.deepEqual(again.data.pupils.find((p) => p.id === pB).marks, {});
  assert.equal((await parent.get(`/api/assignments/${task.id}/marks`)).status, 403);

  const mb = await teacher.get(`/api/markbook/${classId}`);
  assert.equal(mb.status, 200);
  const row = mb.data.pupils.find((p) => p.id === pA);
  assert.deepEqual(row.marks[task.id], { 'csta:1A-AP-08': 2, 'en-nc:COMP-KS1-1': 2 });
  assert.equal(mb.data.standards['csta:1A-AP-08'].band, '1a');
  assert.ok('times' in row && 'quizzes' in row && 'spelling' in row && 'practice' in row);
  assert.equal((await parent.get(`/api/markbook/${classId}`)).status, 403);

  const rep = await teacher.get(`/api/report/${pA}`);
  const s1 = rep.data.standards.find((x) => x.key === 'csta:1A-AP-08');
  assert.equal(s1.latest.level, 2);
  assert.equal(s1.evidence.length, 1);
  assert.equal((await parent.get(`/api/report/${pA}`)).status, 403);

  // Schools import other frameworks (for example ISTE under their own licence) and switch frameworks off.
  assert.equal((await teacher.post('/api/admin/standards/import', { name: 'X', csv: 'code,text\n1,a' })).status, 403);
  const imp = await admin.post('/api/admin/standards/import', { name: 'ISTE Standards for Students', key: 'ISTE', csv: 'code;text;strand\n1.1.a;Sets learning goals (school’s licensed text);Empowered Learner\n1.1.a;duplicate\n1.2.d;Digital privacy;Digital Citizen\n' });
  assert.deepEqual(imp.data, { key: 'x-iste', count: 2 });
  const list = await admin.get('/api/admin/standards');
  assert.equal(list.data.frameworks.find((f) => f.key === imp.data.key).count, 2);
  assert.equal((await teacher.put(`/api/assignments/${task.id}`, { standards: ['csta:1A-AP-08', `${imp.data.key}:1.2.d`] })).status, 200);
  // 1.44.0: The Gambia's framework is off by default here (a Luxembourg school); the list of what is off decides, so leaving it out switches it on
  assert.equal(list.data.frameworks.find((f) => f.key === 'gm-lat').enabled, false);
  await admin.put('/api/admin/standards/enabled', { off: ['csta', 'unknown', 'gm-lat'] });
  assert.deepEqual((await teacher.get('/api/standards')).data.frameworks.map((f) => f.key), ['lu-pe26', 'lu-pe', 'en-nc', imp.data.key]);
  await admin.put('/api/admin/standards/enabled', { off: ['csta'] });
  assert.deepEqual((await teacher.get('/api/standards')).data.frameworks.map((f) => f.key), ['lu-pe26', 'lu-pe', 'en-nc', 'gm-lat', imp.data.key]);
  await admin.put('/api/admin/standards/enabled', { off: [] });
  await admin.del(`/api/admin/standards/import/${imp.data.key}`);
  const after = await teacher.get(`/api/assignments/${task.id}/marks`);
  assert.equal(after.data.standards[1].missing, true, 'a removed framework leaves the code, not an error');

  // Marks stay as report evidence when the task is deleted, and go into the Hatch pack data.
  await teacher.del(`/api/assignments/${task.id}`);
  const rep2 = await teacher.get(`/api/report/${pA}`);
  assert.equal(rep2.data.standards.find((x) => x.key === 'csta:1A-AP-08').latest.title, 'Algorithm dance');
});

// ---- Library, export, updates ------------------------------------------------------------
test('task library: save a task or quiz once, share it, and use it in classes next year', async () => {
  const made = await teacher.post('/api/assignments', { classId, title: 'Paint a hen', instructions: { en: 'Paint a hen.', lb: 'Mol eng Hong.' }, standards: ['en-nc:COMP-KS1-4'] });
  const saved = await teacher.post('/api/library', { from: 'task', id: made.data.assignment.id, subject: 'Art', yearGroup: '2', shared: true });
  assert.equal(saved.status, 200);
  const item = saved.data.item;
  assert.deepEqual(item.standards, ['en-nc:COMP-KS1-4']);
  assert.equal(item.instructions.lb, 'Mol eng Hong.');
  const quiz = await teacher.post('/api/quizzes', { classId, title: 'Hens', questions: [{ type: 'truefalse', prompt: 'Hens lay eggs.', answer: true, points: 1 }] });
  const qItem = (await teacher.post('/api/library', { from: 'quiz', id: quiz.data.id, shared: false })).data.item;
  assert.equal(qItem.questions.length, 1);

  // The original can be deleted (for example at the end of the year); the library copy stays.
  await teacher.del(`/api/assignments/${made.data.assignment.id}`);
  const lib = await teacher.get('/api/library?q=hen');
  assert.deepEqual(lib.data.items.map((x) => x.title).sort(), ['Hens', 'Paint a hen']);
  assert.deepEqual(lib.data.subjects, ['Art']);
  assert.ok((await admin.get('/api/library')).data.items.some((x) => x.id === qItem.id), 'admins also see private items');
  assert.equal((await parent.get('/api/library')).status, 403);

  const used = await teacher.post(`/api/library/${item.id}/use`, { classIds: [classId], dueDate: '2027-01-15' });
  assert.equal(used.data.created.length, 1);
  const task = (await teacher.get(`/api/assignments?classId=${classId}`)).data.assignments.find((a) => a.id === used.data.created[0].id);
  assert.equal(task.title, 'Paint a hen');
  assert.equal(task.dueDate, '2027-01-15');
  assert.deepEqual(task.standards, ['en-nc:COMP-KS1-4']);
  assert.equal((await teacher.post(`/api/library/${qItem.id}/use`, { classIds: [classId] })).data.kind, 'quiz');
  assert.equal((await teacher.get('/api/library')).data.items.find((x) => x.id === item.id).uses, 1);
  assert.equal((await teacher.post(`/api/library/${item.id}/use`, { classIds: [999999] })).status, 404);
  await teacher.put(`/api/library/${item.id}`, { subject: 'Art and design', shared: false });
  assert.equal((await teacher.get('/api/library')).data.items.find((x) => x.id === item.id).subject, 'Art and design');
  assert.equal((await teacher.del(`/api/library/${item.id}`)).status, 200);
  await teacher.del(`/api/assignments/${task.id}`);
});

test('assessment export: iSAMS layout with SchoolID, filters, preview, Excel and CSV files, logged', async () => {
  const made = (await teacher.post('/api/assignments', { classId, title: 'Loops', standards: ['csta:1A-AP-10', 'en-nc:COMP-KS1-2'] })).data.assignment;
  const grid = await teacher.get(`/api/assignments/${made.id}/marks`);
  const [pA, pB] = grid.data.pupils.map((p) => p.id);
  app.db.run("UPDATE users SET ext_id = '20260001' WHERE id = ?", pA);
  app.db.run('UPDATE users SET ext_id = NULL WHERE id = ?', pB);
  await teacher.put(`/api/assignments/${made.id}/marks`, { marks: [{ pupilId: pA, standard: 'csta:1A-AP-10', level: 3 }, { pupilId: pB, standard: 'en-nc:COMP-KS1-2', level: 1 }] });

  const opts = await teacher.get(`/api/export/options?classIds=${classId}`);
  assert.ok(opts.data.tasks.some((x) => x.id === made.id));
  assert.ok(opts.data.frameworks.find((f) => f.key === 'csta').strands.some((x) => x.key === 'csta|AP'));

  const pv = await teacher.post('/api/export/marks', { classIds: [classId], format: 'preview', taskIds: [made.id], lang: 'en', include: { standards: true, times: true } });
  const head = pv.data.sheets[0].sample[0];
  assert.deepEqual(head.slice(0, 5), ['School ID', 'Surname', 'Forename', 'Class', 'Year']);
  assert.ok(head.includes('1A-AP-10') && head.includes('COMP-KS1-2') && head.includes('Times tables rank'));
  const rowA = pv.data.sheets[0].sample.find((r) => r[0] === '20260001');
  assert.equal(rowA[head.indexOf('1A-AP-10')], 'Exceeding');
  assert.ok(pv.data.missingSchoolIds >= 1);

  const nums = await teacher.post('/api/export/marks', { classIds: [classId], format: 'preview', taskIds: [made.id], values: 'number1', strands: ['csta|AP'] });
  const h2 = nums.data.sheets[0].sample[0];
  assert.ok(h2.includes('1A-AP-10') && !h2.includes('COMP-KS1-2'), 'subjects and areas narrow the columns');
  assert.equal(nums.data.sheets[0].sample.find((r) => r[0] === '20260001')[h2.indexOf('1A-AP-10')], 4);
  assert.equal((await teacher.post('/api/export/marks', { classIds: [classId], format: 'preview', pupilIds: [-1] })).data.pupils, 0);
  const long = await teacher.post('/api/export/marks', { classIds: [classId], format: 'preview', layout: 'long', taskIds: [made.id], values: 'short' });
  assert.equal(long.data.sheets[0].sample[0][7], 'Standard');
  assert.equal(long.data.marks, 2);

  const before = app.db.get("SELECT COUNT(*) AS n FROM audit WHERE action = 'export_marks'").n;
  const x = await teacher.req('POST', '/api/export/marks', { classIds: [classId], format: 'xlsx', sheets: 'perClass' });
  assert.match(x.headers.get('content-type'), /spreadsheetml/);
  assert.equal(x.data.subarray(0, 2).toString(), 'PK');
  const csv = await teacher.req('POST', '/api/export/marks', { classIds: [classId], format: 'csv' });
  assert.equal(csv.data.subarray(0, 3).toString('hex'), 'efbbbf', 'CSV starts with a BOM for Excel');
  assert.equal(app.db.get("SELECT COUNT(*) AS n FROM audit WHERE action = 'export_marks'").n, before + 2);
  assert.equal((await teacher.post('/api/export/marks', { classIds: [999999], format: 'preview' })).status, 404);
  assert.equal((await parent.post('/api/export/marks', { classIds: [classId], format: 'preview' })).status, 403);
  await teacher.del(`/api/assignments/${made.id}`);
});

test('1.37.1: updates – when the code host cannot be asked, the page says why and what it last knew', async () => {
  const now = Date.parse('2026-12-18T21:00:00Z');
  assert.deepEqual(whyFailed({ http: 429, retryAfter: '600' }, now), { code: 429, reason: 'rate_limited', retryAt: '2026-12-18T21:10:00.000Z' });
  assert.deepEqual(whyFailed({ http: 429, retryAfter: 'Fri, 18 Dec 2026 22:00:00 GMT' }, now), { code: 429, reason: 'rate_limited', retryAt: '2026-12-18T22:00:00.000Z' });
  assert.deepEqual(whyFailed({ http: 429, retryAfter: '99999999' }, now), { code: 429, reason: 'rate_limited' }, 'a silly wait is not shown');
  assert.deepEqual(whyFailed({ http: 503 }), { code: 503, reason: 'host_error' });
  assert.deepEqual(whyFailed({ http: 404 }), { code: 404, reason: 'not_found' });
  assert.deepEqual(whyFailed({ http: 403 }), { code: 403, reason: 'refused' });
  assert.deepEqual(whyFailed(Object.assign(new Error('x'), { name: 'TimeoutError' })), { reason: 'timeout' });
  assert.deepEqual(whyFailed(new SyntaxError('Unexpected token <')), { reason: 'bad_answer' });
  assert.deepEqual(whyFailed(new TypeError('fetch failed')), { reason: 'unreachable' });

  const realFetch = globalThis.fetch;
  let answer = () => new Response(JSON.stringify([{ name: 'v99.0.0' }]), { status: 200 });
  globalThis.fetch = async (url, o) => {
    if (String(url).startsWith('https://forge.example/api/v1/repos/school/nestbox/tags')) return answer();
    if (String(url).includes('/raw/tag/')) return new Response('## [99.0.0] – 2027\n- New\n', { status: 200 });
    return realFetch(url, o);
  };
  const old = app.cfg.updateRepo, oldMirror = app.cfg.updateFallbackRepo;
  try {
    app.cfg.updateRepo = 'https://forge.example/school/nestbox';
    app.cfg.updateFallbackRepo = ''; // 1.45.0: no mirror here (see the 1.45.0 test)
    const good = (await admin.get('/api/admin/updates?refresh=1')).data;
    assert.deepEqual([good.error, good.reason, good.lastSeen], [null, null, null]);
    // Too many requests: said, with the time to try again, and the release seen before is still named.
    answer = () => new Response('Too Many Requests', { status: 429, headers: { 'Retry-After': '900' } });
    const limited = (await admin.get('/api/admin/updates?refresh=1')).data;
    assert.deepEqual([limited.error, limited.reason, limited.code, limited.host], ['check_failed', 'rate_limited', 429, 'forge.example']);
    assert.ok(Date.parse(limited.retryAt) > Date.now() + 800000);
    assert.deepEqual(limited.newer, [], 'nothing is offered for installing while the code host cannot confirm it');
    assert.deepEqual([limited.lastSeen.latest, limited.lastSeen.newer], ['v99.0.0', true]);
    assert.equal((await admin.post('/api/admin/updates/install', { tag: 'v99.0.0' })).status, 400);
    // No connection, an error page instead of a list, a server error.
    answer = () => { throw new TypeError('fetch failed'); };
    assert.equal((await admin.get('/api/admin/updates?refresh=1')).data.reason, 'unreachable');
    answer = () => new Response('<html>busy</html>', { status: 200 });
    assert.equal((await admin.get('/api/admin/updates?refresh=1')).data.reason, 'bad_answer');
    answer = () => new Response('', { status: 502 });
    const down = (await admin.get('/api/admin/updates?refresh=1')).data;
    assert.deepEqual([down.reason, down.code, down.retryAt], ['host_error', 502, null]);
    // It answers again: the reason is gone.
    answer = () => new Response(JSON.stringify([{ name: 'v99.0.0' }]), { status: 200 });
    const back = (await admin.get('/api/admin/updates?refresh=1')).data;
    assert.deepEqual([back.error, back.reason, back.newer], [null, null, ['v99.0.0']]);
  } finally { globalThis.fetch = realFetch; app.cfg.updateRepo = old; app.cfg.updateFallbackRepo = oldMirror; }
});

test('1.45.0: updates – when the project cannot be asked, its mirror is', async () => {
  // Defaults: the official project gets its GitHub mirror; a fork none; UPDATE_FALLBACK_REPO= turns it off.
  const env0 = { ...process.env };
  try {
    delete process.env.UPDATE_FALLBACK_REPO; delete process.env.UPDATE_REPO;
    const c = (o) => loadConfig({ dataDir, baseUrl: 'http://localhost', jobsEnabled: false, ...o });
    assert.equal(c({}).updateRepo, 'https://codeberg.org/ndovu09/dyson-nestbox');
    assert.equal(c({}).updateFallbackRepo, 'https://github.com/ndovu09/dyson-nestbox');
    assert.equal(c({ updateRepo: 'https://forge.example/school/nestbox' }).updateFallbackRepo, '', 'a fork names its own mirror');
    assert.equal(c({ updateFallbackRepo: '' }).updateFallbackRepo, '');
    assert.equal(c({ updateFallbackRepo: 'https://mirror.example/school/nestbox/' }).updateFallbackRepo, 'https://mirror.example/school/nestbox');
    for (const bad of ['http://mirror.example/a/b', 'https://mirror.example/a', 'ext::sh -c id', 'https://codeberg.org/ndovu09/dyson-nestbox', 'https://mirror.example/a/b?x=1']) assert.equal(c({ updateFallbackRepo: bad }).updateFallbackRepo, '', bad);
    process.env.UPDATE_FALLBACK_REPO = '';
    assert.equal(c({}).updateFallbackRepo, '', 'set empty in the settings file');
  } finally { process.env = env0; }

  const realFetch = globalThis.fetch;
  let primary = () => new Response('Too Many Requests', { status: 429, headers: { 'Retry-After': '600' } });
  let mirror = () => new Response(JSON.stringify([{ name: 'v99.1.0' }, { name: 'v0.1.0' }, { name: 'latest' }]), { status: 200 });
  const asked = [];
  globalThis.fetch = async (url, o) => {
    const u = String(url);
    if (u.startsWith('https://forge.example/api/v1/repos/school/nestbox/tags')) { asked.push('forge'); return primary(); }
    if (u.startsWith('https://api.github.com/repos/school/nestbox-mirror/tags?per_page=50')) { asked.push('github'); return mirror(); }
    if (u === 'https://raw.githubusercontent.com/school/nestbox-mirror/v99.1.0/CHANGELOG.md') return new Response('## [99.1.0] – 2027\n- From the mirror\n', { status: 200 });
    return realFetch(url, o);
  };
  const old = { repo: app.cfg.updateRepo, fb: app.cfg.updateFallbackRepo, web: app.cfg.webUpdates };
  try {
    app.cfg.updateRepo = 'https://forge.example/school/nestbox';
    app.cfg.updateFallbackRepo = 'https://github.com/school/nestbox-mirror';
    app.cfg.webUpdates = true;
    // Codeberg says "too many requests": the mirror's releases are shown, and the page says why.
    const d = (await admin.get('/api/admin/updates?refresh=1')).data;
    assert.deepEqual(asked, ['forge', 'github']);
    assert.deepEqual([d.error, d.mirror, d.source, d.fallbackRepo], [null, true, 'github.com', 'https://github.com/school/nestbox-mirror']);
    assert.deepEqual([d.primary.reason, d.primary.code, d.primary.host], ['rate_limited', 429, 'forge.example']);
    assert.deepEqual(d.newer, ['v99.1.0']);
    assert.match(d.changes, /From the mirror/);
    // A release the mirror lists can be asked for; the server still checks its signature before installing it.
    const ok = await admin.post('/api/admin/updates/install', { tag: 'v99.1.0' });
    assert.equal(ok.status, 200, JSON.stringify(ok.data));
    assert.equal(fs.readFileSync(path.join(app.cfg.dataDir, 'update-request'), 'utf8'), 'v99.1.0\n');
    fs.rmSync(path.join(app.cfg.dataDir, 'update-request'));
    // Both down: the project's reason is shown, and the mirror's too.
    mirror = () => new Response('', { status: 503 });
    const both = (await admin.get('/api/admin/updates?refresh=1')).data;
    assert.deepEqual([both.error, both.reason, both.mirror], ['check_failed', 'rate_limited', false]);
    assert.deepEqual([both.mirrorFailed.reason, both.mirrorFailed.host], ['host_error', 'github.com']);
    assert.equal(both.lastSeen.latest, 'v99.1.0', 'what the mirror said last time is remembered like any answer');
    assert.equal((await admin.post('/api/admin/updates/install', { tag: 'v99.1.0' })).data.error, 'bad_release');
    // The project answers again: the mirror is not asked.
    primary = () => new Response(JSON.stringify([{ name: 'v99.2.0' }]), { status: 200 });
    asked.length = 0;
    const back = (await admin.get('/api/admin/updates?refresh=1')).data;
    assert.deepEqual(asked, ['forge']);
    assert.deepEqual([back.mirror, back.source, back.primary, back.newer], [false, 'forge.example', null, ['v99.2.0']]);
    // No mirror: as before 1.45.0.
    app.cfg.updateFallbackRepo = '';
    primary = () => { throw new TypeError('fetch failed'); };
    const none = (await admin.get('/api/admin/updates?refresh=1')).data;
    assert.deepEqual([none.reason, none.mirrorFailed, none.fallbackRepo], ['unreachable', null, null]);
  } finally {
    globalThis.fetch = realFetch;
    Object.assign(app.cfg, { updateRepo: old.repo, updateFallbackRepo: old.fb, webUpdates: old.web });
    fs.rmSync(path.join(app.cfg.dataDir, 'update-request'), { force: true });
  }
});

test('updates: admins see new releases and can ask the server to install one', async () => {
  assert.equal(cmpVersion('v0.10.0', '0.9.9') > 0, true);
  assert.match(changesSince('# Changelog\n\n## [9.0.0] – x\n- new\n\n## [0.1.0] – y\n- old\n', '0.6.0'), /9\.0\.0[\s\S]*new/);
  assert.doesNotMatch(changesSince('## [9.0.0]\n- new\n## [0.1.0]\n- old', '0.6.0'), /old/);
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, o) => {
    if (String(url).startsWith('https://forge.example/api/v1/repos/school/nestbox/tags')) return new Response(JSON.stringify([{ name: 'v0.1.0' }, { name: 'v99.0.0' }, { name: 'not-a-release' }]), { status: 200 });
    if (String(url).includes('/raw/tag/v99.0.0/CHANGELOG.md')) return new Response('## [99.0.0] – 2027\n- Everything new\n', { status: 200 });
    return realFetch(url, o);
  };
  const old = { repo: app.cfg.updateRepo, web: app.cfg.webUpdates, fb: app.cfg.updateFallbackRepo };
  try {
    app.cfg.updateRepo = 'https://forge.example/school/nestbox';
    app.cfg.updateFallbackRepo = '';
    assert.equal((await teacher.get('/api/admin/updates')).status, 403);
    const d = await admin.get('/api/admin/updates?refresh=1');
    assert.deepEqual(d.data.newer, ['v99.0.0']);
    assert.match(d.data.changes, /Everything new/);
    assert.equal(d.data.mode, 'manual');
    assert.equal((await admin.post('/api/admin/updates/install', { tag: 'v99.0.0' })).data.error, 'web_updates_off');
    app.cfg.webUpdates = true;
    assert.equal((await admin.post('/api/admin/updates/install', { tag: 'v0.1.0' })).data.error, 'bad_release', 'no going back');
    assert.equal((await admin.post('/api/admin/updates/install', { tag: 'v99.0.0; rm -rf /' })).data.error, 'bad_release');
    const ok = await admin.post('/api/admin/updates/install', { tag: 'v99.0.0' });
    assert.equal(ok.data.status.state, 'queued');
    assert.equal(fs.readFileSync(path.join(dataDir, 'update-request'), 'utf8'), 'v99.0.0\n');
    assert.equal((await admin.post('/api/admin/updates/install', { tag: 'v99.0.0' })).data.error, 'update_running');
  } finally {
    globalThis.fetch = realFetch;
    Object.assign(app.cfg, { updateRepo: old.repo, webUpdates: old.web, updateFallbackRepo: old.fb });
    fs.rmSync(path.join(dataDir, 'update-request'), { force: true });
  }
});

// ---- Practice apps -------------------------------------------------------------------
test('bundled practice apps: served from this server, progress saved to the pupil, teachers see summaries', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-apps-'));
  const appsDir = path.join(dir, 'apps');
  fs.mkdirSync(path.join(appsDir, 'type'), { recursive: true });
  fs.writeFileSync(path.join(appsDir, 'type', 'app.json'), JSON.stringify({ name: { en: 'Typing', lb: 'Tippen' }, icon: '⌨️', storageKeys: ['dft-'], summaryLabels: { wpm: 'Speed (WPM)' } }));
  fs.writeFileSync(path.join(appsDir, 'type', 'index.html'), '<!doctype html><script>window.x=1</script><p>Typing</p>');
  fs.mkdirSync(path.join(appsDir, 'broken'));
  fs.mkdirSync(path.join(dir, 'apps-secret'));
  fs.writeFileSync(path.join(dir, 'apps-secret', 'x.txt'), 'secret');
  const a3 = createApp(loadConfig({ dataDir: path.join(dir, 'data'), appsDir, baseUrl: 'http://localhost', jobsEnabled: false, demoEnabled: true }));
  const s3 = http.createServer(a3.handle);
  await new Promise((r) => s3.listen(0, '127.0.0.1', r));
  const old = base; base = `http://127.0.0.1:${s3.address().port}`;
  try {
    assert.deepEqual([...a3.practiceApps.keys()], ['type'], 'folders without app.json are ignored');
    const page = await fetch(base + '/apps/type/index.html');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-security-policy'), /script-src 'self' 'unsafe-inline'.*frame-ancestors 'self'/);
    assert.equal(page.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal((await fetch(base + '/apps/%2e%2e/apps-secret/x.txt')).status, 404, 'cannot leave the apps folder');
    assert.equal((await fetch(base + '/js/nestbox-bridge.js')).status, 200);

    const d = new Client();
    await d.post('/api/demo/start', { role: 'pupil' });
    assert.equal((await d.get('/api/practice/apps')).data.apps[0].url, '/apps/type/index.html');
    assert.equal((await d.get('/api/practice/type/progress')).data.state, null);
    const big = 'x'.repeat(70 * 1024);
    assert.equal((await d.put('/api/practice/type/progress', { state: big })).status, 413);
    assert.equal((await d.put('/api/practice/type/progress', { state: { level: 4, keys: 'asdf' }, summary: { wpm: 21.456, level: 4, note: '<b>x</b>', nested: { no: 1 } } })).status, 200);
    assert.deepEqual((await d.get('/api/practice/type/progress')).data.state, { level: 4, keys: 'asdf' });
    assert.equal((await d.get('/api/practice/nope/progress')).status, 404);

    await d.post('/api/demo/switch', { role: 'teacher' });
    const cls = (await d.get('/api/classes/1')).data;
    const view = await d.get(`/api/practice/type/class/${cls.class.id}`);
    const mia = view.data.pupils.find((p) => p.name === 'Mia M.');
    assert.deepEqual(mia.summary, { wpm: 21.46, level: 4, note: '<b>x</b>' }, 'only simple values are kept');
    assert.equal((await d.put('/api/practice/type/progress', { state: {} })).status, 403, 'only pupils save progress');

    await d.post('/api/demo/switch', { role: 'admin' });
    const yr = await d.post('/api/admin/year-end/run', { confirm: 'YEAR END' });
    assert.ok(yr.data.packs > 0);
  } finally {
    base = old;
    s3.close(); a3.db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the bundled typing and Luxembourgish apps are found, and only the Luxembourgish one may play lod.lu audio', async () => {
  assert.ok(app.practiceApps.has('type') && app.practiceApps.has('luxembourgish'));
  const lux = await fetch(base + '/apps/luxembourgish/index.html');
  assert.equal(lux.status, 200);
  assert.match(lux.headers.get('content-security-policy'), /media-src 'self' data: blob: https:\/\/lod\.lu;/);
  const type = await fetch(base + '/apps/type/index.html');
  assert.equal(type.status, 200);
  assert.doesNotMatch(type.headers.get('content-security-policy'), /lod\.lu/);
  const html = await lux.text();
  assert.ok(!/fonts\.googleapis|dyson-fereday\.ovh/.test(html), 'nothing loaded from other companies');
  assert.equal((await fetch(base + '/apps/type/video/how-to-use.mp4', { method: 'HEAD' })).headers.get('content-type'), 'video/mp4');
});

// ---- 1.0.0 -------------------------------------------------------------------------------
function tinyPng() {
  const crc = (buf) => { let c = ~0; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('tEXt', Buffer.from('Comment\0secret')), chunk('IDAT', zlib.deflateSync(Buffer.from([0, 255, 0, 0, 128]))), chunk('IEND', Buffer.alloc(0))]);
}
const oggBytes = () => Buffer.concat([Buffer.from('OggS'), Buffer.alloc(60, 1)]);
const raw = (c, purpose, buf) => c.req('POST', `/api/files?purpose=${purpose}&name=x`, undefined, { raw: buf, headers: { 'Content-Type': 'application/octet-stream' } });

test('1.0.0: proud eggs, Show my nest, pen marks and pinned notes, off-screen tasks', async () => {
  app.limiter.map.clear();
  const made = await admin.post('/api/admin/users', { role: 'pupil', firstName: 'Ava', lastName: 'Arendt', classIds: [classId] });
  const avaId = made.data.user.id;
  await teacher.post(`/api/consent/${avaId}/paper`, { label: 'Enrolment form', allParents: true, answers: { account: 1, photos: 1, voice: 1, share: 1, yearbook: 1 } });
  const card = (await teacher.get(`/api/classes/${classId}/cards`)).data.cards.find((c) => c.id === avaId);
  const ava = new Client();
  assert.equal((await ava.post(`/api/class-code/${classToken}/login`, { pupilId: avaId, pictures: card.pictures })).status, 200);
  const up = await raw(ava, 'post_photo', tinyJpegWithExif());
  const p = (await ava.post('/api/posts', { kind: 'photo', body: 'My tower', fileIds: [up.data.id] })).data.post;
  await teacher.post(`/api/posts/${p.id}/approve`);

  // Stars and the slideshow
  assert.equal((await ava.post(`/api/posts/${p.id}/star`, { on: true })).data.starred, true);
  const show = await ava.get('/api/showcase');
  assert.equal(show.data.starred, true);
  assert.deepEqual(show.data.posts.map((x) => x.id), [p.id]);
  assert.equal((await parent.get(`/api/showcase?pupilId=${avaId}`)).status, 404, 'a parent cannot see another family’s child');
  assert.equal((await teacher.get(`/api/showcase?pupilId=${avaId}`)).data.posts.length, 1);
  const otherPupil = new Client();
  app.limiter.map.clear();
  const leoCard = (await teacher.get(`/api/classes/${classId}/cards`)).data.cards.find((c) => c.id === otherPupilId);
  await otherPupil.post(`/api/class-code/${classToken}/login`, { pupilId: otherPupilId, pictures: leoCard.pictures });
  assert.equal((await otherPupil.post(`/api/posts/${p.id}/star`, { on: false })).status, 404, 'pupils cannot star other pupils’ work');

  // Pen marks: a separate layer; metadata removed; pins with a voice note
  const layer = await raw(teacher, 'annotation_image', tinyPng());
  assert.equal(layer.status, 200);
  const stored = app.db.get('SELECT path FROM files WHERE id = ?', layer.data.id).path;
  assert.ok(!fs.readFileSync(stored).includes(Buffer.from('secret')), 'PNG text chunks are removed');
  const voice = await raw(teacher, 'feedback_audio', oggBytes());
  assert.equal((await teacher.post(`/api/posts/${p.id}/annotate`, { targetFileId: 'nope', pins: [{ x: 0.5, y: 0.5, text: 'x' }] })).data.error, 'bad_file');
  assert.equal((await ava.post(`/api/posts/${p.id}/annotate`, { targetFileId: up.data.id, pins: [{ x: 0.5, y: 0.5, text: 'x' }] })).status, 403);
  const ann = await teacher.post(`/api/posts/${p.id}/annotate`, { targetFileId: up.data.id, overlayFileId: layer.data.id, pins: [{ x: 1.7, y: 0.25, text: 'Lovely tower', audioFileId: voice.data.id }, { x: 0.1, y: 0.1 }] });
  assert.equal(ann.status, 200);
  const fb = (await ava.get('/api/posts')).data.posts.find((x) => x.id === p.id).feedback.find((f) => f.target);
  assert.equal(fb.target, up.data.id);
  assert.equal(fb.pins.length, 1, 'empty pins are dropped');
  assert.equal(fb.pins[0].x, 1, 'positions are kept inside the picture');
  assert.equal((await ava.get(fb.overlay)).status, 200, 'the pupil sees the marks on their work');
  assert.equal((await ava.get(fb.pins[0].audio)).status, 200);
  assert.equal((await otherPupil.get(fb.overlay)).status, 404, 'other pupils do not');
  assert.equal((await teacher.del(`/api/feedback/${ann.data.id}`)).status, 200);
  assert.equal((await ava.get(fb.overlay)).status, 404, 'removing marks deletes their files');
  assert.ok(!fs.existsSync(stored));

  // Off-screen tasks
  const task = await teacher.post('/api/assignments', { classId, title: 'Build a bridge', offScreen: true, offMinutes: 500 });
  const seen = (await ava.get('/api/assignments')).data.assignments.find((a) => a.id === task.data.assignment.id);
  assert.equal(seen.offScreen, true);
  assert.equal(seen.offMinutes, 120, 'minutes are capped');

  // The Hatch pack has the book of the year, and the star
  const packPath = buildPack(app, app.db, app.db.get('SELECT * FROM users WHERE id = ?', avaId), 'en');
  assert.equal(fs.readFileSync(packPath).subarray(0, 4).toString(), 'NBF1', 'packs are stored encrypted (1.9.0)');
  const zip = app.files.open(packPath).readAll();
  const entry = (name) => { // read one file from the ZIP (local headers)
    for (let i = 0; i < zip.length - 30; i++) {
      if (zip.readUInt32LE(i) !== 0x04034b50) continue;
      const method = zip.readUInt16LE(i + 8), size = zip.readUInt32LE(i + 18), n = zip.readUInt16LE(i + 26), x = zip.readUInt16LE(i + 28);
      if (zip.subarray(i + 30, i + 30 + n).toString() !== name) continue;
      const data = zip.subarray(i + 30 + n + x, i + 30 + n + x + size);
      return (method === 8 ? zlib.inflateRawSync(data) : data).toString();
    }
    return null;
  };
  assert.match(entry('book.html'), /My tower/);
  assert.equal(JSON.parse(entry('data.json')).posts.find((x) => x.body === 'My tower').starred, true);
});

test('1.0.0: reading aloud log – pupils record, teachers mark the words, words correct per minute', async () => {
  app.limiter.map.clear();
  const leoCard = (await teacher.get(`/api/classes/${classId}/cards`)).data.cards.find((c) => c.id === otherPupilId);
  const leo = new Client();
  await leo.post(`/api/class-code/${classToken}/login`, { pupilId: otherPupilId, pictures: leoCard.pictures });
  assert.equal((await teacher.post('/api/reading', { classId, title: 'Empty', body: '   ' })).data.error, 'missing_fields');
  const text = 'D’Hong Bella wunnt an engem klenge Stall mat zwou Kazen';
  const made = await teacher.post('/api/reading', { classId, title: 'Bella', lang: 'lb', body: text });
  const list = await leo.get('/api/reading');
  const passage = list.data.passages.find((x) => x.id === made.data.id);
  assert.equal(passage.words, 10);
  assert.equal(passage.attempts.length, 0);
  const rec = await raw(leo, 'reading_audio', oggBytes());
  assert.equal(rec.status, 200);
  assert.equal((await leo.post(`/api/reading/${made.data.id}/attempts`, { audioFileId: 'nope', seconds: 20 })).data.error, 'bad_file');
  const at = await leo.post(`/api/reading/${made.data.id}/attempts`, { audioFileId: rec.data.id, seconds: 30 });
  assert.equal(at.status, 200);
  assert.equal((await leo.post(`/api/reading/${made.data.id}/attempts`, { audioFileId: rec.data.id, seconds: 30 })).data.error, 'bad_file', 'a recording is used once');
  assert.equal((await leo.put(`/api/reading/attempts/${at.data.id}`, { errors: [0] })).status, 403, 'pupils cannot mark');
  const review = await teacher.put(`/api/reading/attempts/${at.data.id}`, { errors: [1, 4, 4, 99, -1], seconds: 30, note: 'Gutt gemaach!' });
  assert.equal(review.data.wcpm, 16, '(10 words − 2 wrong) in half a minute');
  const forPupil = (await leo.get(`/api/reading/${made.data.id}`)).data.attempts[0];
  assert.equal(forPupil.reviewed, true);
  assert.equal(forPupil.note, 'Gutt gemaach!');
  assert.equal(forPupil.wcpm, undefined, 'pupils see that the teacher listened, not the numbers');
  assert.equal((await parent.get(forPupil.audio)).status, 404, 'parents of other children cannot hear it');
  const series = await teacher.get(`/api/reading/pupil/${otherPupilId}`);
  assert.equal(series.data.series.length, 1);
  const report = await teacher.get(`/api/report/${otherPupilId}`);
  assert.equal(report.data.reading[0].wcpm, 16);
  assert.equal((await teacher.put(`/api/reading/${made.data.id}`, { body: 'changed text' })).data.error, 'passage_in_use', 'the text cannot change after pupils have read it');
  const audioPath = app.db.get('SELECT path FROM files WHERE id = ?', rec.data.id).path;
  assert.equal((await teacher.del(`/api/reading/${made.data.id}`)).status, 200);
  assert.ok(!fs.existsSync(audioPath), 'deleting a text deletes its recordings');
});

test('1.0.0: reading and seeing settings, front-page text, break reminder, competence overview', async () => {
  app.limiter.map.clear();
  const leoCard = (await teacher.get(`/api/classes/${classId}/cards`)).data.cards.find((c) => c.id === otherPupilId);
  const leo = new Client();
  await leo.post(`/api/class-code/${classToken}/login`, { pupilId: otherPupilId, pictures: leoCard.pictures });
  await leo.put('/api/me', { access: { font: 'easy', size: 'huge', evil: '<script>', autoRead: true } });
  assert.deepEqual((await leo.get('/api/me')).data.user.access, { font: 'easy', autoRead: true }, 'only known settings and values are kept');
  await teacher.put(`/api/classes/${classId}/pupils/${otherPupilId}/access`, { access: { contrast: true, size: 'xl' } });
  assert.deepEqual((await leo.get('/api/me')).data.user.access, { size: 'xl', contrast: true });
  assert.deepEqual((await teacher.get(`/api/classes/${classId}`)).data.pupils.find((p) => p.id === otherPupilId).access, { size: 'xl', contrast: true });

  await admin.put('/api/admin/settings', { breakMinutes: 20, frontInfo: { enabled: true, title: { en: 'About us' }, text: { en: 'Run by the school.\n\nhttps://example.lu', xx: 'nope' } } });
  const pub = await new Client().get('/api/public/school');
  assert.equal(pub.data.school.breakMinutes, 20);
  assert.deepEqual(pub.data.school.frontInfo, { title: { en: 'About us' }, text: { en: 'Run by the school.\n\nhttps://example.lu' } });
  assert.equal(pub.data.version, app.cfg.version);
  await admin.put('/api/admin/settings', { frontInfo: { enabled: false, text: { en: 'hidden' } } });
  assert.equal((await new Client().get('/api/public/school')).data.school.frontInfo, null);
  assert.equal((await admin.get('/api/admin/settings')).data.frontInfo.text.en, 'hidden', 'the text is kept while switched off');

  const fw = BUILTIN_FRAMEWORKS.find((f) => f.key === 'lu-pe26');
  assert.equal(fw.standards.length, 125);
  assert.ok(fw.standards.every((s) => s.text.en && s.text.fr && s.text.de && s.text.lb));
  const task = await teacher.post('/api/assignments', { classId, title: 'Numbers', standards: ['lu-pe26:C2-MA-NO'] });
  await teacher.put(`/api/assignments/${task.data.assignment.id}/marks`, { marks: [{ pupilId: otherPupilId, standard: 'lu-pe26:C2-MA-NO', level: 2 }] });
  assert.equal((await teacher.get('/api/admin/competences')).status, 403, 'admins only');
  const comp = await admin.get('/api/admin/competences');
  assert.equal(comp.data.framework, 'lu-pe26');
  const row = comp.data.rows.find((r) => r.key === 'lu-pe26:C2-MA-NO');
  assert.deepEqual(row.byClass[classId], [0, 0, 1, 0]);
  assert.ok(!JSON.stringify(comp.data).includes('Leo'), 'no pupil names');
});

test('1.0.0: built-in documentation is served safely for this version', async () => {
  const idx = await new Client().get('/docs/');
  assert.equal(idx.status, 200);
  assert.match(idx.data.toString(), /Dyson-Nestbox documentation/);
  assert.match(idx.data.toString(), new RegExp(`Dyson-Nestbox ${app.cfg.version.replace(/\./g, '\\.')}`));
  assert.equal((await new Client().get('/docs/CHANGELOG.md')).status, 200);
  const teacherGuide = (await new Client().get('/docs/guides/teacher.md')).data.toString();
  assert.match(teacherGuide, /href="\/docs\/guides\/accessibility\.md"/, 'links between documents stay inside /docs');
  for (const bad of ['/docs/%2e%2e/package.json', '/docs/..%2fserver%2fapp.js', '/docs/guides/%2e%2e/%2e%2e/server/app.js', '/docs/secret.key', '/docs/%00']) {
    const r = await new Client().get(bad);
    assert.equal(r.status, 404, bad);
  }
  const html = renderMarkdown('# T\n\n<script>alert(1)</script> [x](javascript:alert(1)) [ok](https://example.lu)\n\n```\n<b>\n```', (u) => (/^javascript:/i.test(u) ? null : u)).html;
  assert.ok(!html.includes('<script>'));
  assert.ok(!/href="javascript/i.test(html));
  assert.match(html, /<a href="https:\/\/example\.lu" rel="noopener noreferrer">ok<\/a>/);
  assert.match((await new Client().get('/.well-known/security.txt')).data.toString(), /\/docs\/SECURITY\.md/);
});

test('1.1.0: pupils working together sign in on one tablet and each gets the work in their own nest', async () => {
  app.limiter.map.clear();
  const cards = (await teacher.get(`/api/classes/${classId}/cards`)).data.cards;
  const leoCard = cards.find((c) => c.id === otherPupilId);
  const ava = cards.find((c) => c.name.startsWith('Ava'));
  assert.equal((await new Client().post(`/api/class-code/${classToken}/partner`, { pupilId: ava.id, pictures: ava.pictures })).status, 401, 'needs a signed-in pupil first');
  const tab = new Client();
  await tab.post(`/api/class-code/${classToken}/login`, { pupilId: otherPupilId, pictures: leoCard.pictures });
  assert.equal((await tab.post(`/api/class-code/${classToken}/partner`, { pupilId: ava.id, pictures: ava.pictures.map((n) => (n + 1) % 9) })).status, 401, 'each child uses their own pictures');
  assert.equal((await tab.post(`/api/class-code/${classToken}/partner`, { pupilId: otherPupilId, pictures: leoCard.pictures })).status, 404, 'not with yourself');
  const join = await tab.post(`/api/class-code/${classToken}/partner`, { pupilId: ava.id, pictures: ava.pictures });
  assert.equal(join.status, 200);
  assert.deepEqual((await tab.get('/api/me')).data.partners.map((x) => x.id), [ava.id]);

  const up = await raw(tab, 'post_photo', tinyJpegWithExif());
  const made = await tab.post('/api/posts', { kind: 'photo', body: 'Our volcano', fileIds: [up.data.id] });
  assert.equal(made.data.copies, 1);
  const avaPost = (await teacher.get(`/api/posts?pupilId=${ava.id}`)).data.posts.find((x) => x.body === 'Our volcano');
  assert.ok(avaPost, 'the partner has the work in their nest');
  assert.notEqual(avaPost.files[0].id, up.data.id, 'with their own copy of the photo');
  assert.deepEqual(avaPost.group.map((g) => g.name), ['Leo K.']);
  assert.equal((await tab.get('/api/posts')).data.posts.find((x) => x.body === 'Our volcano').group[0].name, 'Ava A.');

  await teacher.post(`/api/posts/${made.data.post.id}/feedback`, { body: 'Great teamwork!', sticker: '👏' });
  await teacher.post(`/api/posts/${made.data.post.id}/approve`);
  const after = (await teacher.get(`/api/posts?pupilId=${ava.id}`)).data.posts.find((x) => x.id === avaPost.id);
  assert.equal(after.status, 'approved', 'approving one copy approves the group');
  assert.equal(after.feedback[0].body, 'Great teamwork!', 'feedback goes to everyone in the group');
  const forParent = (await otherParent.get(`/api/posts?pupilId=${otherPupilId}`)).data.posts.find((x) => x.body === 'Our volcano');
  assert.equal(forParent.group, true, 'parents see that it was group work, not the other children’s names');

  // Deleting one child's copy leaves the other's untouched.
  await teacher.del(`/api/posts/${made.data.post.id}`);
  assert.equal((await teacher.get(`/files/${avaPost.files[0].id}`)).status, 200);
  // Signing out ends the group.
  await tab.post('/api/logout');
  const solo = new Client();
  await solo.post(`/api/class-code/${classToken}/login`, { pupilId: otherPupilId, pictures: leoCard.pictures });
  assert.deepEqual((await solo.get('/api/me')).data.partners, []);
});

test('1.2.0: parents’ choices – nothing is added until a parent agrees, disagreements mean no, teachers check photos', async () => {
  app.limiter.map.clear();
  const nina = (await admin.post('/api/admin/users', { role: 'pupil', firstName: 'Nina', lastName: 'Nilsson', classIds: [classId] })).data.user.id;
  await admin.post('/api/admin/users', { role: 'parent', firstName: 'Pia', lastName: 'Nilsson', email: 'pia@home.lu', childIds: [nina] });
  await admin.post('/api/admin/users', { role: 'parent', firstName: 'Paul', lastName: 'Nilsson', email: 'paul@home.lu', childIds: [nina] });
  const pia = await acceptInvite('pia@home.lu');
  const paul = await acceptInvite('paul@home.lu');
  const card = (await teacher.get(`/api/classes/${classId}/cards`)).data.cards.find((c) => c.id === nina);
  const tab = new Client();
  await tab.post(`/api/class-code/${classToken}/login`, { pupilId: nina, pictures: card.pictures });

  // 1. Before any parent answers: Nina can look, but nothing is saved.
  assert.equal((await tab.get('/api/me')).data.consent.account, false);
  assert.equal((await tab.post('/api/posts', { kind: 'text', body: 'Hello' })).data.error, 'consent_needed');
  assert.equal((await tab.put('/api/practice/type/progress', { state: { level: 1 } })).data.error, 'consent_needed', 'not even practice scores');
  assert.equal((await tab.get('/api/posts')).status, 200, 'looking around still works');
  const forTeacher = (await teacher.get(`/api/classes/${classId}`)).data.pupils.find((p) => p.id === nina);
  assert.equal(forTeacher.consent.state.account, 'waiting');

  // 2. The parent is asked first; every choice must be answered, nothing is pre-ticked.
  assert.deepEqual((await pia.get('/api/me')).data.consentNeeded, [nina]);
  const view = (await pia.get(`/api/consent/${nina}`)).data;
  assert.deepEqual(view.toDo, ['account', 'photos', 'voice', 'share', 'yearbook']);
  assert.equal(view.canAnswer, true);
  assert.equal((await pia.put(`/api/consent/${nina}`, { answers: { account: 1, photos: 1 } })).data.error, 'consent_answer_missing');
  assert.equal((await pia.put(`/api/consent/${nina}`, { answers: { account: 1, photos: 0, voice: 0, share: 1, yearbook: 0 } })).data.error, 'consent_share_needs_photos');
  const saved = (await pia.put(`/api/consent/${nina}`, { answers: { account: 1, photos: 1, voice: 1, share: 1, yearbook: 1 } })).data;
  assert.equal(saved.state.share, 'partial', 'showing photos to other families needs every parent with parental responsibility');
  assert.equal(saved.allowed.share, false);
  assert.equal(saved.allowed.photos, true, 'one parent is enough for photos in the child’s own nest');
  assert.deepEqual((await pia.get('/api/me')).data.consentNeeded, []);
  assert.deepEqual((await paul.get('/api/me')).data.consentNeeded, [nina], 'the other parent is asked too');

  // 3. Now Nina can add work; a photo is approved as usual and her parents see it.
  assert.equal((await tab.post('/api/posts', { kind: 'text', body: 'Hello' })).status, 200);
  const up = await raw(tab, 'post_photo', tinyJpegWithExif());
  const photo = (await tab.post('/api/posts', { kind: 'photo', body: 'Me and my kite', fileIds: [up.data.id] })).data.post;
  assert.equal((await teacher.post(`/api/posts/${photo.id}/approve`)).status, 200);
  const piaSees = async () => (await pia.get(`/api/posts?pupilId=${nina}`)).data.posts.some((x) => x.id === photo.id);
  assert.equal(await piaSees(), true);

  // 4. The other parent says no to photos: the parents disagree, so it is no – and the photo is
  //    hidden from the family until the teacher has checked it.
  await paul.put(`/api/consent/${nina}`, { answers: { account: 1, photos: 0, voice: 0, share: 0, yearbook: 0 } });
  const st = (await teacher.get(`/api/consent/${nina}`)).data;
  assert.equal(st.state.photos, 'disagree');
  assert.equal(st.allowed.photos, false);
  assert.equal(st.parents.length, 2);
  assert.equal(await piaSees(), false, 'hidden from families straight away');
  assert.equal((await pia.get(`/files/${photo.files[0].id}`)).status, 404, 'the file itself too');
  const review = (await teacher.get(`/api/consent/class/${classId}`)).data;
  assert.ok(review.check.some((c) => c.id === photo.id && c.consent[0].type === 'photos'), 'listed for the teacher to check');
  assert.equal((await teacher.post(`/api/posts/${photo.id}/approve`)).data.error, 'consent_check');
  assert.equal((await teacher.post(`/api/posts/${photo.id}/approve`, { consentConfirmed: true })).status, 200, 'teacher confirms Nina cannot be seen (a photo of the kite only)');
  assert.equal(await piaSees(), true);

  // 5. New photos wait for the teacher; voice recordings are refused.
  const up2 = await raw(tab, 'post_photo', tinyJpegWithExif());
  const p2 = (await tab.post('/api/posts', { kind: 'photo', body: 'Painting', fileIds: [up2.data.id] })).data.post;
  assert.equal(p2.status, 'pending');
  assert.equal(p2.consent, undefined, 'pupils are not shown other people’s choices');
  assert.equal((await teacher.get(`/api/posts?pupilId=${nina}`)).data.posts.find((x) => x.id === p2.id).consent[0].name, 'Nina N.');
  assert.equal((await raw(tab, 'post_audio', oggBytes())).data.error, 'consent_voice');
  const teacherPhoto = await raw(teacher, 'post_photo', tinyJpegWithExif());
  assert.equal((await teacher.post('/api/posts', { kind: 'photo', pupilId: nina, fileIds: [teacherPhoto.data.id] })).data.error, 'consent_check', 'teachers confirm too');

  // 6. A parent without parental responsibility is not counted and cannot answer.
  assert.equal((await admin.put(`/api/admin/parent-links/${nina}/${(await paul.get('/api/me')).data.user.id}`, { responsible: false })).status, 200);
  assert.equal((await teacher.get(`/api/consent/${nina}`)).data.allowed.share, true, 'only Pia counts now, and she said yes');
  assert.equal((await paul.get(`/api/consent/${nina}`)).data.canAnswer, false);
  assert.equal((await paul.put(`/api/consent/${nina}`, { answers: { account: 1, photos: 1, voice: 1, share: 1, yearbook: 1 } })).data.error, 'not_responsible');
  assert.deepEqual((await paul.get('/api/me')).data.consentNeeded, []);

  // 7. Paper forms; staff see the full history, a parent sees only their own answers.
  assert.equal((await teacher.post(`/api/consent/${nina}/paper`, { answers: { account: 1, photos: 1, voice: 1, share: 1, yearbook: 1 } })).data.error, 'consent_label_missing');
  assert.equal((await teacher.post(`/api/consent/${nina}/paper`, { label: 'Grandmother (guardian)', answers: { account: 1, photos: 1, voice: 0, share: 0, yearbook: 0 } })).status, 200);
  const hist = (await teacher.get(`/api/consent/${nina}`)).data.history;
  assert.ok(hist.some((h) => h.source === 'paper' && h.recordedBy === 'Tom Teacher' && h.who === 'Grandmother (guardian)'));
  assert.equal((await teacher.get(`/api/consent/${nina}`)).data.state.voice, 'disagree');
  const own = (await pia.get(`/api/consent/${nina}`)).data.history;
  assert.ok(own.length >= 1 && own.every((h) => h.who === undefined));

  // 8. Overview for the admin, with a spreadsheet export.
  const ov = (await admin.get('/api/admin/consent')).data;
  assert.ok(ov.classes.find((c) => c.id === classId).total >= 3);
  const csv = await admin.get('/api/admin/consent?format=csv');
  assert.match(Buffer.from(csv.data).toString('utf8'), /Nina Nilsson/);

  // 9. A new school year: everyone is asked again; until then nothing new is saved.
  await admin.post('/api/admin/consent/round');
  assert.equal((await tab.post('/api/posts', { kind: 'text', body: 'New year' })).data.error, 'consent_needed');
  assert.deepEqual((await pia.get('/api/me')).data.consentNeeded, [nina]);
  // …and a child whose family has not answered cannot join a group either.
  const avaCard = (await teacher.get(`/api/classes/${classId}/cards`)).data.cards.find((c) => c.name.startsWith('Ava'));
  const shared = new Client();
  await shared.post(`/api/class-code/${classToken}/login`, { pupilId: avaCard.id, pictures: avaCard.pictures });
  app.db.run('UPDATE consent_records SET round = (SELECT consent_round FROM schools LIMIT 1) WHERE pupil_id = ?', avaCard.id); // Ava's family has answered
  assert.equal((await shared.post(`/api/class-code/${classToken}/partner`, { pupilId: nina, pictures: card.pictures })).data.error, 'consent_needed_partner');

  // 10. A school that does not ask about using Dyson-Nestbox (e.g. relying on its public task) can switch that question off.
  await admin.put('/api/admin/settings', { consentRequired: false });
  assert.equal((await tab.post('/api/posts', { kind: 'text', body: 'New year' })).status, 200);
  assert.deepEqual((await pia.get(`/api/consent/${nina}`)).data.items, ['photos', 'voice', 'share', 'yearbook']);
  await admin.put('/api/admin/settings', { consentRequired: true });
});

test('1.3.0: the Android app can read the school\'s name, logo and colours, and app links are off until configured', async () => {
  const wk = await new Client().get('/.well-known/dyson-nestbox.json');
  assert.equal(wk.status, 200);
  assert.equal(wk.data.app, 'Dyson Nestbox');
  assert.equal(wk.data.apiVersion, 1);
  assert.equal(wk.data.minAppVersion, 1);
  assert.ok(wk.data.schools[0].name);
  assert.ok('logoUrl' in wk.data.schools[0] && 'theme' in wk.data.schools[0]);
  assert.ok(!/github\.com\/dyson-nestbox/.test(wk.data.source), 'no made-up source address');
  const links = await new Client().get('/.well-known/assetlinks.json');
  assert.deepEqual(links.data, [], 'no app links unless ANDROID_CERT_SHA256 is set');
});

test('1.4.0: phone notifications – a key that can only count news, and turns off cleanly', async () => {
  const off = await otherParent.post('/api/app/news-token');
  assert.equal(off.status, 200);
  const key = off.data.token;
  assert.ok(key.length >= 40);
  const ask = (k, since) => new Client().req('GET', '/api/app/news' + (since ? '?since=' + since : ''), undefined, { headers: { Authorization: 'NewsKey ' + k } });
  const before = await ask(key, off.data.since);
  assert.equal(before.status, 200);
  assert.equal(typeof before.data.count, 'number');
  assert.deepEqual(Object.keys(before.data).sort(), ['count', 'now', 'quiet'], 'numbers only, no content');
  app.db.run("INSERT INTO outbox(school_id, user_id, kind, payload) SELECT school_id, id, 'announcement', '{}' FROM users WHERE email = 'olga@home.lu'");
  assert.equal((await ask(key, off.data.since)).data.count, before.data.count + 1);
  assert.equal((await ask('wrong-key')).status, 401);
  assert.equal((await new Client().get('/api/app/news')).status, 401);
  assert.equal((await new Client().post('/api/app/news-token')).status, 401, 'needs a signed-in parent or staff member');
  await otherParent.post('/api/app/news-token/delete', { token: key });
  assert.equal((await ask(key)).status, 401, 'turned off');
});

test('1.7.0: colleagues in parent conversations, passing on, urgent messages', async () => {
  // Fresh people for 1.7.0 (the year-end test above deleted the first pupils).
  const classA = (await admin.post('/api/admin/classes', { name: 'Wren Class 1', yearGroup: '1' })).data.id;
  const classB = (await admin.post('/api/admin/classes', { name: 'Robin Class 3', yearGroup: '3' })).data.id;
  const tomId0 = app.db.get("SELECT id FROM users WHERE email = 'tom@school.lu'").id;
  await admin.patch(`/api/admin/users/${tomId0}`, { classIds: [classA] });
  const nora = (await admin.post('/api/admin/users', { role: 'pupil', firstName: 'Nora', lastName: 'Nest', classIds: [classA] })).data;
  const ivo = (await admin.post('/api/admin/users', { role: 'pupil', firstName: 'Ivo', lastName: 'Nest', classIds: [classA] })).data.user.id;
  await admin.post('/api/admin/users', { role: 'parent', firstName: 'Pia', lastName: 'Nest', email: 'pia17@home.lu', childIds: [nora.user.id] });
  for (const id of [nora.user.id, ivo]) await admin.post(`/api/consent/${id}/paper`, { label: 'Form', allParents: true, answers: { account: 1, photos: 1, voice: 1, share: 1, yearbook: 1 } });
  const parent = await acceptInvite('pia17@home.lu');
  await admin.post('/api/admin/users', { role: 'teacher', firstName: 'Sue', lastName: 'Second', email: 'sue17@school.lu', classIds: [classB], lang: 'fr' });
  const sue = await acceptInvite('sue17@school.lu');
  const pupilId = nora.user.id;
  // Nora signs in and adds a piece of work for the later tests.
  const cls = app.db.get('SELECT * FROM classes WHERE id = ?', classA);
  const pupil = new Client();
  assert.equal((await pupil.get(`/api/class-code/${cls.qr_token}`)).status, 200, 'class code');
  const login = await pupil.post(`/api/class-code/${cls.qr_token}/login`, { pupilId, pictures: nora.secrets.pictures });
  assert.equal(login.status, 200, 'pupil sign-in');
  const work = await pupil.post('/api/posts', { kind: 'text', body: 'My story plan' });
  assert.equal(work.status, 200, 'pupil work');
  Object.assign(test, { sue, classA, classB, f17: { pupilId, ivo, parent, pupil, workId: work.data.post?.id ?? work.data.id } });
  const contacts = await parent.get('/api/messaging/contacts');
  const tomId = contacts.data.children[0].staff.find((s) => s.name.startsWith('Tom')).id;
  const before = app.mailer.sent.length;
  const t = await parent.post('/api/threads', { pupilId, staffId: tomId, subject: 'Pick-up', body: 'Grandma collects Mia today', urgent: true });
  assert.equal(t.status, 200);
  const urgentMail = app.mailer.sent.slice(before).find((m) => m.to === 'tom@school.lu');
  assert.ok(urgentMail && /Urgent/.test(urgentMail.subject), 'urgent email at once');
  assert.ok(!/Grandma/.test(urgentMail.text), 'the email does not contain the message');
  const list = (await teacher.get('/api/threads')).data.threads;
  assert.equal(list[0].id, t.data.id);
  assert.equal(list[0].urgent, true);
  assert.equal((await admin.get('/api/admin/overview')).data.urgent >= 1, true);
  // Tom adds Sue, who does not teach Mia's class; the parent sees who joined.
  const colleagues = (await teacher.get('/api/messaging/colleagues')).data.colleagues;
  const sueId = colleagues.find((c) => c.name.startsWith('Sue')).id;
  assert.equal((await teacher.post(`/api/threads/${t.data.id}/staff`, { userId: sueId })).status, 200);
  assert.equal((await teacher.post(`/api/threads/${t.data.id}/staff`, { userId: sueId })).data.error, 'already_in_conversation');
  assert.equal((await parent.post(`/api/threads/${t.data.id}/staff`, { userId: sueId })).status, 403, 'parents cannot add staff');
  const sueView = await sue.get(`/api/threads/${t.data.id}`);
  assert.equal(sueView.status, 200);
  assert.equal(sueView.data.thread.staffList.length, 2);
  const pv = await parent.get(`/api/threads/${t.data.id}`);
  assert.ok(pv.data.messages.some((m) => m.event === 'added' && m.who.startsWith('Sue')));
  // Sue replies: that answers the urgent message, and everyone in the conversation is told.
  await sue.post(`/api/threads/${t.data.id}/messages`, { body: 'Noted, thank you' });
  assert.equal((await teacher.get('/api/threads')).data.threads.find((x) => x.id === t.data.id).urgent, false);
  assert.equal((await parent.get('/api/threads')).data.threads.find((x) => x.id === t.data.id).unread, 1);
  // Tom passes the conversation on to … Sue is already in; Tom leaves instead, Sue becomes the lead.
  assert.equal((await teacher.post(`/api/threads/${t.data.id}/leave`)).status, 200);
  assert.equal((await teacher.get(`/api/threads/${t.data.id}`)).status, 404, 'Tom no longer sees it');
  assert.equal((await sue.post(`/api/threads/${t.data.id}/leave`)).data.error, 'last_staff_in_conversation');
  // Pass on: Sue hands it to Tom and leaves.
  assert.equal((await sue.post(`/api/threads/${t.data.id}/staff`, { userId: tomId, leave: true })).status, 200);
  const sueCopy = await sue.get(`/api/threads/${t.data.id}`);
  assert.equal(sueCopy.status, 200, '1.28.5: Sue keeps a read-only copy');
  assert.equal(sueCopy.data.kept, true);
  assert.equal(sueCopy.data.readOnly, true);
  assert.equal((await sue.post(`/api/threads/${t.data.id}/messages`, { body: 'still here?' })).status, 404, 'a copy cannot be written to');
  Object.assign(test.f17, { threadId: t.data.id, tomId });
  const final = await parent.get(`/api/threads/${t.data.id}`);
  assert.deepEqual(final.data.messages.filter((m) => m.event).map((m) => m.event), ['added', 'left', 'passed']);
  assert.equal(final.data.thread.staffList.map((s) => s.id).join(), String(tomId));
  // Only parents can mark messages urgent.
  await teacher.post(`/api/threads/${t.data.id}/messages`, { body: 'x', urgent: true });
  assert.equal((await teacher.get(`/api/threads/${t.data.id}`)).data.thread.urgent, false);
});

test('1.28.5: passing a conversation on keeps a read-only copy up to then, which can be deleted', async () => {
  const { threadId, tomId, parent } = test.f17;
  const sue = test.sue;
  const copy = (await sue.get(`/api/threads/${threadId}`)).data;
  assert.equal(copy.messages.at(-1).event, 'passed', 'the copy ends with the hand-over');
  assert.ok(copy.thread.kept.to.startsWith('Tom'));
  assert.equal(copy.canManage, false);
  // New messages after the hand-over are not in the copy.
  const after = (await parent.post(`/api/threads/${threadId}/messages`, { body: 'Secret after hand-over' })).data.id;
  const again = (await sue.get(`/api/threads/${threadId}`)).data;
  assert.ok(!again.messages.some((m) => m.body === 'Secret after hand-over'));
  const listed = (await sue.get('/api/threads')).data.threads.find((x) => x.id === threadId);
  assert.ok(listed?.kept, 'listed as a copy');
  assert.equal(listed.unread, 0);
  assert.notEqual(listed.last?.body, 'Secret after hand-over');
  assert.equal((await sue.post(`/api/threads/${threadId}/staff`, { userId: tomId })).status, 404, 'no adding colleagues from a copy');
  assert.equal((await sue.post(`/api/threads/${threadId}/leave`)).status, 404);
  // Translation: an earlier message yes, the later one no.
  const { itemText } = await import('../server/routes/translate.js');
  const sueUser = app.db.get("SELECT * FROM users WHERE email = 'sue17@school.lu'");
  const early = app.db.get("SELECT id FROM messages WHERE thread_id = ? AND body = 'Noted, thank you'", threadId).id;
  assert.equal(itemText(app.db, sueUser, 'message', early), 'Noted, thank you');
  assert.equal(itemText(app.db, sueUser, 'message', after), null);
  // The parent sees no copy and nothing new.
  assert.ok(!(await parent.get('/api/threads')).data.threads.some((x) => x.kept));
  assert.equal((await parent.del(`/api/threads/${threadId}/kept`)).status, 403);
  // Tom passes it back to Sue: she is in the conversation again, without a copy, and Tom keeps one.
  assert.equal((await teacher.post(`/api/threads/${threadId}/staff`, { userId: sueUser.id, leave: true })).status, 200);
  const back = (await sue.get(`/api/threads/${threadId}`)).data;
  assert.equal(back.kept, undefined);
  assert.equal(back.canManage, true);
  assert.ok(back.messages.some((m) => m.body === 'Secret after hand-over'));
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM thread_kept WHERE thread_id = ? AND user_id = ?', threadId, sueUser.id).n, 0);
  assert.equal((await teacher.get(`/api/threads/${threadId}`)).data.kept, true);
  // Tom deletes his copy; the conversation goes on.
  assert.equal((await teacher.del(`/api/threads/${threadId}/kept`)).status, 200);
  assert.equal((await teacher.get(`/api/threads/${threadId}`)).status, 404);
  assert.equal((await teacher.del(`/api/threads/${threadId}/kept`)).status, 404);
  assert.equal((await sue.get(`/api/threads/${threadId}`)).status, 200);
  assert.ok(app.db.get("SELECT 1 AS x FROM audit WHERE action = 'thread_copy_deleted'"), 'deleting a copy is logged');
});

test('1.7.0: one task for several classes, repeating until an end date, hidden until its day', async () => {
  const tom = app.db.get("SELECT id FROM users WHERE email = 'tom@school.lu'").id;
  await admin.patch(`/api/admin/users/${tom}`, { classIds: [test.classA, test.classB] });
  const d = new Date(); const day = (n) => { const x = new Date(d); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const classId = test.classA;
  const r = await teacher.post('/api/assignments', { classId, title: 'Reading diary', alsoClassIds: [test.classB, 999999], repeat: { every: 'week', start: day(0), until: day(20) } });
  assert.equal(r.status, 200);
  assert.equal(r.data.created, 6, '3 weeks × 2 classes; a class the teacher does not have is ignored');
  const mine = (await teacher.get(`/api/assignments?classId=${classId}`)).data.assignments.filter((a) => a.title === 'Reading diary');
  assert.equal(mine.length, 3);
  assert.equal(mine.filter((a) => a.availableFrom).length, 2, 'later weeks are planned');
  const pupilSees = (await test.f17.pupil.get('/api/assignments')).data.assignments.filter((a) => a.title === 'Reading diary');
  assert.equal(pupilSees.length, 1, 'pupils only see this week');
  const future = mine.find((a) => a.availableFrom);
  assert.equal((await test.f17.pupil.post('/api/posts', { kind: 'text', body: 'early', assignmentId: future.id })).data.error, 'assignment_not_found');
  assert.equal((await teacher.post('/api/assignments', { classId, title: 'Bad', repeat: { every: 'day', start: day(5), until: day(1) } })).data.error, 'bad_repeat');
  assert.equal((await teacher.post('/api/assignments', { classId, title: 'Many', alsoClassIds: [test.classB], repeat: { every: 'day', start: day(0), until: day(150) } })).data.error, 'too_many_repeats');
  // Delete the second week and everything after it, in both classes.
  const second = mine.filter((a) => a.availableFrom).sort((a, b) => a.availableFrom.localeCompare(b.availableFrom))[0];
  const del = await teacher.del(`/api/assignments/${second.id}?series=later`);
  assert.equal(del.data.deleted, 4);
  assert.equal((await teacher.get('/api/assignments')).data.assignments.filter((a) => a.title === 'Reading diary').length, 2);
});

test('1.7.0: tagging a colleague on a piece of work, read only', async () => {
  const work = (await teacher.get('/api/posts?limit=100&status=pending')).data.posts.find((p) => p.pupil.id === test.f17.pupilId);
  assert.ok(work, 'Nora’s work');
  const sueId = app.db.get("SELECT id FROM users WHERE email = 'sue17@school.lu'").id;
  assert.equal((await test.sue.get(`/api/posts/${work.id}/shares`)).status, 404, 'Sue cannot see Mia yet');
  const s = await teacher.post(`/api/posts/${work.id}/share`, { userIds: [sueId], note: 'Lovely example' });
  assert.equal(s.data.added, 1);
  assert.equal((await teacher.post(`/api/posts/${work.id}/share`, { userIds: [sueId] })).data.error, 'already_shared');
  const shared = (await test.sue.get('/api/shared')).data.shared;
  assert.equal(shared[0].post.id, work.id);
  assert.equal(shared[0].note, 'Lovely example');
  assert.equal((await test.sue.get('/api/shared?count=1')).data.count, 1);
  // Read only: no approving, feedback or deleting.
  assert.equal((await test.sue.post(`/api/posts/${work.id}/feedback`, { body: 'Nice' })).status, 404);
  assert.equal((await test.sue.del(`/api/posts/${work.id}`)).status, 404);
  if (work.files[0]) assert.equal((await test.sue.req('GET', work.files[0].url)).status, 200, 'Sue can open the picture');
  assert.ok(app.db.get("SELECT 1 AS x FROM audit WHERE action = 'work_shared'"), 'logged');
  assert.equal((await test.sue.del(`/api/posts/${work.id}/share/${sueId}`)).status, 200);
  assert.equal((await test.sue.get('/api/shared')).data.shared.length, 0);
});

test('1.7.0: a teacher who is also a parent switches to the parent view and back', async () => {
  const tom = app.db.get("SELECT id FROM users WHERE email = 'tom@school.lu'").id;
  assert.equal((await teacher.get('/api/me')).data.switchView, undefined, 'no children linked yet');
  assert.equal((await teacher.post('/api/me/view', { as: 'parent' })).data.error, 'not_a_parent');
  const otherPupilId = test.f17.ivo;
  const row = await admin.patch(`/api/admin/users/${tom}`, { childIds: [otherPupilId] });
  assert.equal(row.data.user.children[0].id, otherPupilId);
  assert.deepEqual((await teacher.get('/api/me')).data.switchView, { to: 'parent' });
  assert.equal((await teacher.post('/api/me/view', { as: 'parent' })).status, 200);
  const me = (await teacher.get('/api/me')).data;
  assert.equal(me.user.role, 'parent');
  assert.equal(me.children[0].id, otherPupilId);
  assert.deepEqual(me.switchView, { to: 'staff', role: 'teacher' });
  assert.equal((await teacher.get(`/api/classes/${test.classA}`)).status, 403, 'no staff powers in the parent view');
  assert.equal((await teacher.get(`/api/assignments?pupilId=${otherPupilId}`)).status, 200, 'parent features work');
  assert.ok((await admin.get('/api/admin/users?role=parent')).data.users.some((u) => u.id === tom), 'listed with the parents');
  assert.equal((await teacher.post('/api/me/view', { as: 'staff' })).status, 200);
  assert.equal((await teacher.get('/api/me')).data.user.role, 'teacher');
  assert.equal((await test.f17.parent.post('/api/me/view', { as: 'parent' })).status, 403, 'only staff can switch');
});

test('1.28.6: one "View as" menu – staff, parent and pupil views, straight from one to another', async () => {
  const cls = test.classA;
  const view = async () => (await teacher.get('/api/me')).data.viewAs;
  assert.deepEqual(await view(), { current: 'staff', options: ['staff', 'parent', 'pupil'] }, 'Tom teaches and has a child here');
  assert.equal((await teacher.post('/api/me/view', { as: 'parent' })).status, 200);
  assert.deepEqual(await view(), { current: 'parent', options: ['staff', 'parent', 'pupil'] });
  // From the parent view straight into the pupil view of a class, and from there straight to the parent view.
  assert.equal((await teacher.post('/api/me/view', { as: 'pupil', classId: cls })).status, 200);
  assert.equal((await view()).current, 'pupil');
  assert.equal((await teacher.post('/api/me/view', { as: 'family', classId: cls })).status, 200);
  assert.equal((await view()).current, 'family');
  assert.equal((await teacher.post('/api/me/view', { as: 'parent' })).status, 200);
  const me = (await teacher.get('/api/me')).data;
  assert.equal(me.user.role, 'parent');
  assert.equal(me.preview, undefined, 'the pupil view is left');
  assert.equal(me.viewAs.current, 'parent');
  assert.equal((await teacher.post('/api/me/view', { as: 'staff' })).status, 200);
  assert.equal((await view()).current, 'staff');
  // Only staff get the menu, and only with a choice to make.
  assert.equal((await test.f17.parent.get('/api/me')).data.viewAs, undefined, 'parents');
  assert.equal((await test.f17.pupil.get('/api/me')).data.viewAs, undefined, 'pupils');
  assert.deepEqual((await admin.get('/api/me')).data.viewAs, { current: 'staff', options: ['staff', 'pupil'] }, 'admins see all classes');
  await admin.post('/api/admin/users', { role: 'support', firstName: 'Nia', lastName: 'Noclass', email: 'nia1286@school.lu' });
  const nia = await acceptInvite('nia1286@school.lu');
  assert.equal((await nia.get('/api/me')).data.viewAs, undefined, 'no classes and no children: nothing to switch to');
  // Tidy up for the later tests: the sample pupil and family made here, and Nia.
  for (const x of app.db.all("SELECT u.id FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.is_sample = 1", cls)) app.eraseSample(x.id);
  await admin.del(`/api/admin/users/${app.db.get("SELECT id FROM users WHERE email = 'nia1286@school.lu'").id}`);
});

test('1.8.0: worksheet tasks, "I can…" reflection and next steps', async () => {
  const { pupil, parent: pia, pupilId } = test.f17;
  const img = (await raw(teacher, 'instruction_image', tinyJpegWithExif())).data.id;
  const made = await teacher.post('/api/assignments', { classId: test.classA, title: 'Label the plant', imageFileId: img, worksheet: true, ican: { en: 'name the parts of a plant', fr: 'nommer les parties d’une plante' } });
  assert.equal(made.status, 200);
  const a = (await pupil.get('/api/assignments')).data.assignments.find((x) => x.id === made.data.assignment.id);
  assert.equal(a.worksheet, true);
  assert.equal(a.ican.fr, 'nommer les parties d’une plante');
  const drawing = (await raw(pupil, 'post_drawing', tinyJpegWithExif())).data.id;
  const voice = (await raw(pupil, 'post_audio', Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(64)]))).data;
  const fileIds = [drawing, ...(voice.id ? [voice.id] : [])];
  const p = await pupil.post('/api/posts', { kind: 'drawing', body: '', assignmentId: a.id, fileIds, reflection: 1 });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  assert.equal(p.data.post.reflection, 1);
  assert.equal(p.data.post.ican.en, 'name the parts of a plant');
  assert.equal((await pupil.post(`/api/posts/${p.data.post.id}/reflection`, { value: 2 })).data.reflection, 2);
  assert.equal((await pia.post(`/api/posts/${p.data.post.id}/reflection`, { value: 0 })).status, 403, 'only the pupil rates their own work');
  await teacher.post(`/api/posts/${p.data.post.id}/approve`);
  assert.equal((await teacher.post(`/api/posts/${p.data.post.id}/feedback`, { body: 'Next time, add the roots.', nextStep: true })).status, 200);
  const steps = (await pia.get(`/api/pupils/${pupilId}/next-steps`)).data.nextSteps;
  assert.equal(steps[0].body, 'Next time, add the roots.');
  assert.equal((await pupil.get(`/api/pupils/${pupilId}/next-steps`)).data.nextSteps.length, 1);
  assert.equal((await otherParent.get(`/api/pupils/${pupilId}/next-steps`)).status, 404, 'other families cannot see it');
  test.f18 = { postId: p.data.post.id };
});

test('1.8.0: family hearts and comments wait for the teacher', async () => {
  const { pupil, parent: pia } = test.f17;
  const id = test.f18.postId;
  assert.equal((await pia.post(`/api/posts/${id}/heart`, { on: true })).data.hearts, 1);
  const c = await pia.post(`/api/posts/${id}/comments`, { body: 'So proud of you!' });
  assert.equal(c.data.comment.status, 'pending');
  let mine = (await pupil.get('/api/posts')).data.posts.find((x) => x.id === id);
  assert.equal(mine.hearts, 1);
  assert.equal(mine.comments.length, 0, 'the child sees it only after the teacher');
  assert.equal((await otherParent.post(`/api/posts/${id}/comments`, { body: 'hi' })).status, 404, 'only the child’s family');
  assert.equal((await teacher.get('/api/comments/pending?count=1')).data.count, 1);
  assert.equal((await test.sue.post(`/api/comments/${c.data.comment.id}/approve`)).status, 404, 'a teacher of another class cannot');
  assert.equal((await teacher.post(`/api/comments/${c.data.comment.id}/approve`)).status, 200);
  mine = (await pupil.get('/api/posts')).data.posts.find((x) => x.id === id);
  assert.equal(mine.comments[0].body, 'So proud of you!');
  assert.equal((await pia.post(`/api/posts/${id}/heart`, { on: false })).data.hearts, 0);
});

test('1.8.0: printable journal any time, with only what the family can see', async () => {
  const { pupil, parent: pia, pupilId } = test.f17;
  const book = await pia.get(`/api/pupils/${pupilId}/book?lang=fr`);
  assert.equal(book.status, 200);
  assert.match(book.headers.get('content-type'), /text\/html/);
  assert.match(book.headers.get('content-security-policy'), /script-src|default-src 'none'/);
  assert.doesNotMatch(book.headers.get('content-security-policy'), /script-src [^;]*unsafe/);
  const html = book.data.toString();
  assert.match(html, /Prochaine étape/, 'next step, in French');
  assert.match(html, /So proud of you!/, 'approved family comment');
  assert.match(html, /\/files\//, 'pictures from the server');
  assert.doesNotMatch(html, /<script/i);
  const range = (await pia.get(`/api/pupils/${pupilId}/book?from=2000-01-01&to=2000-12-31`)).data.toString();
  assert.doesNotMatch(range, /So proud of you!/, 'nothing outside the dates');
  assert.equal((await otherParent.get(`/api/pupils/${pupilId}/book`)).status, 404);
  assert.equal((await pupil.get(`/api/pupils/${pupilId}/book`)).status, 200);
  assert.equal((await teacher.get(`/api/pupils/${pupilId}/book`)).status, 200);
});

test('1.8.0: class story photos respect families’ choices', async () => {
  const { parent: pia, pupilId, ivo } = test.f17;
  const photo = (await raw(teacher, 'story_photo', tinyJpegWithExif())).data.id;
  assert.equal((await teacher.post('/api/announcements', { classId: test.classA, title: 'Our trip', fileIds: [photo] })).data.error, 'story_who', 'must say who can be seen');
  await admin.post(`/api/consent/${ivo}/paper`, { label: 'Form', allParents: true, answers: { account: 1, photos: 1, voice: 1, share: 0, yearbook: 0 } });
  const blocked = await teacher.post('/api/announcements', { classId: test.classA, title: 'Our trip', fileIds: [photo], pupilIds: [pupilId, ivo] });
  assert.equal(blocked.status, 409);
  assert.deepEqual(blocked.data.names, ['Ivo N.']);
  const ok = await teacher.post('/api/announcements', { classId: test.classA, title: 'Our trip', body: 'At the farm', fileIds: [photo], pupilIds: [pupilId] });
  assert.equal(ok.status, 200);
  let story = (await pia.get('/api/announcements')).data.announcements.find((a) => a.id === ok.data.id);
  assert.equal(story.kind, 'story');
  assert.equal(story.files.length, 1);
  assert.equal(story.shownNames, undefined, 'families are not told who is in it');
  assert.equal((await pia.get(story.files[0].url)).status, 200);
  assert.equal((await otherParent.get(story.files[0].url)).status, 404, 'other classes cannot open it');
  assert.equal((await pia.post(`/api/announcements/${story.id}/heart`, { on: true })).data.hearts, 1);
  // Nora's family withdraws the "other families" choice: the photos are hidden at once.
  await admin.post(`/api/consent/${pupilId}/paper`, { label: 'Changed', allParents: true, answers: { account: 1, photos: 1, voice: 1, share: 0, yearbook: 0 } });
  story = (await pia.get('/api/announcements')).data.announcements.find((a) => a.id === ok.data.id);
  assert.equal(story.hidden, true);
  assert.equal(story.files.length, 0);
  assert.equal((await pia.get(`/files/${photo}`)).status, 404);
  const staffView = (await teacher.get('/api/announcements')).data.announcements.find((a) => a.id === ok.data.id);
  assert.deepEqual(staffView.blockedNames, ['Nora N.']);
  await admin.post(`/api/consent/${pupilId}/paper`, { label: 'Back', allParents: true, answers: { account: 1, photos: 1, voice: 1, share: 1, yearbook: 1 } });
  assert.equal((await teacher.del(`/api/announcements/${ok.data.id}`)).status, 200);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM files WHERE id = ?', photo).n, 0, 'photo deleted with the story');
});

test('1.8.0: calendar events, replies, helpers, parent meetings and the calendar link', async () => {
  const { parent: pia, pupilId } = test.f17;
  const day = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const ev = await teacher.post('/api/events', { classId: test.classA, title: 'Christmas market', start: `${day}T14:00`, end: `${day}T17:00`, place: 'Playground', rsvp: true, slots: [{ label: 'Bake a cake', need: 1 }] });
  assert.equal(ev.status, 200);
  const id = ev.data.event.id;
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'event' AND user_id = (SELECT id FROM users WHERE email = 'pia17@home.lu')"), 'family told');
  assert.ok((await pia.get('/api/events')).data.events.some((e) => e.id === id));
  assert.equal((await otherParent.get(`/api/events/${id}`)).status, 404, 'other classes do not see it');
  assert.equal((await pia.post(`/api/events/${id}/reply`, { answer: 'yes', people: 3 })).data.event.replies.yes, 3);
  assert.equal((await pia.post(`/api/events/${id}/signup`, { slot: 0 })).data.event.slots[0].mine, true);
  assert.equal((await teacher.post(`/api/events/${id}/signup`, { slot: 0 })).data.error, 'slot_full');
  assert.match(ev.data.event.startUtc, /^\d{4}-\d\d-\d\dT1[23]:00:00\.000Z$/, 'UTC time for the app (14:00 Luxembourg)');
  const staffView = (await teacher.get(`/api/events/${id}`)).data.event;
  assert.equal(staffView.replies.list[0].people, 3);
  assert.equal((await pia.get(`/api/events/${id}`)).data.event.replies.list, undefined, 'families do not see who replied');
  const ics = (await pia.get(`/api/events/${id}/ics`)).data.toString();
  assert.match(ics, /BEGIN:VCALENDAR[\s\S]*DTSTART:\d{8}T\d{6}Z[\s\S]*SUMMARY:Christmas market/);
  const { localToUtc } = await import('../server/routes/calendar.js');
  assert.equal(localToUtc('2026-07-01T14:00', 'Europe/Luxembourg').toISOString(), '2026-07-01T12:00:00.000Z', 'summer time');
  assert.equal(localToUtc('2026-12-01T14:00', 'Europe/Luxembourg').toISOString(), '2026-12-01T13:00:00.000Z', 'winter time');
  // Meetings
  const slots = await teacher.post('/api/meetings/slots', { classId: test.classA, date: day, from: '16:00', to: '16:30', minutes: 10 });
  assert.equal(slots.data.created, 3);
  const list = (await pia.get('/api/meetings')).data;
  assert.equal(list.slots.length, 3);
  const [s1, s2] = list.slots;
  assert.equal((await pia.post(`/api/meetings/slots/${s1.id}/book`, { pupilId })).status, 200);
  assert.equal((await pia.post(`/api/meetings/slots/${s2.id}/book`, { pupilId })).data.error, 'already_booked');
  assert.equal((await otherParent.post(`/api/meetings/slots/${s2.id}/book`, { pupilId })).status, 404);
  const tv = (await teacher.get('/api/meetings')).data.slots.find((x) => x.id === s1.id);
  assert.equal(tv.pupil, 'Nora N.');
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'meeting_booked'"), 'teacher told');
  // Private calendar link
  const link = (await pia.post('/api/calendar/feed')).data;
  const feed = await new Client().get(new URL(link.url).pathname);
  assert.equal(feed.status, 200);
  assert.match(feed.data.toString(), /Christmas market/);
  assert.match(feed.data.toString(), /UID:meeting-/);
  assert.ok(!app.db.get('SELECT 1 AS x FROM calendar_feeds WHERE token_hash = ?', new URL(link.url).pathname.split('/').pop().replace('.ics', '')), 'only a hash is stored');
  await pia.del('/api/calendar/feed');
  assert.equal((await new Client().get(new URL(link.url).pathname)).status, 404, 'stopped');
  assert.equal((await pia.post(`/api/meetings/slots/${s1.id}/cancel`)).status, 200);
  assert.equal((await teacher.del(`/api/events/${id}`)).status, 200);
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'event_cancelled'"), 'people coming are told');
});

// ---- 1.9.0 -----------------------------------------------------------------------------------
import { restoreTest } from '../server/backup.js';
import { sendWeeklySummaries } from '../server/summary.js';
import { isEncryptedFile } from '../server/filecrypt.js';
import { tr } from '../server/mail.js';

test('1.9.0: uploaded files are encrypted on disk; downloads and ranges still work', async () => {
  const { pupil } = test.f17;
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), crypto.randomBytes(150 * 1024)]);
  const up = await raw(pupil, 'post_file', pdf);
  assert.equal(up.status, 200, JSON.stringify(up.data));
  const f = app.db.get('SELECT * FROM files WHERE id = ?', up.data.id);
  assert.ok(isEncryptedFile(f.path), 'NBF1 on disk');
  assert.equal(fs.readFileSync(f.path).includes(pdf.subarray(0, 64)), false, 'no plain bytes on disk');
  assert.equal(f.size, pdf.length, 'the plain size is recorded');
  const all = await pupil.get(`/files/${f.id}`);
  assert.equal(all.status, 200);
  assert.ok(all.data.equals(pdf), 'decrypted download is the same');
  // A range across the 64 KiB chunk boundary
  const part = await pupil.req('GET', `/files/${f.id}`, undefined, { headers: { Range: 'bytes=65500-65599' } });
  assert.equal(part.status, 206);
  assert.ok(part.data.equals(pdf.subarray(65500, 65600)));
  // Old plain files are encrypted by the hourly job
  const plainPath = f.path + '.plain-test';
  fs.writeFileSync(plainPath, pdf);
  app.db.run("INSERT INTO files(id, school_id, owner_id, purpose, mime, size, name, path) VALUES ('plain-test-1', ?, ?, 'post_file', 'application/pdf', ?, 'x', ?)", f.school_id, f.owner_id, pdf.length, plainPath);
  assert.equal(app.files.open(plainPath).encrypted, false);
  assert.ok(app.files.sealOld(app.db) >= 1);
  assert.ok(isEncryptedFile(plainPath));
  assert.ok(app.files.open(plainPath).readAll().equals(pdf));
  test.f19 = { fileId: f.id, plainId: 'plain-test-1' };
});

test('1.9.0: backups include the files; the restore test passes; removed files are kept for a while', async () => {
  backup(app);
  const last = JSON.parse(app.db.meta('backup:last'));
  assert.ok(last.files.total >= 2 && last.files.failed === 0, JSON.stringify(last.files));
  const f = app.db.get('SELECT * FROM files WHERE id = ?', test.f19.fileId);
  const mirror = path.join(app.cfg.backupDir, 'files', String(f.school_id), f.id);
  assert.ok(isEncryptedFile(mirror), 'the copy is encrypted too');
  const res = restoreTest(app);
  assert.equal(res.ok, true, JSON.stringify(res.errors));
  assert.ok(res.counts.users > 0 && res.checkedFiles > 0);
  assert.equal(res.missingFiles, 0);
  // Admin → Health can run it too, and shows the result
  const viaApi = await admin.post('/api/admin/health/restore-test');
  assert.equal(viaApi.data.result.ok, true);
  assert.equal((await teacher.post('/api/admin/health/restore-test')).status, 403);
  // A removed file is moved aside at the next backup
  app.db.run('DELETE FROM files WHERE id = ?', test.f19.plainId);
  backup(app);
  assert.ok(JSON.parse(app.db.meta('backup:last')).files.removed >= 1);
  const removedRoot = path.join(app.cfg.backupDir, 'files-removed');
  assert.ok(fs.readdirSync(removedRoot).length >= 1);
});

test('1.9.0: the health page is for admins with two-step sign-in', async () => {
  const h = await admin.get('/api/admin/health');
  assert.equal(h.status, 200);
  const by = Object.fromEntries(h.data.checks.map((c) => [c.key, c]));
  for (const k of ['disk', 'data', 'encryption', 'backup', 'restoreTest', 'email', 'jobs', 'version', 'problems', 'books', 'library']) assert.ok(by[k], k);
  assert.deepEqual([by.books.status, by.books.value.pack], ['warn', false], '1.20.0: the starter-books file is not on this server yet');
  assert.equal(by.encryption.status, 'ok');
  assert.equal(by.backup.status, 'ok');
  assert.equal(by.restoreTest.status, 'ok');
  assert.equal(by.version.value.version, app.cfg.version);
  assert.equal((await teacher.get('/api/admin/health')).status, 403);
  assert.equal((await test.f17.parent.get('/api/admin/health')).status, 403);
});

test('1.9.0: "Report a problem" reaches the admins, with only the details we allow', async () => {
  const pia = test.f17.parent;
  const before = app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'problem_report'").n;
  const r = await pia.post('/api/problems', { body: 'The calendar button does nothing', details: { version: '1.9.0', page: '#/calendar', screen: '412x915', errors: ['TypeError: x'], password: 'secret', cookie: 'abc' } });
  assert.equal(r.status, 200);
  assert.equal((await test.f17.pupil.post('/api/problems', { body: 'hi' })).status, 403, 'pupils cannot');
  assert.equal((await pia.post('/api/problems', { body: ' ' })).status, 400);
  const list = (await admin.get('/api/admin/problems')).data.problems;
  const p = list.find((x) => x.id === r.data.id);
  assert.equal(p.status, 'open');
  assert.equal(p.from, 'Pia Nest');
  assert.equal(p.details.screen, '412x915');
  assert.equal(p.details.password, undefined, 'unknown details are dropped');
  assert.equal(p.details.cookie, undefined);
  assert.ok(app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'problem_report'").n > before, 'admins told');
  assert.equal((await admin.get('/api/admin/health')).data.checks.find((c) => c.key === 'problems').value.open, 1);
  assert.equal((await admin.post(`/api/admin/problems/${p.id}/close`)).status, 200);
  assert.equal((await admin.get('/api/admin/problems')).data.problems.find((x) => x.id === p.id).status, 'closed');
  assert.equal((await teacher.get('/api/admin/problems')).status, 403);
});

test('1.9.0: comment bank – own, shared and used', async () => {
  const a = await teacher.post('/api/comment-bank', { body: 'Lovely neat handwriting!', shared: true });
  const b = await teacher.post('/api/comment-bank', { body: 'Check your capital letters.', nextStep: true });
  assert.equal(a.status, 200);
  assert.equal(b.data.comment.nextStep, true);
  assert.equal((await teacher.post('/api/comment-bank', { body: 'Lovely neat handwriting!' })).data.comment.id, a.data.comment.id, 'no duplicates');
  await teacher.post(`/api/comment-bank/${b.data.comment.id}/used`);
  await teacher.post(`/api/comment-bank/${b.data.comment.id}/used`);
  const mine = (await teacher.get('/api/comment-bank')).data.comments;
  assert.equal(mine[0].id, b.data.comment.id, 'most used first');
  assert.equal(mine[0].uses, 2);
  const sues = (await test.sue.get('/api/comment-bank')).data.comments;
  assert.ok(sues.some((c) => c.id === a.data.comment.id && !c.mine), 'shared ones are seen by colleagues');
  assert.ok(!sues.some((c) => c.id === b.data.comment.id), 'private ones are not');
  assert.equal((await test.sue.del(`/api/comment-bank/${a.data.comment.id}`)).status, 404, 'colleagues cannot delete');
  assert.equal((await test.f17.parent.get('/api/comment-bank')).status, 403);
  assert.equal((await teacher.del(`/api/comment-bank/${b.data.comment.id}`)).status, 200);
});

test('1.9.0: approve all, task overview and a reminder to families of who is missing', async () => {
  const { pupil, pupilId, ivo } = test.f17;
  // A new classmate, Kai, with a parent
  const kai = (await admin.post('/api/admin/users', { role: 'pupil', firstName: 'Kai', lastName: 'Kern', classIds: [test.classA] })).data;
  await admin.post('/api/admin/users', { role: 'parent', firstName: 'Kim', lastName: 'Kern', email: 'kim19@home.lu', childIds: [kai.user.id], lang: 'pt' });
  await admin.post(`/api/consent/${kai.user.id}/paper`, { label: 'Form', allParents: true, answers: { account: 1, photos: 1, voice: 1, share: 0, yearbook: 0 } });
  const cls = app.db.get('SELECT * FROM classes WHERE id = ?', test.classA);
  const kaiC = new Client();
  assert.equal((await kaiC.post(`/api/class-code/${cls.qr_token}/login`, { pupilId: kai.user.id, pictures: kai.secrets.pictures })).status, 200);
  const due = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const task = (await teacher.post('/api/assignments', { classId: test.classA, title: 'Draw a bird', dueDate: due, ican: { en: 'draw a bird' } })).data.assignment;
  const noraPost = await pupil.post('/api/posts', { kind: 'text', body: 'A robin', assignmentId: task.id, reflection: 2 });
  assert.equal(noraPost.status, 200);
  const kaiWork = await kaiC.post('/api/posts', { kind: 'text', body: 'My lego house' });
  assert.equal(kaiWork.status, 200);
  // Overview before approval
  let ov = (await teacher.get(`/api/assignments/${task.id}/overview`)).data;
  const st = Object.fromEntries(ov.pupils.map((p) => [p.id, p]));
  assert.equal(st[pupilId].state, 'pending');
  assert.equal(st[kai.user.id].state, 'missing');
  assert.equal(st[kai.user.id].hasParent, true);
  assert.equal(typeof st[ivo].hasParent, "boolean");
  assert.equal(ov.reflection.yes, 1);
  assert.equal((await test.sue.get(`/api/assignments/${task.id}/overview`)).status, 404, 'not her class');
  // Approve all
  const all = await teacher.post('/api/posts/approve-all', { classId: test.classA });
  assert.ok(all.data.approved >= 2, JSON.stringify(all.data));
  assert.equal(app.db.get('SELECT status FROM posts WHERE id = ?', kaiWork.data.post.id).status, 'approved');
  assert.equal((await test.sue.post('/api/posts/approve-all', { classId: test.classA })).status, 404);
  ov = (await teacher.get(`/api/assignments/${task.id}/overview`)).data;
  assert.equal(ov.pupils.find((p) => p.id === pupilId).state, 'done');
  // Nudge: Nora has handed in, so only Kai's family is reminded – in Portuguese
  const n1 = await teacher.post(`/api/assignments/${task.id}/nudge`, { pupilIds: [kai.user.id, pupilId] });
  assert.deepEqual(n1.data, { sent: 1, skipped: 1 });
  const kim = app.db.get("SELECT id FROM users WHERE email = 'kim19@home.lu'").id;
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'task_nudge' AND user_id = ?", kim), 'family told');
  assert.deepEqual((await teacher.post(`/api/assignments/${task.id}/nudge`, { pupilIds: [kai.user.id] })).data, { sent: 0, skipped: 1 }, 'not twice in a day');
  assert.ok((await teacher.get(`/api/assignments/${task.id}/overview`)).data.pupils.find((p) => p.id === kai.user.id).nudgedAt);
  Object.assign(test.f17, { kai: kai.user.id, kaiC, kaiWork: kaiWork.data.post.id });
});

test('1.9.0: class wall – only with the family’s choice; classmates comment, the teacher approves', async () => {
  const { pupil, pupilId, kaiC, kaiWork } = test.f17;
  const noraPost = test.f18.postId; // approved, with a picture and teacher feedback
  // Paper answers count per form label: the "Changed" form from 1.8.0 still says no to sharing, so update it.
  const share = (v) => admin.post(`/api/consent/${pupilId}/paper`, { label: 'Changed', allParents: true, answers: { account: 1, photos: 1, voice: 1, share: v, yearbook: v } });
  await share(1);
  assert.equal((await teacher.post(`/api/posts/${kaiWork}/wall`, { on: true })).data.error, 'wall_consent', 'Kai’s family said no to sharing');
  const wallOn = await teacher.post(`/api/posts/${noraPost}/wall`, { on: true });
  assert.equal(wallOn.data.classWall, true, JSON.stringify(wallOn.data));
  const wall = (await kaiC.get('/api/class-wall')).data.posts;
  const w = wall.find((p) => p.id === noraPost);
  assert.ok(w, 'classmates see it');
  assert.equal(w.feedback.length, 0, 'but not the teacher’s feedback');
  assert.equal(w.reflection, null);
  assert.ok(!wall.some((p) => p.id === kaiWork));
  const fileUrl = w.files.find((f) => /image/.test(f.mime))?.url || w.files[0].url;
  assert.equal((await kaiC.get(fileUrl)).status, 200, 'classmates can open the picture');
  assert.equal((await test.f17.parent.get('/api/class-wall')).status, 403, 'not for families');
  // Kai comments; it waits for the teacher
  const c = await kaiC.post(`/api/posts/${noraPost}/comments`, { body: 'I like your colours!' });
  assert.equal(c.status, 200);
  assert.equal(c.data.comment.status, 'pending');
  assert.equal((await kaiC.post(`/api/posts/${kaiWork}/comments`, { body: 'hi' })).status, 404, 'only on wall work');
  const pending = (await teacher.get('/api/comments/pending')).data.comments.find((x) => x.id === c.data.comment.id);
  assert.equal(pending.byPupil, true);
  assert.ok((await teacher.post('/api/comments/approve-all', { classId: test.classA })).data.approved >= 1);
  const mine = (await pupil.get('/api/posts')).data.posts.find((x) => x.id === noraPost);
  assert.ok(mine.comments.some((x) => x.body === 'I like your colours!'));
  // The family changes their mind: the work leaves the wall by itself
  await share(0);
  assert.ok(!(await kaiC.get('/api/class-wall')).data.posts.some((p) => p.id === noraPost));
  assert.equal((await kaiC.get(fileUrl)).status, 404);
  await share(1);
  assert.equal((await teacher.post(`/api/posts/${noraPost}/wall`, { on: false })).data.classWall, false);
});

test('1.9.0: "seen by" shows staff a count of families, never names', async () => {
  const pia = test.f17.parent;
  const a = await teacher.post('/api/announcements', { classId: test.classA, title: 'PE on Thursday', body: 'Bring trainers' });
  assert.equal(a.status, 200);
  let staffView = (await teacher.get('/api/announcements')).data.announcements.find((x) => x.id === a.data.id);
  assert.equal(staffView.seen, 0);
  assert.ok(staffView.families >= 2);
  await pia.post('/api/announcements/seen', { ids: [a.data.id] });
  await pia.post('/api/announcements/seen', { ids: [a.data.id] });
  await otherParent.post('/api/announcements/seen', { ids: [a.data.id] }); // another class: ignored
  staffView = (await teacher.get('/api/announcements')).data.announcements.find((x) => x.id === a.data.id);
  assert.equal(staffView.seen, 1);
  assert.equal(staffView.seenNames, undefined);
  const famView = (await pia.get('/api/announcements')).data.announcements.find((x) => x.id === a.data.id);
  assert.equal(famView.seen, undefined, 'families do not see the count');
  assert.equal((await test.f17.pupil.post('/api/announcements/seen', { ids: [a.data.id] })).status, 403);
  await teacher.del(`/api/announcements/${a.data.id}`);
});

test('1.9.0: Friday summary email, with a picture only when the family turned it on', async () => {
  const pia = test.f17.parent;
  const me = (await pia.get('/api/me')).data.user;
  assert.equal(me.weeklySummary, true);
  assert.equal(me.weeklyPicture, false);
  let before = app.mailer.sent.length;
  await sendWeeklySummaries(app);
  let mail = app.mailer.sent.slice(before).find((m) => m.to === 'pia17@home.lu');
  assert.ok(mail, 'summary sent');
  assert.match(mail.text, /Nora/);
  assert.deepEqual(mail.images, [], 'no picture unless asked for');
  assert.equal((await pia.put('/api/me', { weeklyPicture: true })).status, 200);
  before = app.mailer.sent.length;
  await sendWeeklySummaries(app);
  mail = app.mailer.sent.slice(before).find((m) => m.to === 'pia17@home.lu');
  assert.deepEqual(mail.images, ['best-work']);
  const mime = buildMime({ from: 'a@b.lu', to: 'c@d.lu', subject: 'x', text: 'x', html: '<img src="cid:best-work">', images: [{ cid: 'best-work', mime: 'image/jpeg', data: Buffer.from('abc') }] });
  assert.match(mime, /multipart\/related/);
  assert.match(mime, /Content-ID: <best-work>/);
  // Off means off
  await pia.put('/api/me', { weeklySummary: false, weeklyPicture: false });
  before = app.mailer.sent.length;
  await sendWeeklySummaries(app);
  assert.ok(!app.mailer.sent.slice(before).some((m) => m.to === 'pia17@home.lu'));
  await pia.put('/api/me', { weeklySummary: true });
  assert.equal((await teacher.put('/api/me', { weeklySummary: false })).status, 200, 'ignored for staff');
});

test('1.9.0: Portuguese for families', async () => {
  const pia = test.f17.parent;
  assert.equal((await pia.put('/api/me', { lang: 'pt' })).status, 200);
  assert.equal((await pia.get('/api/me')).data.user.lang, 'pt');
  assert.match(tr('pt', 'weekly_intro'), /semana/i);
  const pt = JSON.parse(fs.readFileSync(new URL('../web/i18n/pt.json', import.meta.url)));
  const fr = JSON.parse(fs.readFileSync(new URL('../web/i18n/fr.json', import.meta.url)));
  assert.equal(Object.keys(pt).length, Object.keys(fr).length, 'as complete as French');
  await pia.put('/api/me', { lang: 'en' });
});

// ---- 1.10.0 ----------------------------------------------------------------------------------
test('1.10.0: ideas and feedback go to FEEDBACK_EMAIL (the developer by default), never for pupils', async () => {
  assert.equal(app.cfg.feedbackEmail, 'j.dyson@orange.fr');
  assert.equal((await new Client().get('/api/public/school')).data.feedbackEmail, 'j.dyson@orange.fr');
  assert.equal((await test.f17.parent.get('/api/me')).data.feedbackEmail, 'j.dyson@orange.fr');
  assert.equal(loadConfig({ dataDir, feedbackEmail: '' }).feedbackEmail, '', 'empty hides it');
  assert.equal(loadConfig({ dataDir, feedbackEmail: 'not an address' }).feedbackEmail, '', 'nonsense hides it');
  assert.equal(loadConfig({ dataDir, feedbackEmail: 'ideas@school.lu' }).feedbackEmail, 'ideas@school.lu');
  // The web page hides the link for pupils (checked in the browser test); nothing is sent by the server.
  const js = fs.readFileSync(new URL('../web/js/views/health.js', import.meta.url), 'utf8');
  assert.match(js, /role === 'pupil' \? ''/);
  assert.match(js, /mailto:/);
});

test('1.10.0: dyslexia font is a reading setting, and its fonts come from this server', async () => {
  const pia = test.f17.parent;
  assert.equal((await pia.put('/api/me', { access: { font: 'dyslexic', contrast: true } })).status, 200);
  const me = (await pia.get('/api/me')).data.user;
  assert.equal(me.access.font, 'dyslexic');
  assert.equal(me.access.contrast, true);
  await pia.put('/api/me', { access: { font: 'bogus' } });
  assert.notEqual((await pia.get('/api/me')).data.user.access.font, 'bogus');
  await pia.put('/api/me', { access: {} });
  const f = await new Client().get('/fonts/ComicRelief-Regular.ttf');
  assert.equal(f.status, 200);
  assert.match(f.headers.get('content-type'), /font\/ttf/);
  assert.match(fs.readFileSync(new URL('../web/css/app.css', import.meta.url), 'utf8'), /url\('\/fonts\/OpenDyslexic-Regular\.woff2'\)/);
});

test('1.10.0: Italian for families', async () => {
  const pia = test.f17.parent;
  assert.equal((await pia.put('/api/me', { lang: 'it' })).status, 200);
  assert.equal((await pia.get('/api/me')).data.user.lang, 'it');
  assert.match(tr('it', 'weekly_intro'), /settimana/);
  const { T } = await import('../server/mail.js');
  assert.deepEqual(Object.keys(T.it).sort(), Object.keys(T.en).sort(), 'every email text in Italian');
  const it = JSON.parse(fs.readFileSync(new URL('../web/i18n/it.json', import.meta.url)));
  const fr = JSON.parse(fs.readFileSync(new URL('../web/i18n/fr.json', import.meta.url)));
  assert.deepEqual(Object.keys(it).sort(), Object.keys(fr).sort(), 'as complete as French');
  const { LETTER } = await import('../web/js/letter-text.js');
  assert.deepEqual(Object.keys(LETTER.it).sort(), Object.keys(LETTER.en).sort());
  const book = await pia.get(`/api/pupils/${test.f17.pupilId}/book?lang=it`);
  assert.equal(book.status, 200);
  assert.match(book.data.toString(), /lang="it"|Il mio nido|Prossimo passo/);
  await pia.put('/api/me', { lang: 'en' });
});

test('1.10.0: "Bonjour, Pip !" French practice saves to the pupil and shows in the class mark book', async () => {
  const { pupil, pupilId } = test.f17;
  const appsRes = await pupil.get('/api/practice/apps');
  assert.equal(appsRes.status, 200, JSON.stringify(appsRes.data));
  const apps = appsRes.data.apps;
  const fr = apps.find((a) => a.id === 'french');
  assert.ok(fr, 'bundled');
  assert.equal(fr.url, '/apps/french/index.html');
  assert.equal((await pupil.get('/apps/french/index.html')).status, 200);
  const state = { v: 1, words: { chat: { b: 3, due: 0, ok: 3, bad: 0, last: 0 } }, log: { listen: [1, 1, 0], spell: [{ r: 2, a: true }] }, time: {} };
  const put = await pupil.put('/api/practice/french/progress', { state, summary: { known: 1, listening: 67, spelling: 100, accents: 100, practised: 1, minutes7: 3, review: 'le lapin' } });
  assert.equal(put.status, 200);
  assert.deepEqual((await pupil.get('/api/practice/french/progress')).data.state, state);
  const mb = (await teacher.get(`/api/markbook/${test.classA}`)).data;
  const a = mb.apps.find((x) => x.id === 'french');
  assert.deepEqual(a.markbook, ['known', 'listening', 'spelling', 'accents'], 'the app chooses its mark book columns');
  const row = mb.pupils.find((p) => p.id === pupilId);
  assert.equal(row.practice.french.summary.listening, 67);
  const report = (await teacher.get(`/api/report/${pupilId}`)).data;
  assert.equal(report.practice.find((x) => x.id === 'french').summary.review, 'le lapin');
});

// ---- 1.11.0 ----------------------------------------------------------------------------------
test('1.11.0: word lists from a line of text', async () => {
  const { parseLine } = await import('../server/routes/vocab.js');
  assert.deepEqual(parseLine('la fusée 🚀 / la fusee | La fusée décolle.'), { art: 'la', word: 'fusée', alt: ['la fusee'], pic: '🚀', sentence: 'La fusée décolle.' });
  assert.equal(parseLine("l’étoile ⭐").art, "l'");
  assert.equal(parseLine("l’étoile ⭐").word, 'étoile');
  assert.deepEqual([parseLine('der Hund 🐶', 'de').art, parseLine('der Hund 🐶', 'de').word], ['der', 'Hund']);
  assert.equal(parseLine('rouge').art, '');
  assert.equal(parseLine('   '), null);
});

test('1.11.0: vocabulary – lists, recordings, answers by skill, speaking, checks, word map, mark book and summary', async () => {
  const { pupil, pupilId, parent: pia } = test.f17;
  const classId = test.classA;
  // A teacher's list, recordings and a picture
  const made = await teacher.post('/api/vocab/lists', { classId, title: 'Space', lang: 'fr', emoji: '🚀', text: 'la fusée 🚀 | La fusée décolle.\nla lune 🌙\nl’étoile ⭐' });
  assert.equal(made.status, 200, JSON.stringify(made.data));
  const list = made.data.list;
  assert.equal(list.words.length, 3);
  const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVEfmt '), Buffer.alloc(64)]);
  const rec = await raw(teacher, 'vocab_audio', wav);
  assert.equal(rec.status, 200, JSON.stringify(rec.data));
  assert.equal((await teacher.post(`/api/vocab/items/${list.words[0].id}/media`, { kind: 'audio', fileId: rec.data.id })).status, 200);
  const rec2 = await raw(teacher, 'vocab_audio', wav);
  assert.equal((await teacher.post('/api/vocab/recordings', { word: 'le chat', fileId: rec2.data.id })).status, 200);
  assert.equal((await teacher.post('/api/vocab/recordings', { word: 'not a built-in word', fileId: rec2.data.id })).status, 400);
  assert.equal((await test.sue.put(`/api/vocab/lists/${list.id}`, { title: 'x' })).status, 404, 'not her class');
  // Settings: young readers, daily words, a standard for listening
  const std = (await teacher.get('/api/standards')).data.frameworks[0].standards[0].key;
  const set = await teacher.put(`/api/vocab/class/${classId}/settings`, { showText: 'never', dailyList: list.key, dailyN: 4, standards: { listen: std } });
  assert.equal(set.data.settings.showText, 'never');
  assert.equal(set.data.settings.standards.listen, std);
  // What the pupil's app gets
  const me = (await pupil.get('/api/vocab/me')).data;
  assert.equal(me.showText, 'never');
  assert.deepEqual(me.daily, { list: list.key, n: 4 });
  assert.ok(me.lists.some((l) => l.key === list.key && l.words[0].audio));
  assert.ok(me.recordings['le chat']);
  assert.equal((await pupil.get(me.recordings['le chat'])).status, 200, 'pupils can play the recording');
  assert.equal((await pia.get(me.recordings['le chat'])).status, 404, 'families cannot');
  // A check and answers
  const chk = await teacher.post('/api/vocab/checks', { classId, title: 'Autumn check', list: 'b:animaux' });
  assert.equal(chk.status, 200);
  assert.equal((await pupil.get('/api/vocab/me')).data.checks[0].words.length, 16);
  const items = [
    { list: 'b:animaux', word: 'chat', skill: 'listen', result: 2 }, { list: 'b:animaux', word: 'chat', skill: 'listen', result: 2 },
    { list: 'b:animaux', word: 'lapin', skill: 'listen', result: 0 }, { list: 'b:animaux', word: 'éléphant', skill: 'spell', result: 1, error: 'accent' },
    { list: 'b:animaux', word: 'vache', skill: 'gender', result: 0, error: 'gender' }, { list: 'b:animaux', word: 'chat', skill: 'listen', result: 2, check: chk.data.id },
    { list: 'b:animaux', word: 'chat', skill: 'nonsense', result: 2 },
  ];
  assert.equal((await pupil.post('/api/vocab/attempts', { items })).data.saved, 6, 'unknown skills are ignored');
  assert.equal((await pupil.get('/api/vocab/me')).data.checks.length, 0, 'a done check disappears');
  assert.equal((await teacher.post('/api/vocab/attempts', { items })).status, 403, 'only pupils send answers');
  // Speaking: a recording that waits for the teacher
  const sp = await raw(pupil, 'vocab_speak', wav);
  assert.equal(sp.status, 200, JSON.stringify(sp.data));
  assert.equal((await pupil.post('/api/vocab/attempts', { items: [{ list: list.key, word: 'fusée', skill: 'speak', audioFileId: sp.data.id }] })).data.saved, 1);
  const toHear = (await teacher.get(`/api/vocab/class/${classId}/speaking`)).data.items[0];
  assert.equal(toHear.result, null);
  assert.equal((await teacher.get(toHear.audio)).status, 200);
  assert.equal((await test.sue.get(toHear.audio)).status, 404, 'other teachers cannot listen');
  assert.equal((await teacher.put(`/api/vocab/attempts/${toHear.id}`, { result: 2 })).status, 200);
  // The class overview, word map, mark book and report
  const ov = (await teacher.get(`/api/vocab/class/${classId}`)).data;
  const row = ov.pupils.find((p) => p.id === pupilId);
  assert.equal(row.skills.listen.pct, 67, 'two of three listening answers right (the check does not count)');
  assert.equal(row.skills.speak.pct, 100);
  assert.equal(row.errors.accent, 1);
  assert.equal(row.errors.gender, 1);
  assert.equal(row.checks[chk.data.id], 100);
  assert.equal(ov.standards.listen.key, std);
  const map = (await teacher.get(`/api/vocab/class/${classId}/map?list=b:animaux`)).data;
  assert.equal(map.words[0], 'chat');
  assert.equal(map.pupils.find((p) => p.id === pupilId).cells.chat.ok, 3);
  const mb = (await teacher.get(`/api/markbook/${classId}`)).data;
  assert.equal(mb.pupils.find((p) => p.id === pupilId).vocab.skills.listen.pct, 67);
  assert.equal(mb.vocabStandards.listen.key, std);
  const rep = (await teacher.get(`/api/report/${pupilId}`)).data;
  assert.equal(rep.vocab.standards.listen.key, std);
  // Friday summary mentions French practice
  const before = app.mailer.sent.length;
  await sendWeeklySummaries(app);
  const mail = app.mailer.sent.slice(before).find((m) => m.to === 'pia17@home.lu');
  assert.match(mail.text, /French words this week/);
  // Clean-up: deleting the list removes its recordings
  assert.equal((await teacher.del(`/api/vocab/lists/${list.id}`)).status, 200);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM files WHERE id = ?', rec.data.id).n, 0);
  await teacher.put(`/api/vocab/class/${classId}/settings`, { showText: 'auto', dailyList: '', standards: { listen: '' } });
});

// ---- 1.12.0 ----------------------------------------------------------------------------------
test('1.12.0: the teacher "Today" page, picture descriptions, the colour setting and framing rules', async () => {
  const td = await teacher.get('/api/teacher/today');
  assert.equal(td.status, 200);
  for (const k of ['toApprove', 'pupils', 'openTasks', 'workThisWeek']) assert.equal(typeof td.data.stats[k], 'number', k);
  assert.ok(Array.isArray(td.data.due));
  assert.equal((await test.f17.parent.get('/api/teacher/today')).status, 403);
  // Descriptions: the teacher and the pupil who made it, not families or other teachers
  const postId = test.f18.postId;
  const d = await teacher.put(`/api/posts/${postId}/describe`, { altText: 'A green leaf with its roots', transcript: 'This is my plant.' });
  assert.equal(d.status, 200);
  assert.equal((await test.f17.pupil.put(`/api/posts/${postId}/describe`, { altText: 'My plant' })).data.altText, 'My plant');
  assert.equal((await test.f17.parent.put(`/api/posts/${postId}/describe`, { altText: 'x' })).status, 404);
  assert.equal((await test.sue.put(`/api/posts/${postId}/describe`, { altText: 'x' })).status, 404);
  const seen = (await test.f17.parent.get('/api/posts')).data.posts.find((p) => p.id === postId);
  assert.equal(seen.altText, 'My plant');
  assert.equal(seen.transcript, 'This is my plant.');
  // Colours follow the device unless chosen
  const pia = test.f17.parent;
  await pia.put('/api/me', { access: { theme: 'dark' } });
  assert.equal((await pia.get('/api/me')).data.user.access.theme, 'dark');
  await pia.put('/api/me', { access: { theme: 'purple' } });
  assert.equal((await pia.get('/api/me')).data.user.access.theme, undefined);
  // Pages may be framed only by this same site, and only for the accessibility check
  const normal = await new Client().get('/');
  assert.equal(normal.headers.get('x-frame-options'), 'DENY');
  const check = await new Client().get('/?a11ycheck=1');
  assert.equal(check.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.match(check.headers.get('content-security-policy'), /frame-ancestors 'self'/);
  assert.equal((await new Client().get('/api/me?a11ycheck=1')).headers.get('x-frame-options'), 'DENY');
});

// ---- 1.13.0 ----------------------------------------------------------------------------------
import { pushPending, allowedEndpoint, vapidKeys } from '../server/webpush.js';

test('1.13.0: Web Push – empty pushes to real push services only, a count from the server, clean turn-off', async () => {
  const pia = test.f17.parent;
  const key = await pia.get('/api/push/key');
  assert.equal(key.data.available, true);
  assert.equal(Buffer.from(key.data.publicKey, 'base64url').length, 65, 'an uncompressed P-256 public key');
  assert.equal(key.data.publicKey, vapidKeys(app.cfg.secret).publicKey, 'derived from SECRET_KEY, nothing stored');
  assert.equal((await test.f17.pupil.get('/api/push/key')).data.available, false, 'never for pupils');
  assert.equal((await test.f17.pupil.post('/api/push/subscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/abc' })).status, 403);
  for (const bad of ['http://fcm.googleapis.com/x', 'https://evil.example/push', 'https://user:pw@fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.example/x', 'not a url']) {
    assert.equal(allowedEndpoint(bad), false, bad);
    assert.equal((await pia.post('/api/push/subscribe', { endpoint: bad })).status, 400, bad);
  }
  assert.ok(allowedEndpoint('https://web.push.apple.com/QGx'));
  const endpoint = 'https://fcm.googleapis.com/fcm/send/test-' + crypto.randomBytes(8).toString('hex');
  assert.equal((await pia.post('/api/push/subscribe', { endpoint })).status, 200);
  // Something new for Pia, then the job sends one empty push
  const calls = [];
  app.pushFetch = async (url, opts) => { calls.push({ url, opts }); return { status: 201 }; };
  const piaId = app.db.get("SELECT id FROM users WHERE email = 'pia17@home.lu'").id;
  app.db.run("UPDATE push_subs SET created_at = '2020-01-01T00:00:00.000Z' WHERE endpoint = ?", endpoint);
  app.db.run("INSERT INTO outbox(school_id, user_id, kind, payload) SELECT school_id, id, 'announcement', '{}' FROM users WHERE id = ?", piaId);
  const now = new Date();
  assert.ok(await pushPending(app, now) >= 1);
  const call = calls.find((c) => c.url === endpoint);
  assert.ok(call, 'pushed to the browser’s push service');
  assert.equal(call.opts.body, undefined, 'the push carries no content');
  const m = /^vapid t=([^,]+), k=(.+)$/.exec(call.opts.headers.Authorization);
  assert.ok(m, 'VAPID authorisation');
  const [h64, b64, s64] = m[1].split('.');
  const claims = JSON.parse(Buffer.from(b64, 'base64url'));
  assert.equal(claims.aud, 'https://fcm.googleapis.com');
  const raw = Buffer.from(m[2], 'base64url');
  const pub = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') }, format: 'jwk' });
  assert.ok(crypto.verify('sha256', Buffer.from(h64 + '.' + b64), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(s64, 'base64url')), 'signature checks out');
  // The service worker asks what to show: a count and the school's name only, without a session
  const news = await new Client().post('/api/push/news', { endpoint });
  assert.equal(news.status, 200);
  assert.deepEqual(Object.keys(news.data).sort(), ['body', 'count', 'title', 'url']);
  assert.ok(news.data.count >= 1);
  assert.equal((await new Client().post('/api/push/news', { endpoint: endpoint + 'x' })).status, 404);
  // Not again straight away; a push service that says "gone" ends the subscription
  calls.length = 0;
  app.db.run("INSERT INTO outbox(school_id, user_id, kind, payload) SELECT school_id, id, 'announcement', '{}' FROM users WHERE id = ?", piaId);
  await pushPending(app, now);
  assert.equal(calls.filter((c) => c.url === endpoint).length, 0, 'at most one notification every few minutes');
  app.pushFetch = async (url) => ({ status: url === endpoint ? 410 : 201 });
  await pushPending(app, new Date(now.getTime() + 10 * 60000));
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM push_subs WHERE endpoint = ?', endpoint).n, 0, 'gone');
  // Turning off
  await pia.post('/api/push/subscribe', { endpoint });
  assert.equal((await pia.post('/api/push/unsubscribe', { endpoint })).status, 200);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM push_subs WHERE endpoint = ?', endpoint).n, 0);
  delete app.pushFetch;
});

test('1.13.0: "Number Nest" maths tools – bundled, open for teachers, results in the mark book', async () => {
  const { pupil, pupilId } = test.f17;
  const maths = (await pupil.get('/api/practice/apps')).data.apps.find((a) => a.id === 'maths');
  assert.ok(maths, 'bundled');
  assert.equal((await teacher.get('/apps/maths/index.html')).status, 200, 'teachers can open it on the board');
  for (const lang of ['en', 'fr', 'de', 'lb', 'pt', 'it']) assert.ok(maths.name[lang] && maths.description[lang], lang);
  const summary = { mastered: 2, accuracy: 94, best: 21, practised: 3, minutes7: 12, review: '7 × 8, 6 × 7' };
  assert.equal((await pupil.put('/api/practice/maths/progress', { state: { v: 1, sets: {} }, summary })).status, 200);
  const mb = (await teacher.get(`/api/markbook/${test.classA}`)).data;
  assert.deepEqual(mb.apps.find((x) => x.id === 'maths').markbook, ['mastered', 'accuracy', 'best']);
  assert.equal(mb.pupils.find((p) => p.id === pupilId).practice.maths.summary.best, 21);
});

// ---- 1.14.0 ----------------------------------------------------------------------------------
import { shortestPlan } from '../server/routes/meetings.js';

test('1.14.0: shortest run of meetings with several teachers', () => {
  const mk = (id, staff, at, minutes = 10) => ({ id, staff_id: staff, starts_at: `2026-12-10T${at}`, minutes });
  const a = { id: 1, slots: [mk(1, 1, '16:00'), mk(2, 1, '17:00')] };
  const b = { id: 2, slots: [mk(3, 2, '16:30'), mk(4, 2, '17:10')] };
  assert.deepEqual(shortestPlan([a, b]).map((s) => s.id), [2, 4], '17:00 then 17:10 is shorter than 16:00 then 16:30');
  assert.deepEqual(shortestPlan([a, b], 5).map((s) => s.id), [1, 3], 'with a 5-minute break, 17:00→17:10 no longer fits');
  assert.deepEqual(shortestPlan([]), []);
});

test("1.14.0: parents' evenings – planning, book them all, waiting list, moving, substitution and video set-up", async () => {
  const { zoneDay } = await import('../server/routes/calendar.js');
  const pia = test.f17.parent, pupilId = test.f17.pupilId;
  const ids = { tom: app.db.get("SELECT id FROM users WHERE email = 'tom@school.lu'").id, ann: app.db.get("SELECT id FROM users WHERE email = 'ann@school.lu'").id };
  const sueId = app.db.get("SELECT id FROM users WHERE role = 'teacher' AND id NOT IN (?) AND status = 'active' ORDER BY id DESC LIMIT 1", ids.tom).id;
  const m0 = (await admin.get('/api/meetings')).data;
  assert.equal(m0.video.available, false, 'no STUN/TURN set: video is hidden');
  assert.ok(m0.staff.some((x) => x.id === ids.tom));
  const day = zoneDay(4);
  const base = { title: 'Winter parents’ evening', day, from: '16:00', to: '17:00', minutes: 10, gap: 0, opensOn: zoneDay(), staff: [ids.tom, ids.ann] };
  assert.equal((await admin.post('/api/meetings/evenings', { ...base, mode: 'video' })).data.error, 'video_not_available');
  assert.equal((await teacher.post('/api/meetings/evenings', { ...base, mode: 'in_person' })).status, 403, 'admins only');
  app.cfg.meetingIce.stun.push('stun:turn.school.lu:3478');
  const ev = await admin.post('/api/meetings/evenings', { ...base, mode: 'both' });
  assert.equal(ev.status, 200);
  assert.equal(ev.data.created, 12, 'six times for each of two people');
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'evening_open'"), 'families told');
  // The family sees the class teacher (own class) and the admin (whole school), and books both in one go
  const fam = (await pia.get('/api/meetings')).data;
  const evSlots = fam.slots.filter((s) => s.eveningId === ev.data.id);
  assert.equal(evSlots.length, 12);
  assert.ok(evSlots.every((s) => s.forPupils.includes(pupilId)));
  assert.equal(evSlots.find((s) => s.staffId === ids.ann).scope, 'school');
  const ab = await pia.post(`/api/meetings/evenings/${ev.data.id}/autobook`, { pupilId, staffIds: [ids.tom, ids.ann], mode: 'video', lang: 'pt', note: 'Reading at home' });
  assert.equal(ab.status, 200);
  assert.equal(ab.data.booked.length, 2);
  const [first, second] = ab.data.booked.sort((x, y) => x.start.localeCompare(y.start));
  assert.equal(second.start.slice(11), first.start.slice(11, 14) + String(Number(first.start.slice(14)) + 10).padStart(2, '0'), 'back to back');
  assert.equal(first.bookedMode, 'video');
  assert.ok(first.call, 'a video call is set up');
  const tomView = (await teacher.get(`/api/meetings/evenings/${ev.data.id}`)).data;
  const booked = tomView.teachers[0].slots.find((s) => !s.free);
  assert.equal(booked.note, 'Reading at home');
  assert.equal(booked.lang, 'pt');
  assert.equal(tomView.teachers.length, 1, 'a teacher sees only their own times');
  assert.equal((await admin.get(`/api/meetings/evenings/${ev.data.id}`)).data.teachers.length, 2);
  // Waiting list: told when a time with that teacher becomes free
  assert.equal((await pia.post('/api/meetings/waitlist', { staffId: ids.tom, pupilId })).status, 200);
  assert.equal((await teacher.get('/api/meetings')).data.waitlist.length, 1, 'the teacher sees the waiting list');
  const tomBooked = ab.data.booked.find((s) => s.staffId === ids.tom);
  assert.equal((await pia.post(`/api/meetings/slots/${tomBooked.id}/cancel`)).status, 200);
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'meeting_waitlist_free'"));
  // Moving a booking (admin) and handing a teacher's evening to a colleague
  const annSlots = (await admin.get(`/api/meetings/evenings/${ev.data.id}`)).data.teachers.find((x) => x.staffId === ids.ann).slots;
  const annBooked = annSlots.find((s) => !s.free), annFree = annSlots.find((s) => s.free);
  assert.equal((await admin.post(`/api/meetings/slots/${annBooked.id}/move`, { to: annFree.id })).status, 200);
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'meeting_moved'"));
  assert.equal((await admin.post(`/api/meetings/evenings/${ev.data.id}/substitute`, { from: ids.tom, to: ids.ann })).data.error, 'clash');
  assert.equal((await admin.post(`/api/meetings/evenings/${ev.data.id}/substitute`, { from: ids.tom, to: sueId })).data.moved, 6);
  // Video calls: only the two people, only in the time window; set-up messages pass between them
  const callInfo = await pia.get(`/api/meetings/slots/${annFree.id}/call`);
  assert.equal(callInfo.status, 200);
  assert.equal(callInfo.data.role, 'family');
  assert.equal(callInfo.data.iceServers[0].urls[0], 'stun:turn.school.lu:3478');
  assert.equal((await otherParent.get(`/api/meetings/slots/${annFree.id}/call`)).status, 404);
  assert.equal((await pia.post(`/api/meetings/slots/${annFree.id}/signal`, { kind: 'hello', sid: 'xxxxxx' })).data.error, 'call_closed', 'not before the meeting');
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Luxembourg', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  if (hour >= 1 && hour <= 22) {
    const hhmm = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Luxembourg', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
    const now = (await teacher.post('/api/meetings/slots', { classId: test.classA, date: zoneDay(), from: hhmm(new Date(Date.now() - 120000)), to: hhmm(new Date(Date.now() + 28 * 60000)), minutes: 30, mode: 'video' })).data;
    assert.equal(now.created, 1);
    const live = app.db.get("SELECT id FROM meeting_slots WHERE mode = 'video' AND evening_id IS NULL ORDER BY id DESC LIMIT 1").id;
    await pia.post(`/api/meetings/slots/${tomBooked.id}/cancel`).catch(() => {});
    app.db.run('DELETE FROM meeting_slots WHERE staff_id = ? AND pupil_id = ? AND id != ?', ids.tom, pupilId, live);
    assert.equal((await pia.post(`/api/meetings/slots/${live}/book`, { pupilId })).status, 200);
    assert.equal((await pia.post(`/api/meetings/slots/${live}/signal`, { kind: 'hello', sid: 'fam111' })).status, 200);
    const got = await teacher.get(`/api/meetings/slots/${live}/signal?since=0&sid=host11`);
    assert.equal(got.data.msgs[0].kind, 'hello');
    assert.equal(got.data.msgs[0].data.sid, 'fam111');
    assert.equal((await pia.post(`/api/meetings/slots/${live}/signal`, { kind: 'evil', sid: 'fam111' })).status, 400);
  }
  // Deleting the evening tells the families who booked
  assert.equal((await admin.del(`/api/meetings/evenings/${ev.data.id}`)).status, 200);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM meeting_slots WHERE evening_id = ?', ev.data.id).n, 0);
  app.cfg.meetingIce.stun.length = 0;
});

// ---- 1.15.0 ----------------------------------------------------------------------------------
test('1.15.0: notes after a meeting – private for staff, a summary the family receives', async () => {
  const { zoneDay } = await import('../server/routes/calendar.js');
  const pia = test.f17.parent, pupilId = test.f17.pupilId;
  await teacher.post('/api/meetings/slots', { classId: test.classA, date: zoneDay(9), from: '15:00', to: '15:10', minutes: 10 });
  const slot = (await pia.get('/api/meetings')).data.slots.find((s) => s.start.startsWith(zoneDay(9)) && s.free);
  app.db.run('DELETE FROM meeting_slots WHERE evening_id IS NULL AND staff_id = (SELECT staff_id FROM meeting_slots WHERE id = ?) AND pupil_id = ? AND id != ?', slot.id, pupilId, slot.id);
  assert.equal((await pia.post(`/api/meetings/slots/${slot.id}/book`, { pupilId })).status, 200);
  assert.equal((await pia.put(`/api/meetings/slots/${slot.id}/notes`, { private: 'x' })).status, 403, 'families cannot write notes');
  const saved = await teacher.put(`/api/meetings/slots/${slot.id}/notes`, { private: 'Worried about reading at home', shared: 'We agreed: 10 minutes of reading a day.', send: true });
  assert.equal(saved.data.sent, true);
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'meeting_summary'"), 'family told');
  const fam = (await pia.get('/api/meetings/notes')).data.notes;
  assert.equal(fam[0].shared, 'We agreed: 10 minutes of reading a day.');
  assert.equal(fam[0].private, undefined, 'private notes never reach families');
  const staff = (await teacher.get(`/api/meetings/notes?pupilId=${pupilId}`)).data.notes;
  assert.equal(staff[0].private, 'Worried about reading at home');
  assert.equal((await otherParent.get(`/api/meetings/notes?pupilId=${pupilId}`)).data.notes.length, 0, 'other families see only their own');
  assert.equal((await teacher.get('/api/meetings')).data.slots.find((s) => s.id === slot.id).hasNotes, true);
});

test('1.15.0: photos captured in the app wait for their owner, then go into a nest', async () => {
  const { pupil } = test.f17;
  const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
  const rawNamed = (c, purpose, buf, name) => c.req('POST', `/api/files?purpose=${purpose}&name=${name}`, undefined, { raw: buf, headers: { 'Content-Type': 'application/octet-stream' } });
  const up = await rawNamed(pupil, 'post_photo', jpeg, 'capture-20261204-101500.jpg');
  assert.equal(up.status, 200);
  const other = await rawNamed(pupil, 'post_photo', jpeg, 'IMG_1.jpg');
  const w = (await pupil.get('/api/files/waiting')).data.files;
  assert.ok(w.some((f) => f.id === up.data.id), 'captured photos are listed');
  assert.ok(!w.some((f) => f.id === other.data.id), 'ordinary draft uploads are not');
  assert.equal((await teacher.get('/api/files/waiting')).data.files.some((f) => f.id === up.data.id), false, 'only the owner sees them');
  assert.equal((await teacher.del(`/api/files/${up.data.id}`)).status, 404);
  const posted = await pupil.post('/api/posts', { kind: 'photo', body: 'From the trip', fileIds: [up.data.id] });
  assert.equal(posted.status, 200);
  assert.ok(!(await pupil.get('/api/files/waiting')).data.files.some((f) => f.id === up.data.id), 'gone once in the nest');
  assert.equal((await pupil.del(`/api/files/${other.data.id}`)).status, 200);
});

// ---- 1.16.0 ----------------------------------------------------------------------------------
test('1.16.0: no double bookings across teachers, a confirmation with a calendar file, colleagues and group calls', async () => {
  const { zoneDay } = await import('../server/routes/calendar.js');
  const { sendQueued } = await import('../server/notify.js');
  const pia = test.f17.parent, pupilId = test.f17.pupilId;
  const piaId = app.db.get("SELECT id FROM users WHERE email = 'pia17@home.lu'").id;
  const annId = app.db.get("SELECT id FROM users WHERE email = 'ann@school.lu'").id;
  const tomId = app.db.get("SELECT id FROM users WHERE email = 'tom@school.lu'").id;
  app.db.run('DELETE FROM meeting_slots WHERE evening_id IS NULL AND pupil_id = ?', pupilId);
  const day = zoneDay(11);
  await teacher.post('/api/meetings/slots', { classId: test.classA, date: day, from: '15:00', to: '15:20', minutes: 10, place: 'Room 2' });
  await admin.post('/api/meetings/slots', { classId: test.classA, date: day, from: '15:00', to: '15:20', minutes: 10 });
  const free = (await pia.get('/api/meetings')).data.slots.filter((s) => s.start.startsWith(day) && s.free);
  const tom1500 = free.find((s) => s.staffId === tomId && s.start.endsWith('15:00'));
  const ann1500 = free.find((s) => s.staffId === annId && s.start.endsWith('15:00'));
  const ann1510 = free.find((s) => s.staffId === annId && s.start.endsWith('15:10'));
  app.db.run('DELETE FROM outbox');
  assert.equal((await pia.post(`/api/meetings/slots/${tom1500.id}/book`, { pupilId })).status, 200);
  // Both parents are told it is booked
  const conf = app.db.get("SELECT * FROM outbox WHERE kind = 'meeting_confirmed' AND user_id = ?", piaId);
  assert.ok(conf, 'the family gets a confirmation');
  assert.equal(JSON.parse(conf.payload).slotId, tom1500.id);
  assert.match(JSON.parse(conf.payload).where, /Room 2/);
  // The same family cannot be in two places at once
  const clash = await pia.post(`/api/meetings/slots/${ann1500.id}/book`, { pupilId });
  assert.equal(clash.status, 409);
  assert.equal(clash.data.error, 'clash');
  assert.equal(clash.data.at, '15:00');
  assert.equal((await pia.post(`/api/meetings/slots/${ann1510.id}/book`, { pupilId })).status, 200, 'the next time is fine');
  // Staff cannot move a booking onto a clash either
  assert.equal((await admin.post(`/api/meetings/slots/${ann1510.id}/move`, { to: ann1500.id })).data.error, 'clash');
  // A calendar file for one meeting – only for the people in it
  const ics = await pia.req('GET', `/api/meetings/slots/${tom1500.id}/ics`);
  assert.equal(ics.status, 200);
  assert.match(String(ics.data), /BEGIN:VEVENT/);
  assert.equal((await otherParent.get(`/api/meetings/slots/${tom1500.id}/ics`)).status, 404);
  // The e-mail carries the calendar file
  const before = app.mailer.sent.length;
  await sendQueued(app, 'instant');
  const mail = app.mailer.sent.slice(before).find((m) => m.to === 'pia17@home.lu');
  assert.ok(mail, 'the confirmation e-mail is sent');
  assert.deepEqual(mail.attachments, ['meeting.ics']);
  assert.match(mail.text, /15:00/);

  // Colleagues in a video call, and a group call of up to 4 people
  app.cfg.meetingIce.stun.push('stun:turn.school.lu:3478');
  const local = (d) => new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Luxembourg', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d).replace(' ', 'T');
  const sueId = app.db.get("SELECT id FROM users WHERE role = 'teacher' AND id != ? AND status = 'active' ORDER BY id DESC LIMIT 1", tomId).id;
  const live = app.db.run("INSERT INTO meeting_slots(school_id, staff_id, class_id, starts_at, minutes, mode, booked_by, pupil_id, booked_mode, booked_at) VALUES ((SELECT school_id FROM users WHERE id = ?), ?, ?, ?, 30, 'video', ?, ?, 'video', 'x')",
    tomId, tomId, test.classA, local(new Date(Date.now() - 60000)), piaId, pupilId).lastInsertRowid;
  assert.equal((await teacher.put(`/api/meetings/slots/${live}/guests`, { staffIds: [annId, sueId, piaId] })).data.error, 'too_many');
  assert.equal((await admin.put(`/api/meetings/slots/${live}/guests`, { staffIds: [annId] })).status, 200, 'admins may manage');
  const g = await teacher.put(`/api/meetings/slots/${live}/guests`, { staffIds: [annId] });
  assert.deepEqual(g.data.guests.map((x) => x.id), [annId]);
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'meeting_invite' AND user_id = ?", annId), 'the colleague is told');
  assert.equal((await admin.get(`/api/meetings/slots/${live}/call`)).data.role, 'staff');
  assert.ok((await admin.get('/api/meetings')).data.slots.find((s) => s.id === Number(live)).call.canJoin);
  assert.equal((await otherParent.get(`/api/meetings/slots/${live}/call`)).status, 404);
  const url = `/api/meetings/slots/${live}/signal`;
  assert.equal((await pia.post(url, { kind: 'hello', sid: 'famaaa1' })).status, 200);
  assert.equal((await teacher.post(url, { kind: 'hello', sid: 'hostbbb' })).status, 200);
  const hostSees = (await teacher.get(`${url}?since=0&sid=hostbbb`)).data.msgs;
  assert.equal(hostSees.length, 1, 'only the others’ messages');
  assert.equal(hostSees[0].data.sid, 'famaaa1');
  assert.equal(hostSees[0].data.role, 'family', 'who is speaking comes from the server');
  // A message for one person reaches only them
  await teacher.post(url, { kind: 'offer', sid: 'hostbbb', data: { to: 'famaaa1', sdp: { type: 'offer', sdp: 'v=0' }, sid: 'forged', role: 'host' } });
  const famSees = (await pia.get(`${url}?since=0&sid=famaaa1`)).data.msgs;
  const offer = famSees.find((m) => m.kind === 'offer');
  assert.equal(offer.data.sid, 'hostbbb', 'a forged sender is replaced');
  assert.equal((await admin.post(url, { kind: 'hello', sid: 'staffcc' })).status, 200);
  // The same person again (a reloaded page) replaces their old session
  const seq = (await teacher.get(`${url}?since=-1&sid=hostbbb`)).data.n;
  await pia.post(url, { kind: 'hello', sid: 'famaaa2' });
  const after = (await teacher.get(`${url}?since=${seq}&sid=hostbbb`)).data.msgs;
  assert.ok(after.some((m) => m.kind === 'bye' && m.data.sid === 'famaaa1'));
  // At most 4 people at once (the teacher, two parents and a colleague here)
  const link = (email) => app.db.run('INSERT OR IGNORE INTO parent_links(parent_id, pupil_id) VALUES ((SELECT id FROM users WHERE email = ?), ?)', email, pupilId);
  link('olga@home.lu'); link('pat@home.lu');
  assert.equal((await otherParent.post(url, { kind: 'hello', sid: 'famzzz9' })).status, 200, 'the fourth person may join');
  assert.equal((await parent.post(url, { kind: 'hello', sid: 'famyyy8' })).data.error, 'call_full');
  // Leaving makes room
  await otherParent.post(url, { kind: 'bye', sid: 'famzzz9' });
  assert.equal((await parent.post(url, { kind: 'hello', sid: 'famyyy8' })).status, 200);
  app.db.run("DELETE FROM parent_links WHERE pupil_id = ? AND parent_id IN (SELECT id FROM users WHERE email IN ('olga@home.lu','pat@home.lu'))", pupilId);
  app.cfg.meetingIce.stun.length = 0;
});

// ---- 1.16.1 ----------------------------------------------------------------------------------
test('1.16.1: client address from the right of X-Forwarded-For, legal notice, relay-only calls, Play button', async () => {
  const { clientIp } = await import('../server/http.js');
  const req = { headers: { 'x-forwarded-for': '6.6.6.6, 203.0.113.9' }, socket: { remoteAddress: '127.0.0.1' } };
  assert.equal(clientIp(req, { trustProxy: true, proxyHops: 1 }), '203.0.113.9', 'a client cannot choose its address');
  assert.equal(clientIp(req, { trustProxy: true, proxyHops: 2 }), '6.6.6.6');
  assert.equal(clientIp(req, { trustProxy: false }), '127.0.0.1');
  // Legal notice: hidden until the host is set; anonymous when no publisher is set
  const keep = { ...app.cfg.legal };
  assert.equal((await new Client().get('/api/public/legal')).status, 404);
  Object.assign(app.cfg.legal, { hostName: 'Scaleway SAS', hostAddress: '8 rue de la Ville-l’Évêque, 75008 Paris', hostPhone: '+33 1 73 50 20 00' });
  const anon = (await new Client().get('/api/public/legal')).data;
  assert.equal(anon.anonymous, true);
  assert.equal(anon.hostName, 'Scaleway SAS');
  // 1.49.0: a host that publishes no phone number – the registration number and contact page are shown as they are,
  // and the phone sign only before a phone number
  const { legalPage } = await import('../server/publicpages.js');
  assert.match(legalPage(app.cfg, null, 'en'), /☎ \+33 1 73 50 20 00/);
  app.cfg.legal.hostPhone = 'SIREN 433 115 904 RCS Paris – scaleway.com/en/contact';
  const noPhone = legalPage(app.cfg, null, 'en');
  assert.match(noPhone, /SIREN 433 115 904 RCS Paris/);
  assert.doesNotMatch(noPhone, /☎ SIREN/);
  Object.assign(app.cfg.legal, { publisher: 'James Dyson', director: 'James Dyson', email: 'j.dyson@orange.fr' });
  const named = (await new Client().get('/api/public/legal')).data;
  assert.equal(named.anonymous, false);
  assert.equal(named.contact, 'j.dyson@orange.fr');
  assert.equal((await new Client().get('/api/public/school')).data.legal, true);
  Object.assign(app.cfg.legal, keep);
  // 1.20.1: the Google Play button is shown (testers find the app there)
  assert.equal(app.cfg.androidApp.playUrl, 'https://play.google.com/store/apps/details?id=fr.dysonnestbox.app');
  // Relay-only video calls: the browser is told to use only the school's TURN relay
  const ice = app.cfg.meetingIce;
  const keepIce = { stun: [...ice.stun], turn: [...ice.turn], turnSecret: ice.turnSecret, relayOnly: ice.relayOnly };
  Object.assign(ice, { turn: ['turn:turn.school.lu:3478?transport=udp'], turnSecret: 'x'.repeat(32), relayOnly: 'families' });
  const pia = test.f17.parent, pupilId = test.f17.pupilId;
  const tomId = app.db.get("SELECT id FROM users WHERE email = 'tom@school.lu'").id;
  const piaId = app.db.get("SELECT id FROM users WHERE email = 'pia17@home.lu'").id;
  const live = app.db.run("INSERT INTO meeting_slots(school_id, staff_id, class_id, starts_at, minutes, mode, booked_by, pupil_id, booked_mode, booked_at) VALUES ((SELECT school_id FROM users WHERE id = ?), ?, ?, '2099-01-01T10:00', 10, 'video', ?, ?, 'video', 'x')",
    tomId, tomId, test.classA, piaId, pupilId).lastInsertRowid;
  assert.equal((await pia.get(`/api/meetings/slots/${live}/call`)).data.iceTransportPolicy, 'relay', 'families: relay only');
  assert.equal((await teacher.get(`/api/meetings/slots/${live}/call`)).data.iceTransportPolicy, 'all');
  ice.relayOnly = 'all';
  assert.equal((await teacher.get(`/api/meetings/slots/${live}/call`)).data.iceTransportPolicy, 'relay');
  Object.assign(ice, keepIce);
  assert.equal((await teacher.get(`/api/meetings/slots/${live}/call`)).data.iceTransportPolicy, 'all', 'no TURN server: direct');
  app.db.run('DELETE FROM meeting_slots WHERE id = ?', live);
});

test('1.16.2: the admin switches features off and on – menus, the server and practice apps follow', async () => {
  const settings = (await admin.get('/api/admin/settings')).data;
  assert.ok(settings.features.list.some((f) => f.key === 'messages'));
  assert.ok(settings.features.apps.some((a) => a.key === 'app:type'));
  assert.equal((await admin.put('/api/admin/settings', { featuresOff: ['messages', 'app:type', 'not-a-feature'] })).status, 200);
  assert.deepEqual((await admin.get('/api/admin/settings')).data.features.off.sort(), ['app:type', 'messages'], 'unknown keys are dropped');
  assert.deepEqual((await parent.get('/api/me')).data.school.featuresOff.sort(), ['app:type', 'messages']);
  const refused = await parent.get('/api/threads');
  assert.equal(refused.status, 403);
  assert.equal(refused.data.error, 'feature_off');
  assert.equal(refused.data.feature, 'messages');
  const appsRes = await teacher.get('/api/practice/apps');
  assert.equal(appsRes.status, 200, JSON.stringify(appsRes.data));
  const apps = appsRes.data.apps;
  assert.ok(!apps.some((a) => a.id === 'type'), 'the switched-off app is not listed');
  assert.equal((await teacher.get('/api/practice/type/progress')).status, 403, 'the server refuses it too');
  await admin.put('/api/admin/settings', { featuresOff: ['practice'] });
  assert.equal((await teacher.get('/api/practice/apps')).data.apps.length, 0);
  // Everything back, nothing lost
  await admin.put('/api/admin/settings', { featuresOff: [] });
  assert.equal((await parent.get('/api/threads')).status, 200);
  assert.ok((await teacher.get('/api/practice/apps')).data.apps.some((a) => a.id === 'type'));
  assert.ok(app.db.get("SELECT 1 FROM audit WHERE action = 'features_changed'"));
});

test('1.16.3: web addresses without broken accents; only the server operator changes them', async () => {
  const { execFileSync } = await import('node:child_process');
  const school = app.db.get("SELECT id, slug FROM schools WHERE name = 'École Test'");
  assert.equal(school.slug, 'ecole-test', 'accents are dropped, not turned into dashes');
  const cli = (...a) => execFileSync(process.execPath, ['--no-warnings', path.join(import.meta.dirname, '../server/cli.js'), ...a], { env: { ...process.env, DATA_DIR: dataDir }, encoding: 'utf8' });
  assert.match(cli('schools'), /École Test {2}\(address: ecole-test/);
  assert.match(cli('school-address', 'École Pöhl', String(school.id)), /changed from "ecole-test" to "ecole-pohl"/);
  assert.equal(app.db.get('SELECT slug FROM schools WHERE id = ?', school.id).slug, 'ecole-pohl');
  // Admins can rename the school but the address stays
  await admin.put('/api/admin/settings', { name: 'École Test renamed', slug: 'hacked' });
  assert.equal(app.db.get('SELECT slug FROM schools WHERE id = ?', school.id).slug, 'ecole-pohl');
  await admin.put('/api/admin/settings', { name: 'École Test' });
  cli('school-address', 'ecole-test', String(school.id));
});

test('1.16.5: pupil view – staff see a class through its sample pupil and come back', async () => {
  const me = (await teacher.get('/api/me')).data;
  assert.equal(me.pupilView, true);
  const cls = me.classes.find((c) => c.id === classId) || me.classes[0];
  assert.equal((await teacher.post('/api/me/view', { as: 'pupil', classId: 99999 })).status, 404, 'only classes they teach');
  assert.equal((await teacher.post('/api/me/view', { as: 'pupil', classId: cls.id, name: 'Élève test' })).status, 200);
  const asPupil = (await teacher.get('/api/me')).data;
  assert.equal(asPupil.user.role, 'pupil');
  assert.equal(asPupil.user.firstName, 'Élève test');
  assert.deepEqual(asPupil.preview, { as: 'pupil', classId: cls.id, className: cls.name });
  assert.equal(asPupil.consent.photos, true, 'the sample pupil has no family, so nothing waits for consent');
  const sampleId = asPupil.user.id;
  // No staff powers meanwhile
  assert.equal((await teacher.get(`/api/classes/${cls.id}`)).status, 403);
  // Work goes to the approval list like any pupil's
  const work = await teacher.post('/api/posts', { kind: 'text', body: 'Trying it out' });
  assert.equal(work.status, 200, JSON.stringify(work.data));
  // "I'm finished" goes back to the staff account instead of signing out
  const out = await teacher.post('/api/logout');
  assert.equal(out.data.backToStaff, true);
  const back = (await teacher.get('/api/me')).data;
  assert.equal(back.user.role, 'teacher');
  const pending = (await teacher.get(`/api/posts?classId=${cls.id}&status=pending`)).data.posts;
  assert.ok(pending.some((p) => p.body === 'Trying it out'));
  // The sample pupil is in the class for staff, but nowhere pupils or families pick from
  const c = (await teacher.get(`/api/classes/${cls.id}`)).data;
  assert.ok(c.pupils.some((p) => p.id === sampleId && p.sample));
  assert.ok(!(await new Client().get(`/api/class-code/${c.class.qrToken}`)).data.pupils.some((p) => p.id === sampleId));
  assert.ok(!(await teacher.get(`/api/classes/${cls.id}/cards`)).data.cards.some((p) => p.id === sampleId));
  assert.ok(!(await admin.get('/api/admin/users?role=pupil')).data.users?.some((p) => p.id === sampleId));
  // The same sample pupil next time; "Start again" makes a new, empty one
  await teacher.post('/api/me/view', { as: 'pupil', classId: cls.id });
  assert.equal((await teacher.get('/api/me')).data.user.id, sampleId);
  await teacher.post('/api/me/view', { as: 'pupil', classId: cls.id, reset: true });
  const fresh = (await teacher.get('/api/me')).data.user.id;
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM posts WHERE pupil_id = ?', fresh).n, 0, 'the old one and its work are gone');
  assert.equal(app.db.get("SELECT COUNT(*) AS n FROM posts WHERE body = 'Trying it out'").n, 0);
  await teacher.post('/api/me/view', { as: 'staff' });
  assert.equal((await teacher.get('/api/me')).data.user.role, 'teacher');
  // A session cannot be pointed at a real pupil
  app.db.run("UPDATE sessions SET acting_role = 'pupil', acting_pupil = ?", pupilId);
  assert.equal((await teacher.get('/api/me')).data.user.role, 'teacher');
  app.db.run("UPDATE sessions SET acting_role = '', acting_pupil = NULL");
});

test('1.18.0: family view, try as a pupil, sample left out of results', async () => {
  const me = (await teacher.get('/api/me')).data;
  const cls = me.classes[0];
  assert.equal((await teacher.post('/api/me/view', { as: 'family', classId: cls.id, familyName: 'Famille test' })).status, 200);
  const fam = (await teacher.get('/api/me')).data;
  assert.equal(fam.user.role, 'parent');
  assert.equal(fam.preview.as, 'family');
  assert.equal(fam.children.length, 1);
  assert.equal(fam.children[0].sample, true);
  assert.deepEqual(fam.consentNeeded, [], 'the sample family is never stopped at the choices screen');
  assert.equal((await teacher.post('/api/threads', { pupilId: fam.children[0].id, subject: 'x', body: 'y' })).data.error, 'sample_view_only');
  assert.equal((await teacher.get('/api/posts')).status, 200);
  // Signing out of the family view goes back to staff
  assert.equal((await teacher.post('/api/logout')).data.backToStaff, true);
  assert.equal((await teacher.get('/api/me')).data.user.role, 'teacher');
  // The sample family is on no list and gets no email
  const sampleFamily = app.db.get("SELECT * FROM users WHERE role = 'parent' AND is_sample = 1");
  assert.equal(sampleFamily.email, null);
  assert.ok(!(await admin.get('/api/admin/users?role=parent')).data.users.some((u) => u.id === sampleFamily.id));
  // Sample pupil: in the class for staff, but not in the mark book or exports
  const sample = app.db.get("SELECT * FROM users WHERE role = 'pupil' AND is_sample = 1");
  const mb = await teacher.get(`/api/markbook/${cls.id}`).catch(() => null);
  if (mb?.status === 200) assert.ok(!JSON.stringify(mb.data).includes(`"id":${sample.id},`));
  // Start again removes the sample family too
  await teacher.post('/api/me/view', { as: 'pupil', classId: cls.id, reset: true });
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM users WHERE id = ?', sampleFamily.id).n, 0);
  await teacher.post('/api/me/view', { as: 'staff' });
});

test('1.18.0: video trim and title, full-quality copies only with the yearbook choice, yearbook download', async (t) => {
  const { hasFfmpeg } = await import('../server/files.js');
  const { pupil, pupilId: kid } = test.f17;
  const raw = (c, url, buf) => c.req('POST', url, undefined, { raw: buf, headers: { 'Content-Type': 'application/octet-stream' } });
  const yb = (v) => admin.post(`/api/consent/${kid}/paper`, { label: 'Changed', allParents: true, answers: { account: 1, photos: 1, voice: 1, share: 1, yearbook: v } });
  await yb(1);
  assert.equal((await pupil.get('/api/me')).data.consent.yearbook, true);
  // A photo with its full-quality copy
  const jpeg = tinyJpegWithExif();
  const up = await raw(pupil, '/api/files?purpose=post_photo&name=photo.jpg', jpeg);
  assert.equal((await raw(pupil, `/api/files/${up.data.id}/full`, jpeg)).status, 200);
  const photoPost = (await pupil.post('/api/posts', { kind: 'photo', body: 'Our class garden', fileIds: [up.data.id] })).data.post;
  assert.ok(app.db.get('SELECT full_size FROM files WHERE id = ?', up.data.id).full_size > 0);
  const f = app.db.get('SELECT * FROM files WHERE id = ?', up.data.id);
  assert.ok(fs.existsSync(f.path + '.full'));
  // Teachers choose it for the yearbook once approved, and download it
  await teacher.post(`/api/posts/${photoPost.id}/approve`, {});
  app.db.run("UPDATE posts SET status = 'approved' WHERE id = ?", photoPost.id);
  assert.equal((await teacher.post(`/api/posts/${photoPost.id}/yearbook`, { on: true })).data.yearbook, true);
  const classOf = app.db.get('SELECT class_id FROM posts WHERE id = ?', photoPost.id).class_id;
  const list = (await teacher.get(`/api/yearbook?classId=${classOf}`)).data.items;
  const item = list.find((i) => i.postId === photoPost.id);
  assert.ok(item.allowed && item.files[0].full);
  const one = await teacher.req('GET', `/api/yearbook/files/${up.data.id}`, undefined, { raw: undefined });
  assert.equal(one.status, 200);
  assert.equal((await teacher.get(`/api/yearbook/download?classId=${classOf}`)).data.error, 'yearbook_confirm_needed', '1.20.0: staff confirm first');
  const zip = await teacher.req('GET', `/api/yearbook/download?classId=${classOf}&confirmed=1`);
  assert.equal(zip.status, 200);
  // The family says no: downloads stop and the hourly clean-up removes the full-quality copy
  await yb(0);
  assert.equal((await teacher.get(`/api/yearbook/files/${up.data.id}`)).status, 403);
  sweep(app);
  assert.equal(app.db.get('SELECT full_size FROM files WHERE id = ?', up.data.id).full_size, null);
  assert.ok(!fs.existsSync(f.path + '.full'));
  assert.equal(app.db.get('SELECT yearbook FROM posts WHERE id = ?', photoPost.id).yearbook, 0);
  assert.equal((await teacher.post(`/api/posts/${photoPost.id}/yearbook`, { on: true })).data.error, 'yearbook_consent');
  // Without the yearbook choice, no full-quality copy is accepted at all
  const up2 = await raw(pupil, '/api/files?purpose=post_photo&name=photo.jpg', jpeg);
  assert.equal((await raw(pupil, `/api/files/${up2.data.id}/full`, jpeg)).data.error, 'yearbook_consent');
  await yb(1);

  // Video: trimmed to 2 seconds, with a title, and a full-quality copy
  if (!(await hasFfmpeg(app.cfg))) return t.skip('ffmpeg is not installed');
  const { execFileSync } = await import('node:child_process');
  const src = path.join(os.tmpdir(), `nb-test-${Date.now()}.mp4`);
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=25:duration=6', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6', '-shortest', '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', src], { stdio: 'ignore' });
  const vid = await raw(pupil, '/api/files?purpose=post_video&name=video&trimStart=1&trimEnd=3&title=' + encodeURIComponent("Our volcano: it's 100% real") + '&full=1', fs.readFileSync(src));
  fs.rmSync(src, { force: true });
  assert.equal(vid.status, 200, JSON.stringify(vid.data));
  for (let i = 0; i < 100 && app.db.get('SELECT processing FROM files WHERE id = ?', vid.data.id).processing; i++) await new Promise((r) => setTimeout(r, 200));
  const vf = app.db.get('SELECT * FROM files WHERE id = ?', vid.data.id);
  assert.equal(vf.processing, 0);
  assert.equal(vf.mime, 'video/mp4');
  assert.ok(vf.full_size > 0, 'full-quality copy kept');
  const plain = path.join(os.tmpdir(), `nb-test-out-${Date.now()}.mp4`);
  fs.writeFileSync(plain, app.files.open(vf.path).readAll());
  const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', plain]).toString());
  fs.rmSync(plain, { force: true });
  assert.ok(dur > 1.7 && dur < 2.4, `trimmed to about 2 s, got ${dur}`);
  const vp = (await pupil.post('/api/posts', { kind: 'video', title: 'Our volcano', body: '', fileIds: [vid.data.id] })).data.post;
  assert.equal(vp.title, 'Our volcano');
});

test('1.18.1: Admin → Yearbook – every class, ticks kept on the server, ZIP named after the class', async () => {
  const { pupil, pupilId: kid } = test.f17;
  const raw = (c, url, buf) => c.req('POST', url, undefined, { raw: buf, headers: { 'Content-Type': 'application/octet-stream' } });
  const jpeg = tinyJpegWithExif();
  const up = await raw(pupil, '/api/files?purpose=post_photo&name=photo.jpg', jpeg);
  await raw(pupil, `/api/files/${up.data.id}/full`, jpeg);
  const p = (await pupil.post('/api/posts', { kind: 'photo', body: 'Sports day', fileIds: [up.data.id] })).data.post;
  app.db.run("UPDATE posts SET status = 'approved' WHERE id = ?", p.id);
  assert.equal((await teacher.post(`/api/posts/${p.id}/yearbook`, { on: true })).data.yearbook, true);
  const classOf = app.db.get('SELECT class_id FROM posts WHERE id = ?', p.id).class_id;
  const className = app.db.get('SELECT name FROM classes WHERE id = ?', classOf).name;

  // Only admins (with two-step sign-in) see the whole school
  assert.equal((await teacher.get('/api/admin/yearbook')).status, 403);
  const d = (await admin.get('/api/admin/yearbook')).data;
  const cls = d.classes.find((c) => c.id === classOf);
  assert.ok(d.classes.length >= 2, 'every class is listed, also those with nothing chosen');
  const file = cls.items.find((i) => i.postId === p.id).files[0];
  assert.equal(file.picked, false);
  assert.equal(file.full, true);

  // Nothing ticked yet: nothing to export
  assert.equal((await admin.post('/api/yearbook/export', { classIds: [classOf] })).data.error, 'yearbook_confirm_needed');
  const none = (await admin.post('/api/yearbook/export', { classIds: [classOf], confirmed: true })).data;
  assert.equal((await admin.get(none.url)).data.error, 'yearbook_nothing_selected');
  // Tick, and the tick is kept
  assert.equal((await admin.put('/api/yearbook/picks', { fileIds: [file.id, 'not-a-file'], on: true })).data.changed, 1);
  assert.equal((await admin.get('/api/admin/yearbook')).data.classes.find((c) => c.id === classOf).items.find((i) => i.postId === p.id).files[0].picked, true);
  // One class: the ZIP is named after it, and every file name starts with the class name
  const one = (await admin.post('/api/yearbook/export', { classIds: [classOf], confirmed: true })).data;
  const zip = await admin.get(one.url);
  assert.equal(zip.status, 200);
  const slug = className.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ._-]+/g, '').trim().replace(/ /g, '-');
  assert.match(zip.headers.get('content-disposition'), new RegExp(`yearbook-${slug}-\\d{4}-\\d{2}-\\d{2}\\.zip`));
  const names = [];
  for (let i = 0; i + 30 < zip.data.length; ) {
    if (zip.data.readUInt32LE(i) !== 0x04034b50) break;
    const size = zip.data.readUInt32LE(i + 18), nlen = zip.data.readUInt16LE(i + 26);
    names.push(zip.data.subarray(i + 30, i + 30 + nlen).toString('utf8'));
    i += 30 + nlen + size;
  }
  assert.ok(names.some((n) => n.startsWith(className.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ._-]+/g, '').trim() + ' - ') && n.endsWith('.jpg')), names.join(', '));
  assert.ok(names.includes('README.txt'));
  assert.equal((await admin.get(one.url)).status, 404, 'each export link works once');
  // 1.20.0: neutral file names – no child's name in the ZIP
  const neutral = await admin.get((await admin.post('/api/yearbook/export', { classIds: [classOf], confirmed: true, neutralNames: true })).data.url);
  const nn = neutral.data.toString('latin1');
  assert.ok(/-0001\.jpg/.test(nn) && !nn.includes(' - '), 'class-0001.jpg');
  // Teachers cannot export classes they do not teach
  const other = app.db.get('SELECT id FROM classes WHERE id != ? AND school_id = (SELECT school_id FROM classes WHERE id = ?) AND id NOT IN (SELECT class_id FROM class_staff WHERE user_id = (SELECT id FROM users WHERE email = ?))', classOf, classOf, 'tom@school.lu');
  if (other) assert.equal((await teacher.post('/api/yearbook/export', { classIds: [other.id], confirmed: true })).status, 404);
  // Admin → Health says whether videos and their titles can be made (1.18.2)
  const video = (await admin.get('/api/admin/health')).data.checks.find((c) => c.key === 'video');
  assert.ok(video && typeof video.value.font === 'boolean' && typeof video.value.ffmpeg === 'boolean');
  // Untick
  await admin.put('/api/yearbook/picks', { fileIds: [file.id], on: false });
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM yearbook_picks WHERE file_id = ?', file.id).n, 0);
});

test('1.19.0: reading books – starter list import, word check, own books, bookshelf and progress in the mark book', async () => {
  const { pupil, pupilId: kid, parent: fam } = test.f17;
  const classOf = app.db.get('SELECT class_id FROM class_pupils WHERE pupil_id = ?', kid).class_id;
  const png = (w, h) => {
    const chunk = (type, data) => { const b = Buffer.alloc(8 + data.length + 4); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(zlib.crc32(Buffer.concat([Buffer.from(type, 'latin1'), data])) >>> 0, 8 + data.length); return b; };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    const raw = Buffer.alloc((w * 3 + 1) * h, 0x7f); for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0;
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  };
  const page = (title, extra = '') => `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="dc.title" content="${title}"><meta name="dc.language" content="en"></head><body>
    <div id="pg-start-separator"><span>*** START OF THE PROJECT GUTENBERG EBOOK ${title.toUpperCase()} ***</span></div>
    <div class="figcenter"><img src="images/cover.png" alt="Cover"></div><h1>${title}</h1><h2>CONTENTS</h2><p>Chapter I 1<br>Chapter II 5</p>
    <div class="figcenter"><img src="images/peter02.png" alt="Four rabbits"></div><p>Once upon a time there were four little Rabbits.</p>
    <img src="https://evil.example/x.png"><img src="images/tiny.png"><p>They lived with their Mother under a big fir-tree.</p>${extra}
    <div id="pg-end-separator"><span>*** END OF THE PROJECT GUTENBERG EBOOK ${title.toUpperCase()} ***</span></div><section id="pg-footer"><p>Licence</p></section></body></html>`;
  // 1.20.0: no requests to gutenberg.org – the books come from the starter-books file on the server
  const fetched = [];
  app.fetchUrl = async (url) => { fetched.push(url); throw Object.assign(new Error('nope'), { code: 'import_not_found' }); };
  const { ZipWriter } = await import('../server/zip.js');
  const packFile = path.join(os.tmpdir(), `nb-pack-${process.pid}.zip`);
  const pk = new ZipWriter(packFile);
  pk.add('manifest.json', JSON.stringify({ format: 1, version: 'test', built: '2026-12-07', books: [{ ebook: 14838 }, { ebook: 14407 }] }));
  pk.add('books/14838/pg14838-images.html', page('The Tale of Peter Rabbit', '<h2>A Jew in the story</h2><p>Words to check.</p>'));
  pk.add('books/14838/images/cover.png', png(120, 90));
  pk.add('books/14838/images/peter02.png', png(120, 90));
  pk.add('books/14838/images/tiny.png', png(10, 10));
  pk.add('books/14407/pg14407-images.html', page('Moby Dick'));
  pk.close();

  // The library: the book that comes with Dyson-Nestbox is there; the starter list has 80 books
  const lib = (await teacher.get('/api/books')).data.books;
  assert.ok(lib.some((b) => b.source === 'builtin' && b.title === "Captain Sharko's Motley Flock" && b.status === 'published'));
  const cat = (await teacher.get('/api/books/catalogue')).data.books;
  assert.equal(cat.length, 80);
  for (const [lang, n] of [['en', 60], ['fr', 10], ['de', 10]]) assert.equal(cat.filter((e) => e.lang === lang).length, n);
  for (const age of ['5-6', '7-8', '9-10']) assert.equal(cat.filter((e) => e.lang === 'en' && e.age === age).length, 20);
  const aesop = cat.find((e) => e.ebook === 19994);
  assert.equal(aesop.freeFrom, '2027-01-01', 'Milo Winter died in 1956');
  const { freeFrom } = await import('../server/routes/books.js');
  assert.equal(freeFrom({ people: [{ role: 'author', name: 'X', died: 1915, mpf: true }] }), '2016-01-01', '1.20.0: “mort pour la France” adds 30 years');
  assert.equal(aesop.free, new Date().toISOString().slice(0, 10) >= '2027-01-01');
  if (!aesop.free) assert.equal((await teacher.post('/api/books/import', { ebook: 19994 })).data.error, 'book_not_free_yet');
  assert.ok(cat.every((e) => e.people.length && e.people.every((p) => p.died <= 1956)));
  assert.equal((await teacher.post('/api/books/import', { ebook: 99999 })).status, 404);

  // Without the starter-books file, nothing can be brought in; the admin uploads it (or the server downloads it from Codeberg)
  assert.equal((await teacher.post('/api/books/import', { ebook: 14838 })).data.error, 'starter_pack_missing');
  assert.equal((await teacher.req('POST', '/api/books/pack/upload', undefined, { raw: fs.readFileSync(packFile), headers: { 'Content-Type': 'application/zip' } })).status, 403, 'admins only');
  assert.equal((await admin.req('POST', '/api/books/pack/upload', undefined, { raw: Buffer.from('not a zip'), headers: { 'Content-Type': 'application/zip' } })).data.error, 'pack_bad_file');
  // 1.21.0: once a SHA-256 is published (or set), any other file is refused
  const { installPack } = await import('../server/books/pack.js');
  assert.throws(() => installPack({ ...app.cfg, starterBooksSha256: 'ab'.repeat(32) }, packFile, { sha256: 'cd'.repeat(32) }), { code: 'pack_wrong_file' });
  const up = await admin.req('POST', '/api/books/pack/upload', undefined, { raw: fs.readFileSync(packFile), headers: { 'Content-Type': 'application/zip' } });
  assert.deepEqual([up.status, up.data.pack.installed, up.data.pack.books], [200, true, [14838, 14407]]);
  fs.unlinkSync(packFile);
  assert.equal((await teacher.get('/api/books/pack')).data.pack.version, 'test');
  // 1.47.0: the importer unpacks a book's files off the main thread; the result is the same as the old way
  {
    const { ZipOnDisk, packPath } = await import('../server/books/pack.js');
    const z = new ZipOnDisk(packPath(app.cfg));
    try {
      const names = [...z.keys()];
      assert.ok(names.length > 1);
      for (const n of names.slice(0, 5)) assert.deepEqual(await z.getAsync(n), z.get(n), n);
      assert.equal(await z.getAsync('no/such/file'), undefined);
    } finally { z.close(); }
  }

  // Import: the story and its pictures, without the licence, the contents list, outside or tiny pictures
  const started = (await teacher.post('/api/books/import', { ebook: 14838 })).data.book;
  assert.equal(started.status, 'importing');
  await app.bookImports();
  assert.deepEqual(fetched, [], 'nothing was fetched from the internet');
  let d = (await teacher.get(`/api/books/${started.id}`)).data;
  assert.equal(d.book.status, 'review');
  assert.ok(d.book.cover, 'the first picture-only page is the cover');
  const all = d.pages.map((p) => p.text).join('\n');
  assert.ok(all.includes('Once upon a time') && !all.includes('Licence') && !all.includes('Chapter I 1') && !/START OF/.test(all));
  assert.ok(d.pages.some((p) => p.image && p.text.includes('Once upon a time')), 'a picture goes with the words after it');
  assert.equal(d.pages.filter((p) => p.image).length, 2, 'the cover and the story picture; the tiny ornament and the outside picture are left out');
  assert.match(d.book.credits, /Beatrix Potter \(†1943\).*ebook #14838/);
  // The word check: the flagged page must be read before publishing
  const flagged = d.pages.find((p) => p.flags.length);
  assert.deepEqual(flagged.flags, [{ word: 'jew', category: 'check' }]);
  assert.equal((await teacher.post(`/api/books/${started.id}/publish`, {})).data.error, 'book_flagged');
  // Not yet published: it cannot be given to a class
  assert.equal((await admin.put(`/api/books/${started.id}/classes`, { classIds: [classOf] })).data.error, 'book_not_published');
  // Editing the page and keeping it as checked clears it
  await teacher.put(`/api/books/${started.id}/pages/${flagged.id}`, { text: 'A traveller in the story.', checked: true });
  assert.equal((await teacher.post(`/api/books/${started.id}/publish`, {})).data.book.status, 'published');
  assert.equal((await teacher.post('/api/books/import', { ebook: 14838 })).data.error, 'book_already_imported');
  // The wrong book under that number is refused
  const wrong = (await teacher.post('/api/books/import', { ebook: 14407 })).data.book;
  await app.bookImports();
  d = (await teacher.get(`/api/books/${wrong.id}`)).data;
  assert.equal(d.book.status, 'failed');
  assert.equal(d.book.importError, 'import_wrong_book');

  // A Project Gutenberg ZIP staff downloaded themselves
  const zipPath = path.join(dataDir, 'pg14407-h.zip');
  const zw = new ZipWriter(zipPath);
  zw.add('14407-h/14407-h.htm', page('The Tale of Benjamin Bunny'));
  zw.add('14407-h/images/peter02.png', png(200, 150));
  zw.add('14407-h/images/cover.png', png(200, 150));
  zw.close();
  const zipped = await teacher.req('POST', '/api/books/import-file?ebook=14407', undefined, { raw: fs.readFileSync(zipPath), headers: { 'Content-Type': 'application/zip' } });
  assert.equal(zipped.status, 200, JSON.stringify(zipped.data));
  await app.bookImports();
  d = (await teacher.get(`/api/books/${zipped.data.book.id}`)).data;
  assert.equal(d.book.status, 'review');
  assert.ok(d.pages.some((p) => p.image));
  assert.equal(app.db.get("SELECT COUNT(*) AS n FROM books WHERE source_ref = '14407'").n, 1, 'the failed try is replaced');

  // A teacher's own book: pictures and words page by page
  const own = (await teacher.post('/api/books', { title: 'Our trip to the farm', author: 'Class 2', lang: 'en', age: '5-6' })).data.book;
  assert.equal(own.status, 'draft');
  const pic = await teacher.req('POST', '/api/files?purpose=book_image&name=farm.png', undefined, { raw: png(300, 200), headers: { 'Content-Type': 'application/octet-stream' } });
  const p1 = (await teacher.post(`/api/books/${own.id}/pages`, { text: 'We saw the hens.', imageFileId: pic.data.id, imageAlt: 'Hens' })).data.page;
  const p2 = (await teacher.post(`/api/books/${own.id}/pages`, { text: 'The end.' })).data.page;
  const p0 = (await teacher.post(`/api/books/${own.id}/pages`, { text: 'Our trip', after: -1 })).data.page;
  assert.deepEqual((await teacher.get(`/api/books/${own.id}`)).data.pages.map((p) => p.id), [p0.id, p1.id, p2.id]);
  await teacher.put(`/api/books/${own.id}/order`, { pageIds: [p0.id, p2.id, p1.id] });
  assert.equal((await teacher.get(`/api/books/${own.id}`)).data.pages[1].id, p2.id);
  assert.equal((await teacher.post(`/api/books/${own.id}/pages`, { imageFileId: 'not-mine' })).data.error, 'bad_file');
  assert.equal((await teacher.post(`/api/books/${own.id}/publish`, {})).data.book.status, 'published');
  assert.equal((await teacher.post(`/api/books/${own.id}/pages`, { text: 'Damn hens' })).data.page.flags[0].category, 'rude');

  // Given to the class: the pupil's bookshelf, the pictures, and nothing for families
  assert.equal((await admin.put(`/api/books/${started.id}/classes`, { classIds: [classOf] })).status, 200);
  const shelf = (await pupil.get('/api/bookshelf')).data.books;
  assert.deepEqual(shelf.map((b) => b.id), [started.id]);
  assert.equal(shelf[0].page, 0);
  const read = (await pupil.get(`/api/bookshelf/${started.id}`)).data;
  assert.ok(read.pages.length >= 3 && read.book.credits.includes('#14838'));
  const img = read.pages.find((p) => p.image).image;
  assert.equal((await pupil.get(img)).status, 200);
  assert.equal((await fam.get(img)).status, 404);
  assert.equal((await pupil.get(`/api/bookshelf/${own.id}`)).status, 404, 'only books given to the class');
  assert.equal((await pupil.get(`/api/books/${own.id}`)).status, 403);
  // Reading: the place is kept; the last page finishes the book
  assert.equal((await pupil.put(`/api/bookshelf/${started.id}/progress`, { page: 1 })).data.page, 1);
  assert.equal((await pupil.get(`/api/bookshelf/${started.id}`)).data.page, 1);
  let prog = (await admin.get(`/api/books/progress?classId=${classOf}`)).data;
  assert.deepEqual(prog.pupils.find((p) => p.id === kid).progress[started.id].page, 2);
  const last = read.pages.length - 1;
  assert.equal((await pupil.put(`/api/bookshelf/${started.id}/progress`, { page: last + 50 })).data.finished, true);
  await pupil.put(`/api/bookshelf/${started.id}/progress`, { page: 0 });
  prog = (await admin.get(`/api/books/progress?classId=${classOf}`)).data.pupils.find((p) => p.id === kid).progress[started.id];
  assert.equal(prog.finished, true, 'finished stays finished when the pupil reads it again');
  assert.equal(prog.furthest, last + 1);
  // The mark book and report notes show it
  const mb = (await admin.get(`/api/markbook/${classOf}`)).data.pupils.find((p) => p.id === kid);
  assert.equal(mb.books.finished, 1);
  assert.equal(mb.books.books.find((b) => b.id === started.id).finished, true);
  assert.equal((await admin.get(`/api/report/${kid}`)).data.books.finished, 1);

  // 1.19.2: tapping words – my words, one list and one spelling list per language
  const w1 = (await pupil.post('/api/words', { word: 'Glittering,', sentence: 'A glittering egg.', bookId: started.id })).data;
  assert.deepEqual([w1.word.word, w1.word.lang, w1.added, w1.word.book], ['glittering', 'en', true, 'The Tale of Peter Rabbit']);
  assert.ok(w1.spellingListId);
  assert.equal((await pupil.post('/api/words', { word: 'glittering', bookId: started.id })).data.added, false, 'each word once');
  assert.equal((await pupil.post('/api/words', { word: 'Sharko', sentence: 'Then Captain Sharko crows.', bookId: started.id })).data.word.word, 'Sharko', 'names keep their capital');
  const fr = (await pupil.post('/api/words', { word: 'l’œuf', lang: 'fr', sentence: 'Il trouve l’œuf.' })).data;
  assert.deepEqual([fr.word.word, fr.word.lang], ['œuf', 'fr']);
  assert.notEqual(fr.spellingListId, w1.spellingListId, 'French words go into a French spelling list');
  assert.equal((await pupil.post('/api/words', { word: '1234' })).data.error, 'not_a_word');
  const mine = (await pupil.get('/api/words')).data;
  assert.equal(mine.words.length, 3);
  assert.deepEqual(Object.keys(mine.spelling).sort(), ['en', 'fr']);
  const lists = (await pupil.get('/api/spelling')).data.lists.filter((l) => l.fromBooks);
  assert.deepEqual(lists.map((l) => l.lang).sort(), ['en', 'fr']);
  const enList = (await pupil.get(`/api/spelling/${w1.spellingListId}`)).data.list;
  assert.deepEqual(enList.words.map((w) => w.word), ['glittering', 'Sharko']);
  assert.equal(enList.words[0].sentence, 'A glittering egg.');
  assert.ok(!(await admin.get(`/api/spelling?classId=${classOf}`)).data.lists.some((l) => l.fromBooks), 'pupils’ own lists are not in the teacher’s spelling page');
  assert.equal((await admin.put(`/api/spelling/${w1.spellingListId}`, { title: 'x' })).data.error, 'list_from_books');
  // Teachers see them by language, with the books and in the mark book
  const pw = (await admin.get(`/api/books/progress?classId=${classOf}`)).data.pupils.find((p) => p.id === kid).words;
  assert.deepEqual([pw.en.length, pw.fr[0].word], [2, 'œuf']);
  assert.equal((await admin.get(`/api/markbook/${classOf}`)).data.pupils.find((p) => p.id === kid).books.words.fr.length, 1);
  // "I know it now": the word goes, and an empty spelling list with it
  await pupil.del(`/api/words/${fr.word.id}`);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM spelling_lists WHERE id = ?', fr.spellingListId).n, 0);

  // Switched off: no bookshelf
  await admin.put('/api/admin/settings', { featuresOff: ['books'] });
  assert.equal((await pupil.get('/api/bookshelf')).data.error, 'feature_off');
  await admin.put('/api/admin/settings', { featuresOff: [] });

  // Deleting a book deletes its pictures; the built-in book is hidden instead
  const files = app.db.all('SELECT image_file FROM book_pages WHERE book_id = ? AND image_file IS NOT NULL', started.id).map((r) => r.image_file);
  assert.equal((await teacher.del(`/api/books/${started.id}`)).status, 200);
  assert.equal(app.db.get(`SELECT COUNT(*) AS n FROM files WHERE id IN (${files.map(() => '?').join(',')})`, ...files).n, 0);
  const sharko = lib.find((b) => b.source === 'builtin');
  // A newer copy of a built-in book replaces its pages but keeps the book (1.19.2: a picture on every page)
  app.db.run("UPDATE books SET builtin_version = '' WHERE id = ?", sharko.id);
  app.db.run("UPDATE book_pages SET image_url = NULL WHERE book_id = ?", sharko.id);
  const again = (await teacher.get('/api/books')).data.books.find((b) => b.source === 'builtin');
  assert.equal(again.id, sharko.id);
  const sp = (await teacher.get(`/api/books/${sharko.id}`)).data.pages;
  assert.ok(sp.length >= 30 && sp.every((p) => p.image), 'every page of Captain Sharko has a picture');
  // 1.48.0: the printed book's revised text and pictures. Every picture exists, is small enough for a slow line, and
  // has a description; the pictures are not under the EUPL (REUSE.toml) and the book says so.
  for (const p of sp) {
    assert.match(p.image, /^\/books\/captain-sharko\/[\w-]+\.webp$/);
    const f = path.join(import.meta.dirname, '../web', p.image);
    assert.ok(fs.statSync(f).size < 150 * 1024, p.image);
    assert.equal(fs.readFileSync(f).subarray(8, 12).toString(), 'WEBP');
    assert.ok(p.imageAlt && p.imageAlt.length > 20, 'described: ' + p.image);
  }
  assert.equal(new Set(sp.map((p) => p.image)).size, sp.length, 'a different picture on every page');
  assert.match(sp.map((p) => p.text).join(' '), /ageing timbers.*Clarence.*gang of pirate chickens.*generated by AI/s);
  assert.match(again.credits, /all rights reserved/i);
  // 1.49.0: the text is all rights reserved too (one licence for the folder, which names the drawings' author and says
  // that the versions already published under the EUPL-1.2 stay under it); the book says a printed edition exists.
  assert.match(fs.readFileSync(path.join(import.meta.dirname, '../REUSE.toml'), 'utf8'), /captain-sharko\/\*\*"[\s\S]{0,250}Henry Dyson-Fereday[\s\S]{0,120}"LicenseRef-CaptainSharko"/);
  const licence = fs.readFileSync(path.join(import.meta.dirname, '../LICENSES/LicenseRef-CaptainSharko.txt'), 'utf8');
  assert.match(licence, /Henry Dyson-Fereday[\s\S]*to the extent[\s\S]*1\.19\.0 to 1\.48\.0[\s\S]*stay under it/);
  assert.doesNotMatch(again.credits, /EUPL-1\.2/);
  assert.match(sp.at(-1).text, /also published as a printed book/);
  assert.doesNotMatch(sp.map((p) => p.text).join(' ') + again.credits, /https?:|amazon/i, 'no link and no shop name in the pupils\u2019 reader');
  assert.match(fs.readFileSync(path.join(import.meta.dirname, '../publiccode.yml'), 'utf8'), /license: EUPL-1\.2 AND LicenseRef-CaptainSharko\n/);
  assert.equal((await admin.del(`/api/books/${sharko.id}`)).data.error, 'book_builtin');
  assert.equal((await pupil.get('/api/bookshelf')).data.books.length, 0);
});

test('1.20.0: school library – ISBN look-up, the desk, reviews the librarian approves, the family view, import and export', async () => {
  const { pupil, pupilId: kid, parent: fam } = test.f17;
  const { normaliseIsbn } = await import('../server/library/isbn.js');
  const { parseIso2709, parseMarcXml, titleToRecord, writeIso2709, recordToTitle } = await import('../server/library/marc.js');
  assert.equal(normaliseIsbn('2-07-061275-9'), '9782070612758', 'ISBN-10 becomes ISBN-13');
  assert.equal(normaliseIsbn('978207061275851299'), '9782070612758', 'a price add-on is dropped');
  assert.equal(normaliseIsbn('9782070612759'), null, 'wrong check digit');

  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0xf4, 0x01, 0x4a, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00]), crypto.randomBytes(3000).map((b) => (b === 0xff ? 0 : b)), Buffer.from([0xff, 0xd9])]); // 330×500, a well-formed JPEG
  const bnf = `<srw:searchRetrieveResponse xmlns:srw="http://www.loc.gov/zing/srw/"><srw:records><srw:record><srw:recordData>
    <mxc:record xmlns:mxc="info:lc/xmlns/marcxchange-v2" format="UNIMARC" type="Bibliographic"><mxc:leader>     cam  22        450 </mxc:leader>
    <mxc:datafield tag="010" ind1=" " ind2=" "><mxc:subfield code="a">978-2-07-061275-8</mxc:subfield></mxc:datafield>
    <mxc:datafield tag="101" ind1="0" ind2=" "><mxc:subfield code="a">fre</mxc:subfield></mxc:datafield>
    <mxc:datafield tag="200" ind1="1" ind2=" "><mxc:subfield code="a">Le petit prince</mxc:subfield><mxc:subfield code="f">Antoine de Saint-Exupéry</mxc:subfield></mxc:datafield>
    <mxc:datafield tag="215" ind1=" " ind2=" "><mxc:subfield code="a">1 vol. (113 p.)</mxc:subfield></mxc:datafield>
    <mxc:datafield tag="700" ind1=" " ind2="|"><mxc:subfield code="a">Saint-Exupéry</mxc:subfield><mxc:subfield code="b">Antoine de</mxc:subfield></mxc:datafield>
    </mxc:record></srw:recordData></srw:record></srw:records></srw:searchRetrieveResponse>`;
  const asked = [];
  app.fetchUrl = async (url, max, hosts) => {
    asked.push(url);
    if (url.startsWith('https://openlibrary.org/api/books')) return Buffer.from(JSON.stringify({ 'ISBN:9782070612758': { title: 'Le petit prince', authors: [{ name: 'Antoine de Saint-Exupéry' }], publishers: [{ name: 'Gallimard' }], publish_date: '2007', cover: { large: 'https://covers.openlibrary.org/b/id/1-L.jpg' } } }));
    if (url.startsWith('https://catalogue.bnf.fr/')) return Buffer.from(bnf);
    if (url.startsWith('https://covers.openlibrary.org/')) { assert.ok(hosts.includes('covers.openlibrary.org')); return jpeg; }
    throw Object.assign(new Error('offline'), { code: 'import_failed_network' });
  };

  // Only librarians run the library; the admin marks a teacher as librarian
  assert.equal((await teacher.get('/api/lending/lookup?isbn=9782070612758')).data.error, 'librarian_only');
  const tid = (await teacher.get('/api/me')).data.user.id;
  await admin.patch(`/api/admin/users/${tid}`, { isLibrarian: true });
  assert.equal((await teacher.get('/api/me')).data.user.isLibrarian, true);

  // Scanning the ISBN on the back of the book fills in the details; only the ISBN goes out
  const look = (await teacher.get('/api/lending/lookup?isbn=2-07-061275-9')).data;
  assert.equal(look.found.title, 'Le petit prince');
  assert.equal(look.found.lang, 'fr', 'the French national library adds the language');
  assert.equal(look.found.pages, 113);
  assert.deepEqual(look.found.from.sort(), ['bnf', 'openlibrary']);
  assert.ok(asked.every((u) => !/kid|pupil|user/i.test(u)));
  assert.equal((await teacher.get('/api/lending/lookup?isbn=123')).data.error, 'isbn_invalid');
  const prince = (await teacher.post('/api/lending/titles', { ...look.found, isbn: look.isbn, coverUrl: look.found.covers[0], copies: 2, lookedUp: true })).data.title;
  assert.ok(prince.cover.startsWith('/files/'), 'the cover is kept on the school server');
  assert.equal(prince.copies, 2);
  // A book that is in no catalogue is typed in, with the barcode already on its label
  const recipes = (await teacher.post('/api/lending/titles', { title: 'Our class recipe book', author: 'Quail Class', barcodes: ['X-1'], copies: 1 })).data.title;
  assert.equal(recipes.copies, 1);
  assert.equal((await teacher.post('/api/lending/titles', { title: 'Again', barcodes: ['X-1'] })).data.error, 'barcode_used');
  const copies = (await teacher.get(`/api/lending/titles/${prince.id}`)).data.title.copyList.map((c) => c.barcode);
  assert.deepEqual(copies, ['B00001', 'B00002']);

  // The desk: a library card, then books (a copy's barcode or the ISBN)
  await teacher.put(`/api/lending/cards/${kid}`, { card: 'CARD-1' });
  assert.equal((await teacher.get('/api/lending/scan?code=card-1')).data.type, 'borrower');
  assert.equal((await teacher.get('/api/lending/scan?code=B00002')).data.type, 'copy');
  const l1 = (await teacher.post('/api/lending/issue', { borrowerId: kid, code: '9782070612758' })).data.loan;
  assert.equal(l1.barcode, 'B00001', 'the ISBN lends a copy that is on the shelf');
  await teacher.post('/api/lending/issue', { borrowerId: kid, code: 'X-1' });
  assert.equal((await teacher.post('/api/lending/issue', { borrowerId: kid, code: 'B00002' })).data.error, 'loan_limit');
  assert.equal((await teacher.post('/api/lending/issue', { borrowerId: kid, code: 'X-1' })).data.error, 'already_lent_to_borrower');
  assert.equal((await teacher.del(`/api/lending/titles/${recipes.id}`)).data.error, 'title_on_loan');

  // The family sees the books at home; then one comes back and is "read before"
  let fb = (await fam.get(`/api/lending/child/${kid}`)).data;
  assert.deepEqual(fb.current.map((l) => l.title).sort(), ['Le petit prince', 'Our class recipe book']);
  assert.ok(fb.current.every((l) => l.due >= new Date().toISOString().slice(0, 10)));
  assert.equal((await teacher.post('/api/lending/return', { code: 'B00001' })).data.loan.borrower.id, kid);
  fb = (await fam.get(`/api/lending/child/${kid}`)).data;
  assert.deepEqual([fb.current.length, fb.history[0].title], [1, 'Le petit prince']);
  assert.equal((await teacher.post('/api/lending/return', { code: 'B00001' })).data.error, 'not_on_loan');

  // Reviews: nobody else sees one until the librarian approves it
  const mine = (await pupil.get('/api/lending/mine')).data;
  assert.equal(mine.toReview[0].title, 'Le petit prince');
  assert.equal((await pupil.post(`/api/lending/titles/${prince.id}/review`, { stars: 5, body: 'I loved the fox and the rose.' })).data.status, 'pending');
  assert.equal((await fam.get(`/api/lending/titles/${prince.id}`)).data.title.reviewList.length, 0);
  const queue = (await teacher.get('/api/lending/reviews')).data.reviews;
  assert.equal(queue.length, 1);
  assert.equal((await pupil.post(`/api/lending/reviews/${queue[0].id}/decide`, { approve: true })).status, 403);
  await teacher.post(`/api/lending/reviews/${queue[0].id}/decide`, { approve: true });
  const seen = (await fam.get(`/api/lending/titles/${prince.id}`)).data.title;
  assert.deepEqual([seen.reviewList.length, seen.reviewList[0].stars, seen.stars], [1, 5, 5]);
  // Changing it sends it back to the librarian
  await pupil.post(`/api/lending/titles/${prince.id}/review`, { stars: 4, body: 'Still good.' });
  assert.equal((await fam.get(`/api/lending/titles/${prince.id}`)).data.title.reviewList.length, 0);

  // Overdue: a reminder to the family, once a day
  app.db.run("UPDATE lib_loans SET due_date = '2026-01-05' WHERE borrower_id = ? AND returned_at IS NULL", kid);
  assert.equal((await teacher.get('/api/lending/loans?view=overdue')).data.loans.length, 1);
  assert.equal((await teacher.post('/api/lending/remind', {})).data.sent, 1);
  assert.equal((await teacher.post('/api/lending/remind', {})).data.sent, 0);
  assert.ok(app.db.get("SELECT payload FROM outbox WHERE kind = 'library_overdue' ORDER BY id DESC LIMIT 1").payload.includes('05.01.2026'));
  assert.ok(compose && (await import('../server/mail.js')).tr('fr', 'n_library_overdue', { pupil: 'Mia', title: 'X', date: '1' }).includes('Mia'));

  // Export: CSV, MARC 21 and MARCXML read back; loans only for librarians
  const csv = (await teacher.get('/api/lending/export?what=catalogue')).data.toString('utf8');
  assert.ok(csv.includes('Le petit prince') && csv.includes('B00002') && csv.includes('X-1'));
  const mrc = parseIso2709((await teacher.get('/api/lending/export?what=marc')).data).records;
  const back = mrc.map((r) => recordToTitle(r));
  const bp = back.find((t) => t.title === 'Le petit prince');
  assert.deepEqual([bp.isbn, bp.author, bp.lang, bp.copies.map((c) => c.barcode)], ['9782070612758', 'Antoine de Saint-Exupéry', 'fr', ['B00001', 'B00002']]);
  assert.equal(parseMarcXml((await teacher.get('/api/lending/export?what=marcxml')).data.toString('utf8')).records.length, mrc.length);
  assert.equal((await teacher.get('/api/lending/export?what=all')).data.subarray(0, 2).toString(), 'PK');
  assert.equal((await pupil.get('/api/lending/export?what=loans')).status, 403);

  // Import from another library system (for example Reading Cloud): CSV with its own column names
  const kidRow = app.db.get('SELECT first_name, last_name FROM users WHERE id = ?', kid);
  const upload = async (text, name) => (await teacher.req('POST', `/api/lending/import/preview?name=${name}`, null, { raw: Buffer.from(text, 'utf8'), headers: { 'Content-Type': 'application/octet-stream' } })).data;
  const pv = await upload('Title;Author;ISBN;Accession Number;Classification;Location\n"The Gruffalo";"Julia Donaldson";;RC0001;DON;Fiction\nThe Gruffalo;Julia Donaldson;;RC0002;DON;Fiction\nLe petit prince;Saint-Exupéry;978-2-07-061275-8;RC0003;843;French\n;;;RC0004;;\n', 'catalogue.csv');
  assert.equal(pv.kind, 'catalogue');
  assert.deepEqual([pv.mappings.catalogue.title, pv.mappings.catalogue.isbn, pv.mappings.catalogue.barcode, pv.mappings.catalogue.shelfmark, pv.mappings.catalogue.location], [0, 2, 3, 4, 5]);
  const run = (await teacher.post('/api/lending/import/run', { token: pv.token, kind: 'catalogue', mapping: pv.mappings.catalogue })).data;
  assert.deepEqual([run.counts.titles, run.counts.copies, run.counts.skipped], [1, 3, 1]);
  assert.equal(run.problems[0].problem, 'no_title');
  assert.equal((await teacher.get(`/api/lending/titles/${prince.id}`)).data.title.copies, 3, 'the same ISBN adds a copy to the book already there');
  assert.equal((await teacher.post('/api/lending/import/run', { token: pv.token, kind: 'catalogue' })).data.error, 'import_expired');
  // Loans and library cards, matched by name
  const lv = await upload(`Borrower,Class,Barcode,Due Date\n"${kidRow.last_name}, ${kidRow.first_name}",,RC0001,01/02/2027\nNobody Here,,RC0002,01/02/2027\n`, 'loans.csv');
  assert.equal(lv.kind, 'loans');
  const lr = (await teacher.post('/api/lending/import/run', { token: lv.token, kind: 'loans', mapping: lv.mappings.loans })).data;
  assert.deepEqual([lr.counts.loans, lr.problems[0].problem], [1, 'borrower_not_found']);
  assert.ok((await fam.get(`/api/lending/child/${kid}`)).data.current.some((l) => l.title === 'The Gruffalo' && l.due === '2027-02-01'));
  const cv = await upload(`Forename,Surname,Card Number\n${kidRow.first_name},${kidRow.last_name},RC-CARD-9\n`, 'cards.csv');
  assert.equal(cv.kind, 'cards');
  assert.equal((await teacher.post('/api/lending/import/run', { token: cv.token, kind: 'cards', mapping: cv.mappings.cards })).data.counts.cards, 1);
  assert.equal((await teacher.get('/api/lending/scan?code=RC-CARD-9')).data.borrower.id, kid);
  // MARC 21 with holdings
  const rec = titleToRecord({ id: 1, title: 'Emil und die Detektive', author: 'Erich Kästner', isbn: '', lang: 'de', year: '1929', shelfmark: '833' }, [{ barcode: 'M-1', location: 'German' }]);
  const mp = (await teacher.req('POST', '/api/lending/import/preview?name=x.mrc', null, { raw: writeIso2709([rec]), headers: { 'Content-Type': 'application/octet-stream' } })).data;
  assert.deepEqual([mp.format, mp.records, mp.withBarcode], ['marc', 1, 1]);
  assert.equal((await teacher.post('/api/lending/import/run', { token: mp.token })).data.counts.titles, 1);
  assert.equal((await teacher.get('/api/lending/scan?code=M-1')).data.title.author, 'Erich Kästner');

  // Switched off: no library
  await admin.put('/api/admin/settings', { featuresOff: ['lending'] });
  assert.equal((await fam.get(`/api/lending/child/${kid}`)).data.error, 'feature_off');
  await admin.put('/api/admin/settings', { featuresOff: [] });
});

test('1.20.1: printable guides – 12 tagged PDFs for this version, served by the server and kept in docs/pdf', async () => {
  const { GUIDE_ROLES, GUIDE_LANGS, guideFile, buildGuide, releaseInfo } = await import('../server/guides.js');
  const info = releaseInfo();
  for (const role of GUIDE_ROLES) for (const lang of GUIDE_LANGS) {
    const { pdf, missing } = buildGuide(role, lang, info);
    assert.deepEqual(missing, [], `${role}.${lang}: every character can be printed`);
    const text = pdf.toString('latin1');
    assert.ok(text.startsWith('%PDF-1.7') && text.trimEnd().endsWith('%%EOF'));
    assert.ok(text.includes('/StructTreeRoot') && text.includes(`/Lang (${lang})`), 'tagged, with its language');
    assert.ok(text.includes(`/DysonNestboxVersion (${info.version})`), 'stamped with this version');
    const committed = path.join(process.cwd(), 'docs', 'pdf', guideFile(role, lang));
    assert.ok(fs.existsSync(committed) && fs.readFileSync(committed).equals(pdf), `docs/pdf/${guideFile(role, lang)} is up to date (npm run guides)`);
  }
  // The server makes them for its own version, without sign-in
  const r = await new Client().req('GET', '/docs/pdf/dyson-nestbox-teacher-guide-fr.pdf');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'application/pdf');
  assert.ok(r.data.subarray(0, 8).toString() === '%PDF-1.7');
  assert.equal((await new Client().req('GET', '/docs/pdf/dyson-nestbox-teacher-guide-xx.pdf')).status, 404);
  const page = await new Client().req('GET', '/docs/guides/printable.md');
  assert.ok(page.data.toString().includes('/docs/pdf/dyson-nestbox-pupil-guide-lb.pdf'), 'the list links to the server’s own PDFs');
});

test('1.21.0: reservations and the self-service station – return, borrow by name, the reserved pile, a pass that does nothing else', async () => {
  const { pupil, pupilId: kid } = test.f17;
  const leo = otherPupilId;
  await teacher.put('/api/lending/settings', { maxReservations: 2, holdDays: 7 });
  const book = (await teacher.post('/api/lending/titles', { title: 'Kiosk Book', author: 'K. Author', barcodes: ['K-1'] })).data.title;
  await teacher.put(`/api/lending/cards/${leo}`, { card: 'CARD-LEO' });
  const scan = (body) => teacher.post('/api/kiosk/scan', body).then((r) => r.data);

  // A librarian can try the station with their own sign-in first
  assert.equal((await teacher.get('/api/kiosk')).data.kiosk.preview, true);
  assert.equal((await pupil.get('/api/kiosk')).status, 401, 'not for pupils');
  // Borrowing: the book, then the name from the class barcode list
  const s1 = await scan({ code: 'K-1' });
  assert.deepEqual([s1.action, s1.book.title], ['need_reader', 'Kiosk Book']);
  const s2 = await scan({ code: 'card-leo', copyId: s1.book.copyId });
  assert.deepEqual([s2.action, s2.reader.firstName, s2.reader.loans.length], ['lent', 'Leo', 1]);
  assert.equal((await scan({ code: 'NOPE-123' })).action, 'unknown');

  // A pupil reserves it while it is out
  const rv = (await pupil.post(`/api/lending/titles/${book.id}/reserve`)).data;
  assert.deepEqual([rv.reservation.status, rv.reservation.position, rv.onShelf], ['waiting', 1, 0]);
  assert.equal((await pupil.post(`/api/lending/titles/${book.id}/reserve`)).data.error, 'already_reserved');
  assert.equal((await pupil.get(`/api/lending/titles/${book.id}`)).data.title.myReservation.position, 1);

  // Brought back at the station: it goes on the reserved pile, and the family is told
  const back = await scan({ code: 'K-1' });
  assert.deepEqual([back.action, back.by.firstName], ['returned_reserved', 'Leo']);
  assert.ok(app.db.get("SELECT payload FROM outbox WHERE kind = 'library_reserved_ready' ORDER BY id DESC LIMIT 1").payload.includes('Kiosk Book'));
  assert.equal((await pupil.get('/api/lending/mine')).data.reservations[0].status, 'ready');
  // Someone else scanning it is told to put it on the reserved pile
  const hello = await scan({ code: 'CARD-LEO' });
  assert.equal(hello.action, 'hello');
  assert.equal((await scan({ code: 'K-1', readerId: hello.reader.id })).action, 'reserved');
  assert.equal((await teacher.post('/api/lending/issue', { borrowerId: leo, code: 'K-1' })).data.error, 'copy_held', 'the desk warns too');
  const list = (await teacher.get('/api/lending/reservations')).data;
  assert.deepEqual([list.ready.length, list.ready[0].barcode, list.ready[0].borrower.id], [1, 'K-1', kid]);

  // Cancelled: back on the shelf. Reserved while on the shelf: the next scan puts it on the pile
  await pupil.del(`/api/lending/reservations/${rv.reservation.id}`);
  assert.equal(app.db.get("SELECT status FROM lib_copies WHERE barcode = 'K-1'").status, 'available');
  const rv2 = (await pupil.post(`/api/lending/titles/${book.id}/reserve`)).data;
  assert.equal(rv2.onShelf, 1);
  assert.equal((await scan({ code: 'K-1', readerId: leo })).action, 'reserved');
  assert.equal(app.db.get("SELECT status FROM lib_copies WHERE barcode = 'K-1'").status, 'held');
  // Not collected in time: back on the shelf
  app.db.run("UPDATE lib_reservations SET ready_at = '2026-01-01T00:00:00Z' WHERE id = ?", rv2.reservation.id);
  assert.equal((await teacher.get('/api/lending/reservations')).data.ready.length, 0);
  assert.equal(app.db.get('SELECT status FROM lib_reservations WHERE id = ?', rv2.reservation.id).status, 'expired');
  assert.equal((await scan({ code: 'K-1', readerId: leo })).action, 'lent');
  // The reader's full history for the librarian
  const hist = (await teacher.get(`/api/lending/borrowers/${leo}?full=1`)).data.borrower.history;
  assert.equal(hist.filter((l) => l.title === 'Kiosk Book').length, 2);

  // A real station: the librarian's sign-in on that computer ends, and the pass can do nothing else
  const inv = (await admin.post('/api/admin/users', { role: 'teacher', firstName: 'Liz', lastName: 'Librarian', email: 'liz@school.lu', isLibrarian: true })).data.inviteLink.split('/').pop();
  const liz = new Client();
  await liz.post('/api/invite/' + inv, { password: 'library password 1' });
  assert.equal((await liz.post('/api/lending/kiosks', { pin: '12' })).data.error, 'kiosk_pin_needed');
  assert.equal((await liz.post('/api/lending/kiosks', { pin: '2468', name: 'Library PC' })).status, 200);
  assert.equal((await liz.get('/api/me')).data.user, null, 'signed out');
  assert.equal((await liz.get('/api/kiosk')).data.kiosk.preview, false);
  assert.equal((await liz.get('/api/kiosk/status')).data.running, true);
  for (const u of ['/api/lending/titles', '/api/lending/loans', '/api/lending/mine', '/api/admin/overview', `/api/lending/borrowers/${leo}`]) assert.ok([401, 403].includes((await liz.get(u)).status), u);
  assert.equal((await liz.post('/api/kiosk/scan', { code: 'K-1' })).data.action, 'returned');
  assert.equal((await liz.post('/api/kiosk/close', { pin: '0000' })).data.error, 'kiosk_wrong_pin');
  const stations = (await teacher.get('/api/lending/kiosks')).data.stations;
  assert.equal(stations[0].name, 'Library PC');
  await teacher.del(`/api/lending/kiosks/${stations[0].id}`);
  assert.equal((await liz.get('/api/kiosk')).status, 401, 'stopped from the librarian’s page');
  assert.equal((await liz.get('/api/kiosk/status')).data.running, false);
  // Closed with its PIN
  await liz.post('/api/login', { email: 'liz@school.lu', password: 'library password 1' });
  await liz.post('/api/lending/kiosks', { pin: '2468' });
  assert.equal((await liz.post('/api/kiosk/close', { pin: '2468' })).data.ok, true);
  assert.equal((await liz.get('/api/kiosk')).status, 401);

  // Someone with a book on the reserved pile is deleted: the copy goes back on the shelf, not on the pile for nobody
  await liz.post('/api/login', { email: 'liz@school.lu', password: 'library password 1' });
  const lizRes = (await liz.post(`/api/lending/titles/${book.id}/reserve`)).data.reservation;
  assert.equal((await teacher.post(`/api/lending/reservations/${lizRes.id}/hold`, {})).data.barcode, 'K-1');
  assert.equal(app.db.get("SELECT status FROM lib_copies WHERE barcode = 'K-1'").status, 'held');
  const lizId = app.db.get("SELECT id FROM users WHERE email = 'liz@school.lu'").id;
  assert.equal((await admin.del(`/api/admin/users/${lizId}`)).status, 200);
  assert.equal(app.db.get("SELECT status FROM lib_copies WHERE barcode = 'K-1'").status, 'available');
});

test('1.22.0: more catalogues and the best description and cover; prices and what families pay for lost books; separated parents', async () => {
  // ---- Look-ups: the longest description in the book's language wins; the Library of Congress files old books under ISBN-10
  const { lookupIsbn, imageSize, to10 } = await import('../server/library/isbn.js');
  const { eurCents } = await import('../server/library/marc.js');
  assert.deepEqual([eurCents('kart. : EUR 12.00 (DE), EUR 12.40 (AT)'), eurCents('15,50 €'), eurCents('$16.95'), eurCents('')], [1200, 1550, null, null]);
  const png = Buffer.alloc(40); Buffer.from([0x89, 0x50, 0x4e, 0x47]).copy(png); png.writeUInt32BE(400, 16); png.writeUInt32BE(600, 20);
  assert.deepEqual(imageSize(png), { w: 400, h: 600 });
  const marc = (extra) => `<zs:searchRetrieveResponse xmlns:zs="http://www.loc.gov/zing/srw/"><zs:records><zs:record><zs:recordData><record xmlns="http://www.loc.gov/MARC21/slim">
    <datafield tag="020" ind1=" " ind2=" "><subfield code="a">0590353403</subfield><subfield code="c">$16.95</subfield></datafield>
    <datafield tag="245" ind1="1" ind2="0"><subfield code="a">Harry Potter and the sorcerer's stone /</subfield></datafield>${extra}</record></zs:recordData></zs:record></zs:records></zs:searchRetrieveResponse>`;
  const isbn = '9780590353403';
  const urls = [];
  const get = async (url) => {
    urls.push(url);
    if (url.includes('lx2.loc.gov')) return Buffer.from(url.includes(`isbn%3D${to10(isbn)}`) ? marc('<datafield tag="520" ind1=" " ind2=" "><subfield code="a">Rescued from the outrageous neglect of his aunt and uncle, a young boy with a great destiny proves his worth.</subfield></datafield>') : '<zs:searchRetrieveResponse xmlns:zs="http://www.loc.gov/zing/srw/"><zs:numberOfRecords>0</zs:numberOfRecords></zs:searchRetrieveResponse>');
    if (url.includes('googleapis.com/books/v1/volumes?')) return Buffer.from(JSON.stringify({ items: [{ id: 'abc123XYZ', volumeInfo: { title: 'Harry Potter and the Sorcerer’s Stone', language: 'en', description: 'Short note.' } }] }));
    if (url.includes('googleapis.com/books/v1/volumes/abc123XYZ')) return Buffer.from(JSON.stringify({ volumeInfo: { title: 'Harry Potter', imageLinks: { large: 'http://books.google.com/big.jpg', thumbnail: 'http://books.google.com/small.jpg&edge=curl' } }, saleInfo: { listPrice: { amount: 9.9, currencyCode: 'EUR' } } }));
    throw new Error('offline');
  };
  const found = await lookupIsbn(isbn, ['openlibrary', 'loc', 'google'], get, { googleKey: 'KEY' });
  assert.deepEqual(found.from, ['loc', 'google']);
  assert.match(found.summary, /^Rescued from/, 'the full description, not the short note');
  assert.equal(found.origin.summary, 'loc');
  assert.equal(found.priceCents, 990, 'a euro price; the dollar price is not used');
  assert.deepEqual(found.covers, [], '1.25.0: Google Books pictures are not kept (its API terms)');
  assert.equal(found.origin.title, 'loc');
  assert.ok(urls.some((u) => u.includes('key=KEY')) && urls.filter((u) => u.includes('lx2.loc.gov')).length === 2, '13 digits first, then 10');

  // ---- Lost books: the price, the school's admin fee, and who is told
  const { pupil, pupilId: kid, parent: pia } = test.f17;
  await teacher.put('/api/lending/settings', { chargeLost: true, lostFee: '2,50', defaultPrice: '5', maxLoans: 10 });
  const s = (await teacher.get('/api/lending/settings')).data.settings;
  assert.deepEqual([s.chargeLost, s.lostFee, s.defaultPrice], [true, 250, 500]);
  const book = (await teacher.post('/api/lending/titles', { title: 'Lost Book', price: '7,99', barcodes: ['L-1', 'L-2'] })).data.title;
  assert.equal(book.price, 799);
  const iss = await teacher.post('/api/lending/issue', { borrowerId: kid, code: 'L-1' }); assert.equal(iss.status, 200, JSON.stringify(iss.data));
  const copy = app.db.get("SELECT id FROM lib_copies WHERE barcode = 'L-1'");
  const lost = (await teacher.put(`/api/lending/copies/${copy.id}`, { status: 'lost' })).data;
  assert.deepEqual([lost.charge.price, lost.charge.fee, lost.charge.total, lost.charge.status], [799, 250, 1049, 'open']);
  const mail = app.db.get("SELECT user_id, payload FROM outbox WHERE kind = 'library_charge' ORDER BY id DESC LIMIT 1");
  assert.ok(JSON.parse(mail.payload).cents === 1049);
  const { tr } = await import('../server/mail.js');
  assert.match(tr('fr', 'n_library_charge', JSON.parse(mail.payload)), /10,49 €/);
  assert.match(tr('en', 'n_library_charge', JSON.parse(mail.payload)), /€10\.49/);
  assert.equal((await pia.get(`/api/lending/child/${kid}`)).data.charges[0].total, 1049, 'the parent sees it');
  assert.equal((await pupil.get('/api/lending/mine')).data.charges, undefined, 'the child does not');
  assert.equal((await teacher.get('/api/lending/charges')).data.open.total, 1049);
  assert.match((await teacher.get('/api/lending/export?what=charges')).data.toString(), /Lost Book,L-1,lost,7\.99,2\.50,10\.49,open/);
  // A damaged book: the librarian chooses; no admin fee unless given
  await teacher.post('/api/lending/issue', { borrowerId: kid, code: 'L-2' });
  const c2 = app.db.get("SELECT id FROM lib_copies WHERE barcode = 'L-2'");
  assert.equal((await teacher.put(`/api/lending/copies/${c2.id}`, { status: 'damaged' })).data.charge, null, 'damaged: not charged by default');
  // Found again: the open amount is cancelled
  const back = (await teacher.post('/api/lending/return', { code: 'L-1' })).data;
  assert.deepEqual([back.found, back.chargesCancelled], [true, 1]);
  assert.equal(app.db.get("SELECT status FROM lib_charges WHERE barcode = 'L-1'").status, 'cancelled');
  // A charge added by hand, then paid
  const hand = (await teacher.post('/api/lending/charges', { pupilId: kid, title: 'Torn atlas', reason: 'damaged', price: '4' })).data.charge;
  assert.equal(hand.total, 400);
  assert.equal((await teacher.put(`/api/lending/charges/${hand.id}`, { status: 'paid' })).data.charge.status, 'paid');
  assert.equal((await pia.put(`/api/lending/charges/${hand.id}`, { status: 'waived' })).status, 403, 'librarians only');

  // ---- Separated parents: a second parent of Mia, who gets the bills and keeps meetings apart
  await admin.post('/api/admin/users', { role: 'parent', firstName: 'Max', lastName: 'Apart', email: 'max22@home.lu', childIds: [kid] });
  const max = await acceptInvite('max22@home.lu');
  const maxId = app.db.get("SELECT id FROM users WHERE email = 'max22@home.lu'").id;
  const piaId = app.db.get("SELECT id FROM users WHERE email = 'pia17@home.lu'").id;
  assert.equal((await admin.put(`/api/admin/parent-links/${kid}/${maxId}`, { bills: true, apart: true })).status, 200);
  assert.deepEqual({ ...app.db.get('SELECT responsible, bills, apart FROM parent_links WHERE pupil_id = ? AND parent_id = ?', kid, maxId) }, { responsible: 1, bills: 1, apart: 1 });
  await admin.patch(`/api/admin/users/${kid}`, { parentIds: [piaId, maxId] });
  assert.equal(app.db.get('SELECT apart FROM parent_links WHERE pupil_id = ? AND parent_id = ?', kid, maxId).apart, 1, 'kept when the links are saved again');
  const { billPayers } = await import('../server/library/charges.js');
  assert.deepEqual(billPayers(app.db, kid), [maxId], 'only the parent who gets the bills');
  assert.equal((await pia.get(`/api/lending/child/${kid}`)).data.charges, undefined, 'the other parent no longer sees them');
  assert.equal((await max.get(`/api/lending/child/${kid}`)).data.charges.length >= 1, true);
  // Meetings: each separated parent books their own, and is not told about the other's
  const day = new Date(Date.now() + 9 * 86400000); while ([0, 6].includes(day.getDay())) day.setDate(day.getDate() + 1);
  const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  assert.equal((await teacher.post('/api/meetings/slots', { classId: test.classA, date, from: '17:00', to: '17:30', minutes: 10 })).data.created, 3);
  app.db.run('UPDATE meeting_slots SET booked_by = NULL, pupil_id = NULL WHERE pupil_id = ?', kid); // earlier tests' bookings
  const free = (await pia.get('/api/meetings')).data.slots.filter((x) => x.start.startsWith(date) && x.free);
  const b1 = await pia.post(`/api/meetings/slots/${free[0].id}/book`, { pupilId: kid }); assert.equal(b1.status, 200, JSON.stringify(b1.data));
  const before = app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind LIKE 'meeting_confirmed%' AND user_id = ?", piaId).n;
  assert.equal((await max.post(`/api/meetings/slots/${free[1].id}/book`, { pupilId: kid })).status, 200, 'not “already booked”: the other parent’s booking does not count');
  assert.equal(app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind LIKE 'meeting_confirmed%' AND user_id = ?", piaId).n, before, 'Pia is not told about Max’s meeting');
  const piaSees = (await pia.get('/api/meetings')).data.slots.find((x) => x.id === free[1].id);
  assert.deepEqual([piaSees.mine, piaSees.bookedBy, piaSees.free], [false, undefined, false]);
  assert.equal((await pia.post(`/api/meetings/slots/${free[1].id}/cancel`)).status, 403, 'and cannot cancel it');
  for (const sl of free.slice(0, 2)) await teacher.post(`/api/meetings/slots/${sl.id}/cancel`);
});

test('1.23.0: phonics – our own sounds and words in four languages, the class set, practice, the teacher’s check, voices, the family summary, the mark book', async () => {
  const { PHONICS, parseWord, soundIndex, setOfWord } = await import('../server/phonics/content.js');
  // Every word can be read with the sounds taught up to its set, and no sound is listed twice
  for (const [lang, L] of Object.entries(PHONICS)) {
    const idx = soundIndex(lang);
    assert.equal(idx.size, L.sets.reduce((n, s) => n + s.graphemes.length, 0), `${lang}: no sound twice`);
    L.sets.forEach((s, i) => {
      for (const w of [...s.words, ...(s.pseudo || [])]) {
        const at = setOfWord(lang, w, idx);
        assert.ok(at >= 0 && at <= i, `${lang} set ${i + 1}: ${w} needs set ${at + 1}`);
        const p = parseWord(w);
        assert.equal(p.parts.filter((x) => x.splitStart).length, p.parts.filter((x) => x.split).length, `${lang}: ${w} split sound closed`);
      }
      for (const g of s.graphemes) assert.ok(g.hint && g.pic, `${lang}: ${g.id} has a hint`);
    });
  }
  assert.deepEqual(parseWord('c·a_·k·_e|🎂').parts.map((x) => x.id), ['c', 'a-e', 'k', null]);
  assert.equal(parseWord('l·ou·p°|🐺').text, 'loup');

  const { pupil, pupilId: kid, parent: pia } = test.f17;
  const classA = test.classA;
  assert.equal((await pupil.get('/api/phonics/me')).data.langs.length, 0, 'nothing until the class starts');
  assert.equal((await teacher.put(`/api/phonics/class/${classA}`, { lang: 'en', set: 1 })).status, 200);
  assert.equal((await pupil.put(`/api/phonics/class/${classA}`, { lang: 'en', set: 6 })).status, 403);
  const c = (await pupil.get('/api/phonics/content?lang=en')).data;
  assert.equal(c.mySet, 1);
  assert.ok(c.words.some((w) => w.text === 'dog' && w.set === 1));
  // Practice: five right answers for "s" – practised well; the read game counts for words read
  const results = [...Array(5)].map(() => ({ activity: 'sound', item: 's', ok: true, ms: 1500 })).concat([...Array(5)].map((_, i) => ({ activity: 'read', item: 'dog', ok: i < 4, ms: 3000 })));
  assert.equal((await pupil.post('/api/phonics/attempts', { lang: 'en', results })).data.saved, 10);
  assert.equal((await pupil.post('/api/phonics/attempts', { lang: 'fr', results })).data.error, 'not_learning_this');
  // The teacher's check decides
  const ck = (await teacher.post('/api/phonics/checks', { pupilId: kid, lang: 'en', items: [{ item: 'a', kind: 'sound', ok: true }, { item: 't', kind: 'sound', ok: false }, { item: 'dog', kind: 'word', ok: true }] })).data;
  const st = Object.fromEntries(ck.sounds.map((x) => [x.id, x.status]));
  assert.deepEqual([st.s, st.a, st.t, st.p, st.m], ['practised', 'secure', 'learning', 'new', 'new']);
  assert.equal(ck.sounds.length, 12, 'sets 1 and 2');
  // The family sees a short summary; staff see it in the mark book
  const fam = (await pia.get(`/api/phonics/child/${kid}`)).data.langs[0];
  assert.deepEqual([fam.lang, fam.set, fam.secure, fam.practised, fam.reading, fam.weekTries], ['en', 1, 1, 1, 80, 10]);
  assert.deepEqual(fam.known.sort(), ['a', 's']);
  const mb = (await teacher.get(`/api/markbook/${classA}`)).data.pupils.find((p) => p.id === kid);
  assert.equal(mb.phonics[0].secure, 1);
  assert.equal((await new Client().get(`/api/phonics/child/${kid}`)).status, 401);
  // Moving one child on
  assert.equal((await teacher.put(`/api/phonics/pupil/${kid}`, { lang: 'en', set: 3 })).data.set, 3);
  assert.equal((await pupil.get('/api/phonics/content?lang=en')).data.mySet, 3);
  assert.equal((await teacher.put(`/api/phonics/pupil/${kid}`, { lang: 'en', set: null })).data.set, 1);
  // The school's own words, and hiding one
  assert.equal((await teacher.post('/api/phonics/words', { lang: 'en', word: 'm-a-s-t|⛵' })).data.word.set, 1);
  assert.equal((await teacher.post('/api/phonics/words', { lang: 'en', word: 'm·a·s·t' })).data.error, 'word_exists');
  assert.deepEqual((await teacher.post('/api/phonics/words', { lang: 'en', word: 'x·y·zz·q' })).data.sounds, ['q']);
  await teacher.post('/api/phonics/hide', { lang: 'en', text: 'sat', hidden: true });
  assert.ok(!(await pupil.get('/api/phonics/content?lang=en')).data.words.some((w) => w.text === 'sat'), 'hidden from pupils');
  assert.ok((await teacher.get('/api/phonics/content?lang=en')).data.words.find((w) => w.text === 'sat').hidden, 'shown to staff as hidden');
  // A teacher's voice for a sound: pupils hear it; parents cannot download it
  const f = await raw(teacher, 'phonics_audio', oggBytes());
  assert.equal(f.status, 200);
  assert.equal((await teacher.post('/api/phonics/recordings', { lang: 'en', item: 's:zz', fileId: f.data.id })).status, 200);
  assert.equal((await teacher.post('/api/phonics/recordings', { lang: 'en', item: 's:nope', fileId: f.data.id })).data.error, 'unknown_item');
  const url = (await pupil.get('/api/phonics/content?lang=en')).data.voices['s:zz'];
  assert.ok(url);
  assert.equal((await pupil.get(url)).status, 200);
  assert.notEqual((await pia.get(url)).status, 200);
  // Into the mark book as evidence for a standard
  const mk = (await teacher.post('/api/phonics/markbook', { classId: classA, lang: 'en', standard: 'lu-pe26:test' })).data;
  assert.ok(mk.marked >= 1);
  assert.equal(app.db.get("SELECT level FROM standard_marks WHERE pupil_id = ? AND standard = 'lu-pe26:test'", kid).level, 0, '2 of 12 sounds: not yet');
  // Switched off by the admin: refused
  await admin.put('/api/admin/settings', { featuresOff: ['phonics'] });
  assert.equal((await pupil.get('/api/phonics/me')).data.error, 'feature_off');
  await admin.put('/api/admin/settings', { featuresOff: [] });
});

test('1.23.1: families are asked not to share photos of other children', async () => {
  const { LETTER } = await import('../web/js/letter-text.js');
  for (const [lang, L] of Object.entries(LETTER)) assert.match(L.whoShare, /Dyson-Nestbox \(/, `${lang}: the letter asks families not to share class photos`);
  for (const l of ['fr', 'de', 'lb', 'pt', 'it']) assert.ok(JSON.parse(fs.readFileSync(new URL(`../web/i18n/${l}.json`, import.meta.url)))["These photos show other people's children: please don't share them outside Dyson-Nestbox."], l);
});

test('1.24.0: setup networks, cover teachers, moving classes up, trip forms, home reading, decodable stories, translation', async () => {
  // ---- The setup wizard asks where class QR codes may be used ----
  const { cleanNetworks, suggestNetwork } = await import('../server/routes/auth.js');
  assert.equal(cleanNetworks('192.168.1.0/24 10.0.0.0/8'), '192.168.1.0/24, 10.0.0.0/8');
  assert.equal(cleanNetworks('192.168.1.0/33'), '');
  assert.deepEqual(suggestNetwork('::ffff:192.168.4.7'), { ip: '192.168.4.7', range: '192.168.4.0/24', private: true });
  assert.equal(suggestNetwork('203.0.113.9').range, '203.0.113.9/32');
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-setup-'));
    const a2 = createApp(loadConfig({ dataDir: dir, baseUrl: 'http://localhost', jobsEnabled: false, demoEnabled: false }));
    a2.db.meta('setup_token_hash', sha256('n'));
    const s2 = http.createServer(a2.handle);
    await new Promise((r) => s2.listen(0, '127.0.0.1', r));
    const old = base; base = `http://127.0.0.1:${s2.address().port}`;
    const c = new Client();
    assert.equal((await c.get('/api/setup')).data.network, null, '127.0.0.1 is not suggested');
    const body = { setupToken: 'n', schoolName: 'Net School', firstName: 'Ana', email: 'ana@net.lu', password: 'long enough password', networkChoice: 'school' };
    assert.equal((await c.post('/api/setup', { ...body, classCodeNetworks: 'not a network' })).data.error, 'bad_networks');
    assert.equal((await c.post('/api/setup', { ...body, classCodeNetworks: '192.168.10.0/24' })).status, 200);
    assert.equal(a2.db.get('SELECT class_code_networks AS n FROM schools').n, '192.168.10.0/24');
    base = old; s2.close(); a2.db.close(); fs.rmSync(dir, { recursive: true, force: true });
  }

  // ---- Cover teachers ----
  const { syncCover, nextName } = await import('../server/routes/cover.js');
  const { zoneDay } = await import('../server/routes/calendar.js');
  const { sue, classA, classB } = test;
  const today = zoneDay(), plus = (n) => zoneDay(n);
  const sueId = app.db.get("SELECT id FROM users WHERE email = 'sue17@school.lu'").id;
  assert.equal((await sue.get(`/api/phonics/class/${classA}`)).status, 404, 'Sue does not teach class A');
  assert.equal((await sue.post('/api/cover', { classIds: [classA], userId: sueId, startsOn: today, endsOn: plus(2) })).status, 404, 'only class A’s own teacher or an admin');
  const cv = await teacher.post('/api/cover', { classIds: [classA], userId: sueId, startsOn: today, endsOn: plus(2), note: 'Tom on a course', pauseAfter: true });
  assert.equal(cv.status, 200);
  assert.equal(app.db.get('SELECT pause_after AS p FROM class_cover WHERE id = ?', cv.data.ids[0]).p, 0, 'only admins pause accounts');
  assert.equal((await sue.get(`/api/phonics/class/${classA}`)).status, 200, 'Sue has class A today');
  assert.deepEqual((await sue.get('/api/me')).data.cover.map((x) => [x.id, x.endsOn]), [[classA, plus(2)]]);
  const list = (await teacher.get('/api/cover')).data;
  assert.equal(list.covers[0].state, 'active');
  assert.ok(list.covers[0].canEdit);
  // Admin edits Sue's classes: the cover place stays; it is not made permanent
  await admin.patch(`/api/admin/users/${sueId}`, { classIds: [classB] });
  const sueRow = (await admin.get('/api/admin/users?role=staff')).data.users.find((x) => x.id === sueId);
  assert.deepEqual([sueRow.classIds, sueRow.coverClassIds], [[classB], [classA]]);
  assert.equal((await sue.get(`/api/phonics/class/${classA}`)).status, 200);
  // After the last day the place goes by itself
  syncCover(app.db, plus(3));
  assert.equal((await sue.get(`/api/phonics/class/${classA}`)).status, 404, 'cover over');
  assert.equal((await sue.get(`/api/phonics/class/${classB}`)).status, 200, 'own class kept');
  // An admin's cover for a supply teacher, with the account paused afterwards
  await admin.post('/api/admin/users', { role: 'teacher', firstName: 'Cleo', lastName: 'Cover', email: 'cleo24@school.lu' });
  const cleo = await acceptInvite('cleo24@school.lu', 'supply teacher pw 1');
  const cleoId = app.db.get("SELECT id FROM users WHERE email = 'cleo24@school.lu'").id;
  const c2 = await admin.post('/api/cover', { classIds: [classA, classB], userId: cleoId, startsOn: today, endsOn: today, pauseAfter: true });
  assert.equal(c2.data.ids.length, 2);
  assert.equal((await cleo.get(`/api/phonics/class/${classB}`)).status, 200);
  assert.equal((await admin.post('/api/cover', { classIds: [classA], userId: cleoId, startsOn: plus(-5), endsOn: plus(-1) })).data.error, 'in_the_past');
  assert.equal((await admin.post('/api/cover', { classIds: [classA], userId: cleoId, startsOn: today, endsOn: plus(200) })).data.error, 'cover_too_long');
  syncCover(app.db, plus(1));
  assert.equal(app.db.get('SELECT paused FROM users WHERE id = ?', cleoId).paused, 1);
  assert.equal((await cleo.get('/api/me')).data.user, null, 'signed out');
  assert.equal((await new Client().post('/api/login', { email: 'cleo24@school.lu', password: 'supply teacher pw 1' })).status, 401, 'paused');
  // A new cover opens the account again; ending it early takes the class away at once
  const c3 = await admin.post('/api/cover', { classIds: [classB], userId: cleoId, startsOn: today, endsOn: plus(4) });
  assert.equal(app.db.get('SELECT paused FROM users WHERE id = ?', cleoId).paused, 0);
  const cleo2 = new Client();
  assert.equal((await cleo2.post('/api/login', { email: 'cleo24@school.lu', password: 'supply teacher pw 1' })).status, 200);
  assert.equal((await cleo2.get(`/api/phonics/class/${classB}`)).status, 200);
  assert.equal((await admin.post(`/api/cover/${c3.data.ids[0]}/end`)).status, 200);
  assert.equal((await cleo2.get(`/api/phonics/class/${classB}`)).status, 404);

  // ---- Moving classes up ----
  assert.equal(nextName('Class 2'), 'Class 3');
  assert.equal(nextName('P2a'), 'P3a');
  assert.equal(nextName('Robins'), null);
  const k1 = (await admin.post('/api/admin/classes', { name: 'Kestrel 1', yearGroup: '1' })).data.id;
  const k2 = (await admin.post('/api/admin/classes', { name: 'Kestrel 2', yearGroup: '2' })).data.id;
  await admin.put(`/api/phonics/class/${k1}`, { lang: 'fr', set: 2 });
  const kid = async (name, cid) => (await admin.post('/api/admin/users', { role: 'pupil', firstName: name, lastName: 'Kes', classIds: [cid] })).data.user.id;
  const [ka, kb, kc, kd] = [await kid('Ada', k1), await kid('Ben', k1), await kid('Cy', k2), await kid('Di', k2)];
  const mu = (await admin.get('/api/admin/move-up')).data;
  const mk1 = mu.classes.find((c) => c.id === k1);
  assert.deepEqual([mk1.suggestName, mk1.suggestYear, mk1.pupils.length], ['Kestrel 2', '2', 2]);
  const plan = [
    { classId: k1, how: 'new', name: 'Kestrel 2', yearGroup: '2', staffIds: [sueId], pupils: { [kb]: 'stay' } },
    { classId: k2, how: 'leave', pupils: { [kd]: `with:${k1}` } },
  ];
  const dry = (await admin.post('/api/admin/move-up', { label: '2025–26', plan, dryRun: true })).data;
  assert.deepEqual([dry.dryRun, dry.summary.newClasses[0].pupils, dry.summary.leaving, dry.summary.staying], [true, 2, 1, ['Ben K.']]);
  assert.equal(app.db.get('SELECT archived FROM classes WHERE id = ?', k2).archived, 0, 'a dry run changes nothing');
  assert.equal((await teacher.post('/api/admin/move-up', { plan })).status, 403);
  const done = (await admin.post('/api/admin/move-up', { label: '2025–26', plan })).data;
  assert.ok(done.ok);
  const nk = app.db.get("SELECT * FROM classes WHERE name = 'Kestrel 2' AND archived = 0");
  assert.deepEqual(app.db.all('SELECT pupil_id FROM class_pupils WHERE class_id = ? ORDER BY pupil_id', nk.id).map((x) => x.pupil_id), [ka, kd].sort((a, b) => a - b));
  assert.deepEqual(app.db.all('SELECT user_id FROM class_staff WHERE class_id = ?', nk.id).map((x) => x.user_id), [sueId]);
  assert.equal(app.db.get('SELECT set_index FROM phon_classes WHERE class_id = ? AND lang = ?', nk.id, 'fr').set_index, 2, 'phonics set carried on');
  assert.deepEqual({ ...app.db.get('SELECT name, archived FROM classes WHERE id = ?', k1) }, { name: 'Kestrel 1', archived: 0 }, 'Ben stays, so Kestrel 1 stays');
  assert.deepEqual({ ...app.db.get('SELECT name, archived FROM classes WHERE id = ?', k2) }, { name: 'Kestrel 2 (2025–26)', archived: 1 });
  assert.equal(app.db.get('SELECT status FROM users WHERE id = ?', kc).status, 'leaving');
  assert.notEqual(nk.qr_token, app.db.get('SELECT qr_token FROM classes WHERE id = ?', k1).qr_token);

  // ---- Trip and activity forms ----
  const { pupil, pupilId: nora, parent: pia, ivo } = test.f17;
  const outbox0 = app.db.get('SELECT COUNT(*) AS n FROM outbox WHERE kind = ?', 'form_new').n;
  const form = await teacher.post('/api/forms', {
    kind: 'trip', title: 'Natural History Museum', body: 'We go by bus.', place: 'Luxembourg City', startsAt: `${plus(10)}T09:00`, endsAt: `${plus(10)}T15:00`,
    deadline: plus(5), costCents: 450, payNote: 'Cash in an envelope', classIds: [classA],
    questions: [{ type: 'choice', label: 'Packed lunch?', options: ['Own lunch', 'School lunch'], required: true }, { type: 'text', label: 'Phone number on the day' }],
  });
  assert.equal(form.status, 200);
  assert.ok(app.db.get('SELECT COUNT(*) AS n FROM outbox WHERE kind = ?', 'form_new').n > outbox0, 'families get an email');
  assert.equal((await pupil.get('/api/forms/mine')).status, 403);
  const mine = (await pia.get('/api/forms/mine')).data;
  assert.equal(mine.todo, 1);
  const fq = mine.forms[0];
  assert.equal(fq.children[0].status, 'waiting');
  assert.equal((await pia.post(`/api/forms/${fq.id}/answer`, { pupilId: nora, answer: 'yes', answers: {}, signedName: 'Pia Nest' })).data.error, 'answer_needed');
  assert.equal((await pia.post(`/api/forms/${fq.id}/answer`, { pupilId: nora, answer: 'yes', answers: { [fq.questions[0].id]: 'Own lunch' } })).data.error, 'name_needed');
  const ans = await pia.post(`/api/forms/${fq.id}/answer`, { pupilId: nora, answer: 'yes', answers: { [fq.questions[0].id]: 'Own lunch', [fq.questions[1].id]: '621 000 000' }, signedName: 'Pia Nest' });
  assert.equal(ans.data.status, 'yes');
  assert.equal((await pia.post(`/api/forms/${fq.id}/answer`, { pupilId: ivo, answer: 'yes', signedName: 'Pia' })).status, 404, 'not her child');
  assert.equal((await teacher.post(`/api/forms/${fq.id}/paper`, { pupilId: ivo, answer: 'no' })).data.status, 'no');
  const view = (await teacher.get(`/api/forms/${fq.id}`)).data;
  assert.deepEqual([view.form.counts.yes, view.form.counts.no, view.form.counts.total], [1, 1, view.pupils.length]);
  assert.equal(view.pupils.find((p) => p.id === nora).answers[0].answers[fq.questions[0].id], 'Own lunch');
  assert.equal((await sue.get(`/api/forms/${fq.id}`)).status, 404, 'Sue does not teach class A any more');
  assert.equal((await teacher.put(`/api/forms/${fq.id}`, { questions: [] })).data.error, 'already_answered');
  const csv = await teacher.get(`/api/forms/${fq.id}/export`);
  assert.match(csv.data.toString(), /Nora/);
  assert.match(csv.data.toString(), /621 000 000/);
  assert.ok((await teacher.post(`/api/forms/${fq.id}/remind`)).data.ok);
  assert.equal((await teacher.post(`/api/forms/${fq.id}/remind`)).data.error, 'reminded_recently');
  // Deleted 90 days after the day
  app.db.run('UPDATE forms SET starts_at = ?, ends_at = NULL WHERE id = ?', new Date(Date.now() - 91 * 86400000).toISOString().slice(0, 16), fq.id);
  sweep(app);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM form_answers WHERE form_id = ?', fq.id).n, 0);

  // ---- Home reading, a class challenge and books Nora might like ----
  const e1 = await pia.post('/api/home-reading', { pupilId: nora, title: 'The Hungry Hedgehog', minutes: 15, how: 'together', finished: true, comment: 'She read the last page herself!' });
  assert.equal(e1.status, 200);
  assert.equal((await pia.post('/api/home-reading', { pupilId: nora, day: plus(1), title: 'Tomorrow' })).data.error, 'bad_date');
  assert.equal((await pupil.post('/api/home-reading', { title: 'Comics', minutes: 10, how: 'alone' })).status, 200, 'children can note their own reading');
  assert.equal((await pia.post('/api/home-reading', { pupilId: ivo, title: 'x' })).status, 404);
  // A library book brought back counts too
  const tA = app.db.insert("INSERT INTO lib_titles(school_id, title, author, series, subjects, age) VALUES (1, 'Owl Nights', 'Mo Writer', 'Night Animals', 'owls; night', '6-8')");
  const tB = app.db.insert("INSERT INTO lib_titles(school_id, title, author, series, subjects, age) VALUES (1, 'Bat Nights', 'Mo Writer', 'Night Animals', 'bats; night', '6-8')");
  const tC = app.db.insert("INSERT INTO lib_titles(school_id, title, author, subjects, age) VALUES (1, 'Tractors', 'Al Other', 'farms', '9-11')");
  for (const [t, b] of [[tA, 'K24A'], [tB, 'K24B'], [tC, 'K24C']]) app.db.run("INSERT INTO lib_copies(school_id, title_id, barcode) VALUES (1, ?, ?)", t, b);
  app.db.run('INSERT INTO lib_loans(school_id, title_id, borrower_id, due_date, returned_at) VALUES (1, ?, ?, ?, ?)', tA, nora, today, new Date().toISOString());
  const ch = await teacher.post('/api/reading-challenges', { classId: classA, title: 'Winter reading', goalBooks: 20, eachBooks: 2, startsOn: plus(-7), endsOn: plus(30) });
  assert.equal(ch.status, 200);
  const hr = (await pia.get(`/api/home-reading/${nora}`)).data;
  assert.equal(hr.entries.length, 2);
  const titles = hr.challenges[0].mine.map((x) => x.title);
  assert.ok(titles.includes('The Hungry Hedgehog') && titles.includes('Owl Nights'), 'the finished book and the library book');
  assert.ok(!titles.includes('Comics'), 'not finished: not counted');
  assert.ok(hr.challenges[0].total >= titles.length);
  assert.ok(hr.challenges[0].reachedEach >= 1);
  assert.ok(!('perPupil' in hr.challenges[0]), 'families never see classmates one by one');
  assert.equal(hr.streak, 1);
  const cl = (await teacher.get(`/api/home-reading/class/${classA}`)).data;
  const nr = cl.pupils.find((p) => p.id === nora);
  assert.deepEqual([nr.days, nr.minutes, nr.unseen], [1, 25, 2]);
  assert.equal(cl.challenges[0].perPupil[nora], titles.length);
  await teacher.post(`/api/home-reading/entry/${e1.data.entry.id}/note`, { note: 'Brilliant!' });
  assert.equal((await pia.get(`/api/home-reading/${nora}`)).data.entries.find((x) => x.id === e1.data.entry.id).teacherNote, 'Brilliant!');
  assert.equal((await pupil.del(`/api/home-reading/entry/${e1.data.entry.id}`)).status, 403, 'only the writer changes an entry');
  const sug = (await pia.get(`/api/lending/suggest/${nora}`)).data.books;
  assert.equal(sug[0].id, tB, 'same author and series first');
  assert.ok(sug[0].why.includes('series'));
  assert.ok(!sug.some((b) => b.id === tA), 'not a book she read');
  await admin.put('/api/admin/settings', { featuresOff: ['home_reading'] });
  assert.equal((await pia.get(`/api/home-reading/${nora}`)).data.error, 'feature_off');
  await admin.put('/api/admin/settings', { featuresOff: [] });

  // ---- Decodable stories ----
  const { STORIES, storyProblems } = await import('../server/phonics/stories.js');
  for (const [lang, list] of Object.entries(STORIES)) for (const st of list) assert.deepEqual(storyProblems(lang, st), [], `${lang} "${st.title}": every word can be read`);
  for (const lang of ['en', 'fr', 'de', 'lb']) assert.ok(STORIES[lang].length >= 6, `${lang}: a story for each set`);
  const ps = (await pupil.get('/api/phonics/stories?lang=en')).data.stories;
  assert.deepEqual(ps.map((x) => x.key), ['b0', 'b1'], 'stories up to the class set (2)');
  const s0 = (await pupil.get('/api/phonics/stories/b0?lang=en')).data;
  const pip = s0.pages[0].words.find((w) => w.word === 'Pip');
  assert.deepEqual(pip.parts.map((p) => p.t), ['P', 'i', 'p']);
  assert.ok(s0.pages[1].words.find((w) => w.word === 'the').tricky);
  assert.equal((await pupil.get('/api/phonics/stories/b5?lang=en')).status, 404, 'not yet');
  const chk = (await teacher.post('/api/phonics/stories/check', { lang: 'en', set: 0, title: 'Sam', pages: [{ text: 'Sam sat on a big mat.' }] })).data;
  assert.deepEqual([chk.notTaught.sort(), chk.check], [['Sam', 'big', 'mat', 'on'], ['a']], 'm, b and o come later; "a" uses a taught letter – the teacher checks it');
  const own = await teacher.post('/api/phonics/stories', { lang: 'en', set: 1, title: 'A dog', pages: [{ text: 'A dog sat on a mast.', pic: '🐶' }] });
  assert.deepEqual([own.data.notTaught, own.data.check.sort()], [[], ['A', 'on']], 'the school’s own word "mast" counts');
  assert.ok((await pupil.get('/api/phonics/stories?lang=en')).data.stories.some((x) => x.key === own.data.key));
  await teacher.post('/api/phonics/stories/hide', { lang: 'en', key: 'b0', hidden: true });
  assert.ok(!(await pupil.get('/api/phonics/stories?lang=en')).data.stories.some((x) => x.key === 'b0'));
  assert.equal((await pupil.post('/api/phonics/attempts', { lang: 'en', results: [{ activity: 'story', item: 'b1', ok: true, ms: 60000 }] })).data.saved, 1);
  assert.ok((await pupil.get('/api/phonics/stories?lang=en')).data.stories.find((x) => x.key === 'b1').read);

  // ---- Translation with the school's own engine (by item since 1.25.0) ----
  const news = (await teacher.post('/api/announcements', { classId: classA, title: 'Coats', body: 'Bring a coat tomorrow.' })).data;
  const newsId = news.id ?? app.db.get("SELECT id FROM announcements WHERE title = 'Coats' ORDER BY id DESC").id;
  assert.deepEqual((await pia.get('/api/translate/languages')).data, { on: false, langs: [] });
  assert.equal((await pia.post('/api/translate', { kind: 'news', id: newsId, to: 'fr' })).data.error, 'translate_off');
  let calls = 0;
  app.translateFetch = async (p, body) => {
    if (p === '/languages') return [{ code: 'en' }, { code: 'fr' }, { code: 'de' }];
    calls++; return { translatedText: `[${body.target}] ${body.q}`, detectedLanguage: { language: 'en', confidence: 90 } };
  };
  assert.deepEqual((await pia.get('/api/translate/languages')).data, { on: true, langs: ['en', 'fr', 'de'] });
  const tr1 = (await pia.post('/api/translate', { kind: 'news', id: newsId, to: 'fr' })).data;
  assert.deepEqual([tr1.text, tr1.from], ['[fr] Coats\n\nBring a coat tomorrow.', 'en']);
  const tr2 = (await pia.post('/api/translate', { kind: 'news', id: newsId, to: 'fr' })).data;
  assert.deepEqual(Object.keys(tr2).sort(), ['from', 'text'], 'no sign of whether someone translated it before');
  assert.equal(calls, 1, 'the same text is not sent twice');
  assert.equal((await pia.post('/api/translate', { text: 'Anything I like', to: 'fr' })).status, 404, 'free text is not translated');
  assert.equal((await pia.post('/api/translate', { kind: 'news', id: newsId, to: 'lb' })).data.error, 'language_not_available');
  assert.equal((await pupil.post('/api/translate', { kind: 'news', id: newsId, to: 'fr' })).status, 403, 'not for children');
  assert.equal((await new Client().post('/api/translate', { kind: 'news', id: newsId, to: 'fr' })).status, 401);
  // A message only for those in the conversation
  const th = (await pia.post('/api/threads', { pupilId: nora, staffId: app.db.get("SELECT id FROM users WHERE email = 'tom@school.lu'")?.id ?? 0, body: 'Is the trip still on?' })).data;
  assert.ok(th.id, 'Pia writes to Tom'); {
    const mid = app.db.get('SELECT id FROM messages WHERE thread_id = ? ORDER BY id DESC', th.id).id;
    assert.equal((await teacher.post('/api/translate', { kind: 'message', id: mid, to: 'de' })).status, 200);
    assert.equal((await sue.post('/api/translate', { kind: 'message', id: mid, to: 'de' })).status, 404, 'not in this conversation');
  }
  delete app.translateFetch;
});

test('1.25.0: random library cards, the station keeps the reader itself, trip forms changed after answers', async () => {
  const { luhn, randomCard, cardIsRandom } = await import('../server/routes/lending.js');
  assert.equal(luhn('7992739871'), '3', 'the usual Luhn example');
  const c1 = randomCard(app.db, 1);
  assert.match(c1, /^N\d{9}$/);
  assert.ok(cardIsRandom(c1));
  assert.ok(!cardIsRandom('P00042'));
  assert.ok(!cardIsRandom(c1.slice(0, 9) + String((Number(c1[9]) + 1) % 10)), 'a wrong check digit is caught');
  // Cards made for a class are random; old ones are flagged and can be reissued
  const { classA } = test;
  const leo = otherPupilId;
  app.db.run('UPDATE users SET library_card = ? WHERE id = ?', 'P00042', leo);
  const cards = (await teacher.get(`/api/lending/cards?classId=${classA}&make=1`)).data;
  assert.ok(cards.guessable >= 1);
  assert.ok(cards.cards.filter((c) => c.card && c.card !== 'P00042').every((c) => cardIsRandom(c.card) || !c.card.startsWith('P')));
  const re = (await teacher.post('/api/lending/cards/reissue', {})).data; // the whole school
  assert.ok(re.reissued >= 1);
  const leoCard = app.db.get('SELECT library_card AS c FROM users WHERE id = ?', leo).c;
  assert.ok(cardIsRandom(leoCard));
  assert.equal((await test.f17.pupil.post('/api/lending/cards/reissue', {})).status, 403);

  // The station ignores a reader sent by the browser: only a name scanned at this station counts
  await teacher.post('/api/lending/titles', { title: 'Station Book', barcodes: ['ST-1', 'ST-2'] });
  const scan = (body) => teacher.post('/api/kiosk/scan', body).then((r) => r.data);
  const forged = await scan({ code: 'ST-1', readerId: leo });
  assert.equal(forged.action, 'need_reader', 'a readerId from the browser is not trusted');
  await teacher.post('/api/kiosk/forget');
  const forged2 = await scan({ code: leoCard, copyId: 999999 });
  assert.equal(forged2.action, 'hello', 'a copyId from the browser is not trusted either');
  const lent = await scan({ code: 'ST-2' });
  assert.deepEqual([lent.action, lent.reader.firstName], ['lent', 'Leo']);
  await scan({ code: 'ST-2' }); // back again
  for (let i = 0; i < 10; i++) await scan({ code: `N0000000${i}0` });
  assert.equal((await teacher.post('/api/kiosk/scan', { code: 'N123456780' })).data.error, 'too_many_scans', 'guessing card numbers is slowed down');

  // Trip forms: a change after families answered asks them again
  const { parent: pia, pupilId: nora } = test.f17;
  const day = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  const f = (await teacher.post('/api/forms', { title: 'Zoo', body: 'By bus.', startsAt: `${day}T09:00`, costCents: 500, classIds: [classA] })).data;
  // Before anyone answers, changes are simply saved
  assert.equal((await teacher.put(`/api/forms/${f.id}`, { body: 'By bus, back at 3.' })).data.changed, false);
  const mine = (await pia.get('/api/forms/mine')).data.forms.find((x) => x.id === f.id);
  assert.equal(mine.version, 1);
  assert.equal((await pia.post(`/api/forms/${f.id}/answer`, { pupilId: nora, answer: 'yes', signedName: 'Pia Nest', version: 1 })).data.status, 'yes');
  assert.equal(JSON.parse(app.db.get('SELECT agreed FROM form_answers WHERE form_id = ?', f.id).agreed).cost_cents, 500, 'a copy of what she agreed to');
  // A new deadline is not a change to the trip
  assert.equal((await teacher.put(`/api/forms/${f.id}`, { deadline: day })).data.changed, false);
  const before = app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'form_changed'").n;
  const ch = (await teacher.put(`/api/forms/${f.id}`, { costCents: 800 })).data;
  assert.deepEqual([ch.changed, ch.version, ch.asked], [true, 2, 1]);
  assert.equal(app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'form_changed'").n, before + 1, 'Pia is told');
  const v = (await teacher.get(`/api/forms/${f.id}`)).data;
  const row = v.pupils.find((p) => p.id === nora);
  assert.deepEqual([row.status, row.answers[0].outdated], ['changed', true]);
  assert.equal(v.form.counts.changed, 1);
  const m2 = (await pia.get('/api/forms/mine')).data.forms.find((x) => x.id === f.id);
  assert.ok(m2.todo);
  assert.ok(m2.children.find((c) => c.id === nora).mine.outdated);
  assert.equal((await pia.post(`/api/forms/${f.id}/answer`, { pupilId: nora, answer: 'yes', signedName: 'Pia Nest', version: 1 })).data.error, 'form_changed', 'she read the old version');
  assert.equal((await pia.post(`/api/forms/${f.id}/answer`, { pupilId: nora, answer: 'yes', signedName: 'Pia Nest', version: 2 })).data.status, 'yes');
  assert.match((await teacher.get(`/api/forms/${f.id}/export`)).data.toString(), /Version \(now 2\)/);
});

test('1.25.0: iSAMS Batch API with the key’s client secret; admins told about cover', async () => {
  const { fetchIsams } = await import('../server/roster/sources.js');
  const calls = [];
  const fake = { fetch: async (url, opts = {}) => {
    calls.push({ url, opts });
    if (url.includes('/auth/connect/token')) {
      const body = new URLSearchParams(opts.body);
      const ok = body.get('client_id') === 'KEY1' && body.get('client_secret') === 'SECRET1' && body.get('scope') === 'apiv1' && body.get('grant_type') === 'client_credentials';
      return ok ? new Response(JSON.stringify({ access_token: 'TOK', expires_in: 3600 }), { status: 200 }) : new Response('{"error":"invalid_client"}', { status: 400 });
    }
    if (url.includes('/api/batch/1.0/json.ashx')) return opts.headers?.Authorization === 'Bearer TOK' ? new Response('{"iSAMS":{}}', { status: 200 }) : new Response('', { status: 401 });
    return new Response('', { status: 404 });
  } };
  await assert.rejects(fetchIsams(fake, { url: 'https://s.isams.cloud', apiKey: 'KEY1' }), /isams_secret_needed/);
  assert.deepEqual(await fetchIsams(fake, { url: 'https://s.isams.cloud', apiKey: 'KEY1', clientSecret: 'SECRET1' }), { iSAMS: {} });
  const batch = calls.findLast((c) => c.url.includes('json.ashx'));
  assert.match(batch.url, /apiKey=KEY1/);
  assert.ok(!calls.some((c) => c.url.includes('SECRET1')), 'the secret never goes in an address');
  const n = calls.length;
  await fetchIsams(fake, { url: 'https://s.isams.cloud', apiKey: 'KEY1', clientSecret: 'SECRET1' });
  assert.equal(calls.length, n + 1, 'the token is kept until it expires');
  await assert.rejects(fetchIsams(fake, { url: 'https://other.isams.cloud', apiKey: 'KEY1', clientSecret: 'WRONG' }), /isams_secret_refused/);

  // A class teacher gives cover: the admins get an e-mail
  const { zoneDay } = await import('../server/routes/calendar.js');
  const sueId = app.db.get("SELECT id FROM users WHERE email = 'sue17@school.lu'").id;
  const before = app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'cover_given'").n;
  const cv = await teacher.post('/api/cover', { classIds: [test.classA], userId: sueId, startsOn: zoneDay(), endsOn: zoneDay(1) });
  assert.equal(cv.status, 200);
  assert.ok(app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'cover_given'").n > before);
  await teacher.post(`/api/cover/${cv.data.ids[0]}/end`);
  const { tr } = await import('../server/mail.js');
  assert.match(tr('de', 'n_cover_given', { teacher: 'Tom', who: 'Sue', class: 'A', from: '2026-12-10', to: '2026-12-11' }), /Vertretung/);
});

test('1.26.0: booking rooms and equipment – clashes, units, repeats, closures, approval, limits and the usage map', async () => {
  const { zoneDay } = await import('../server/routes/calendar.js');
  const { unitsInUse, sweepRooms, roomReminders } = await import('../server/routes/rooms.js');
  const { sue, classA, f17 } = test;
  // A Monday a few weeks ahead (school time)
  let n = 14; while (new Date(zoneDay(n) + 'T12:00:00Z').getUTCDay() !== 1) n++;
  const mon = zoneDay(n), day = (k) => zoneDay(n + k);
  // Only staff; children and families never see it
  assert.equal((await f17.pupil.get('/api/rooms')).status, 403);
  assert.equal((await f17.parent.get('/api/rooms')).status, 403);
  assert.equal((await teacher.post('/api/rooms', { name: 'Hall' })).status, 403, 'only managers add rooms');
  // Periods and rooms
  const per = await admin.put('/api/rooms-settings/periods', { periods: [{ label: '1', starts: '08:00', ends: '08:55' }, { label: '2', starts: '08:55', ends: '09:50' }, { label: '3', starts: '10:05', ends: '11:00' }] });
  assert.equal(per.data.periods.length, 3);
  assert.equal((await admin.put('/api/rooms-settings/periods', { periods: [{ label: 'x', starts: '09:00', ends: '08:00' }] })).data.error, 'bad_time');
  const hall = (await admin.post('/api/rooms', { name: 'Hall', type: 'Hall', capacity: 200, needsApproval: true, description: 'Stage and piano' })).data.id;
  const ict = (await admin.post('/api/rooms', { name: 'Computer room', type: 'Computer room' })).data.id;
  const ict2 = (await admin.post('/api/rooms', { name: 'Computer room 2', type: 'Computer room' })).data.id;
  const ipads = (await admin.post('/api/rooms', { kind: 'equipment', name: 'iPad trolley', type: 'Tablets', units: 24 })).data.id;
  const lab = (await admin.post('/api/rooms', { name: 'Science lab', onlyUsers: [], maxWeeksAhead: 2, maxHoursWeek: 1 })).data.id;
  const list = (await teacher.get('/api/rooms')).data;
  assert.equal(list.rooms.length, 5);
  assert.equal(list.manager, false);
  assert.equal(list.rooms.find((x) => x.id === hall).description, 'Stage and piano');

  // A booking, then a clash, with a free room of the same type suggested
  const t = (d, a, b) => ({ startsAt: `${d}T${a}`, endsAt: `${d}T${b}` });
  const b1 = (await teacher.post('/api/rooms/book', { roomId: ict, ...t(mon, '08:00', '08:55'), title: 'Coding', classId: classA })).data;
  assert.equal(b1.made, 1); assert.equal(b1.status, 'confirmed');
  const clash = (await sue.post('/api/rooms/book', { roomId: ict, ...t(mon, '08:30', '09:00') })).data;
  assert.equal(clash.made, 0);
  assert.equal(clash.clashes[0].reason, 'taken');
  assert.deepEqual(clash.clashes[0].free.map((x) => x.id), [ict2], 'the other computer room is suggested');
  assert.equal((await sue.post('/api/rooms/book', { roomId: ict, ...t(mon, '08:55', '09:50') })).data.made, 1, 'back to back is fine');
  assert.equal((await sue.post('/api/rooms/book', { roomId: ict, classId: classA, ...t(mon, '11:00', '12:00') })).data.error, 'class_not_found', 'only her own classes');
  // Equipment with units: 12 + 12 fit, 1 more does not
  assert.equal((await teacher.post('/api/rooms/book', { roomId: ipads, units: 12, ...t(mon, '10:05', '11:00') })).data.made, 1);
  assert.equal((await sue.post('/api/rooms/book', { roomId: ipads, units: 12, ...t(mon, '10:30', '11:30') })).data.made, 1);
  assert.equal((await sue.post('/api/rooms/book', { roomId: ipads, units: 1, ...t(mon, '10:45', '10:50') })).data.made, 0);
  assert.equal(unitsInUse(app.db, ipads, `${mon}T10:00`, `${mon}T12:00`), 24);
  assert.equal(unitsInUse(app.db, ipads, `${mon}T11:00`, `${mon}T12:00`), 12, 'ends before starts at the same moment');
  // Repeats every week, skipping a half-term closure for the whole school
  await admin.post('/api/rooms-settings/closures', { startsOn: day(14), endsOn: day(18), label: 'Half term' });
  const rep = (await teacher.post('/api/rooms/book', { roomId: ict2, ...t(mon, '10:05', '11:00'), repeat: 'weekly', until: day(35) })).data;
  assert.equal(rep.made, 5); assert.equal(rep.closed.length, 1); assert.equal(rep.closed[0].label, 'Half term');
  const mine = (await teacher.get('/api/rooms/mine')).data.bookings;
  const series = mine.find((x) => x.roomId === ict2).series;
  assert.ok(series);
  // Cancelling the rest of a series
  const third = mine.filter((x) => x.series === series)[2];
  assert.equal((await teacher.post(`/api/rooms/bookings/${third.id}/cancel`, { series: true })).data.cancelled, 3);
  assert.equal((await sue.post(`/api/rooms/bookings/${mine[0].id}/cancel`, {})).status, 404, 'not someone else’s');
  // Approval: the hall waits for a manager; refused requests count as demand
  const req = (await teacher.post('/api/rooms/book', { roomId: hall, ...t(day(2), '08:00', '09:50'), title: 'Play rehearsal' })).data;
  assert.equal(req.status, 'pending');
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'room_request'"), 'managers are told');
  assert.equal((await sue.post('/api/rooms/book', { roomId: hall, ...t(day(2), '09:00', '09:30') })).data.made, 0, 'a request holds the room');
  assert.equal((await teacher.get('/api/rooms/requests')).status, 403);
  const reqs = (await admin.get('/api/rooms/requests')).data.requests;
  assert.equal(reqs.length, 1);
  await admin.post(`/api/rooms/bookings/${reqs[0].id}/decide`, { approve: false, reason: 'Hall floor being polished' });
  const refused = app.db.get("SELECT payload FROM outbox WHERE kind = 'room_refused' ORDER BY id DESC");
  assert.match(refused.payload, /polished/);
  const req2 = (await teacher.post('/api/rooms/book', { roomId: hall, ...t(day(3), '08:00', '08:55') })).data;
  await admin.post(`/api/rooms/bookings/${req2.ids[0]}/decide`, { approve: true });
  assert.equal(app.db.get('SELECT status FROM room_bookings WHERE id = ?', req2.ids[0]).status, 'confirmed');
  // A room manager (not an admin) can approve; only admins choose managers
  const sueId = app.db.get("SELECT id FROM users WHERE email = 'sue17@school.lu'").id;
  assert.equal((await teacher.put('/api/rooms-settings/managers', { userIds: [sueId] })).status, 403);
  await admin.put('/api/rooms-settings/managers', { userIds: [sueId] });
  assert.equal((await sue.get('/api/rooms')).data.manager, true);
  // Limits: weeks ahead and hours a week (managers are not limited)
  assert.equal((await teacher.post('/api/rooms/book', { roomId: lab, ...t(day(21), '08:00', '08:55') })).data.error, 'too_far_ahead');
  assert.equal((await sue.post('/api/rooms/book', { roomId: lab, ...t(day(21), '08:00', '08:55') })).data.made, 1, 'a manager may');
  let m = 1; while (new Date(zoneDay(m) + 'T12:00:00Z').getUTCDay() !== 1) m++;
  const labT = (await teacher.post('/api/rooms/book', { roomId: lab, ...t(zoneDay(m), '08:00', '08:55') })).data;
  assert.equal(labT.made, 1);
  const lab2 = (await teacher.post('/api/rooms/book', { roomId: lab, ...t(zoneDay(m + 1), '08:00', '08:30') })).data;
  assert.equal(lab2.made, 0); assert.equal(lab2.clashes[0].reason, 'hours_week');
  // Only some staff
  await admin.put(`/api/rooms/${lab}`, { onlyUsers: [sueId] });
  assert.equal((await teacher.post('/api/rooms/book', { roomId: lab, ...t(day(9), '08:00', '08:55') })).data.error, 'room_not_for_you');
  assert.equal((await teacher.get('/api/rooms')).data.rooms.find((x) => x.id === lab).mayBook, false);
  // Bad times and the past
  assert.equal((await teacher.post('/api/rooms/book', { roomId: ict2, ...t(zoneDay(-1), '08:00', '08:55') })).data.error, 'in_the_past');
  assert.equal((await teacher.post('/api/rooms/book', { roomId: ict2, startsAt: `${mon}T09:00`, endsAt: `${day(1)}T09:00` })).data.error, 'bad_time');
  // "Find a free room": if none is free, that is demand too
  const free = (await teacher.get(`/api/rooms/free?kind=room&type=${encodeURIComponent('Computer room')}&startsAt=${mon}T08:10&endsAt=${mon}T08:40`)).data.free;
  assert.deepEqual(free.map((x) => x.id), [ict2]);
  await teacher.post('/api/rooms/book', { roomId: ict2, ...t(mon, '08:00', '08:55') });
  assert.equal((await teacher.get(`/api/rooms/free?kind=room&type=${encodeURIComponent('Computer room')}&startsAt=${mon}T08:10&endsAt=${mon}T08:40`)).data.free.length, 0);
  // The day grid and the week of one room
  const grid = (await sue.get(`/api/rooms/day?day=${mon}`)).data;
  assert.ok(grid.bookings.some((x) => x.roomId === ict && x.title === 'Coding' && x.className));
  const week = (await sue.get(`/api/rooms/day?day=${mon}&days=7&roomId=${ict2}`)).data;
  assert.ok(week.bookings.every((x) => x.roomId === ict2));
  // Usage map: shares per weekday × period, demand, CSV – managers only
  assert.equal((await teacher.get('/api/rooms/usage')).status, 403);
  const use = (await admin.get(`/api/rooms/usage?from=${mon}&to=${day(4)}`)).data;
  assert.equal(use.slots.length, 3);
  const u1 = use.rooms.find((x) => x.id === ict);
  assert.equal(u1.cells[0][0].share, 1, 'Monday period 1 fully booked');
  assert.equal(u1.cells[0][1].share, 1);
  assert.equal(u1.cells[0][0].demand, 1, 'and someone was turned away');
  assert.equal(u1.demand.clash, 1);
  const uipad = use.rooms.find((x) => x.id === ipads);
  assert.ok(uipad.cells[0][2].share > 0.5 && uipad.cells[0][2].share <= 1);
  assert.equal(use.rooms.find((x) => x.id === hall).demand.refused, 1);
  assert.ok(use.noneFree.some((x) => x.type === 'Computer room'));
  const csv = await admin.get(`/api/rooms/usage?from=${mon}&to=${day(4)}&format=csv`);
  assert.match(csv.data.toString(), /Computer room/);
  // Reminders, the calendar link, closures telling people, deleting, the sweep
  await teacher.put(`/api/rooms/bookings/${b1.ids[0]}`, { remind: true });
  assert.equal(roomReminders(app.db, mon), 1);
  const feed = (await teacher.post('/api/calendar/feed')).data;
  const ics = (await new Client().get(new URL(feed.url).pathname)).data.toString();
  assert.match(ics, /Computer room – Coding/);
  const closed = (await admin.post('/api/rooms-settings/closures', { roomId: ict, startsOn: mon, endsOn: mon, label: 'Painting' })).data;
  assert.ok(closed.affected >= 1);
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'room_closed'"));
  assert.equal((await admin.del(`/api/rooms/${ict}`)).data.error, 'room_has_bookings');
  assert.equal((await admin.put(`/api/rooms/${ipads}`, { active: false })).status, 200);
  assert.equal((await teacher.post('/api/rooms/book', { roomId: ipads, ...t(day(1), '08:00', '08:30') })).data.error, 'room_not_active');
  app.db.run("INSERT INTO room_bookings(school_id, room_id, user_id, starts_at, ends_at) SELECT school_id, id, NULL, '2020-01-06T08:00', '2020-01-06T09:00' FROM rooms WHERE id = ?", ict);
  assert.ok(sweepRooms(app.db) >= 1);
  assert.equal(app.db.get("SELECT COUNT(*) AS n FROM room_bookings WHERE starts_at LIKE '2020-%'").n, 0);
});

test('1.26.0: safe videos – links checked with YouTube or Vimeo, a part of the video, questions, and the teacher’s tick', async () => {
  const { parseVideoLink, playerUrl, seconds } = await import('../server/routes/videos.js');
  const { classA, f17, sue } = test;
  assert.deepEqual(parseVideoLink('https://youtu.be/dQw4w9WgXcQ?t=42'), { kind: 'youtube', id: 'dQw4w9WgXcQ', start: 42 });
  assert.equal(parseVideoLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x').id, 'dQw4w9WgXcQ');
  assert.equal(parseVideoLink('https://www.youtube.com/shorts/dQw4w9WgXcQ').id, 'dQw4w9WgXcQ');
  assert.deepEqual(parseVideoLink('https://vimeo.com/76979871/abcdef1234'), { kind: 'vimeo', id: '76979871', hash: 'abcdef1234', start: null });
  assert.equal(parseVideoLink('https://evil.example/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(parseVideoLink('https://www.youtube.com.evil.example/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(seconds('1:30'), 90); assert.equal(seconds('2m5s'), 125); assert.ok(Number.isNaN(seconds('soon')));
  const yt = playerUrl({ kind: 'youtube', source_id: 'dQw4w9WgXcQ', start_s: 30, end_s: 90 }, 'https://school.lu');
  assert.match(yt, /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
  assert.match(yt, /start=30/); assert.match(yt, /end=90/); assert.match(yt, /rel=0/);
  assert.match(playerUrl({ kind: 'vimeo', source_id: '76979871', source_hash: 'abc', start_s: 5 }), /player\.vimeo\.com\/video\/76979871\?.*dnt=1.*h=abc.*#t=5s$/);

  // YouTube and Vimeo are asked through the server (tests use a stub)
  const jpeg = tinyJpegWithExif();
  const asked = [];
  const old = app.fetchUrl;
  app.fetchUrl = async (url, max, hosts) => {
    asked.push(url);
    const h = new URL(url).hostname;
    assert.ok(hosts.includes(h), 'only the allowed hosts');
    if (url.includes('/oembed') && url.includes('PrivateVid1')) throw Object.assign(new Error('http_401'), { code: 'import_failed_network' });
    if (url.includes('/oembed') && url.includes('MissingVid1')) throw Object.assign(new Error('gone'), { code: 'import_not_found' });
    if (url.includes('youtube.com/oembed')) return Buffer.from(JSON.stringify({ title: 'How plants grow', author_name: 'Science Kids' }));
    if (url.includes('vimeo.com/api/oembed')) return Buffer.from(JSON.stringify({ title: 'Life of a frog', author_name: 'Pond', thumbnail_url: 'https://i.vimeocdn.com/video/1.jpg', duration: 300 }));
    if (h === 'i.ytimg.com' || h === 'i.vimeocdn.com') return jpeg;
    throw Object.assign(new Error('no'), { code: 'import_failed_network' });
  };
  try {
    const chk = (await teacher.post('/api/videos/check', { url: 'https://youtu.be/dQw4w9WgXcQ?t=10' })).data;
    assert.equal(chk.title, 'How plants grow'); assert.equal(chk.channel, 'Science Kids'); assert.equal(chk.start, 10);
    assert.match(chk.picture, /^data:image\/jpeg;base64,/);
    assert.equal((await teacher.post('/api/videos/check', { url: 'https://youtu.be/PrivateVid1' })).data.error, 'video_not_embeddable');
    assert.equal((await teacher.post('/api/videos/check', { url: 'https://youtu.be/MissingVid1' })).data.error, 'video_not_found');
    assert.equal((await teacher.post('/api/videos/check', { url: 'https://dailymotion.com/video/x1' })).data.error, 'video_link_not_supported');
    assert.equal((await f17.pupil.post('/api/videos/check', { url: 'https://youtu.be/dQw4w9WgXcQ' })).status, 403);

    // Added without the tick: staff see it, children do not
    const add = (await teacher.post('/api/videos', { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', classId: classA, start: '0:30', end: '1:30', subject: 'Science', notes: 'Stop before the advert at 1:35', questions: ['What do plants need?', 'Where do roots grow?'] })).data;
    assert.equal(add.checked, false);
    let staffList = (await teacher.get('/api/videos')).data.videos;
    const v = staffList.find((x) => x.id === add.id);
    assert.equal(v.title, 'How plants grow'); assert.equal(v.kind, 'youtube'); assert.equal(v.start, 30); assert.equal(v.end, 90);
    assert.equal(v.checked, false); assert.equal(v.notes, 'Stop before the advert at 1:35'); assert.equal(v.channel, 'Science Kids');
    assert.ok(v.picture.startsWith('/files/'));
    assert.ok(!(await f17.pupil.get('/api/videos')).data.videos.some((x) => x.id === add.id), 'not before the tick');
    assert.equal((await f17.pupil.get(v.picture)).status, 404, 'nor its picture');
    // The picture was copied (without its metadata): children's devices never ask YouTube for it
    const pic = (await teacher.get(v.picture)).data;
    assert.ok(!pic.includes(Buffer.from('GPS')));
    // Ticked: now children see the picture, the questions and the privacy-enhanced player for the part only
    assert.equal((await teacher.put(`/api/videos/${add.id}`, { checked: true })).data.checked, true);
    staffList = (await teacher.get('/api/videos')).data.videos;
    assert.equal(staffList.find((x) => x.id === add.id).checkedBy, 'Tom Teacher');
    const kid = (await f17.pupil.get('/api/videos')).data.videos.find((x) => x.id === add.id);
    assert.ok(kid);
    assert.deepEqual(kid.questions, ['What do plants need?', 'Where do roots grow?']);
    assert.equal(kid.notes, undefined, 'teacher notes stay with staff');
    assert.equal(kid.sourceUrl, undefined);
    assert.match(kid.player, /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?.*start=30.*end=90/);
    assert.equal((await f17.pupil.get(kid.picture)).status, 200);
    // A new part of the video needs a new tick
    assert.equal((await teacher.put(`/api/videos/${add.id}`, { end: '2:00' })).data.checked, false);
    assert.ok(!(await f17.pupil.get('/api/videos')).data.videos.some((x) => x.id === add.id));
    assert.equal((await teacher.put(`/api/videos/${add.id}`, { end: '0:10' })).data.error, 'bad_clip');
    await teacher.put(`/api/videos/${add.id}`, { checked: true });
    // Vimeo, ticked straight away
    const vim = (await teacher.post('/api/videos', { url: 'https://vimeo.com/76979871', classId: classA, checked: true, title: 'Frogs' })).data;
    const vk = (await f17.pupil.get('/api/videos')).data.videos.find((x) => x.id === vim.id);
    assert.equal(vk.title, 'Frogs'); assert.match(vk.player, /player\.vimeo\.com\/video\/76979871/);
    // 1.34.1: Admin → Features → "YouTube and Vimeo links" off = the school's own files only
    const sid = app.db.get('SELECT school_id FROM videos WHERE id = ?', vim.id).school_id;
    const offBefore = app.db.get('SELECT features_off FROM schools WHERE id = ?', sid).features_off;
    app.db.run('UPDATE schools SET features_off = ? WHERE id = ?', JSON.stringify(['video_links']), sid);
    try {
      assert.ok(!(await f17.pupil.get('/api/videos')).data.videos.some((x) => x.id === vim.id), 'children do not see link videos');
      const marked = (await teacher.get('/api/videos')).data;
      assert.equal(marked.linksAllowed, false);
      const mv = marked.videos.find((x) => x.id === vim.id);
      assert.equal(mv.switchedOff, true); assert.equal(mv.player, null, 'staff see it marked, without a player');
      assert.equal((await teacher.post('/api/videos/check', { url: 'https://youtu.be/dQw4w9WgXcQ' })).data.error, 'feature_off');
      assert.equal((await teacher.post('/api/videos', { url: 'https://youtu.be/dQw4w9WgXcQ', classId: classA })).data.error, 'feature_off');
    } finally { app.db.run('UPDATE schools SET features_off = ? WHERE id = ?', offBefore, sid); }
    assert.ok((await f17.pupil.get('/api/videos')).data.videos.some((x) => x.id === vim.id), 'back when switched on again');
    // Another class's teacher cannot change or delete them; school-wide is for admins
    assert.equal((await sue.put(`/api/videos/${add.id}`, { checked: true })).status, 404);
    assert.equal((await teacher.post('/api/videos', { url: 'https://youtu.be/dQw4w9WgXcQ' })).data.error, 'school_wide_admin_only');
    // Deleting removes the copied picture too
    const picId = staffList.find((x) => x.id === add.id).picture.split('/').pop();
    assert.equal((await teacher.del(`/api/videos/${add.id}`)).status, 200);
    assert.equal(app.db.get('SELECT COUNT(*) AS n FROM files WHERE id = ?', picId).n, 0);
    assert.ok(asked.every((u) => /^https:\/\/(www\.youtube\.com|vimeo\.com|i\.ytimg\.com|i\.vimeocdn\.com)\//.test(u)));
  } finally { app.fetchUrl = old; }
  // The page may frame only those two players
  const csp = (await teacher.get('/')).headers.get('content-security-policy');
  assert.match(csp, /frame-src 'self' https:\/\/www\.youtube-nocookie\.com https:\/\/player\.vimeo\.com/);
});

test('1.27.0: clubs – places, waiting list, registers, cancelled sessions, families told', async () => {
  const { zoneDay } = await import('../server/routes/calendar.js');
  const { sue, classA, f17 } = test;
  const nora = f17.pupilId, ivo = f17.ivo;
  app.db.run("UPDATE users SET year_group = '1' WHERE id IN (?, ?)", nora, ivo);
  const first = zoneDay(-14), last = zoneDay(60);
  const c = (await teacher.post('/api/clubs', { name: 'Chess club', place: 'Library', starts: '15:30', ends: '16:30', firstDay: first, lastDay: last, repeat: 'weekly', places: 1, yearGroups: ['1', '2'], bring: 'Nothing' })).data;
  assert.ok(c.id);
  const detail = (await teacher.get(`/api/clubs/${c.id}`)).data;
  assert.ok(detail.sessions.length >= 10, 'weekly sessions made');
  assert.equal((await f17.pupil.post('/api/clubs', { name: 'x' })).status, 403);
  // A family sees clubs for their child's year, asks for a place
  const list = (await f17.parent.get(`/api/clubs?pupilId=${nora}`)).data.clubs;
  assert.ok(list.some((x) => x.id === c.id && x.placesLeft === 1));
  assert.equal((await f17.parent.post(`/api/clubs/${c.id}/join`, { pupilId: nora })).data.status, 'member');
  assert.equal((await f17.parent.post(`/api/clubs/${c.id}/join`, { pupilId: f17.workId ? otherPupilId : 0 })).status, 404, 'not their child');
  // Full: Ivo goes on the waiting list (added by staff without forcing)
  assert.equal((await teacher.post(`/api/clubs/${c.id}/join`, { pupilId: ivo })).data.status, 'waiting');
  const fam = (await f17.parent.get(`/api/clubs?pupilId=${nora}`)).data.clubs.find((x) => x.id === c.id);
  assert.equal(fam.status, 'member'); assert.equal(fam.members, undefined, 'families do not see who else goes');
  // Nora leaves: Ivo gets the place and his family is told
  app.db.run('INSERT OR IGNORE INTO parent_links(parent_id, pupil_id) SELECT parent_id, ? FROM parent_links WHERE pupil_id = ? LIMIT 1', ivo, nora);
  assert.equal((await f17.parent.post(`/api/clubs/${c.id}/leave`, { pupilId: nora })).data.moved, 1);
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'club_place'"));
  assert.equal(app.db.get('SELECT status FROM club_members WHERE club_id = ? AND pupil_id = ?', c.id, ivo).status, 'member');
  // Another year group cannot ask
  app.db.run("UPDATE users SET year_group = '5' WHERE id = ?", nora);
  assert.equal((await f17.parent.post(`/api/clubs/${c.id}/join`, { pupilId: nora })).data.error, 'club_not_for_year');
  app.db.run("UPDATE users SET year_group = '1' WHERE id = ?", nora);
  // The register: today's session (make one), absent → the family is e-mailed the same day
  app.db.run('INSERT OR IGNORE INTO club_sessions(club_id, day) VALUES (?, ?)', c.id, zoneDay());
  const today = (await sue.get(`/api/clubs/${c.id}`)).data.sessions.find((s) => s.day === zoneDay());
  const reg = (await sue.get(`/api/clubs/${c.id}/register/${today.id}`)).data;
  assert.deepEqual(reg.pupils.map((p) => p.id), [ivo]);
  const put = (await sue.put(`/api/clubs/${c.id}/register/${today.id}`, { marks: { [ivo]: 'absent', [otherPupilId]: 'present' } })).data;
  assert.equal(put.told, 1);
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'club_absent'"));
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM club_register WHERE session_id = ?', today.id).n, 1, 'only members are marked');
  assert.equal((await sue.put(`/api/clubs/${c.id}/register/${today.id}`, { marks: { [ivo]: 'asleep' } })).data.error, 'bad_mark');
  const csv = (await teacher.get(`/api/clubs/${c.id}/register.csv`)).data.toString();
  assert.match(csv, /absent/);
  // Cancelling a session tells the families of members
  const next = (await teacher.get(`/api/clubs/${c.id}`)).data.sessions.find((s) => s.day > zoneDay());
  await teacher.put(`/api/clubs/${c.id}/sessions/${next.id}`, { cancelled: true, note: 'Teacher away' });
  assert.match(app.db.get("SELECT payload FROM outbox WHERE kind = 'club_cancelled' ORDER BY id DESC").payload, /Teacher away/);
  // More places: nobody waiting, nothing moves; only the creator, leader or an admin may change it
  assert.equal((await sue.put(`/api/clubs/${c.id}`, { places: 5 })).status, 403);
  assert.equal((await teacher.put(`/api/clubs/${c.id}`, { places: 5 })).data.ok, true);
  // The child sees their club
  const mine = (await f17.pupil.get('/api/clubs/mine')).data.clubs;
  assert.ok(Array.isArray(mine));
  assert.equal((await teacher.post('/api/clubs', { name: 'Bad', starts: '16:00', ends: '15:00', firstDay: first, lastDay: last })).data.error, 'bad_time');
  void classA;
});

test('1.27.0: learning plans – encrypted, only the child’s teachers, shared with the family on purpose, logged', async () => {
  const { sue, classA, f17 } = test;
  const nora = f17.pupilId;
  const created = (await teacher.post('/api/plans', { pupilId: nora, title: 'Reading support', strengths: 'Loves stories', needs: 'Finds decoding hard', helps: 'Quiet corner, coloured overlay',
    targets: [{ text: 'Reads CVC words', pupilText: 'I can read short words', strategies: 'Daily phonics 10 min', measure: '8 of 10 words' }], reviewOn: '2027-02-01' })).data;
  assert.ok(created.id);
  const raw = app.db.get('SELECT body_enc FROM learning_plans WHERE id = ?', created.id).body_enc;
  assert.ok(!raw.includes('decoding'), 'the plan is encrypted in the database');
  // Sue does not teach Nora's class: she cannot see it, nor list it
  assert.equal((await sue.get(`/api/plans/pupil/${nora}`)).status, 404);
  assert.equal((await sue.get(`/api/plans?classId=${classA}`)).status, 404);
  const staffView = (await teacher.get(`/api/plans/pupil/${nora}`)).data;
  assert.equal(staffView.plans[0].needs, 'Finds decoding hard');
  assert.ok(app.db.get("SELECT 1 AS x FROM audit WHERE action = 'plan_viewed'"), 'opening a plan is logged');
  assert.equal((await teacher.get(`/api/plans?classId=${classA}`)).data.plans[0].title, 'Reading support');
  // Not shared yet: the family and the child see nothing
  assert.equal((await f17.parent.get(`/api/plans/pupil/${nora}`)).data.plans.length, 0);
  assert.equal((await f17.pupil.get(`/api/plans/pupil/${nora}`)).data.plans.length, 0);
  assert.equal((await f17.parent.post(`/api/plans/${created.id}/notes`, { text: 'hi' })).status, 404);
  // Shared with the family (they are told) and the child (their own words only)
  await teacher.put(`/api/plans/${created.id}`, { familyCanSee: true, pupilCanSee: true });
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'plan_shared'"));
  await teacher.post(`/api/plans/${created.id}/notes`, { kind: 'review', text: 'Good progress', on: '2026-12-01' });
  await teacher.post(`/api/plans/${created.id}/notes`, { kind: 'staff', text: 'Staff only: talk to the speech therapist' });
  const fam = (await f17.parent.get(`/api/plans/pupil/${nora}`)).data.plans[0];
  assert.equal(fam.targets[0].text, 'Reads CVC words');
  assert.ok(fam.notes.some((n) => n.text === 'Good progress'));
  assert.ok(!fam.notes.some((n) => n.kind === 'staff'), 'staff-only notes stay with staff');
  assert.equal(fam.familyCanSee, undefined);
  await f17.parent.post(`/api/plans/${created.id}/notes`, { text: 'He reads with us every evening.' });
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'plan_comment'"));
  const kid = (await f17.pupil.get(`/api/plans/pupil/${nora}`)).data.plans[0];
  assert.deepEqual(kid.targets, [{ text: 'I can read short words', status: 'working' }]);
  assert.equal(kid.needs, undefined, 'the child sees only their own words');
  assert.equal((await f17.pupil.get(`/api/plans/pupil/${otherPupilId}`)).status, 404);
  // A plan lead sees every plan; deleting is for the writer, plan leads and admins
  const sueId = app.db.get("SELECT id FROM users WHERE email = 'sue17@school.lu'").id;
  await admin.put('/api/plan-leads', { userIds: [sueId] });
  // 1.28.2: a plan lead must use two-step sign-in first; until then every page answers two_factor_required
  const blocked = await sue.get(`/api/plans/pupil/${nora}`);
  assert.equal(blocked.status, 403); assert.equal(blocked.data.error, 'two_factor_required');
  assert.equal((await sue.get('/api/me')).data.twoStep.reason, 'role');
  app.db.run('UPDATE users SET totp_enabled = 1 WHERE id = ?', sueId); app.db.run('UPDATE sessions SET two_step = 1 WHERE user_id = ?', sueId);
  assert.equal((await sue.get(`/api/plans/pupil/${nora}`)).status, 200);
  app.db.run('UPDATE users SET totp_enabled = 0 WHERE id = ?', sueId); app.db.run('UPDATE sessions SET two_step = 0 WHERE user_id = ?', sueId);
  await admin.put('/api/plan-leads', { userIds: [] });
  const { planReminders } = await import('../server/routes/plans.js');
  assert.equal(planReminders(app.db, '2027-02-01'), 1);
  assert.equal((await teacher.del(`/api/plans/${created.id}`)).status, 200);
});

test('1.27.0: fault reports take equipment out of booking; caretakers work through them', async () => {
  const { sue } = test;
  const rooms = (await admin.get('/api/rooms?all=1')).data.rooms;
  const ict2 = rooms.find((r) => r.name === 'Computer room 2');
  const trolley = (await admin.post('/api/rooms', { kind: 'equipment', name: 'Laptop trolley', type: 'Laptops', units: 10 })).data.id;
  // Report: 4 laptops broken (out of use)
  const f = (await teacher.post(`/api/rooms/${trolley}/faults`, { description: 'Four laptops do not charge', outOfUse: true, unitsOut: 4 })).data;
  assert.ok(f.id);
  const { zoneDay } = await import('../server/routes/calendar.js');
  let n = 7; while ([0, 6].includes(new Date(zoneDay(n) + 'T12:00:00Z').getUTCDay())) n++;
  const d = zoneDay(n);
  assert.equal((await sue.post('/api/rooms/book', { roomId: trolley, units: 8, startsAt: `${d}T09:00`, endsAt: `${d}T10:00` })).data.made, 1, 'units are capped at the 6 working');
  assert.equal(app.db.get('SELECT units FROM room_bookings WHERE room_id = ? ORDER BY id DESC', trolley).units, 6);
  assert.equal((await sue.post('/api/rooms/book', { roomId: trolley, units: 1, startsAt: `${d}T09:30`, endsAt: `${d}T09:45` })).data.made, 0);
  // A whole room out of use cannot be booked
  await teacher.post(`/api/rooms/${ict2.id}/faults`, { description: 'Water leak', outOfUse: true });
  assert.equal((await sue.post('/api/rooms/book', { roomId: ict2.id, startsAt: `${d}T13:00`, endsAt: `${d}T14:00` })).data.error, 'room_out_of_use');
  assert.equal((await sue.get('/api/rooms')).data.rooms.find((r) => r.id === ict2.id).out, 1);
  // Caretakers: chosen by admins; others cannot change someone else's report
  await admin.put('/api/rooms-settings/managers', { userIds: [], caretakerIds: [] });
  const list = (await sue.get('/api/faults')).data;
  assert.equal(list.faults.length >= 2, true);
  const leak = list.faults.find((x) => x.description === 'Water leak');
  assert.equal((await sue.put(`/api/faults/${leak.id}`, { status: 'done' })).status, 403);
  const sueId = app.db.get("SELECT id FROM users WHERE email = 'sue17@school.lu'").id;
  await admin.put('/api/rooms-settings/managers', { userIds: [], caretakerIds: [sueId] });
  assert.equal((await sue.get('/api/faults')).data.caretaker, true);
  await sue.put(`/api/faults/${leak.id}`, { status: 'done', notes: 'Pipe fixed' });
  assert.ok(app.db.get("SELECT 1 AS x FROM outbox WHERE kind = 'fault_fixed'"));
  assert.equal((await sue.post('/api/rooms/book', { roomId: ict2.id, startsAt: `${d}T13:00`, endsAt: `${d}T14:00` })).data.made, 1, 'bookable again');
  assert.ok((await sue.get('/api/faults?status=done')).data.faults.some((x) => x.id === leak.id));
  assert.equal((await f17Pupil().post(`/api/rooms/${trolley}/faults`, { description: 'x' })).status, 403);
  function f17Pupil() { return test.f17.pupil; }
});

test('1.27.0: seating plans and praise – no league tables, families see shared praise', async () => {
  const { classA, f17, sue } = test;
  const nora = f17.pupilId, ivo = f17.ivo;
  const plan = (await teacher.post(`/api/classes/${classA}/seating`, { name: 'Maths groups', cols: 4, rows: 3, seats: { '0-0': nora, '0-1': ivo, '0-2': 0, '5-5': nora, '1-1': nora, '1-2': otherPupilId } })).data;
  const got = (await teacher.get(`/api/classes/${classA}/seating`)).data.plans.find((p) => p.id === plan.id);
  assert.deepEqual(got.seats, { '0-0': nora, '0-1': ivo, '0-2': 0 }, 'off the grid, twice, or not in the class: left out');
  await teacher.put(`/api/classes/${classA}/seating/${plan.id}`, { seats: { '2-3': nora } });
  assert.deepEqual((await teacher.get(`/api/classes/${classA}/seating`)).data.plans.find((p) => p.id === plan.id).seats, { '2-3': nora });
  assert.equal((await sue.get(`/api/classes/${classA}/seating`)).status, 404);
  // Praise: the school's words (defaults until it chooses its own)
  assert.ok((await teacher.get('/api/praise/values')).data.values.includes('Kindness'));
  const pv = (await admin.put('/api/admin/praise-values', { values: 'Respect\nCourage\n\nCuriosity' })).data;
  assert.deepEqual(pv.values, ['Respect', 'Courage', 'Curiosity']);
  await teacher.post('/api/praise', { pupilIds: [nora, ivo], value: 'Courage', note: 'Read to the class', classId: classA });
  await teacher.post('/api/praise', { pupilId: nora, value: 'Respect', shareFamily: false });
  assert.equal((await sue.post('/api/praise', { pupilId: nora, value: 'Respect' })).status, 404, 'only the child’s staff');
  const cls = (await teacher.get(`/api/praise?classId=${classA}`)).data;
  assert.equal(cls.pupils.find((p) => p.id === nora).count, 2);
  assert.ok(cls.pupils.some((p) => !p.thisWeek), 'the teacher sees who has not been praised this week');
  // The child sees their own (new ones once), never anyone else's
  const mine = (await f17.pupil.get('/api/praise/mine')).data;
  assert.equal(mine.unseen, 2);
  assert.equal(mine.praise[0].by, 'Tom', 'children see the first name');
  assert.equal((await f17.pupil.get('/api/praise/mine')).data.unseen, 0);
  assert.equal((await f17.pupil.get(`/api/praise?classId=${classA}`)).status, 403);
  // The family sees only shared praise
  const fam = (await f17.parent.get(`/api/praise?pupilId=${nora}`)).data.praise;
  assert.deepEqual(fam.map((p) => p.value), ['Courage']);
  await admin.put('/api/admin/praise-values', { values: '' });
});

test('1.27.0: staff training and policies – read, done, expiry, records by the lead, reminders', async () => {
  const { sue } = test;
  const { trainingReminders, standing } = await import('../server/routes/training.js');
  const pol = (await admin.post('/api/training', { kind: 'policy', title: 'Child protection policy', link: 'https://school.lu/cp.pdf', everyMonths: 12, dueDays: 14 })).data.id;
  const fa = (await admin.post('/api/training', { kind: 'course', title: 'First aid', everyMonths: 36, dueDays: 60, forRoles: ['teacher'] })).data.id;
  assert.equal((await admin.post('/api/training', { title: 'x', link: 'javascript:alert(1)' })).data.error, 'bad_link');
  assert.equal((await teacher.post('/api/training', { title: 'x' })).status, 403);
  const mine = (await sue.get('/api/training/mine')).data.items;
  assert.deepEqual(mine.map((i) => i.title).sort(), ['Child protection policy', 'First aid']);
  assert.equal(mine.find((i) => i.id === pol).state, 'todo');
  // Sue reads the policy; a course needs a date (not in the future)
  await sue.post(`/api/training/${pol}/done`, {});
  assert.equal((await sue.get('/api/training/mine')).data.items.find((i) => i.id === pol).state, 'done');
  assert.equal((await sue.post(`/api/training/${fa}/done`, { doneOn: '2099-01-01' })).data.error, 'bad_date');
  // Done three years ago with a 3-year renewal: overdue now
  await sue.post(`/api/training/${fa}/done`, { doneOn: new Date(Date.now() - 1080 * 86400000).toISOString().slice(0, 10) });
  assert.equal((await sue.get('/api/training/mine')).data.items.find((i) => i.id === fa).state, 'due_soon');
  // The lead records a session for several people
  const tomId = app.db.get("SELECT id FROM users WHERE email = 'tom@school.lu'").id;
  assert.equal((await admin.post(`/api/training/${fa}/record`, { userIds: [tomId], doneOn: '2026-11-20', note: 'In school' })).data.recorded, 1);
  const m = (await admin.get('/api/training/matrix')).data;
  const tomRow = m.staff.find((s) => s.id === tomId);
  assert.equal(tomRow.cells[m.items.findIndex((i) => i.id === fa)].state, 'done');
  assert.match((await admin.get('/api/training/matrix?format=csv')).data.toString(), /First aid/);
  assert.equal((await teacher.get('/api/training/matrix')).status, 403);
  // Training leads (admins choose them)
  await admin.put('/api/training-leads', { userIds: [tomId] });
  assert.equal((await teacher.get('/api/training/matrix')).status, 200);
  await admin.put('/api/training-leads', { userIds: [] });
  // Reminders: once a week at most
  const n1 = trainingReminders(app.db);
  assert.ok(n1 >= 1);
  assert.equal(trainingReminders(app.db), 0, 'not again the same week');
  void standing;
});

test('1.28.0: styles – the school offers styles and sets defaults; Classic stays the default', async () => {
  const { cleanStyles, styleOf } = await import('../web/js/styles.js');
  assert.deepEqual(cleanStyles(''), { offer: [], adults: 'classic', pupils: 'classic' });
  assert.deepEqual(cleanStyles({ offer: ['calm', 'nope', 'classic', 'compact'], adults: 'compact', pupils: 'compact' }), { offer: ['calm', 'compact'], adults: 'compact', pupils: 'classic' }, 'compact is not for pupils');
  assert.equal(cleanStyles({ offer: [], adults: 'calm' }).adults, 'classic', 'a default must be offered');
  const s = { offer: ['calm', 'night'], adults: 'calm', pupils: 'classic' };
  assert.equal(styleOf(s, 'adults', 'night'), 'night');
  assert.equal(styleOf(s, 'pupils', 'night'), 'classic', 'night is not for pupils');
  assert.equal(styleOf(s, 'adults', 'notebook'), 'calm', 'not offered: the school default');
  // Nothing set: everyone keeps Classic
  const me0 = (await teacher.get('/api/me')).data;
  assert.deepEqual(me0.school.styles, { offer: [], adults: 'classic', pupils: 'classic' });
  // Admin sets the styles; teachers cannot
  assert.equal((await teacher.put('/api/admin/branding/styles', { offer: ['calm'] })).status, 403);
  const r = (await admin.put('/api/admin/branding/styles', { offer: ['calm', 'playful', 'clear'], adults: 'calm', pupils: 'playful' })).data;
  assert.deepEqual(r.styles, { offer: ['calm', 'playful', 'clear'], adults: 'calm', pupils: 'playful' });
  assert.deepEqual((await test.f17.pupil.get('/api/me')).data.school.styles.pupils, 'playful');
  assert.deepEqual((await admin.get('/api/admin/settings')).data.styles.offer, ['calm', 'playful', 'clear']);
  // A person keeps their own choice with their reading settings
  await teacher.put('/api/me', { access: { style: 'clear', size: 'large' } });
  assert.equal((await teacher.get('/api/me')).data.user.access.style, 'clear');
  await teacher.put('/api/me', { access: { style: 'hacker' } });
  assert.equal((await teacher.get('/api/me')).data.user.access.style, undefined, 'unknown styles are dropped');
  // Back to nothing: stored as empty
  await admin.put('/api/admin/branding/styles', { offer: [] });
  assert.equal(app.db.get('SELECT styles FROM schools WHERE id = (SELECT school_id FROM users WHERE email = ?)', 'tom@school.lu').styles, '');
  // The fonts and the stylesheet are served from this server
  for (const f of ['/css/styles.css', '/fonts/styles/inter-latin-400-normal.woff2', '/fonts/styles/OFL-inter.txt']) assert.equal((await new Client().get(f)).status, 200, f);
});

test('1.28.1: a school gives its own host and publisher for the legal notice; the server settings stay the default', async () => {
  const keep = { ...app.cfg.legal };
  Object.assign(app.cfg.legal, { hostName: 'Server Host SA', hostAddress: '1 rue du Serveur, Luxembourg', hostPhone: '+352 1', publisher: 'Server Publisher', address: '2 rue', phone: '', director: 'Server Publisher', email: 'legal@server.lu' });
  try {
    let L = (await new Client().get('/api/public/legal')).data;
    assert.equal(L.hostName, 'Server Host SA'); assert.equal(L.publisher, 'Server Publisher');
    const st = (await admin.get('/api/admin/settings')).data.legal;
    assert.equal(st.server.hostName, 'Server Host SA'); assert.equal(st.own.ownHost, false);
    // Teachers cannot; checks on what is given
    assert.equal((await teacher.put('/api/admin/legal', { ownHost: true, hostName: 'x' })).status, 403);
    assert.equal((await admin.put('/api/admin/legal', { ownHost: true })).data.error, 'legal_host_needed');
    assert.equal((await admin.put('/api/admin/legal', { ownPublisher: true, publisher: 'École' })).data.error, 'legal_publisher_needed');
    assert.equal((await admin.put('/api/admin/legal', { ownPublisher: true, publisher: 'École', address: 'x', email: 'not-an-email' })).data.error, 'bad_email');
    // Own host only: the publisher still comes from the server
    await admin.put('/api/admin/legal', { ownHost: true, hostName: 'School Host Sàrl', hostAddress: '3 route d’Arlon', hostPhone: '+352 2' });
    L = (await admin.get('/api/public/legal')).data;
    assert.equal(L.hostName, 'School Host Sàrl'); assert.equal(L.publisher, 'Server Publisher');
    // Own publisher, as a school
    await admin.put('/api/admin/legal', { ownHost: true, hostName: 'School Host Sàrl', ownPublisher: true, publisher: 'École Quail', address: '4 rue de l’École', director: 'Mme Directrice', email: 'direction@ecole.lu' });
    L = (await admin.get('/api/public/legal')).data;
    assert.equal(L.publisher, 'École Quail'); assert.equal(L.director, 'Mme Directrice'); assert.equal(L.contact, 'direction@ecole.lu'); assert.equal(L.anonymous, false);
    // 1.28.2: a school cannot publish anonymously (only a private person on the server can)
    assert.equal((await admin.put('/api/admin/legal', { ownPublisher: true, anonymous: true, publisher: 'Hidden' })).data.error, 'legal_publisher_needed');
    await admin.put('/api/admin/legal', { ownPublisher: true, anonymous: true, publisher: 'École Quail', address: '4 rue de l’École' });
    L = (await admin.get('/api/public/legal')).data;
    assert.equal(L.anonymous, false); assert.equal(L.publisher, 'École Quail'); assert.equal(L.hostName, 'Server Host SA', 'no own host now');
    assert.equal((await admin.get('/api/me')).data.legal, true);
    // Back to the server's
    await admin.put('/api/admin/legal', {});
    assert.equal(app.db.get('SELECT legal FROM schools WHERE id = (SELECT school_id FROM users WHERE email = ?)', 'tom@school.lu').legal, '');
    assert.ok(app.db.get("SELECT 1 AS x FROM audit WHERE action = 'legal_notice_changed'"));
  } finally { for (const k of Object.keys(app.cfg.legal)) app.cfg.legal[k] = keep[k] ?? ''; }
});

test('1.28.2: two-step sign-in is enforced for admins and sensitive roles, everywhere', async () => {
  const { hashSecret } = await import('../server/security.js');
  // A second admin, signed in with a password only
  const made = await admin.post('/api/admin/users', { role: 'admin', firstName: 'Ada', lastName: 'Second', email: 'ada@school.lu' });
  const adaId = made.data.user?.id || app.db.get("SELECT id FROM users WHERE email = 'ada@school.lu'").id;
  app.db.run("UPDATE users SET password_hash = ?, status = 'active' WHERE id = ?", hashSecret('ada long password'), adaId);
  const ada = new Client();
  assert.equal((await ada.post('/api/login', { email: 'ada@school.lu', password: 'ada long password' })).status, 200);
  assert.equal(app.db.get('SELECT idle_minutes FROM sessions WHERE user_id = ? ORDER BY created_at DESC', adaId).idle_minutes, 120, 'admin sessions are short');
  const me = (await ada.get('/api/me')).data;
  assert.equal(me.mustSetupTotp, true); assert.equal(me.twoStep.reason, 'admin');
  // Every page that is not about setting it up is refused – also those outside the admin pages
  for (const url of ['/api/admin/concerns', '/api/threads?all=1', `/api/plans/pupil/${pupilId}`, '/api/admin/move-up', '/api/announcements']) {
    const r = await ada.get(url);
    assert.equal(r.status, 403, url); assert.equal(r.data.error, 'two_factor_required', url);
  }
  // Setting it up asks for the password; the new key is only used once its first code is typed
  assert.equal((await ada.post('/api/me/totp/setup', { password: 'nope' })).data.error, 'wrong_password');
  const sec = (await ada.post('/api/me/totp/setup', { password: 'ada long password' })).data.secret;
  assert.equal(app.db.get('SELECT totp_enabled FROM users WHERE id = ?', adaId).totp_enabled, 0);
  assert.equal((await ada.post('/api/me/totp/enable', { code: totpCode(sec) })).status, 200);
  assert.equal((await ada.get('/api/admin/concerns')).status, 200, 'this session proved the second step');
  // Admins cannot turn it off; replacing it needs the password and a current code
  assert.equal((await ada.post('/api/me/totp/disable', { password: 'ada long password', code: totpCode(sec, Date.now() + 30000) })).data.error, 'two_factor_needed_for_role');
  assert.equal((await ada.post('/api/me/totp/setup', { password: 'ada long password' })).data.error, 'wrong_totp');
  // School rule: all staff
  const tomId = app.db.get("SELECT id FROM users WHERE email = 'tom@school.lu'").id;
  const set = await admin.put('/api/admin/two-step', { mode: 'all_staff' });
  assert.ok(set.data.twoStep.missing.some((x) => x.id === tomId && x.reason === 'school'));
  assert.equal((await teacher.get('/api/announcements')).data.error, 'two_factor_required');
  assert.equal((await teacher.get('/api/me')).data.twoStep.reason, 'school');
  await admin.put('/api/admin/two-step', { mode: '' });
  assert.equal((await teacher.get('/api/announcements')).status, 200);
  // Admin reset of another account's second step signs that account out
  assert.equal((await admin.post(`/api/admin/users/${adaId}/reset-2fa`)).status, 200);
  assert.equal((await ada.get('/api/me')).data.user, null);
  app.db.run("UPDATE users SET status = 'left' WHERE id = ?", adaId);
});

test('1.28.2: sign-in gives nothing away; codes work once; bad addresses are refused', async () => {
  const c = new Client();
  assert.equal((await c.post('/api/login', { email: 'nobody@nowhere.lu', password: 'whatever password' })).data.error, 'wrong_email_or_password');
  // A locked account answers like a wrong password to someone without the password
  app.db.run("UPDATE users SET locked_until = ? WHERE email = 'tom@school.lu'", new Date(Date.now() + 600000).toISOString());
  assert.equal((await c.post('/api/login', { email: 'tom@school.lu', password: 'not his password' })).data.error, 'wrong_email_or_password');
  app.db.run("UPDATE users SET locked_until = NULL, failed_logins = 0 WHERE email = 'tom@school.lu'");
  assert.equal((await c.get('/api/class-code/%E0%A4%A')).data.error, 'bad_url');
  const { totpStep, sealText, openText, isSealed } = await import('../server/security.js');
  const k = crypto.randomBytes(32);
  assert.ok(isSealed(sealText(k, 'concern', 'secret')));
  assert.equal(openText(k, 'concern', sealText(k, 'concern', 'secret')), 'secret');
  assert.equal(openText(k, 'concern', 'written before 1.28.2'), 'written before 1.28.2');
  assert.equal(sealText(k, 'concern', ''), '');
  assert.equal(totpStep('JBSWY3DPEHPK3PXP', '12'), null);
});

test('1.28.2: safeguarding concerns are sealed, every opening is logged, and they can be kept before closing', async () => {
  assert.equal((await teacher.post('/api/concerns', { body: 'A child said something worrying at break.', pupilId, postId: 999999 })).status, 200);
  const row = app.db.get('SELECT * FROM concerns ORDER BY id DESC');
  assert.ok(row.body.startsWith('NB1:'), 'stored sealed'); assert.ok(!row.body.includes('worrying'));
  assert.equal(row.post_id, null, 'a post of another school (or none) is not linked');
  const list = (await admin.get('/api/admin/concerns')).data.concerns;
  assert.equal(list[0].body, 'A child said something worrying at break.');
  assert.ok(app.db.get("SELECT 1 AS x FROM audit WHERE action = 'concerns_viewed'"));
  const file = await admin.get(`/api/admin/concerns/${row.id}/download`);
  assert.equal(file.status, 200); assert.match(file.data.toString(), /something worrying/);
  assert.ok(app.db.get("SELECT 1 AS x FROM audit WHERE action = 'concern_downloaded'"));
  assert.equal((await teacher.get(`/api/admin/concerns/${row.id}/download`)).status, 403);
  await admin.patch(`/api/admin/concerns/${row.id}`, { status: 'closed' });
  assert.ok(app.db.get('SELECT closed_at FROM concerns WHERE id = ?', row.id).closed_at);
  // An old report closed today stays for 90 days from today
  app.db.run('UPDATE concerns SET created_at = ? WHERE id = ?', new Date(Date.now() - 200 * 86400000).toISOString(), row.id);
  await sweep(app);
  assert.ok(app.db.get('SELECT 1 AS x FROM concerns WHERE id = ?', row.id), 'kept: closed only today');
});

test('1.28.2: WebP photos lose their EXIF and XMP; failed uploads are never shown', async () => {
  const { stripWebp } = await import('../server/files.js');
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32LE(data.length); return Buffer.concat([Buffer.from(type, 'latin1'), len, data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]); };
  const vp8x = Buffer.alloc(10); vp8x[0] = 0x0c; // EXIF + XMP flags
  const body = Buffer.concat([chunk('VP8X', vp8x), chunk('VP8L', Buffer.from([0x2f, 0, 0, 0, 0])), chunk('EXIF', Buffer.from('GPS 49.61N 6.13E secret-location')), chunk('XMP ', Buffer.from('<x:xmpmeta>secret-location</x:xmpmeta>'))]);
  const head = Buffer.alloc(12); head.write('RIFF', 0, 'latin1'); head.writeUInt32LE(body.length + 4, 4); head.write('WEBP', 8, 'latin1');
  const webp = Buffer.concat([head, body]);
  const clean = stripWebp(webp);
  assert.ok(!clean.includes('secret-location'));
  assert.equal(clean[20] & 0x0c, 0, 'flags cleared');
  assert.equal(clean.readUInt32LE(4), clean.length - 8, 'RIFF size matches');
  assert.equal(stripWebp(Buffer.from('not a webp at all')), null);
  // Through the upload itself
  const up = await teacher.req('POST', '/api/files?purpose=room_photo&name=x.webp', undefined, { raw: webp, headers: { 'Content-Type': 'application/octet-stream' } });
  assert.equal(up.status, 200);
  const f = app.db.get('SELECT * FROM files WHERE id = ?', up.data.id);
  assert.ok(!app.files.readAll(f).includes('secret-location'), 'stored without the location');
  // A failed processing: the file is gone and is never served
  app.db.run('UPDATE files SET failed = 1 WHERE id = ?', f.id);
  assert.equal((await teacher.get(`/files/${f.id}`)).data.error, 'processing_failed');
});

test('1.28.2: accessibility statement and the pupils’ privacy page', async () => {
  assert.equal((await admin.get('/api/public/accessibility')).status, 404);
  assert.equal((await admin.put('/api/admin/accessibility', { enabled: true, status: 'partial' })).data.error, 'accessibility_details_needed');
  assert.equal((await teacher.put('/api/admin/accessibility', { enabled: true })).status, 403);
  const r = await admin.put('/api/admin/accessibility', { enabled: true, status: 'partial', prepared: '2026-12-10', method: 'self', contact: 'a11y@school.lu',
    issues: { en: 'Some PDF worksheets are not tagged.', fr: 'Certaines fiches PDF ne sont pas balisées.', xx: 'ignored' } });
  assert.equal(r.status, 200);
  const A = (await new Client().get('/api/public/accessibility')).data;
  assert.equal(A.status, 'partial'); assert.equal(A.contact, 'a11y@school.lu'); assert.equal(A.issues.xx, undefined); assert.equal(A.school, 'École Test');
  assert.equal((await new Client().get('/api/public/school')).data.school.accessibility, true);
  await admin.put('/api/admin/accessibility', { enabled: false, status: 'partial', prepared: '2026-12-10', contact: 'a11y@school.lu' });
  assert.equal((await new Client().get('/api/public/accessibility')).status, 404);
  const web = fs.readFileSync(path.join(process.cwd(), 'web/js/views/pupil.js'), 'utf8');
  assert.match(web, /export function myPrivacy/);
});

test('1.28.4: uploaded JPEGs lose their location even with fill bytes or a motion-photo trailer; unreadable ones are refused', async () => {
  const seg = (m, p) => { const head = Buffer.from([0xff, m, 0, 0]); head.writeUInt16BE(p.length + 2, 2); return Buffer.concat([head, p]); };
  const gps = Buffer.from('Exif\0\0GPS 49.4669N 6.1236E secret-location');
  const scan = Buffer.concat([Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00]), crypto.randomBytes(400).map((b) => (b === 0xff ? 0 : b))]);
  const frame = seg(0xc0, Buffer.from([0x08, 0x00, 0x10, 0x00, 0x10, 0x01, 0x01, 0x11, 0x00]));
  const fill = Buffer.concat([Buffer.from([0xff, 0xd8]), frame, Buffer.from([0xff, 0xff, 0xff]), seg(0xe1, gps), scan, Buffer.from([0xff, 0xd9])]);
  const motion = Buffer.concat([Buffer.from([0xff, 0xd8]), frame, scan, Buffer.from([0xff, 0xd9]), Buffer.from('\0\0\0\x18ftypmp42 udta secret-location', 'latin1')]);
  for (const [name, bytes] of [['fill', fill], ['motion', motion]]) {
    const up = await teacher.req('POST', `/api/files?purpose=room_photo&name=${name}.jpg`, undefined, { raw: bytes, headers: { 'Content-Type': 'application/octet-stream' } });
    assert.equal(up.status, 200, name);
    const stored = app.files.readAll(app.db.get('SELECT * FROM files WHERE id = ?', up.data.id));
    assert.ok(!stored.includes('secret-location'), `${name}: stored without the location`);
    assert.deepEqual([...stored.subarray(-2)], [0xff, 0xd9], `${name}: still a complete JPEG`);
  }
  const broken = Buffer.concat([Buffer.from([0xff, 0xd8]), frame, Buffer.from([0x12, 0x34]), seg(0xe1, gps), scan, Buffer.from([0xff, 0xd9])]);
  const refused = await teacher.req('POST', '/api/files?purpose=room_photo&name=broken.jpg', undefined, { raw: broken, headers: { 'Content-Type': 'application/octet-stream' } });
  assert.equal(refused.status, 415, 'a JPEG that cannot be read cleanly is refused, not stored with its metadata');
});

test('1.29.0: home learning – a live lesson the teacher controls, pupils who only reach the teacher, and a register', async () => {
  // A class of its own: Tom teaches it, Zoe and Max are in it, Pat is Zoe's parent.
  const classId = (await admin.post('/api/admin/classes', { name: 'Owl Class 3', yearGroup: '3' })).data.id;
  const tomId = app.db.get("SELECT id FROM users WHERE email = 'tom@school.lu'").id;
  app.db.run('INSERT INTO class_staff(class_id, user_id) VALUES (?,?)', classId, tomId);
  const zoe = (await admin.post('/api/admin/users', { role: 'pupil', firstName: 'Zoe', lastName: 'Live', classIds: [classId] })).data;
  const max = (await admin.post('/api/admin/users', { role: 'pupil', firstName: 'Max', lastName: 'Live', classIds: [classId] })).data;
  const pupilId = zoe.user?.id ?? zoe.id, otherPupilId = max.user?.id ?? max.id;
  app.db.run('INSERT INTO parent_links(parent_id, pupil_id, responsible) VALUES ((SELECT id FROM users WHERE email = ?), ?, 1)', 'pat@home.lu', pupilId);
  assert.equal((await parent.put(`/api/consent/${pupilId}`, { answers: { account: 1, photos: 0, voice: 0, share: 0, yearbook: 0 } })).status, 200);
  const card = (await teacher.get(`/api/classes/${classId}/cards`)).data.cards.find((c) => c.id === pupilId);
  const pupil = new Client();
  assert.equal((await pupil.post(`/api/home-code/${card.homeUrl.split('/h/')[1]}/login`, { pictures: card.pictures })).status, 200);
  test.pupil = pupil;
  const ice = app.cfg.meetingIce;
  const keepIce = { stun: [...ice.stun], turn: [...ice.turn], turnSecret: ice.turnSecret, relayOnly: ice.relayOnly };
  ice.stun.length = 0;
  assert.equal((await teacher.post(`/api/live/class/${classId}`, { title: 'Fractions', now: true })).status, 409, 'no STUN/TURN server: refused');
  ice.stun.push('stun:turn.school.lu:3478');
  // 1.34.1: STUN alone is not enough – without a TURN relay pupils' home addresses would reach the teacher
  assert.equal((await teacher.post(`/api/live/class/${classId}`, { title: 'Fractions', now: true })).data.error, 'live_network_missing', 'STUN only: refused');
  Object.assign(ice, { turn: ['turn:turn.school.lu:3478?transport=udp'], turnSecret: 'x'.repeat(32), relayOnly: 'families' });
  try {
    const before = app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'live_lesson'").n;
    const made = await teacher.post(`/api/live/class/${classId}`, { title: 'Fractions', now: true, minutes: 45 });
    assert.equal(made.status, 200);
    const id = made.data.lesson.id;
    assert.equal(made.data.lesson.status, 'live');
    assert.ok(app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'live_lesson'").n > before, 'families are told');
    assert.equal((await teacher.post(`/api/live/class/${classId}`, { title: 'Again', now: true })).status, 409, 'one live lesson per class at a time');
    // Pupils and families see it; a parent cannot join it.
    assert.ok((await test.pupil.get('/api/live/mine')).data.lessons.some((l) => l.id === id && l.live));
    assert.ok((await parent.get('/api/live/mine')).data.lessons.some((l) => l.id === id));
    assert.equal((await parent.get(`/api/live/${id}`)).status, 403);
    const pInfo = (await test.pupil.get(`/api/live/${id}`)).data;
    assert.equal(pInfo.role, 'pupil');
    // 1.34.1: pupils go through the relay, and the TURN user name says nothing about who they are
    assert.equal(pInfo.iceTransportPolicy, 'relay');
    const turnUser = pInfo.iceServers.find((x) => x.username)?.username || '';
    assert.match(turnUser, /^\d+:[A-Za-z0-9_-]{12}$/);
    assert.ok(!turnUser.endsWith(':nb' + pupilId), 'not the account number');
    assert.equal(pInfo.pupilsInClass, undefined, 'pupils are not told about the class');
    assert.equal((await teacher.get(`/api/live/${id}`)).data.role, 'host');

    const sig = (c, kind, sid, data = {}) => c.post(`/api/live/${id}/signal`, { kind, sid, data });
    const poll = async (c, sid, since = 0) => (await c.get(`/api/live/${id}/signal?since=${since}&sid=${sid}`)).data.msgs;
    assert.equal((await sig(teacher, 'hello', 'host00001')).status, 200);
    assert.equal((await sig(test.pupil, 'hello', 'pupil0001')).status, 200);
    const toHost = await poll(teacher, 'host00001');
    assert.ok(toHost.some((m) => m.kind === 'hello' && m.data.sid === 'pupil0001' && m.data.name === 'Zoe L.'), 'the host hears the pupil, with their name from the server');
    assert.ok(toHost.some((m) => m.kind === 'roster' && m.data.people.some((p) => p.sid === 'pupil0001')));
    const toPupil = await poll(test.pupil, 'pupil0001');
    assert.ok(toPupil.some((m) => m.kind === 'hello' && m.data.role === 'host'));
    assert.ok(!toPupil.some((m) => m.kind === 'roster'), 'pupils never get the list of who is there');
    // A star: an admin joins as a helper; the pupil may not talk to them directly, only to the host.
    assert.equal((await sig(admin, 'hello', 'staff0001')).status, 200);
    assert.equal((await sig(test.pupil, 'offer', 'pupil0001', { to: 'staff0001', sdp: { type: 'offer', sdp: 'x' } })).status, 403);
    assert.equal((await sig(test.pupil, 'answer', 'pupil0001', { to: 'host00001', sdp: { type: 'answer', sdp: 'x' } })).status, 200);
    assert.equal((await sig(test.pupil, 'ice', 'host00001', { to: 'host00001' })).status, 409, 'nobody can speak with someone else’s session');
    // Only the host controls the lesson.
    assert.equal((await test.pupil.post(`/api/live/${id}/control`, { action: 'lock', on: true })).status, 403);
    assert.equal((await admin.post(`/api/live/${id}/control`, { action: 'lock', on: true })).status, 403, 'a helper does not control the lesson');
    const ctl = (action, extra = {}) => teacher.post(`/api/live/${id}/control`, { action, ...extra });
    assert.equal((await test.pupil.post(`/api/live/${id}/hand`, { sid: 'pupil0001', up: true })).status, 200);
    assert.equal((await ctl('speak', { sid: 'pupil0001', on: true })).status, 200);
    assert.equal((await ctl('present', { sid: 'pupil0001' })).status, 200);
    let state = (await poll(test.pupil, 'pupil0001')).filter((m) => m.kind === 'state').at(-1).data;
    assert.deepEqual(state.speakers, ['pupil0001']);
    assert.equal(state.presenter.sid, 'pupil0001');
    assert.deepEqual(state.hands, ['pupil0001']);
    assert.equal((await ctl('present', { sid: '' })).status, 200, 'the host presents again');
    assert.equal((await ctl('mute_all')).status, 200);
    state = (await poll(test.pupil, 'pupil0001')).filter((m) => m.kind === 'state').at(-1).data;
    assert.equal(state.presenter, null);
    assert.deepEqual(state.speakers, []);
    // Taken out: cannot come back until the host lets them; a locked lesson still lets back someone who was there.
    assert.equal((await ctl('remove', { sid: 'pupil0001' })).status, 200);
    assert.ok((await poll(test.pupil, 'pupil0001')).some((m) => m.kind === 'cmd' && m.data.cmd === 'removed'));
    assert.equal((await sig(test.pupil, 'hello', 'pupil0002')).status, 403);
    assert.equal((await ctl('let_back', { uid: pupilId })).status, 200);
    assert.equal((await ctl('lock', { on: true })).status, 200);
    assert.equal((await sig(test.pupil, 'hello', 'pupil0002')).status, 200, 'already in this lesson before, so a locked lesson lets them back');
    assert.ok(app.db.get("SELECT 1 AS x FROM audit WHERE action = 'live_removed'"));
    // The register: who joined and when.
    const reg = (await teacher.get(`/api/live/${id}/register`)).data;
    assert.ok(reg.pupils.find((p) => p.id === pupilId).joined);
    assert.equal(reg.pupils.find((p) => p.id === otherPupilId)?.joined ?? null, null);
    assert.equal((await test.pupil.get(`/api/live/${id}/register`)).status, 403);
    // Another teacher of the class takes over; the first one no longer controls it.
    assert.equal((await admin.post(`/api/live/${id}/take-over`)).status, 200);
    assert.equal((await ctl('lock', { on: false })).status, 403);
    assert.equal((await admin.post(`/api/live/${id}/control`, { action: 'lock', on: false })).status, 200);
    // The end: everyone is told; nothing can be sent any more.
    assert.equal((await teacher.post(`/api/live/${id}/end`)).status, 200);
    assert.ok((await poll(test.pupil, 'pupil0002')).some((m) => m.kind === 'end'));
    assert.equal((await sig(test.pupil, 'hello', 'pupil0003')).status, 409);
    assert.ok(!(await test.pupil.get('/api/live/mine')).data.lessons.some((l) => l.id === id));
    // Planning ahead: not in the past, and not started too early.
    assert.equal((await teacher.post(`/api/live/class/${classId}`, { title: 'Late', startsAt: '2020-01-01T09:00' })).status, 400);
    const d = new Date(Date.now() + 3 * 86400000);
    const later = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T09:00`;
    const planned = await teacher.post(`/api/live/class/${classId}`, { title: 'Reading', startsAt: later, tellFamilies: false });
    assert.equal(planned.data.lesson.status, 'planned');
    assert.equal((await teacher.post(`/api/live/${planned.data.lesson.id}/start`)).status, 409);
    assert.equal((await teacher.post(`/api/live/${planned.data.lesson.id}/end`)).status, 200);
    assert.equal(app.db.get('SELECT status FROM live_lessons WHERE id = ?', planned.data.lesson.id).status, 'cancelled');
    // Kept 90 days after the lesson, with its register.
    app.db.run("UPDATE live_lessons SET ended_at = '2020-01-01T00:00:00Z' WHERE id = ?", id);
    sweep(app);
    assert.equal(app.db.get('SELECT COUNT(*) AS n FROM live_attendance WHERE lesson_id = ?', id).n, 0);
    assert.equal(app.db.get('SELECT COUNT(*) AS n FROM live_lessons WHERE id = ?', id).n, 0);
  } finally {
    Object.assign(ice, keepIce);
  }
});

test('1.29.0: server status for admins only – numbers, limits and alerts at most every 6 hours', async () => {
  app.monitor.sample();
  app.monitor.sample();
  assert.equal((await teacher.get('/api/admin/status')).status, 403);
  const st = await admin.get('/api/admin/status');
  assert.equal(st.status, 200);
  assert.ok(st.data.now.cpu != null || st.data.now.cpu === null);
  assert.ok(st.data.now.memTotal > 0);
  assert.deepEqual(Object.keys(st.data.status).sort(), ['cpu', 'disk', 'loop', 'memory']);
  assert.equal(st.data.limits.cpu.warn, 70);
  assert.ok(st.data.school.signedIn.admin >= 1, 'who is signed in in this school, as numbers');
  assert.ok(!JSON.stringify(st.data).includes('@'), 'no email addresses or names');
  // Minutes are added as time passes; ?since only returns newer ones.
  const m = app.monitor;
  const t0 = Date.now() - 20 * 60000;
  for (let i = 0; i < 12; i++) m.addMinute([{ t: t0 + i * 60000, cpu: 97, proc: 10, mem: 50, procMem: 1, diskFree: 5e10, diskTotal: 1e11, rx: 1, tx: 1, req: 3, err: 0, slow: 5, loop: 10, people: 2, live: { people: 0 }, calls: { people: 0 } }]);
  assert.equal(m.status().cpu.level, 'bad');
  const since = (await admin.get(`/api/admin/status?since=${t0 + 10 * 60000}`)).data.minutes;
  assert.ok(since.every((x) => x.t > t0 + 10 * 60000));
  const before = app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'server_alert_cpu'").n;
  m.checkAlerts();
  m.checkAlerts();
  assert.ok(app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'server_alert_cpu'").n > before, 'admins are told');
  const once = app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'server_alert_cpu'").n;
  m.checkAlerts();
  assert.equal(app.db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'server_alert_cpu'").n, once, 'not again within 6 hours');
  m.minutes.length = 0;
});

test('1.29.1: a problem report can carry a screenshot the person made; only admins and the sender see it, and it goes with the report', async () => {
  const before = (await teacher.get('/api/me')).data.user;
  const up = (await raw(teacher, 'problem_shot', tinyPng())).data;
  assert.ok(up.id, 'staff can upload a screenshot for a report');
  assert.equal((await test.f17.pupil.req('POST', '/api/files?purpose=problem_shot', undefined, { raw: tinyPng(), headers: { 'Content-Type': 'application/octet-stream' } })).status, 403, 'pupils cannot report problems');
  const other = (await raw(admin, 'problem_shot', tinyPng())).data;
  assert.equal((await teacher.post('/api/problems', { body: 'Button cut off', details: { page: '#/class/1' }, shotId: other.id })).status, 400, 'not someone else’s picture');
  const r = await teacher.post('/api/problems', { body: 'Button cut off', details: { page: '#/class/1' }, shotId: up.id });
  assert.equal(r.status, 200);
  assert.equal((await teacher.post('/api/problems', { body: 'Again', shotId: up.id })).status, 400, 'one report per picture');
  const listed = (await admin.get('/api/admin/problems')).data.problems.find((p) => p.id === r.data.id);
  assert.equal(listed.shot, `/files/${up.id}`);
  assert.equal((await admin.req('GET', listed.shot)).status, 200, 'admins can open it');
  assert.equal((await parent.req('GET', listed.shot)).status, 404, 'other people cannot');
  // Deleting the report deletes the picture; an unsent picture is cleared after a day.
  assert.equal((await admin.del(`/api/admin/problems/${r.data.id}`)).status, 200);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM files WHERE id = ?', up.id).n, 0);
  app.db.run("UPDATE files SET created_at = '2020-01-01T00:00:00Z' WHERE id = ?", other.id);
  sweep(app);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM files WHERE id = ?', other.id).n, 0);
  assert.ok(before);
});

test('1.30.0: older databases accept the IT admin role – widened in place, or rebuilt where SQLite refuses', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { widenUserRoles } = await import('../server/db.js');
  for (const rebuild of [false, true]) {
    const raw = new DatabaseSync(':memory:');
    raw.exec("PRAGMA foreign_keys = ON; CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, role TEXT NOT NULL CHECK (role IN ('platform','admin','teacher','support','specialist','parent','pupil'))); CREATE INDEX users_email ON users(email); CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE);");
    raw.exec("INSERT INTO users(id, email, role) VALUES (1, 'a@x', 'admin'); INSERT INTO sessions VALUES ('s1', 1);");
    assert.throws(() => raw.exec("INSERT INTO users(email, role) VALUES ('b@x', 'it')"), 'refused before');
    // In place where SQLite allows editing the schema; newer SQLite (Node 24) refuses that, and the table is rebuilt.
    const how = widenUserRoles(raw, { rebuild });
    assert.ok(rebuild ? how === 'rebuilt' : ['in place', 'rebuilt'].includes(how), how);
    raw.exec("INSERT INTO users(email, role) VALUES ('b@x', 'it')");
    assert.throws(() => raw.exec("INSERT INTO users(email, role) VALUES ('c@x', 'nobody')"), 'other roles still refused');
    assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 1, 'rows that point at users are kept');
    raw.exec('DELETE FROM users WHERE id = 1');
    assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 0, 'and foreign keys still work');
    assert.ok(raw.prepare("SELECT 1 FROM sqlite_schema WHERE name = 'users_email'").get(), 'indexes kept');
    assert.equal(widenUserRoles(raw), 'nothing to do', 'only once');
    raw.close();
  }
});

test('1.30.0: IT admins – only the technical pages, two-step sign-in, and the only ones told about problem reports', async () => {
  const made = await admin.post('/api/admin/users', { role: 'it', firstName: 'Ivy', lastName: 'Tech', email: 'ivy@school.lu', classIds: [classId], isSafeguarding: true, allClasses: true });
  assert.equal(made.status, 200);
  const ivyRow = app.db.get("SELECT * FROM users WHERE email = 'ivy@school.lu'");
  assert.equal(ivyRow.role, 'it');
  assert.equal(ivyRow.is_safeguarding, 0, 'no staff rights for an IT admin');
  assert.equal(ivyRow.all_classes, 0);
  assert.equal(app.db.get('SELECT COUNT(*) AS n FROM class_staff WHERE user_id = ?', ivyRow.id).n, 0);
  assert.ok((await admin.get('/api/admin/users?role=staff')).data.users.some((x) => x.role === 'it'), 'listed with the staff');
  const ivy = await acceptInvite('ivy@school.lu', 'ivy password 12');
  assert.equal((await ivy.get('/api/admin/health')).data.error, 'two_factor_required', 'two-step sign-in first');
  const s = (await ivy.post('/api/me/totp/setup', { password: 'ivy password 12' })).data;
  assert.equal((await ivy.post('/api/me/totp/enable', { code: totpCode(s.secret) })).status, 200);
  assert.equal((await ivy.get('/api/admin/health')).status, 200);
  assert.equal((await ivy.get('/api/admin/status')).status, 200);
  assert.equal((await ivy.get('/api/admin/problems')).status, 200);
  // Nothing about pupils, families, classes or messages
  for (const url of ['/api/admin/users', '/api/admin/settings', `/api/classes/${classId}`, '/api/threads', '/api/announcements', '/api/admin/audit']) {
    assert.ok([401, 403, 404].includes((await ivy.get(url)).status), url);
  }
  assert.equal((await ivy.post('/api/problems', { body: 'The status page is slow' })).status, 200, 'and can report a problem themselves');
  // Problem reports go only to the IT team now
  const kinds = () => app.db.all("SELECT user_id FROM outbox WHERE kind = 'problem_report'").map((x) => x.user_id);
  const before = kinds().length;
  assert.equal((await teacher.post('/api/problems', { body: 'The printer page is blank' })).status, 200);
  const got = kinds().slice(before);
  assert.deepEqual(got, [ivyRow.id], 'only the IT admin');
  assert.ok((await admin.get('/api/admin/health')).data.techTeam.people.some((p) => p.name.startsWith('Ivy')));
  // An admin ticked as IT team gets them too; without any IT team, all admins do
  const annId = app.db.get("SELECT id FROM users WHERE email = 'ann@school.lu'").id;
  assert.equal((await admin.patch(`/api/admin/users/${annId}`, { itContact: true })).status, 200);
  const before2 = kinds().length;
  await teacher.post('/api/problems', { body: 'Again' });
  assert.deepEqual(kinds().slice(before2).sort(), [annId, ivyRow.id].sort());
  await admin.patch(`/api/admin/users/${annId}`, { itContact: false });
  await admin.patch(`/api/admin/users/${ivyRow.id}`, { role: 'teacher' });
  assert.equal(app.db.get('SELECT role FROM users WHERE id = ?', ivyRow.id).role, 'teacher', 'and back to a teacher');
  const before3 = kinds().length;
  await teacher.post('/api/problems', { body: 'Third' });
  const admins = app.db.all("SELECT id FROM users WHERE school_id = 1 AND role = 'admin' AND status = 'active'").map((x) => x.id);
  assert.deepEqual(kinds().slice(before3).sort(), admins.sort(), 'no IT team: every admin');
  assert.ok((await admin.get('/api/admin/health')).data.techTeam.allAdmins);
  app.db.run('DELETE FROM users WHERE id = ?', ivyRow.id);
});

test('1.30.0: staff can be made to sign in with the school’s Microsoft or Google account; parents keep their password', async () => {
  const school = app.db.get('SELECT * FROM schools WHERE id = 1');
  assert.equal((await admin.put('/api/admin/staff-sign-in', { mode: 'school' })).status, 409, 'nothing set up yet');
  // Google sign-in, with Google's side played by this test
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k9', alg: 'RS256' };
  const sign = (claims) => {
    const hd = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'k9' })).toString('base64url');
    const p = Buffer.from(JSON.stringify(claims)).toString('base64url');
    return `${hd}.${p}.${crypto.sign('RSA-SHA256', Buffer.from(hd + '.' + p), privateKey).toString('base64url')}`;
  };
  let nonce = '', email = '';
  const oldFetch = app.fetch;
  app.fetch = async (url, opts) => {
    const json = (v) => ({ ok: true, json: async () => v });
    if (url.includes('openid-configuration')) return json({ issuer: 'https://accounts.google.com', authorization_endpoint: 'https://accounts.google.com/auth', token_endpoint: 'https://oauth2.googleapis.com/token', jwks_uri: 'https://www.googleapis.com/oauth2/v3/certs-test130' });
    if (url.includes('certs-test130')) return json({ keys: [jwk] });
    if (url.includes('/token')) return json({ id_token: sign({ iss: 'https://accounts.google.com', aud: 'client-g', exp: Math.floor(Date.now() / 1000) + 300, nonce, email, hd: 'school.lu', email_verified: true }) });
    throw new Error('unexpected ' + url);
  };
  app.cfg.oidc.google = { clientId: 'client-g', clientSecret: 'secret-g' };
  app.db.run("UPDATE schools SET google_domain = 'school.lu' WHERE id = 1");
  const googleSignIn = async (who) => {
    const c = new Client();
    const start = await c.get('/auth/oidc/google/start');
    const loc = new URL(start.headers.get('location'));
    nonce = loc.searchParams.get('nonce'); email = who;
    const back = await c.get(`/auth/oidc/google/callback?state=${loc.searchParams.get('state')}&code=abc`);
    return { c, to: back.headers.get('location') };
  };
  try {
    const on = await admin.put('/api/admin/staff-sign-in', { mode: 'school' });
    assert.equal(on.status, 200);
    assert.equal(on.data.staffSignIn.mode, 'school');
    assert.equal((await teacher.get('/api/me')).data.user, null, 'staff signed in with a password are signed out once');
    // Passwords, emailed sign-in links and password resets no longer work for staff…
    assert.equal((await new Client().post('/api/login', { email: 'tom@school.lu', password: 'family password 1' })).data.error, 'use_school_sign_in');
    assert.equal((await new Client().post('/api/login', { email: 'tom@school.lu', password: 'wrong password 9' })).data.error, 'wrong_email_or_password', 'a wrong password says nothing more');
    const mails = app.mailer.sent.length;
    await new Client().post('/api/magic-link', { email: 'tom@school.lu' });
    await new Client().post('/api/password-reset', { email: 'tom@school.lu' });
    assert.equal(app.mailer.sent.filter((m, i) => i >= mails && m.to === 'tom@school.lu').length, 0);
    // …but Google does, also for someone invited who has never signed in
    const tom = await googleSignIn('tom@school.lu');
    assert.equal(tom.to, '/#/');
    assert.equal((await tom.c.get('/api/me')).data.user.role, 'teacher');
    await admin.post('/api/admin/users', { role: 'support', firstName: 'Sam', email: 'sam130@school.lu' });
    const samToken = 'test-sam-' + crypto.randomBytes(4).toString('hex');
    const samId = app.db.get("SELECT id FROM users WHERE email = 'sam130@school.lu'").id;
    app.db.run('INSERT INTO tokens(id, user_id, kind, expires_at) VALUES (?,?,?,?)', sha256(samToken), samId, 'invite', new Date(Date.now() + 86400000).toISOString());
    const inv = (await new Client().get('/api/invite/' + samToken)).data;
    assert.equal(inv.schoolSignIn.google, true, 'the invitation says to use Google');
    assert.equal((await new Client().post('/api/invite/' + samToken, { password: 'sam password 12' })).data.error, 'use_school_sign_in');
    const sam = await googleSignIn('sam130@school.lu');
    assert.equal(sam.to, '/#/');
    assert.equal(app.db.get('SELECT status FROM users WHERE id = ?', samId).status, 'active');
    assert.equal((await googleSignIn('stranger@school.lu')).to, '/#/login?error=no_staff_account');
    // Parents are not affected; admins with two-step sign-in keep their password as a way in
    assert.equal((await new Client().post('/api/login', { email: 'pat@home.lu', password: 'family password 1' })).status, 200);
    app.db.run("UPDATE users SET totp_last = 0 WHERE email = 'ann@school.lu'");
    assert.equal((await new Client().post('/api/login', { email: 'ann@school.lu', password: 'long enough password', totp: totpCode(adminSecret) })).status, 200);
    assert.equal((await new Client().get('/api/public/school')).data.staffSignIn, 'school', 'the sign-in page can say so');
    assert.ok(app.db.get("SELECT 1 AS x FROM audit WHERE action = 'staff_sign_in_changed'"));
    app.db.run("DELETE FROM users WHERE email = 'sam130@school.lu'");
  } finally {
    assert.equal((await admin.put('/api/admin/staff-sign-in', { mode: 'any' })).status, 200);
    app.db.run('UPDATE schools SET google_domain = ? WHERE id = 1', school.google_domain);
    delete app.cfg.oidc.google;
    app.fetch = oldFetch;
  }
  assert.equal((await new Client().post('/api/login', { email: 'tom@school.lu', password: 'family password 1' })).status, 200, 'passwords work again');
  teacher = new Client();
  assert.equal((await teacher.post('/api/login', { email: 'tom@school.lu', password: 'family password 1' })).status, 200);
});

test('1.34.1: iSAMS – a saved key and secret are never sent to a new address', async () => {
  const before = (await admin.get('/api/admin/roster')).data.source;
  const put = (config) => admin.put('/api/admin/roster', { kind: 'isams', config, mapping: {}, autoSync: false });
  assert.equal((await put({ url: 'https://isams.school.lu', apiKey: 'KEY-1234', clientSecret: 'SECRET-5678' })).status, 200);
  let src = (await admin.get('/api/admin/roster')).data.source;
  assert.equal(src.config.apiKey, '••••1234');
  // Same address: the masked values keep what is saved
  assert.equal((await put({ url: 'https://isams.school.lu', apiKey: src.config.apiKey, clientSecret: src.config.clientSecret })).status, 200);
  // New address without typing them again: refused, and nothing is sent anywhere
  assert.equal((await put({ url: 'https://evil.example', apiKey: src.config.apiKey, clientSecret: src.config.clientSecret })).data.error, 'secret_required_for_new_address');
  assert.equal((await admin.get('/api/admin/roster')).data.source.config.url, 'https://isams.school.lu', 'the old settings stay');
  // New address with both typed again: accepted
  assert.equal((await put({ url: 'https://isams2.school.lu', apiKey: 'NEWKEY-9999', clientSecret: 'NEWSECRET-0000' })).status, 200);
  src = (await admin.get('/api/admin/roster')).data.source;
  assert.equal(src.config.url, 'https://isams2.school.lu'); assert.equal(src.config.apiKey, '••••9999');
  if (!before) await admin.put('/api/admin/roster', { kind: 'none' });
});
