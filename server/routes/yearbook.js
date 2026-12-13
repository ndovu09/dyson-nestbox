// The school yearbook (1.18.0). Families can agree that photos and videos in which their child can be seen
// may be printed in the yearbook (a parents' choice that every parent with parental responsibility must give).
// Only then does the school keep a full-quality copy of a photo or video, next to the normal one. Staff mark
// pieces of work "for the yearbook" and download the full-quality files, one by one or as a ZIP. The choice is
// checked again at every download; when a family says no, the full-quality copies are removed (sweep).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fail, readJson, readBody, sendFileRange } from '../http.js';
import { requireUser, requireStaff, requireClass, canSeePupil, pupilName, isStaff } from '../perms.js';
import { consentState } from '../consent.js';
import { featureOn } from '../features.js';
import { ZipWriter } from '../zip.js';
import { randomToken } from '../security.js';

const ZIP_LIMIT = 1500 * 1024 * 1024; // larger sets are downloaded piece by piece
const ZIP_FILE_LIMIT = 400 * 1024 * 1024;
const ext = (mime) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' }[mime] || 'bin');
const safe = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ._-]+/g, '').trim().slice(0, 60) || 'item';

/** May this pupil appear in the yearbook? */
export const yearbookAllowed = (db, school, pupilId) => featureOn(school, 'yearbook') && !db.get('SELECT is_sample FROM users WHERE id = ?', pupilId)?.is_sample
  && consentState(db, school, pupilId).allowed.yearbook;

/** After a post is made: full-quality copies are only kept for a child whose family agreed. */
export function checkFullCopies(app, db, school, postId) {
  const p = db.get('SELECT * FROM posts WHERE id = ?', postId);
  if (!p) return;
  if (yearbookAllowed(db, school, p.pupil_id)) return;
  for (const f of db.all('SELECT f.* FROM files f JOIN post_files pf ON pf.file_id = f.id WHERE pf.post_id = ? AND f.full_size IS NOT NULL', p.id)) app.files.dropFull(db, f);
  if (p.yearbook) db.run('UPDATE posts SET yearbook = 0 WHERE id = ?', p.id);
}

/** Hourly: removes full-quality copies when a family has said no (or the school switched the yearbook off). */
export function sweepFullCopies(app, db) {
  let n = 0;
  const schools = new Map();
  for (const f of db.all('SELECT f.*, p.pupil_id, p.id AS post_id FROM files f JOIN post_files pf ON pf.file_id = f.id JOIN posts p ON p.id = pf.post_id WHERE f.full_size IS NOT NULL')) {
    if (!schools.has(f.school_id)) schools.set(f.school_id, db.get('SELECT * FROM schools WHERE id = ?', f.school_id));
    if (yearbookAllowed(db, schools.get(f.school_id), f.pupil_id)) continue;
    app.files.dropFull(db, f);
    db.run('UPDATE posts SET yearbook = 0 WHERE id = ?', f.post_id);
    n++;
  }
  return n;
}

export function register(r, app) {
  const cfg = app.cfg;

  // A full-quality picture for a photo just uploaded (the normal one is made smaller on the device).
  r.post('/api/files/:id/full', async (ctx) => {
    const u = requireUser(ctx, ['pupil', 'parent', 'admin', 'teacher', 'support', 'specialist']);
    const f = ctx.db.get('SELECT * FROM files WHERE id = ? AND owner_id = ?', ctx.params.id, u.id);
    if (!f || f.purpose !== 'post_photo' || ctx.db.get('SELECT 1 AS x FROM post_files WHERE file_id = ?', f.id)) fail(404, 'not_found');
    if (u.role === 'pupil' && [u.id, ...(ctx.partnerIds || [])].some((id) => !yearbookAllowed(ctx.db, ctx.school, id))) fail(403, 'yearbook_consent');
    const buffer = await readBody(ctx.req, cfg.maxUploadMb * 1024 * 1024);
    if (!buffer.length) fail(400, 'empty_file');
    return app.files.saveFull(ctx, f, buffer);
  });

  const postFor = (ctx, id) => {
    const p = ctx.db.get('SELECT * FROM posts WHERE id = ? AND school_id = ?', Number(id), ctx.user.school_id);
    if (!p || !canSeePupil(ctx.db, ctx.user, p.pupil_id)) fail(404, 'not_found');
    return p;
  };
  const media = (db, postId) => db.all("SELECT f.* FROM files f JOIN post_files pf ON pf.file_id = f.id WHERE pf.post_id = ? AND (f.mime LIKE 'image/%' OR f.mime LIKE 'video/%') ORDER BY pf.position", postId);

  // Staff mark a piece of work for the yearbook.
  r.post('/api/posts/:id/yearbook', async (ctx) => {
    requireStaff(ctx);
    const p = postFor(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    if (b.on) {
      if (p.status !== 'approved' || p.staff_only) fail(400, 'yearbook_not_approved');
      if (!media(ctx.db, p.id).length) fail(400, 'yearbook_no_media');
      if (!yearbookAllowed(ctx.db, ctx.school, p.pupil_id)) fail(403, 'yearbook_consent');
    }
    ctx.db.run('UPDATE posts SET yearbook = ? WHERE id = ?', b.on ? 1 : 0, p.id);
    app.audit(ctx, b.on ? 'yearbook_marked' : 'yearbook_unmarked', p.id);
    return { yearbook: !!b.on };
  });

  // What is marked for the yearbook in a class (or all the teacher's classes).
  const items = (ctx, classId) => {
    const c = requireClass(ctx, classId);
    const rows = ctx.db.all(`SELECT p.*, u.first_name, u.last_name, u.avatar FROM posts p JOIN users u ON u.id = p.pupil_id
      WHERE p.class_id = ? AND p.yearbook = 1 AND p.status = 'approved' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name, p.id`, c.id);
    return { c, list: rows.map((p) => {
      const ok = yearbookAllowed(ctx.db, ctx.school, p.pupil_id);
      return { p, ok, files: media(ctx.db, p.id) };
    }) };
  };
  r.get('/api/yearbook', (ctx) => {
    requireStaff(ctx);
    const { c, list } = items(ctx, ctx.query.classId);
    return {
      class: { id: c.id, name: c.name },
      items: list.map(({ p, ok, files }) => ({
        postId: p.id, pupil: pupilName(p), avatar: p.avatar, title: p.title || '', body: p.body.slice(0, 120), at: p.created_at, allowed: ok,
        files: files.map((f) => ({ id: f.id, mime: f.mime, url: `/files/${f.id}`, full: !!f.full_size, size: f.full_size || f.size })),
      })),
    };
  });

  // One file, in full quality when there is a copy.
  r.get('/api/yearbook/files/:id', (ctx) => {
    const u = requireStaff(ctx);
    const f = ctx.db.get('SELECT * FROM files WHERE id = ? AND school_id = ?', ctx.params.id, u.school_id);
    const p = f && ctx.db.get('SELECT p.* FROM posts p JOIN post_files pf ON pf.post_id = p.id WHERE pf.file_id = ? AND p.yearbook = 1', f.id);
    if (!p || !canSeePupil(ctx.db, u, p.pupil_id)) fail(404, 'not_found');
    if (!yearbookAllowed(ctx.db, ctx.school, p.pupil_id)) fail(403, 'yearbook_consent');
    const best = f.path.startsWith('mem:') ? null : app.files.openBest(f);
    const src = best ? { source: best.source } : app.files.read(ctx, f);
    if (!src) fail(404, 'not_found');
    const pupil = ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', p.pupil_id);
    app.audit(ctx, 'yearbook_file_downloaded', f.id);
    sendFileRange(ctx.req, ctx.res, { ...src, mime: best?.mime || f.mime, name: `${safe(pupilName(pupil))} - ${p.id}.${ext(best?.mime || f.mime)}`, download: true });
  });

  // ---- ZIP export -------------------------------------------------------------------------
  // Files are added one at a time; anything over the limits is left out and listed in README.txt.
  // 1.20.0: staff confirm first that only children whose families agreed can be recognised; file names can be neutral.
  function sendZip(ctx, groups, zipName, { neutral = false } = {}) {
    const tmp = path.join(os.tmpdir(), `yearbook-${randomToken(8)}.zip`);
    const zip = new ZipWriter(tmp);
    let total = 0, n = 0;
    const skipped = [];
    const several = groups.length > 1;
    try {
      for (const { c, list } of groups) {
        for (const { p, ok, files } of list) {
          if (!ok) continue;
          files.forEach((f, i) => {
            const best = f.path.startsWith('mem:') ? null : app.files.openBest(f);
            const size = f.full_size || f.size;
            const label = neutral ? `${safe(c.name).replace(/ /g, '-').toLowerCase()}-${String(n + skipped.length + 1).padStart(4, '0')}` : `${safe(c.name)} - ${safe(pupilName(p))} - ${p.id}${files.length > 1 ? '-' + (i + 1) : ''}`;
            if (size > ZIP_FILE_LIMIT || total + size > ZIP_LIMIT) { skipped.push(label); return; }
            const data = best ? best.source.readAll() : app.files.readAll(f, ctx.demo?.files ?? ctx.demo?.seedFiles);
            if (!data) return;
            total += data.length; n++;
            zip.add(`${several ? safe(c.name) + '/' : ''}${label}.${ext(best?.mime || f.mime)}`, data, { compress: false });
          });
        }
      }
      zip.add('README.txt', `Dyson-Nestbox – yearbook files\n${groups.map((g) => g.c.name).join(', ')}\n\n${n} files, full quality where the school kept a copy.\nOnly pupils whose families agreed to the yearbook are included. Before export, staff confirmed that no other child can be recognised in these photos.\n${skipped.length ? `\nNot in this ZIP because they are too large – download them one by one:\n${skipped.map((x) => '- ' + x).join('\n')}\n` : ''}\nUse these files only for the school yearbook, and delete them when it is printed.\nIf a printer receives them, the school needs a processing agreement with the printer (GDPR art. 28) – see docs/legal/processor-agreement.md, “Printers”.\n`);
      zip.close();
      app.audit(ctx, 'yearbook_downloaded', `${groups.map((g) => g.c.id).join(',')}:${n} confirmed${neutral ? ' neutral-names' : ''}`);
      const stream = fs.createReadStream(tmp);
      stream.on('close', () => fs.rm(tmp, { force: true }, () => {}));
      ctx.res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${zipName}"; filename*=UTF-8''${encodeURIComponent(zipName)}`, 'Content-Length': fs.statSync(tmp).size, 'Cache-Control': 'no-store' });
      stream.pipe(ctx.res);
    } catch (e) { try { fs.rmSync(tmp, { force: true }); } catch {} throw e; }
  }
  const zipNameFor = (ctx, groups) => {
    const day = new Date().toISOString().slice(0, 10);
    return groups.length === 1 ? `yearbook-${safe(groups[0].c.name).replace(/ /g, '-')}-${day}.zip` : `yearbook-${safe(ctx.school?.name || 'school').replace(/ /g, '-')}-${day}.zip`;
  };

  // Everything allowed in a class, as one ZIP (teachers' class page).
  r.get('/api/yearbook/download', (ctx) => {
    requireStaff(ctx);
    if (ctx.query.confirmed !== '1') fail(400, 'yearbook_confirm_needed');
    const g = items(ctx, ctx.query.classId);
    sendZip(ctx, [g], zipNameFor(ctx, [g]), { neutral: ctx.query.neutral === '1' });
  });

  // 1.18.1: the selection for the yearbook (ticked files), kept on the server so it can be done over several days.
  const fileInPost = (ctx, fileId) => {
    const row = ctx.db.get(`SELECT f.id, p.pupil_id, p.class_id FROM files f JOIN post_files pf ON pf.file_id = f.id JOIN posts p ON p.id = pf.post_id
      WHERE f.id = ? AND f.school_id = ? AND p.yearbook = 1 AND p.status = 'approved'`, String(fileId), ctx.user.school_id);
    return row && canSeePupil(ctx.db, ctx.user, row.pupil_id) ? row : null;
  };
  r.put('/api/yearbook/picks', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const ids = (Array.isArray(b.fileIds) ? b.fileIds : []).slice(0, 2000).map(String);
    let n = 0;
    for (const id of ids) {
      if (!fileInPost(ctx, id)) continue;
      if (b.on) ctx.db.run('INSERT OR IGNORE INTO yearbook_picks(file_id, school_id, picked_by) VALUES (?,?,?)', id, u.school_id, u.id);
      else ctx.db.run('DELETE FROM yearbook_picks WHERE file_id = ? AND school_id = ?', id, u.school_id);
      n++;
    }
    return { changed: n };
  });

  // Admin → Yearbook: every class with what teachers chose for it, and the admin's selection.
  r.get('/api/admin/yearbook', (ctx) => {
    const u = requireUser(ctx, ['admin']);
    if (!ctx.demo && !u.totp_enabled) fail(403, 'two_factor_required');
    const picked = new Set(ctx.db.all('SELECT file_id FROM yearbook_picks WHERE school_id = ?', u.school_id).map((x) => x.file_id));
    const classes = ctx.db.all('SELECT id FROM classes WHERE school_id = ? AND archived = 0 ORDER BY name', u.school_id);
    return {
      classes: classes.map(({ id }) => {
        const { c, list } = items(ctx, id);
        return {
          id: c.id, name: c.name, yearGroup: c.year_group,
          items: list.map(({ p, ok, files }) => ({
            postId: p.id, pupil: pupilName(p), avatar: p.avatar, title: p.title || '', at: p.created_at, allowed: ok,
            files: files.map((f) => ({ id: f.id, mime: f.mime, url: `/files/${f.id}`, full: !!f.full_size, size: f.full_size || f.size, picked: picked.has(f.id) })),
          })),
        };
      }),
    };
  });

  // Export the selection: one class (ZIP named after it) or several (a folder per class). A short-lived link is
  // made first, so the browser can download the ZIP directly.
  const exportsWaiting = new Map();
  r.post('/api/yearbook/export', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const classIds = Array.isArray(b.classIds) ? b.classIds.map(Number).filter(Boolean).slice(0, 200) : [];
    if (!classIds.length) fail(400, 'missing_fields');
    if (b.confirmed !== true) fail(400, 'yearbook_confirm_needed');
    for (const id of classIds) requireClass(ctx, id);
    const token = randomToken(18);
    exportsWaiting.set(token, { userId: u.id, classIds, picked: b.picked !== false, neutral: !!b.neutralNames, at: Date.now() });
    for (const [k, v] of exportsWaiting) if (Date.now() - v.at > 10 * 60000) exportsWaiting.delete(k);
    return { url: `/api/yearbook/export/${token}` };
  });
  r.get('/api/yearbook/export/:token', (ctx) => {
    const u = requireStaff(ctx);
    const job = exportsWaiting.get(ctx.params.token);
    if (!job || job.userId !== u.id || Date.now() - job.at > 10 * 60000) fail(404, 'not_found');
    exportsWaiting.delete(ctx.params.token);
    const picked = new Set(ctx.db.all('SELECT file_id FROM yearbook_picks WHERE school_id = ?', u.school_id).map((x) => x.file_id));
    const groups = job.classIds.map((id) => items(ctx, id))
      .map((g) => ({ c: g.c, list: g.list.map((x) => ({ ...x, files: job.picked ? x.files.filter((f) => picked.has(f.id)) : x.files })).filter((x) => x.files.length) }))
      .filter((g) => g.list.some((x) => x.ok));
    if (!groups.length) fail(400, 'yearbook_nothing_selected');
    sendZip(ctx, groups, zipNameFor(ctx, groups), { neutral: job.neutral });
  });
}
