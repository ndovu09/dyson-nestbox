// Risk assessments (1.40.0): staff write a risk assessment for a piece of equipment or an activity; it goes through
// the school's approval chain (for example Safety officer → Head teacher); pupils, parents and staff read the
// approved version and confirm they have read it; and before it runs out, its author and the safety officer are told.
//
// HOW IT WORKS
//  - One row per assessment. `data` is the working text; `approved` is a copy of the text as it was last approved.
//    Readers always get `approved`, so a revision that is still being written or checked never replaces what is in
//    force until the last step of the chain has approved it.
//  - status: draft → review (waiting at `step` of `chain`) → approved. A change to an approved assessment makes it a
//    draft again (the approved copy stays in force) and it goes round the chain again. archived = no longer shown.
//  - The chain is the school's setting (schools.risk_chain): ordered steps, each with a title and named staff. It is
//    copied onto the assessment when it is sent, so a later change of the setting does not move work in progress.
//  - A step with nobody (active) in it is approved by an admin, so nothing is ever stuck. The author does not approve
//    their own assessment unless nobody else can.
//  - Scoring is severity (1–5) × likelihood (1–5): 16–25 stop, 10–15 high, 6–9 medium, 3–5 low, 1–2 minimal.
//
// DEBUGGING: SELECT id, title, status, step, review_on, reminded FROM risk_assessments; the history of one is in
// risk_events. Reminders are queued by riskReminders() in the daily job (server/jobs.js) and sent like every notice.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, isStaff, fullName, pupilName, STAFF } from '../perms.js';
import { queue } from '../notify.js';
import { zoneDay } from './calendar.js';
import { featureOn } from '../features.js';
import { letterCode } from '../security.js';
import { buildCsv } from '../xlsx.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const parse = (s, d) => { try { const v = JSON.parse(s); return v ?? d; } catch { return d; } };
const str = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '');
const dayDiff = (a, b) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 86400000);
const IN_STAFF = `role IN (${STAFF.map((r) => `'${r}'`).join(',')})`;

export const CYCLES = { '6m': 6, '1y': 12, '2y': 24 };
export const AGES = ['5', '7', '11', '14', '16', '18'];
export const USES = ['adults', 'supervised', 'independent'];
export const band = (score) => (score >= 16 ? 'stop' : score >= 10 ? 'high' : score >= 6 ? 'medium' : score >= 3 ? 'low' : 'minimal');
export const maxScore = (doc) => (doc?.hazards || []).reduce((m, h) => Math.max(m, h.sev * h.lik), 0);
export function addCycle(day, cycle) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + (CYCLES[cycle] || 12));
  return d.toISOString().slice(0, 10);
}

/** The text of an assessment, tidied. Also reads the field names of the earlier /risks tool (versions 2 and 3),
 *  so that its saved files can be imported: eqName, locRoom, respStaff, reqComp, revCycle, nextDate… */
export function cleanDoc(r, today = zoneDay()) {
  r = r && typeof r === 'object' ? r : {};
  const who = r.who && typeof r.who === 'object' ? r.who : {};
  const code = (v, allowed, def, legacy = []) => {
    v = str(v, 100).trim();
    if (allowed.includes(v)) return v;
    for (const [starts, to] of legacy) if (v && v.toLowerCase().startsWith(starts.toLowerCase())) return to;
    return def;
  };
  const age = (v) => { const m = /^(\d{1,2})/.exec(str(v, 50).trim()); return m && AGES.includes(m[1]) ? m[1] : ''; };
  let hz = r.hazards ?? r.hazardsJSON;
  if (typeof hz === 'string') hz = parse(hz, []);
  const d = {
    title: str(r.title ?? r.eqName, 200).trim(),
    location: str(r.location ?? r.locRoom, 200).trim(),
    responsible: str(r.responsible ?? r.respStaff, 200).trim(),
    competence: str(r.competence ?? r.reqComp, 500).trim(),
    use: code(who.use ?? r.use ?? r.userRestriction, USES, 'adults', [['Adults', 'adults'], ['Direct', 'supervised'], ['Children', 'independent']]),
    ageSupervised: age(who.ageSupervised ?? r.ageSupervised),
    ageIndependent: age(who.ageIndependent ?? r.ageIndependent),
    shutoff: str(r.shutoff ?? r.shutoffLoc, 500).trim(),
    spills: str(r.spills ?? r.spillsLoc, 500).trim(),
    firstAid: str(r.firstAid, 1000).trim(),
    notes: str(r.notes ?? r.addNotes, 5000).trim(),
    assessedOn: DAY.test(r.assessedOn ?? r.assessDate ?? '') ? (r.assessedOn ?? r.assessDate) : today,
    cycle: code(r.cycle ?? r.revCycle, Object.keys(CYCLES), '1y', [['6', '6m'], ['Bi', '2y'], ['Annual', '1y']]),
    reviewOn: DAY.test(r.reviewOn ?? r.nextDate ?? '') ? (r.reviewOn ?? r.nextDate) : '',
    hazards: (Array.isArray(hz) ? hz : []).slice(0, 50).filter((x) => x && typeof x === 'object').map((x) => ({
      hazard: str(x.hazard, 300).trim(), controls: str(x.controls, 3000).replace(/[ \t]+\n/g, '\n').trim(),
      sev: Math.min(5, Math.max(1, parseInt(x.sev, 10) || 1)), lik: Math.min(5, Math.max(1, parseInt(x.lik, 10) || 1)),
    })).filter((x) => x.hazard || x.controls),
  };
  if (d.use === 'adults') { d.ageSupervised = ''; d.ageIndependent = ''; }
  if (d.use === 'supervised') d.ageIndependent = '';
  if (!d.reviewOn) d.reviewOn = addCycle(d.assessedOn, d.cycle);
  return d;
}
/** What must be filled in before an assessment can be sent for approval. */
export function docProblems(d, today = zoneDay()) {
  const p = [];
  if (!d.title) p.push('title');
  if (!d.location) p.push('location');
  if (!d.responsible) p.push('responsible');
  if (!d.hazards.length) p.push('hazards');
  if (d.hazards.some((h) => !h.hazard || !h.controls)) p.push('hazard_text');
  if (d.use === 'supervised' && !d.ageSupervised) p.push('age');
  if (d.use === 'independent' && !d.ageIndependent) p.push('age');
  if (d.ageSupervised && d.ageIndependent && Number(d.ageSupervised) >= Number(d.ageIndependent)) p.push('age_order');
  if (d.assessedOn > today) p.push('assessed_on');
  if (d.reviewOn <= d.assessedOn) p.push('review_on');
  return p;
}

// ---- The approval chain -------------------------------------------------------------------------------------------
/** A new school starts with Safety officer → Head teacher, with nobody named: an admin approves until people are chosen. */
export const DEFAULT_CHAIN = Object.freeze([{ key: 'safety', title: '', userIds: [], notify: true }, { key: 'head', title: '', userIds: [], notify: false }]);
export function cleanChain(v) {
  if (!Array.isArray(v)) return null;
  return v.slice(0, 8).filter((s) => s && typeof s === 'object').map((s) => ({
    key: ['safety', 'head'].includes(s.key) ? s.key : '',
    title: str(s.title, 80).trim(),
    userIds: [...new Set((Array.isArray(s.userIds) ? s.userIds : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 30),
    notify: !!s.notify,
  }));
}
export function chainOf(school) {
  const c = school?.risk_chain ? cleanChain(parse(school.risk_chain, null)) : null;
  return c || DEFAULT_CHAIN.map((s) => ({ ...s, userIds: [] }));
}
const activeStaff = (db, schoolId, ids) => (ids.length ? db.all(`SELECT * FROM users WHERE school_id = ? AND status = 'active' AND paused = 0 AND ${IN_STAFF} AND id IN (${ids.map(() => '?').join(',')})`, schoolId, ...ids) : []);
const admins = (db, schoolId) => db.all("SELECT * FROM users WHERE school_id = ? AND status = 'active' AND paused = 0 AND role = 'admin'", schoolId);
/** Who may approve this step: the people named, else the admins; without the author when somebody else is left. */
export function approvers(db, schoolId, step, authorId) {
  let who = activeStaff(db, schoolId, step?.userIds || []);
  if (!who.length) who = admins(db, schoolId);
  const others = who.filter((u) => u.id !== authorId);
  return others.length ? others : who;
}
/** The safety officers: everyone in a step marked "is told when an assessment runs out". */
export function safetyPeople(db, schoolId, chain) {
  return activeStaff(db, schoolId, [...new Set(chain.filter((s) => s.notify).flatMap((s) => s.userIds))]);
}

/** Daily: tell the author and the safety officers 30 days before, 7 days before, and on the day an approved assessment
 *  runs out. Each stage is sent once for a review date. With nobody left to tell, the admins are told. */
export function riskReminders(db, today = zoneDay()) {
  let n = 0;
  for (const a of db.all("SELECT a.*, s.risk_chain, s.features_off FROM risk_assessments a JOIN schools s ON s.id = a.school_id WHERE a.status IN ('approved','draft','review') AND a.approved IS NOT NULL")) {
    if (!featureOn(a, 'risks')) continue;
    const doc = parse(a.approved, null);
    if (!doc?.reviewOn) continue;
    const left = dayDiff(doc.reviewOn, today);
    const stage = left <= 0 ? '0' : left <= 7 ? '7' : left <= 30 ? '30' : '';
    const key = stage ? `${doc.reviewOn}:${stage}` : '';
    if (!stage || a.reminded === key) continue;
    // a later stage only: 30 → 7 → 0 (an assessment imported already overdue gets the last one at once)
    const before = a.reminded.startsWith(doc.reviewOn + ':') ? Number(a.reminded.split(':')[1]) : 99;
    if (Number(stage) >= before) continue;
    const people = new Map();
    const author = a.created_by && db.get(`SELECT * FROM users WHERE id = ? AND status = 'active' AND ${IN_STAFF}`, a.created_by);
    if (author) people.set(author.id, author);
    for (const u of safetyPeople(db, a.school_id, chainOf(a))) people.set(u.id, u);
    if (!people.size) for (const u of admins(db, a.school_id)) people.set(u.id, u);
    for (const u of people.values()) queue(db, a.school_id, u.id, stage === '0' ? 'risk_overdue' : stage === '7' ? 'risk_due_7' : 'risk_due_30', { title: doc.title, date: doc.reviewOn });
    db.run('UPDATE risk_assessments SET reminded = ? WHERE id = ?', key, a.id);
    n += people.size;
  }
  return n;
}

export function register(r, app) {
  const { cfg } = app;
  const event = (ctx, a, kind, extra = {}) => ctx.db.run('INSERT INTO risk_events(assessment_id, user_id, kind, step, note) VALUES (?,?,?,?,?)', a.id, ctx.user.id, kind, extra.step ?? null, str(extra.note, 1000));
  const getOne = (ctx, id = ctx.params.id) => {
    const a = /^\d+$/.test(String(id))
      ? ctx.db.get('SELECT * FROM risk_assessments WHERE id = ? AND school_id = ?', Number(id), ctx.user.school_id)
      : ctx.db.get('SELECT * FROM risk_assessments WHERE public_id = ? AND school_id = ?', String(id), ctx.user.school_id);
    if (!a) fail(404, 'not_found');
    return a;
  };
  const isSafety = (ctx, u) => safetyPeople(ctx.db, u.school_id, chainOf(ctx.school)).some((p) => p.id === u.id);
  /** Staff who look after an assessment: its author, the safety officers and the admins. */
  const canEdit = (ctx, u, a) => isStaff(u) && (u.role === 'admin' || a.created_by === u.id || isSafety(ctx, u));
  const stepApprovers = (ctx, a) => (a.status === 'review' ? approvers(ctx.db, a.school_id, parse(a.chain, [])[a.step], a.created_by) : []);
  const canApprove = (ctx, u, a) => stepApprovers(ctx, a).some((p) => p.id === u.id);
  const requireEditor = (ctx) => { const u = requireStaff(ctx); const a = getOne(ctx); if (!canEdit(ctx, u, a)) fail(403, 'forbidden'); return { u, a }; };
  const name = (db, id) => { const p = id && db.get('SELECT * FROM users WHERE id = ?', id); return p ? (p.role === 'pupil' ? pupilName(p) : fullName(p)) : ''; };
  const state = (doc, today) => { if (!doc?.reviewOn) return 'ok'; const left = dayDiff(doc.reviewOn, today); return left < 0 ? 'overdue' : left <= 30 ? 'due_soon' : 'ok'; };

  const summary = (ctx, a, u, today) => {
    const approved = parse(a.approved, null);
    const staff = isStaff(u);
    const doc = staff && (canEdit(ctx, u, a) || canApprove(ctx, u, a)) ? parse(a.data, {}) : approved || {};
    const shown = approved || doc;
    return {
      id: a.id, publicId: a.public_id, title: shown.title || doc.title || '', location: shown.location || '', responsible: shown.responsible || '',
      status: a.status, hasApproved: !!approved, top: maxScore(shown), band: band(maxScore(shown)), reviewOn: approved?.reviewOn || '', state: approved ? state(approved, today) : 'ok',
      mine: a.created_by === u.id, waitingForMe: staff && canApprove(ctx, u, a), canEdit: canEdit(ctx, u, a),
    };
  };

  // ---- Lists ----------------------------------------------------------------------------------------------------------
  r.get('/api/risks', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil', 'parent']);
    const today = zoneDay();
    const staff = isStaff(u);
    let rows = ctx.db.all('SELECT * FROM risk_assessments WHERE school_id = ? ORDER BY updated_at DESC', u.school_id);
    // Pupils and parents, and staff who do not look after it, see what is approved. Drafts are for the people working on them.
    rows = rows.filter((a) => (a.status !== 'archived' && a.approved) || (staff && (canEdit(ctx, u, a) || canApprove(ctx, u, a))));
    const mineAcks = new Set(ctx.db.all('SELECT assessment_id, version FROM risk_acks WHERE user_id = ?', u.id).map((x) => `${x.assessment_id}:${x.version}`));
    return {
      items: rows.map((a) => ({ ...summary(ctx, a, u, today), read: mineAcks.has(`${a.id}:${a.version}`) })),
      canCreate: staff, canManage: u.role === 'admin', safety: staff && isSafety(ctx, u), today,
    };
  });

  r.get('/api/risks/:id', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil', 'parent']);
    const a = getOne(ctx);
    const today = zoneDay();
    const editor = canEdit(ctx, u, a);
    const approver = isStaff(u) && canApprove(ctx, u, a);
    const approved = parse(a.approved, null);
    if (!editor && !approver && (!approved || a.status === 'archived')) fail(404, 'not_found');
    const out = { ...summary(ctx, a, u, today), version: a.version, approvedAt: a.approved_at, approved, today, canApprove: approver };
    out.read = !!ctx.db.get('SELECT 1 AS x FROM risk_acks WHERE assessment_id = ? AND user_id = ? AND version = ?', a.id, u.id, a.version);
    out.url = `${cfg.baseUrl}/#/risks/${encodeURIComponent(a.public_id)}`;
    if (editor || approver) {
      const chain = parse(a.chain, []);
      out.draft = parse(a.data, {});
      out.problems = docProblems(cleanDoc(out.draft, today), today);
      out.changed = a.status !== 'approved' && !!approved;
      out.author = name(ctx.db, a.created_by);
      out.step = a.step;
      out.chain = (a.status === 'review' ? chain : chainOf(ctx.school)).map((s, i) => ({
        key: s.key, title: s.title,
        people: approvers(ctx.db, a.school_id, s, a.created_by).map((p) => fullName(p)), standIn: !activeStaff(ctx.db, a.school_id, s.userIds).length,
        done: a.status === 'approved' || (a.status === 'review' && i < a.step), current: a.status === 'review' && i === a.step,
      }));
      out.history = ctx.db.all('SELECT * FROM risk_events WHERE assessment_id = ? ORDER BY id DESC LIMIT 60', a.id).map((e) => ({ kind: e.kind, step: e.step, note: e.note, at: e.at, by: name(ctx.db, e.user_id) }));
      out.acks = ctx.db.get('SELECT COUNT(*) AS n FROM risk_acks WHERE assessment_id = ? AND version = ?', a.id, a.version).n;
    }
    return out;
  });

  // ---- Writing ----------------------------------------------------------------------------------------------------------
  const newPublicId = (db, schoolId) => { for (;;) { const id = 'ra-' + letterCode().slice(0, 8).toLowerCase(); if (!db.get('SELECT 1 AS x FROM risk_assessments WHERE school_id = ? AND public_id = ?', schoolId, id)) return id; } };
  r.post('/api/risks', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const doc = cleanDoc(b);
    if (!doc.title) fail(400, 'title_needed');
    // 1.47.0: no longer filled with the author's name – this field is shown on the public page of a QR label when the
    // school lets people read without signing in, so the person writing it chooses what goes there (a role is enough).
    const id = ctx.db.insert("INSERT INTO risk_assessments(school_id, public_id, data, status, created_by) VALUES (?,?,?,'draft',?)", u.school_id, newPublicId(ctx.db, u.school_id), JSON.stringify(doc), u.id);
    event(ctx, { id }, 'created');
    app.audit(ctx, 'risk_created', id);
    return { id };
  });
  r.put('/api/risks/:id', async (ctx) => {
    const { a } = requireEditor(ctx);
    if (a.status === 'review') fail(409, 'in_review'); // take it back first, so nobody approves a text that is changing
    if (a.status === 'archived') fail(409, 'archived');
    const doc = cleanDoc(await readJson(ctx.req));
    if (!doc.title) fail(400, 'title_needed');
    ctx.db.run("UPDATE risk_assessments SET data = ?, status = 'draft', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?", JSON.stringify(doc), a.id);
    if (a.status === 'approved') { event(ctx, a, 'changed'); app.audit(ctx, 'risk_changed', a.id); }
    return { ok: true, problems: docProblems(doc) };
  });

  /** The last step has approved (or the school has no steps): the working text becomes the text in force. */
  const approveNow = (ctx, a) => {
    const doc = parse(a.data, {});
    ctx.db.run("UPDATE risk_assessments SET status = 'approved', approved = data, approved_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), version = version + ?, reminded = '', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?", a.approved ? 1 : 0, a.id);
    event(ctx, a, 'approved');
    app.audit(ctx, 'risk_approved', a.id);
    if (a.created_by && a.created_by !== ctx.user.id) queue(ctx.db, a.school_id, a.created_by, 'risk_approved', { title: doc.title });
  };
  const askStep = (ctx, a, chain, step) => {
    const doc = parse(a.data, {});
    for (const p of approvers(ctx.db, a.school_id, chain[step], a.created_by)) if (p.id !== ctx.user.id) queue(ctx.db, a.school_id, p.id, 'risk_to_approve', { title: doc.title, by: fullName(ctx.user) });
  };
  const submit = (ctx, a) => {
    const problems = docProblems(cleanDoc(parse(a.data, {})));
    if (problems.length) fail(400, 'not_complete', { problems });
    const chain = chainOf(ctx.school);
    ctx.db.run("UPDATE risk_assessments SET status = 'review', step = 0, chain = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?", JSON.stringify(chain), a.id);
    event(ctx, a, 'submitted');
    if (!chain.length) return approveNow(ctx, { ...a, status: 'review' });
    askStep(ctx, a, chain, 0);
  };
  r.post('/api/risks/:id/submit', (ctx) => {
    const { a } = requireEditor(ctx);
    if (a.status !== 'draft') fail(409, 'not_a_draft');
    ctx.db.tx(() => submit(ctx, a));
    return { ok: true, status: ctx.db.get('SELECT status FROM risk_assessments WHERE id = ?', a.id).status };
  });
  /** "Nothing has changed": the same text with today's date and a new review date, sent round the chain again. */
  r.post('/api/risks/:id/renew', (ctx) => {
    const { a } = requireEditor(ctx);
    if (a.status !== 'approved') fail(409, 'not_approved');
    const today = zoneDay();
    const doc = cleanDoc({ ...parse(a.approved, {}), assessedOn: today, reviewOn: '' }, today);
    ctx.db.tx(() => {
      ctx.db.run("UPDATE risk_assessments SET data = ?, status = 'draft' WHERE id = ?", JSON.stringify(doc), a.id);
      event(ctx, a, 'renewed');
      submit(ctx, { ...a, data: JSON.stringify(doc), status: 'draft' });
    });
    return { ok: true, status: ctx.db.get('SELECT status FROM risk_assessments WHERE id = ?', a.id).status, reviewOn: doc.reviewOn };
  });
  r.post('/api/risks/:id/withdraw', (ctx) => {
    const { a } = requireEditor(ctx);
    if (a.status !== 'review') fail(409, 'not_in_review');
    ctx.db.run("UPDATE risk_assessments SET status = 'draft', step = 0 WHERE id = ?", a.id);
    event(ctx, a, 'withdrawn');
    return { ok: true };
  });
  r.post('/api/risks/:id/approve', async (ctx) => {
    const u = requireStaff(ctx);
    const a = getOne(ctx);
    if (a.status !== 'review') fail(409, 'not_in_review');
    if (!canApprove(ctx, u, a)) fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const chain = parse(a.chain, []);
    ctx.db.tx(() => {
      event(ctx, a, 'step_approved', { step: a.step, note: b.note });
      app.audit(ctx, 'risk_step_approved', `${a.id} ${a.step}`);
      if (a.step + 1 >= chain.length) return approveNow(ctx, a);
      ctx.db.run("UPDATE risk_assessments SET step = step + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?", a.id);
      askStep(ctx, a, chain, a.step + 1);
    });
    return { ok: true, status: ctx.db.get('SELECT status FROM risk_assessments WHERE id = ?', a.id).status };
  });
  r.post('/api/risks/:id/return', async (ctx) => {
    const u = requireStaff(ctx);
    const a = getOne(ctx);
    if (a.status !== 'review') fail(409, 'not_in_review');
    if (!canApprove(ctx, u, a)) fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const note = str(b.note, 1000).trim();
    if (!note) fail(400, 'note_needed'); // the author must learn what to change
    ctx.db.tx(() => {
      ctx.db.run("UPDATE risk_assessments SET status = 'draft', step = 0 WHERE id = ?", a.id);
      event(ctx, a, 'returned', { step: a.step, note });
      app.audit(ctx, 'risk_returned', a.id);
      if (a.created_by && a.created_by !== u.id) queue(ctx.db, a.school_id, a.created_by, 'risk_returned', { title: parse(a.data, {}).title, by: fullName(u) });
    });
    return { ok: true };
  });
  r.post('/api/risks/:id/archive', (ctx) => {
    const { a } = requireEditor(ctx);
    if (a.status === 'archived') return { ok: true };
    ctx.db.run("UPDATE risk_assessments SET status = 'archived' WHERE id = ?", a.id);
    event(ctx, a, 'archived');
    app.audit(ctx, 'risk_archived', a.id);
    return { ok: true };
  });
  r.post('/api/risks/:id/restore', (ctx) => {
    const { a } = requireEditor(ctx);
    if (a.status !== 'archived') fail(409, 'not_archived');
    // back as approved only when the approved text is the working text; otherwise as a draft to check and send again
    ctx.db.run('UPDATE risk_assessments SET status = ? WHERE id = ?', a.approved && a.approved === a.data ? 'approved' : 'draft', a.id);
    event(ctx, a, 'restored');
    return { ok: true };
  });
  r.del('/api/risks/:id', (ctx) => {
    const { u, a } = requireEditor(ctx);
    // an admin deletes anything; the author only a draft that was never approved
    if (u.role !== 'admin' && (a.approved || a.created_by !== u.id)) fail(403, 'forbidden');
    ctx.db.run('DELETE FROM risk_assessments WHERE id = ?', a.id);
    app.audit(ctx, 'risk_deleted', a.id);
    return { ok: true };
  });

  // ---- "I have read this" ---------------------------------------------------------------------------------------------------
  r.post('/api/risks/:id/read', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil', 'parent']);
    const a = getOne(ctx);
    if (!a.approved || a.status === 'archived') fail(404, 'not_found');
    ctx.db.run('INSERT OR IGNORE INTO risk_acks(assessment_id, user_id, version) VALUES (?,?,?)', a.id, u.id, a.version);
    return { ok: true };
  });
  r.get('/api/risks/:id/readers', (ctx) => {
    const { a } = requireEditor(ctx);
    const rows = ctx.db.all('SELECT k.version, k.at, u.* FROM risk_acks k JOIN users u ON u.id = k.user_id WHERE k.assessment_id = ? ORDER BY k.at DESC', a.id)
      .map((x) => ({ name: x.role === 'pupil' ? pupilName(x) : fullName(x), role: x.role, version: x.version, at: x.at, current: x.version === a.version }));
    if (ctx.query.format === 'csv') {
      ctx.res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="risk-assessment-${a.id}-read.csv"`, 'Cache-Control': 'no-store' });
      ctx.res.end(buildCsv([['Name', 'Role', 'Version', 'Date'], ...rows.map((x) => [x.name, x.role, x.version, x.at])]));
      return;
    }
    return { readers: rows, version: a.version };
  });

  // ---- The school's settings: the approval chain ----------------------------------------------------------------------------
  const settingsOut = (ctx, u) => ({
    chain: chainOf(ctx.school), isDefault: !ctx.school.risk_chain, publicRead: !!ctx.school.risk_public,
    staff: ctx.db.all(`SELECT id, first_name, last_name, role FROM users WHERE school_id = ? AND status IN ('active','invited') AND is_sample = 0 AND ${IN_STAFF} ORDER BY first_name, last_name`, u.school_id).map((s) => ({ id: s.id, name: fullName(s), role: s.role })),
  });
  r.get('/api/risk-settings', (ctx) => { const u = requireUser(ctx, ['admin']); return settingsOut(ctx, u); });
  r.put('/api/risk-settings', async (ctx) => {
    const u = requireUser(ctx, ['admin']);
    const b = await readJson(ctx.req);
    if (b.chain !== undefined) {
      const chain = cleanChain(b.chain);
      if (!chain) fail(400, 'bad_request');
      // only staff of this school can be named
      const ok = new Set(ctx.db.all(`SELECT id FROM users WHERE school_id = ? AND ${IN_STAFF}`, u.school_id).map((x) => x.id));
      for (const s of chain) s.userIds = s.userIds.filter((id) => ok.has(id));
      ctx.db.run('UPDATE schools SET risk_chain = ? WHERE id = ?', JSON.stringify(chain), u.school_id);
      app.audit(ctx, 'risk_chain', chain.map((s) => `${s.title || s.key || '?'}:${s.userIds.length}`).join(' > ') || 'no steps');
    }
    if (b.publicRead !== undefined) { ctx.db.run('UPDATE schools SET risk_public = ? WHERE id = ?', b.publicRead ? 1 : 0, u.school_id); app.audit(ctx, 'risk_public', b.publicRead ? 'on' : 'off'); }
    ctx.school = ctx.db.get('SELECT * FROM schools WHERE id = ?', u.school_id);
    return settingsOut(ctx, u);
  });

  /** Bring in assessments saved by the earlier /risks tool (its JSON files, versions 2 and 3). They keep their link id.
   *  `as: 'approved'` (admins) takes them as in force today, with their own review date; otherwise they arrive as drafts.
   *  The old sign-off lists are not imported: they hold names and IP addresses of people who have no account here. */
  r.post('/api/risks/import', async (ctx) => {
    const u = requireStaff(ctx);
    if (u.role !== 'admin' && !isSafety(ctx, u)) fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const docs = Array.isArray(b.docs) ? b.docs.slice(0, 200) : null;
    if (!docs) fail(400, 'bad_request');
    const approved = b.as === 'approved' && u.role === 'admin';
    const out = { added: 0, skipped: 0, incomplete: 0 };
    ctx.db.tx(() => {
      for (const raw of docs) {
        if (!raw || typeof raw !== 'object') { out.skipped++; continue; }
        const doc = cleanDoc(raw, '1970-01-01'); // keep the dates the file has
        if (!doc.title) { out.skipped++; continue; }
        if (!DAY.test(raw.assessDate ?? raw.assessedOn ?? '')) doc.assessedOn = zoneDay();
        if (doc.reviewOn <= doc.assessedOn) doc.reviewOn = addCycle(doc.assessedOn, doc.cycle);
        let pid = str(raw.id ?? raw.public_id ?? raw.publicId, 200).replace(/[^A-Za-z0-9_-]/g, '');
        if (pid && ctx.db.get('SELECT 1 AS x FROM risk_assessments WHERE school_id = ? AND public_id = ?', u.school_id, pid)) { out.skipped++; continue; }
        if (!pid) pid = newPublicId(ctx.db, u.school_id);
        const complete = !docProblems(doc).length;
        if (!complete) out.incomplete++;
        const json = JSON.stringify(doc);
        const asApproved = approved && complete;
        const id = ctx.db.insert('INSERT INTO risk_assessments(school_id, public_id, data, approved, approved_at, status, created_by) VALUES (?,?,?,?,?,?,?)',
          u.school_id, pid, json, asApproved ? json : null, asApproved ? new Date().toISOString() : null, asApproved ? 'approved' : 'draft', u.id);
        event(ctx, { id }, 'imported');
        out.added++;
      }
    });
    app.audit(ctx, 'risk_import', `${out.added} added, ${out.skipped} skipped`);
    return out;
  });

  /** For the QR label on a machine: the approved text without signing in, when the school has allowed it. No history,
   *  no list of readers, and the name of the person who wrote it is not given. The "responsible" field is shown as the
   *  school wrote it (1.47.0: it is no longer filled in with the author's name, and the form says it is public). */
  r.get('/api/public/risks/:pid', (ctx) => {
    if (!app.limiter.hit('risk-public:' + ctx.ip, 120, 10 * 60000)) fail(429, 'too_many_attempts');
    const db = ctx.db || app.db;
    const school = (ctx.query.school && db.get('SELECT * FROM schools WHERE slug = ?', String(ctx.query.school))) || (!cfg.multiSchool || ctx.demo ? db.get('SELECT * FROM schools ORDER BY id LIMIT 1') : null);
    if (!school || !school.risk_public || !featureOn(school, 'risks')) fail(404, 'not_found');
    const a = db.get("SELECT * FROM risk_assessments WHERE school_id = ? AND public_id = ? AND status != 'archived' AND approved IS NOT NULL", school.id, String(ctx.params.pid));
    if (!a) fail(404, 'not_found');
    const approved = parse(a.approved, {});
    const today = zoneDay();
    return { publicId: a.public_id, school: school.name, approved, version: a.version, approvedAt: a.approved_at, top: maxScore(approved), band: band(maxScore(approved)), state: state(approved, today), today, status: 'approved', hasApproved: true };
  });
}
