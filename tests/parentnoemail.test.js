// Parents without e-mail (1.39.0): a sign-in name, a printed letter with a code, and a password they choose.
// No phone number is stored and nothing is sent: the school office prints the letter.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../server/config.js';
import { createApp } from '../server/app.js';
import { sha256, randomToken, letterCode, tokenParam, LETTER_ALPHABET } from '../server/security.js';
import { loginNameFor } from '../server/routes/auth.js';

const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

async function start() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-noemail-'));
  dirs.push(dataDir);
  const app = createApp(loadConfig({ dataDir, baseUrl: 'https://nestbox.school-a.example', jobsEnabled: false, demoEnabled: false, starterBooksSha256: '' }));
  app.db.meta('setup_token_hash', sha256('setup-secret-noemail'));
  const server = http.createServer(app.handle);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (token, method, url, body) => {
    const res = await fetch(base + url, { method, headers: { 'X-Nestbox': '1', 'Content-Type': 'application/json', ...(token ? { Cookie: `nb_session=${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, json, text, cookie: (res.headers.get('set-cookie') || '').match(/nb_session=([^;]+)/)?.[1] || null };
  };
  const setup = await call(null, 'POST', '/api/setup', { setupToken: 'setup-secret-noemail', schoolName: 'School A', firstName: 'Ada', lastName: 'Admin', email: 'ada@school-a.example', password: 'long enough password', lang: 'en', operator: 'School A' });
  assert.equal(setup.status, 200, setup.text);
  const adminId = app.db.get("SELECT id FROM users WHERE email = 'ada@school-a.example'").id;
  app.db.run("UPDATE users SET totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", adminId);
  const token = randomToken(32);
  app.db.run("INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,'full',?,600,1)", sha256(token), adminId, new Date(Date.now() + 86400000).toISOString());
  return { app, call, admin: token, stop: () => { server.close(); app.db.close(); } };
}
const dashed = (code) => code.toLowerCase().replace(/(.{4})(?=.)/g, '$1-');
const daysLeft = (iso) => (Date.parse(iso) - Date.now()) / 86400000;

test('1.39.0: the code on a letter is short, unambiguous, and typed codes are tidied; e-mailed links pass unchanged', () => {
  assert.equal(LETTER_ALPHABET.length, 31);
  assert.doesNotMatch(LETTER_ALPHABET, /[01ILO]/, 'no characters that people mix up');
  const seen = new Set();
  for (let i = 0; i < 200; i++) { const c = letterCode(); assert.match(c, /^[2-9A-HJKMNP-Z]{16}$/); seen.add(c); }
  assert.equal(seen.size, 200);
  assert.equal(tokenParam('abcd-efgh jkmn pqrs'), 'ABCDEFGHJKMNPQRS');
  assert.equal(tokenParam(' ABCD EFGH JKMN PQRS '), 'ABCDEFGHJKMNPQRS');
  const mailed = randomToken(24);
  assert.equal(mailed.length, 32);
  assert.equal(tokenParam(mailed), mailed, 'a link from an e-mail is not touched');
  assert.equal(tokenParam('ABCDEFGHJKMNPQR0'), 'ABCDEFGHJKMNPQR0', 'not a letter code: left as it is, and it matches nothing');
  assert.equal(tokenParam(undefined), '');
});

test('1.39.0: a parent without e-mail gets a sign-in name and a letter, chooses a password and signs in with the name', async () => {
  const s = await start();
  try {
    // staff still need an address; so does anything that is not a parent
    assert.equal((await s.call(s.admin, 'POST', '/api/admin/users', { role: 'teacher', firstName: 'Tom' })).json.error, 'email_required');
    assert.equal((await s.call(s.admin, 'POST', '/api/admin/users', { role: 'parent', firstName: 'Bad', email: 'not-an-address' })).json.error, 'email_required');

    const kid = (await s.call(s.admin, 'POST', '/api/admin/users', { role: 'pupil', firstName: 'Lamin', lastName: 'Jallow' })).json.user;
    const made = await s.call(s.admin, 'POST', '/api/admin/users', { role: 'parent', firstName: 'Awa', lastName: 'Jallow', lang: 'en', childIds: [kid.id] });
    assert.equal(made.status, 200, made.text);
    assert.equal(made.json.user.email, null);
    assert.equal(made.json.user.loginName, 'awa.jallow');
    assert.equal(made.json.emailed, false);
    const letter = made.json.letter;
    assert.deepEqual([letter.kind, letter.loginName, letter.firstName], ['invite', 'awa.jallow', 'Awa']);
    assert.match(letter.code, /^[2-9A-HJKMNP-Z]{16}$/);
    assert.equal(letter.link, `https://nestbox.school-a.example/#/invite/${letter.code}`);
    const tok = s.app.db.get("SELECT * FROM tokens WHERE user_id = ? AND kind = 'invite'", made.json.user.id);
    assert.ok(daysLeft(tok.expires_at) > 13.9 && daysLeft(tok.expires_at) < 14.1, 'a letter in a school bag gets 14 days');
    assert.equal(letter.validUntil, tok.expires_at.slice(0, 10));
    // nothing but the hash of the code is kept
    assert.equal(tok.id, sha256(letter.code));

    // a second parent of the same name, and names with accents or apostrophes
    assert.equal((await s.call(s.admin, 'POST', '/api/admin/users', { role: 'parent', firstName: 'Awa', lastName: 'Jallow' })).json.user.loginName, 'awa.jallow2');
    assert.equal((await s.call(s.admin, 'POST', '/api/admin/users', { role: 'parent', firstName: 'Aïssatou', lastName: 'N’Diaye-Sène' })).json.user.loginName, 'aissatou.ndiayesene');
    assert.equal(loginNameFor(s.app.db, 1, '李', ''), 'parent', 'a name with no Latin letters still gets a name that can be typed');
    assert.equal(loginNameFor(s.app.db, 1, 'Al', ''), 'parent.al');
    // a parent with an address is as before: no sign-in name, an invitation
    const withMail = await s.call(s.admin, 'POST', '/api/admin/users', { role: 'parent', firstName: 'Ben', lastName: 'Mail', email: 'ben@example.org' });
    assert.deepEqual([withMail.json.user.loginName, withMail.json.letter], ['', null]);
    assert.equal(withMail.json.inviteLink.split('/').pop().length, 32);

    // the parent types the code in small letters with dashes
    const info = await s.call(null, 'GET', `/api/invite/${dashed(letter.code)}`);
    assert.equal(info.status, 200, info.text);
    assert.deepEqual([info.json.firstName, info.json.loginName, info.json.email, info.json.role], ['Awa', 'awa.jallow', null, 'parent']);
    assert.equal((await s.call(null, 'GET', '/api/invite/ABCDEFGHJKMNPQRS')).status, 404, 'a wrong code');
    assert.equal((await s.call(null, 'POST', `/api/invite/${letter.code}`, { password: 'short' })).json.error, 'password_too_short');
    const joined = await s.call(null, 'POST', `/api/invite/${dashed(letter.code)}`, { password: 'a sentence I remember' });
    assert.equal(joined.status, 200, joined.text);
    assert.ok(joined.cookie, 'signed in at once');
    assert.equal((await s.call(joined.cookie, 'GET', '/api/me')).json.user.loginName, 'awa.jallow');
    assert.equal((await s.call(null, 'GET', `/api/invite/${letter.code}`)).status, 404, 'the code works once');

    // signing in: the name instead of an address, capital letters or not
    const again = await s.call(null, 'POST', '/api/login', { email: ' Awa.Jallow ', password: 'a sentence I remember' });
    assert.equal(again.status, 200, again.text);
    assert.equal((await s.call(again.cookie, 'GET', '/api/me')).json.user.firstName, 'Awa');
    assert.equal((await s.call(null, 'POST', '/api/login', { email: 'awa.jallow', password: 'not the password' })).json.error, 'wrong_email_or_password');
    assert.equal((await s.call(null, 'POST', '/api/login', { email: 'nobody.here', password: 'a sentence I remember' })).json.error, 'wrong_email_or_password');
    // the admin still signs in with an address, and an address is never looked up as a sign-in name
    assert.equal((await s.call(null, 'POST', '/api/login', { email: 'ada@school-a.example', password: 'long enough password' })).json.error, 'totp_required');
    // five wrong passwords lock the account, as for everybody
    for (let i = 0; i < 4; i++) await s.call(null, 'POST', '/api/login', { email: 'awa.jallow', password: 'wrong ' + i });
    assert.equal((await s.call(null, 'POST', '/api/login', { email: 'awa.jallow', password: 'a sentence I remember' })).json.error, 'account_locked');
  } finally { s.stop(); }
});

test('1.39.0: a forgotten password – no e-mail can be sent, the office prints a new letter; the code works once and replaces the last', async () => {
  const s = await start();
  try {
    const made = (await s.call(s.admin, 'POST', '/api/admin/users', { role: 'parent', firstName: 'Musa', lastName: 'Ceesay' })).json;
    await s.call(null, 'POST', `/api/invite/${made.letter.code}`, { password: 'my first password' });
    const id = made.user.id;

    // asking for an e-mailed link with a sign-in name does nothing, and says the same as always
    assert.deepEqual((await s.call(null, 'POST', '/api/password-reset', { email: 'musa.ceesay' })).json, { ok: true });
    assert.deepEqual((await s.call(null, 'POST', '/api/magic-link', { email: 'musa.ceesay' })).json, { ok: true });
    assert.equal(s.app.db.get("SELECT COUNT(*) AS n FROM tokens WHERE user_id = ? AND used = 0", id).n, 0);

    const first = (await s.call(s.admin, 'POST', `/api/admin/users/${id}/invite`)).json;
    assert.deepEqual([first.kind, first.emailed, first.letter.kind, first.letter.loginName], ['reset', false, 'reset', 'musa.ceesay']);
    assert.equal(first.letter.link, `https://nestbox.school-a.example/#/reset/${first.letter.code}`);
    const tok = s.app.db.get("SELECT * FROM tokens WHERE user_id = ? AND kind = 'reset'", id);
    assert.ok(daysLeft(tok.expires_at) > 6.9 && daysLeft(tok.expires_at) < 7.1);
    assert.equal(s.app.db.get("SELECT COUNT(*) AS n FROM audit WHERE action = 'password_reset_sent'").n, 1);
    // until the parent chooses a new one, the old password works
    assert.equal((await s.call(null, 'POST', '/api/login', { email: 'musa.ceesay', password: 'my first password' })).status, 200);

    // a second letter: the first code stops working
    const second = (await s.call(s.admin, 'POST', `/api/admin/users/${id}/invite`)).json;
    assert.notEqual(second.letter.code, first.letter.code);
    assert.equal((await s.call(null, 'GET', `/api/password-reset/${first.letter.code}`)).status, 404);
    const info = await s.call(null, 'GET', `/api/password-reset/${dashed(second.letter.code)}`);
    assert.deepEqual([info.status, info.json.loginName, info.json.email], [200, 'musa.ceesay', null]);
    const session = (await s.call(null, 'POST', '/api/login', { email: 'musa.ceesay', password: 'my first password' })).cookie;
    const done = await s.call(null, 'POST', `/api/password-reset/${dashed(second.letter.code)}`, { password: 'my second password' });
    assert.equal(done.status, 200, done.text);
    assert.equal((await s.call(session, 'GET', '/api/me')).json.user, null, 'signed out everywhere else');
    assert.equal((await s.call(null, 'POST', `/api/password-reset/${second.letter.code}`, { password: 'a third password!' })).status, 404, 'once only');
    assert.equal((await s.call(null, 'POST', '/api/login', { email: 'musa.ceesay', password: 'my first password' })).status, 401);
    assert.equal((await s.call(null, 'POST', '/api/login', { email: 'musa.ceesay', password: 'my second password' })).status, 200);

    // a paused account cannot use a letter
    const third = (await s.call(s.admin, 'POST', `/api/admin/users/${id}/invite`)).json;
    await s.call(s.admin, 'POST', `/api/admin/users/${id}/pause`);
    assert.equal((await s.call(null, 'GET', `/api/password-reset/${third.letter.code}`)).status, 404);
  } finally { s.stop(); }
});

test('1.39.0: an address can be taken away or added later; the sign-in name stays', async () => {
  const s = await start();
  try {
    const p = (await s.call(s.admin, 'POST', '/api/admin/users', { role: 'parent', firstName: 'Fatou', lastName: 'Bah', email: 'fatou@example.org' })).json;
    await s.call(null, 'POST', `/api/invite/${p.inviteLink.split('/').pop()}`, { password: 'fatou has a password' });
    // staff cannot lose their address
    const t = (await s.call(s.admin, 'POST', '/api/admin/users', { role: 'teacher', firstName: 'Tom', lastName: 'T', email: 'tom@school-a.example' })).json.user;
    assert.equal((await s.call(s.admin, 'PATCH', `/api/admin/users/${t.id}`, { email: '' })).json.error, 'email_required');

    assert.equal((await s.call(s.admin, 'PATCH', `/api/admin/users/${p.user.id}`, { email: '' })).status, 200);
    let row = s.app.db.get('SELECT email, login_name FROM users WHERE id = ?', p.user.id);
    assert.deepEqual([row.email, row.login_name], [null, 'fatou.bah']);
    assert.equal(s.app.db.get("SELECT COUNT(*) AS n FROM audit WHERE action = 'email_removed'").n, 1);
    assert.equal((await s.call(null, 'POST', '/api/login', { email: 'fatou@example.org', password: 'fatou has a password' })).status, 401, 'the old address no longer signs in');
    assert.equal((await s.call(null, 'POST', '/api/login', { email: 'fatou.bah', password: 'fatou has a password' })).status, 200);
    // saving the card again with the empty field changes nothing
    assert.equal((await s.call(s.admin, 'PATCH', `/api/admin/users/${p.user.id}`, { email: '', firstName: 'Fatou' })).status, 200);
    assert.equal(s.app.db.get("SELECT COUNT(*) AS n FROM audit WHERE action = 'email_removed'").n, 1);

    // an address later: both work, and e-mailed links are used again instead of letters
    assert.equal((await s.call(s.admin, 'PATCH', `/api/admin/users/${p.user.id}`, { email: 'fatou.new@example.org' })).status, 200);
    assert.equal((await s.call(null, 'POST', '/api/login', { email: 'fatou.new@example.org', password: 'fatou has a password' })).status, 200);
    assert.equal((await s.call(null, 'POST', '/api/login', { email: 'fatou.bah', password: 'fatou has a password' })).status, 200);
    const reset = (await s.call(s.admin, 'POST', `/api/admin/users/${p.user.id}/invite`)).json;
    assert.deepEqual([reset.kind, reset.letter], ['reset', null]);
    assert.equal(reset.link.split('/').pop().length, 32);
    // the list of people shows the name
    const list = (await s.call(s.admin, 'GET', '/api/admin/users?role=parent')).json.users;
    assert.equal(list.find((u) => u.id === p.user.id).loginName, 'fatou.bah');
  } finally { s.stop(); }
});
