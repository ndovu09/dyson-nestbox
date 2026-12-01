// Communication: announcements, parent–teacher messages, concerns, the parent feed
// and Hatch pack downloads from the parent's account.
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import { fail, readJson, sendFileRange } from '../http.js';
import {
  requireUser, requireStaff, requireClass, isStaff, staffClassIds, childIds, pupilClassIds, staffForPupil, canSeePupil, pupilName, fullName, STAFF,
} from '../perms.js';
import { queue } from '../notify.js';
import { compose, tr } from '../mail.js';

const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');

export function register(r, app) {
  const cfg = app.cfg;

  // ---- Announcements -----------------------------------------------------------
  r.get('/api/announcements', (ctx) => {
    const u = requireUser(ctx);
    let classIds = [];
    if (u.role === 'parent') classIds = [...new Set(childIds(ctx.db, u.id).flatMap((k) => pupilClassIds(ctx.db, k)))];
    else if (u.role === 'pupil') classIds = pupilClassIds(ctx.db, u.id);
    else if (isStaff(u)) classIds = staffClassIds(ctx.db, u);
    const rows = ctx.db.all(`SELECT a.*, u.first_name, u.last_name, c.name AS class_name FROM announcements a LEFT JOIN users u ON u.id = a.author_id LEFT JOIN classes c ON c.id = a.class_id
      WHERE a.school_id = ? AND (a.class_id IS NULL OR a.class_id IN ${inList(classIds)}) ORDER BY a.id DESC LIMIT 100`, u.school_id, ...classIds);
    return { announcements: rows.map((a) => ({ id: a.id, title: a.title, body: a.body, className: a.class_name || null, author: fullName(a), at: a.created_at, canDelete: isStaff(u) && (u.role === 'admin' || a.author_id === u.id) })) };
  });
  r.post('/api/announcements', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    if (!b.title) fail(400, 'missing_fields');
    let classId = null;
    if (b.classId) classId = requireClass(ctx, b.classId).id;
    else if (u.role !== 'admin') fail(403, 'school_wide_admin_only');
    if (!u.can_message_parents && u.role !== 'admin') fail(403, 'forbidden');
    const id = ctx.db.insert('INSERT INTO announcements(school_id, class_id, author_id, title, body) VALUES (?,?,?,?,?)', u.school_id, classId, u.id, String(b.title).slice(0, 200), String(b.body || '').slice(0, 5000));
    const parents = classId
      ? ctx.db.all('SELECT DISTINCT l.parent_id AS id FROM parent_links l JOIN class_pupils cp ON cp.pupil_id = l.pupil_id WHERE cp.class_id = ?', classId)
      : ctx.db.all("SELECT id FROM users WHERE school_id = ? AND role = 'parent' AND status = 'active'", u.school_id);
    for (const p of parents) queue(ctx.db, u.school_id, p.id, 'announcement', { title: String(b.title).slice(0, 120) });
    app.audit(ctx, 'announcement_posted', id);
    return { id };
  });
  r.del('/api/announcements/:id', (ctx) => {
    const u = requireStaff(ctx);
    const a = ctx.db.get('SELECT * FROM announcements WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!a || (u.role !== 'admin' && a.author_id !== u.id)) fail(404, 'not_found');
    ctx.db.run('DELETE FROM announcements WHERE id = ?', a.id);
    return { ok: true };
  });

  // ---- Messages between parents and staff --------------------------------------
  r.get('/api/messaging/contacts', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    if (u.role === 'parent') {
      return {
        children: childIds(ctx.db, u.id).map((id) => {
          const p = ctx.db.get('SELECT * FROM users WHERE id = ?', id);
          return { id, name: pupilName(p), staff: staffForPupil(ctx.db, id).filter((s) => s.can_message_parents).map((s) => ({ id: s.id, name: fullName(s), role: s.role })) };
        }),
      };
    }
    if (!u.can_message_parents && u.role !== 'admin') return { pupils: [] };
    const ids = staffClassIds(ctx.db, u);
    const pupils = ctx.db.all(`SELECT DISTINCT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id IN ${inList(ids)} AND u.status IN ('active','leaving') ORDER BY u.first_name`, ...ids);
    return {
      pupils: pupils.map((p) => ({
        id: p.id, name: pupilName(p), avatar: p.avatar,
        parents: ctx.db.all("SELECT u.id, u.first_name, u.last_name FROM parent_links l JOIN users u ON u.id = l.parent_id WHERE l.pupil_id = ? AND u.status IN ('active','invited')", p.id).map((x) => ({ id: x.id, name: fullName(x) })),
      })),
    };
  });

  const threadOut = (db, t, me) => {
    const parent = db.get('SELECT first_name, last_name FROM users WHERE id = ?', t.parent_id);
    const staff = db.get('SELECT first_name, last_name, role FROM users WHERE id = ?', t.staff_id);
    const pupil = db.get('SELECT first_name, last_name, avatar FROM users WHERE id = ?', t.pupil_id);
    const last = db.get('SELECT body, created_at, author_id FROM messages WHERE thread_id = ? ORDER BY id DESC LIMIT 1', t.id);
    return {
      id: t.id, subject: t.subject, updatedAt: t.updated_at, parent: fullName(parent), staff: fullName(staff), staffRole: staff?.role,
      pupil: pupilName(pupil), pupilAvatar: pupil?.avatar, pupilId: t.pupil_id,
      last: last ? { body: last.body.slice(0, 120), at: last.created_at, mine: last.author_id === me.id } : null,
      unread: db.get('SELECT COUNT(*) AS n FROM messages WHERE thread_id = ? AND author_id != ? AND read_at IS NULL', t.id, me.id).n,
    };
  };
  function requireThread(ctx, id) {
    const t = ctx.db.get('SELECT * FROM threads WHERE id = ? AND school_id = ?', Number(id), ctx.user.school_id);
    if (!t) fail(404, 'not_found');
    const u = ctx.user;
    const mine = t.parent_id === u.id || t.staff_id === u.id;
    if (!mine && u.role !== 'admin') fail(404, 'not_found');
    return { t, mine };
  }
  r.get('/api/threads', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const rows = u.role === 'admin' && ctx.query.all === '1'
      ? ctx.db.all('SELECT * FROM threads WHERE school_id = ? ORDER BY updated_at DESC LIMIT 200', u.school_id)
      : ctx.db.all('SELECT * FROM threads WHERE (parent_id = ? OR staff_id = ?) ORDER BY updated_at DESC LIMIT 200', u.id, u.id);
    return { threads: rows.map((t) => threadOut(ctx.db, t, u)) };
  });
  r.post('/api/threads', async (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const b = await readJson(ctx.req);
    const body = String(b.body || '').trim().slice(0, 5000);
    if (!body) fail(400, 'empty_message');
    const pupilId = Number(b.pupilId);
    let parentId, staffId;
    if (u.role === 'parent') {
      if (!childIds(ctx.db, u.id).includes(pupilId)) fail(404, 'pupil_not_found');
      const allowed = staffForPupil(ctx.db, pupilId).filter((s) => s.can_message_parents).map((s) => s.id);
      if (!allowed.includes(Number(b.staffId))) fail(400, 'cannot_message_this_person');
      parentId = u.id; staffId = Number(b.staffId);
    } else {
      if (!u.can_message_parents && u.role !== 'admin') fail(403, 'forbidden');
      if (!canSeePupil(ctx.db, u, pupilId)) fail(404, 'pupil_not_found');
      if (!ctx.db.get('SELECT 1 AS x FROM parent_links WHERE parent_id = ? AND pupil_id = ?', Number(b.parentId), pupilId)) fail(400, 'cannot_message_this_person');
      parentId = Number(b.parentId); staffId = u.id;
    }
    let t = ctx.db.get('SELECT * FROM threads WHERE parent_id = ? AND staff_id = ? AND pupil_id = ?', parentId, staffId, pupilId);
    const tid = t ? t.id : ctx.db.insert('INSERT INTO threads(school_id, parent_id, staff_id, pupil_id, subject) VALUES (?,?,?,?,?)', u.school_id, parentId, staffId, pupilId, String(b.subject || '').slice(0, 200));
    ctx.db.insert('INSERT INTO messages(thread_id, author_id, body) VALUES (?,?,?)', tid, u.id, body);
    ctx.db.run('UPDATE threads SET updated_at = ? WHERE id = ?', new Date().toISOString(), tid);
    queue(ctx.db, u.school_id, u.id === parentId ? staffId : parentId, 'message', { from: fullName(u) });
    return { id: tid };
  });
  r.get('/api/threads/:id', (ctx) => {
    requireUser(ctx, ['parent', ...STAFF]);
    const { t, mine } = requireThread(ctx, ctx.params.id);
    if (mine) ctx.db.run('UPDATE messages SET read_at = ? WHERE thread_id = ? AND author_id != ? AND read_at IS NULL', new Date().toISOString(), t.id, ctx.user.id);
    else app.audit(ctx, 'thread_viewed_by_admin', t.id);
    const msgs = ctx.db.all('SELECT m.*, u.first_name, u.last_name, u.role FROM messages m LEFT JOIN users u ON u.id = m.author_id WHERE m.thread_id = ? ORDER BY m.id', t.id);
    return {
      thread: threadOut(ctx.db, t, ctx.user), readOnly: !mine,
      messages: msgs.map((m) => ({ id: m.id, body: m.body, at: m.created_at, mine: m.author_id === ctx.user.id, from: fullName(m), role: m.role, read: !!m.read_at })),
    };
  });
  r.post('/api/threads/:id/messages', async (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const { t, mine } = requireThread(ctx, ctx.params.id);
    if (!mine) fail(403, 'read_only');
    const b = await readJson(ctx.req);
    const body = String(b.body || '').trim().slice(0, 5000);
    if (!body) fail(400, 'empty_message');
    const id = ctx.db.insert('INSERT INTO messages(thread_id, author_id, body) VALUES (?,?,?)', t.id, u.id, body);
    ctx.db.run('UPDATE threads SET updated_at = ? WHERE id = ?', new Date().toISOString(), t.id);
    queue(ctx.db, u.school_id, u.id === t.parent_id ? t.staff_id : t.parent_id, 'message', { from: fullName(u) });
    return { id };
  });

  // ---- Concerns (safeguarding) -------------------------------------------------
  r.post('/api/concerns', async (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const b = await readJson(ctx.req);
    const body = String(b.body || '').trim().slice(0, 5000);
    if (!body) fail(400, 'missing_fields');
    let pupilId = b.pupilId ? Number(b.pupilId) : null;
    if (pupilId && !canSeePupil(ctx.db, u, pupilId)) pupilId = null;
    const id = ctx.db.insert('INSERT INTO concerns(school_id, reporter_id, pupil_id, post_id, body) VALUES (?,?,?,?,?)', u.school_id, u.id, pupilId, b.postId ? Number(b.postId) : null, body);
    if (!ctx.demo) {
      const leads = ctx.db.all("SELECT * FROM users WHERE school_id = ? AND status = 'active' AND (is_safeguarding = 1 OR role = 'admin') AND email IS NOT NULL", u.school_id);
      for (const l of leads) {
        const mail = compose({ lang: l.lang, school: ctx.school.name, name: l.first_name, subject: tr(l.lang, 'concern_subject'), lines: [tr(l.lang, 'concern_body')], button: { label: tr(l.lang, 'notify_button'), url: `${cfg.baseUrl}/#/concerns` } });
        app.mailer.send({ to: l.email, ...mail }).catch((e) => console.error('concern mail failed', e.message));
      }
    }
    app.audit(ctx, 'concern_reported', id);
    return { id };
  });

  // ---- Parent: Hatch packs in the account --------------------------------------
  r.get('/api/parent/packs', (ctx) => {
    const u = requireUser(ctx, ['parent']);
    const rows = ctx.db.all("SELECT * FROM packs WHERE parent_id = ? AND expires_at > ? AND reminded != 99 ORDER BY id DESC", u.id, new Date().toISOString());
    return { packs: rows.map((k) => ({ id: k.id, label: k.label, expiresAt: k.expires_at, downloads: k.downloads, maxDownloads: k.max_downloads })) };
  });
  r.get('/api/parent/packs/:id/download', (ctx) => {
    const u = requireUser(ctx, ['parent']);
    const k = ctx.db.get('SELECT * FROM packs WHERE id = ? AND parent_id = ?', Number(ctx.params.id), u.id);
    if (!k || Date.parse(k.expires_at) < Date.now() || !fs.existsSync(k.path)) fail(404, 'pack_not_found');
    ctx.db.run('UPDATE packs SET downloads = downloads + 1 WHERE id = ?', k.id);
    sendFileRange(ctx.req, ctx.res, { filePath: k.path, mime: 'application/zip', name: `dyson-nestbox-${k.label.replace(/\W+/g, '-')}.zip`, download: true });
  });
}
