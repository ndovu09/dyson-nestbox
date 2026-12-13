// Trip and activity forms (1.24.0). Staff ask families about a trip, an activity or a club: "may my child go?",
// "I have read this", or only a few questions (a choice of club, a contact number for the day). Each family answers
// on their child's page and gets an email; the teacher sees who has answered, sends a reminder to those who have
// not, records paper slips, and prints or downloads the list for the day.
//
// Who answers: parents with parental responsibility (or, if none are marked, any linked parent). "One" – one answer
// per child is enough; "all" – every such parent is asked (for example for an overnight trip).
// Health questions: forms warn staff not to ask about health here (special category data; use the school's medical
// form). Forms and answers are deleted 90 days after the day of the trip (or of the deadline).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, accessibleClass, canSeePupil, staffClassIds, childIds, pupilName, fullName } from '../perms.js';
import { queue } from '../notify.js';
import { buildCsv } from '../xlsx.js';
import { addDays, now } from '../db.js';

const KINDS = ['trip', 'activity', 'club', 'other'];
const CONSENTS = ['yesno', 'seen', 'none'];
const QTYPES = ['yesno', 'text', 'choice'];
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
const when = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
const parse = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
export const KEEP_DAYS = 90;

/** Parents asked to answer for a pupil: those with parental responsibility, else everyone linked. */
export function answerers(db, pupilId) {
  const all = db.all("SELECT l.parent_id AS id, l.responsible FROM parent_links l JOIN users u ON u.id = l.parent_id WHERE l.pupil_id = ? AND u.status IN ('active','invited') AND u.is_sample = 0", pupilId);
  const resp = all.filter((x) => x.responsible);
  return (resp.length ? resp : all).map((x) => x.id);
}

/** The facts a family agrees to (1.25.0): when one of these changes after answers, families are asked again. */
export const FACTS = ['title', 'body', 'place', 'starts_at', 'ends_at', 'cost_cents', 'pay_note', 'kind'];
export const factsOf = (f) => Object.fromEntries(FACTS.map((k) => [k, f[k] ?? null]));

/**
 * Where one pupil stands: 'yes' | 'no' | 'seen' | 'done' | 'partly' | 'waiting' | 'changed'. Only answers to the form
 * as it is now count; 'changed' means the family answered an earlier version and has not confirmed the new one.
 */
export function pupilStatus(db, form, pupilId) {
  const all = db.all('SELECT * FROM form_answers WHERE form_id = ? AND pupil_id = ?', form.id, pupilId);
  const rows = all.filter((r) => (r.version || 1) === (form.version || 1));
  if (!rows.length) return all.length ? 'changed' : 'waiting';
  if (rows.some((r) => r.answer === 'no')) return 'no';
  const done = form.consent === 'yesno' ? 'yes' : form.consent === 'seen' ? 'seen' : 'done';
  if (rows.some((r) => r.on_paper) || form.who !== 'all') return done;
  const need = answerers(db, pupilId);
  return need.every((id) => rows.some((r) => r.parent_id === id)) ? done : all.length > rows.length ? 'changed' : 'partly';
}

function cleanQuestions(list) {
  return (Array.isArray(list) ? list : []).slice(0, 12).map((q, i) => {
    const type = QTYPES.includes(q.type) ? q.type : 'text';
    const label = String(q.label || '').trim().slice(0, 300);
    const options = type === 'choice' ? (Array.isArray(q.options) ? q.options : []).map((o) => String(o).trim().slice(0, 100)).filter(Boolean).slice(0, 12) : [];
    return { id: String(q.id || `q${i + 1}`).replace(/[^\w-]/g, '').slice(0, 20) || `q${i + 1}`, type, label, options, required: !!q.required };
  }).filter((q) => q.label && (q.type !== 'choice' || q.options.length >= 2));
}
function cleanAnswers(questions, given, strict) {
  const out = {};
  for (const q of questions) {
    let v = given?.[q.id];
    if (q.type === 'yesno') v = v === 'yes' || v === 'no' ? v : v === true ? 'yes' : v === false ? 'no' : '';
    else if (q.type === 'choice') v = q.options.includes(v) ? v : '';
    else v = String(v ?? '').trim().slice(0, 1000);
    if (strict && q.required && !v) fail(400, 'answer_needed', { question: q.id });
    if (v) out[q.id] = v;
  }
  return out;
}

/** Forms whose time is up (90 days after the trip, or after the deadline or creation if there is no date). */
export function sweepForms(db) {
  const cut = addDays(now(), -KEEP_DAYS);
  return Number(db.run('DELETE FROM forms WHERE COALESCE(ends_at, starts_at, deadline, created_at) <= ?', cut.slice(0, 16)).changes);
}

/** The day before a deadline: one reminder to families who have not answered yet. */
export function formReminders(db, day = new Date().toISOString().slice(0, 10)) {
  const tomorrow = addDays(day + 'T12:00:00.000Z', 1).slice(0, 10);
  let n = 0;
  for (const f of db.all("SELECT * FROM forms WHERE closed_at IS NULL AND substr(deadline, 1, 10) = ? AND (reminded_at IS NULL OR reminded_at < ?)", tomorrow, day)) {
    n += remind(db, f);
  }
  return n;
}
function remind(db, f) {
  let n = 0;
  for (const p of db.all("SELECT u.* FROM form_pupils fp JOIN users u ON u.id = fp.pupil_id WHERE fp.form_id = ? AND u.status = 'active'", f.id)) {
    const st = pupilStatus(db, f, p.id);
    if (st !== 'waiting' && st !== 'partly' && st !== 'changed') continue;
    const answered = new Set(db.all('SELECT parent_id FROM form_answers WHERE form_id = ? AND pupil_id = ? AND version = ?', f.id, p.id, f.version || 1).map((x) => x.parent_id));
    for (const pid of answerers(db, p.id)) if (!answered.has(pid)) { queue(db, f.school_id, pid, 'form_reminder', { pupil: p.first_name, title: f.title, date: (f.deadline || '').slice(0, 10) }); n++; }
  }
  db.run('UPDATE forms SET reminded_at = ? WHERE id = ?', now(), f.id);
  return n;
}

export function register(r, app) {
  const formOut = (db, f, extra = {}) => ({
    id: f.id, kind: f.kind, title: f.title, body: f.body, place: f.place, startsAt: f.starts_at, endsAt: f.ends_at,
    costCents: f.cost_cents, payNote: f.pay_note, deadline: f.deadline, questions: parse(f.questions, []), who: f.who, consent: f.consent,
    closed: !!f.closed_at, remindedAt: f.reminded_at, createdAt: f.created_at, version: f.version || 1,
    by: (() => { const u = f.created_by && db.get('SELECT first_name, last_name FROM users WHERE id = ?', f.created_by); return u ? fullName(u) : ''; })(),
    ...extra,
  });
  const counts = (db, f) => {
    const out = { yes: 0, no: 0, seen: 0, done: 0, partly: 0, waiting: 0, changed: 0, total: 0 };
    for (const p of db.all('SELECT pupil_id FROM form_pupils WHERE form_id = ?', f.id)) { out[pupilStatus(db, f, p.pupil_id)]++; out.total++; }
    return out;
  };
  /** A form this member of staff may see: they can see a class it went to, or every pupil on it. */
  const staffForm = (ctx) => {
    const u = requireStaff(ctx);
    const f = ctx.db.get('SELECT * FROM forms WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!f) fail(404, 'not_found');
    if (u.role === 'admin' || u.all_classes || f.created_by === u.id) return { u, f };
    const mine = new Set(staffClassIds(ctx.db, u));
    const cls = ctx.db.all('SELECT DISTINCT class_id FROM form_pupils WHERE form_id = ?', f.id).map((x) => x.class_id);
    if (!cls.some((c) => mine.has(c))) fail(404, 'not_found');
    return { u, f };
  };
  const readForm = (b, old) => {
    const title = String(b.title ?? old?.title ?? '').trim().slice(0, 150);
    if (!title) fail(400, 'title_needed');
    const d = (k, o) => { const v = b[k] === undefined ? o : b[k]; if (!v) return null; if (!when.test(String(v))) fail(400, 'bad_date'); return String(v); };
    return {
      kind: KINDS.includes(b.kind) ? b.kind : old?.kind || 'trip', title,
      body: String(b.body ?? old?.body ?? '').trim().slice(0, 4000), place: String(b.place ?? old?.place ?? '').trim().slice(0, 200),
      starts_at: d('startsAt', old?.starts_at), ends_at: d('endsAt', old?.ends_at), deadline: d('deadline', old?.deadline),
      cost_cents: Math.max(0, Math.min(100000, Math.round(Number(b.costCents ?? old?.cost_cents ?? 0)) || 0)),
      pay_note: String(b.payNote ?? old?.pay_note ?? '').trim().slice(0, 500),
      who: ['one', 'all'].includes(b.who) ? b.who : old?.who || 'one',
      consent: CONSENTS.includes(b.consent) ? b.consent : old?.consent || 'yesno',
    };
  };

  // ---- Staff ----------------------------------------------------------------------------------------------------------
  r.get('/api/forms', (ctx) => {
    const u = requireStaff(ctx);
    const all = u.role === 'admin' || u.all_classes;
    let rows;
    if (ctx.query.classId) {
      const c = accessibleClass(ctx.db, u, ctx.query.classId);
      if (!c) fail(404, 'class_not_found');
      rows = ctx.db.all('SELECT DISTINCT f.* FROM forms f JOIN form_pupils fp ON fp.form_id = f.id WHERE fp.class_id = ? ORDER BY f.id DESC', c.id);
    } else if (all) rows = ctx.db.all('SELECT * FROM forms WHERE school_id = ? ORDER BY id DESC', u.school_id);
    else {
      const ids = staffClassIds(ctx.db, u);
      rows = ctx.db.all(`SELECT DISTINCT f.* FROM forms f LEFT JOIN form_pupils fp ON fp.form_id = f.id WHERE f.school_id = ? AND (f.created_by = ? OR fp.class_id IN ${inList(ids)}) ORDER BY f.id DESC`, u.school_id, u.id, ...ids);
    }
    return { forms: rows.map((f) => formOut(ctx.db, f, { counts: counts(ctx.db, f) })) };
  });
  r.post('/api/forms', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const f = readForm(b);
    const questions = cleanQuestions(b.questions);
    const pupils = new Map();
    for (const cid of (Array.isArray(b.classIds) ? b.classIds : []).map(Number)) {
      const c = accessibleClass(ctx.db, u, cid);
      if (!c) fail(404, 'class_not_found');
      for (const p of ctx.db.all("SELECT u.id FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0", c.id)) if (!pupils.has(p.id)) pupils.set(p.id, c.id);
    }
    for (const pid of (Array.isArray(b.pupilIds) ? b.pupilIds : []).map(Number)) {
      const p = canSeePupil(ctx.db, u, pid);
      if (!p || p.status !== 'active') fail(404, 'pupil_not_found');
      if (!pupils.has(p.id)) pupils.set(p.id, ctx.db.get('SELECT class_id FROM class_pupils WHERE pupil_id = ? ORDER BY class_id LIMIT 1', p.id)?.class_id ?? null);
    }
    if (!pupils.size) fail(400, 'no_pupils');
    if (!app.limiter.hit('forms:' + u.id, 30, 3600000)) fail(429, 'too_many_requests');
    let id;
    ctx.db.tx(() => {
      id = ctx.db.insert(`INSERT INTO forms(school_id, kind, title, body, place, starts_at, ends_at, cost_cents, pay_note, deadline, questions, who, consent, created_by)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, u.school_id, f.kind, f.title, f.body, f.place, f.starts_at, f.ends_at, f.cost_cents, f.pay_note, f.deadline, JSON.stringify(questions), f.who, f.consent, u.id);
      for (const [pid, cid] of pupils) ctx.db.run('INSERT INTO form_pupils(form_id, pupil_id, class_id) VALUES (?,?,?)', id, pid, cid);
      if (!ctx.demo) for (const pid of pupils.keys()) {
        const p = ctx.db.get('SELECT first_name FROM users WHERE id = ?', pid);
        for (const par of answerers(ctx.db, pid)) queue(ctx.db, u.school_id, par, f.deadline ? 'form_new' : 'form_new_open', { pupil: p.first_name, title: f.title, teacher: fullName(u), date: (f.deadline || '').slice(0, 10) });
      }
    });
    app.audit(ctx, 'form_created', id);
    return { id, pupils: pupils.size };
  });
  /** Forms for this parent's children: open ones first, then the last answered ones. */
  r.get('/api/forms/mine', (ctx) => {
    const u = requireUser(ctx, ['parent']);
    const kids = childIds(ctx.db, u.id);
    const out = [];
    for (const f of ctx.db.all(`SELECT DISTINCT f.* FROM forms f JOIN form_pupils fp ON fp.form_id = f.id WHERE fp.pupil_id IN ${inList(kids)} ORDER BY f.id DESC LIMIT 100`, ...kids)) {
      const children = ctx.db.all(`SELECT u.id, u.first_name, u.last_name FROM form_pupils fp JOIN users u ON u.id = fp.pupil_id WHERE fp.form_id = ? AND fp.pupil_id IN ${inList(kids)}`, f.id, ...kids)
        .filter((p) => answerers(ctx.db, p.id).includes(u.id))
        .map((p) => {
          const mine = ctx.db.get('SELECT * FROM form_answers WHERE form_id = ? AND pupil_id = ? AND parent_id = ?', f.id, p.id, u.id);
          const paper = ctx.db.get('SELECT answer FROM form_answers WHERE form_id = ? AND pupil_id = ? AND on_paper = 1 AND version = ?', f.id, p.id, f.version || 1);
          const outdated = !!mine && (mine.version || 1) !== (f.version || 1);
          return { id: p.id, name: p.first_name, status: pupilStatus(ctx.db, f, p.id), mine: mine ? { answer: mine.answer, answers: parse(mine.answers, {}), signedName: mine.signed_name, at: mine.updated_at, outdated } : null, onPaper: paper?.answer || null };
        });
      if (!children.length) continue;
      const open = !f.closed_at && (!f.deadline || f.deadline.slice(0, 10) >= new Date().toISOString().slice(0, 10) || children.some((c) => !c.mine));
      out.push(formOut(ctx.db, f, { children, open, todo: open && children.some((c) => (!c.mine || c.mine.outdated) && !c.onPaper) }));
    }
    return { forms: out, todo: out.filter((x) => x.todo).length };
  });
  r.get('/api/forms/:id', (ctx) => {
    const { f } = staffForm(ctx);
    const questions = parse(f.questions, []);
    const pupils = ctx.db.all('SELECT u.*, fp.class_id, c.name AS class_name FROM form_pupils fp JOIN users u ON u.id = fp.pupil_id LEFT JOIN classes c ON c.id = fp.class_id WHERE fp.form_id = ? ORDER BY c.name, u.first_name, u.last_name', f.id)
      .map((p) => ({
        id: p.id, name: pupilName(p), firstName: p.first_name, lastName: p.last_name, className: p.class_name || '', status: pupilStatus(ctx.db, f, p.id),
        parents: answerers(ctx.db, p.id).length,
        answers: ctx.db.all('SELECT a.*, u.first_name, u.last_name FROM form_answers a LEFT JOIN users u ON u.id = a.parent_id WHERE a.form_id = ? AND a.pupil_id = ? ORDER BY a.id', f.id, p.id)
          .map((a) => ({ id: a.id, answer: a.answer, answers: parse(a.answers, {}), by: a.on_paper ? '' : a.first_name ? fullName(a) : '', signedName: a.signed_name, onPaper: !!a.on_paper, at: a.updated_at, version: a.version || 1, outdated: (a.version || 1) !== (f.version || 1) })),
      }));
    return { form: formOut(ctx.db, f, { counts: counts(ctx.db, f) }), questions, pupils };
  });
  r.put('/api/forms/:id', async (ctx) => {
    const { f } = staffForm(ctx);
    const b = await readJson(ctx.req);
    const v = readForm(b, f);
    const answered = !!ctx.db.get('SELECT 1 AS x FROM form_answers WHERE form_id = ?', f.id);
    const questions = b.questions !== undefined && !answered ? JSON.stringify(cleanQuestions(b.questions)) : f.questions;
    if (b.questions !== undefined && answered && JSON.stringify(cleanQuestions(b.questions)) !== f.questions) fail(409, 'already_answered');
    // 1.25.0: a family's yes is to the trip they read. If the facts change after families answered, the form gets a new
    // version, their answers no longer count, and they are asked by e-mail to read it again and confirm.
    const changed = answered && JSON.stringify(factsOf(f)) !== JSON.stringify(factsOf({ ...f, ...v }));
    const version = (f.version || 1) + (changed ? 1 : 0);
    let asked = 0;
    ctx.db.tx(() => {
      ctx.db.run(`UPDATE forms SET kind = ?, title = ?, body = ?, place = ?, starts_at = ?, ends_at = ?, cost_cents = ?, pay_note = ?, deadline = ?, questions = ?, who = ?, consent = ?,
        closed_at = ?, version = ?, reminded_at = ? WHERE id = ?`, v.kind, v.title, v.body, v.place, v.starts_at, v.ends_at, v.cost_cents, v.pay_note, v.deadline, questions,
      answered ? f.who : v.who, answered ? f.consent : v.consent, b.closed === undefined ? f.closed_at : b.closed ? now() : null, version, changed ? null : f.reminded_at, f.id);
      if (changed) {
        for (const a of ctx.db.all("SELECT DISTINCT a.parent_id, a.pupil_id, u.first_name FROM form_answers a JOIN users u ON u.id = a.pupil_id WHERE a.form_id = ? AND a.parent_id IS NOT NULL AND u.status = 'active'", f.id)) {
          if (!ctx.demo) queue(ctx.db, f.school_id, a.parent_id, 'form_changed', { pupil: a.first_name, title: v.title });
          asked++;
        }
      }
    });
    app.audit(ctx, changed ? 'form_changed_reconfirm' : 'form_changed', `${f.id}${changed ? ` v${version} ${asked}` : ''}`);
    return { ok: true, changed, version, asked };
  });
  r.del('/api/forms/:id', (ctx) => {
    const { f } = staffForm(ctx);
    ctx.db.run('DELETE FROM forms WHERE id = ?', f.id);
    app.audit(ctx, 'form_deleted', f.id);
    return { ok: true };
  });
  r.post('/api/forms/:id/remind', (ctx) => {
    const { f } = staffForm(ctx);
    if (f.closed_at) fail(400, 'form_closed');
    if (f.reminded_at && Date.parse(f.reminded_at) > Date.now() - 12 * 3600000) fail(429, 'reminded_recently', { at: f.reminded_at });
    const n = ctx.demo ? 0 : remind(ctx.db, f);
    app.audit(ctx, 'form_reminded', `${f.id} ${n}`);
    return { ok: true, sent: n };
  });
  /** A paper slip: the teacher records the family's answer (or clears it with answer: null). */
  r.post('/api/forms/:id/paper', async (ctx) => {
    const { u, f } = staffForm(ctx);
    const b = await readJson(ctx.req);
    const pid = Number(b.pupilId);
    if (!ctx.db.get('SELECT 1 AS x FROM form_pupils WHERE form_id = ? AND pupil_id = ?', f.id, pid)) fail(404, 'pupil_not_found');
    ctx.db.run('DELETE FROM form_answers WHERE form_id = ? AND pupil_id = ? AND on_paper = 1', f.id, pid);
    if (b.answer) {
      const ok = f.consent === 'yesno' ? ['yes', 'no'] : [f.consent === 'seen' ? 'seen' : 'done'];
      if (!ok.includes(b.answer)) fail(400, 'bad_answer');
      ctx.db.run('INSERT INTO form_answers(form_id, pupil_id, parent_id, answer, answers, signed_name, on_paper, recorded_by, version, agreed) VALUES (?,?,NULL,?,?,?,1,?,?,?)',
        f.id, pid, b.answer, JSON.stringify(cleanAnswers(parse(f.questions, []), b.answers, false)), String(b.signedName || '').slice(0, 120), u.id, f.version || 1, JSON.stringify({ ...factsOf(f), questions: parse(f.questions, []) }));
    }
    app.audit(ctx, 'form_paper', `${f.id} ${pid} ${b.answer || 'cleared'}`);
    return { ok: true, status: pupilStatus(ctx.db, f, pid) };
  });
  r.get('/api/forms/:id/export', (ctx) => {
    const { f } = staffForm(ctx);
    const questions = parse(f.questions, []);
    const rows = [['Class', 'First name', 'Last name', 'Status', 'Answered by', 'Name typed', 'On paper', 'When', `Version (now ${f.version || 1})`, ...questions.map((q) => q.label)]];
    for (const p of ctx.db.all('SELECT u.*, c.name AS class_name FROM form_pupils fp JOIN users u ON u.id = fp.pupil_id LEFT JOIN classes c ON c.id = fp.class_id WHERE fp.form_id = ? ORDER BY c.name, u.first_name', f.id)) {
      const ans = ctx.db.all('SELECT a.*, u.first_name, u.last_name FROM form_answers a LEFT JOIN users u ON u.id = a.parent_id WHERE a.form_id = ? AND a.pupil_id = ?', f.id, p.id);
      const st = pupilStatus(ctx.db, f, p.id);
      if (!ans.length) rows.push([p.class_name || '', p.first_name, p.last_name, st, '', '', '', '', '', ...questions.map(() => '')]);
      for (const a of ans) {
        const v = parse(a.answers, {});
        rows.push([p.class_name || '', p.first_name, p.last_name, st, a.first_name ? fullName(a) : '', a.signed_name, a.on_paper ? 'yes' : '', a.updated_at, String(a.version || 1), ...questions.map((q) => v[q.id] || '')]);
      }
    }
    app.audit(ctx, 'form_exported', f.id);
    const name = `form-${f.id}-${f.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.csv`;
    ctx.res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' });
    ctx.res.end(buildCsv(rows));
  });

  // ---- Families ---------------------------------------------------------------------------------------------------------
  r.post('/api/forms/:id/answer', async (ctx) => {
    const u = requireUser(ctx, ['parent']);
    const b = await readJson(ctx.req);
    const f = ctx.db.get('SELECT * FROM forms WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!f) fail(404, 'not_found');
    const pid = Number(b.pupilId);
    if (!childIds(ctx.db, u.id).includes(pid) || !ctx.db.get('SELECT 1 AS x FROM form_pupils WHERE form_id = ? AND pupil_id = ?', f.id, pid)) fail(404, 'not_found');
    if (!answerers(ctx.db, pid).includes(u.id)) fail(403, 'not_responsible');
    if (f.closed_at) fail(400, 'form_closed');
    const allowed = f.consent === 'yesno' ? ['yes', 'no'] : [f.consent === 'seen' ? 'seen' : 'done'];
    if (!allowed.includes(b.answer)) fail(400, 'bad_answer');
    const answers = cleanAnswers(parse(f.questions, []), b.answers, b.answer !== 'no');
    const signed = String(b.signedName || '').trim().slice(0, 120);
    if (!signed) fail(400, 'name_needed');
    if (b.version !== undefined && Number(b.version) !== (f.version || 1)) fail(409, 'form_changed'); // they read an older version
    ctx.db.run(`INSERT INTO form_answers(form_id, pupil_id, parent_id, answer, answers, signed_name, version, agreed) VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT(form_id, pupil_id, parent_id) DO UPDATE SET answer = excluded.answer, answers = excluded.answers, signed_name = excluded.signed_name, updated_at = excluded.updated_at,
        version = excluded.version, agreed = excluded.agreed`,
    f.id, pid, u.id, b.answer, JSON.stringify(answers), signed, f.version || 1, JSON.stringify({ ...factsOf(f), questions: parse(f.questions, []) }));
    app.audit(ctx, 'form_answered', `${f.id} ${pid} ${b.answer}`);
    return { ok: true, status: pupilStatus(ctx.db, f, pid) };
  });
}
