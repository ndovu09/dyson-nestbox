// Sign-in routes: first-run setup, passwords + 2FA, email links, invitations,
// pupil class QR codes with picture passwords, home codes, demo sessions, public info.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { countryOf } from '../countries.js';
import { securityTxt } from '../securitytxt.js';
import { publicBadges } from '../badges.js';
import { fail, readJson, sendJson, setCookie } from '../http.js';
import {
  hashSecret, verifySecret, hashPicture, passwordProblem, sha256, randomToken, newTotpSecret, totpStep,
  encryptText, decryptText, secureInt, letterCode, tokenParam,
} from '../security.js';
import { now, addMinutes, addDays, STORES, NEVER_STORED } from '../db.js';
import { publicUser, pupilName, requireUser, isStaff, staffClassIds, pupilClassIds, childIds, cleanAccess, accessibleClass, twoStepRequired, twoStepReason, sessionIsTwoStep, mustUseSchoolSignIn } from '../perms.js';
import { compose, tr } from '../mail.js';
import { queue } from '../notify.js';
import { featuresOff } from '../features.js';
import { ipInNetworks } from '../http.js';
import * as oidc from '../oidc.js';
import { parseTheme, logoUrl } from './branding.js';
import { cleanStyles } from '../../web/js/styles.js';
import { cleanContentLangs } from '../../web/js/contentlangs.js';
import { legalFor, cleanAccessibility } from '../legal.js';
import { consentState, unanswered } from '../consent.js';
import { erasePupil, eraseUser } from '../lifecycle.js';

const LANGS = ['en', 'fr', 'de', 'lb', 'pt', 'it']; // people's languages (1.9.0: Portuguese, 1.10.0: Italian)
export const PICTURES = ['🐔', '🐮', '🐶', '🐱', '🐸', '🐝', '🦊', '🐟', '🍎'];
export const AVATARS = ['🐣', '🐥', '🦉', '🐢', '🐰', '🦔', '🦋', '🐞', '🐙', '🐳', '🦄', '🐧', '🐨', '🦁', '🐯', '🐸', '🦊', '🐼', '🐬', '🦕'];

export function pictureKey(pics) {
  if (!Array.isArray(pics) || pics.length !== 3 || pics.some((n) => !Number.isInteger(n) || n < 0 || n > 8)) return null;
  return pics.join('-');
}
export function randomPictures() {
  const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const out = [];
  while (out.length < 3) out.push(pool.splice(secureInt(0, pool.length), 1)[0]); // 1.28.2: secure random
  return out;
}

/** 1.39.0: how long the code on a printed sign-in letter works. A letter travels in a school bag, so longer than an e-mailed link. */
export const LETTER_DAYS = { invite: 14, reset: 7 };

/** 1.39.0: a sign-in name for a parent without e-mail. Unique in the school, plain letters and digits so that it can
 *  be typed on any phone. 1.47.0: with three random characters at the end ("awa.jallow.k7m"), so that nobody who
 *  knows the parent's name can guess it and keep the account locked with wrong passwords (weekly review of 21 December
 *  2026). The characters leave out those that look alike (0/o, 1/l/i). Names given before 1.47.0 stay as they are. */
export const LOGIN_SUFFIX = 'abcdefghjkmnpqrstuvwxyz23456789';
export function loginNameFor(db, schoolId, firstName, lastName) {
  const plain = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  let base = [plain(firstName), plain(lastName)].filter(Boolean).join('.').slice(0, 30);
  if (base.length < 3) base = 'parent' + (base ? '.' + base : '');
  const taken = (n) => !!db.get('SELECT 1 AS x FROM users WHERE school_id = ? AND login_name = ?', schoolId, n);
  for (;;) {
    const n = base + '.' + Array.from({ length: 3 }, () => LOGIN_SUFFIX[secureInt(0, LOGIN_SUFFIX.length)]).join('');
    if (!taken(n)) return n;
  }
}

export async function sendInvite(app, db, user, school) {
  // 1.39.0: no e-mail address → the link is printed on a letter, with a code short enough to type
  const token = user.email ? randomToken(24) : letterCode();
  db.run('DELETE FROM tokens WHERE user_id = ? AND kind = ?', user.id, 'invite');
  db.run('INSERT INTO tokens(id, user_id, kind, expires_at) VALUES (?,?,?,?)', sha256(token), user.id, 'invite', addDays(now(), user.email ? 7 : LETTER_DAYS.invite));
  if (user.email) {
    const mail = compose({
      lang: user.lang, school: school.name, name: user.first_name,
      subject: tr(user.lang, 'invite_subject', { school: school.name }),
      lines: [tr(user.lang, 'invite_body', { school: school.name }), tr(user.lang, 'ignore')],
      button: { label: tr(user.lang, 'invite_button'), url: `${app.cfg.baseUrl}/#/invite/${token}` },
    });
    await app.mailer.send({ to: user.email, ...mail, schoolId: user.school_id }).catch((e) => console.error('invite mail failed', e.message));
  }
  return token;
}

/** Emails a one-time link (60 minutes) to choose a new password. byAdmin changes the wording. */
export async function sendPasswordReset(app, db, user, schoolName, { byAdmin = false } = {}) {
  const token = user.email ? randomToken(24) : letterCode(); // 1.39.0: a printed letter for an account without e-mail
  db.run("DELETE FROM tokens WHERE user_id = ? AND kind = 'reset'", user.id);
  db.run('INSERT INTO tokens(id, user_id, kind, expires_at) VALUES (?,?,?,?)', sha256(token), user.id, 'reset', user.email ? addMinutes(now(), 60) : addDays(now(), LETTER_DAYS.reset));
  const url = `${app.cfg.baseUrl}/#/reset/${token}`;
  if (user.email) {
    const mail = compose({
      lang: user.lang, school: schoolName, name: user.first_name, subject: tr(user.lang, 'reset_subject'),
      lines: [tr(user.lang, byAdmin ? 'reset_admin_body' : 'reset_body', { school: schoolName }), tr(user.lang, 'ignore')],
      button: { label: tr(user.lang, 'reset_button'), url },
    });
    await app.mailer.send({ to: user.email, ...mail, schoolId: user.school_id }).catch((e) => console.error('reset mail failed', e.message));
  }
  return url;
}

/** The school's optional front-page text (1.0.0): { enabled, title: {en…}, text: {en…} }. */
export function parseFrontInfo(json) {
  let o = {};
  try { o = JSON.parse(json || '{}') || {}; } catch {}
  const pick = (x, max) => Object.fromEntries(LANGS.map((l) => [l, String(x?.[l] || '').slice(0, max)]).filter(([, v]) => v.trim()));
  return { enabled: !!o.enabled, title: pick(o.title, 120), text: pick(o.text, 3000) };
}

function schoolPublic(s, cfg) {
  if (!s) return s;
  const front = parseFrontInfo(s.front_info);
  return {
    id: s.id, name: s.name, slug: s.slug, operator: s.operator, privacyUrl: s.privacy_url, defaultLang: s.default_lang,
    googleDomain: s.google_domain ? true : false, microsoft: s.microsoft_tenant ? true : false,
    yearEnd: s.year_end, downloadDays: s.download_days, yearState: s.year_state,
    theme: parseTheme(s.theme), logoUrl: logoUrl(s), breakMinutes: s.break_minutes || 0,
    frontInfo: front.enabled && Object.keys(front.text).length ? { title: front.title, text: front.text } : null,
    featuresOff: [...featuresOff(s)], // 1.16.2
    styles: cleanStyles(s.styles), // 1.28.0
    accessibility: cleanAccessibility(s.accessibility).enabled, // 1.28.2: the school publishes an accessibility statement
    contentLangs: cleanContentLangs(s.content_langs), // 1.44.0: the languages of the school's own content
    lowData: !!s.low_data, // 1.42.0: pictures and videos load when tapped, unless the device chose otherwise
    country: countryOf(cfg, s), // 1.38.0: the law, the authority and the numbers the pages name
  };
}

// 1.47.0: wrong passwords are counted per account AND network address. Five from one address lock that address out of
// that account for 15 minutes; the account as a whole is locked only after 20 wrong passwords in a row from anywhere.
// Before, five wrong passwords from anyone locked the account for everyone, so a person who knew a parent's sign-in
// name could keep that parent out (weekly review of 21 December 2026). The count per address is kept in memory.
export const PAIR_FAILURES = 5;
export const ACCOUNT_FAILURES = 20;
export const LOCK_MINUTES = 15;
export const pairKey = (userId, ip) => `login-pair:${userId}:${ip}`;

function checkLock(user) {
  if (user.locked_until && Date.parse(user.locked_until) > Date.now()) fail(429, 'account_locked', { until: user.locked_until });
}
function recordFailure(db, user, max, minutes) {
  const n = user.failed_logins + 1;
  db.run('UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?', n >= max ? 0 : n, n >= max ? addMinutes(now(), minutes) : null, user.id);
}

/** Classmates working together with the signed-in pupil on this tablet. */
export function partnersOut(db, ids) {
  return ids.map((id) => db.get("SELECT id, first_name, last_name, avatar FROM users WHERE id = ? AND role = 'pupil' AND status = 'active'", id)).filter(Boolean)
    .map((p) => ({ id: p.id, name: pupilName(p), firstName: p.first_name, avatar: p.avatar }));
}

export async function meInfo(ctx) {
  const { db, user } = ctx;
  const out = { user: publicUser(user), school: schoolPublic(ctx.school, ctx.app.cfg), demo: !!ctx.demo, sessionKind: ctx.sessionKind || 'full', docsUrl: ctx.app.cfg.docsUrl, donateUrl: ctx.app.cfg.donateUrl, feedbackEmail: ctx.app.cfg.feedbackEmail, feedbackBox: !!ctx.app.cfg.feedbackToken, androidApp: ctx.app.cfg.androidApp, androidLatest: ctx.app.cfg.androidLatest, version: ctx.app.cfg.version, sourceUrl: ctx.app.cfg.updateRepo || ctx.app.cfg.docsUrl || '', legal: !!legalFor(ctx.app.cfg, ctx.school).hostName };
  if (user.role === 'parent') {
    out.children = childIds(db, user.id).map((id) => {
      const p = db.get('SELECT * FROM users WHERE id = ?', id);
      const classes = db.all('SELECT c.id, c.name FROM classes c JOIN class_pupils cp ON cp.class_id = c.id WHERE cp.pupil_id = ?', id);
      return { id, name: pupilName(p), firstName: p.first_name, avatar: p.avatar, classes, status: p.status, sample: !!p.is_sample, consentToDo: !p.is_sample && unanswered(db, ctx.school, user.id, id).length > 0 };
    });
    // Parents' choices still to answer: the app shows the choices screen first (1.2.0).
    out.consentNeeded = out.children.filter((c) => c.consentToDo && c.status === 'active').map((c) => c.id);
  }
  if (isStaff(user)) {
    const ids = staffClassIds(db, user);
    out.classes = ids.length ? db.all(`SELECT id, name, year_group AS yearGroup FROM classes WHERE id IN (${ids.map(() => '?').join(',')}) ORDER BY name`, ...ids) : [];
    out.mustSetupTotp = false; // 1.28.2: set below for everyone who must use two-step sign-in
    // 1.24.0: classes this person is covering, and until when
    out.cover = db.all('SELECT c.id, c.name, v.ends_on AS endsOn FROM class_staff s JOIN class_cover v ON v.id = s.cover_id JOIN classes c ON c.id = s.class_id WHERE s.user_id = ? ORDER BY c.name', user.id);
  }
  if (user.role === 'pupil') {
    out.classes = db.all('SELECT c.id, c.name FROM classes c JOIN class_pupils cp ON cp.class_id = c.id WHERE cp.pupil_id = ?', user.id);
    out.partners = partnersOut(db, (ctx.partnerIds || []).filter((id) => id !== user.id));
    // What this pupil may do; voice recordings need every child in the group to be allowed.
    out.consent = { ...consentState(db, ctx.school, user.id).allowed };
    if ((ctx.partnerIds || []).some((id) => !consentState(db, ctx.school, id).allowed.voice)) out.consent.voice = false;
  }
  // 1.28.2: two-step sign-in, decided for the account itself (not the parent or pupil view it may be using)
  const account = ctx.account || user;
  if (!ctx.demo && twoStepRequired(account, ctx.school)) {
    out.twoStep = { required: true, reason: twoStepReason(account, ctx.school), done: sessionIsTwoStep(account, ctx.twoStep || 0), enabled: !!account.totp_enabled };
    out.mustSetupTotp = !out.twoStep.done;
  }
  // Staff who are also parents here (1.7.0): offer the other view.
  if (ctx.realRole) out.switchView = { to: 'staff', role: ctx.realRole, ...(ctx.pupilPreview ? { from: ctx.pupilPreview.as } : {}) };
  else if (isStaff(user) && !ctx.demo && db.get('SELECT 1 AS x FROM parent_links WHERE parent_id = ?', user.id)) out.switchView = { to: 'parent' };
  if (ctx.pupilPreview) out.preview = { ...ctx.pupilPreview };
  // 1.16.5: staff with classes can look at a class as a pupil sees it.
  if (isStaff(user) && !ctx.demo && out.classes?.length) out.pupilView = true;
  // 1.28.6: one "View as" menu at the top for staff – their own staff view, the parent view (only for staff
  // with their own children here) and the pupil view (only for staff with classes). Worked out from the
  // signed-in account, whichever view it is using now; family = the sample family of a class.
  const real = ctx.account || user;
  if (isStaff(real) && !ctx.demo) {
    const options = ['staff'];
    if (db.get('SELECT 1 AS x FROM parent_links WHERE parent_id = ?', real.id)) options.push('parent');
    if (staffClassIds(db, real).length) options.push('pupil');
    const current = ctx.pupilPreview ? ctx.pupilPreview.as : ctx.realRole ? 'parent' : 'staff';
    if (options.length > 1 || current !== 'staff') out.viewAs = { current, options };
  }
  return out;
}

/** "192.168.1.0/24, 10.0.0.0/8" → the same, tidied; '' if any part is not an IPv4 range or address. */
export function cleanNetworks(text) {
  const list = String(text || '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  const ok = (n) => { const m = n.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/); return !!m && m.slice(1, 5).every((o) => Number(o) <= 255) && (m[5] === undefined || Number(m[5]) <= 32); };
  return list.length && list.length <= 20 && list.every(ok) ? list.join(', ') : '';
}
/** A private address → its /24 (the school's own network); a public one → that address (the school's internet line). */
export function suggestNetwork(ip) {
  const v4 = String(ip || '').replace(/^::ffff:/, '');
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(v4)) return null;
  if (/^(127\.)/.test(v4)) return null;
  const priv = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(v4);
  return { ip: v4, range: priv ? v4.replace(/\.\d+$/, '.0/24') : `${v4}/32`, private: priv };
}

export function register(r, app) {
  const { cfg } = app;

  r.get('/api/health', () => ({ ok: true, version: cfg.version }));

  // ---- First-run setup -------------------------------------------------------
  r.get('/api/setup', (ctx) => {
    const needsSetup = !app.db.get('SELECT 1 AS x FROM users LIMIT 1');
    // 1.24.0: the network the person setting up is on, as a suggestion for "class QR codes only work at school"
    return { needsSetup, multiSchool: cfg.multiSchool, network: needsSetup ? suggestNetwork(ctx.ip) : undefined };
  });
  r.post('/api/setup', async (ctx) => {
    if (app.db.get('SELECT 1 AS x FROM users LIMIT 1')) fail(409, 'already_set_up');
    const b = await readJson(ctx.req);
    const expected = app.db.meta('setup_token_hash');
    if (!expected || sha256(b.setupToken || '') !== expected) fail(403, 'bad_setup_token');
    const prob = passwordProblem(b.password); if (prob) fail(400, prob);
    if (!b.firstName || !b.email) fail(400, 'missing_fields');
    const lang = LANGS.includes(b.lang) ? b.lang : 'en';
    const email = String(b.email).trim().toLowerCase();
    let user;
    app.db.tx(() => {
      if (cfg.multiSchool) {
        const id = app.db.insert("INSERT INTO users(school_id, role, first_name, last_name, email, password_hash, lang) VALUES (NULL,'platform',?,?,?,?,?)",
          b.firstName, b.lastName || '', email, hashSecret(b.password), lang);
        user = app.db.get('SELECT * FROM users WHERE id = ?', id);
      } else {
        if (!b.schoolName) fail(400, 'missing_fields');
        const slug = String(b.schoolName).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'school';
        const sid = app.db.insert('INSERT INTO schools(name, slug, default_lang, operator) VALUES (?,?,?,?)', b.schoolName, slug, lang, b.operator || b.schoolName);
        // 1.24.0: the school's networks, or an explicit "anywhere" – asked in the setup wizard
        if (b.networkChoice === 'school') {
          const nets = cleanNetworks(b.classCodeNetworks);
          if (!nets) fail(400, 'bad_networks');
          app.db.run('UPDATE schools SET class_code_networks = ? WHERE id = ?', nets, sid);
        }
        const id = app.db.insert("INSERT INTO users(school_id, role, first_name, last_name, email, password_hash, lang) VALUES (?,'admin',?,?,?,?,?)",
          sid, b.firstName, b.lastName || '', email, hashSecret(b.password), lang);
        user = app.db.get('SELECT * FROM users WHERE id = ?', id);
      }
    });
    app.db.meta('setup_token_hash', '');
    app.createSession(ctx, user);
    return { ok: true };
  }, { noDemo: true });

  // ---- Email + password ------------------------------------------------------
  // A password check for an address with no account, so the answer takes as long either way (1.28.2).
  const DUMMY_HASH = hashSecret(randomToken(16));
  /** 1.28.2: checks a code against the person's authenticator; each code works once (no replay within its 90 s). */
  app.checkTotp = (db, user, code, secret = user.totp_secret) => {
    if (!secret) return false;
    let plain; try { plain = decryptText(cfg.secret, 'totp', secret); } catch { return false; }
    const step = totpStep(plain, code);
    if (step === null || step <= (user.totp_last || 0)) return false;
    db.run('UPDATE users SET totp_last = ? WHERE id = ?', step, user.id);
    user.totp_last = step;
    return true;
  };

  r.post('/api/login', async (ctx) => {
    const b = await readJson(ctx.req);
    if (!app.limiter.hit('login:' + ctx.ip, 20, 10 * 60000)) fail(429, 'too_many_attempts');
    const email = String(b.email || '').trim().toLowerCase();
    if (!email || !b.password) fail(400, 'missing_fields');
    // 1.39.0: a parent without e-mail signs in with the sign-in name from their letter (no "@" in it)
    const column = email.includes('@') ? 'u.email' : 'u.login_name';
    let candidates = app.db.all(`SELECT u.*, s.slug, s.name AS school_name FROM users u LEFT JOIN schools s ON s.id = u.school_id WHERE ${column} = ? AND u.status IN ('active','leaving') AND u.paused = 0 AND u.role != 'pupil'`, email);
    if (b.school) candidates = candidates.filter((c) => c.slug === b.school);
    if (!candidates.length) { verifySecret(b.password, DUMMY_HASH); fail(401, 'wrong_email_or_password'); }
    const ok = [];
    let locked = null;
    for (const c of candidates) {
      const right = !!c.password_hash && verifySecret(b.password, c.password_hash);
      const pair = pairKey(c.id, ctx.ip);
      // 1.28.2: a locked account says so only to someone who knows its password; anyone else gets the usual answer
      if (c.locked_until && Date.parse(c.locked_until) > Date.now()) { if (right) locked = c.locked_until; continue; }
      // 1.47.0: this address has typed five wrong passwords for this account – it waits; other addresses are not affected
      if (app.limiter.blocked(pair, PAIR_FAILURES)) { if (right) locked = app.limiter.until(pair); continue; }
      if (right) ok.push(c);
      else { app.limiter.hit(pair, PAIR_FAILURES, LOCK_MINUTES * 60000); recordFailure(app.db, c, ACCOUNT_FAILURES, LOCK_MINUTES); }
    }
    if (!ok.length && locked) fail(429, 'account_locked', { until: locked });
    if (!ok.length) fail(401, 'wrong_email_or_password');
    if (ok.length > 1) fail(409, 'choose_school', { schools: ok.map((c) => ({ slug: c.slug, name: c.school_name })) });
    const user = ok[0];
    // 1.30.0: staff of a school that uses its Microsoft or Google accounts sign in there (asked only after the right
    // password, so this tells nothing to someone guessing). Admins with two-step sign-in keep a way in.
    if (mustUseSchoolSignIn(user, app.db.get('SELECT staff_sign_in FROM schools WHERE id = ?', user.school_id))) fail(403, 'use_school_sign_in');
    if (user.totp_enabled) {
      if (!b.totp) fail(401, 'totp_required');
      if (!app.checkTotp(app.db, user, b.totp)) { recordFailure(app.db, user, 5, 15); fail(401, 'wrong_totp'); }
    }
    const token = app.createSession(ctx, user, { returnToken: b.client === 'app', twoStep: user.totp_enabled ? 1 : 0 });
    return b.client === 'app' ? { ok: true, token } : { ok: true };
  }, { noDemo: true });

  r.post('/api/logout', (ctx) => {
    // 1.16.5: "I'm finished" in the pupil view (and signing out in the family view) goes back to the staff account.
    if (ctx.pupilPreview) {
      ctx.db.run("UPDATE sessions SET acting_role = '', acting_pupil = NULL WHERE id = ?", ctx.sessionId);
      return { ok: true, backToStaff: true };
    }
    if (ctx.demo) app.demos.end(ctx.demo.id);
    app.endSession(ctx);
    return { ok: true };
  });

  r.get('/api/me', async (ctx) => {
    if (!ctx.user) return { user: null };
    return meInfo(ctx);
  });

  r.put('/api/me', async (ctx) => {
    const u = requireUser(ctx);
    const b = await readJson(ctx.req);
    if (b.lang && LANGS.includes(b.lang)) ctx.db.run('UPDATE users SET lang = ? WHERE id = ?', b.lang, u.id);
    if (b.digest && ['instant', 'daily', 'weekly', 'none'].includes(b.digest) && u.role !== 'pupil') ctx.db.run('UPDATE users SET digest = ? WHERE id = ?', b.digest, u.id);
    if (b.weeklySummary !== undefined && u.role === 'parent') ctx.db.run('UPDATE users SET weekly_summary = ? WHERE id = ?', b.weeklySummary ? 1 : 0, u.id);
    if (b.weeklyPicture !== undefined && u.role === 'parent') ctx.db.run('UPDATE users SET weekly_picture = ? WHERE id = ?', b.weeklyPicture ? 1 : 0, u.id);
    if (b.firstName && u.role !== 'pupil') ctx.db.run('UPDATE users SET first_name = ?, last_name = ? WHERE id = ?', String(b.firstName).slice(0, 60), String(b.lastName || '').slice(0, 60), u.id);
    if (b.access !== undefined) ctx.db.run('UPDATE users SET access = ? WHERE id = ?', JSON.stringify(cleanAccess(b.access)), u.id);
    return { ok: true };
  });

  // A sample pupil and its sample family go together (1.18.0).
  function eraseSample(pupilId) {
    for (const p of app.db.all("SELECT u.id FROM users u JOIN parent_links l ON l.parent_id = u.id WHERE l.pupil_id = ? AND u.is_sample = 1", pupilId)) eraseUser(app, app.db, p.id);
    erasePupil(app, app.db, pupilId);
  }
  app.eraseSample = eraseSample;

  // Switch between the staff view and the parent view (1.7.0) without signing out.
  r.post('/api/me/view', async (ctx) => {
    requireUser(ctx);
    if (!ctx.sessionId) fail(400, 'not_available_in_demo');
    const real = ctx.db.get('SELECT * FROM users WHERE id = ?', ctx.realUser?.id || ctx.user.id);
    const b = await readJson(ctx.req);
    if (!isStaff(real)) fail(403, 'forbidden');
    if (b.as === 'parent') {
      if (!ctx.db.get('SELECT 1 AS x FROM parent_links WHERE parent_id = ?', real.id)) fail(400, 'not_a_parent');
      ctx.db.run("UPDATE sessions SET acting_role = 'parent', acting_pupil = NULL WHERE id = ?", ctx.sessionId);
    } else if (b.as === 'pupil' || b.as === 'family') {
      // 1.16.5: each class has one sample pupil, made the first time someone opens its pupil view. It has no
      // family and no sign-in pictures, cannot be picked on the class QR code, and its work goes to the class's
      // approval list like any pupil's, so staff can try everything.
      // 1.18.0: the "Family view" adds a sample parent of that sample pupil (no email, never on any list), so
      // staff see what families see: the sample pupil's approved work, the class story and announcements.
      const c = accessibleClass(ctx.db, real, b.classId);
      if (!c || c.archived) fail(404, 'class_not_found');
      const clean = (v, d) => String(v || d).replace(/[<>]/g, '').trim().slice(0, 40) || d;
      let sample = ctx.db.get('SELECT u.id FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.is_sample = 1 AND u.status = \'active\'', c.id);
      // "Start again": the sample pupil, its sample family and all its work are deleted, and new ones are made.
      if (sample && b.reset) { eraseSample(sample.id); sample = null; }
      if (!sample) {
        const id = ctx.db.insert("INSERT INTO users(school_id, role, first_name, avatar, lang, is_sample) VALUES (?, 'pupil', ?, '🧪', ?, 1)", real.school_id, clean(b.name, 'Sample pupil'), real.lang || 'en');
        ctx.db.run('INSERT INTO class_pupils(class_id, pupil_id) VALUES (?,?)', c.id, id);
        sample = { id };
      }
      let actAs = sample.id;
      if (b.as === 'family') {
        let fam = ctx.db.get("SELECT u.id FROM users u JOIN parent_links l ON l.parent_id = u.id WHERE l.pupil_id = ? AND u.is_sample = 1 AND u.role = 'parent'", sample.id);
        if (!fam) {
          const id = ctx.db.insert("INSERT INTO users(school_id, role, first_name, avatar, lang, is_sample, digest) VALUES (?, 'parent', ?, '🧪', ?, 1, 'none')", real.school_id, clean(b.familyName, 'Sample family'), real.lang || 'en');
          ctx.db.run('INSERT INTO parent_links(parent_id, pupil_id, responsible) VALUES (?,?,1)', id, sample.id);
          fam = { id };
        }
        actAs = fam.id;
      }
      ctx.db.run('UPDATE sessions SET acting_role = ?, acting_pupil = ? WHERE id = ?', b.as, actAs, ctx.sessionId);
    } else ctx.db.run("UPDATE sessions SET acting_role = '', acting_pupil = NULL WHERE id = ?", ctx.sessionId);
    app.audit(ctx, 'view_switched', ['parent', 'pupil', 'family'].includes(b.as) ? b.as : 'staff');
    return { ok: true };
  }, { noDemo: true });

  r.post('/api/me/password', async (ctx) => {
    const u = requireUser(ctx);
    if (u.role === 'pupil') fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    if (u.password_hash && !verifySecret(b.current || '', u.password_hash)) fail(401, 'wrong_password');
    const prob = passwordProblem(b.next); if (prob) fail(400, prob);
    ctx.db.run('UPDATE users SET password_hash = ? WHERE id = ?', hashSecret(b.next), u.id);
    ctx.db.run('DELETE FROM sessions WHERE user_id = ? AND id != ?', u.id, ctx.sessionId || '');
    app.audit(ctx, 'password_changed', u.id);
    return { ok: true };
  }, { noDemo: true });

  // 1.28.2: setting up (or replacing) two-step sign-in asks for the password, and for a current code when it is
  // already on. The new key waits in totp_pending: the old protection stays until the new app's first code is typed.
  r.post('/api/me/totp/setup', async (ctx) => {
    const u = ctx.account || requireUser(ctx);
    requireUser(ctx);
    if (u.role === 'pupil') fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    if (!app.limiter.hit('totp:' + u.id, 10, 15 * 60000)) fail(429, 'too_many_attempts');
    if (u.password_hash && !verifySecret(b.password || '', u.password_hash)) fail(401, 'wrong_password');
    if (u.totp_enabled && !app.checkTotp(ctx.db, u, b.code)) fail(400, 'wrong_totp');
    const secret = newTotpSecret();
    ctx.db.run('UPDATE users SET totp_pending = ? WHERE id = ?', encryptText(cfg.secret, 'totp', secret), u.id);
    const label = encodeURIComponent(`Dyson-Nestbox:${u.email}`);
    return { secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=Dyson-Nestbox&algorithm=SHA1&digits=6&period=30` };
  }, { noDemo: true });
  r.post('/api/me/totp/enable', async (ctx) => {
    requireUser(ctx);
    const u = ctx.account || ctx.user;
    const b = await readJson(ctx.req);
    if (!app.limiter.hit('totp:' + u.id, 10, 15 * 60000)) fail(429, 'too_many_attempts');
    if (!u.totp_pending || !app.checkTotp(ctx.db, u, b.code, u.totp_pending)) fail(400, 'wrong_totp');
    ctx.db.run('UPDATE users SET totp_secret = totp_pending, totp_pending = NULL, totp_enabled = 1 WHERE id = ?', u.id);
    // This session has just proved the second step; every other session of this account is signed out.
    if (ctx.sessionId) {
      ctx.db.run('UPDATE sessions SET two_step = 1 WHERE id = ?', ctx.sessionId);
      ctx.db.run('DELETE FROM sessions WHERE user_id = ? AND id != ?', u.id, ctx.sessionId);
    }
    app.audit(ctx, u.totp_enabled ? 'totp_replaced' : 'totp_enabled', u.id);
    return { ok: true };
  }, { noDemo: true });
  r.post('/api/me/totp/disable', async (ctx) => {
    requireUser(ctx);
    const u = ctx.account || ctx.user;
    const b = await readJson(ctx.req);
    if (twoStepRequired(u, ctx.school)) fail(403, 'two_factor_needed_for_role');
    if (u.password_hash && !verifySecret(b.password || '', u.password_hash)) fail(401, 'wrong_password');
    if (!u.totp_enabled || !app.checkTotp(ctx.db, u, b.code)) fail(400, 'wrong_totp');
    ctx.db.run('UPDATE users SET totp_enabled = 0, totp_secret = NULL, totp_pending = NULL WHERE id = ?', u.id);
    app.audit(ctx, 'totp_disabled', u.id);
    return { ok: true };
  }, { noDemo: true });

  // ---- Email sign-in links (mainly for parents) ------------------------------
  r.post('/api/magic-link', async (ctx) => {
    const b = await readJson(ctx.req);
    const email = String(b.email || '').trim().toLowerCase();
    if (!app.limiter.hit('magic:' + ctx.ip, 10, 15 * 60000) || !app.limiter.hit('magic:' + email, 3, 15 * 60000)) fail(429, 'too_many_attempts');
    const users = app.db.all("SELECT u.*, s.name AS school_name, s.staff_sign_in FROM users u JOIN schools s ON s.id = u.school_id WHERE u.email = ? AND u.status IN ('active','leaving') AND u.paused = 0 AND u.role IN ('parent','teacher','support','specialist') AND u.totp_enabled = 0", email);
    for (const u of users) {
      if (mustUseSchoolSignIn(u, u)) continue; // 1.30.0: staff who sign in with the school's Microsoft or Google account
      const token = randomToken(24);
      app.db.run('INSERT INTO tokens(id, user_id, kind, expires_at) VALUES (?,?,?,?)', sha256(token), u.id, 'magic', addMinutes(now(), 15));
      const mail = compose({
        lang: u.lang, school: u.school_name, name: u.first_name, subject: tr(u.lang, 'magic_subject'),
        lines: [tr(u.lang, 'magic_body'), tr(u.lang, 'ignore')],
        button: { label: tr(u.lang, 'magic_button'), url: `${cfg.baseUrl}/#/magic/${token}` },
      });
      await app.mailer.send({ to: u.email, ...mail, schoolId: u.school_id }).catch((e) => console.error('magic mail failed', e.message));
    }
    return { ok: true }; // same answer whether or not the address exists
  }, { noDemo: true });
  r.post('/api/magic-link/redeem', async (ctx) => {
    const b = await readJson(ctx.req);
    const t = app.db.get("SELECT * FROM tokens WHERE id = ? AND kind = 'magic' AND used = 0", sha256(b.token || ''));
    if (!t || Date.parse(t.expires_at) < Date.now()) fail(400, 'link_expired');
    app.db.run('UPDATE tokens SET used = 1 WHERE id = ?', t.id);
    const user = app.db.get("SELECT * FROM users WHERE id = ? AND status IN ('active','leaving') AND paused = 0", t.user_id);
    if (!user) fail(400, 'link_expired');
    if (mustUseSchoolSignIn(user, app.db.get('SELECT staff_sign_in FROM schools WHERE id = ?', user.school_id))) fail(403, 'use_school_sign_in'); // 1.30.0: a link sent before the change
    const token = app.createSession(ctx, user, { returnToken: b.client === 'app' });
    return b.client === 'app' ? { ok: true, token } : { ok: true };
  }, { noDemo: true });

  // ---- Forgotten passwords ---------------------------------------------------------
  // Same answer whether or not the address exists. Two-step sign-in still applies afterwards.
  r.post('/api/password-reset', async (ctx) => {
    const b = await readJson(ctx.req);
    const email = String(b.email || '').trim().toLowerCase();
    if (!app.limiter.hit('reset:' + ctx.ip, 10, 15 * 60000) || !app.limiter.hit('reset:' + email, 3, 60 * 60000)) fail(429, 'too_many_attempts');
    const users = app.db.all("SELECT u.*, s.name AS school_name FROM users u LEFT JOIN schools s ON s.id = u.school_id WHERE u.email = ? AND u.status IN ('active','leaving') AND u.paused = 0 AND u.role != 'pupil'", email);
    for (const u of users) {
      // 1.30.0: no password to reset for staff who sign in with the school's Microsoft or Google account
      if (mustUseSchoolSignIn(u, app.db.get('SELECT staff_sign_in FROM schools WHERE id = ?', u.school_id))) continue;
      await sendPasswordReset(app, app.db, u, u.school_name || 'Dyson-Nestbox');
    }
    return { ok: true };
  }, { noDemo: true });
  const resetToken = (token) => {
    const t = app.db.get("SELECT * FROM tokens WHERE id = ? AND kind = 'reset' AND used = 0", sha256(tokenParam(token)));
    if (!t || Date.parse(t.expires_at) < Date.now()) fail(404, 'link_expired');
    const u = app.db.get("SELECT * FROM users WHERE id = ? AND status IN ('active','leaving') AND paused = 0", t.user_id);
    if (!u) fail(404, 'link_expired');
    return { t, u };
  };
  r.get('/api/password-reset/:token', (ctx) => {
    if (!app.limiter.hit('token:' + ctx.ip, 40, 15 * 60000)) fail(429, 'too_many_attempts'); // 1.39.0: codes can be typed, so guesses are counted
    const { u } = resetToken(ctx.params.token);
    return { firstName: u.first_name, email: u.email, loginName: u.login_name || '', lang: u.lang };
  }, { noDemo: true });
  r.post('/api/password-reset/:token', async (ctx) => {
    if (!app.limiter.hit('reset-use:' + ctx.ip, 20, 15 * 60000)) fail(429, 'too_many_attempts');
    const { t, u } = resetToken(ctx.params.token);
    if (mustUseSchoolSignIn(u, app.db.get('SELECT staff_sign_in FROM schools WHERE id = ?', u.school_id))) fail(403, 'use_school_sign_in'); // 1.30.0
    const b = await readJson(ctx.req);
    const prob = passwordProblem(b.password); if (prob) fail(400, prob);
    app.db.run('UPDATE users SET password_hash = ?, failed_logins = 0, locked_until = NULL WHERE id = ?', hashSecret(b.password), u.id);
    app.limiter.clear(pairKey(u.id, '')); // 1.47.0: a new password ends the waiting of every address
    app.db.run('UPDATE tokens SET used = 1 WHERE id = ?', t.id);
    app.db.run('DELETE FROM sessions WHERE user_id = ?', u.id); // sign out everywhere else
    app.db.run('INSERT INTO audit(school_id, actor_id, action, target) VALUES (?,?,?,?)', u.school_id, u.id, 'password_reset', String(u.id));
    if (u.totp_enabled) return { ok: true, signIn: true }; // still needs the two-step code
    app.createSession(ctx, u);
    return { ok: true };
  }, { noDemo: true });

  // ---- Invitations -----------------------------------------------------------
  r.get('/api/invite/:token', (ctx) => {
    if (!app.limiter.hit('token:' + ctx.ip, 40, 15 * 60000)) fail(429, 'too_many_attempts'); // 1.39.0
    const t = app.db.get("SELECT * FROM tokens WHERE id = ? AND kind = 'invite' AND used = 0", sha256(tokenParam(ctx.params.token)));
    if (!t || Date.parse(t.expires_at) < Date.now()) fail(404, 'invite_expired');
    const u = app.db.get('SELECT u.*, s.name AS school_name, s.slug, s.staff_sign_in, s.google_domain, s.microsoft_tenant FROM users u JOIN schools s ON s.id = u.school_id WHERE u.id = ?', t.user_id);
    const out = { firstName: u.first_name, email: u.email, loginName: u.login_name || '', role: u.role, school: u.school_name, lang: u.lang };
    // 1.30.0: staff of a school that uses Microsoft or Google sign-in start there instead of choosing a password
    if (mustUseSchoolSignIn(u, u)) out.schoolSignIn = { slug: u.slug, google: !!cfg.oidc.google && !!u.google_domain, microsoft: !!cfg.oidc.microsoft && !!u.microsoft_tenant };
    return out;
  }, { noDemo: true });
  r.post('/api/invite/:token', async (ctx) => {
    if (!app.limiter.hit('token-use:' + ctx.ip, 20, 15 * 60000)) fail(429, 'too_many_attempts'); // 1.39.0
    const t = app.db.get("SELECT * FROM tokens WHERE id = ? AND kind = 'invite' AND used = 0", sha256(tokenParam(ctx.params.token)));
    if (!t || Date.parse(t.expires_at) < Date.now()) fail(404, 'invite_expired');
    const b = await readJson(ctx.req);
    const invited = app.db.get('SELECT u.*, s.staff_sign_in FROM users u JOIN schools s ON s.id = u.school_id WHERE u.id = ?', t.user_id);
    if (mustUseSchoolSignIn(invited, invited)) fail(403, 'use_school_sign_in'); // 1.30.0
    const prob = passwordProblem(b.password); if (prob) fail(400, prob);
    const lang = LANGS.includes(b.lang) ? b.lang : null;
    app.db.run("UPDATE users SET password_hash = ?, status = 'active', lang = COALESCE(?, lang) WHERE id = ?", hashSecret(b.password), lang, t.user_id);
    app.db.run('UPDATE tokens SET used = 1 WHERE id = ?', t.id);
    const user = app.db.get('SELECT * FROM users WHERE id = ?', t.user_id);
    app.createSession(ctx, user);
    return { ok: true };
  }, { noDemo: true });

  // ---- Pupils: class QR code + picture password ------------------------------
  function classByToken(ctx) {
    const c = ctx.db.get('SELECT c.*, s.class_code_networks FROM classes c JOIN schools s ON s.id = c.school_id WHERE c.qr_token = ? AND c.archived = 0', ctx.params.token);
    if (!c) fail(404, 'class_code_not_found');
    if (!ctx.demo && !ipInNetworks(ctx.ip, c.class_code_networks)) fail(403, 'school_network_only');
    return c;
  }
  r.get('/api/class-code/:token', (ctx) => {
    if (!app.limiter.hit('code:' + ctx.ip, 60, 60000)) fail(429, 'too_many_attempts');
    const c = classByToken(ctx);
    const pupils = ctx.db.all("SELECT u.id, u.first_name, u.last_name, u.avatar FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name", c.id);
    return { className: c.name, mode: c.sign_in_mode, pictures: PICTURES, pupils: pupils.map((p) => ({ id: p.id, name: pupilName(p), avatar: p.avatar })) };
  });

  // Picture passwords are small (3 of 9 pictures), so on top of the 5-minute lock-out
  // each pupil allows at most 20 wrong tries a day. Teachers can unlock or give new pictures.
  const PUPIL_DAILY_FAILURES = 20;
  // 1.16.1: when a pupil reaches the daily limit, the class's staff are told; when several pupils of one class do
  // in a day, someone may be guessing with a photographed class QR code, so they are asked to renew it.
  function tellLocked(ctx, pupil, cls) {
    if (ctx.demo) return;
    const classes = cls ? [cls] : ctx.db.all('SELECT c.* FROM classes c JOIN class_pupils cp ON cp.class_id = c.id WHERE cp.pupil_id = ? AND c.archived = 0', pupil.id);
    for (const c of classes) {
      const staff = ctx.db.all('SELECT user_id AS id FROM class_staff WHERE class_id = ?', c.id).map((x) => x.id);
      app.limiter.hit('class-locks:' + c.id, 1000, 24 * 3600000);
      const many = app.limiter.blocked('class-locks:' + c.id, 3) && !app.limiter.blocked('class-locks-told:' + c.id, 1);
      if (many) app.limiter.hit('class-locks-told:' + c.id, 1, 24 * 3600000);
      for (const id of staff) {
        queue(ctx.db, pupil.school_id, id, 'pupil_locked', { pupil: pupilName(pupil), class: c.name });
        if (many) queue(ctx.db, pupil.school_id, id, 'class_code_guessing', { class: c.name });
      }
      if (many) app.audit?.(ctx, 'class_code_guessing', String(c.id));
    }
  }
  function checkPupilSecret(ctx, pupil, mode, b, cls = null) {
    checkLock(pupil);
    const dailyKey = `pupil-fail:${ctx.demo ? 'demo:' : ''}${pupil.id}`;
    if (app.limiter.blocked(dailyKey, PUPIL_DAILY_FAILURES)) fail(429, 'account_locked');
    let ok = mode === 'none';
    if (mode === 'picture') { const k = pictureKey(b.pictures); ok = !!k && !!pupil.picture_hash && verifySecret(k, pupil.picture_hash); }
    if (mode === 'pin') ok = /^\d{4}$/.test(String(b.pin || '')) && !!pupil.pin_hash && verifySecret(String(b.pin), pupil.pin_hash);
    if (!ok) {
      app.limiter.hit(dailyKey, PUPIL_DAILY_FAILURES, 24 * 3600000);
      if (app.limiter.blocked(dailyKey, PUPIL_DAILY_FAILURES)) tellLocked(ctx, pupil, cls);
      recordFailure(ctx.db, pupil, 5, 5); fail(401, 'try_again');
    }
  }
  function pupilLogin(ctx, pupil, mode, b, cls = null) {
    checkPupilSecret(ctx, pupil, mode, b, cls);
    if (ctx.demo) { ctx.demo.partners = []; return { ok: true }; }
    const token = app.createSession(ctx, pupil, { kind: 'pupil', returnToken: b.client === 'app' });
    return b.client === 'app' ? { ok: true, token } : { ok: true };
  }
  r.post('/api/class-code/:token/login', async (ctx) => {
    if (!app.limiter.hit('pupil:' + ctx.ip, 60, 10 * 60000)) fail(429, 'too_many_attempts');
    const c = classByToken(ctx);
    const b = await readJson(ctx.req);
    const pupil = ctx.db.get("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.id = ? AND u.status = 'active' AND u.is_sample = 0", c.id, Number(b.pupilId));
    if (!pupil) fail(404, 'pupil_not_found');
    const out = pupilLogin(ctx, pupil, c.sign_in_mode, b, c);
    if (ctx.demo) { ctx.demo.userId = pupil.id; }
    return out;
  });

  // Working together (1.1.0): after the first pupil signs in with the class code, classmates
  // add themselves with their own pictures (or PIN). Up to 4 pupils share the tablet; work they
  // add goes into each of their nests. Only on the class code (at school), never with home codes.
  const MAX_PARTNERS = 3;
  r.post('/api/class-code/:token/partner', async (ctx) => {
    if (!app.limiter.hit('pupil:' + ctx.ip, 60, 10 * 60000)) fail(429, 'too_many_attempts');
    const me = requireUser(ctx, ['pupil']);
    const c = classByToken(ctx);
    if (!ctx.db.get('SELECT 1 AS x FROM class_pupils WHERE class_id = ? AND pupil_id = ?', c.id, me.id)) fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const pupil = ctx.db.get("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.id = ? AND u.status = 'active' AND u.is_sample = 0", c.id, Number(b.pupilId));
    if (!pupil || pupil.id === me.id) fail(404, 'pupil_not_found');
    const partners = (ctx.partnerIds || []).filter((id) => id !== pupil.id);
    if (partners.length >= MAX_PARTNERS) fail(400, 'group_full');
    checkPupilSecret(ctx, pupil, c.sign_in_mode, b, c);
    // A child whose parents have not agreed yet can't add work, so can't join a group either (1.2.0).
    if (!consentState(ctx.db, ctx.school, pupil.id).allowed.account) fail(403, 'consent_needed_partner', { name: pupil.first_name });
    partners.push(pupil.id);
    if (ctx.demo) ctx.demo.partners = partners;
    else ctx.db.run('UPDATE sessions SET partners = ? WHERE id = ?', JSON.stringify(partners), ctx.sessionId);
    app.audit(ctx, 'pupil_joined_group', pupil.id);
    return { partners: partnersOut(ctx.db, partners) };
  });

  r.get('/api/home-code/:code', (ctx) => {
    if (!app.limiter.hit('code:' + ctx.ip, 60, 60000)) fail(429, 'too_many_attempts');
    const p = ctx.db.get("SELECT * FROM users WHERE home_code = ? AND role = 'pupil' AND status = 'active'", ctx.params.code);
    if (!p) fail(404, 'home_code_not_found');
    const mode = p.pin_hash && !p.picture_hash ? 'pin' : 'picture';
    return { name: pupilName(p), avatar: p.avatar, mode, pictures: PICTURES };
  });
  r.post('/api/home-code/:code/login', async (ctx) => {
    if (!app.limiter.hit('pupil:' + ctx.ip, 60, 10 * 60000)) fail(429, 'too_many_attempts');
    const p = ctx.db.get("SELECT * FROM users WHERE home_code = ? AND role = 'pupil' AND status = 'active'", ctx.params.code);
    if (!p) fail(404, 'home_code_not_found');
    const b = await readJson(ctx.req);
    const mode = p.pin_hash && !p.picture_hash ? 'pin' : 'picture';
    const out = pupilLogin(ctx, p, mode, b);
    if (ctx.demo) ctx.demo.userId = p.id;
    return out;
  });

  // ---- Demo ------------------------------------------------------------------
  r.post('/api/demo/start', async (ctx) => {
    if (!app.demos) fail(404, 'demo_disabled');
    const b = await readJson(ctx.req);
    const d = app.demos.start(b.role);
    // Show the demo in the language the visitor chose on the sign-in page.
    if (LANGS.includes(b.lang)) d.db.run("UPDATE users SET lang = ?", b.lang);
    setCookie(ctx.res, 'nb_demo', d.id, { secure: cfg.secureCookies, maxAge: 2 * 3600 });
    setCookie(ctx.res, 'nb_session', '', { secure: cfg.secureCookies, maxAge: 0 });
    return { ok: true, classToken: d.classToken };
  });
  r.post('/api/demo/switch', async (ctx) => {
    if (!ctx.demo) fail(400, 'not_in_demo');
    const b = await readJson(ctx.req);
    app.demos.switchRole(ctx.demo, b.role);
    return { ok: true };
  });

  // ---- Public information (transparency) -------------------------------------
  r.get('/.well-known/dyson-nestbox.json', (ctx) => {
    const schools = app.db.all('SELECT * FROM schools ORDER BY id LIMIT 50');
    const body = {
      // "app" is a fixed value the apps check, so it keeps its original spelling "Dyson Nestbox" (1.33.1)
      // even though the name is now written Dyson-Nestbox everywhere people read it.
      // apiVersion / minAppVersion: what the Android app checks before connecting (1.3.0).
      app: 'Dyson Nestbox', version: cfg.version, api: 1, apiVersion: 1, minAppVersion: 1, baseUrl: cfg.baseUrl, languages: LANGS,
      multiSchool: cfg.multiSchool, demo: !!app.demos,
      signIn: { password: true, emailLink: true, google: !!cfg.oidc.google, microsoft: !!cfg.oidc.microsoft },
      schools: schools.map((s) => ({ name: s.name, slug: s.slug, operator: s.operator, privacyUrl: s.privacy_url || `${cfg.baseUrl}/#/privacy`,
        logoUrl: logoUrl(s) ? cfg.baseUrl + logoUrl(s) : null, theme: parseTheme(s.theme) })),
      source: cfg.updateRepo || cfg.docsUrl || '',
    };
    sendJson(ctx.res, 200, body);
  });
  // Android App Links: lets the Dyson-Nestbox app open links to this server directly. Set
  // ANDROID_CERT_SHA256 to the app's signing certificate fingerprint(s), comma separated (1.3.0).
  r.get('/.well-known/assetlinks.json', (ctx) => {
    const prints = String(process.env.ANDROID_CERT_SHA256 || '').split(',').map((x) => x.trim().toUpperCase()).filter((x) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(x));
    sendJson(ctx.res, 200, prints.length ? [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: process.env.ANDROID_PACKAGE || 'fr.dysonnestbox.app', sha256_cert_fingerprints: prints } }] : []);
  });
  // Which school a public page is about (1.35.2, one rule for the three pages below): the school of the person who
  // is signed in; or the school named in the address; or, on a server with one school, that school. Before this,
  // "What Dyson-Nestbox stores" and the parents' letter always named the first school of the server, so on a server
  // with several schools the people of the second school read the first school's name, contact and keeping times,
  // and a demo visitor read the real school's.
  const publicSchoolFor = (ctx, slug) => {
    const db = ctx.db || app.db; // a demo session has its own database
    return (ctx.user?.school_id && db.get('SELECT * FROM schools WHERE id = ?', ctx.user.school_id))
      || (slug && db.get('SELECT * FROM schools WHERE slug = ?', String(slug)))
      || (!cfg.multiSchool || ctx.demo ? db.get('SELECT * FROM schools ORDER BY id LIMIT 1') : null)
      || null;
  };
  // 1.16.1: the legal notice ("mentions légales") of this installation, when the operator has filled it in.
  r.get('/api/public/legal', (ctx) => {
    // 1.28.1: the school's own details where its admin gave them (Admin → School settings → Legal notice)
    const s = publicSchoolFor(ctx, ctx.query.slug);
    const L = legalFor(cfg, s);
    if (!L.hostName) fail(404, 'not_found');
    return { publisher: L.publisher, address: L.address, phone: L.phone, director: L.director, email: L.email, hostName: L.hostName, hostAddress: L.hostAddress, hostPhone: L.hostPhone,
      anonymous: !L.publisher, school: s?.name || '', operator: s?.operator || '', contact: L.email || s?.contact_email || '', baseUrl: cfg.baseUrl };
  });
  // 1.28.2: the school's accessibility statement (law of 28 May 2019), when its admin has published one.
  r.get('/api/public/accessibility', (ctx) => {
    const s = publicSchoolFor(ctx, ctx.query.slug);
    const A = cleanAccessibility(s?.accessibility);
    if (!s || !A.enabled) fail(404, 'not_found');
    return { ...A, school: s.name, operator: s.operator || '', baseUrl: cfg.baseUrl, country: countryOf(cfg, s).code };
  });
  r.get('/.well-known/security.txt', (ctx) => {
    // 1.34.1: the contact is checked and Expires is fixed by the release (server/securitytxt.js).
    const body = securityTxt(cfg, process.env.SECURITY_CONTACT);
    ctx.res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    ctx.res.end(body);
  });
  r.get('/api/public/stores', (ctx) => {
    const s = publicSchoolFor(ctx, ctx.query.school);
    return {
      stores: STORES.filter((x) => x.item !== 'ideas' || cfg.feedbackToken), never: NEVER_STORED, // 1.50.0: ideas only where they are saved
      // Practice apps whose sound comes straight from another site (the pupil's device contacts it).
      externalMedia: [...(app.practiceApps?.values() || [])].filter((a) => a.allowMedia.length).map((a) => ({ name: a.name, sites: a.allowMedia.map((o) => o.replace(/^https:\/\//, '')) })),
      school: s && { name: s.name, operator: s.operator, contact: s.contact_email, privacyUrl: s.privacy_url, downloadDays: s.download_days, messageDays: s.message_retention_days, staffGraceDays: s.staff_grace_days, yearEnd: s.year_end },
      backupDays: cfg.backupDays, version: cfg.version, sourceUrl: cfg.updateRepo || cfg.docsUrl || '',
      country: countryOf(cfg, s), // 1.38.0
    };
  });
  r.get('/api/public/school', (ctx) => {
    const s = ctx.query.slug ? app.db.get('SELECT * FROM schools WHERE slug = ?', ctx.query.slug)
      : (!cfg.multiSchool ? app.db.get('SELECT * FROM schools ORDER BY id LIMIT 1') : null);
    return { school: schoolPublic(s, cfg), docsUrl: cfg.docsUrl, donateUrl: cfg.donateUrl, feedbackEmail: cfg.feedbackEmail, androidApp: cfg.androidApp, version: cfg.version, sourceUrl: cfg.updateRepo || cfg.docsUrl || '', oidc: { google: !!cfg.oidc.google && !!s?.google_domain, microsoft: !!cfg.oidc.microsoft && !!s?.microsoft_tenant }, staffSignIn: s?.staff_sign_in === 'school' ? 'school' : 'any', demo: !!app.demos, multiSchool: cfg.multiSchool, legal: !!legalFor(cfg, s).hostName, badges: publicBadges(cfg, app.db) };
  });

  oidc.register(r, app);
}
