// Curriculum standards, the class mark book and report notes.
// Teachers link standards to tasks and mark each pupil on a 4-step scale:
// 0 not yet · 1 working towards · 2 met · 3 exceeding. The mark book brings these together
// with quizzes, spelling, times tables and the practice apps, for writing reports.
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireStaff, requireAdmin, requireClass, accessibleClass, pupilClassIds, requirePupilAccess, pupilName } from '../perms.js';
import { parseCsv } from '../roster/sources.js';
import { BUILTIN_FRAMEWORKS, BUILTIN_BY_KEY, BANDS, STRANDS } from '../standards/builtin.js';
import { masteryLevels, rankFor } from './times.js';

const MAX_IMPORT = 1500;
// Admin changes need two-step sign-in, like the rest of the admin area.
function requireAdminTotp(ctx) {
  const u = requireAdmin(ctx);
  if (!ctx.demo && !u.totp_enabled) fail(403, 'two_factor_required');
  return u;
}
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
const slug = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 24).replace(/^-|-$/g, '');

/** Frameworks for a school: built-in ones plus those it imported. */
export function schoolFrameworks(db, school) {
  let off = [];
  try { off = JSON.parse(school.standards_off || '[]'); } catch {}
  const custom = new Map();
  for (const r of db.all('SELECT * FROM custom_standards WHERE school_id = ? ORDER BY framework, position, id', school.id)) {
    if (!custom.has(r.framework)) custom.set(r.framework, { key: r.framework, builtin: false, name: r.framework_name, source: '', licence: '', standards: [] });
    custom.get(r.framework).standards.push({ key: `${r.framework}:${r.code}`, framework: r.framework, code: r.code, band: r.band, strand: r.strand, text: r.text });
  }
  return [...BUILTIN_FRAMEWORKS, ...custom.values()].map((f) => ({ ...f, enabled: !off.includes(f.key) }));
}

/** Details of one standard by key, or a placeholder if its framework was removed. */
export function standardInfo(db, schoolId, key) {
  const b = BUILTIN_BY_KEY.get(key);
  if (b) return b;
  const i = key.indexOf(':');
  const r = i > 0 && db.get('SELECT * FROM custom_standards WHERE school_id = ? AND framework = ? AND code = ?', schoolId, key.slice(0, i), key.slice(i + 1));
  if (r) return { key, framework: r.framework, code: r.code, band: r.band, strand: r.strand, text: r.text };
  return { key, framework: i > 0 ? key.slice(0, i) : '', code: i > 0 ? key.slice(i + 1) : key, band: '', strand: '', text: '', missing: true };
}
export const standardExists = (db, schoolId, key) => !standardInfo(db, schoolId, String(key)).missing;

/** Times tables each pupil knows well: every fact up to × 10 at level 2 or more. */
export function timesSummary(db, pupilId) {
  const rows = db.all('SELECT items, rate FROM times_attempts WHERE pupil_id = ? ORDER BY id DESC LIMIT 200', pupilId);
  if (!rows.length) return null;
  const levels = masteryLevels(rows.slice(0, 150).flatMap((r) => JSON.parse(r.items || '[]')));
  const lv = (a, b) => levels[a <= b ? `${a}x${b}` : `${b}x${a}`];
  const secure = [];
  for (let t = 1; t <= 12; t++) if ([...Array(10)].every((_, k) => (lv(t, k + 1) ?? 0) >= 2)) secure.push(t);
  const best = Math.max(0, ...rows.map((r) => r.rate || 0));
  return { games: rows.length, bestRate: best, rank: rankFor(best), secure, known: Object.values(levels).filter((v) => v >= 2).length,
    tricky: Object.entries(levels).filter(([, v]) => v === -1).map(([k]) => k.replace('x', ' × ')).slice(0, 12) };
}

export function register(r, app) {
  const tasksOf = (db, classId) => db.all('SELECT * FROM assignments WHERE class_id = ? ORDER BY COALESCE(due_date, substr(created_at, 1, 10)), id LIMIT 300', classId);
  const linked = (db, assignmentId) => db.all('SELECT standard FROM assignment_standards WHERE assignment_id = ? ORDER BY position', assignmentId).map((x) => x.standard);
  const targetsOf = (db, a) => {
    const t = db.all('SELECT pupil_id FROM assignment_pupils WHERE assignment_id = ?', a.id).map((x) => x.pupil_id);
    return db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' ORDER BY u.first_name, u.last_name", a.class_id)
      .filter((p) => !t.length || t.includes(p.id));
  };
  const requireTask = (ctx) => {
    const u = requireStaff(ctx);
    const a = ctx.db.get('SELECT * FROM assignments WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!a || !accessibleClass(ctx.db, u, a.class_id)) fail(404, 'not_found');
    return a;
  };
  const appsOut = () => [...(app.practiceApps?.values() || [])].map((a) => ({ id: a.id, name: a.name, icon: a.icon, iconUrl: a.iconImage ? `/apps/${a.id}/${a.iconImage}` : null, summaryLabels: a.summaryLabels || {} }));

  // ---- Frameworks ---------------------------------------------------------------------
  r.get('/api/standards', (ctx) => {
    requireStaff(ctx);
    const fws = schoolFrameworks(ctx.db, ctx.school).filter((f) => f.enabled);
    return { frameworks: fws, bands: BANDS, strands: STRANDS };
  });
  r.get('/api/admin/standards', (ctx) => {
    requireAdminTotp(ctx);
    return { frameworks: schoolFrameworks(ctx.db, ctx.school).map(({ standards, ...f }) => ({ ...f, count: standards.length })) };
  });
  r.put('/api/admin/standards/enabled', async (ctx) => {
    const u = requireAdminTotp(ctx);
    const b = await readJson(ctx.req);
    const known = new Set(schoolFrameworks(ctx.db, ctx.school).map((f) => f.key));
    const off = [...new Set((Array.isArray(b.off) ? b.off : []).map(String))].filter((k) => known.has(k));
    ctx.db.run('UPDATE schools SET standards_off = ? WHERE id = ?', JSON.stringify(off), u.school_id);
    return { off };
  });
  // CSV with columns code, text (required), strand, band. Replaces that framework's list.
  r.post('/api/admin/standards/import', async (ctx) => {
    const u = requireAdminTotp(ctx);
    const b = await readJson(ctx.req, 2 * 1024 * 1024);
    const name = String(b.name || '').trim().slice(0, 120);
    const key = 'x-' + slug(b.key || name);
    if (!name || key === 'x-') fail(400, 'missing_fields');
    const rows = parseCsv(String(b.csv || '')).filter((x) => x.code && (x.text || x.description || x.standard));
    if (!rows.length) fail(400, 'no_standards');
    if (rows.length > MAX_IMPORT) fail(400, 'too_many_standards');
    const seen = new Set();
    ctx.db.tx(() => {
      ctx.db.run('DELETE FROM custom_standards WHERE school_id = ? AND framework = ?', u.school_id, key);
      rows.forEach((x, i) => {
        const code = String(x.code).trim().slice(0, 40);
        if (seen.has(code)) return;
        seen.add(code);
        ctx.db.run('INSERT INTO custom_standards(school_id, framework, framework_name, code, strand, band, text, position) VALUES (?,?,?,?,?,?,?,?)',
          u.school_id, key, name, code, String(x.strand || x.area || '').slice(0, 120), String(x.band || x.level || x.grade || '').slice(0, 60),
          String(x.text || x.description || x.standard).slice(0, 1000), i);
      });
    });
    return { key, count: seen.size };
  });
  r.del('/api/admin/standards/import/:key', (ctx) => {
    const u = requireAdminTotp(ctx);
    const n = ctx.db.run('DELETE FROM custom_standards WHERE school_id = ? AND framework = ?', u.school_id, String(ctx.params.key)).changes;
    if (!n) fail(404, 'not_found');
    return { ok: true };
  });

  // ---- Marking one task -------------------------------------------------------------------
  r.get('/api/assignments/:id/marks', (ctx) => {
    const a = requireTask(ctx);
    const stds = linked(ctx.db, a.id);
    const pupils = targetsOf(ctx.db, a).map((p) => {
      const post = ctx.db.get('SELECT id, status FROM posts WHERE assignment_id = ? AND pupil_id = ? ORDER BY id DESC LIMIT 1', a.id, p.id);
      const marks = Object.fromEntries(ctx.db.all('SELECT standard, level FROM standard_marks WHERE assignment_id = ? AND pupil_id = ?', a.id, p.id).map((m) => [m.standard, m.level]));
      return { id: p.id, name: pupilName(p), avatar: p.avatar, work: post?.status || null, postId: post?.id || null, marks };
    });
    return { task: { id: a.id, classId: a.class_id, title: a.title, dueDate: a.due_date }, standards: stds.map((k) => standardInfo(ctx.db, a.school_id, k)), pupils, bands: BANDS, strands: STRANDS };
  });
  // { marks: [{ pupilId, standard, level }] } – level 0–3, or null to clear.
  r.put('/api/assignments/:id/marks', async (ctx) => {
    const a = requireTask(ctx);
    const b = await readJson(ctx.req);
    const stds = new Set(linked(ctx.db, a.id));
    const pupils = new Set(targetsOf(ctx.db, a).map((p) => p.id));
    const list = Array.isArray(b.marks) ? b.marks.slice(0, 2000) : [b];
    let saved = 0;
    ctx.db.tx(() => {
      for (const m of list) {
        const pid = Number(m.pupilId), std = String(m.standard || '');
        if (!pupils.has(pid) || !stds.has(std)) fail(400, 'bad_mark');
        if (m.level === null || m.level === undefined || m.level === '') {
          ctx.db.run('DELETE FROM standard_marks WHERE pupil_id = ? AND assignment_id = ? AND standard = ?', pid, a.id, std);
        } else {
          const level = Number(m.level);
          if (![0, 1, 2, 3].includes(level)) fail(400, 'bad_mark');
          const ex = ctx.db.get('SELECT id FROM standard_marks WHERE pupil_id = ? AND assignment_id = ? AND standard = ?', pid, a.id, std);
          if (ex) ctx.db.run("UPDATE standard_marks SET level = ?, marked_by = ?, task_title = ?, marked_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?", level, ctx.user.id, a.title, ex.id);
          else ctx.db.run('INSERT INTO standard_marks(school_id, pupil_id, assignment_id, task_title, standard, level, marked_by) VALUES (?,?,?,?,?,?,?)', a.school_id, pid, a.id, a.title, std, level, ctx.user.id);
        }
        saved++;
      }
    });
    return { saved };
  });

  // ---- Per-pupil summaries shared by the mark book and the report -------------------------
  function quizSummary(db, pupilId, classIds) {
    const rows = db.all(`SELECT q.id, q.title, MAX(a.score * 1.0 / MAX(a.max, 1)) AS best, COUNT(a.id) AS n FROM quizzes q JOIN quiz_attempts a ON a.quiz_id = q.id
      WHERE a.pupil_id = ? AND q.class_id IN ${inList(classIds)} GROUP BY q.id ORDER BY q.id`, pupilId, ...classIds);
    return rows.map((x) => ({ id: x.id, title: x.title, best: Math.round(x.best * 100), attempts: x.n }));
  }
  function spellingSummary(db, pupilId, classIds) {
    return db.all(`SELECT l.id, l.title, l.week_of FROM spelling_lists l WHERE l.class_id IN ${inList(classIds)} AND EXISTS (SELECT 1 FROM spelling_attempts a WHERE a.list_id = l.id AND a.pupil_id = ?) ORDER BY COALESCE(l.week_of, l.created_at)`, ...classIds, pupilId)
      .map((l) => {
        const best = db.get("SELECT score, max FROM spelling_attempts WHERE list_id = ? AND pupil_id = ? AND mode = 'test' ORDER BY score * 1.0 / MAX(max, 1) DESC LIMIT 1", l.id, pupilId);
        return { id: l.id, title: l.title, weekOf: l.week_of, best: best ? { score: best.score, max: best.max } : null,
          games: db.get("SELECT COUNT(*) AS n FROM spelling_attempts WHERE list_id = ? AND pupil_id = ? AND mode != 'test'", l.id, pupilId).n };
      });
  }
  const avg = (xs) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
  const practiceOf = (db, pupilId) => Object.fromEntries(db.all('SELECT app, summary, updated_at FROM practice_progress WHERE pupil_id = ?', pupilId)
    .filter((p) => app.practiceApps?.has(p.app)).map((p) => [p.app, { summary: JSON.parse(p.summary || '{}'), updatedAt: p.updated_at }]));

  // ---- Class mark book ------------------------------------------------------------------
  r.get('/api/markbook/:classId', (ctx) => {
    requireStaff(ctx);
    const c = requireClass(ctx, ctx.params.classId);
    const tasks = tasksOf(ctx.db, c.id).map((a) => ({ id: a.id, title: a.title, dueDate: a.due_date, createdAt: a.created_at, standards: linked(ctx.db, a.id),
      pupilIds: ctx.db.all('SELECT pupil_id FROM assignment_pupils WHERE assignment_id = ?', a.id).map((x) => x.pupil_id) }));
    const taskIds = tasks.map((x) => x.id);
    const keys = new Set(tasks.flatMap((x) => x.standards));
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' ORDER BY u.first_name, u.last_name", c.id).map((p) => {
      const marks = {};
      for (const m of ctx.db.all(`SELECT assignment_id, standard, level FROM standard_marks WHERE pupil_id = ? AND assignment_id IN ${inList(taskIds)}`, p.id, ...taskIds)) {
        (marks[m.assignment_id] ||= {})[m.standard] = m.level;
      }
      const work = Object.fromEntries(ctx.db.all(`SELECT assignment_id, status FROM posts WHERE pupil_id = ? AND assignment_id IN ${inList(taskIds)} ORDER BY id`, p.id, ...taskIds).map((x) => [x.assignment_id, x.status]));
      const quizzes = quizSummary(ctx.db, p.id, [c.id]);
      const spelling = spellingSummary(ctx.db, p.id, [c.id]).filter((s) => s.best);
      return {
        id: p.id, name: pupilName(p), avatar: p.avatar, marks, work,
        quizzes: { count: quizzes.length, average: avg(quizzes.map((q) => q.best)) },
        spelling: { count: spelling.length, average: avg(spelling.map((s) => Math.round((s.best.score / Math.max(1, s.best.max)) * 100))) },
        times: timesSummary(ctx.db, p.id), practice: practiceOf(ctx.db, p.id),
      };
    });
    return { class: { id: c.id, name: c.name }, tasks, standards: Object.fromEntries([...keys].map((k) => [k, standardInfo(ctx.db, c.school_id, k)])), pupils, apps: appsOut(), bands: BANDS, strands: STRANDS };
  });

  // ---- Report notes for one pupil ------------------------------------------------------
  r.get('/api/report/:pupilId', (ctx) => {
    requireStaff(ctx);
    const p = requirePupilAccess(ctx, ctx.params.pupilId);
    const classIds = pupilClassIds(ctx.db, p.id).filter((id) => accessibleClass(ctx.db, ctx.user, id));
    const classes = ctx.db.all(`SELECT id, name FROM classes WHERE id IN ${inList(classIds)}`, ...classIds);
    const marks = ctx.db.all('SELECT m.*, a.class_id FROM standard_marks m LEFT JOIN assignments a ON a.id = m.assignment_id WHERE m.pupil_id = ? ORDER BY m.marked_at', p.id)
      .filter((m) => m.class_id === null || classIds.includes(m.class_id));
    const byStd = new Map();
    for (const m of marks) {
      if (!byStd.has(m.standard)) byStd.set(m.standard, { ...standardInfo(ctx.db, p.school_id, m.standard), evidence: [] });
      byStd.get(m.standard).evidence.push({ taskId: m.assignment_id, title: m.task_title, level: m.level, at: m.marked_at });
    }
    const standards = [...byStd.values()].map((s) => ({ ...s, latest: s.evidence[s.evidence.length - 1] }));
    const tasks = ctx.db.all(`SELECT a.id, a.title, a.due_date, (SELECT status FROM posts WHERE assignment_id = a.id AND pupil_id = ? ORDER BY id DESC LIMIT 1) AS work
      FROM assignments a WHERE a.class_id IN ${inList(classIds)} ORDER BY COALESCE(a.due_date, substr(a.created_at, 1, 10))`, p.id, ...classIds);
    const practice = practiceOf(ctx.db, p.id);
    return {
      pupil: { id: p.id, name: pupilName(p), firstName: p.first_name, avatar: p.avatar }, classes, standards,
      tasks: tasks.map((x) => ({ id: x.id, title: x.title, dueDate: x.due_date, work: x.work })),
      quizzes: quizSummary(ctx.db, p.id, classIds), spelling: spellingSummary(ctx.db, p.id, classIds), times: timesSummary(ctx.db, p.id),
      practice: appsOut().filter((a) => practice[a.id]).map((a) => ({ ...a, ...practice[a.id] })), bands: BANDS, strands: STRANDS,
    };
  });
}
