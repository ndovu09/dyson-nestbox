// A Dyson-Roost badge for this server (1.37.0).
//
// Dyson-Roost (roost.dyson-nestbox.fr, by the same maintainer as Dyson-Nestbox) checks a school's server from
// outside, once a week: HTTPS and security headers, DNS, the privacy and legal notices it publishes, that nothing
// is loaded from other sites, and whether the installed version is the newest. It checks nothing without consent:
// the server must publish the file /.well-known/dyson-roost.json. This module is that consent, as one switch:
//
//   on  – a private key is made here, the file is published (with this version, so it is right after every
//         update), and this server tells Dyson-Roost its own address once. Dyson-Roost then reads the file itself.
//   off – the file is gone (404). At its next check Dyson-Roost removes the server with its results and history.
//
// What leaves this server: its public address, in one request to Dyson-Roost, and what the file says. No name of
// a pupil, parent or member of staff, and nothing from the database. Anyone can see the server's level; the details
// and the list of things to improve open only with the private link, which holds the key. Dyson-Roost knows the
// key's SHA-256 from the file and never stores the key. Here the key is kept encrypted with the server's secret.
//
// The switch belongs to whoever runs the server: the admins of a single school, the platform owner when several
// schools share it (they share one badge, because they share the server's security).
//
// DEBUGGING: the state is in the meta table under 'roost_site'; NESTBOX_DEBUG=jobs shows the calls to Dyson-Roost.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import net from 'node:net';
import { sha256, randomToken, sealText, openText } from './security.js';
import { securityContact } from './securitytxt.js';
import { legalFor } from './legal.js';
import { debug } from './debug.js';
import { CLIENT_NAME } from './fetchout.js';

export const ROOST_ORIGIN = 'https://roost.dyson-nestbox.fr';
export const ROOST_PROJECT = 'https://codeberg.org/ndovu09/dyson-nestbox';
const KEY = 'roost_site';
const PURPOSE = 'roost-site';
const TIERS = ['working', 'bronze', 'silver', 'gold', 'platinum'];
const isoOrNull = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);

/** The public name Dyson-Roost can check: HTTPS, the usual port, a real host name. null for a test or home server. */
export function siteHost(cfg) {
  let u;
  try { u = new URL(cfg.baseUrl); } catch { return null; }
  const h = u.hostname.toLowerCase();
  if (u.protocol !== 'https:' || u.port || net.isIP(h.replace(/^\[|\]$/g, '')) || !/^[a-z0-9.-]+\.[a-z][a-z0-9-]*$/.test(h)) return null;
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.test') || h.endsWith('.internal') || h.endsWith('.lan')) return null;
  return h;
}

export function readState(db) {
  try { const s = JSON.parse(db.meta(KEY) || 'null'); return s && typeof s === 'object' ? s : {}; } catch { return {}; }
}
const writeState = (db, s) => db.meta(KEY, JSON.stringify(s));
const keyOf = (app, s) => { try { return s.key ? openText(app.cfg.secret, PURPOSE, s.key) : ''; } catch { return ''; } };

/** The school whose notices the server's pages show: the only school, or the first one when several share the server. */
export const serverSchool = (db) => db.get('SELECT * FROM schools ORDER BY id LIMIT 1') || null;
/** The language of the pages named in the file: Dyson-Roost reads English, French and German. */
const fileLang = (school) => (['en', 'fr', 'de'].includes(school?.default_lang) ? school.default_lang : 'en');

/** What /.well-known/dyson-roost.json says, or null when the switch is off (the route then answers 404). */
export function consentFile(app) {
  const host = siteHost(app.cfg);
  const s = readState(app.db);
  if (!host || !s.on || !/^[0-9a-f]{64}$/.test(s.keyHash || '')) return null;
  const lang = fileLang(serverSchool(app.db));
  return {
    consent: true,
    project: ROOST_PROJECT,
    version: app.cfg.version,
    listed: s.listed === true,
    privacyUrl: `/privacy?lang=${lang}`,
    legalUrl: `/legal?lang=${lang}`,
    detailsKeySha256: s.keyHash,
    contact: securityContact(process.env.SECURITY_CONTACT, app.cfg.baseUrl).contact,
  };
}

/** Switches the badge on (making a key the first time) or off, and sets whether the server is in the public list. */
export function setSwitch(app, { on, listed }) {
  const s = readState(app.db);
  if (on && !siteHost(app.cfg)) return null;
  if (on && !s.keyHash) Object.assign(s, newKey(app));
  s.on = !!on;
  if (listed !== undefined) s.listed = listed === true;
  if (on && !s.since) s.since = new Date().toISOString();
  if (!on) { delete s.result; delete s.asked; delete s.since; }
  writeState(app.db, s);
  return s;
}
function newKey(app) {
  const key = randomToken(32); // 43 letters, digits, - and _
  return { key: sealText(app.cfg.secret, PURPOSE, key), keyHash: sha256(key) };
}
/** A new private link: the old one stops working at Dyson-Roost's next look at the file. */
export function renewKey(app) {
  const s = readState(app.db);
  if (!s.on) return null;
  Object.assign(s, newKey(app));
  writeState(app.db, s);
  return s;
}

/** One small JSON request to Dyson-Roost and nowhere else. Never follows a redirect. → { status, json } */
async function roost(method, pathname, body) {
  const url = new URL(pathname, ROOST_ORIGIN);
  if (url.origin !== ROOST_ORIGIN) throw new Error('host_not_allowed');
  const res = await fetch(url, {
    method, redirect: 'manual', signal: AbortSignal.timeout(20000),
    headers: { 'User-Agent': CLIENT_NAME, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = (await res.text()).slice(0, 200000);
  let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, json };
}

/** Tells Dyson-Roost this server's address. It then reads the consent file itself and starts its first check. */
export async function register(app) {
  const host = siteHost(app.cfg);
  const s = readState(app.db);
  if (!host || !s.on) return 'off';
  let outcome;
  try {
    const { status } = await roost('POST', '/api/sites', { url: host });
    outcome = status === 202 ? 'queued' : status === 200 ? 'known' : status === 422 ? 'no_file' : status === 502 ? 'unreachable' : status === 429 ? 'wait' : 'error';
  } catch (e) { debug('jobs', 'roost site: register', e.message); outcome = 'network'; }
  writeState(app.db, { ...readState(app.db), asked: { at: new Date().toISOString(), outcome } });
  return outcome;
}

/** Only the fields the pages show, checked. null when Dyson-Roost does not know this server (yet). */
export function parseSite(json, host) {
  const p = json?.public;
  if (!p || typeof p !== 'object') return null;
  if (json.host !== undefined && json.host !== host) return null;
  const tier = TIERS.includes(p.tier) ? p.tier : null;
  return { tier, checkedAt: isoOrNull(p.checkedAt), expires: isoOrNull(p.expires), nextCheck: isoOrNull(json.site?.nextCheck), checking: json.site?.checking === true };
}

/** Asks Dyson-Roost for this server's level and keeps it (once a day from the jobs, and when an admin opens the page). */
export async function refreshSite(app) {
  const host = siteHost(app.cfg);
  if (!host || !readState(app.db).on) return null;
  try {
    const { status, json } = await roost('GET', `/api/sites/${host}`);
    const s = readState(app.db);
    if (status === 404) { delete s.result; s.known = false; } else if (status === 200) {
      const r = parseSite(json, host);
      if (r) { s.result = { ...r, fetched: new Date().toISOString() }; s.known = true; }
    }
    writeState(app.db, s);
    return s;
  } catch (e) { debug('jobs', 'roost site: refresh', e.message); return readState(app.db); }
}

/** Asks for a new check now (Dyson-Roost allows one an hour). */
export async function recheck(app) {
  const host = siteHost(app.cfg);
  if (!host || !readState(app.db).on) return 'off';
  try {
    const { status } = await roost('POST', `/api/sites/${host}/recheck`);
    return status === 202 ? 'queued' : status === 429 ? 'wait' : status === 404 ? 'unknown' : 'error';
  } catch { return 'network'; }
}

/** Everything the admin page shows. The private link is given only here, to the people allowed to use the switch. */
export function adminView(app) {
  const { cfg, db } = app;
  const host = siteHost(cfg);
  const s = readState(db);
  const school = serverSchool(db);
  const key = s.on ? keyOf(app, s) : '';
  return {
    available: !!host, host, on: !!s.on && !!host, listed: s.listed === true, since: s.since || null,
    version: cfg.version, schools: db.get('SELECT COUNT(*) AS n FROM schools').n,
    legalReady: !!legalFor(cfg, school).hostName, privacyNotice: !!school?.privacy_url,
    asked: s.asked || null, known: s.known ?? null, result: s.result || null,
    page: host ? `${ROOST_ORIGIN}/s/${host}` : null,
    privateLink: host && key ? `${ROOST_ORIGIN}/s/${host}#key=${key}` : null,
    badge: host ? `${ROOST_ORIGIN}/badge/site/${host}.svg` : null,
  };
}

/** For the sign-in page's Security checks card: this server's own level, while the result is still valid. */
export function publicSite(cfg, db) {
  const host = siteHost(cfg);
  const s = readState(db);
  const r = s.on && host ? s.result : null;
  if (!r?.tier || !r.expires || Date.parse(r.expires) <= Date.now()) return null;
  return { tier: r.tier, checked: r.checkedAt, url: `${ROOST_ORIGIN}/s/${host}` };
}
