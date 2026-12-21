// School admin and platform owner routes: people, classes, settings, imports,
// roster sync, audit log, concerns, and schools (online multi-school version).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { COUNTRY_CODES, countryCode } from '../countries.js';
import { FEATURES, featuresOff, isFeatureKey } from '../features.js';
import { fail, readJson, sendFileRange } from '../http.js';
import { requireUser, requireAdmin, STAFF, SCHOOL_ACCOUNTS, IT, pupilName, fullName, twoStepRequired, twoStepReason } from '../perms.js';
import { hashPicture, encryptText, decryptText, randomToken, hashSecret, openText, secureInt } from '../security.js';
import { compose, tr } from '../mail.js';
import { sendInvite, sendPasswordReset, loginNameFor, LETTER_DAYS, randomPictures, pictureKey, PICTURES, AVATARS, parseFrontInfo } from './auth.js';
import { startLeaving, erasePupil, eraseUser } from '../lifecycle.js';
import { now, addDays } from '../db.js';
import { fromCsv, fromIsamsBatch, fetchIsams, fetchOneRoster, fromOneRoster } from '../roster/sources.js';
import { computePlan, applyPlan } from '../roster/sync.js';
import { parseTheme, logoUrl, removeLogo } from './branding.js';
import { cleanStyles } from '../../web/js/styles.js';
import { cleanContentLangs, isContentLang, CONTENT_LANGS } from '../../web/js/contentlangs.js';
import { cleanLegal, cleanAccessibility } from '../legal.js';

const LANGS = ['en', 'fr', 'de', 'lb', 'pt', 'it']; // people's languages (1.9.0: Portuguese, 1.10.0: Italian)
const emailOk = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || ''));

function admin(ctx) {
  const u = requireAdmin(ctx);
  if (!ctx.demo && !u.totp_enabled) fail(403, 'two_factor_required');
  return u;
}

export function pupilSecrets(cfg, user) {
  const out = { homeCode: user.home_code };
  if (user.picture_enc) {
    try { out.pictures = decryptText(cfg.secret, 'picture', user.picture_enc).split('-').map(Number); } catch {}
  }
  if (user.pin_enc) { try { out.pin = decryptText(cfg.secret, 'pin', user.pin_enc); } catch {} }
  return out;
}

export function resetPupilSecrets(cfg, db, pupilId, mode = 'picture') {
  if (mode === 'pin') {
    const pin = String(secureInt(1000, 10000)); // 1.28.2: secure random
    db.run('UPDATE users SET pin_hash = ?, pin_enc = ?, failed_logins = 0, locked_until = NULL WHERE id = ?', hashPicture(pin), encryptText(cfg.secret, 'pin', pin), pupilId);
    return { pin };
  }
  const pics = randomPictures();
  db.run('UPDATE users SET picture_hash = ?, picture_enc = ?, failed_logins = 0, locked_until = NULL WHERE id = ?', hashPicture(pics.join('-')), encryptText(cfg.secret, 'picture', pics.join('-')), pupilId);
  return { pictures: pics };
}

/** 1.39.0: what the admin's page needs to print a sign-in letter for an account without e-mail: the sign-in name,
 *  the code (the end of the link), and the last day it works. Null for accounts that have an address. */
function letterFor(user, link, kind) {
  if (!link || user.email || !user.login_name) return null;
  return { kind, loginName: user.login_name, code: link.split('/').pop(), link, firstName: user.first_name, lang: user.lang, validUntil: addDays(now(), LETTER_DAYS[kind]).slice(0, 10) };
}

function userRow(db, u) {
  const base = {
    id: u.id, role: u.role, firstName: u.first_name, lastName: u.last_name, email: u.email, loginName: u.login_name || '', lang: u.lang, avatar: u.avatar,
    status: u.status, paused: !!u.paused, yearGroup: u.year_group, allClasses: !!u.all_classes, canMessageParents: !!u.can_message_parents,
    isSafeguarding: !!u.is_safeguarding, isLibrarian: !!u.is_librarian, deleteAfter: u.delete_after, lastLogin: u.last_login,
    totpEnabled: !!u.totp_enabled, fromRoster: !!u.ext_id, locked: !!(u.locked_until && Date.parse(u.locked_until) > Date.now()),
    itContact: !!u.it_contact,
  };
  if (u.role === 'pupil') {
    base.classIds = db.all('SELECT class_id FROM class_pupils WHERE pupil_id = ?', u.id).map((r) => r.class_id);
    base.parents = db.all('SELECT u.id, u.first_name, u.last_name, u.email, l.responsible, l.bills, l.apart FROM parent_links l JOIN users u ON u.id = l.parent_id WHERE l.pupil_id = ?', u.id)
      .map((p) => ({ id: p.id, name: fullName(p), email: p.email, responsible: !!p.responsible, bills: !!p.bills, apart: !!p.apart }));
  } else if (u.role === 'parent') {
    base.children = db.all('SELECT u.id, u.first_name, u.last_name FROM parent_links l JOIN users u ON u.id = l.pupil_id WHERE l.parent_id = ?', u.id)
      .map((p) => ({ id: p.id, name: pupilName(p) }));
  } else {
    base.classIds = db.all('SELECT class_id FROM class_staff WHERE user_id = ? AND cover_id IS NULL', u.id).map((r) => r.class_id);
    base.coverClassIds = db.all('SELECT class_id FROM class_staff WHERE user_id = ? AND cover_id IS NOT NULL', u.id).map((r) => r.class_id); // 1.24.0
    // Staff who are also parents at the school (1.7.0)
    base.children = db.all('SELECT u.id, u.first_name, u.last_name FROM parent_links l JOIN users u ON u.id = l.pupil_id WHERE l.parent_id = ?', u.id)
      .map((p) => ({ id: p.id, name: pupilName(p) }));
  }
  return base;
}

function setLinks(db, table, col, id, classIds, schoolId) {
  db.run(`DELETE FROM ${table} WHERE ${col} = ?${table === 'class_staff' ? ' AND cover_id IS NULL' : ''}`, id); // 1.24.0: cover places stay
  for (const cid of [...new Set((classIds || []).map(Number))]) {
    if (db.get('SELECT 1 AS ok FROM classes WHERE id = ? AND school_id = ?', cid, schoolId)) db.run(`INSERT OR IGNORE INTO ${table}(class_id, ${col}) VALUES (?,?)`, cid, id);
  }
}

function rosterConfig(app, db, schoolId) {
  const r = db.get('SELECT * FROM roster_sources WHERE school_id = ?', schoolId);
  if (!r) return null;
  let config = {};
  try { config = r.config ? JSON.parse(decryptText(app.cfg.secret, 'roster', r.config)) : {}; } catch {}
  return { ...r, config, mapping: JSON.parse(r.mapping || '{}') };
}

export async function loadRoster(app, db, schoolId, body = {}) {
  if (body.kind === 'csv') return { roster: fromCsv({ pupilsCsv: body.pupilsCsv, staffCsv: body.staffCsv }), source: 'csv' };
  const r = rosterConfig(app, db, schoolId);
  if (!r) fail(400, 'roster_not_configured');
  if (r.kind === 'isams') {
    let data;
    try { data = await fetchIsams(app, r.config); } catch (e) { if (/^isams_/.test(e.message || '')) fail(502, /^isams_(secret_needed|secret_refused)$/.test(e.message) ? e.message : 'isams_failed', { detail: e.message }); throw e; }
    return { roster: fromIsamsBatch(data, r.mapping), source: 'isams' };
  }
  if (r.kind === 'oneroster') return { roster: fromOneRoster(await fetchOneRoster(app, r.config), r.mapping), source: 'oneroster' };
  fail(400, 'roster_not_configured');
}

export function register(r, app) {
  const cfg = app.cfg;

  r.get('/api/admin/overview', (ctx) => {
    const u = admin(ctx);
    const c = (sql, ...p) => ctx.db.get(sql, ...p).n;
    return {
      pupils: c("SELECT COUNT(*) AS n FROM users WHERE school_id = ? AND role = 'pupil' AND status = 'active' AND is_sample = 0", u.school_id),
      staff: c("SELECT COUNT(*) AS n FROM users WHERE school_id = ? AND role IN ('admin','teacher','support','specialist','it') AND status != 'left'", u.school_id),
      parents: c("SELECT COUNT(*) AS n FROM users WHERE school_id = ? AND (role = 'parent' OR id IN (SELECT parent_id FROM parent_links)) AND is_sample = 0", u.school_id),
      classes: c('SELECT COUNT(*) AS n FROM classes WHERE school_id = ? AND archived = 0', u.school_id),
      pending: c("SELECT COUNT(*) AS n FROM posts WHERE school_id = ? AND status = 'pending'", u.school_id),
      urgent: c('SELECT COUNT(*) AS n FROM threads WHERE school_id = ? AND urgent_open = 1', u.school_id),
      leaving: c("SELECT COUNT(*) AS n FROM users WHERE school_id = ? AND role = 'pupil' AND status = 'leaving'", u.school_id),
      openConcerns: c("SELECT COUNT(*) AS n FROM concerns WHERE school_id = ? AND status = 'open'", u.school_id),
      storageBytes: ctx.db.get('SELECT COALESCE(SUM(size),0) AS n FROM files WHERE school_id = ?', u.school_id).n,
      school: ctx.school,
    };
  });

  // ---- People ------------------------------------------------------------------
  r.get('/api/admin/users', (ctx) => {
    const u = admin(ctx);
    const role = ctx.query.role;
    const where = role === 'staff' ? "role IN ('admin','teacher','support','specialist','it')" : role === 'pupil' ? "role = 'pupil' AND is_sample = 0" : role === 'parent' ? "(role = 'parent' OR id IN (SELECT parent_id FROM parent_links)) AND is_sample = 0" : 'is_sample = 0';
    const rows = ctx.db.all(`SELECT * FROM users WHERE school_id = ? AND ${where} ORDER BY first_name, last_name`, u.school_id);
    return { users: rows.map((x) => userRow(ctx.db, x)) };
  });

  r.post('/api/admin/users', async (ctx) => {
    const u = admin(ctx);
    const b = await readJson(ctx.req);
    const role = b.role;
    if (![...SCHOOL_ACCOUNTS, 'parent', 'pupil'].includes(role)) fail(400, 'bad_role'); // 1.30.0: 'it' = IT admin
    if (!b.firstName) fail(400, 'missing_fields');
    const email = b.email ? String(b.email).trim().toLowerCase() : null;
    // 1.39.0: a parent may have no e-mail address: they get a sign-in name and a printed letter. Staff always need one.
    const noEmail = role === 'parent' && !email;
    if (role !== 'pupil' && !noEmail && !emailOk(email)) fail(400, 'email_required');
    if (email && ctx.db.get('SELECT 1 AS x FROM users WHERE school_id = ? AND email = ?', u.school_id, email)) fail(409, 'email_in_use');
    const lang = LANGS.includes(b.lang) ? b.lang : ctx.school.default_lang;
    let id; let secrets = null;
    ctx.db.tx(() => {
      if (role === 'pupil') {
        const pics = randomPictures();
        id = ctx.db.insert("INSERT INTO users(school_id, role, first_name, last_name, year_group, avatar, picture_hash, picture_enc, home_code, lang, image_consent) VALUES (?,'pupil',?,?,?,?,?,?,?,?,?)",
          u.school_id, String(b.firstName).slice(0, 60), String(b.lastName || '').slice(0, 60), String(b.yearGroup || '').slice(0, 20),
          AVATARS.includes(b.avatar) ? b.avatar : AVATARS[secureInt(0, AVATARS.length)],
          hashPicture(pics.join('-')), encryptText(cfg.secret, 'picture', pics.join('-')), randomToken(12), lang, 0); // parents' choices are recorded separately (1.2.0)
        setLinks(ctx.db, 'class_pupils', 'pupil_id', id, b.classIds, u.school_id);
        secrets = { pictures: pics };
      } else {
        id = ctx.db.insert("INSERT INTO users(school_id, role, first_name, last_name, email, lang, status, all_classes, can_message_parents, is_safeguarding, is_librarian) VALUES (?,?,?,?,?,?,'invited',?,?,?,?)",
          u.school_id, role, String(b.firstName).slice(0, 60), String(b.lastName || '').slice(0, 60), email, lang,
          role === IT ? 0 : !!b.allClasses, role === IT ? 0 : b.canMessageParents !== false, role === IT ? 0 : !!b.isSafeguarding, role === IT ? 0 : !!b.isLibrarian);
        if (noEmail) ctx.db.run('UPDATE users SET login_name = ? WHERE id = ?', loginNameFor(ctx.db, u.school_id, b.firstName, b.lastName), id);
        if (role === 'admin' && b.itContact) ctx.db.run('UPDATE users SET it_contact = 1 WHERE id = ?', id);
        if (STAFF.includes(role)) setLinks(ctx.db, 'class_staff', 'user_id', id, b.classIds, u.school_id);
        if (role === 'parent') for (const pid of b.childIds || []) {
          if (ctx.db.get("SELECT 1 AS ok FROM users WHERE id = ? AND school_id = ? AND role = 'pupil'", Number(pid), u.school_id)) ctx.db.run('INSERT OR IGNORE INTO parent_links(parent_id, pupil_id) VALUES (?,?)', id, Number(pid));
        }
      }
    });
    const created = ctx.db.get('SELECT * FROM users WHERE id = ?', id);
    let inviteLink = null;
    if (role !== 'pupil' && b.invite !== false && !ctx.demo) {
      const token = await sendInvite(app, ctx.db, created, ctx.school);
      // Without email set up (or without an address), the admin passes the link on by hand.
      if (!cfg.smtp || !created.email) inviteLink = `${cfg.baseUrl}/#/invite/${token}`;
    }
    app.audit(ctx, 'user_created', `${role}:${id}`);
    return { user: userRow(ctx.db, created), secrets, inviteLink, letter: letterFor(created, inviteLink, 'invite'), emailed: !!(cfg.smtp && created.email && inviteLink === null && role !== 'pupil' && b.invite !== false && !ctx.demo) };
  });

  r.patch('/api/admin/users/:id', async (ctx) => {
    const u = admin(ctx);
    const t = ctx.db.get('SELECT * FROM users WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!t) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    const set = (col, v) => ctx.db.run(`UPDATE users SET ${col} = ? WHERE id = ?`, v, t.id);
    if (b.firstName !== undefined) set('first_name', String(b.firstName).slice(0, 60));
    if (b.lastName !== undefined) set('last_name', String(b.lastName).slice(0, 60));
    if (b.lang && LANGS.includes(b.lang)) set('lang', b.lang);
    if (b.email !== undefined && t.role !== 'pupil') {
      const e = String(b.email).trim().toLowerCase();
      if (!e && t.role === 'parent') {
        // 1.39.0: the address is taken away → the parent signs in with a sign-in name from now on
        if (t.email) { set('email', null); if (!t.login_name) set('login_name', loginNameFor(ctx.db, u.school_id, b.firstName ?? t.first_name, b.lastName ?? t.last_name)); app.audit(ctx, 'email_removed', t.id); }
      } else {
        if (!emailOk(e)) fail(400, 'email_required');
        if (ctx.db.get('SELECT 1 AS x FROM users WHERE school_id = ? AND email = ? AND id != ?', u.school_id, e, t.id)) fail(409, 'email_in_use');
        set('email', e);
      }
    }
    if (t.role === 'pupil') {
      if (b.yearGroup !== undefined) set('year_group', String(b.yearGroup).slice(0, 20));
      if (b.avatar && AVATARS.includes(b.avatar)) set('avatar', b.avatar);
      if (b.classIds) setLinks(ctx.db, 'class_pupils', 'pupil_id', t.id, b.classIds, u.school_id);
      if (b.parentIds) {
        // Keep "holds parental responsibility" for parents who stay linked.
        const kept = new Map(ctx.db.all('SELECT parent_id, responsible, bills, apart FROM parent_links WHERE pupil_id = ?', t.id).map((l) => [l.parent_id, l]));
        ctx.db.run('DELETE FROM parent_links WHERE pupil_id = ?', t.id);
        for (const pid of b.parentIds) if (ctx.db.get("SELECT 1 AS ok FROM users WHERE id = ? AND school_id = ? AND role IN ('parent','admin','teacher','support','specialist')", Number(pid), u.school_id)) {
          const k = kept.get(Number(pid));
          ctx.db.run('INSERT OR IGNORE INTO parent_links(parent_id, pupil_id, responsible, bills, apart) VALUES (?,?,?,?,?)', Number(pid), t.id, k ? k.responsible : 1, k ? k.bills : 0, k ? k.apart : 0);
        }
      }
    }
    // 1.30.0: staff can become IT admins and back. An IT admin has no classes and none of the staff rights.
    if (t.role === IT || (STAFF.includes(t.role) && b.role === IT)) {
      if (b.role && SCHOOL_ACCOUNTS.includes(b.role) && t.id !== u.id) set('role', b.role);
      if (b.role === IT || (!b.role && t.role === IT)) {
        set('all_classes', 0); set('can_message_parents', 0); set('is_safeguarding', 0); set('is_librarian', 0); set('it_contact', 0);
        ctx.db.run('DELETE FROM class_staff WHERE user_id = ?', t.id);
      }
    } else if (STAFF.includes(t.role)) {
      if (b.role && STAFF.includes(b.role) && t.id !== u.id) set('role', b.role);
      if (b.itContact !== undefined && (b.role || t.role) === 'admin') set('it_contact', !!b.itContact); // 1.30.0
      if (b.allClasses !== undefined) set('all_classes', !!b.allClasses);
      if (b.canMessageParents !== undefined) set('can_message_parents', !!b.canMessageParents);
      if (b.isSafeguarding !== undefined) set('is_safeguarding', !!b.isSafeguarding);
      if (b.isLibrarian !== undefined) set('is_librarian', !!b.isLibrarian);
      if (b.classIds) setLinks(ctx.db, 'class_staff', 'user_id', t.id, b.classIds, u.school_id);
    }
    if ((t.role === 'parent' || SCHOOL_ACCOUNTS.includes(t.role)) && b.childIds) {
      const kept = new Map(ctx.db.all('SELECT pupil_id, responsible, bills, apart FROM parent_links WHERE parent_id = ?', t.id).map((l) => [l.pupil_id, l]));
      ctx.db.run('DELETE FROM parent_links WHERE parent_id = ?', t.id);
      for (const pid of b.childIds) if (ctx.db.get("SELECT 1 AS ok FROM users WHERE id = ? AND school_id = ? AND role = 'pupil'", Number(pid), u.school_id)) {
        const k = kept.get(Number(pid));
        ctx.db.run('INSERT OR IGNORE INTO parent_links(parent_id, pupil_id, responsible, bills, apart) VALUES (?,?,?,?,?)', t.id, Number(pid), k ? k.responsible : 1, k ? k.bills : 0, k ? k.apart : 0);
      }
    }
    app.audit(ctx, 'user_updated', t.id);
    return { user: userRow(ctx.db, ctx.db.get('SELECT * FROM users WHERE id = ?', t.id)) };
  });

  r.del('/api/admin/users/:id', (ctx) => {
    const u = admin(ctx);
    const t = ctx.db.get('SELECT * FROM users WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!t) fail(404, 'not_found');
    if (t.id === u.id) fail(400, 'cannot_delete_self');
    if (t.role === 'admin' && ctx.db.get("SELECT COUNT(*) AS n FROM users WHERE school_id = ? AND role = 'admin' AND status = 'active'", u.school_id).n <= 1) fail(400, 'last_admin');
    if (t.role === 'pupil') erasePupil(app, ctx.db, t.id); else eraseUser(app, ctx.db, t.id);
    app.audit(ctx, 'user_deleted', `${t.role}:${t.id}`);
    ctx.db.run('INSERT INTO deletion_log(school_id, summary) VALUES (?,?)', u.school_id, `Deleted now by an admin: 1 ${t.role} account`);
    return { ok: true };
  });

  // 1.35.3: pause an account – the person is signed out at once and cannot sign in, and nothing is deleted.
  // For a worry about what someone posted or wrote: deleting the account would also delete what the school, or
  // the police, may need to see. Until now only a supply teacher's account could be paused (after a cover ended).
  // Opening it again is POST /api/cover/resume/:userId, as before.
  r.post('/api/admin/users/:id/pause', (ctx) => {
    const u = admin(ctx);
    const t = ctx.db.get('SELECT * FROM users WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!t) fail(404, 'not_found');
    if (t.id === u.id) fail(400, 'cannot_pause_self'); // so one admin who can sign in always remains: the one who asks
    ctx.db.run('UPDATE users SET paused = 1 WHERE id = ?', t.id);
    ctx.db.run('DELETE FROM sessions WHERE user_id = ?', t.id);
    app.audit(ctx, 'account_paused', `${t.role}:${t.id}`);
    return { ok: true };
  });

  r.post('/api/admin/users/:id/invite', async (ctx) => {
    const u = admin(ctx);
    const t = ctx.db.get("SELECT * FROM users WHERE id = ? AND school_id = ? AND role != 'pupil'", Number(ctx.params.id), u.school_id);
    if (!t) fail(404, 'not_found');
    // Not set up yet: a new invitation. Already active: a password reset link.
    if (t.status === 'invited' || !t.password_hash) {
      const token = await sendInvite(app, ctx.db, t, ctx.school);
      app.audit(ctx, 'invite_sent', t.id);
      const link = `${cfg.baseUrl}/#/invite/${token}`;
      return { ok: true, kind: 'invite', emailed: !!(cfg.smtp && t.email), link, letter: letterFor(t, link, 'invite') };
    }
    if (!['active', 'leaving'].includes(t.status)) fail(400, 'account_closed');
    const link = await sendPasswordReset(app, ctx.db, t, ctx.school.name, { byAdmin: true });
    app.audit(ctx, 'password_reset_sent', t.id);
    return { ok: true, kind: 'reset', emailed: !!(cfg.smtp && t.email), link, letter: letterFor(t, link, 'reset') };
  }, { noDemo: true });

  // Sends a test email to the signed-in admin and reports exactly what happened.
  r.post('/api/admin/email-test', async (ctx) => {
    const u = admin(ctx);
    if (!u.email) fail(400, 'no_email');
    if (!app.limiter.hit('mailtest:' + u.id, 5, 10 * 60000)) fail(429, 'too_many_attempts');
    const mail = compose({ lang: u.lang, school: ctx.school.name, name: u.first_name, subject: tr(u.lang, 'test_subject'), lines: [tr(u.lang, 'test_body', { school: ctx.school.name })] });
    try {
      const r2 = await app.mailer.send({ to: u.email, ...mail, schoolId: u.school_id });
      return { ok: true, result: r2, to: u.email };
    } catch (e) {
      return { ok: false, error: String(e.message || e).replace(/AUTH \S+ \S+/g, 'AUTH …').slice(0, 300), to: u.email };
    }
  }, { noDemo: true });

  r.post('/api/admin/users/:id/unlock', (ctx) => {
    const u = admin(ctx);
    const r = ctx.db.run('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (r.changes) app.limiter.clear(`login-pair:${Number(ctx.params.id)}:`); // 1.47.0: also the addresses that are waiting
    return { ok: true };
  });

  r.post('/api/admin/users/:id/reset-2fa', (ctx) => {
    const u = admin(ctx);
    const t = ctx.db.get("SELECT * FROM users WHERE id = ? AND school_id = ? AND role != 'pupil'", Number(ctx.params.id), u.school_id);
    if (!t || t.id === u.id) fail(404, 'not_found');
    ctx.db.run('UPDATE users SET totp_enabled = 0, totp_secret = NULL, totp_pending = NULL WHERE id = ?', t.id);
    ctx.db.run('DELETE FROM sessions WHERE user_id = ?', t.id);
    app.audit(ctx, 'totp_reset', t.id);
    return { ok: true };
  }, { noDemo: true });

  r.post('/api/admin/users/:id/leave', async (ctx) => {
    const u = admin(ctx);
    const t = ctx.db.get('SELECT * FROM users WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!t) fail(404, 'not_found');
    if (t.role === 'pupil') {
      if (t.status !== 'active') fail(400, 'already_leaving');
      const out = await startLeaving(app, ctx.db, t, { demoFiles: ctx.demo?.files, packDir: ctx.demo?.tmpDir, sendEmail: !ctx.demo });
      app.audit(ctx, 'pupil_leaving', t.id);
      return { ok: true, expires: out.expires, parents: out.parents };
    }
    if (t.id === u.id) fail(400, 'cannot_delete_self');
    ctx.db.run("UPDATE users SET status = 'left', delete_after = ? WHERE id = ?", addDays(now(), ctx.school.staff_grace_days), t.id);
    ctx.db.run('DELETE FROM sessions WHERE user_id = ?', t.id);
    app.audit(ctx, 'user_left', t.id);
    return { ok: true };
  });

  // ---- Classes -----------------------------------------------------------------
  r.get('/api/admin/classes', (ctx) => {
    const u = admin(ctx);
    const rows = ctx.db.all('SELECT * FROM classes WHERE school_id = ? ORDER BY archived, name', u.school_id);
    return {
      classes: rows.map((c) => ({
        id: c.id, name: c.name, yearGroup: c.year_group, archived: !!c.archived, signInMode: c.sign_in_mode, approvalRequired: !!c.approval_required, fromRoster: !!c.ext_id,
        pupils: ctx.db.get('SELECT COUNT(*) AS n FROM class_pupils cp JOIN users u ON u.id = cp.pupil_id WHERE cp.class_id = ? AND u.is_sample = 0', c.id).n,
        staff: ctx.db.all('SELECT u.id, u.first_name, u.last_name, u.role, s.cover_id FROM class_staff s JOIN users u ON u.id = s.user_id WHERE s.class_id = ?', c.id).map((s) => ({ id: s.id, name: fullName(s), role: s.role, cover: !!s.cover_id })),
      })),
    };
  });
  r.post('/api/admin/classes', async (ctx) => {
    const u = admin(ctx);
    const b = await readJson(ctx.req);
    if (!b.name) fail(400, 'missing_fields');
    const id = ctx.db.insert('INSERT INTO classes(school_id, name, year_group, qr_token, sign_in_mode, approval_required) VALUES (?,?,?,?,?,?)',
      u.school_id, String(b.name).slice(0, 80), String(b.yearGroup || '').slice(0, 20), randomToken(16),
      ['picture', 'pin', 'none'].includes(b.signInMode) ? b.signInMode : 'picture', b.approvalRequired ?? ctx.school.approval_default);
    for (const sid of b.staffIds || []) if (ctx.db.get("SELECT 1 AS ok FROM users WHERE id = ? AND school_id = ? AND role IN ('admin','teacher','support','specialist')", Number(sid), u.school_id)) ctx.db.run('INSERT OR IGNORE INTO class_staff(class_id, user_id) VALUES (?,?)', id, Number(sid));
    app.audit(ctx, 'class_created', id);
    return { id };
  });
  r.patch('/api/admin/classes/:id', async (ctx) => {
    const u = admin(ctx);
    const c = ctx.db.get('SELECT * FROM classes WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!c) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    if (b.name) ctx.db.run('UPDATE classes SET name = ? WHERE id = ?', String(b.name).slice(0, 80), c.id);
    if (b.yearGroup !== undefined) ctx.db.run('UPDATE classes SET year_group = ? WHERE id = ?', String(b.yearGroup).slice(0, 20), c.id);
    if (b.archived !== undefined) ctx.db.run('UPDATE classes SET archived = ? WHERE id = ?', !!b.archived, c.id);
    if (b.staffIds) {
      ctx.db.run('DELETE FROM class_staff WHERE class_id = ? AND cover_id IS NULL', c.id); // 1.24.0: cover places stay until the cover ends
      for (const sid of b.staffIds) if (ctx.db.get("SELECT 1 AS ok FROM users WHERE id = ? AND school_id = ? AND role IN ('admin','teacher','support','specialist')", Number(sid), u.school_id)) ctx.db.run('INSERT OR IGNORE INTO class_staff(class_id, user_id) VALUES (?,?)', c.id, Number(sid));
    }
    if (b.pupilIds) {
      ctx.db.run('DELETE FROM class_pupils WHERE class_id = ? AND pupil_id NOT IN (SELECT id FROM users WHERE is_sample = 1)', c.id); // 1.16.5: keep the sample pupil
      for (const pid of b.pupilIds) if (ctx.db.get("SELECT 1 AS ok FROM users WHERE id = ? AND school_id = ? AND role = 'pupil'", Number(pid), u.school_id)) ctx.db.run('INSERT OR IGNORE INTO class_pupils(class_id, pupil_id) VALUES (?,?)', c.id, Number(pid));
    }
    app.audit(ctx, 'class_updated', c.id);
    return { ok: true };
  });
  r.del('/api/admin/classes/:id', (ctx) => {
    const u = admin(ctx);
    const c = ctx.db.get('SELECT * FROM classes WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!c) fail(404, 'not_found');
    if (ctx.db.get('SELECT COUNT(*) AS n FROM class_pupils cp JOIN users u ON u.id = cp.pupil_id WHERE cp.class_id = ? AND u.is_sample = 0', c.id).n) fail(400, 'class_not_empty');
    // 1.16.5: the class's sample pupil (pupil view) goes with it
    for (const s of ctx.db.all('SELECT u.id FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.is_sample = 1', c.id)) app.eraseSample(s.id);
    ctx.db.run('DELETE FROM classes WHERE id = ?', c.id);
    app.audit(ctx, 'class_deleted', c.id);
    return { ok: true };
  });

  // ---- Settings ----------------------------------------------------------------
  const SETTINGS = {
    name: 'text', operator: 'text', privacy_url: 'text', contact_email: 'text', default_lang: 'lang', year_end: 'date',
    download_days: [7, 90], max_downloads: [1, 50], carry_over: 'bool', archive_copy: 'bool', approval_default: 'bool',
    quiet_start: 'time', quiet_end: 'time', quiet_weekends: 'bool', message_retention_days: [30, 730], staff_grace_days: [0, 90],
    google_domain: 'text', microsoft_tenant: 'text', class_code_networks: 'text', link_domains: 'text', pupil_idle_minutes: [5, 120],
    break_minutes: [0, 90], consent_required: 'bool',
    content_langs: 'langs', // 1.44.0: a list of content languages
    low_data: 'bool', // 1.42.0: low-data mode by default on every device
    country: 'country', // 1.38.0: which country's law, authority and emergency numbers the pages name
  };
  const camel = (s) => s.replace(/_(\w)/g, (_, c) => c.toUpperCase());
  r.get('/api/admin/settings', (ctx) => {
    admin(ctx);
    const s = ctx.db.get('SELECT * FROM schools WHERE id = ?', ctx.user.school_id);
    return { settings: { ...Object.fromEntries(Object.keys(SETTINGS).map((k) => [camel(k), s[k]])), country: countryCode(cfg, s), contentLangs: cleanContentLangs(s.content_langs) }, contentLangChoices: CONTENT_LANGS, countries: COUNTRY_CODES, yearState: s.year_state, theme: parseTheme(s.theme), styles: cleanStyles(s.styles), legal: { own: cleanLegal(s.legal), server: ctx.app.cfg.legal || {} }, twoStep: twoStepInfo(ctx.db, s), staffSignIn: staffSignInInfo(ctx.db, s), accessibility: cleanAccessibility(s.accessibility), logoUrl: logoUrl(s), frontInfo: parseFrontInfo(s.front_info),
      // 1.16.2: features the admin can switch on and off, with the practice apps installed on this server
      features: { off: [...featuresOff(s)], list: FEATURES, apps: [...(app.practiceApps?.values() || [])].map((x) => ({ key: 'app:' + x.id, name: x.name, icon: x.icon })) } };
  });
  // 1.30.0: staff sign in only with the school's Microsoft or Google accounts ('school'), or may also use a password
  // ('any'). Parents are never affected; admins with two-step sign-in keep their password as a way in.
  const staffSignInInfo = (db, s) => ({
    mode: s.staff_sign_in === 'school' ? 'school' : 'any',
    google: !!cfg.oidc.google && !!s.google_domain, microsoft: !!cfg.oidc.microsoft && !!s.microsoft_tenant,
    serverGoogle: !!cfg.oidc.google, serverMicrosoft: !!cfg.oidc.microsoft,
    passwordStaff: db.get(`SELECT COUNT(*) AS n FROM users WHERE school_id = ? AND status = 'active' AND role IN (${SCHOOL_ACCOUNTS.map(() => '?').join(',')}) AND role != 'admin'`, s.id, ...SCHOOL_ACCOUNTS).n,
  });
  r.put('/api/admin/staff-sign-in', async (ctx) => {
    const u = admin(ctx);
    const b = await readJson(ctx.req);
    const s = ctx.db.get('SELECT * FROM schools WHERE id = ?', u.school_id);
    const mode = b.mode === 'school' ? 'school' : 'any';
    const info = staffSignInInfo(ctx.db, s);
    if (mode === 'school' && !info.google && !info.microsoft) fail(409, 'school_sign_in_not_set_up');
    if (mode === 'school' && !u.totp_enabled) fail(403, 'two_factor_required');
    ctx.db.run('UPDATE schools SET staff_sign_in = ? WHERE id = ?', mode, u.school_id);
    // Staff signed in with a password are signed out once, to sign in again with the school's account.
    if (mode === 'school' && s.staff_sign_in !== 'school') ctx.db.run(`DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE school_id = ? AND role IN (${SCHOOL_ACCOUNTS.map(() => '?').join(',')}) AND role != 'admin')`, u.school_id, ...SCHOOL_ACCOUNTS);
    app.audit(ctx, 'staff_sign_in_changed', mode);
    return { ok: true, staffSignIn: staffSignInInfo(ctx.db, ctx.db.get('SELECT * FROM schools WHERE id = ?', u.school_id)) };
  });
  // 1.28.2: two-step sign-in for every member of staff, or only for admins and staff with sensitive access.
  r.put('/api/admin/two-step', async (ctx) => {
    const u = admin(ctx);
    const b = await readJson(ctx.req);
    const mode = b.mode === 'all_staff' ? 'all_staff' : '';
    ctx.db.run('UPDATE schools SET two_step = ? WHERE id = ?', mode, u.school_id);
    app.audit(ctx, 'two_step_rule_changed', mode || 'sensitive');
    return { ok: true, twoStep: twoStepInfo(ctx.db, ctx.db.get('SELECT * FROM schools WHERE id = ?', u.school_id)) };
  });
  r.put('/api/admin/settings', async (ctx) => {
    const u = admin(ctx);
    const b = await readJson(ctx.req);
    for (const [k, type] of Object.entries(SETTINGS)) {
      const v = b[camel(k)];
      if (v === undefined) continue;
      let val;
      if (type === 'text') val = String(v).trim().slice(0, 300);
      else if (type === 'lang') { if (!LANGS.includes(v)) continue; val = v; }
      else if (type === 'country') { if (!COUNTRY_CODES.includes(v)) continue; val = v; }
      else if (type === 'langs') { if (!Array.isArray(v) || !v.some(isContentLang)) continue; val = JSON.stringify(cleanContentLangs(v)); }
      else if (type === 'bool') val = v ? 1 : 0;
      else if (type === 'time') { if (!/^\d{2}:\d{2}$/.test(v)) continue; val = v; }
      else if (type === 'date') { if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) continue; val = v || null; }
      else { const n = Number(v); if (!Number.isFinite(n)) continue; val = Math.min(type[1], Math.max(type[0], Math.round(n))); }
      ctx.db.run(`UPDATE schools SET ${k} = ? WHERE id = ?`, val, u.school_id);
      if (k === 'year_end' && val && val > new Date().toISOString().slice(0, 10)) ctx.db.run("UPDATE schools SET year_state = 'open' WHERE id = ?", u.school_id);
    }
    // Optional text about this installation on the front page (plain text, links are made clickable).
    if (Array.isArray(b.featuresOff)) {
      const off = [...new Set(b.featuresOff.map(String).filter(isFeatureKey))].slice(0, 100);
      ctx.db.run('UPDATE schools SET features_off = ? WHERE id = ?', JSON.stringify(off), u.school_id);
      app.audit(ctx, 'features_changed', off.join(',') || 'all on');
    }
    if (b.frontInfo !== undefined) ctx.db.run('UPDATE schools SET front_info = ? WHERE id = ?', JSON.stringify(parseFrontInfo(JSON.stringify(b.frontInfo || {}))), u.school_id);
    app.audit(ctx, 'settings_changed', '');
    return { ok: true };
  });

  // ---- Audit log, concerns, email log ------------------------------------------
  r.get('/api/admin/audit', (ctx) => {
    const u = admin(ctx);
    const rows = ctx.db.all('SELECT a.*, x.first_name, x.last_name, x.role FROM audit a LEFT JOIN users x ON x.id = a.actor_id WHERE a.school_id = ? ORDER BY a.id DESC LIMIT 300', u.school_id);
    return { entries: rows.map((a) => ({ at: a.created_at, action: a.action, target: a.target, actor: a.first_name ? `${fullName(a)} (${a.role})` : a.actor_id ? `#${a.actor_id}` : 'system' })) };
  });
  // Safeguarding concerns (1.28.2: sealed at rest, every opening logged, closing reminds to keep the school's record).
  const concernAccess = (ctx) => {
    const u = requireUser(ctx, STAFF);
    if (u.role !== 'admin' && !u.is_safeguarding) fail(403, 'forbidden');
    return u;
  };
  const concernRow = (c) => ({ id: c.id, body: openText(cfg.secret, 'concern', c.body), status: c.status, at: c.created_at, closedAt: c.closed_at || null, postId: c.post_id,
    reporter: c.rf ? `${c.rf} ${c.rl} (${c.rr})` : '', pupil: c.pf ? `${c.pf} ${c.pl.slice(0, 1)}.` : '', pupilFull: c.pf ? `${c.pf} ${c.pl}`.trim() : '' });
  const CONCERN_SQL = 'SELECT c.*, r.first_name AS rf, r.last_name AS rl, r.role AS rr, p.first_name AS pf, p.last_name AS pl FROM concerns c LEFT JOIN users r ON r.id = c.reporter_id LEFT JOIN users p ON p.id = c.pupil_id';
  r.get('/api/admin/concerns', (ctx) => {
    const u = concernAccess(ctx);
    const rows = ctx.db.all(`${CONCERN_SQL} WHERE c.school_id = ? ORDER BY c.status = 'open' DESC, c.id DESC`, u.school_id);
    if (rows.length) app.audit(ctx, 'concerns_viewed', String(rows.length));
    return { concerns: rows.map(concernRow), keepDays: 90 };
  });
  r.patch('/api/admin/concerns/:id', async (ctx) => {
    const u = concernAccess(ctx);
    const b = await readJson(ctx.req);
    const closed = b.status === 'closed';
    ctx.db.run(`UPDATE concerns SET status = ?, closed_at = ${closed ? "strftime('%Y-%m-%dT%H:%M:%fZ','now')" : 'NULL'} WHERE id = ? AND school_id = ?`, closed ? 'closed' : 'open', Number(ctx.params.id), u.school_id);
    app.audit(ctx, 'concern_' + (closed ? 'closed' : 'reopened'), ctx.params.id);
    return { ok: true };
  });
  // A concern as a text file, to put into the school's own child-protection record before it is deleted here.
  r.get('/api/admin/concerns/:id/download', (ctx) => {
    const u = concernAccess(ctx);
    const c = ctx.db.get(`${CONCERN_SQL} WHERE c.id = ? AND c.school_id = ?`, Number(ctx.params.id), u.school_id);
    if (!c) fail(404, 'not_found');
    const x = concernRow(c);
    const text = [`Dyson-Nestbox – safeguarding concern #${x.id}`, `School: ${ctx.school?.name || ''}`, `Reported: ${x.at}`, `Reported by: ${x.reporter || '–'}`,
      `About: ${x.pupilFull || '–'}`, `Status: ${x.status}${x.closedAt ? ` (closed ${x.closedAt})` : ''}`, x.postId ? `Linked work: #${x.postId}` : '', '', x.body, '',
      `Downloaded by ${fullName(u)} on ${new Date().toISOString()}`].filter((l) => l !== null).join('\n');
    app.audit(ctx, 'concern_downloaded', String(x.id));
    sendFileRange(ctx.req, ctx.res, { buffer: Buffer.from(text, 'utf8'), mime: 'text/plain; charset=utf-8', name: `concern-${x.id}.txt`, download: true });
  });
  r.get('/api/admin/email-log', (ctx) => {
    const me = admin(ctx);
    // 1.35.2: one server can hold several schools, and the list of sent messages is the server's. Show an admin
    // only their own school's: messages sent for this school, or (when the sender did not say) to an address
    // that belongs to this school and to no other.
    const ofThisSchool = (m) => {
      if (m.schoolId != null) return m.schoolId === me.school_id;
      const schools = ctx.db.all('SELECT DISTINCT school_id FROM users WHERE lower(email) = lower(?)', String(m.to || ''));
      return schools.length > 0 && schools.every((s) => s.school_id === me.school_id);
    };
    return { smtp: cfg.smtp ? { host: cfg.smtp.host, port: cfg.smtp.port, secure: cfg.smtp.secure, from: cfg.smtp.from } : null,
      recent: ctx.demo ? [] : app.mailer.sent.filter(ofThisSchool).slice(-20).reverse().map((m) => ({ to: m.to.replace(/^(.).*(@.*)$/, '$1…$2'), subject: m.subject, at: m.at, status: m.status, error: m.error || null })) };
  });

  // ---- Imports and roster sync ------------------------------------------------
  r.post('/api/admin/import/preview', async (ctx) => {
    const u = admin(ctx);
    const b = await readJson(ctx.req, 5_000_000);
    const { roster, source } = await loadRoster(app, ctx.db, u.school_id, b);
    const plan = computePlan(app, ctx.db, ctx.school, roster, source);
    return { plan: summarizePlan(plan) };
  });
  r.post('/api/admin/import/apply', async (ctx) => {
    const u = admin(ctx);
    const b = await readJson(ctx.req, 5_000_000);
    const { roster, source } = await loadRoster(app, ctx.db, u.school_id, b);
    const plan = computePlan(app, ctx.db, ctx.school, roster, source);
    const result = await applyPlan(app, ctx.db, ctx.school, plan, { sendInvites: b.sendInvites !== false && !ctx.demo, demoFiles: ctx.demo?.files, packDir: ctx.demo?.tmpDir });
    if (source !== 'csv') ctx.db.run('UPDATE roster_sources SET last_run = ?, last_result = ? WHERE school_id = ?', now(), JSON.stringify(result), u.school_id);
    return { result };
  });
  r.get('/api/admin/roster', (ctx) => {
    const u = admin(ctx);
    const rc = rosterConfig(app, ctx.db, u.school_id);
    if (!rc) return { source: null };
    const safe = { ...rc.config };
    for (const k of ['apiKey', 'clientSecret']) if (safe[k]) safe[k] = '••••' + String(safe[k]).slice(-4);
    return { source: { kind: rc.kind, config: safe, mapping: rc.mapping, autoSync: !!rc.auto_sync, lastRun: rc.last_run, lastResult: rc.last_result && JSON.parse(rc.last_result) } };
  });
  r.put('/api/admin/roster', async (ctx) => {
    const u = admin(ctx);
    const b = await readJson(ctx.req);
    if (!['isams', 'oneroster', 'none'].includes(b.kind)) fail(400, 'bad_kind');
    if (b.kind === 'none') { ctx.db.run('DELETE FROM roster_sources WHERE school_id = ?', u.school_id); app.audit(ctx, 'roster_removed'); return { ok: true }; }
    const prev = rosterConfig(app, ctx.db, u.school_id);
    const config = { ...(prev?.kind === b.kind ? prev.config : {}) };
    for (const k of ['url', 'apiKey', 'tokenUrl', 'clientId', 'clientSecret']) {
      if (b.config?.[k] !== undefined && !String(b.config[k]).startsWith('••••')) config[k] = String(b.config[k]).trim();
    }
    if (config.url && !/^https:\/\//.test(config.url)) fail(400, 'https_required');
    // 1.34.1: a key or secret is never sent to an address it was not entered for. When the address (or the token
    // address) changes, the saved ones are dropped and must be typed again (weekly review, 14 December 2026).
    const fresh = (k) => b.config?.[k] !== undefined && !String(b.config[k]).startsWith('••••') && String(b.config[k]).trim() !== '';
    const moved = prev?.kind === b.kind && ((prev.config?.url || '') !== (config.url || '') || (prev.config?.tokenUrl || '') !== (config.tokenUrl || ''));
    if (moved) {
      for (const k of ['apiKey', 'clientSecret']) if (!fresh(k)) delete config[k];
      if ((b.kind === 'isams' && (!config.apiKey || !config.clientSecret)) || (b.kind === 'oneroster' && prev.config?.clientSecret && !config.clientSecret)) fail(400, 'secret_required_for_new_address');
    }
    const mapping = {
      classSource: ['forms', 'sets', 'both'].includes(b.mapping?.classSource) ? b.mapping.classSource : 'forms',
      yearGroups: String(b.mapping?.yearGroups || '').split(',').map((s) => s.trim()).filter(Boolean),
      staffRole: ['teacher', 'support', 'specialist'].includes(b.mapping?.staffRole) ? b.mapping.staffRole : 'teacher',
      correspondenceOnly: b.mapping?.correspondenceOnly !== false,
    };
    ctx.db.run(`INSERT INTO roster_sources(school_id, kind, config, mapping, auto_sync) VALUES (?,?,?,?,?)
      ON CONFLICT(school_id) DO UPDATE SET kind = excluded.kind, config = excluded.config, mapping = excluded.mapping, auto_sync = excluded.auto_sync`,
    u.school_id, b.kind, encryptText(cfg.secret, 'roster', JSON.stringify(config)), JSON.stringify(mapping), !!b.autoSync);
    app.audit(ctx, 'roster_configured', b.kind);
    return { ok: true };
  }, { noDemo: true });

  // ---- Platform owner: schools ------------------------------------------------
  r.get('/api/platform/schools', (ctx) => {
    requireUser(ctx, ['platform']);
    if (!ctx.user.totp_enabled) fail(403, 'two_factor_required');
    const rows = ctx.db.all('SELECT * FROM schools ORDER BY name');
    return {
      schools: rows.map((s) => ({
        id: s.id, name: s.name, slug: s.slug, operator: s.operator, createdAt: s.created_at,
        pupils: ctx.db.get("SELECT COUNT(*) AS n FROM users WHERE school_id = ? AND role = 'pupil'", s.id).n,
        staff: ctx.db.get("SELECT COUNT(*) AS n FROM users WHERE school_id = ? AND role IN ('admin','teacher','support','specialist')", s.id).n,
        storageBytes: ctx.db.get('SELECT COALESCE(SUM(size),0) AS n FROM files WHERE school_id = ?', s.id).n,
      })),
    };
  });
  r.post('/api/platform/schools', async (ctx) => {
    requireUser(ctx, ['platform']);
    if (!ctx.user.totp_enabled) fail(403, 'two_factor_required');
    const b = await readJson(ctx.req);
    if (!b.name || !emailOk(b.adminEmail) || !b.adminFirstName) fail(400, 'missing_fields');
    const slug = (b.slug || b.name).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    if (ctx.db.get('SELECT 1 AS x FROM schools WHERE slug = ?', slug)) fail(409, 'slug_in_use');
    const lang = LANGS.includes(b.lang) ? b.lang : 'en';
    const sid = ctx.db.insert('INSERT INTO schools(name, slug, default_lang, operator) VALUES (?,?,?,?)', String(b.name).slice(0, 120), slug, lang, String(b.operator || b.name).slice(0, 120));
    const aid = ctx.db.insert("INSERT INTO users(school_id, role, first_name, last_name, email, status, lang) VALUES (?,'admin',?,?,?,'invited',?)", sid, b.adminFirstName, b.adminLastName || '', String(b.adminEmail).toLowerCase(), lang);
    await sendInvite(app, ctx.db, ctx.db.get('SELECT * FROM users WHERE id = ?', aid), ctx.db.get('SELECT * FROM schools WHERE id = ?', sid));
    ctx.db.run('INSERT INTO audit(school_id, actor_id, action, target) VALUES (?,?,?,?)', null, ctx.user.id, 'school_created', sid);
    return { id: sid, slug };
  }, { noDemo: true });
  r.del('/api/platform/schools/:id', async (ctx) => {
    requireUser(ctx, ['platform']);
    if (!ctx.user.totp_enabled) fail(403, 'two_factor_required');
    const s = ctx.db.get('SELECT * FROM schools WHERE id = ?', Number(ctx.params.id));
    if (!s) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    if (b.confirmName !== s.name) fail(400, 'confirm_name');
    const paths = ctx.db.all('SELECT path FROM files WHERE school_id = ?', s.id).map((x) => x.path).concat(ctx.db.all('SELECT path FROM packs WHERE school_id = ?', s.id).map((x) => x.path));
    ctx.db.run('DELETE FROM schools WHERE id = ?', s.id);
    app.files.removePaths(paths);
    removeLogo(app.cfg, s.id);
    ctx.db.run('INSERT INTO audit(school_id, actor_id, action, target) VALUES (?,?,?,?)', null, ctx.user.id, 'school_deleted', s.id);
    return { ok: true };
  }, { noDemo: true });
}

/** 1.28.2: the school's two-step rule and the staff who still have to turn it on. */
function twoStepInfo(db, school) {
  const staff = db.all(`SELECT * FROM users WHERE school_id = ? AND status IN ('active','invited') AND is_sample = 0 AND role IN (${STAFF.map(() => '?').join(',')}) ORDER BY first_name, last_name`, school.id, ...STAFF);
  return {
    mode: school.two_step || '',
    missing: staff.filter((x) => twoStepRequired(x, school) && !x.totp_enabled).map((x) => ({ id: x.id, name: fullName(x), role: x.role, reason: twoStepReason(x, school) })),
    on: staff.filter((x) => x.totp_enabled).length,
    staff: staff.length,
  };
}

function summarizePlan(plan) {
  return {
    counts: plan.counts,
    classes: { add: plan.classes.add.map((c) => c.name), update: plan.classes.update.map((c) => `${c.from} → ${c.name}`) },
    pupils: { add: plan.pupils.add.map((p) => `${p.firstName} ${String(p.lastName).slice(0, 1)}.`), update: plan.pupils.update.map((p) => `${p.firstName} ${String(p.lastName).slice(0, 1)}.`), leave: plan.pupils.leave.map((p) => p.name) },
    staff: { add: plan.staff.add.map((s) => `${s.firstName} ${s.lastName}`), leave: plan.staff.leave.map((s) => s.name) },
    parents: { add: plan.parents.add.map((p) => `${p.firstName} ${p.lastName}`.trim()) },
  };
}
