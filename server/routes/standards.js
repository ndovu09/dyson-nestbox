// Curriculum standards, the class mark book and report notes.
// Teachers link standards to tasks and mark each pupil on a 4-step scale:
// 0 not yet · 1 working towards · 2 met · 3 exceeding. The mark book brings these together
// with quizzes, spelling, times tables and the practice apps, for writing reports.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { localDay } from './work.js';
import { fail, readJson } from '../http.js';
import { requireStaff, requireAdmin, requireClass, accessibleClass, pupilClassIds, requirePupilAccess, pupilName } from '../perms.js';
import { parseCsv } from '../roster/sources.js';
import { BUILTIN_FRAMEWORKS, BUILTIN_BY_KEY, BANDS, STRANDS } from '../standards/builtin.js';
import { countryCode } from '../countries.js';
import { masteryLevels, rankFor } from './times.js';
import { readingSeries } from './reading.js';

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
export function schoolFrameworks(db, school, cfg = null) {
  let off = [];
  try { off = JSON.parse(school.standards_off || '[]'); } catch {}
  const custom = new Map();
  for (const r of db.all('SELECT * FROM custom_standards WHERE school_id = ? ORDER BY framework, position, id', school.id)) {
    if (!custom.has(r.framework)) custom.set(r.framework, { key: r.framework, builtin: false, name: r.framework_name, source: '', licence: '', standards: [] });
    custom.get(r.framework).standards.push({ key: `${r.framework}:${r.code}`, framework: r.framework, code: r.code, band: r.band, strand: r.strand, text: r.text });
  }
  // 1.44.0: a framework for one country is on by default only there; "+key" in the list switches it on elsewhere
  const country = countryCode(cfg, school);
  return [...BUILTIN_FRAMEWORKS, ...custom.values()].map((f) => ({ ...f, enabled: !off.includes(f.key) && (!f.country || f.country === country || off.includes('+' + f.key)) }));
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
    return db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", a.class_id)
      .filter((p) => !t.length || t.includes(p.id));
  };
  const requireTask = (ctx) => {
    const u = requireStaff(ctx);
    const a = ctx.db.get('SELECT * FROM assignments WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!a || !accessibleClass(ctx.db, u, a.class_id)) fail(404, 'not_found');
    return a;
  };
  const appsOut = () => [...(app.practiceApps?.values() || [])].map((a) => ({ id: a.id, name: a.name, icon: a.icon, iconUrl: a.iconImage ? `/apps/${a.id}/${a.iconImage}` : null, summaryLabels: a.summaryLabels || {}, markbook: a.markbook || null }));

  // ---- Frameworks ---------------------------------------------------------------------
  r.get('/api/standards', (ctx) => {
    requireStaff(ctx);
    const fws = schoolFrameworks(ctx.db, ctx.school, app.cfg).filter((f) => f.enabled);
    return { frameworks: fws, bands: BANDS, strands: STRANDS };
  });
  r.get('/api/admin/standards', (ctx) => {
    requireAdminTotp(ctx);
    return { frameworks: schoolFrameworks(ctx.db, ctx.school, app.cfg).map(({ standards, ...f }) => ({ ...f, count: standards.length })) };
  });
  r.put('/api/admin/standards/enabled', async (ctx) => {
    const u = requireAdminTotp(ctx);
    const b = await readJson(ctx.req);
    const all = schoolFrameworks(ctx.db, ctx.school, app.cfg);
    const known = new Set(all.map((f) => f.key));
    const off = [...new Set((Array.isArray(b.off) ? b.off : []).map(String))].filter((k) => known.has(k));
    // 1.44.0: a framework for another country that the admin keeps on is stored as "+key"
    const country = countryCode(app.cfg, ctx.school);
    const on = all.filter((f) => f.country && f.country !== country && !off.includes(f.key)).map((f) => '+' + f.key);
    ctx.db.run('UPDATE schools SET standards_off = ? WHERE id = ?', JSON.stringify([...off, ...on]), u.school_id);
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
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", c.id).map((p) => {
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
        vocab: app.vocabFor ? app.vocabFor(ctx.db, p.id, [c.id]) : null, // 1.11.0
        books: app.booksFor ? app.booksFor(ctx.db, p.id, [c.id]) : null, // 1.19.0: reading books
        phonics: app.phonicsFor ? app.phonicsFor(ctx.db, p.id) : null, // 1.23.0
      };
    });
    return { class: { id: c.id, name: c.name }, tasks, standards: Object.fromEntries([...keys].map((k) => [k, standardInfo(ctx.db, c.school_id, k)])), pupils, apps: appsOut(), bands: BANDS, strands: STRANDS,
      vocabStandards: vocabStandardsOf(ctx.db, c) };
  });
  // Which curriculum standard each vocabulary skill counts as evidence for (class settings, 1.11.0).
  const vocabStandardsOf = (db, c) => Object.fromEntries(Object.entries(app.vocabSettings ? app.vocabSettings(db, c.id).standards : {}).map(([s, k]) => [s, standardInfo(db, c.school_id, k)]));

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
    // Evidence (1.0.0): the pupil's approved work for each marked task, starred work first.
    const workFor = (taskId) => (taskId ? ctx.db.all("SELECT id, kind, body, starred FROM posts WHERE pupil_id = ? AND assignment_id = ? AND status = 'approved' ORDER BY starred DESC, id DESC LIMIT 3", p.id, taskId).map(workRef) : []);
    const workRef = (w) => {
      const img = ctx.db.get("SELECT f.id FROM post_files pf JOIN files f ON f.id = pf.file_id WHERE pf.post_id = ? AND f.mime LIKE 'image/%' ORDER BY pf.position LIMIT 1", w.id);
      return { postId: w.id, kind: w.kind, starred: !!w.starred, thumb: img ? `/files/${img.id}` : null, text: img ? '' : String(w.body || '').slice(0, 140) };
    };
    for (const s of byStd.values()) for (const e of s.evidence) e.work = workFor(e.taskId);
    const standards = [...byStd.values()].map((s) => ({ ...s, latest: s.evidence[s.evidence.length - 1] }));
    const proud = ctx.db.all("SELECT p.id, p.kind, p.body, p.starred, a.title AS task, p.created_at FROM posts p LEFT JOIN assignments a ON a.id = p.assignment_id WHERE p.pupil_id = ? AND p.status = 'approved' AND p.starred = 1 ORDER BY p.starred_at DESC LIMIT 30", p.id)
      .map((w) => ({ ...workRef(w), task: w.task, at: w.created_at }));
    const tasks = ctx.db.all(`SELECT a.id, a.title, a.due_date, (SELECT status FROM posts WHERE assignment_id = a.id AND pupil_id = ? ORDER BY id DESC LIMIT 1) AS work
      FROM assignments a WHERE a.class_id IN ${inList(classIds)} AND (a.available_from IS NULL OR a.available_from <= ?) ORDER BY COALESCE(a.due_date, substr(a.created_at, 1, 10))`, p.id, ...classIds, localDay());
    const practice = practiceOf(ctx.db, p.id);
    return {
      pupil: { id: p.id, name: pupilName(p), firstName: p.first_name, avatar: p.avatar }, classes, standards,
      tasks: tasks.map((x) => ({ id: x.id, title: x.title, dueDate: x.due_date, work: x.work })),
      quizzes: quizSummary(ctx.db, p.id, classIds), spelling: spellingSummary(ctx.db, p.id, classIds), times: timesSummary(ctx.db, p.id),
      practice: appsOut().filter((a) => practice[a.id]).map((a) => ({ ...a, ...practice[a.id] })), bands: BANDS, strands: STRANDS,
      proud, reading: readingSeries(ctx.db, p.id), books: app.booksFor ? app.booksFor(ctx.db, p.id, classIds) : null, phonics: app.phonicsFor ? app.phonicsFor(ctx.db, p.id) : null,
      vocab: app.vocabFor ? { ...app.vocabFor(ctx.db, p.id, classIds), standards: classes[0] ? vocabStandardsOf(ctx.db, ctx.db.get('SELECT * FROM classes WHERE id = ?', classes[0].id)) : {} } : null,
    };
  });

  // ---- Competence overview for school leaders (1.0.0) ----------------------------------------
  // For each standard and class: how many pupils' latest mark is at each level. Counts only –
  // no names – so leaders can see where a cycle needs support without watching individuals.
  r.get('/api/admin/competences', (ctx) => {
    const u = requireAdminTotp(ctx);
    const fws = schoolFrameworks(ctx.db, ctx.school, app.cfg).filter((f) => f.enabled);
    const fw = fws.find((f) => f.key === ctx.query.framework) || fws.find((f) => f.key === 'lu-pe26') || fws[0];
    const classes = ctx.db.all('SELECT id, name, year_group FROM classes WHERE school_id = ? AND archived = 0 ORDER BY name', u.school_id);
    if (!fw) return { frameworks: [], classes, rows: [] };
    const keys = new Set(fw.standards.map((x) => x.key));
    const latest = ctx.db.all(`SELECT m.pupil_id, m.standard, m.level, cp.class_id FROM standard_marks m
      JOIN users u ON u.id = m.pupil_id AND u.status = 'active' AND u.is_sample = 0
      JOIN class_pupils cp ON cp.pupil_id = m.pupil_id
      WHERE m.school_id = ? AND m.standard LIKE ? AND m.id = (SELECT m2.id FROM standard_marks m2 WHERE m2.pupil_id = m.pupil_id AND m2.standard = m.standard ORDER BY m2.marked_at DESC, m2.id DESC LIMIT 1)`,
    u.school_id, fw.key + ':%').filter((x) => keys.has(x.standard));
    const sizes = Object.fromEntries(classes.map((c) => [c.id, ctx.db.get("SELECT COUNT(*) AS n FROM class_pupils cp JOIN users u ON u.id = cp.pupil_id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0", c.id).n]));
    const table = new Map();
    for (const m of latest) {
      if (!table.has(m.standard)) table.set(m.standard, {});
      const byClass = table.get(m.standard);
      (byClass[m.class_id] ||= [0, 0, 0, 0])[m.level]++;
    }
    const rows = fw.standards.filter((x) => table.has(x.key)).map((x) => ({ key: x.key, code: x.code, band: x.band, strand: x.strand, text: x.text, byClass: table.get(x.key) }));
    return { frameworks: fws.map((f) => ({ key: f.key, name: f.name })), framework: fw.key, classes: classes.map((c) => ({ id: c.id, name: c.name, yearGroup: c.year_group, pupils: sizes[c.id] })), rows, bands: BANDS, strands: STRANDS };
  });
}
