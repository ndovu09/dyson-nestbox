// School health page and "Report a problem" (1.9.0).
// Health: what an admin needs to know to keep the server safe – free space, backups, the last restore
// test, email, background jobs, encryption, versions. Problem reports: a person describes what went
// wrong; the technical details (shown to them first) go with it. Nothing is sent to anyone outside the
// school: reports go to the school's admins only.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { featureOn } from '../features.js';
import fs from 'node:fs';
import path from 'node:path';
import { fail, readJson } from '../http.js';
import { requireUser, fullName, TECH_ROLES, techContacts } from '../perms.js';
import { queue } from '../notify.js';
import { latestDbBackup, restoreTest } from '../backup.js';
import { isEncryptedFile } from '../filecrypt.js';
import { hasFfmpeg, titleFont } from '../files.js';
import { securityContact } from '../securitytxt.js';

const json = (s) => { try { return JSON.parse(s || 'null'); } catch { return null; } };
const started = new Date().toISOString();

export function register(r, app) {
  // 1.30.0: admins and IT admins (TECH_ROLES), both with two-step sign-in
  const adminOnly = (ctx) => {
    const u = requireUser(ctx, TECH_ROLES);
    if (!ctx.demo && !u.totp_enabled) fail(403, 'two_factor_required');
    return u;
  };

  r.get('/api/admin/health', async (ctx) => {
    const u = adminOnly(ctx);
    const { cfg } = app;
    const db = ctx.db;
    const checks = [];
    const add = (key, status, value, extra = {}) => checks.push({ key, status, value, ...extra });
    // Disk
    try {
      const s = fs.statfsSync(cfg.dataDir);
      const free = s.bavail * s.bsize, total = s.blocks * s.bsize;
      add('disk', free < 1e9 || free / total < 0.1 ? 'bad' : free / total < 0.2 ? 'warn' : 'ok', { free, total });
    } catch { add('disk', 'unknown', null); }
    // Data
    const files = db.get("SELECT COUNT(*) AS n, COALESCE(SUM(size),0) AS bytes FROM files WHERE path NOT LIKE 'mem:%'");
    let dbSize = 0; try { dbSize = fs.statSync(path.join(cfg.dataDir, 'nestbox.sqlite')).size; } catch {}
    add('data', 'ok', { files: files.n, fileBytes: files.bytes, databaseBytes: dbSize });
    // Encryption of stored files (sample of up to 3000 files)
    if (!ctx.demo) {
      const sample = db.all("SELECT path FROM files WHERE path NOT LIKE 'mem:%' AND failed = 0 ORDER BY RANDOM() LIMIT 3000");
      const plain = sample.filter((f) => fs.existsSync(f.path) && !isEncryptedFile(f.path)).length;
      add('encryption', !cfg.fileEncryption ? 'bad' : plain ? 'warn' : 'ok', { on: cfg.fileEncryption, plainInSample: plain, sample: sample.length });
      add('key', process.env.SECRET_KEY ? 'ok' : 'warn', { fromEnvironment: !!process.env.SECRET_KEY });
    }
    // Backups
    const latest = ctx.demo ? null : latestDbBackup(cfg);
    const last = json(db.meta('backup:last'));
    const age = latest ? (Date.now() - Date.parse(latest.at)) / 3600000 : null;
    add('backup', !latest ? 'bad' : age > 36 ? 'warn' : last?.files?.failed ? 'warn' : 'ok', {
      at: latest?.at || null, count: latest?.count || 0, size: latest?.size || 0, files: last?.files || null, days: cfg.backupDays,
      insideDataFolder: path.resolve(cfg.backupDir).startsWith(path.resolve(cfg.dataDir) + path.sep),
    });
    const rt = json(db.meta('restore_test:last'));
    add('restoreTest', !rt ? 'warn' : rt.ok ? ((Date.now() - Date.parse(rt.at)) / 86400000 > 100 ? 'warn' : 'ok') : 'bad', rt);
    // Email
    const lastSent = db.meta('mail:last_sent');
    const lastError = json(db.meta('mail:last_error'));
    const stuck = db.get("SELECT COUNT(*) AS n FROM outbox WHERE sent_at IS NULL AND created_at < ?", new Date(Date.now() - 2 * 86400000).toISOString()).n;
    add('email', !cfg.smtp ? 'warn' : (lastError && (!lastSent || lastError.at > lastSent)) || stuck ? 'warn' : 'ok',
      { configured: !!cfg.smtp, lastSent, lastError, waiting: db.get('SELECT COUNT(*) AS n FROM outbox WHERE sent_at IS NULL').n, stuck });
    // Background jobs
    const lastSweep = db.get("SELECT value FROM meta WHERE key LIKE 'job:sweep:%' ORDER BY value DESC LIMIT 1")?.value || null;
    add('jobs', !cfg.jobsEnabled ? 'bad' : !lastSweep || Date.now() - Date.parse(lastSweep) > 3 * 3600000 ? 'warn' : 'ok', { enabled: cfg.jobsEnabled, lastRun: lastSweep });
    // 1.16.1: are updates checked against the project's signing key?
    const signers = process.env.ALLOWED_SIGNERS_FILE || '/etc/dyson-nestbox/allowed_signers';
    const signed = fs.existsSync(signers);
    add('updates', signed ? 'ok' : cfg.webUpdates ? 'warn' : 'ok', { signed, web: !!cfg.webUpdates });
    // Versions and reports
    // 1.18.2: videos need ffmpeg; titles on videos need a font (fonts-dejavu-core)
    const ff = ctx.demo ? true : await hasFfmpeg(cfg);
    const font = titleFont();
    add('video', !ff ? 'warn' : font ? 'ok' : 'warn', { ffmpeg: ff, font: !!font });
    // 1.20.0: reading books of the starter list come from the starter-books file (no requests to gutenberg.org)
    const school = db.get('SELECT * FROM schools WHERE id = ?', u.school_id);
    if (featureOn(school, 'books')) {
      const pack = app.starterPack?.() || { installed: false };
      add('books', pack.installed ? 'ok' : 'warn', { pack: pack.installed, version: pack.version || null, count: pack.books?.length || 0, demo: !!ctx.demo });
    }
    // 1.20.0: the school library looks books up by ISBN (only the ISBN is sent)
    if (featureOn(school, 'lending')) {
      const s = db.get('SELECT sources FROM lib_settings WHERE school_id = ?', u.school_id);
      let sources = ['openlibrary', 'bnf', 'dnb', 'google']; try { if (s) sources = JSON.parse(s.sources); } catch {}
      add('library', 'ok', { sources, titles: db.get('SELECT COUNT(*) AS n FROM lib_titles WHERE school_id = ?', u.school_id).n });
    }
    // 1.34.1: the security contact researchers see in /.well-known/security.txt
    const sc = securityContact(process.env.SECURITY_CONTACT, cfg.baseUrl);
    add('securityContact', !sc.ok ? 'bad' : sc.given ? 'ok' : 'warn', { contact: sc.contact, given: !!sc.given, usable: sc.ok });
    add('version', 'ok', { version: cfg.version, node: process.versions.node, startedAt: started, androidApp: cfg.androidLatest });
    const open = db.get("SELECT COUNT(*) AS n FROM problem_reports WHERE school_id = ? AND status = 'open'", u.school_id).n;
    add('problems', open ? 'warn' : 'ok', { open });
    // 1.30.0: who gets problem reports and server alerts – the IT team, or all admins while there is none
    const team = u.school_id ? techContacts(db, u.school_id).map((x) => db.get('SELECT first_name, last_name, role FROM users WHERE id = ?', x.id)) : [];
    const techTeam = { people: team.map((x) => ({ name: fullName(x), role: x.role })), allAdmins: !!u.school_id && !db.get("SELECT 1 AS x FROM users WHERE school_id = ? AND status = 'active' AND (role = 'it' OR (role = 'admin' AND it_contact = 1))", u.school_id) };
    return { checks, at: new Date().toISOString(), techTeam };
  });

  r.post('/api/admin/health/restore-test', (ctx) => {
    adminOnly(ctx);
    if (ctx.demo) fail(403, 'not_available_in_demo');
    const res = restoreTest(app);
    app.audit(ctx, 'restore_test', res.ok ? 'ok' : res.errors.join(','));
    return { result: res };
  });

  // ---- Report a problem ----------------------------------------------------------------
  const cleanDetails = (d) => {
    const o = {};
    for (const k of ['version', 'appVersion', 'page', 'screen', 'viewport', 'pixelRatio', 'browser', 'language', 'online', 'standalone', 'errors', 'time']) {
      if (d?.[k] === undefined) continue;
      o[k] = k === 'errors' ? (Array.isArray(d.errors) ? d.errors.slice(-5).map((x) => String(x).slice(0, 300)) : []) : String(d[k]).slice(0, 300);
    }
    return o;
  };
  const removeFile = (ctx, id) => {
    const f = ctx.db.get('SELECT id, path FROM files WHERE id = ?', id);
    if (!f) return;
    if (!ctx.demo) app.files.removePaths([f.path]); else ctx.demo.files.delete(f.path.slice(4));
    ctx.db.run('DELETE FROM files WHERE id = ?', f.id);
  };
  r.post('/api/problems', async (ctx) => {
    const u = requireUser(ctx, ['parent', 'teacher', 'support', 'specialist', 'admin', 'it']);
    if (!app.limiter.hit('problem:' + u.id, 10, 3600000)) fail(429, 'too_many_requests');
    const b = await readJson(ctx.req);
    const body = String(b.body || '').trim().slice(0, 3000);
    if (!body) fail(400, 'missing_fields');
    // 1.29.1: an optional screenshot – only one the person uploaded themselves for this, and not used by another report
    let shot = null;
    if (b.shotId) {
      const f = ctx.db.get("SELECT id FROM files WHERE id = ? AND owner_id = ? AND purpose = 'problem_shot' AND school_id = ?", String(b.shotId), u.id, u.school_id);
      if (!f || ctx.db.get('SELECT 1 AS x FROM problem_reports WHERE shot_file = ?', f.id)) fail(400, 'bad_file');
      shot = f.id;
    }
    const id = ctx.db.insert('INSERT INTO problem_reports(school_id, user_id, body, details, shot_file) VALUES (?,?,?,?,?)', u.school_id, u.id, body, JSON.stringify(cleanDetails(b.details)), shot);
    // 1.30.0: only the school's IT admins (and admins marked "also IT admin") are told; with none, all admins
    for (const a of techContacts(ctx.db, u.school_id)) {
      if (a.id !== u.id) queue(ctx.db, u.school_id, a.id, 'problem_report', { name: fullName(u) });
    }
    return { id };
  });
  r.get('/api/admin/problems', (ctx) => {
    const u = adminOnly(ctx);
    const rows = ctx.db.all(`SELECT p.*, x.first_name, x.last_name, x.role, x.email FROM problem_reports p LEFT JOIN users x ON x.id = p.user_id
      WHERE p.school_id = ? ORDER BY p.status = 'open' DESC, p.created_at DESC LIMIT 200`, u.school_id);
    return { problems: rows.map((p) => ({ id: p.id, body: p.body, details: json(p.details) || {}, status: p.status, at: p.created_at, from: p.first_name ? fullName(p) : '–', role: p.role || '', email: p.email || '', shot: p.shot_file ? `/files/${p.shot_file}` : null })) };
  });
  r.post('/api/admin/problems/:id/close', async (ctx) => {
    const u = adminOnly(ctx);
    const b = await readJson(ctx.req);
    const open = b.open === true;
    const res = ctx.db.run(`UPDATE problem_reports SET status = ?, closed_at = ? WHERE id = ? AND school_id = ?`, open ? 'open' : 'closed', open ? null : new Date().toISOString(), Number(ctx.params.id), u.school_id);
    if (!res.changes) fail(404, 'not_found');
    return { ok: true };
  });
  r.del('/api/admin/problems/:id', (ctx) => {
    const u = adminOnly(ctx);
    const p = ctx.db.get('SELECT shot_file FROM problem_reports WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    ctx.db.run('DELETE FROM problem_reports WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (p?.shot_file) removeFile(ctx, p.shot_file); // 1.29.1: the screenshot goes with the report
    return { ok: true };
  });
}
