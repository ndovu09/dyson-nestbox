// The country setting (1.38.0): a school names its own country's law, authority and emergency numbers, not
// Luxembourg's; schools that set nothing stay as they were; "another country" names nothing that might be wrong.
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
import { COUNTRIES, COUNTRY_CODES, countryCode, countryOf } from '../server/countries.js';
import { privacyPage, PAGE_LANGS } from '../server/publicpages.js';

const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

async function start(overrides = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-country-'));
  dirs.push(dataDir);
  const app = createApp(loadConfig({ dataDir, baseUrl: 'https://nestbox.school-a.example', jobsEnabled: false, demoEnabled: false, starterBooksSha256: '', ...overrides }));
  app.db.meta('setup_token_hash', sha256('setup-secret-country'));
  const server = http.createServer(app.handle);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (token, method, url, body) => {
    const res = await fetch(base + url, { method, headers: { 'X-Nestbox': '1', 'Content-Type': 'application/json', ...(token ? { Cookie: `nb_session=${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* a page */ }
    return { status: res.status, json, text };
  };
  const setup = await call(null, 'POST', '/api/setup', { setupToken: 'setup-secret-country', schoolName: 'School A', firstName: 'Ada', lastName: 'Admin', email: 'ada@school-a.example', password: 'long enough password', lang: 'en', operator: 'School A' });
  assert.equal(setup.status, 200, setup.text);
  const adminId = app.db.get("SELECT id FROM users WHERE email = 'ada@school-a.example'").id;
  app.db.run("UPDATE users SET totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", adminId);
  const token = randomToken(32);
  app.db.run("INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,'full',?,600,1)", sha256(token), adminId, new Date(Date.now() + 86400000).toISOString());
  return { app, call, admin: token, stop: () => { server.close(); app.db.close(); } };
}

// What Dyson-Roost 0.3.0 looks for in a privacy page (the same five groups as tests/roostsite.test.js).
const ROOST = [/controller|responsable (du|de) traitement|verantwortlich|Verantwortliche/i, /legal basis|lawful basis|art(icle|\.)?\s*6|base (l[ée]gale|juridique)|Rechtsgrundlage/i,
  /retention|kept for|deleted after|dur[ée]e de conservation|conserv[ée]|Speicherdauer|aufbewahr|gel[öo]scht/i, /right (of|to) access|erasure|rectification|droit d.acc[eè]s|effacement|Auskunft|L[öo]schung/i,
  /CNPD|CNIL|supervisory authority|autorit[ée] de contr[ôo]le|Aufsichtsbeh[öo]rde/i];
const words = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ');
const SCHOOL = { name: 'School A', operator: 'School A', contact_email: 'office@school-a.example', default_lang: 'en' };

test('1.38.0: every country profile is complete, and nothing is guessed for "another country"', () => {
  assert.deepEqual(COUNTRY_CODES, ['LU', 'FR', 'DE', 'GB', 'GM', 'XX']);
  for (const code of COUNTRY_CODES.filter((c) => c !== 'XX')) {
    const c = COUNTRIES[code];
    assert.ok(c.law.name, code + ' names its law');
    assert.ok(c.authority.name || c.authority.regional, code + ' names its authority or says it is regional');
    if (c.emergency) assert.match(c.emergency, /^\d{3}$/, code + ' emergency number');
    else assert.ok(['police', 'ambulance', 'fire'].every((k) => /^\d{3}$/.test(c.services?.[k])), code + ' police, ambulance and fire numbers (1.47.0)');
    assert.match(c.police, /^\d{2,3}$/, code + ' police number');
    assert.ok(c.helpline.name && /^[\d ]{3,}$/.test(c.helpline.number), code + ' children’s helpline');
    assert.match(c.hotline.url, /^https:\/\//, code + ' hotline for illegal content');
  }
  const x = COUNTRIES.XX;
  assert.deepEqual([x.law.name, x.authority.name, x.emergency, x.police, x.helpline], ['', undefined, '', '', null]);
  // The Gambia: its own Act and authority, and its own numbers (docs/legal/countries.md has the sources)
  assert.equal(COUNTRIES.GM.authority.name, 'Information Commission');
  // 1.47.0: no single emergency number in The Gambia (weekly review of 21 December 2026)
  assert.deepEqual([COUNTRIES.GM.emergency, COUNTRIES.GM.services, COUNTRIES.GM.helpline.number, COUNTRIES.GM.law.gdpr], ['', { police: '117', ambulance: '116', fire: '118' }, '199', false]);
  // a school's own choice, else the server's, else Luxembourg; an unknown code is never used
  assert.equal(countryCode({}, {}), 'LU');
  assert.equal(countryCode({ country: 'GM' }, { country: '' }), 'GM');
  assert.equal(countryCode({ country: 'GM' }, { country: 'FR' }), 'FR');
  assert.equal(countryCode({ country: 'ZZ' }, { country: 'zz' }), 'LU');
  assert.equal(countryOf({}, { country: 'GB' }).authority.name, 'ICO');
});

test('1.38.0: the privacy page names the school’s own law and authority, in every language of the page', () => {
  for (const lang of PAGE_LANGS) {
    const lu = words(privacyPage({ backupDays: 30 }, { ...SCHOOL, country: 'LU' }, lang));
    assert.match(lu, /CNPD \(cnpd\.public\.lu\)/, `LU ${lang}`);
    assert.match(lu, /(GDPR|RGPD|DSGVO) [Aa]rt\. 6/, `LU ${lang}`);
    const gm = words(privacyPage({ backupDays: 30 }, { ...SCHOOL, country: 'GM' }, lang));
    assert.match(gm, /Information Commission/, `GM ${lang}`);
    assert.match(gm, /Personal Data Protection and Privacy Act of The Gambia/, `GM ${lang}`);
    assert.doesNotMatch(gm, /section \d|Abschnitt \d|article \d|[Aa]rt\. \d/, `no section number is quoted for a law whose numbering may change (${lang})`);
    assert.doesNotMatch(gm, /CNPD|CNIL|GDPR|RGPD|DSGVO|Luxemb|Lëtzebuerg/, `a Gambian school is not told about EU law (${lang})`);
    const xx = words(privacyPage({ backupDays: 30 }, { ...SCHOOL, country: 'XX' }, lang));
    assert.doesNotMatch(xx, /CNPD|CNIL|GDPR|RGPD|DSGVO|Information Commission|ICO/, `another country: nothing is named (${lang})`);
  }
  assert.match(words(privacyPage({ backupDays: 30 }, { ...SCHOOL, country: 'FR' }, 'fr')), /CNIL \(cnil\.fr\)/);
  assert.match(words(privacyPage({ backupDays: 30 }, { ...SCHOOL, country: 'DE' }, 'de')), /Aufsichtsbehörde für den Datenschutz Ihres Bundeslandes\./);
  assert.match(words(privacyPage({ backupDays: 30 }, { ...SCHOOL, country: 'GB' }, 'en')), /UK GDPR Art\. 6[\s\S]*ICO \(ico\.org\.uk\)/);
  // Dyson-Roost reads the page in English, French or German: all five things it looks for are there for every country
  for (const code of COUNTRY_CODES) {
    for (const lang of ['en', 'fr', 'de']) {
      const page = words(privacyPage({ backupDays: 30 }, { ...SCHOOL, country: code }, lang));
      assert.equal(ROOST.filter((re) => re.test(page)).length, 5, `${code} ${lang}`);
    }
  }
});

test('1.38.0: Luxembourg unless the school or the server says otherwise; the admin chooses under School settings', async () => {
  const s = await start();
  try {
    let set = await s.call(s.admin, 'GET', '/api/admin/settings');
    assert.equal(set.json.settings.country, 'LU', 'an existing school stays as it was');
    assert.deepEqual(set.json.countries, COUNTRY_CODES);
    let me = await s.call(s.admin, 'GET', '/api/me');
    assert.deepEqual([me.json.school.country.code, me.json.school.country.emergency, me.json.school.country.authority.name, me.json.school.country.parents], ['LU', '112', 'CNPD', 'lu']);
    assert.match((await s.call(null, 'GET', '/privacy?lang=en')).text, /CNPD/);

    // a code the server does not know is ignored
    await s.call(s.admin, 'PUT', '/api/admin/settings', { country: 'ZZ' });
    assert.equal((await s.call(s.admin, 'GET', '/api/admin/settings')).json.settings.country, 'LU');

    assert.equal((await s.call(s.admin, 'PUT', '/api/admin/settings', { country: 'GM' })).status, 200);
    me = await s.call(s.admin, 'GET', '/api/me');
    const c = me.json.school.country;
    assert.deepEqual([c.code, c.emergency, c.services.ambulance, c.helpline.number, c.authority.name, c.law.gdpr, c.parents], ['GM', '', '116', '199', 'Information Commission', false, undefined]);
    const page = (await s.call(null, 'GET', '/privacy?lang=en')).text;
    assert.match(page, /Information Commission/);
    assert.doesNotMatch(page, /CNPD|GDPR/);
    const stores = await s.call(null, 'GET', '/api/public/stores');
    assert.equal(stores.json.country.code, 'GM', 'the page “What Dyson-Nestbox stores” gets the same profile');
    assert.equal((await s.call(null, 'GET', '/api/public/school')).json.school.country.code, 'GM');

    await s.call(s.admin, 'PUT', '/api/admin/settings', { country: 'XX' });
    const x = (await s.call(s.admin, 'GET', '/api/me')).json.school.country;
    assert.deepEqual([x.code, x.emergency, x.helpline, x.law.name], ['XX', '', null, '']);
  } finally { s.stop(); }
});

test('1.38.0: COUNTRY in the server settings is the default for schools that have not chosen', async () => {
  const s = await start({ country: 'gm' });
  try {
    assert.equal((await s.call(s.admin, 'GET', '/api/admin/settings')).json.settings.country, 'GM');
    assert.match((await s.call(null, 'GET', '/privacy?lang=en')).text, /Information Commission/);
    await s.call(s.admin, 'PUT', '/api/admin/settings', { country: 'LU' });
    assert.match((await s.call(null, 'GET', '/privacy?lang=en')).text, /CNPD/, 'the school’s own choice wins');
  } finally { s.stop(); }
});
