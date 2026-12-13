// Exporting teacher assessment for the school's MIS (for example iSAMS) or for analysis.
// Teachers export their own classes; admins any class. Choose classes, frameworks and
// areas (subjects), tasks, pupils, dates, and which results to include.
//
// The iSAMS layout is one row per pupil with the iSAMS SchoolID first, as needed by
// iSAMS Tracking → External data → Import External Data (Excel spreadsheet), where the
// columns are then mapped to tracking fields. Every export is written to the activity log.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireStaff, requireClass, staffClassIds } from '../perms.js';
import { standardInfo, timesSummary } from './standards.js';
import { BUILTIN_FRAMEWORKS, STRANDS, BANDS } from '../standards/builtin.js';
import { buildXlsx, buildCsv } from '../xlsx.js';
import { RANKS } from './times.js';

const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const LEVEL_WORDS = {
  en: ['Not yet', 'Working towards', 'Met', 'Exceeding'], fr: ['Pas encore', 'En progrès', 'Atteint', 'Dépassé'],
  de: ['Noch nicht', 'Auf dem Weg', 'Erreicht', 'Übertroffen'], lb: ['Nach net', 'Um Wee', 'Erreecht', 'Iwwertraff'],
};
const LEVEL_SHORT = { en: ['NY', 'WT', 'M', 'E'], fr: ['PE', 'EP', 'A', 'D'], de: ['NN', 'AW', 'E', 'Ü'], lb: ['NN', 'UW', 'E', 'I'] };
const HEAD = {
  en: { schoolId: 'School ID', surname: 'Surname', forename: 'Forename', cls: 'Class', year: 'Year', quizzes: 'Quizzes average %', spelling: 'Spelling tests average %', speed: 'Times tables best speed', rank: 'Times tables rank', secure: 'Times tables known well', framework: 'Framework', area: 'Area', code: 'Code', standard: 'Standard', task: 'Task', level: 'Level', date: 'Date', band: 'Level or year', key: 'Key', scale: 'Scale' },
  fr: { schoolId: 'School ID', surname: 'Surname', forename: 'Forename', cls: 'Classe', year: 'Année', quizzes: 'Quiz moyenne %', spelling: 'Tests d’orthographe moyenne %', speed: 'Tables : meilleure vitesse', rank: 'Tables : rang', secure: 'Tables bien connues', framework: 'Référentiel', area: 'Domaine', code: 'Code', standard: 'Objectif', task: 'Tâche', level: 'Niveau', date: 'Date', band: 'Niveau ou année', key: 'Légende', scale: 'Échelle' },
  de: { schoolId: 'School ID', surname: 'Surname', forename: 'Forename', cls: 'Klasse', year: 'Jahrgang', quizzes: 'Quiz Durchschnitt %', spelling: 'Rechtschreibtests Durchschnitt %', speed: 'Einmaleins Bestgeschwindigkeit', rank: 'Einmaleins Rang', secure: 'Gut gekonnte Reihen', framework: 'Rahmen', area: 'Bereich', code: 'Code', standard: 'Standard', task: 'Aufgabe', level: 'Stufe', date: 'Datum', band: 'Stufe oder Jahrgang', key: 'Legende', scale: 'Skala' },
  lb: { schoolId: 'School ID', surname: 'Surname', forename: 'Forename', cls: 'Klass', year: 'Joergang', quizzes: 'Quizzen Duerchschnëtt %', spelling: 'Rechtschreiwtester Duerchschnëtt %', speed: 'Eemol-Eens bescht Vitess', rank: 'Eemol-Eens Rang', secure: 'Gutt gekonnt Tabellen', framework: 'Referenz', area: 'Beräich', code: 'Code', standard: 'Standard', task: 'Aufgab', level: 'Niveau', date: 'Datum', band: 'Niveau oder Joergang', key: 'Legend', scale: 'Skala' },
};
const RANK_NAMES = { en: ['Egg', 'Chick', 'Chicken', 'Hen', 'Rooster', 'Golden hen'], fr: ['Œuf', 'Poussin', 'Poulette', 'Poule', 'Coq', 'Poule d’or'], de: ['Ei', 'Küken', 'Hühnchen', 'Henne', 'Hahn', 'Goldene Henne'], lb: ['Ee', 'Kichelchen', 'Hingchen', 'Hong', 'Hunn', 'Gëlle Hong'] };
const txt = (v, lang) => (v && typeof v === 'object' ? v[lang] || v.en || '' : v || '');

export function register(r, app) {
  const myClasses = (ctx) => {
    const ids = staffClassIds(ctx.db, ctx.user);
    return ctx.db.all(`SELECT id, name, year_group, ext_id FROM classes WHERE id IN ${inList(ids)} ORDER BY name`, ...ids);
  };
  const fwName = (db, school, key, lang) => txt(BUILTIN_FRAMEWORKS.find((f) => f.key === key)?.name, lang)
    || db.get('SELECT framework_name FROM custom_standards WHERE school_id = ? AND framework = ? LIMIT 1', school, key)?.framework_name || key;
  const strandName = (s, lang) => txt(STRANDS[s], lang) || s;

  // What can be chosen for the given classes.
  r.get('/api/export/options', (ctx) => {
    const u = requireStaff(ctx);
    const lang = ctx.user.lang || 'en';
    const classes = myClasses(ctx);
    const chosen = String(ctx.query.classIds || '').split(',').map(Number).filter((id) => classes.some((c) => c.id === id));
    const tasks = ctx.db.all(`SELECT id, class_id, title, due_date, created_at FROM assignments WHERE class_id IN ${inList(chosen)} ORDER BY class_id, COALESCE(due_date, substr(created_at, 1, 10))`, ...chosen)
      .map((a) => ({ id: a.id, classId: a.class_id, title: a.title, dueDate: a.due_date, standards: ctx.db.all('SELECT standard FROM assignment_standards WHERE assignment_id = ? ORDER BY position', a.id).map((x) => x.standard) }))
      .filter((a) => a.standards.length);
    const fw = new Map();
    for (const k of new Set(tasks.flatMap((a) => a.standards))) {
      const s = standardInfo(ctx.db, u.school_id, k);
      if (!fw.has(s.framework)) fw.set(s.framework, { key: s.framework, name: fwName(ctx.db, u.school_id, s.framework, lang), strands: new Map() });
      fw.get(s.framework).strands.set(s.strand, { key: `${s.framework}|${s.strand}`, name: strandName(s.strand, lang) || '—' });
    }
    const pupils = ctx.db.all(`SELECT DISTINCT u.id, u.first_name, u.last_name, u.ext_id FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id IN ${inList(chosen)} AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.last_name, u.first_name`, ...chosen);
    return {
      classes: classes.map((c) => ({ id: c.id, name: c.name, yearGroup: c.year_group, pupils: ctx.db.get("SELECT COUNT(*) AS n FROM class_pupils cp JOIN users u ON u.id = cp.pupil_id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0", c.id).n })),
      tasks, frameworks: [...fw.values()].map((f) => ({ ...f, strands: [...f.strands.values()] })),
      pupils: pupils.map((p) => ({ id: p.id, name: `${p.first_name} ${p.last_name}`.trim(), schoolId: !!p.ext_id })),
      apps: [...(app.practiceApps?.values() || [])].map((a) => ({ id: a.id, name: a.name })),
    };
  });

  r.post('/api/export/marks', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const lang = ['en', 'fr', 'de', 'lb'].includes(b.lang) ? b.lang : u.lang || 'en';
    const H = HEAD[lang];
    const classes = [...new Set((Array.isArray(b.classIds) ? b.classIds : []).map(Number))].slice(0, 100).map((id) => requireClass(ctx, id));
    if (!classes.length) fail(400, 'no_classes');
    const inc = { standards: true, quizzes: false, spelling: false, times: false, practice: false, ...(b.include || {}) };
    const frameworks = Array.isArray(b.frameworks) ? b.frameworks.map(String) : [];
    const strands = Array.isArray(b.strands) ? b.strands.map(String) : [];
    const taskIds = Array.isArray(b.taskIds) && b.taskIds.length ? new Set(b.taskIds.map(Number)) : null;
    const pupilIds = Array.isArray(b.pupilIds) && b.pupilIds.length ? new Set(b.pupilIds.map(Number)) : null;
    const from = DATE.test(b.from || '') ? b.from : null, to = DATE.test(b.to || '') ? b.to + 'T23:59:59.999Z' : null;
    const columns = b.columns === 'task' ? 'task' : 'standard';
    const values = ['words', 'short', 'number', 'number1'].includes(b.values) ? b.values : 'words';
    const layout = b.layout === 'long' ? 'long' : 'wide';
    const perClass = b.sheets === 'perClass';
    const headers = b.headers === 'codeText' ? 'codeText' : 'code';
    const format = ['xlsx', 'csv', 'preview'].includes(b.format) ? b.format : 'xlsx';
    const val = (lv) => (lv === undefined || lv === null ? '' : values === 'number' ? lv : values === 'number1' ? lv + 1 : values === 'short' ? LEVEL_SHORT[lang][lv] : LEVEL_WORDS[lang][lv]);

    const info = new Map();
    const stdInfo = (k) => { if (!info.has(k)) info.set(k, standardInfo(ctx.db, u.school_id, k)); return info.get(k); };
    const stdOk = (k) => { const s = stdInfo(k); return (!frameworks.length || frameworks.includes(s.framework)) && (!strands.length || strands.includes(`${s.framework}|${s.strand}`)); };
    const dateOk = (iso) => (!from || iso >= from) && (!to || iso <= to);
    const appsList = [...(app.practiceApps?.values() || [])];

    // Groups: one per class (one sheet each), or all classes together.
    const groups = perClass ? classes.map((c) => ({ name: c.name, classes: [c] })) : [{ name: classes.length === 1 ? classes[0].name : 'Assessment', classes }];
    const sheets = [];
    const keyRows = new Map();
    let pupilsOut = 0, missingIds = 0, marksOut = 0;
    for (const g of groups) {
      const cids = g.classes.map((c) => c.id);
      const tasks = ctx.db.all(`SELECT * FROM assignments WHERE class_id IN ${inList(cids)} ORDER BY COALESCE(due_date, substr(created_at, 1, 10)), id`, ...cids)
        .filter((a) => !taskIds || taskIds.has(a.id))
        .map((a) => ({ ...a, stds: ctx.db.all('SELECT standard FROM assignment_standards WHERE assignment_id = ? ORDER BY position', a.id).map((x) => x.standard).filter(stdOk) }))
        .filter((a) => a.stds.length);
      const pupils = ctx.db.all(`SELECT u.*, GROUP_CONCAT(c.name, ', ') AS class_names, MIN(c.year_group) AS cy FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id JOIN classes c ON c.id = cp.class_id
        WHERE cp.class_id IN ${inList(cids)} AND u.status = 'active' AND u.is_sample = 0 GROUP BY u.id ORDER BY u.last_name, u.first_name`, ...cids).filter((p) => !pupilIds || pupilIds.has(p.id));
      const tIds = tasks.map((a) => a.id);
      const marks = inc.standards ? ctx.db.all(`SELECT * FROM standard_marks WHERE assignment_id IN ${inList(tIds)} ORDER BY marked_at`, ...tIds).filter((m) => dateOk(m.marked_at) && stdOk(m.standard)) : [];
      const byPupil = new Map();
      for (const m of marks) { if (!byPupil.has(m.pupil_id)) byPupil.set(m.pupil_id, []); byPupil.get(m.pupil_id).push(m); }
      const taskById = new Map(tasks.map((a) => [a.id, a]));
      // Standard columns, ordered by framework then code.
      const stdKeys = [...new Set(tasks.flatMap((a) => a.stds))].sort((x, y) => { const a = stdInfo(x), c = stdInfo(y); return a.framework.localeCompare(c.framework) || a.code.localeCompare(c.code, undefined, { numeric: true }); });
      for (const k of stdKeys) keyRows.set(k, stdInfo(k));
      const label = (k) => { const s = stdInfo(k); return headers === 'codeText' && !s.missing ? `${s.code} ${txt(s.text, lang)}` : s.code; };
      const taskCols = tasks.flatMap((a) => a.stds.map((k) => ({ a, k })));
      const id = (p) => [p.ext_id || '', p.last_name, p.first_name, p.class_names, p.year_group || p.cy || ''];

      const scoreCols = [];
      if (inc.quizzes) scoreCols.push([H.quizzes, (p) => {
        const rows = ctx.db.all(`SELECT q.id, MAX(a.score * 1.0 / MAX(a.max, 1)) AS best FROM quizzes q JOIN quiz_attempts a ON a.quiz_id = q.id WHERE a.pupil_id = ? AND q.class_id IN ${inList(cids)}
          ${from ? 'AND a.created_at >= ?' : ''} ${to ? 'AND a.created_at <= ?' : ''} GROUP BY q.id`, p.id, ...cids, ...(from ? [from] : []), ...(to ? [to] : []));
        return rows.length ? Math.round((rows.reduce((s, x) => s + x.best, 0) / rows.length) * 100) : '';
      }]);
      if (inc.spelling) scoreCols.push([H.spelling, (p) => {
        const rows = ctx.db.all(`SELECT l.id, MAX(a.score * 1.0 / MAX(a.max, 1)) AS best FROM spelling_lists l JOIN spelling_attempts a ON a.list_id = l.id WHERE a.pupil_id = ? AND a.mode = 'test' AND l.class_id IN ${inList(cids)}
          ${from ? 'AND a.created_at >= ?' : ''} ${to ? 'AND a.created_at <= ?' : ''} GROUP BY l.id`, p.id, ...cids, ...(from ? [from] : []), ...(to ? [to] : []));
        return rows.length ? Math.round((rows.reduce((s, x) => s + x.best, 0) / rows.length) * 100) : '';
      }]);
      if (inc.times) {
        const ts = new Map();
        const tsOf = (p) => { if (!ts.has(p.id)) ts.set(p.id, timesSummary(ctx.db, p.id)); return ts.get(p.id); };
        scoreCols.push([H.speed, (p) => tsOf(p)?.bestRate ?? ''], [H.rank, (p) => { const x = tsOf(p); return x ? RANK_NAMES[lang][RANKS.findIndex((rk) => rk[0] === x.rank)] : ''; }], [H.secure, (p) => tsOf(p)?.secure?.join(' ') ?? '']);
      }
      if (inc.practice) {
        for (const a of appsList) for (const k of Object.keys(a.summaryLabels || {})) {
          scoreCols.push([`${txt(a.name, lang)}: ${txt(a.summaryLabels[k], lang)}`, (p) => {
            const row = ctx.db.get('SELECT summary FROM practice_progress WHERE pupil_id = ? AND app = ?', p.id, a.id);
            const v = row ? JSON.parse(row.summary || '{}')[k] : undefined;
            return v === undefined ? '' : v;
          }]);
        }
      }

      let rows;
      if (layout === 'wide') {
        const head = [H.schoolId, H.surname, H.forename, H.cls, H.year,
          ...(inc.standards ? (columns === 'standard' ? stdKeys.map(label) : taskCols.map(({ a, k }) => `${a.title} – ${label(k)}`)) : []), ...scoreCols.map((c) => c[0])];
        rows = [head, ...pupils.map((p) => {
          const pm = byPupil.get(p.id) || [];
          const cells = !inc.standards ? [] : columns === 'standard'
            ? stdKeys.map((k) => { const last = pm.filter((m) => m.standard === k).pop(); return last ? val(last.level) : ''; })
            : taskCols.map(({ a, k }) => { const m = pm.find((x) => x.assignment_id === a.id && x.standard === k); return m ? val(m.level) : ''; });
          marksOut += cells.filter((c) => c !== '').length;
          return [...id(p), ...cells, ...scoreCols.map((c) => c[1](p))];
        })];
      } else {
        rows = [[H.schoolId, H.surname, H.forename, H.cls, H.framework, H.area, H.code, H.standard, H.task, H.level, H.date]];
        for (const p of pupils) {
          for (const m of byPupil.get(p.id) || []) {
            const s = stdInfo(m.standard);
            rows.push([p.ext_id || '', p.last_name, p.first_name, p.class_names, fwName(ctx.db, u.school_id, s.framework, lang), strandName(s.strand, lang), s.code, txt(s.text, lang), taskById.get(m.assignment_id)?.title || m.task_title, val(m.level), m.marked_at.slice(0, 10)]);
            marksOut++;
          }
          for (const [name, fn] of scoreCols) { const v = fn(p); if (v !== '') rows.push([p.ext_id || '', p.last_name, p.first_name, p.class_names, '', '', '', name, '', v, '']); }
        }
      }
      pupilsOut += pupils.length;
      missingIds += pupils.filter((p) => !p.ext_id).length;
      sheets.push({ name: g.name, rows });
    }

    if (format === 'preview') {
      return { sheets: sheets.map((s) => ({ name: s.name, columns: s.rows[0]?.length || 0, rows: s.rows.length - 1, sample: s.rows.slice(0, 11) })), pupils: pupilsOut, marks: marksOut, missingSchoolIds: missingIds };
    }
    app.audit(ctx, 'export_marks', `${format}: ${classes.length} classes, ${pupilsOut} pupil rows`);
    const stamp = new Date().toISOString().slice(0, 10);
    const base = `nestbox-assessment-${classes.length === 1 ? classes[0].name.replace(/[^\w-]+/g, '-') : classes.length + '-classes'}-${stamp}`;
    let buf, mime, name;
    if (format === 'csv') {
      buf = buildCsv(sheets.flatMap((s, i) => (i ? s.rows.slice(1) : s.rows)));
      mime = 'text/csv; charset=utf-8'; name = base + '.csv';
    } else {
      const scale = [[H.scale, ...LEVEL_WORDS[lang]], ['', ...[0, 1, 2, 3].map((v) => String(val(v)))]];
      const key = [[H.code, H.framework, H.area, H.band, H.standard], ...[...keyRows.values()].map((s) => [s.code, fwName(ctx.db, u.school_id, s.framework, lang), strandName(s.strand, lang), txt(BANDS[s.band], lang) || s.band, txt(s.text, lang)]), [], ...scale];
      buf = buildXlsx([...sheets, ...(inc.standards && keyRows.size ? [{ name: H.key, rows: key }] : [])]);
      mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; name = base + '.xlsx';
    }
    ctx.res.writeHead(200, { 'Content-Type': mime, 'Content-Disposition': `attachment; filename="${name.replace(/[^\w.\-]/g, '_')}"`, 'Content-Length': buf.length, 'Cache-Control': 'no-store' });
    ctx.res.end(buf);
    return undefined;
  });
}
