// Communication: announcements, parent–teacher messages, concerns, the parent feed
// and Hatch pack downloads from the parent's account.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import { sealText } from '../security.js';
import { fail, readJson, sendFileRange } from '../http.js';
import {
  requireUser, requireStaff, requireClass, isStaff, staffClassIds, childIds, pupilClassIds, staffForPupil, canSeePupil, pupilName, fullName, STAFF,
} from '../perms.js';
import { queue } from '../notify.js';
import { consentState } from '../consent.js';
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
    return { announcements: rows.map((a) => ({ id: a.id, title: a.title, body: a.body, className: a.class_name || null, author: fullName(a), at: a.created_at, canDelete: isStaff(u) && (u.role === 'admin' || a.author_id === u.id), ...storyOut(ctx, a, u), ...(isStaff(u) ? seenBy(ctx.db, a) : {}) })) };
  });

  // ---- "Seen by" (1.9.0): how many families have opened a news item. Staff see numbers, never names.
  function seenBy(db, a) {
    const families = a.class_id
      ? db.get('SELECT COUNT(DISTINCT l.parent_id) AS n FROM parent_links l JOIN class_pupils cp ON cp.pupil_id = l.pupil_id JOIN users u ON u.id = l.parent_id WHERE cp.class_id = ? AND u.is_sample = 0', a.class_id).n
      : db.get("SELECT COUNT(DISTINCT l.parent_id) AS n FROM parent_links l JOIN users u ON u.id = l.parent_id WHERE u.school_id = ? AND u.status = 'active' AND u.is_sample = 0", a.school_id).n;
    const seen = db.get('SELECT COUNT(*) AS n FROM announcement_views WHERE announcement_id = ?', a.id).n;
    return { seen: Math.min(seen, families), families };
  }
  r.post('/api/announcements/seen', async (ctx) => {
    const u = requireUser(ctx, ['parent']);
    const b = await readJson(ctx.req);
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter(Boolean).slice(0, 100);
    const classIds = [...new Set(childIds(ctx.db, u.id).flatMap((k) => pupilClassIds(ctx.db, k)))];
    for (const id of ids) {
      const ok = ctx.db.get(`SELECT 1 AS x FROM announcements WHERE id = ? AND school_id = ? AND (class_id IS NULL OR class_id IN ${inList(classIds)})`, id, u.school_id, ...classIds);
      if (ok) ctx.db.run('INSERT OR IGNORE INTO announcement_views(announcement_id, user_id) VALUES (?,?)', id, u.id);
    }
    return { ok: true };
  });

  // ---- Class story (1.8.0): photos and videos with the news ------------------------------
  // The teacher says which children can be seen (or that none can). Every child shown needs the
  // photo choice and the "other families may see" choice. If a family later changes its mind,
  // the pictures are hidden from everyone (staff see why) until the teacher removes the story.
  const storyBlockers = (ctx, pupilIds) => pupilIds.filter((pid) => {
    const a = consentState(ctx.db, ctx.school, pid).allowed;
    return !a.photos || !a.share;
  });
  function storyOut(ctx, a, u) {
    const files = ctx.db.all('SELECT f.id, f.mime, f.processing, f.failed FROM announcement_files af JOIN files f ON f.id = af.file_id WHERE af.announcement_id = ? ORDER BY af.position', a.id);
    if (!files.length) return { kind: a.kind || 'news' };
    const shown = ctx.db.all('SELECT p.id, p.first_name, p.last_name FROM announcement_pupils ap JOIN users p ON p.id = ap.pupil_id WHERE ap.announcement_id = ?', a.id);
    const blocked = storyBlockers(ctx, shown.map((x) => x.id));
    return {
      kind: 'story',
      hidden: blocked.length > 0,
      blockedNames: blocked.length && isStaff(u) ? shown.filter((x) => blocked.includes(x.id)).map(pupilName) : undefined,
      shownNames: isStaff(u) ? shown.map(pupilName) : undefined,
      noChildren: !!a.no_children,
      files: blocked.length && !isStaff(u) ? [] : files.map((f) => ({ url: `/files/${f.id}`, mime: f.mime, processing: !!f.processing, failed: !!f.failed })),
      hearts: ctx.db.get('SELECT COUNT(*) AS n FROM announcement_hearts WHERE announcement_id = ?', a.id).n,
      hearted: !!ctx.db.get('SELECT 1 AS x FROM announcement_hearts WHERE announcement_id = ? AND user_id = ?', a.id, u.id),
      canHeart: u.role === 'parent',
    };
  }
  r.post('/api/announcements/:id/heart', async (ctx) => {
    const u = requireUser(ctx, ['parent']);
    const b = await readJson(ctx.req);
    const classIds = [...new Set(childIds(ctx.db, u.id).flatMap((k) => pupilClassIds(ctx.db, k)))];
    const a = ctx.db.get(`SELECT * FROM announcements WHERE id = ? AND school_id = ? AND (class_id IS NULL OR class_id IN ${inList(classIds)})`, Number(ctx.params.id), u.school_id, ...classIds);
    if (!a) fail(404, 'not_found');
    if (b.on === false) ctx.db.run('DELETE FROM announcement_hearts WHERE announcement_id = ? AND user_id = ?', a.id, u.id);
    else ctx.db.run('INSERT OR IGNORE INTO announcement_hearts(announcement_id, user_id) VALUES (?,?)', a.id, u.id);
    return { hearts: ctx.db.get('SELECT COUNT(*) AS n FROM announcement_hearts WHERE announcement_id = ?', a.id).n, hearted: b.on !== false };
  });
  r.post('/api/announcements', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    if (!b.title) fail(400, 'missing_fields');
    let classId = null;
    if (b.classId) classId = requireClass(ctx, b.classId).id;
    else if (u.role !== 'admin') fail(403, 'school_wide_admin_only');
    if (!u.can_message_parents && u.role !== 'admin') fail(403, 'forbidden');
    const fileIds = Array.isArray(b.fileIds) ? [...new Set(b.fileIds.map(String))].slice(0, 12) : [];
    for (const fid of fileIds) {
      const f = ctx.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose IN ('story_photo','story_video')", fid, u.id);
      if (!f || ctx.db.get('SELECT 1 AS x FROM announcement_files WHERE file_id = ?', fid)) fail(400, 'bad_file');
    }
    const pupilIds = Array.isArray(b.pupilIds) ? [...new Set(b.pupilIds.map(Number))] : [];
    for (const pid of pupilIds) {
      const ok = classId ? ctx.db.get('SELECT 1 AS x FROM class_pupils WHERE class_id = ? AND pupil_id = ?', classId, pid) : ctx.db.get("SELECT 1 AS x FROM users WHERE id = ? AND school_id = ? AND role = 'pupil'", pid, u.school_id);
      if (!ok) fail(400, 'bad_pupil');
    }
    if (fileIds.length) {
      if (!pupilIds.length && b.noChildren !== true) fail(400, 'story_who');
      const blocked = storyBlockers(ctx, pupilIds);
      if (blocked.length) fail(409, 'story_consent', { names: blocked.map((id) => pupilName(ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', id))) });
    }
    const id = ctx.db.tx(() => {
      const aid = ctx.db.insert('INSERT INTO announcements(school_id, class_id, author_id, title, body, kind, no_children) VALUES (?,?,?,?,?,?,?)', u.school_id, classId, u.id, String(b.title).slice(0, 200), String(b.body || '').slice(0, 5000),
        fileIds.length ? 'story' : 'news', fileIds.length && !pupilIds.length ? 1 : 0);
      fileIds.forEach((fid, i) => ctx.db.run('INSERT INTO announcement_files(announcement_id, file_id, position) VALUES (?,?,?)', aid, fid, i));
      for (const pid of pupilIds) ctx.db.run('INSERT INTO announcement_pupils(announcement_id, pupil_id) VALUES (?,?)', aid, pid);
      return aid;
    });
    const parents = classId
      ? ctx.db.all('SELECT DISTINCT l.parent_id AS id FROM parent_links l JOIN class_pupils cp ON cp.pupil_id = l.pupil_id WHERE cp.class_id = ?', classId)
      : ctx.db.all("SELECT DISTINCT u.id FROM users u JOIN parent_links l ON l.parent_id = u.id WHERE u.school_id = ? AND u.status = 'active'", u.school_id);
    for (const p of parents) queue(ctx.db, u.school_id, p.id, 'announcement', { title: String(b.title).slice(0, 120) });
    app.audit(ctx, 'announcement_posted', id);
    return { id };
  });
  r.del('/api/announcements/:id', (ctx) => {
    const u = requireStaff(ctx);
    const a = ctx.db.get('SELECT * FROM announcements WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!a || (u.role !== 'admin' && a.author_id !== u.id)) fail(404, 'not_found');
    const files = ctx.db.all('SELECT f.id, f.path FROM announcement_files af JOIN files f ON f.id = af.file_id WHERE af.announcement_id = ?', a.id);
    ctx.db.run('DELETE FROM announcements WHERE id = ?', a.id);
    if (files.length) { app.files.removePaths(files.map((f) => f.path)); for (const f of files) ctx.db.run('DELETE FROM files WHERE id = ?', f.id); }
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
    const pupils = ctx.db.all(`SELECT DISTINCT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id IN ${inList(ids)} AND u.status IN ('active','leaving') AND u.is_sample = 0 ORDER BY u.first_name`, ...ids);
    return {
      pupils: pupils.map((p) => ({
        id: p.id, name: pupilName(p), avatar: p.avatar,
        parents: ctx.db.all("SELECT u.id, u.first_name, u.last_name FROM parent_links l JOIN users u ON u.id = l.parent_id WHERE l.pupil_id = ? AND u.status IN ('active','invited')", p.id).map((x) => ({ id: x.id, name: fullName(x) })),
      })),
    };
  });

  // ---- Messages (1.7.0: several staff per conversation, passing on, urgent) --------------------
  // threads.staff_id is the lead; colleagues added later are in thread_staff. Everyone in a
  // conversation sees who joined, was passed the conversation or left (messages of kind 'event').
  const staffIdsOf = (db, t) => [t.staff_id, ...db.all('SELECT user_id FROM thread_staff WHERE thread_id = ? ORDER BY created_at', t.id).map((x) => x.user_id)];
  const isMember = (db, t, uid) => t.parent_id === uid || staffIdsOf(db, t).includes(uid);
  const unreadFor = (db, t, uid) => {
    const r = db.get('SELECT last_id FROM thread_reads WHERE thread_id = ? AND user_id = ?', t.id, uid);
    return r
      ? db.get("SELECT COUNT(*) AS n FROM messages WHERE thread_id = ? AND author_id IS NOT ? AND kind = 'text' AND id > ?", t.id, uid, r.last_id).n
      : db.get("SELECT COUNT(*) AS n FROM messages WHERE thread_id = ? AND author_id IS NOT ? AND kind = 'text' AND read_at IS NULL", t.id, uid).n;
  };
  const threadOut = (db, t, me, kept = null) => {
    const parent = db.get('SELECT first_name, last_name FROM users WHERE id = ?', t.parent_id);
    const pupil = db.get('SELECT first_name, last_name, avatar FROM users WHERE id = ?', t.pupil_id);
    if (kept) {
      // A kept copy shows the conversation as it was when it was passed on, and nothing after.
      const last = db.get("SELECT body, created_at, author_id FROM messages WHERE thread_id = ? AND kind = 'text' AND id <= ? ORDER BY id DESC LIMIT 1", t.id, kept.until_id);
      const to = kept.passed_to ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', kept.passed_to) : null;
      return {
        id: t.id, subject: t.subject, updatedAt: kept.created_at, parent: fullName(parent), staff: '', staffList: [],
        pupil: pupilName(pupil), pupilAvatar: pupil?.avatar, pupilId: t.pupil_id, urgent: false,
        last: last ? { body: last.body.slice(0, 120), at: last.created_at, mine: last.author_id === me.id } : null,
        unread: 0, kept: { to: to ? fullName(to) : '–', at: kept.created_at },
      };
    }
    const staff = staffIdsOf(db, t).map((id) => db.get('SELECT id, first_name, last_name, role FROM users WHERE id = ?', id)).filter(Boolean);
    const last = db.get("SELECT body, created_at, author_id FROM messages WHERE thread_id = ? AND kind = 'text' ORDER BY id DESC LIMIT 1", t.id);
    return {
      id: t.id, subject: t.subject, updatedAt: t.updated_at, parent: fullName(parent),
      staff: staff.map(fullName).join(', '), staffRole: staff[0]?.role, staffList: staff.map((x) => ({ id: x.id, name: fullName(x) })),
      pupil: pupilName(pupil), pupilAvatar: pupil?.avatar, pupilId: t.pupil_id, urgent: !!t.urgent_open,
      last: last ? { body: last.body.slice(0, 120), at: last.created_at, mine: last.author_id === me.id } : null,
      unread: unreadFor(db, t, me.id),
    };
  };
  // 1.28.5: the copy kept by someone who passed the conversation on (null when there is none)
  const keptOf = (db, t, uid) => db.get('SELECT * FROM thread_kept WHERE thread_id = ? AND user_id = ?', t.id, uid) || null;
  function requireThread(ctx, id, { allowKept = false } = {}) {
    const t = ctx.db.get('SELECT * FROM threads WHERE id = ? AND school_id = ?', Number(id), ctx.user.school_id);
    if (!t) fail(404, 'not_found');
    const u = ctx.user;
    const mine = isMember(ctx.db, t, u.id);
    const kept = !mine && allowKept ? keptOf(ctx.db, t, u.id) : null;
    if (!mine && !kept && u.role !== 'admin') fail(404, 'not_found');
    return { t, mine, kept };
  }
  const event = (db, t, actorId, e) => db.insert("INSERT INTO messages(thread_id, author_id, body, kind) VALUES (?,?,?,'event')", t.id, actorId, JSON.stringify(e));
  const touch = (db, t) => db.run('UPDATE threads SET updated_at = ? WHERE id = ?', new Date().toISOString(), t.id);
  // Everyone in the conversation except the writer gets the usual notification.
  function notifyMembers(db, t, author, kind, payload) {
    for (const uid of [t.parent_id, ...staffIdsOf(db, t)]) if (uid !== author.id) queue(db, t.school_id, uid, kind, payload);
  }
  // Urgent: the staff in the conversation get an email now, also in quiet hours. The email has no
  // message text, only that there is one. An outbox row (marked sent) lets the app count it too.
  function sendUrgent(ctx, t, from, ids = staffIdsOf(ctx.db, t)) {
    const pupil = ctx.db.get('SELECT first_name FROM users WHERE id = ?', t.pupil_id);
    for (const uid of ids) {
      const s = ctx.db.get("SELECT * FROM users WHERE id = ? AND status IN ('active','leaving')", uid);
      if (!s) continue;
      ctx.db.run("INSERT INTO outbox(school_id, user_id, kind, payload, sent_at) VALUES (?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))", t.school_id, uid, 'message', JSON.stringify({ from: fullName(from) }));
      if (ctx.demo || !s.email) continue;
      const mail = compose({ lang: s.lang, school: ctx.school.name, name: s.first_name, subject: tr(s.lang, 'urgent_subject', { school: ctx.school.name }),
        lines: [tr(s.lang, 'urgent_body', { from: fullName(from), pupil: pupil?.first_name || '' })], button: { label: tr(s.lang, 'urgent_button'), url: `${cfg.baseUrl}/#/messages/${t.id}` } });
      app.mailer.send({ to: s.email, ...mail, schoolId: t.school_id }).catch((e) => console.error('urgent mail failed', e.message));
    }
  }

  r.get('/api/threads', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const rows = u.role === 'admin' && ctx.query.all === '1'
      ? ctx.db.all('SELECT * FROM threads WHERE school_id = ? ORDER BY urgent_open DESC, updated_at DESC LIMIT 200', u.school_id)
      : ctx.db.all('SELECT * FROM threads WHERE parent_id = ? OR staff_id = ? OR id IN (SELECT thread_id FROM thread_staff WHERE user_id = ?) ORDER BY urgent_open DESC, updated_at DESC LIMIT 200', u.id, u.id, u.id);
    const threads = rows.map((t) => threadOut(ctx.db, t, u));
    // 1.28.5: copies of conversations this person passed on, after their live ones
    if (u.role !== 'parent' && ctx.query.all !== '1') {
      const kept = ctx.db.all('SELECT t.*, k.until_id AS k_until, k.passed_to AS k_to, k.created_at AS k_at FROM thread_kept k JOIN threads t ON t.id = k.thread_id WHERE k.user_id = ? AND t.school_id = ? ORDER BY k.created_at DESC LIMIT 200', u.id, u.school_id);
      for (const t of kept) threads.push(threadOut(ctx.db, t, u, { until_id: t.k_until, passed_to: t.k_to, created_at: t.k_at }));
    }
    return { threads };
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
    const urgent = u.role === 'parent' && !!b.urgent;
    const found = ctx.db.get('SELECT * FROM threads WHERE parent_id = ? AND staff_id = ? AND pupil_id = ?', parentId, staffId, pupilId);
    const tid = found ? found.id : ctx.db.insert('INSERT INTO threads(school_id, parent_id, staff_id, pupil_id, subject) VALUES (?,?,?,?,?)', u.school_id, parentId, staffId, pupilId, String(b.subject || '').slice(0, 200));
    const t = ctx.db.get('SELECT * FROM threads WHERE id = ?', tid);
    ctx.db.insert('INSERT INTO messages(thread_id, author_id, body, urgent) VALUES (?,?,?,?)', tid, u.id, body, urgent ? 1 : 0);
    if (urgent) ctx.db.run('UPDATE threads SET urgent_open = 1 WHERE id = ?', tid);
    touch(ctx.db, t);
    if (urgent) { sendUrgent(ctx, t, u); app.audit(ctx, 'urgent_message', tid); } else notifyMembers(ctx.db, t, u, 'message', { from: fullName(u) });
    return { id: tid };
  });
  r.get('/api/threads/:id', (ctx) => {
    requireUser(ctx, ['parent', ...STAFF]);
    const { t, mine, kept } = requireThread(ctx, ctx.params.id, { allowKept: true });
    if (kept) {
      // Their own copy of what they already took part in: read-only, not logged as an admin view.
      const msgs = ctx.db.all('SELECT m.*, u.first_name, u.last_name, u.role FROM messages m LEFT JOIN users u ON u.id = m.author_id WHERE m.thread_id = ? AND m.id <= ? ORDER BY m.id', t.id, kept.until_id);
      return { thread: threadOut(ctx.db, t, ctx.user, kept), readOnly: true, kept: true, canManage: false, messages: msgs.map((m) => messageOut(ctx, m)) };
    }
    if (mine) {
      ctx.db.run('UPDATE messages SET read_at = ? WHERE thread_id = ? AND author_id IS NOT ? AND read_at IS NULL', new Date().toISOString(), t.id, ctx.user.id);
      const maxId = ctx.db.get('SELECT COALESCE(MAX(id), 0) AS m FROM messages WHERE thread_id = ?', t.id).m;
      ctx.db.run('INSERT INTO thread_reads(thread_id, user_id, last_id) VALUES (?,?,?) ON CONFLICT(thread_id, user_id) DO UPDATE SET last_id = excluded.last_id', t.id, ctx.user.id, maxId);
    } else app.audit(ctx, 'thread_viewed_by_admin', t.id);
    const msgs = ctx.db.all('SELECT m.*, u.first_name, u.last_name, u.role FROM messages m LEFT JOIN users u ON u.id = m.author_id WHERE m.thread_id = ? ORDER BY m.id', t.id);
    const isStaffMember = mine && ctx.user.id !== t.parent_id;
    return { thread: threadOut(ctx.db, t, ctx.user), readOnly: !mine, canManage: isStaffMember, messages: msgs.map((m) => messageOut(ctx, m)) };
  });
  function messageOut(ctx, m) {
    if (m.kind === 'event') {
      let e = {};
      try { e = JSON.parse(m.body); } catch { /* old or damaged: show nothing */ }
      const who = e.who ? fullName(ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', e.who)) || '–' : '';
      return { id: m.id, event: e.type, by: fullName(m) || '–', who, at: m.created_at };
    }
    return { id: m.id, body: m.body, at: m.created_at, mine: m.author_id === ctx.user.id, from: fullName(m), role: m.role, read: !!m.read_at, urgent: !!m.urgent };
  }
  // 1.28.5: delete my kept copy of a conversation I passed on (the conversation itself goes on).
  r.del('/api/threads/:id/kept', (ctx) => {
    const u = requireStaff(ctx);
    const t = ctx.db.get('SELECT id FROM threads WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!t || !ctx.db.run('DELETE FROM thread_kept WHERE thread_id = ? AND user_id = ?', t.id, u.id).changes) fail(404, 'not_found');
    app.audit(ctx, 'thread_copy_deleted', t.id);
    return { ok: true };
  });
  r.post('/api/threads/:id/messages', async (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const { t, mine } = requireThread(ctx, ctx.params.id);
    if (!mine) fail(403, 'read_only');
    const b = await readJson(ctx.req);
    const body = String(b.body || '').trim().slice(0, 5000);
    if (!body) fail(400, 'empty_message');
    const urgent = u.id === t.parent_id && !!b.urgent;
    const id = ctx.db.insert('INSERT INTO messages(thread_id, author_id, body, urgent) VALUES (?,?,?,?)', t.id, u.id, body, urgent ? 1 : 0);
    // A reply from staff answers an urgent message; a new urgent one from the parent opens it again.
    if (urgent) ctx.db.run('UPDATE threads SET urgent_open = 1 WHERE id = ?', t.id);
    else if (u.id !== t.parent_id) ctx.db.run('UPDATE threads SET urgent_open = 0 WHERE id = ?', t.id);
    touch(ctx.db, t);
    if (urgent) { sendUrgent(ctx, t, u); app.audit(ctx, 'urgent_message', t.id); } else notifyMembers(ctx.db, t, u, 'message', { from: fullName(u) });
    return { id };
  });

  // Colleagues who can be added to a conversation: active staff allowed to message parents.
  r.get('/api/messaging/colleagues', (ctx) => {
    const u = requireStaff(ctx);
    const rows = ctx.db.all("SELECT id, first_name, last_name, role FROM users WHERE school_id = ? AND id != ? AND status = 'active' AND role IN ('admin','teacher','support','specialist') AND (can_message_parents = 1 OR role = 'admin') ORDER BY first_name, last_name", u.school_id, u.id);
    return { colleagues: rows.map((x) => ({ id: x.id, name: fullName(x), role: x.role })) };
  });
  // Add a colleague; with leave: true, pass the conversation on and leave it.
  r.post('/api/threads/:id/staff', async (ctx) => {
    const u = requireStaff(ctx);
    const { t, mine } = requireThread(ctx, ctx.params.id);
    if (!mine || u.id === t.parent_id) fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const target = ctx.db.get("SELECT * FROM users WHERE id = ? AND school_id = ? AND status = 'active' AND role IN ('admin','teacher','support','specialist')", Number(b.userId), u.school_id);
    if (!target || (!target.can_message_parents && target.role !== 'admin')) fail(400, 'cannot_message_this_person');
    if (staffIdsOf(ctx.db, t).includes(target.id)) fail(409, 'already_in_conversation');
    ctx.db.tx(() => {
      if (b.leave) {
        if (t.staff_id === u.id) ctx.db.run('UPDATE threads SET staff_id = ? WHERE id = ?', target.id, t.id);
        else {
          ctx.db.run('DELETE FROM thread_staff WHERE thread_id = ? AND user_id = ?', t.id, u.id);
          ctx.db.run('INSERT INTO thread_staff(thread_id, user_id, added_by) VALUES (?,?,?)', t.id, target.id, u.id);
        }
      } else ctx.db.run('INSERT INTO thread_staff(thread_id, user_id, added_by) VALUES (?,?,?)', t.id, target.id, u.id);
      const eid = event(ctx.db, t, u.id, { type: b.leave ? 'passed' : 'added', who: target.id });
      // 1.28.5: whoever passes it on keeps a read-only copy up to and including this hand-over;
      // someone who comes back into the conversation needs no copy any more.
      if (b.leave) ctx.db.run('INSERT INTO thread_kept(thread_id, user_id, until_id, passed_to) VALUES (?,?,?,?) ON CONFLICT(thread_id, user_id) DO UPDATE SET until_id = excluded.until_id, passed_to = excluded.passed_to, created_at = excluded.created_at', t.id, u.id, eid, target.id);
      ctx.db.run('DELETE FROM thread_kept WHERE thread_id = ? AND user_id = ?', t.id, target.id);
      touch(ctx.db, t);
    });
    queue(ctx.db, u.school_id, target.id, 'thread_added', { from: fullName(u) });
    // Someone added to an urgent conversation hears about it at once, like the others did.
    if (t.urgent_open) sendUrgent(ctx, t, ctx.db.get('SELECT * FROM users WHERE id = ?', t.parent_id) || u, [target.id]);
    app.audit(ctx, b.leave ? 'thread_passed_on' : 'thread_staff_added', `${t.id}:${target.id}`);
    return { ok: true, left: !!b.leave };
  });
  // Leave a conversation; someone from the school must stay in it.
  r.post('/api/threads/:id/leave', (ctx) => {
    const u = requireStaff(ctx);
    const { t, mine } = requireThread(ctx, ctx.params.id);
    if (!mine || u.id === t.parent_id) fail(403, 'forbidden');
    const others = staffIdsOf(ctx.db, t).filter((id) => id !== u.id);
    if (!others.length) fail(400, 'last_staff_in_conversation');
    ctx.db.tx(() => {
      if (t.staff_id === u.id) {
        ctx.db.run('UPDATE threads SET staff_id = ? WHERE id = ?', others[0], t.id);
        ctx.db.run('DELETE FROM thread_staff WHERE thread_id = ? AND user_id = ?', t.id, others[0]);
      } else ctx.db.run('DELETE FROM thread_staff WHERE thread_id = ? AND user_id = ?', t.id, u.id);
      event(ctx.db, t, u.id, { type: 'left' });
      touch(ctx.db, t);
    });
    app.audit(ctx, 'thread_left', t.id);
    return { ok: true };
  });
  // Staff mark an urgent conversation as dealt with (for example after a phone call).
  r.post('/api/threads/:id/urgent-done', (ctx) => {
    const u = requireStaff(ctx);
    const { t, mine } = requireThread(ctx, ctx.params.id);
    if (!mine || u.id === t.parent_id) fail(403, 'forbidden');
    if (t.urgent_open) {
      ctx.db.run('UPDATE threads SET urgent_open = 0 WHERE id = ?', t.id);
      event(ctx.db, t, u.id, { type: 'urgent_done' });
    }
    return { ok: true };
  });

  // ---- Concerns (safeguarding) -------------------------------------------------
  r.post('/api/concerns', async (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const b = await readJson(ctx.req);
    const body = String(b.body || '').trim().slice(0, 5000);
    if (!body) fail(400, 'missing_fields');
    let pupilId = b.pupilId ? Number(b.pupilId) : null;
    if (pupilId && !canSeePupil(ctx.db, u, pupilId)) pupilId = null;
    // 1.28.2: a post is linked only if it belongs to this school; the text is stored sealed (AES-256-GCM)
    const postId = b.postId && ctx.db.get('SELECT 1 AS x FROM posts WHERE id = ? AND school_id = ?', Number(b.postId), u.school_id) ? Number(b.postId) : null;
    const id = ctx.db.insert('INSERT INTO concerns(school_id, reporter_id, pupil_id, post_id, body) VALUES (?,?,?,?,?)', u.school_id, u.id, pupilId, postId, sealText(cfg.secret, 'concern', body));
    if (!ctx.demo) {
      const leads = ctx.db.all("SELECT * FROM users WHERE school_id = ? AND status = 'active' AND (is_safeguarding = 1 OR role = 'admin') AND email IS NOT NULL", u.school_id);
      for (const l of leads) {
        const mail = compose({ lang: l.lang, school: ctx.school.name, name: l.first_name, subject: tr(l.lang, 'concern_subject'), lines: [tr(l.lang, 'concern_body')], button: { label: tr(l.lang, 'notify_button'), url: `${cfg.baseUrl}/#/concerns` } });
        app.mailer.send({ to: l.email, ...mail, schoolId: u.school_id }).catch((e) => console.error('concern mail failed', e.message));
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
    sendFileRange(ctx.req, ctx.res, { source: app.files.open(k.path), mime: 'application/zip', name: `dyson-nestbox-${k.label.replace(/\W+/g, '-')}.zip`, download: true });
  });
}
