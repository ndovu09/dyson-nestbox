// File downloads, Hatch pack links, and the admin "Data" page: year end, packs,
// deletion log, access requests and backups.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import { fail, readJson, sendFileRange } from '../http.js';
import { requireUser, requirePupilAccess, requireAdmin, pupilName } from '../perms.js';
import { canReadFile } from './work.js';
import { sha256 } from '../security.js';
import { runYearEnd, buildPack, backup, startLeaving } from '../lifecycle.js';

export function register(r, app) {
  // Stored files, checked against the signed-in user every time.
  r.get('/files/:id', (ctx) => {
    const u = requireUser(ctx);
    const f = ctx.db.get('SELECT * FROM files WHERE id = ?', ctx.params.id);
    if (!f || !canReadFile(ctx.db, u, f)) fail(404, 'not_found');
    // 1.28.2: an upload is shown only once its metadata has been removed; a failed one was deleted
    if (f.failed) fail(410, 'processing_failed');
    // Videos from phones often carry a location; they are shown only once processed. (Recordings made in the
    // browser carry none, and are ready a second later anyway.)
    if (f.processing && /^video\//.test(f.mime) && !f.path.startsWith('mem:')) fail(409, 'still_processing');
    const src = app.files.read(ctx, f);
    if (!src) fail(404, 'not_found');
    sendFileRange(ctx.req, ctx.res, { ...src, mime: f.mime, name: f.name || f.id, download: ctx.query.download === '1' });
  });

  // Hatch pack download link from the email. Works without signing in, until it expires.
  r.get('/pack/:token', (ctx) => {
    if (!app.limiter.hit('pack:' + ctx.ip, 30, 60 * 60000)) fail(429, 'too_many_attempts');
    const k = app.db.get('SELECT * FROM packs WHERE token_hash = ?', sha256(ctx.params.token));
    const gone = () => {
      ctx.res.writeHead(410, { 'Content-Type': 'text/html; charset=utf-8' });
      ctx.res.end('<!doctype html><meta charset="utf-8"><title>Dyson-Nestbox</title><body style="font-family:system-ui;padding:40px;background:#FFF4DE;color:#3B2414"><h1>🐔 This link has expired</h1><p>This Hatch pack link is no longer available. Please sign in to Dyson-Nestbox or contact the school.</p><p lang="fr">Ce lien a expiré.</p><p lang="de">Dieser Link ist abgelaufen.</p><p lang="lb">Dëse Link ass ofgelaf.</p></body>');
    };
    if (!k || Date.parse(k.expires_at) < Date.now() || k.downloads >= k.max_downloads || !fs.existsSync(k.path)) return gone();
    app.db.run('UPDATE packs SET downloads = downloads + 1 WHERE id = ?', k.id);
    sendFileRange(ctx.req, ctx.res, { source: app.files.open(k.path), mime: 'application/zip', name: `dyson-nestbox-${k.label.replace(/\W+/g, '-')}.zip`, download: true });
  });

  const adminOnly = (ctx) => {
    const u = requireAdmin(ctx);
    if (!ctx.demo && !u.totp_enabled) fail(403, 'two_factor_required');
    return u;
  };

  r.get('/api/admin/data', (ctx) => {
    const u = adminOnly(ctx);
    const s = ctx.db.get('SELECT * FROM schools WHERE id = ?', u.school_id);
    const packs = ctx.db.all(`SELECT k.*, p.first_name AS pf, p.last_name AS pl FROM packs k LEFT JOIN users p ON p.id = k.parent_id
      WHERE k.school_id = ? AND k.reminded != 99 ORDER BY k.expires_at, k.label`, u.school_id);
    let backups = [];
    // On a multi-school server, backups cover every school, so only the server operator manages them.
    const manageBackups = !ctx.demo && !app.cfg.multiSchool;
    if (manageBackups && fs.existsSync(app.cfg.backupDir)) {
      backups = fs.readdirSync(app.cfg.backupDir).filter((f) => f.startsWith('nestbox-')).sort().reverse().slice(0, 10)
        .map((f) => ({ name: f, size: fs.statSync(`${app.cfg.backupDir}/${f}`).size }));
    }
    return {
      yearEnd: s.year_end, yearState: s.year_state, downloadDays: s.download_days, carryOver: !!s.carry_over,
      leaving: ctx.db.all("SELECT id, first_name, last_name, avatar, delete_after FROM users WHERE school_id = ? AND role = 'pupil' AND status = 'leaving' ORDER BY delete_after", u.school_id)
        .map((p) => ({ id: p.id, name: pupilName(p), avatar: p.avatar, deleteAfter: p.delete_after })),
      packs: packs.map((k) => ({ id: k.id, label: k.label, parent: k.pf ? `${k.pf} ${k.pl}`.trim() : null, expiresAt: k.expires_at, downloads: k.downloads, maxDownloads: k.max_downloads })),
      deletions: ctx.db.all('SELECT summary, created_at FROM deletion_log WHERE school_id = ? ORDER BY id DESC LIMIT 50', u.school_id),
      backups, backupDays: app.cfg.backupDays, manageBackups,
    };
  });

  r.post('/api/admin/year-end/run', async (ctx) => {
    const u = adminOnly(ctx);
    const b = await readJson(ctx.req);
    if (b.confirm !== 'YEAR END') fail(400, 'confirm_required');
    const n = await runYearEnd(app, ctx.db, ctx.school, { demoFiles: ctx.demo?.files, packDir: ctx.demo?.tmpDir, sendEmail: !ctx.demo });
    app.audit(ctx, 'year_end_run', n);
    return { packs: n };
  });

  // Admin copy of a pack (archive copy, or pupils without a parent account).
  r.get('/api/admin/packs/:id/download', (ctx) => {
    const u = adminOnly(ctx);
    const k = ctx.db.get('SELECT * FROM packs WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!k || k.parent_id || !fs.existsSync(k.path)) fail(404, 'not_found');
    app.audit(ctx, 'pack_downloaded_by_admin', k.id);
    sendFileRange(ctx.req, ctx.res, { source: app.files.open(k.path), mime: 'application/zip', name: `dyson-nestbox-${k.label.replace(/\W+/g, '-')}.zip`, download: true });
  });

  // Access request (GDPR Art. 15/20): a one-off pack for a pupil, without deleting anything.
  r.get('/api/admin/export/:pupilId', (ctx) => {
    adminOnly(ctx);
    const p = requirePupilAccess(ctx, ctx.params.pupilId);
    const file = buildPack(app, ctx.db, p, ctx.user.lang, ctx.demo?.files, ctx.demo?.tmpDir);
    app.audit(ctx, 'access_export', p.id);
    ctx.res.on('finish', () => { try { fs.unlinkSync(file); } catch {} });
    sendFileRange(ctx.req, ctx.res, { filePath: file, mime: 'application/zip', name: `dyson-nestbox-${p.first_name}.zip`, download: true });
  });

  r.post('/api/admin/backup', (ctx) => {
    adminOnly(ctx);
    if (app.cfg.multiSchool) fail(403, 'forbidden');
    const out = backup(app);
    app.audit(ctx, 'backup_run', '');
    return { ok: true, file: out.split('/').pop() };
  }, { noDemo: true });
}

export { startLeaving };
