// Roster sources: CSV files, iSAMS (Batch API only – the REST API is not built yet, see docs/admin/isams.md)
// and OneRoster 1.1.
// Each source is turned into the same small model, keeping only the fields
// Dyson-Nestbox needs. Everything else the source sends is dropped here.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

// ---- CSV ----------------------------------------------------------------------
export function parseCsv(text) {
  text = String(text || '').replace(/^﻿/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const delim = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

const clean = (s, n = 80) => String(s ?? '').trim().slice(0, n);
const lower = (s) => clean(s, 200).toLowerCase();

// pupils.csv columns: first_name, last_name, class, year_group, pupil_id,
//   parent1_name, parent1_email, parent2_name, parent2_email, parent_lang
// staff.csv columns:  first_name, last_name, email, role, classes (separated by ;  or |)
export function fromCsv({ pupilsCsv = '', staffCsv = '' }) {
  const roster = { classes: [], pupils: [], staff: [], contacts: [] };
  const classMap = new Map();
  const addClass = (name, year = '') => {
    const n = clean(name); if (!n) return null;
    const key = n.toLowerCase();
    if (!classMap.has(key)) { classMap.set(key, { key, name: n, yearGroup: clean(year, 20) }); }
    return key;
  };
  const contactMap = new Map();
  for (const r of parseCsv(pupilsCsv)) {
    if (!r.first_name) continue;
    const ck = addClass(r.class, r.year_group);
    const key = clean(r.pupil_id) || `${lower(r.first_name)}|${lower(r.last_name)}|${ck}`;
    roster.pupils.push({ key, firstName: clean(r.first_name, 60), lastName: clean(r.last_name, 60), yearGroup: clean(r.year_group, 20), classKeys: ck ? [ck] : [] });
    for (const n of [1, 2]) {
      const email = lower(r[`parent${n}_email`]);
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) continue;
      const [fn, ...ln] = clean(r[`parent${n}_name`], 120).split(' ');
      const c = contactMap.get(email) || { key: email, firstName: fn || email.split('@')[0], lastName: ln.join(' '), email, lang: ['en', 'fr', 'de', 'lb', 'pt', 'it'].includes(lower(r.parent_lang)) ? lower(r.parent_lang) : '', pupilKeys: [] };
      c.pupilKeys.push(key);
      contactMap.set(email, c);
    }
  }
  for (const r of parseCsv(staffCsv)) {
    const email = lower(r.email);
    if (!r.first_name || !email) continue;
    const role = ['admin', 'teacher', 'support', 'specialist'].includes(lower(r.role)) ? lower(r.role) : 'teacher';
    const classKeys = String(r.classes || '').split(/[;|]/).map((c) => addClass(c)).filter(Boolean);
    roster.staff.push({ key: email, firstName: clean(r.first_name, 60), lastName: clean(r.last_name, 60), email, role, classKeys });
  }
  roster.classes = [...classMap.values()];
  roster.contacts = [...contactMap.values()];
  return roster;
}

// ---- iSAMS ----------------------------------------------------------------------
// iSAMS returns XML-shaped JSON: single items may be objects instead of arrays, and
// attributes may appear as "@Id". These helpers smooth that over.
export function pick(obj, ...names) {
  if (!obj || typeof obj !== 'object') return undefined;
  for (const name of names) {
    const want = name.toLowerCase();
    for (const k of Object.keys(obj)) {
      const kk = k.toLowerCase().replace(/^@/, '');
      if (kk === want) {
        const v = obj[k];
        return v && typeof v === 'object' && '#text' in v ? v['#text'] : v;
      }
    }
  }
  return undefined;
}
export const arr = (x) => (Array.isArray(x) ? x : x === undefined || x === null || x === '' ? [] : [x]);
const str = (x) => (x === undefined || x === null ? '' : typeof x === 'object' ? String(x['#text'] ?? '') : String(x)).trim();

// Methods the iSAMS Batch API key needs (documented in docs/admin/isams.md):
//   Pupil Manager: Current Pupils, Contacts (Filtered)
//   HR Manager: Current Staff
//   School Manager: Forms           Teaching Manager: Sets, Set Lists
export function fromIsamsBatch(json, mapping = {}) {
  const root = pick(json, 'iSAMS') ?? json;
  const pm = pick(root, 'PupilManager');
  const hr = pick(root, 'HRManager');
  const sm = pick(root, 'SchoolManager');
  const tm = pick(root, 'TeachingManager');
  const useForms = mapping.classSource !== 'sets';
  const useSets = mapping.classSource === 'sets' || mapping.classSource === 'both';
  const years = arr(mapping.yearGroups).map(String);
  const roster = { classes: [], pupils: [], staff: [], contacts: [] };

  const staffById = new Map();
  for (const s of arr(pick(pick(hr, 'CurrentStaff'), 'StaffMember'))) {
    const email = str(pick(s, 'SchoolEmailAddress', 'EmailAddress', 'Email')).toLowerCase();
    const id = str(pick(s, 'Id')) || str(pick(s, 'UserCode'));
    const item = { key: id || email, firstName: str(pick(s, 'PreferredName', 'Forename', 'Firstname')).slice(0, 60), lastName: str(pick(s, 'Surname')).slice(0, 60), email, role: mapping.staffRole || 'teacher', classKeys: [] };
    if (!item.firstName || !email) continue;
    roster.staff.push(item);
    staffById.set(id, item);
    const code = str(pick(s, 'UserCode'));
    if (code) staffById.set(code, item);
  }

  const classByKey = new Map();
  if (useForms) {
    for (const f of arr(pick(pick(sm, 'Forms'), 'Form'))) {
      const name = str(pick(f, 'Form', 'Name', 'Code')) || str(pick(f, 'Id'));
      const year = str(pick(f, 'NationalCurriculumYear', 'NCYear', 'Year'));
      if (!name || (years.length && !years.includes(year))) continue;
      const key = 'form:' + name;
      classByKey.set(key, { key, name, yearGroup: year });
      const tutor = staffById.get(str(pick(f, 'Tutor', 'TutorId', 'TutorUserCode')));
      if (tutor) tutor.classKeys.push(key);
      const asst = staffById.get(str(pick(f, 'AssistantFormTutor', 'SecondTutor')));
      if (asst) asst.classKeys.push(key);
    }
  }
  const setPupils = new Map();
  if (useSets) {
    for (const s of arr(pick(pick(tm, 'Sets'), 'Set'))) {
      const id = str(pick(s, 'Id'));
      const name = str(pick(s, 'Name', 'SetCode', 'Code')) || id;
      const year = str(pick(s, 'NCYear', 'Year'));
      if (!id || (years.length && !years.includes(year))) continue;
      const key = 'set:' + id;
      classByKey.set(key, { key, name, yearGroup: year });
      for (const t of arr(pick(pick(s, 'Teachers'), 'Teacher'))) {
        const st = staffById.get(str(pick(t, 'StaffId', 'Id', 'UserCode')) || str(t));
        if (st) st.classKeys.push(key);
      }
    }
    for (const sl of arr(pick(pick(tm, 'SetLists'), 'SetList'))) {
      const setKey = 'set:' + str(pick(sl, 'SetId'));
      const pupil = str(pick(sl, 'SchoolId', 'PupilId'));
      if (!classByKey.has(setKey) || !pupil) continue;
      if (!setPupils.has(pupil)) setPupils.set(pupil, []);
      setPupils.get(pupil).push(setKey);
    }
  }
  roster.classes = [...classByKey.values()];

  for (const p of arr(pick(pick(pm, 'CurrentPupils'), 'Pupil'))) {
    const key = str(pick(p, 'SchoolId')) || str(pick(p, 'Id'));
    const year = str(pick(p, 'NCYear', 'Year'));
    if (!key || (years.length && !years.includes(year))) continue;
    const classKeys = [];
    const form = str(pick(p, 'Form'));
    if (useForms && form && classByKey.has('form:' + form)) classKeys.push('form:' + form);
    if (useForms && form && !classByKey.has('form:' + form) && !years.length) {
      classByKey.set('form:' + form, { key: 'form:' + form, name: form, yearGroup: year });
      roster.classes.push(classByKey.get('form:' + form));
      classKeys.push('form:' + form);
    }
    classKeys.push(...(setPupils.get(key) || []));
    roster.pupils.push({ key, firstName: (str(pick(p, 'Preferredname', 'PreferredName')) || str(pick(p, 'Forename'))).slice(0, 60), lastName: str(pick(p, 'Surname')).slice(0, 60), yearGroup: year, classKeys });
  }
  const pupilKeys = new Set(roster.pupils.map((p) => p.key));

  for (const c of arr(pick(pick(pm, 'Contacts'), 'Contact'))) {
    const email = str(pick(c, 'EmailAddress', 'Email')).toLowerCase();
    if (!email || !/@/.test(email)) continue;
    if (mapping.correspondenceOnly !== false) {
      const flag = str(pick(c, 'Correspondence', 'CorrespondenceMailMerge', 'ParentalResponsibility'));
      if (flag && /^(0|false|no|n)$/i.test(flag)) continue;
    }
    const linked = [str(pick(c, 'SchoolId', 'PupilId')), ...arr(pick(pick(c, 'Pupils'), 'Pupil')).map((x) => str(pick(x, 'SchoolId', 'Id')) || str(x))]
      .filter((k) => k && pupilKeys.has(k));
    if (!linked.length) continue;
    roster.contacts.push({
      key: str(pick(c, 'Id')) || email,
      firstName: (str(pick(c, 'Forename', 'Firstname')) || str(pick(c, 'Title'))).slice(0, 60),
      lastName: str(pick(c, 'Surname')).slice(0, 60),
      email, lang: '', pupilKeys: [...new Set(linked)],
    });
  }
  return roster;
}

/**
 * iSAMS Batch API. 1.25.0: from 2 November 2026 iSAMS accepts Batch requests only when they authenticate with the
 * key's own client secret (as the maintained spkm/isams-api client does): first an OAuth2 client-credentials token
 * from {iSAMS}/auth/connect/token (client ID = the Batch API key, scope "apiv1"), then the Batch request with that
 * token. iSAMS still wants the key in the address as well. Without a client secret the old key-only request is tried,
 * and a refusal says the secret is needed. Tokens are kept in memory only, until a minute before they expire.
 */
const isamsTokens = new Map(); // base|key → { token, until }
export async function isamsToken(f, base, key, secret) {
  const id = `${base}|${key}`;
  const have = isamsTokens.get(id);
  if (have && have.until > Date.now()) return have.token;
  const res = await f(`${base}/auth/connect/token?grant_type=client_credentials`, {
    method: 'POST', redirect: 'error',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: key, client_secret: secret, scope: 'apiv1' }).toString(),
  });
  if (!res.ok) throw new Error(res.status === 400 || res.status === 401 ? 'isams_secret_refused' : 'isams_token_http_' + res.status);
  const j = await res.json();
  if (!j.access_token) throw new Error('isams_token_failed');
  isamsTokens.set(id, { token: j.access_token, until: Date.now() + Math.max(60, Number(j.expires_in) || 3600) * 1000 - 60000 });
  return j.access_token;
}
export async function fetchIsams(app, config) {
  const f = app.fetch ?? globalThis.fetch;
  const base = String(config.url || '').replace(/\/$/, '');
  if (!/^https:\/\//.test(base)) throw new Error('isams_url_must_be_https');
  const headers = { Accept: 'application/json' };
  if (config.clientSecret) headers.Authorization = 'Bearer ' + await isamsToken(f, base, config.apiKey, config.clientSecret);
  const res = await f(`${base}/api/batch/1.0/json.ashx?apiKey=${encodeURIComponent(config.apiKey)}`, { headers, redirect: 'error' });
  if ((res.status === 401 || res.status === 403) && !config.clientSecret) throw new Error('isams_secret_needed');
  if (res.status === 401 && config.clientSecret) isamsTokens.delete(`${base}|${config.apiKey}`);
  if (!res.ok) throw new Error('isams_http_' + res.status);
  return res.json();
}

// ---- OneRoster 1.1 -------------------------------------------------------------
export async function fetchOneRoster(app, config) {
  const f = app.fetch ?? globalThis.fetch;
  const base = String(config.url || '').replace(/\/$/, '');
  if (!/^https:\/\//.test(base)) throw new Error('oneroster_url_must_be_https');
  const tokRes = await f(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64') },
    body: 'grant_type=client_credentials&scope=' + encodeURIComponent('https://purl.imsglobal.org/spec/or/v1p1/scope/roster-core.readonly'),
  });
  const tok = await tokRes.json();
  if (!tok.access_token) throw new Error('oneroster_token_failed');
  const getAll = async (pathName, key) => {
    const out = [];
    for (let offset = 0; offset < 100000; offset += 1000) {
      const r = await f(`${base}/ims/oneroster/v1p1/${pathName}?limit=1000&offset=${offset}`, { headers: { Authorization: 'Bearer ' + tok.access_token, Accept: 'application/json' } });
      if (!r.ok) throw new Error('oneroster_http_' + r.status);
      const j = await r.json();
      const items = j[key] || [];
      out.push(...items);
      if (items.length < 1000) break;
    }
    return out;
  };
  return { users: await getAll('users', 'users'), classes: await getAll('classes', 'classes'), enrollments: await getAll('enrollments', 'enrollments') };
}

export function fromOneRoster(data, mapping = {}) {
  const roster = { classes: [], pupils: [], staff: [], contacts: [] };
  const years = arr(mapping.yearGroups).map(String);
  const active = (x) => !x.status || x.status === 'active';
  const classKeys = new Set();
  for (const c of data.classes.filter(active)) {
    const year = arr(c.grades)[0] || '';
    if (years.length && !years.includes(String(year))) continue;
    roster.classes.push({ key: c.sourcedId, name: String(c.title || c.classCode || c.sourcedId).slice(0, 80), yearGroup: String(year) });
    classKeys.add(c.sourcedId);
  }
  const byUser = new Map();
  for (const e of data.enrollments.filter(active)) {
    const u = e.user?.sourcedId, c = e.class?.sourcedId;
    if (!u || !classKeys.has(c)) continue;
    if (!byUser.has(u)) byUser.set(u, []);
    byUser.get(u).push(c);
  }
  const studentIds = new Set();
  for (const u of data.users.filter(active)) {
    const role = String(u.role || '').toLowerCase();
    if (role === 'student') {
      const ck = byUser.get(u.sourcedId) || [];
      if (!ck.length) continue;
      studentIds.add(u.sourcedId);
      roster.pupils.push({ key: u.sourcedId, firstName: String(u.preferredFirstName || u.givenName || '').slice(0, 60), lastName: String(u.familyName || '').slice(0, 60), yearGroup: String(arr(u.grades)[0] || ''), classKeys: ck });
    } else if (role === 'teacher' || role === 'aide') {
      if (!u.email) continue;
      roster.staff.push({ key: u.sourcedId, firstName: String(u.givenName || '').slice(0, 60), lastName: String(u.familyName || '').slice(0, 60), email: String(u.email).toLowerCase(), role: role === 'aide' ? 'support' : 'teacher', classKeys: byUser.get(u.sourcedId) || [] });
    }
  }
  for (const u of data.users.filter(active)) {
    const role = String(u.role || '').toLowerCase();
    if (!['parent', 'guardian', 'relative'].includes(role) || !u.email) continue;
    let kids = arr(u.agents).map((a) => a.sourcedId).filter((id) => studentIds.has(id));
    if (!kids.length) kids = data.users.filter((s) => studentIds.has(s.sourcedId) && arr(s.agents).some((a) => a.sourcedId === u.sourcedId)).map((s) => s.sourcedId);
    if (!kids.length) continue;
    roster.contacts.push({ key: u.sourcedId, firstName: String(u.givenName || '').slice(0, 60), lastName: String(u.familyName || '').slice(0, 60), email: String(u.email).toLowerCase(), lang: '', pupilKeys: kids });
  }
  return roster;
}
