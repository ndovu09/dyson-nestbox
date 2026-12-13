// Seating plans and praise (1.27.0).
// Seating plans: a grid of desks for a class, with a child on each desk (as many plans as the teacher likes – "Maths
// groups", "Quiet reading"). Praise: a teacher tells a child (and, if they like, the family) what they did well, in
// the school's own words. There are no points totals for others to see, no league tables and no behaviour marks.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, requireClass, requireAdmin, childIds, canSeePupil, pupilClassIds, fullName, pupilName } from '../perms.js';

const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const parse = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
/** The words schools use when nobody has chosen their own (translated in the browser). */
export const DEFAULT_VALUES = ['Kindness', 'Effort', 'Teamwork', 'Curiosity', 'Being brave', 'Listening', 'Helping others', 'Good thinking'];

export function sweepPraise(db) {
  return Number(db.run('DELETE FROM praise WHERE created_at < ?', new Date(Date.now() - 366 * 86400000).toISOString()).changes);
}

export function register(r, app) {
  // ---- Seating plans ----------------------------------------------------------------------------------------------------
  const planOut = (p) => ({ id: p.id, name: p.name, cols: p.cols, rows: p.rows, seats: parse(p.seats, {}), updatedAt: p.updated_at });
  const readSeats = (ctx, classId, b) => {
    const cols = Math.max(1, Math.min(12, Math.round(Number(b.cols) || 6)));
    const rows = Math.max(1, Math.min(10, Math.round(Number(b.rows) || 5)));
    const inClass = new Set(ctx.db.all('SELECT pupil_id FROM class_pupils WHERE class_id = ?', classId).map((x) => x.pupil_id));
    const seats = {}, used = new Set();
    for (const [k, v] of Object.entries(b.seats || {})) {
      const m = /^(\d+)-(\d+)$/.exec(k);
      if (!m || Number(m[1]) >= rows || Number(m[2]) >= cols) continue;
      const pid = Number(v) || 0;
      if (pid && (!inClass.has(pid) || used.has(pid))) continue; // a child sits in one place, and only children of this class
      if (pid) used.add(pid);
      seats[k] = pid; // 0 = an empty desk
    }
    return { cols, rows, seats: JSON.stringify(seats) };
  };
  r.get('/api/classes/:id/seating', (ctx) => {
    const c = requireClass(ctx, ctx.params.id);
    return { plans: ctx.db.all('SELECT * FROM seating_plans WHERE class_id = ? ORDER BY name', c.id).map(planOut) };
  });
  r.post('/api/classes/:id/seating', async (ctx) => {
    const c = requireClass(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    const v = readSeats(ctx, c.id, b);
    if (ctx.db.get('SELECT COUNT(*) AS n FROM seating_plans WHERE class_id = ?', c.id).n >= 20) fail(400, 'too_many');
    const id = ctx.db.insert('INSERT INTO seating_plans(class_id, name, cols, rows, seats, updated_by) VALUES (?,?,?,?,?,?)', c.id, clip(b.name, 60) || 'Seating plan', v.cols, v.rows, v.seats, ctx.user.id);
    return { id };
  });
  r.put('/api/classes/:id/seating/:sid', async (ctx) => {
    const c = requireClass(ctx, ctx.params.id);
    const p = ctx.db.get('SELECT * FROM seating_plans WHERE id = ? AND class_id = ?', Number(ctx.params.sid), c.id);
    if (!p) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    const v = readSeats(ctx, c.id, { cols: p.cols, rows: p.rows, seats: parse(p.seats, {}), ...b });
    ctx.db.run("UPDATE seating_plans SET name = ?, cols = ?, rows = ?, seats = ?, updated_by = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?", clip(b.name ?? p.name, 60) || p.name, v.cols, v.rows, v.seats, ctx.user.id, p.id);
    return { ok: true };
  });
  r.del('/api/classes/:id/seating/:sid', (ctx) => {
    const c = requireClass(ctx, ctx.params.id);
    ctx.db.run('DELETE FROM seating_plans WHERE id = ? AND class_id = ?', Number(ctx.params.sid), c.id);
    return { ok: true };
  });

  // ---- Praise -----------------------------------------------------------------------------------------------------------
  const valuesOf = (school) => { const own = String(school?.praise_values || '').split('\n').map((x) => x.trim()).filter(Boolean); return own.length ? { values: own, own: true } : { values: DEFAULT_VALUES, own: false }; };
  const praiseOut = (db, p, u) => {
    const by = p.by_id ? db.get('SELECT first_name, last_name, role FROM users WHERE id = ?', p.by_id) : null;
    return { id: p.id, pupilId: p.pupil_id, value: p.value, note: p.note, shareFamily: !!p.share_family, by: by ? (u.role === 'pupil' ? by.first_name : fullName(by)) : '', at: p.created_at, mine: p.by_id === u.id };
  };
  r.get('/api/praise/values', (ctx) => {
    requireUser(ctx);
    return valuesOf(ctx.db.get('SELECT praise_values FROM schools WHERE id = ?', ctx.user.school_id));
  });
  r.put('/api/admin/praise-values', async (ctx) => {
    const u = requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const list = (Array.isArray(b.values) ? b.values : String(b.values || '').split('\n')).map((x) => clip(x, 40)).filter(Boolean).slice(0, 20);
    ctx.db.run('UPDATE schools SET praise_values = ? WHERE id = ?', list.join('\n'), u.school_id);
    return valuesOf({ praise_values: list.join('\n') });
  });
  /** Staff praise one child or several at once (a whole table, a group). */
  r.post('/api/praise', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const ids = [...new Set((Array.isArray(b.pupilIds) ? b.pupilIds : [b.pupilId]).map(Number).filter(Boolean))].slice(0, 40);
    if (!ids.length) fail(400, 'missing_fields');
    const value = clip(b.value, 40);
    if (!value) fail(400, 'missing_fields');
    for (const id of ids) if (!canSeePupil(ctx.db, u, id) || !ctx.db.get("SELECT 1 AS x FROM users WHERE id = ? AND role = 'pupil'", id)) fail(404, 'not_found');
    if (!app.limiter.hit('praise:' + u.id, 300, 3600000)) fail(429, 'too_many_requests');
    const classId = b.classId ? requireClass(ctx, b.classId).id : null;
    const made = ctx.db.tx(() => ids.map((pid) => ctx.db.insert('INSERT INTO praise(school_id, class_id, pupil_id, value, note, share_family, by_id) VALUES (?,?,?,?,?,?,?)',
      u.school_id, classId || pupilClassIds(ctx.db, pid)[0] || null, pid, value, clip(b.note, 300), b.shareFamily === false ? 0 : 1, u.id)));
    return { ids: made };
  });
  /**
   * Staff: a class's praise in the last weeks, and for each child how often (for the teacher only – to notice who has
   * not been praised lately, never to rank). Families: their child's shared praise. Pupils: use /api/praise/mine.
   */
  r.get('/api/praise', (ctx) => {
    const u = requireUser(ctx, ['admin', 'teacher', 'support', 'specialist', 'parent']);
    if (u.role === 'parent') {
      const pid = Number(ctx.query.pupilId);
      if (!childIds(ctx.db, u.id).includes(pid)) fail(404, 'not_found');
      return { praise: ctx.db.all('SELECT * FROM praise WHERE pupil_id = ? AND share_family = 1 ORDER BY created_at DESC LIMIT 30', pid).map((p) => praiseOut(ctx.db, p, u)) };
    }
    const c = requireClass(ctx, ctx.query.classId);
    const since = new Date(Date.now() - (Math.max(1, Math.min(52, Number(ctx.query.weeks) || 4)) * 7) * 86400000).toISOString();
    const kids = ctx.db.all('SELECT u.id, u.first_name, u.last_name, u.avatar FROM class_pupils cp JOIN users u ON u.id = cp.pupil_id WHERE cp.class_id = ? AND u.is_sample = 0 ORDER BY u.first_name', c.id);
    const list = ctx.db.all(`SELECT * FROM praise WHERE pupil_id IN (SELECT pupil_id FROM class_pupils WHERE class_id = ?) AND created_at >= ? ORDER BY created_at DESC LIMIT 400`, c.id, since);
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    return {
      praise: list.map((p) => praiseOut(ctx.db, p, u)),
      pupils: kids.map((k) => ({ id: k.id, name: pupilName(k), avatar: k.avatar, count: list.filter((p) => p.pupil_id === k.id).length, thisWeek: list.some((p) => p.pupil_id === k.id && p.created_at >= weekAgo) })),
    };
  });
  r.get('/api/praise/mine', (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const list = ctx.db.all('SELECT * FROM praise WHERE pupil_id = ? ORDER BY created_at DESC LIMIT 40', u.id).map((p) => ({ ...praiseOut(ctx.db, p, u), isNew: !ctx.db.get('SELECT seen FROM praise WHERE id = ?', p.id).seen }));
    if (ctx.query.peek !== '1') ctx.db.run('UPDATE praise SET seen = 1 WHERE pupil_id = ? AND seen = 0', u.id);
    return { praise: list, unseen: list.filter((p) => p.isNew).length };
  });
  r.del('/api/praise/:id', (ctx) => {
    const u = requireStaff(ctx);
    const p = ctx.db.get('SELECT * FROM praise WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!p || (p.by_id !== u.id && u.role !== 'admin')) fail(404, 'not_found');
    ctx.db.run('DELETE FROM praise WHERE id = ?', p.id);
    return { ok: true };
  });
}
