// The Dyson-Roost badge for this server (1.37.0): nothing is published until an admin switches it on; the consent
// file says what Dyson-Roost reads; the two public pages can be read without JavaScript and say what Dyson-Roost
// looks for; the private link is shown only to the people who may use the switch; switching off takes the file away.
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
import { sha256, randomToken } from '../server/security.js';
import { siteHost, parseSite, readState, ROOST_ORIGIN, ROOST_PROJECT } from '../server/roostsite.js';
import { publicBadges } from '../server/badges.js';

const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

/** A server with one school, its admin signed in, and every request to Dyson-Roost answered by `roost(method, path, body)`. */
async function start({ baseUrl = 'https://nestbox.ecole-a.lu', overrides = {} } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-roost-'));
  dirs.push(dataDir);
  const app = createApp(loadConfig({ dataDir, baseUrl, jobsEnabled: false, demoEnabled: false, starterBooksSha256: '', ...overrides }));
  app.db.meta('setup_token_hash', sha256('setup-secret-roost'));
  const server = http.createServer(app.handle);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const real = globalThis.fetch;
  const asked = [];
  const t = { answer: () => ({ status: 500, body: {} }) };
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(String(url));
    if (u.hostname === '127.0.0.1') return real(url, opts);
    asked.push({ method: opts.method || 'GET', url: u.href, body: opts.body ? JSON.parse(opts.body) : null });
    const a = t.answer(opts.method || 'GET', u.pathname, opts.body ? JSON.parse(opts.body) : null);
    if (a instanceof Error) throw a;
    return new Response(JSON.stringify(a.body ?? {}), { status: a.status, headers: { 'Content-Type': 'application/json' } });
  };
  const call = async (token, method, url, body) => {
    const res = await real(base + url, { method, headers: { 'X-Nestbox': '1', 'Content-Type': 'application/json', ...(token ? { Cookie: `nb_session=${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* a page */ }
    return { status: res.status, json, text, type: res.headers.get('content-type') || '' };
  };
  const signIn = (userId) => {
    const token = randomToken(32);
    app.db.run("INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,'full',?,600,1)", sha256(token), userId, new Date(Date.now() + 86400000).toISOString());
    return token;
  };
  const setup = await call(null, 'POST', '/api/setup', { setupToken: 'setup-secret-roost', schoolName: 'École A', firstName: 'Ada', lastName: 'Admin', email: 'ada@ecole-a.lu', password: 'long enough password' });
  assert.equal(setup.status, 200, setup.text);
  const adminId = app.db.get("SELECT id FROM users WHERE email = 'ada@ecole-a.lu'").id;
  app.db.run("UPDATE users SET totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", adminId);
  const stop = () => { globalThis.fetch = real; server.close(); app.db.close(); };
  return { app, call, signIn, admin: signIn(adminId), adminId, asked, t, stop };
}

// What Dyson-Roost 0.3.0 looks for in the two pages (its site/sitecheck.js).
const PRIVACY = [/controller|responsable (du|de) traitement|verantwortlich|Verantwortliche/i, /legal basis|lawful basis|art(icle|\.)?\s*6|base (l[ée]gale|juridique)|Rechtsgrundlage/i,
  /retention|kept for|deleted after|dur[ée]e de conservation|conserv[ée]|Speicherdauer|aufbewahr|gel[öo]scht/i, /right (of|to) access|erasure|rectification|droit d.acc[eè]s|effacement|Auskunft|L[öo]schung/i,
  /CNPD|CNIL|supervisory authority|autorit[ée] de contr[ôo]le|Aufsichtsbeh[öo]rde/i];
const LEGAL = [/\b(L-?\s?\d{4}|F-?\s?\d{5}|D-?\s?\d{5}|\d{4,5})\s+\p{L}/u, /@|\+?\d[\d\s().-]{7,}\d|t[ée]l[ée]phone|Telefon/i, /host|h[ée]berg|Hosting|Hoster/i];
const words = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ');

test('1.37.0: which servers Dyson-Roost can check', () => {
  assert.equal(siteHost({ baseUrl: 'https://nestbox.ecole-a.lu' }), 'nestbox.ecole-a.lu');
  assert.equal(siteHost({ baseUrl: 'https://Nestbox.Ecole-A.lu/' }), 'nestbox.ecole-a.lu');
  for (const u of ['http://nestbox.ecole-a.lu', 'https://nestbox.ecole-a.lu:8443', 'https://192.168.1.20', 'https://[2001:db8::1]', 'https://localhost', 'https://nestbox.local', 'https://nestbox', 'https://school.test', 'not a url']) {
    assert.equal(siteHost({ baseUrl: u }), null, u);
  }
  assert.deepEqual(parseSite({ public: { tier: 'silver', checkedAt: '2026-12-18T19:00:00Z', expires: '2027-01-22T19:00:00Z', project: 'x' }, site: { hasKey: true, checking: false, nextCheck: '2026-12-25T10:00:00Z' } }, 'a.lu'),
    { tier: 'silver', checkedAt: '2026-12-18T19:00:00.000Z', expires: '2027-01-22T19:00:00.000Z', nextCheck: '2026-12-25T10:00:00.000Z', checking: false });
  assert.equal(parseSite({ public: { tier: '<script>' }, site: {} }, 'a.lu').tier, null, 'an unknown level is not shown');
  assert.equal(parseSite({ error: 'not-listed' }, 'a.lu'), null);
});

test('1.37.0: off by default; one switch publishes the consent file and tells Dyson-Roost; off takes it away', async () => {
  const s = await start();
  try {
    // Nothing is published and nobody is told until an admin switches it on.
    assert.equal((await s.call(null, 'GET', '/.well-known/dyson-roost.json')).status, 404);
    let v = (await s.call(s.admin, 'GET', '/api/admin/roost')).json;
    assert.deepEqual({ available: v.available, on: v.on, host: v.host, privateLink: v.privateLink }, { available: true, on: false, host: 'nestbox.ecole-a.lu', privateLink: null });
    assert.equal(s.asked.length, 0);

    // Only the people who run the server.
    assert.equal((await s.call(null, 'GET', '/api/admin/roost')).status, 401);
    const teacherId = (await s.call(s.admin, 'POST', '/api/admin/users', { role: 'teacher', firstName: 'Tia', lastName: 'Teacher', email: 'tia@ecole-a.lu' })).json.user.id;
    s.app.db.run("UPDATE users SET status = 'active' WHERE id = ?", teacherId);
    const teacher = s.signIn(teacherId);
    assert.equal((await s.call(teacher, 'GET', '/api/admin/roost')).status, 403);
    assert.equal((await s.call(teacher, 'POST', '/api/admin/roost', { on: true })).status, 403);
    assert.equal((await s.call(null, 'GET', '/.well-known/dyson-roost.json')).status, 404);

    // On: the file is there before Dyson-Roost is told, and Dyson-Roost is told only the address.
    let fileWhenAsked = null;
    s.t.answer = (method, p) => {
      if (method === 'POST' && p === '/api/sites') { fileWhenAsked = readState(s.app.db).on; return { status: 202, body: { queued: true } }; }
      if (method === 'GET' && p === '/api/sites/nestbox.ecole-a.lu') return { status: 200, body: { public: { tier: 'silver', checkedAt: new Date().toISOString(), expires: new Date(Date.now() + 30 * 86400000).toISOString(), project: 'codeberg.org/ndovu09/dyson-nestbox' }, site: { hasKey: true, checking: false, nextCheck: new Date(Date.now() + 6 * 86400000).toISOString() } } };
      // 1.37.1: the project's own result is asked for too, so the sign-in page can show both
      if (method === 'GET' && p === '/api/projects/codeberg.org/ndovu09/dyson-nestbox') return { status: 200, body: { project: { key: 'codeberg.org/ndovu09/dyson-nestbox', tier: 'working', score: 92, checkedAt: new Date().toISOString(), expires: new Date(Date.now() + 30 * 86400000).toISOString() }, report: {}, history: [] } };
      return { status: 404, body: {} };
    };
    const on = await s.call(s.admin, 'POST', '/api/admin/roost', { on: true });
    assert.equal(on.status, 200, on.text);
    assert.equal(on.json.outcome, 'queued');
    assert.equal(fileWhenAsked, true);
    assert.deepEqual(s.asked[0], { method: 'POST', url: `${ROOST_ORIGIN}/api/sites`, body: { url: 'nestbox.ecole-a.lu' } });
    assert.ok(s.asked.every((a) => a.url.startsWith(ROOST_ORIGIN + '/')), 'no other site is asked');

    const file = (await s.call(null, 'GET', '/.well-known/dyson-roost.json')).json;
    assert.deepEqual(Object.keys(file).sort(), ['consent', 'contact', 'detailsKeySha256', 'legalUrl', 'listed', 'privacyUrl', 'project', 'version']);
    assert.equal(file.consent, true);
    assert.equal(file.project, ROOST_PROJECT);
    assert.equal(file.version, s.app.cfg.version, 'the running version, so it is right after every update');
    assert.equal(file.listed, false, 'not in the public list unless the admin chooses it');
    assert.match(file.detailsKeySha256, /^[0-9a-f]{64}$/);
    assert.match(file.contact, /^(mailto:[^\s<>"]{3,200}|https:\/\/[^\s<>"]{3,300})$/);
    assert.equal(file.privacyUrl, '/privacy?lang=en');

    // The private link holds the key whose SHA-256 the file shows; it is nowhere in what the public can read.
    v = on.json;
    const key = v.privateLink.split('#key=')[1];
    assert.match(key, /^[\w-]{24,128}$/);
    assert.equal(sha256(key), file.detailsKeySha256);
    assert.ok(v.privateLink.startsWith(`${ROOST_ORIGIN}/s/nestbox.ecole-a.lu#key=`));
    assert.ok(!s.app.db.meta('roost_site').includes(key), 'the key is stored encrypted');
    assert.ok(!JSON.stringify((await s.call(null, 'GET', '/api/public/school')).json).includes(key));
    assert.equal(v.result.tier, 'silver');
    assert.ok(s.app.db.get("SELECT 1 AS x FROM audit WHERE action = 'roost_site_on'"));

    // The sign-in page shows this server's own level, also when the project's results are switched off.
    assert.equal(s.app.cfg.projectBadges, false);
    assert.deepEqual(publicBadges(s.app.cfg, s.app.db).site.tier, 'silver');
    // 1.37.1: and beside it the project's result (the code every school shares): both Dyson-Roost badges.
    const both = (await s.call(null, 'GET', '/api/public/school')).json.badges;
    assert.deepEqual([both.roost.tier, both.roost.score, both.site.tier], ['working', 92, 'silver']);
    assert.equal(both.roost.url, `${ROOST_ORIGIN}/r/codeberg.org/ndovu09/dyson-nestbox`);
    assert.equal(both.scorecard, null, 'the other project results stay off');
    assert.deepEqual([on.json.project.tier, on.json.project.score], ['working', 92], 'the admin card shows it too');
    assert.equal((await s.call(null, 'GET', '/api/public/school')).json.badges.site.url, `${ROOST_ORIGIN}/s/nestbox.ecole-a.lu`);

    // In the public list only when chosen; a new private link changes the fingerprint.
    assert.equal((await s.call(s.admin, 'POST', '/api/admin/roost', { on: true, listed: true })).status, 200);
    assert.equal((await s.call(null, 'GET', '/.well-known/dyson-roost.json')).json.listed, true);
    const fresh = (await s.call(s.admin, 'POST', '/api/admin/roost/key')).json;
    assert.notEqual(fresh.privateLink, v.privateLink);
    assert.equal(sha256(fresh.privateLink.split('#key=')[1]), (await s.call(null, 'GET', '/.well-known/dyson-roost.json')).json.detailsKeySha256);

    // "Check again": known to Dyson-Roost → a new check is asked for; at most one an hour is said plainly.
    s.t.answer = (method, p) => (p === '/api/sites' ? { status: 200, body: { exists: true } } : p.endsWith('/recheck') ? { status: 429, body: { error: 'recheck-wait' } } : { status: 404, body: {} });
    assert.equal((await s.call(s.admin, 'POST', '/api/admin/roost/check')).json.outcome, 'wait');
    // Dyson-Roost cannot read the file, or does not answer: said, and nothing breaks.
    s.t.answer = () => ({ status: 422, body: { error: 'no-consent' } });
    assert.equal((await s.call(s.admin, 'POST', '/api/admin/roost/check')).json.outcome, 'no_file');
    s.t.answer = () => new Error('offline');
    assert.equal((await s.call(s.admin, 'POST', '/api/admin/roost/check')).json.outcome, 'network');

    // Off: the file is gone, the level leaves the sign-in page, and Dyson-Roost is not asked anything.
    const before = s.asked.length;
    const off = await s.call(s.admin, 'POST', '/api/admin/roost', { on: false });
    assert.equal(off.json.on, false);
    assert.equal(off.json.privateLink, null);
    assert.equal((await s.call(null, 'GET', '/.well-known/dyson-roost.json')).status, 404);
    assert.equal(publicBadges(s.app.cfg, s.app.db), null);
    assert.equal(s.asked.length, before);
  } finally { s.stop(); }
});

test('1.37.0: a server without a public HTTPS name cannot be switched on', async () => {
  const s = await start({ baseUrl: 'http://localhost:3000' });
  try {
    assert.equal((await s.call(s.admin, 'GET', '/api/admin/roost')).json.available, false);
    assert.equal((await s.call(s.admin, 'POST', '/api/admin/roost', { on: true })).json.error, 'roost_needs_public_address');
    assert.equal((await s.call(null, 'GET', '/.well-known/dyson-roost.json')).status, 404);
    assert.equal(s.asked.length, 0);
  } finally { s.stop(); }
});

test('1.37.0: /privacy and /legal are plain pages that say what a reader, and Dyson-Roost, looks for', async () => {
  const s = await start();
  try {
    // The school's own legal notice, as its admin types it in School settings.
    const legal = { ownHost: true, hostName: 'Scaleway SAS', hostAddress: '8 rue de la Ville l’Evêque, 75008 Paris', hostPhone: '+33 1 84 13 00 00', ownPublisher: true, publisher: 'École A asbl', address: '1 rue de l’École, L-1234 Luxembourg', phone: '', director: 'Ada Admin', email: 'contact@ecole-a.lu' };
    s.app.db.run("UPDATE schools SET operator = 'École A asbl', contact_email = 'contact@ecole-a.lu', privacy_url = 'https://www.ecole-a.lu/privacy', legal = ?", JSON.stringify(legal));
    for (const lang of ['en', 'fr', 'de']) {
      const p = await s.call(null, 'GET', `/privacy?lang=${lang}`);
      assert.equal(p.status, 200);
      assert.match(p.type, /^text\/html/);
      assert.ok(p.text.includes(`<html lang="${lang}">`));
      assert.ok(!/<script/i.test(p.text), 'no script');
      assert.ok(!/(src|href)="https?:\/\/(?!www\.ecole-a\.lu)/.test(p.text), 'nothing from another site');
      assert.equal(PRIVACY.filter((re) => re.test(words(p.text))).length, 5, `privacy page in ${lang}`);
      assert.ok(p.text.includes('École A asbl') && p.text.includes('contact@ecole-a.lu'));
      const l = await s.call(null, 'GET', `/legal?lang=${lang}`);
      assert.equal(l.status, 200);
      assert.equal(LEGAL.filter((re) => re.test(words(l.text))).length, 3, `legal page in ${lang}`);
      assert.ok(l.text.includes('Scaleway SAS'));
    }
    // The school's language when none is asked for, and text typed by an admin is never markup.
    s.app.db.run("UPDATE schools SET default_lang = 'lb', operator = ?", '<img src=x onerror=alert(1)>');
    const lb = await s.call(null, 'GET', '/privacy');
    assert.ok(lb.text.includes('<html lang="lb">'));
    assert.ok(!lb.text.includes('<img src=x'));
    assert.equal((await s.call(null, 'GET', '/privacy?lang=xx')).status, 200);
    // The consent file then points Dyson-Roost to a language it reads.
    s.t.answer = () => ({ status: 202, body: {} });
    await s.call(s.admin, 'POST', '/api/admin/roost', { on: true });
    assert.equal((await s.call(null, 'GET', '/.well-known/dyson-roost.json')).json.legalUrl, '/legal?lang=en');
  } finally { s.stop(); }
});

test('1.37.0: no legal notice is said plainly, with 404; several schools: the platform owner holds the switch', async () => {
  const s = await start();
  try {
    const l = await s.call(null, 'GET', '/legal');
    assert.equal(l.status, 404);
    assert.match(l.type, /^text\/html/);
    assert.equal((await s.call(s.admin, 'GET', '/api/admin/roost')).json.legalReady, false);
  } finally { s.stop(); }
  const m = await start({ overrides: { multiSchool: true } });
  try {
    // /api/setup made the platform owner here; a school's admin must not hold a switch that speaks for every school.
    const owner = m.app.db.get("SELECT id, role FROM users WHERE email = 'ada@ecole-a.lu'");
    assert.equal(owner.role, 'platform');
    assert.equal((await m.call(m.admin, 'GET', '/api/admin/roost')).status, 200);
    m.app.db.run("INSERT INTO schools(name, slug) VALUES ('Brimsy', 'brimsy')");
    const school = m.app.db.get("SELECT id FROM schools WHERE slug = 'brimsy'").id;
    m.app.db.run("INSERT INTO users(school_id, role, first_name, last_name, email, status, totp_enabled, totp_secret) VALUES (?, 'admin', 'Bo', 'Admin', 'bo@brimsy.lu', 'active', 1, 'JBSWY3DPEHPK3PXP')", school);
    const schoolAdmin = m.signIn(m.app.db.get("SELECT id FROM users WHERE email = 'bo@brimsy.lu'").id);
    assert.equal((await m.call(schoolAdmin, 'GET', '/api/admin/roost')).status, 403);
    assert.equal((await m.call(schoolAdmin, 'POST', '/api/admin/roost', { on: true })).status, 403);
  } finally { m.stop(); }
});
