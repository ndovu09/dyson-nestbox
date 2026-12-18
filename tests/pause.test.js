// Pausing an account (1.35.3): an admin can shut a person out at once without deleting anything – for a worry
// about what someone posted, where deleting the account would also delete what the school or the police may need.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../server/config.js';
import { createApp } from '../server/app.js';
import { sha256, randomToken } from '../server/security.js';

test('an admin pauses an account: signed out at once, nothing deleted, and opened again later', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-pause-'));
  const app = createApp(loadConfig({ dataDir, baseUrl: 'http://localhost', jobsEnabled: false, demoEnabled: false, starterBooksSha256: '' }));
  app.db.meta('setup_token_hash', sha256('setup-secret-pause'));
  const server = http.createServer(app.handle);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (token, method, url, body) => {
    const res = await fetch(base + url, { method, headers: { 'X-Nestbox': '1', 'Content-Type': 'application/json', ...(token ? { Cookie: `nb_session=${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, json, text };
  };
  const signIn = (userId) => {
    const token = randomToken(32);
    app.db.run("INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,'full',?,600,1)", sha256(token), userId, new Date(Date.now() + 86400000).toISOString());
    return token;
  };
  try {
    const setup = await call(null, 'POST', '/api/setup', { setupToken: 'setup-secret-pause', schoolName: 'Pause School', firstName: 'Ada', lastName: 'Admin', email: 'ada@school.lu', password: 'long enough password' });
    assert.equal(setup.status, 200, setup.text);
    const adminId = app.db.get("SELECT id FROM users WHERE email = 'ada@school.lu'").id;
    app.db.run("UPDATE users SET totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", adminId);
    const admin = signIn(adminId);
    const classId = (await call(admin, 'POST', '/api/admin/classes', { name: 'Robin', yearGroup: '2' })).json.id;
    const made = async (b) => (await call(admin, 'POST', '/api/admin/users', b)).json.user.id;
    const teacherId = await made({ role: 'teacher', firstName: 'Tia', lastName: 'Teacher', email: 'tia@school.lu', classIds: [classId] });
    const pupilId = await made({ role: 'pupil', firstName: 'Pia', lastName: 'Pupil', classIds: [classId], yearGroup: '2' });
    const parentId = await made({ role: 'parent', firstName: 'Pol', lastName: 'Parent', email: 'pol@home.lu', childIds: [pupilId] });
    for (const id of [teacherId, parentId]) app.db.run("UPDATE users SET status = 'active' WHERE id = ?", id);
    const teacher = signIn(teacherId); const parent = signIn(parentId); const pupil = signIn(pupilId);
    // Who the server takes a session for: the person's id, or null for nobody.
    const who = async (token) => (await call(token, 'GET', '/api/me')).json?.user?.id ?? null;
    assert.equal(await who(parent), parentId);

    // Only an admin, and only for people of the same school.
    assert.equal((await call(teacher, 'POST', `/api/admin/users/${parentId}/pause`)).status, 403);
    assert.equal((await call(null, 'POST', `/api/admin/users/${parentId}/pause`)).status, 401);
    assert.equal((await call(admin, 'POST', '/api/admin/users/99999/pause')).status, 404);
    // Not oneself.
    assert.equal((await call(admin, 'POST', `/api/admin/users/${adminId}/pause`)).json.error, 'cannot_pause_self');

    // Pause the parent: the session they had is gone, and a new one is not accepted either.
    const before = app.db.get('SELECT COUNT(*) AS n FROM parent_links WHERE parent_id = ?', parentId).n;
    assert.equal((await call(admin, 'POST', `/api/admin/users/${parentId}/pause`)).status, 200);
    assert.equal(await who(parent), null);
    assert.equal(await who(signIn(parentId)), null, 'a paused account has no valid session at all');
    // Nothing is deleted: the account, its links to the children and everybody else are as before.
    assert.equal(app.db.get('SELECT status, paused FROM users WHERE id = ?', parentId).paused, 1);
    assert.equal(app.db.get('SELECT COUNT(*) AS n FROM parent_links WHERE parent_id = ?', parentId).n, before);
    assert.equal(await who(pupil), pupilId);
    assert.ok(app.db.get("SELECT 1 AS x FROM audit WHERE action = 'account_paused' AND target = ?", `parent:${parentId}`), 'the pause is in the activity log');
    // The admin sees it as paused, and opens it again.
    const row = (await call(admin, 'GET', '/api/admin/users?role=parent')).json.users.find((x) => x.id === parentId);
    assert.equal(row.paused, true);
    assert.equal((await call(admin, 'POST', `/api/cover/resume/${parentId}`)).status, 200);
    assert.equal(await who(signIn(parentId)), parentId);

    // A pupil can be paused too.
    assert.equal((await call(admin, 'POST', `/api/admin/users/${pupilId}/pause`)).status, 200);
    assert.equal(await who(pupil), null);

    // With a second admin, one can pause the other. Nobody can pause themself, so one admin who can sign in always remains.
    const admin2Id = await made({ role: 'admin', firstName: 'Bea', lastName: 'Admin', email: 'bea@school.lu' });
    app.db.run("UPDATE users SET status = 'active', totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", admin2Id);
    const admin2 = signIn(admin2Id);
    assert.equal((await call(admin2, 'POST', `/api/admin/users/${adminId}/pause`)).status, 200);
    assert.equal(await who(admin), null);
    assert.equal((await call(admin2, 'POST', `/api/admin/users/${admin2Id}/pause`)).json.error, 'cannot_pause_self');
  } finally {
    server.close(); app.db.close(); fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
