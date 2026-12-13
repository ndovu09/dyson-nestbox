// Teacher time-savers (1.9.0): the comment bank, and a task overview – who has handed in, who has not
// (with a reminder to their families), and how pupils rated themselves against "I can…".
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireStaff, requireClass, pupilName, staffClassIds } from '../perms.js';
import { notifyParentsOfPupil } from '../notify.js';

export function register(r, app) {
  // 1.12.0: the teacher's "Today" page – what needs attention, in numbers, and the tasks due soon.
  // (Layout idea from the Trellis teacher dashboard by Aleksandar Gjorgjiev.)
  r.get('/api/teacher/today', (ctx) => {
    const u = requireStaff(ctx);
    const ids = staffClassIds(ctx.db, u);
    const q = (sql, ...a) => (ids.length ? ctx.db.get(sql.replace('$IDS', `(${ids.map(() => '?').join(',')})`), ...ids, ...a) : { n: 0 });
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const today = new Date().toISOString().slice(0, 10);
    const in14 = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const due = ids.length ? ctx.db.all(`SELECT a.*, c.name AS class_name FROM assignments a JOIN classes c ON c.id = a.class_id
      WHERE a.class_id IN (${ids.map(() => '?').join(',')}) AND a.due_date IS NOT NULL AND a.due_date >= ? AND a.due_date <= ?
      AND (a.available_from IS NULL OR a.available_from <= ?) ORDER BY a.due_date, a.id LIMIT 6`, ...ids, today, in14, today) : [];
    const pupilsOf = (a) => {
      const chosen = ctx.db.all('SELECT pupil_id FROM assignment_pupils WHERE assignment_id = ?', a.id).map((x) => x.pupil_id);
      return chosen.length ? chosen : ctx.db.all("SELECT cp.pupil_id FROM class_pupils cp JOIN users u ON u.id = cp.pupil_id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0", a.class_id).map((x) => x.pupil_id);
    };
    return {
      stats: {
        toApprove: q("SELECT COUNT(*) AS n FROM posts WHERE class_id IN $IDS AND status = 'pending'").n,
        pupils: q("SELECT COUNT(DISTINCT cp.pupil_id) AS n FROM class_pupils cp JOIN users u ON u.id = cp.pupil_id WHERE cp.class_id IN $IDS AND u.status = 'active' AND u.is_sample = 0").n,
        openTasks: q('SELECT COUNT(*) AS n FROM assignments WHERE class_id IN $IDS AND (due_date IS NULL OR due_date >= ?) AND (available_from IS NULL OR available_from <= ?)', today, today).n,
        workThisWeek: q('SELECT COUNT(*) AS n FROM posts WHERE class_id IN $IDS AND created_at >= ?', weekAgo).n,
      },
      due: due.map((a) => {
        const pupils = pupilsOf(a);
        const done = pupils.length ? ctx.db.get(`SELECT COUNT(DISTINCT pupil_id) AS n FROM posts WHERE assignment_id = ? AND pupil_id IN (${pupils.map(() => '?').join(',')})`, a.id, ...pupils).n : 0;
        return { id: a.id, title: a.title, classId: a.class_id, className: a.class_name, due: a.due_date, done, total: pupils.length };
      }),
    };
  });

  // ---- Comment bank --------------------------------------------------------------------
  const bankOut = (c, u) => ({ id: c.id, body: c.body, nextStep: !!c.next_step, shared: !!c.shared, mine: c.owner_id === u.id, uses: c.uses });
  r.get('/api/comment-bank', (ctx) => {
    const u = requireStaff(ctx);
    const rows = ctx.db.all('SELECT * FROM comment_bank WHERE school_id = ? AND (owner_id = ? OR shared = 1) ORDER BY uses DESC, created_at DESC LIMIT 300', u.school_id, u.id);
    return { comments: rows.map((c) => bankOut(c, u)) };
  });
  r.post('/api/comment-bank', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const body = String(b.body || '').trim().slice(0, 1000);
    if (!body) fail(400, 'missing_fields');
    if (ctx.db.get('SELECT COUNT(*) AS n FROM comment_bank WHERE owner_id = ?', u.id).n >= 300) fail(400, 'too_many');
    const same = ctx.db.get('SELECT id FROM comment_bank WHERE owner_id = ? AND body = ?', u.id, body);
    if (same) return { comment: bankOut(ctx.db.get('SELECT * FROM comment_bank WHERE id = ?', same.id), u) };
    const id = ctx.db.insert('INSERT INTO comment_bank(school_id, owner_id, body, next_step, shared) VALUES (?,?,?,?,?)', u.school_id, u.id, body, b.nextStep ? 1 : 0, b.shared ? 1 : 0);
    return { comment: bankOut(ctx.db.get('SELECT * FROM comment_bank WHERE id = ?', id), u) };
  });
  r.post('/api/comment-bank/:id/used', (ctx) => {
    const u = requireStaff(ctx);
    ctx.db.run('UPDATE comment_bank SET uses = uses + 1 WHERE id = ? AND school_id = ? AND (owner_id = ? OR shared = 1)', Number(ctx.params.id), u.school_id, u.id);
    return { ok: true };
  });
  r.del('/api/comment-bank/:id', (ctx) => {
    const u = requireStaff(ctx);
    const res = ctx.db.run('DELETE FROM comment_bank WHERE id = ? AND school_id = ? AND (owner_id = ? OR ? = 1)', Number(ctx.params.id), u.school_id, u.id, u.role === 'admin' ? 1 : 0);
    if (!res.changes) fail(404, 'not_found');
    return { ok: true };
  });

  // ---- Task overview ----------------------------------------------------------------------
  const requireTask = (ctx) => {
    const u = requireStaff(ctx);
    const a = ctx.db.get('SELECT * FROM assignments WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!a) fail(404, 'not_found');
    requireClass(ctx, a.class_id);
    return { u, a };
  };
  r.get('/api/assignments/:id/overview', (ctx) => {
    const { a } = requireTask(ctx);
    const only = ctx.db.all('SELECT pupil_id FROM assignment_pupils WHERE assignment_id = ?', a.id).map((x) => x.pupil_id);
    let pupils = ctx.db.all("SELECT u.id, u.first_name, u.last_name, u.avatar FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name", a.class_id);
    if (only.length) pupils = pupils.filter((p) => only.includes(p.id));
    const today = new Date().toISOString().slice(0, 10);
    const out = pupils.map((p) => {
      const posts = ctx.db.all('SELECT id, status, reflection, created_at FROM posts WHERE assignment_id = ? AND pupil_id = ? ORDER BY created_at DESC', a.id, p.id);
      const hasParent = !!ctx.db.get('SELECT 1 AS x FROM parent_links WHERE pupil_id = ?', p.id);
      const nudged = ctx.db.get('SELECT at FROM assignment_nudges WHERE assignment_id = ? AND pupil_id = ?', a.id, p.id)?.at || null;
      const state = !posts.length ? 'missing' : posts.every((x) => x.status === 'returned') ? 'returned' : posts.some((x) => x.status === 'pending') ? 'pending' : 'done';
      return { id: p.id, name: pupilName(p), avatar: p.avatar, state, posts: posts.length, reflection: posts.find((x) => x.reflection !== null)?.reflection ?? null, hasParent, nudgedAt: nudged };
    });
    const ican = JSON.parse(a.ican || '{}');
    return {
      task: { id: a.id, title: a.title, classId: a.class_id, dueDate: a.due_date, ican, offScreen: !!a.off_screen, overdue: !!a.due_date && a.due_date < today },
      pupils: out,
      counts: { total: out.length, done: out.filter((x) => x.state === 'done').length, pending: out.filter((x) => x.state === 'pending').length, returned: out.filter((x) => x.state === 'returned').length, missing: out.filter((x) => x.state === 'missing').length },
      reflection: { yes: out.filter((x) => x.reflection === 2).length, nearly: out.filter((x) => x.reflection === 1).length, notYet: out.filter((x) => x.reflection === 0).length, none: out.filter((x) => x.state !== 'missing' && x.reflection === null).length },
    };
  });
  r.post('/api/assignments/:id/nudge', async (ctx) => {
    const { u, a } = requireTask(ctx);
    const b = await readJson(ctx.req);
    const ids = Array.isArray(b.pupilIds) ? b.pupilIds.map(Number) : [];
    const dayAgo = new Date(Date.now() - 20 * 3600000).toISOString();
    let sent = 0, skipped = 0;
    for (const pid of ids) {
      const inClass = ctx.db.get('SELECT 1 AS x FROM class_pupils WHERE class_id = ? AND pupil_id = ?', a.class_id, pid);
      const handedIn = ctx.db.get("SELECT 1 AS x FROM posts WHERE assignment_id = ? AND pupil_id = ? AND status != 'returned'", a.id, pid);
      const recent = ctx.db.get('SELECT at FROM assignment_nudges WHERE assignment_id = ? AND pupil_id = ? AND at > ?', a.id, pid, dayAgo);
      if (!inClass || handedIn || recent) { skipped++; continue; }
      const pupil = ctx.db.get('SELECT * FROM users WHERE id = ?', pid);
      notifyParentsOfPupil(ctx.db, pupil, 'task_nudge', { pupil: pupil.first_name, task: a.title, due: a.due_date || '' });
      ctx.db.run('INSERT INTO assignment_nudges(assignment_id, pupil_id, at) VALUES (?,?,?) ON CONFLICT(assignment_id, pupil_id) DO UPDATE SET at = excluded.at', a.id, pid, new Date().toISOString());
      sent++;
    }
    app.audit(ctx, 'task_nudge', `${a.id}: ${sent}`);
    return { sent, skipped };
  });
}
