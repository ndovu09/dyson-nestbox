// Individual learning plans (1.27.0): a shared plan for a pupil who needs extra support – what helps them, targets with
// the strategies that support them, and reviews. Families see the plan only when the school shares it with them; a
// child can see their own targets in child-friendly words if the teacher wants.
//
// These plans can show that a child has special educational needs, a disability or a health condition, so they are
// handled as sensitive data: the text is encrypted in the database, only the staff who teach the child, the school's
// plan leads and admins can open them, every time staff open them is logged, and they are deleted with the child.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, isStaff, staffClassIds, pupilClassIds, childIds, fullName, pupilName, accessibleClass } from '../perms.js';
import { encryptText, decryptText } from '../security.js';
import { queue } from '../notify.js';
import { zoneDay } from './calendar.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const STATUS = ['working', 'achieved', 'changed'];
const clip = (s, n) => String(s ?? '').trim().slice(0, n);

/** Can this member of staff open this pupil's plans? Their teachers, plan leads and admins. */
export function staffMayOpen(db, u, pupilId) {
  if (!isStaff(u)) return false;
  // 1.35.2: only pupils of the member of staff's own school – before this, an admin or plan lead of another
  // school on the same server was told the pupil's name with an id they guessed.
  if (!db.get("SELECT 1 AS x FROM users WHERE id = ? AND school_id = ? AND role = 'pupil'", Number(pupilId) || 0, u.school_id)) return false;
  if (u.role === 'admin' || u.plan_lead) return true;
  const mine = new Set(staffClassIds(db, u));
  return pupilClassIds(db, pupilId).some((c) => mine.has(c));
}

/** Plans due for review in a week: the person who wrote the plan is reminded (daily job). */
export function planReminders(db, day = zoneDay(7)) {
  let n = 0;
  for (const p of db.all("SELECT * FROM learning_plans WHERE status = 'active' AND review_on = ? AND created_by IS NOT NULL", day)) {
    const kid = db.get('SELECT first_name, last_name FROM users WHERE id = ?', p.pupil_id);
    queue(db, p.school_id, p.created_by, 'plan_review', { child: pupilName(kid), date: day });
    n++;
  }
  return n;
}

export function register(r, app) {
  const secret = () => app.cfg.secret;
  const enc = (v) => encryptText(secret(), 'plan', JSON.stringify(v));
  const dec = (s, d) => { if (!s) return d; try { return JSON.parse(decryptText(secret(), 'plan', s)); } catch { return d; } };

  const readBody = (b, old = {}) => {
    const targets = (Array.isArray(b.targets) ? b.targets : old.targets || []).slice(0, 20).map((x, i) => ({
      id: clip(x.id, 20) || `t${Date.now().toString(36)}${i}`, text: clip(x.text, 500), pupilText: clip(x.pupilText, 300),
      strategies: clip(x.strategies, 1500), measure: clip(x.measure, 500), status: STATUS.includes(x.status) ? x.status : 'working',
    })).filter((x) => x.text);
    return {
      strengths: clip(b.strengths ?? old.strengths, 3000), needs: clip(b.needs ?? old.needs, 3000), support: clip(b.support ?? old.support, 3000),
      helps: clip(b.helps ?? old.helps, 1500), targets,
    };
  };
  const planOut = (db, p, view) => {
    const body = dec(p.body_enc, { targets: [] });
    const by = p.created_by ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', p.created_by) : null;
    const notes = db.all('SELECT * FROM plan_notes WHERE plan_id = ? ORDER BY created_at', p.id).map((n) => {
      const who = n.by_id ? db.get('SELECT first_name, last_name, role FROM users WHERE id = ?', n.by_id) : null;
      const v = dec(n.body_enc, {});
      return { id: n.id, kind: n.kind, text: v.text || '', on: v.on || n.created_at.slice(0, 10), by: who ? fullName(who) : '', byFamily: who?.role === 'parent', at: n.created_at };
    });
    const base = { id: p.id, pupilId: p.pupil_id, title: p.title, status: p.status, reviewOn: p.review_on, updatedAt: p.updated_at };
    if (view === 'pupil') return { ...base, helps: body.helps || '', targets: body.targets.filter((x) => x.pupilText).map((x) => ({ text: x.pupilText, status: x.status })) };
    const full = { ...base, strengths: body.strengths || '', needs: body.needs || '', support: body.support || '', helps: body.helps || '', targets: body.targets, createdBy: by ? fullName(by) : '', createdAt: p.created_at };
    if (view === 'family') return { ...full, notes: notes.filter((n) => n.kind !== 'staff') };
    return { ...full, familyCanSee: !!p.family_can_see, pupilCanSee: !!p.pupil_can_see, notes };
  };
  const getPlan = (ctx) => {
    const u = requireStaff(ctx);
    const p = ctx.db.get('SELECT * FROM learning_plans WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!p || !staffMayOpen(ctx.db, u, p.pupil_id)) fail(404, 'not_found');
    return { u, p };
  };

  /** Staff: which pupils of a class have a plan (titles and review dates only – nothing sensitive). */
  r.get('/api/plans', (ctx) => {
    const u = requireStaff(ctx);
    const c = accessibleClass(ctx.db, u, ctx.query.classId);
    if (!c && !(u.role === 'admin' || u.plan_lead)) fail(404, 'class_not_found');
    const rows = c
      ? ctx.db.all('SELECT p.*, u.first_name, u.last_name, u.avatar FROM learning_plans p JOIN users u ON u.id = p.pupil_id JOIN class_pupils cp ON cp.pupil_id = p.pupil_id WHERE cp.class_id = ? ORDER BY p.status, u.first_name', c.id)
      : ctx.db.all('SELECT p.*, u.first_name, u.last_name, u.avatar FROM learning_plans p JOIN users u ON u.id = p.pupil_id WHERE p.school_id = ? ORDER BY p.status, u.first_name', u.school_id);
    return { plans: rows.filter((p) => staffMayOpen(ctx.db, u, p.pupil_id)).map((p) => ({ id: p.id, pupilId: p.pupil_id, pupil: pupilName(p), avatar: p.avatar, title: p.title, status: p.status, reviewOn: p.review_on, familyCanSee: !!p.family_can_see, updatedAt: p.updated_at })), today: zoneDay() };
  });
  /** A pupil's plans. Staff opening them is logged; families see only shared plans; a child sees their own targets. */
  r.get('/api/plans/pupil/:pupilId', (ctx) => {
    const u = requireUser(ctx, ['admin', 'teacher', 'support', 'specialist', 'parent', 'pupil']);
    const pid = Number(ctx.params.pupilId);
    if (u.role === 'pupil') {
      if (pid !== u.id) fail(404, 'not_found');
      return { plans: ctx.db.all("SELECT * FROM learning_plans WHERE pupil_id = ? AND status = 'active' AND pupil_can_see = 1", pid).map((p) => planOut(ctx.db, p, 'pupil')) };
    }
    if (u.role === 'parent') {
      if (!childIds(ctx.db, u.id).includes(pid)) fail(404, 'not_found');
      return { plans: ctx.db.all('SELECT * FROM learning_plans WHERE pupil_id = ? AND family_can_see = 1 ORDER BY status, updated_at DESC', pid).map((p) => planOut(ctx.db, p, 'family')) };
    }
    if (!staffMayOpen(ctx.db, u, pid)) fail(404, 'not_found');
    const plans = ctx.db.all('SELECT * FROM learning_plans WHERE pupil_id = ? AND school_id = ? ORDER BY status, updated_at DESC', pid, u.school_id);
    if (plans.length) app.audit(ctx, 'plan_viewed', pid);
    const kid = ctx.db.get('SELECT first_name, last_name, avatar FROM users WHERE id = ?', pid);
    return { pupil: { id: pid, name: pupilName(kid), avatar: kid?.avatar }, plans: plans.map((p) => planOut(ctx.db, p, 'staff')) };
  });
  r.post('/api/plans', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const pid = Number(b.pupilId);
    if (!ctx.db.get("SELECT 1 AS x FROM users WHERE id = ? AND school_id = ? AND role = 'pupil'", pid, u.school_id) || !staffMayOpen(ctx.db, u, pid)) fail(404, 'not_found');
    const title = clip(b.title, 120) || 'Learning plan';
    if (b.reviewOn && !DAY.test(b.reviewOn)) fail(400, 'bad_date');
    const id = ctx.db.insert('INSERT INTO learning_plans(school_id, pupil_id, title, body_enc, family_can_see, pupil_can_see, review_on, created_by) VALUES (?,?,?,?,?,?,?,?)',
      u.school_id, pid, title, enc(readBody(b)), b.familyCanSee ? 1 : 0, b.pupilCanSee ? 1 : 0, b.reviewOn || null, u.id);
    app.audit(ctx, 'plan_created', `${id} ${pid}`);
    return { id };
  });
  r.put('/api/plans/:id', async (ctx) => {
    const { p } = getPlan(ctx);
    const b = await readJson(ctx.req);
    if (b.reviewOn && !DAY.test(b.reviewOn)) fail(400, 'bad_date');
    const body = readBody(b, dec(p.body_enc, { targets: [] }));
    const share = b.familyCanSee === undefined ? p.family_can_see : b.familyCanSee ? 1 : 0;
    ctx.db.run("UPDATE learning_plans SET title = ?, body_enc = ?, status = ?, family_can_see = ?, pupil_can_see = ?, review_on = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
      clip(b.title ?? p.title, 120) || p.title, enc(body), ['active', 'closed'].includes(b.status) ? b.status : p.status, share,
      b.pupilCanSee === undefined ? p.pupil_can_see : b.pupilCanSee ? 1 : 0, b.reviewOn === undefined ? p.review_on : b.reviewOn || null, p.id);
    if (share && !p.family_can_see && !ctx.demo) {
      const kid = ctx.db.get('SELECT first_name FROM users WHERE id = ?', p.pupil_id);
      for (const par of ctx.db.all('SELECT parent_id FROM parent_links WHERE pupil_id = ?', p.pupil_id)) queue(ctx.db, p.school_id, par.parent_id, 'plan_shared', { child: kid?.first_name || '' });
    }
    app.audit(ctx, 'plan_changed', p.id);
    return { ok: true };
  });
  r.del('/api/plans/:id', (ctx) => {
    const { u, p } = getPlan(ctx);
    if (u.role !== 'admin' && !u.plan_lead && p.created_by !== u.id) fail(403, 'forbidden');
    ctx.db.run('DELETE FROM learning_plans WHERE id = ?', p.id);
    app.audit(ctx, 'plan_deleted', `${p.id} ${p.pupil_id}`);
    return { ok: true };
  });
  /**
   * A note on a plan: staff write a review (shared with the family when the plan is) or a staff-only note; a family
   * adds a comment to a plan shared with them.
   */
  r.post('/api/plans/:id/notes', async (ctx) => {
    const u = requireUser(ctx, ['admin', 'teacher', 'support', 'specialist', 'parent']);
    const p = ctx.db.get('SELECT * FROM learning_plans WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!p) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    let kind;
    if (u.role === 'parent') {
      if (!p.family_can_see || !childIds(ctx.db, u.id).includes(p.pupil_id)) fail(404, 'not_found');
      kind = 'family';
    } else {
      if (!staffMayOpen(ctx.db, u, p.pupil_id)) fail(404, 'not_found');
      kind = b.kind === 'staff' ? 'staff' : b.kind === 'voice' ? 'voice' : 'review';
    }
    const text = clip(b.text, 4000);
    if (!text) fail(400, 'missing_fields');
    const on = DAY.test(b.on || '') ? b.on : zoneDay();
    const id = ctx.db.insert('INSERT INTO plan_notes(plan_id, kind, body_enc, by_id) VALUES (?,?,?,?)', p.id, kind, enc({ text, on }), u.id);
    ctx.db.run("UPDATE learning_plans SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?", p.id);
    if (kind === 'family' && p.created_by && !ctx.demo) {
      const kid = ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', p.pupil_id);
      queue(ctx.db, p.school_id, p.created_by, 'plan_comment', { child: pupilName(kid) });
    }
    return { id };
  });
  r.del('/api/plans/:id/notes/:nid', (ctx) => {
    const { u, p } = getPlan(ctx);
    const n = ctx.db.get('SELECT * FROM plan_notes WHERE id = ? AND plan_id = ?', Number(ctx.params.nid), p.id);
    if (!n || (n.by_id !== u.id && u.role !== 'admin')) fail(404, 'not_found');
    ctx.db.run('DELETE FROM plan_notes WHERE id = ?', n.id);
    return { ok: true };
  });
}
