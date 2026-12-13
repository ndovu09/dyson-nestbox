// Staff training and policies (1.27.0): a record of which member of staff has read which policy (the child protection
// policy, the online safety policy…) and finished which training (first aid, safeguarding), when it runs out, and
// reminders. The courses themselves are not here – a link or a file says where to find them.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireStaff, isStaff, fullName, STAFF } from '../perms.js';
import { queue } from '../notify.js';
import { buildCsv } from '../xlsx.js';
import { zoneDay } from './calendar.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const parse = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
const dayPlus = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const monthsPlus = (day, m) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + m); return d.toISOString().slice(0, 10); };
export const isTrainingLead = (u) => u.role === 'admin' || (isStaff(u) && !!u.training_lead);

/**
 * Where a person stands with an item: done (until when), due soon (runs out within 30 days), to do (by a date) or
 * overdue. New staff have `due_days` from when they joined; an item added later gives everyone `due_days` from then.
 */
export function standing(db, item, user, today = zoneDay()) {
  const rec = db.get('SELECT * FROM training_records WHERE item_id = ? AND user_id = ? ORDER BY done_on DESC, id DESC LIMIT 1', item.id, user.id);
  const start = [item.created_at.slice(0, 10), String(user.created_at || '').slice(0, 10)].sort().pop();
  if (rec) {
    const expires = item.every_months ? monthsPlus(rec.done_on, item.every_months) : null;
    if (!expires || expires > dayPlus(today, 30)) return { state: 'done', doneOn: rec.done_on, expires, recordId: rec.id, how: rec.how, file: rec.file_id ? `/files/${rec.file_id}` : null };
    if (expires >= today) return { state: 'due_soon', doneOn: rec.done_on, expires, recordId: rec.id, how: rec.how, file: rec.file_id ? `/files/${rec.file_id}` : null };
    return { state: 'overdue', doneOn: rec.done_on, expires, due: expires, recordId: rec.id, how: rec.how };
  }
  const due = dayPlus(start, item.due_days || 30);
  return { state: due < today ? 'overdue' : 'todo', due };
}
const appliesTo = (item, user) => parse(item.for_roles, STAFF).includes(user.role);

/** Weekly reminders: staff with something overdue or running out within 14 days get one e-mail (daily job; once a week each). */
export function trainingReminders(db, today = zoneDay()) {
  let n = 0;
  const weekAgo = new Date(Date.now() - 6.5 * 86400000).toISOString();
  for (const s of db.all('SELECT DISTINCT school_id FROM training_items WHERE active = 1')) {
    const items = db.all('SELECT * FROM training_items WHERE school_id = ? AND active = 1', s.school_id);
    for (const u of db.all(`SELECT * FROM users WHERE school_id = ? AND status = 'active' AND is_sample = 0 AND role IN (${STAFF.map(() => '?').join(',')}) AND (training_mailed IS NULL OR training_mailed < ?)`, s.school_id, ...STAFF, weekAgo)) {
      const late = items.filter((i) => appliesTo(i, u)).map((i) => ({ i, st: standing(db, i, u, today) }))
        .filter(({ st }) => st.state === 'overdue' || st.state === 'due_soon' || (st.state === 'todo' && st.due <= dayPlus(today, 14)));
      if (!late.length) continue;
      queue(db, s.school_id, u.id, 'training_due', { n: late.length, list: late.map(({ i }) => i.title).slice(0, 6).join(', ') });
      db.run('UPDATE users SET training_mailed = ? WHERE id = ?', new Date().toISOString(), u.id);
      n++;
    }
  }
  return n;
}

export function register(r, app) {
  const itemOut = (db, i, lead) => ({
    id: i.id, kind: i.kind, title: i.title, description: i.description, link: i.link, file: i.file_id ? `/files/${i.file_id}` : null, fileId: i.file_id,
    everyMonths: i.every_months, dueDays: i.due_days, forRoles: parse(i.for_roles, STAFF), active: !!i.active,
    ...(lead ? { done: db.get('SELECT COUNT(DISTINCT user_id) AS n FROM training_records WHERE item_id = ?', i.id).n } : {}),
  });
  const requireLead = (ctx) => { const u = requireStaff(ctx); if (!isTrainingLead(u)) fail(403, 'forbidden'); return u; };
  const getItem = (ctx, id = ctx.params.id) => {
    const i = ctx.db.get('SELECT * FROM training_items WHERE id = ? AND school_id = ?', Number(id), ctx.user.school_id);
    if (!i) fail(404, 'not_found');
    return i;
  };
  const readItem = (ctx, b, old = {}) => {
    const link = clip(b.link ?? old.link, 500);
    if (link && !/^https:\/\/[^\s]+$/.test(link)) fail(400, 'bad_link');
    let file = old.file_id ?? null;
    if (b.fileId !== undefined) {
      file = null;
      if (b.fileId) { const f = ctx.db.get("SELECT id FROM files WHERE id = ? AND school_id = ? AND purpose = 'policy_file'", String(b.fileId), ctx.user.school_id); if (!f) fail(400, 'bad_file'); file = f.id; }
    }
    const v = {
      kind: b.kind === 'course' ? 'course' : b.kind === 'policy' ? 'policy' : old.kind || 'policy', title: clip(b.title ?? old.title, 160), description: clip(b.description ?? old.description, 2000), link, file,
      every_months: Math.max(0, Math.min(120, Math.round(Number(b.everyMonths ?? old.every_months ?? 0)) || 0)),
      due_days: Math.max(1, Math.min(365, Math.round(Number(b.dueDays ?? old.due_days ?? 30)) || 30)),
      for_roles: JSON.stringify((Array.isArray(b.forRoles) ? b.forRoles : parse(old.for_roles, STAFF)).filter((x) => STAFF.includes(x))),
      active: b.active === undefined ? old.active ?? 1 : b.active ? 1 : 0,
    };
    if (!v.title) fail(400, 'title_needed');
    if (v.for_roles === '[]') v.for_roles = JSON.stringify(STAFF);
    return v;
  };

  /** Your own list: what applies to you, and where you stand. */
  r.get('/api/training/mine', (ctx) => {
    const u = requireStaff(ctx);
    const items = ctx.db.all('SELECT * FROM training_items WHERE school_id = ? AND active = 1 ORDER BY kind DESC, title', u.school_id).filter((i) => appliesTo(i, u));
    return { items: items.map((i) => ({ ...itemOut(ctx.db, i, false), ...standing(ctx.db, i, u) })), lead: isTrainingLead(u), today: zoneDay() };
  });
  /** "I have read and understood this policy", or "I finished this training on…" (with a certificate if there is one). */
  r.post('/api/training/:id/done', async (ctx) => {
    const u = requireStaff(ctx);
    const i = getItem(ctx);
    if (!i.active || !appliesTo(i, u)) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    const today = zoneDay();
    const doneOn = i.kind === 'policy' ? today : DAY.test(b.doneOn || '') ? b.doneOn : today;
    if (doneOn > today || doneOn < dayPlus(today, -3 * 366)) fail(400, 'bad_date');
    let file = null;
    if (b.fileId) { const f = ctx.db.get("SELECT id FROM files WHERE id = ? AND owner_id = ? AND purpose = 'training_file'", String(b.fileId), u.id); if (!f) fail(400, 'bad_file'); file = f.id; }
    const id = ctx.db.insert('INSERT INTO training_records(item_id, user_id, done_on, how, file_id, recorded_by, note) VALUES (?,?,?,?,?,?,?)', i.id, u.id, doneOn, i.kind === 'policy' ? 'read' : 'self', file, u.id, clip(b.note, 300));
    app.audit(ctx, 'training_done', `${i.id}`);
    return { id };
  });

  // ---- Training leads -----------------------------------------------------------------------------------------------------
  r.get('/api/training', (ctx) => {
    const u = requireLead(ctx);
    return { items: ctx.db.all('SELECT * FROM training_items WHERE school_id = ? ORDER BY active DESC, kind DESC, title', u.school_id).map((i) => itemOut(ctx.db, i, true)), roles: STAFF };
  });
  r.post('/api/training', async (ctx) => {
    const u = requireLead(ctx);
    const v = readItem(ctx, await readJson(ctx.req));
    const id = ctx.db.insert('INSERT INTO training_items(school_id, kind, title, description, link, file_id, every_months, due_days, for_roles, active, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      u.school_id, v.kind, v.title, v.description, v.link, v.file, v.every_months, v.due_days, v.for_roles, v.active, u.id);
    app.audit(ctx, 'training_item_added', id);
    return { id };
  });
  r.put('/api/training/:id', async (ctx) => {
    requireLead(ctx);
    const old = getItem(ctx);
    const v = readItem(ctx, await readJson(ctx.req), old);
    ctx.db.run('UPDATE training_items SET kind = ?, title = ?, description = ?, link = ?, file_id = ?, every_months = ?, due_days = ?, for_roles = ?, active = ? WHERE id = ?',
      v.kind, v.title, v.description, v.link, v.file, v.every_months, v.due_days, v.for_roles, v.active, old.id);
    return { ok: true };
  });
  r.del('/api/training/:id', (ctx) => {
    requireLead(ctx);
    const i = getItem(ctx);
    ctx.db.run('DELETE FROM training_items WHERE id = ?', i.id);
    app.audit(ctx, 'training_item_deleted', i.id);
    return { ok: true };
  });
  /** Record training for several people at once (a session in school): `{ userIds, doneOn, note }`. */
  r.post('/api/training/:id/record', async (ctx) => {
    const u = requireLead(ctx);
    const i = getItem(ctx);
    const b = await readJson(ctx.req);
    const doneOn = DAY.test(b.doneOn || '') ? b.doneOn : zoneDay();
    if (doneOn > zoneDay()) fail(400, 'bad_date');
    const ids = (Array.isArray(b.userIds) ? b.userIds : []).map(Number);
    const ok = ids.filter((id) => ctx.db.get(`SELECT 1 AS x FROM users WHERE id = ? AND school_id = ? AND role IN (${STAFF.map(() => '?').join(',')})`, id, u.school_id, ...STAFF));
    ctx.db.tx(() => { for (const id of ok) ctx.db.run("INSERT INTO training_records(item_id, user_id, done_on, how, recorded_by, note) VALUES (?,?,?,'recorded',?,?)", i.id, id, doneOn, u.id, clip(b.note, 300)); });
    app.audit(ctx, 'training_recorded', `${i.id} ${ok.length}`);
    return { recorded: ok.length };
  });
  r.del('/api/training/records/:rid', (ctx) => {
    const u = requireLead(ctx);
    const rec = ctx.db.get('SELECT r.* FROM training_records r JOIN training_items i ON i.id = r.item_id WHERE r.id = ? AND i.school_id = ?', Number(ctx.params.rid), u.school_id);
    if (!rec) fail(404, 'not_found');
    ctx.db.run('DELETE FROM training_records WHERE id = ?', rec.id);
    return { ok: true };
  });
  /** Everyone × everything: where each member of staff stands. */
  r.get('/api/training/matrix', (ctx) => {
    const u = requireLead(ctx);
    const items = ctx.db.all('SELECT * FROM training_items WHERE school_id = ? AND active = 1 ORDER BY kind DESC, title', u.school_id);
    const staff = ctx.db.all(`SELECT * FROM users WHERE school_id = ? AND status IN ('active','invited') AND is_sample = 0 AND role IN (${STAFF.map(() => '?').join(',')}) ORDER BY first_name, last_name`, u.school_id, ...STAFF);
    const today = zoneDay();
    const rows = staff.map((s) => ({ id: s.id, name: fullName(s), role: s.role, cells: items.map((i) => (appliesTo(i, s) ? standing(ctx.db, i, s, today) : null)) }));
    if (ctx.query.format === 'csv') {
      const out = [['Name', 'Role', ...items.map((i) => i.title)]];
      for (const r2 of rows) out.push([r2.name, r2.role, ...r2.cells.map((c) => (!c ? '–' : c.state === 'done' || c.state === 'due_soon' ? `${c.doneOn}${c.expires ? ' (until ' + c.expires + ')' : ''}` : `${c.state} ${c.due}`))]);
      ctx.res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="staff-training-${today}.csv"`, 'Cache-Control': 'no-store' });
      ctx.res.end(buildCsv(out));
      return;
    }
    return { items: items.map((i) => itemOut(ctx.db, i, true)), staff: rows, today };
  });
  // 1.33.0: a list is required; anything else (found by the route sweep) was a server error, not the caller's mistake
  const leadIds = (b) => { const v = b.userIds ?? []; if (!Array.isArray(v)) fail(400, 'bad_request'); return new Set(v.map(Number).filter(Number.isInteger)); };
  r.put('/api/training-leads', async (ctx) => {
    const u = requireStaff(ctx);
    if (u.role !== 'admin') fail(403, 'forbidden');
    const ids = leadIds(await readJson(ctx.req));
    ctx.db.tx(() => {
      ctx.db.run(`UPDATE users SET training_lead = 0 WHERE school_id = ? AND role IN (${STAFF.map(() => '?').join(',')})`, u.school_id, ...STAFF);
      for (const id of ids) ctx.db.run(`UPDATE users SET training_lead = 1 WHERE id = ? AND school_id = ? AND role IN (${STAFF.map(() => '?').join(',')})`, id, u.school_id, ...STAFF);
    });
    return { ok: true };
  });
  r.get('/api/training-leads', (ctx) => {
    const u = requireStaff(ctx);
    if (u.role !== 'admin') fail(403, 'forbidden');
    return { staff: ctx.db.all(`SELECT id, first_name, last_name, role, training_lead, plan_lead FROM users WHERE school_id = ? AND status IN ('active','invited') AND is_sample = 0 AND role IN ('teacher','support','specialist') ORDER BY first_name`, u.school_id)
      .map((s) => ({ id: s.id, name: fullName(s), trainingLead: !!s.training_lead, planLead: !!s.plan_lead })) };
  });
  /** Admins choose the plan leads (who see every learning plan) on the same page as the training leads. */
  r.put('/api/plan-leads', async (ctx) => {
    const u = requireStaff(ctx);
    if (u.role !== 'admin') fail(403, 'forbidden');
    const ids = leadIds(await readJson(ctx.req));
    ctx.db.tx(() => {
      ctx.db.run(`UPDATE users SET plan_lead = 0 WHERE school_id = ? AND role IN (${STAFF.map(() => '?').join(',')})`, u.school_id, ...STAFF);
      for (const id of ids) ctx.db.run(`UPDATE users SET plan_lead = 1 WHERE id = ? AND school_id = ? AND role IN (${STAFF.map(() => '?').join(',')})`, id, u.school_id, ...STAFF);
    });
    app.audit(ctx, 'plan_leads', [...ids].join(','));
    return { ok: true };
  });
}
