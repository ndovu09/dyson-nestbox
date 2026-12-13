// Export teacher assessment: for iSAMS (Excel, one row per pupil with the iSAMS SchoolID)
// or for analysis (one row per mark). Choose as much or as little as you need.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, state, toast, field, busy, query, errorText, fmtDate } from '../core.js';

const PRESETS = () => ({
  isams: { label: t('For iSAMS'), hint: t('Excel file, one row per pupil, iSAMS SchoolID first, one column per standard with the latest level.'), opts: { format: 'xlsx', layout: 'wide', columns: 'standard', headers: 'code', values: 'words' } },
  tasks: { label: t('Mark book by task'), hint: t('Excel file, one row per pupil, one column for each standard of each task.'), opts: { format: 'xlsx', layout: 'wide', columns: 'task', headers: 'code', values: 'short' } },
  long: { label: t('One row per mark'), hint: t('For filtering and pivot tables: every mark with its task and date.'), opts: { format: 'xlsx', layout: 'long', columns: 'standard', headers: 'code', values: 'words' } },
});

async function download(body) {
  const res = await fetch('/api/export/marks', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Nestbox': '1' }, body: JSON.stringify(body) });
  if (!res.ok) { let e = {}; try { e = await res.json(); } catch {} throw Object.assign(new Error(e.error || 'error'), { code: e.error }); }
  const name = (res.headers.get('content-disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'export';
  const a = h('a', { href: URL.createObjectURL(await res.blob()), download: name });
  document.body.append(a); a.click(); a.remove();
}

export async function exportPage(main) {
  const q0 = query();
  const opts = { ...PRESETS().isams.opts, include: { standards: true, quizzes: false, spelling: false, times: false, practice: false }, lang: state.lang };
  let chosen = new Set(q0.class ? [Number(q0.class)] : []);
  let data = await get(`/api/export/options?classIds=${[...chosen].join(',')}`);
  if (!q0.class && data.classes.length === 1) { chosen = new Set([data.classes[0].id]); data = await get(`/api/export/options?classIds=${data.classes[0].id}`); }
  // Choices: null means "everything"; a Set holds exactly what is ticked.
  const sel = { strands: null, tasks: null, pupils: null };
  const back = q0.class ? `#/class/${q0.class}/markbook` : '#/';

  const classBox = h('div', { class: 'row wrap' });
  const subjBox = h('div', { class: 'stack small-gap' });
  const taskBox = h('div', { class: 'stack small-gap exp-list' });
  const pupilBox = h('div', { class: 'row wrap exp-list' });
  const preview = h('div', { class: 'stack' });
  const counts = h('span', { class: 'small muted' });

  const allStrands = () => data.frameworks.flatMap((f) => f.strands.map((x) => x.key));
  const on = (key, id) => sel[key] === null || sel[key].has(id);
  const setOn = (key, ids, value, all) => {
    if (sel[key] === null) sel[key] = new Set(all);
    for (const id of ids) { if (value) sel[key].add(id); else sel[key].delete(id); }
    if (all.every((id) => sel[key].has(id))) sel[key] = null;
    draw();
  };
  const reload = async () => {
    data = await get(`/api/export/options?classIds=${[...chosen].join(',')}`);
    sel.tasks = null; sel.pupils = null; sel.strands = null;
    draw();
  };
  const chk = (checked, onChange, label, extra) => { const c = h('input', { type: 'checkbox', checked }); c.addEventListener('change', () => onChange(c.checked)); return h('label', { class: 'check exp-check' }, c, ' ', label, extra || null); };
  const allNone = (key, all) => h('span', { class: 'row small' },
    h('button', { class: 'btn ghost tiny', type: 'button', onclick: () => { sel[key] = null; draw(); } }, t('All')),
    h('button', { class: 'btn ghost tiny', type: 'button', onclick: () => { sel[key] = new Set(); draw(); } }, t('None')));

  const draw = () => {
    classBox.replaceChildren(...data.classes.map((c) => h('label', { class: 'chip' + (chosen.has(c.id) ? ' on' : '') },
      h('input', { type: 'checkbox', checked: chosen.has(c.id), onchange: (e) => { if (e.target.checked) chosen.add(c.id); else chosen.delete(c.id); reload(); } }), ' ', c.name, h('span', { class: 'small muted' }, ` (${c.pupils})`))));
    const strandsAll = allStrands();
    subjBox.replaceChildren(...(data.frameworks.length ? [allNone('strands', strandsAll), ...data.frameworks.map((f) => h('div', { class: 'stack small-gap' },
      chk(f.strands.every((x) => on('strands', x.key)), (v) => setOn('strands', f.strands.map((x) => x.key), v, strandsAll), h('strong', null, f.name)),
      h('div', { class: 'row wrap exp-indent' }, f.strands.map((x) => chk(on('strands', x.key), (v) => setOn('strands', [x.key], v, strandsAll), x.name)))))]
      : [h('p', { class: 'muted small' }, chosen.size ? t('No tasks with curriculum standards in these classes yet.') : t('Choose at least one class.'))]));
    const className = (id) => data.classes.find((c) => c.id === id)?.name || '';
    const taskIds = data.tasks.map((x) => x.id), pupilIds = data.pupils.map((x) => x.id);
    taskBox.replaceChildren(...(data.tasks.length ? [allNone('tasks', taskIds),
      ...data.tasks.map((a) => chk(on('tasks', a.id), (v) => setOn('tasks', [a.id], v, taskIds), a.title, h('span', { class: 'small muted' }, ` · ${className(a.classId)}${a.dueDate ? ' · ' + fmtDate(a.dueDate) : ''} · ${t('{n} standards', { n: a.standards.length })}`)))] : []));
    pupilBox.replaceChildren(...(data.pupils.length ? [allNone('pupils', pupilIds),
      ...data.pupils.map((p) => chk(on('pupils', p.id), (v) => setOn('pupils', [p.id], v, pupilIds), p.name, p.schoolId ? null : h('span', { class: 'small warn-text', title: t('No iSAMS SchoolID: match this pupil by hand in iSAMS.') }, ' ⚠')))] : []));
    counts.textContent = t('{c} classes · {p} pupils · {t} tasks with standards', { c: chosen.size, p: data.pupils.filter((p) => on('pupils', p.id)).length, t: data.tasks.filter((a) => on('tasks', a.id)).length });
  };
  const listOf = (key, none) => (sel[key] === null ? [] : sel[key].size ? [...sel[key]] : [none]);

  // Format controls
  const presetRow = h('div', { class: 'row wrap' });
  const presetHint = h('p', { class: 'small muted' });
  const drawPresets = (active) => {
    presetRow.replaceChildren(...Object.entries(PRESETS()).map(([k, p]) => h('button', { class: 'chip' + (k === active ? ' on' : ''), type: 'button', onclick: () => { Object.assign(opts, p.opts); syncControls(); drawPresets(k); } }, p.label)));
    presetHint.textContent = PRESETS()[active]?.hint || '';
  };
  const selCtl = (key, choices) => { const s = h('select', null, choices.map(([v, l]) => h('option', { value: v }, l))); s.addEventListener('change', () => { opts[key] = s.value; drawPresets(null); }); s.dataset.key = key; return s; };
  const ctl = {
    format: selCtl('format', [['xlsx', t('Excel (.xlsx)')], ['csv', t('CSV')]]),
    layout: selCtl('layout', [['wide', t('One row per pupil')], ['long', t('One row per mark')]]),
    columns: selCtl('columns', [['standard', t('One column per standard (latest level)')], ['task', t('One column per task and standard')]]),
    headers: selCtl('headers', [['code', t('Codes only')], ['codeText', t('Codes and wording')]]),
    values: selCtl('values', [['words', t('Words (Met, Exceeding…)')], ['short', t('Short (NY, WT, M, E)')], ['number', t('Numbers 0–3')], ['number1', t('Numbers 1–4')]]),
    lang: selCtl('lang', [['en', 'English'], ['fr', 'Français'], ['de', 'Deutsch'], ['lb', 'Lëtzebuergesch']]),
  };
  const perClass = h('input', { type: 'checkbox' });
  const from = h('input', { type: 'date' }), to = h('input', { type: 'date' });
  const syncControls = () => Object.entries(ctl).forEach(([k, s]) => { s.value = opts[k]; });
  const incBoxes = [['standards', t('Curriculum standards')], ['quizzes', t('Quizzes')], ['spelling', t('Spelling tests')], ['times', t('Times tables')], ['practice', t('Practice apps (typing, Luxembourgish…)')]]
    .map(([k, l]) => chk(opts.include[k], (on) => { opts.include[k] = on; }, l));

  const body = () => ({
    ...opts, classIds: [...chosen], sheets: perClass.checked ? 'perClass' : 'one',
    strands: listOf('strands', '-'), taskIds: listOf('tasks', -1), pupilIds: listOf('pupils', -1),
    from: from.value || null, to: to.value || null,
  });
  const previewBtn = h('button', { class: 'btn', type: 'button' }, '👀 ', t('Preview'));
  const dlBtn = h('button', { class: 'btn primary big', type: 'button' }, '⬇️ ', t('Download'));
  previewBtn.addEventListener('click', busy(previewBtn, async () => {
    if (!chosen.size) { toast(t('Choose at least one class.'), 'error'); return; }
    const r = await fetch('/api/export/marks', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Nestbox': '1' }, body: JSON.stringify({ ...body(), format: 'preview' }) }).then((x) => x.json());
    if (r.error) { toast(errorText({ code: r.error }), 'error'); return; }
    preview.replaceChildren(
      h('p', null, t('{p} pupil rows, {m} marks.', { p: r.pupils, m: r.marks }), r.missingSchoolIds ? h('span', { class: 'warn-text' }, ' ⚠ ', t('{n} pupils have no iSAMS SchoolID; iSAMS lets you match them by hand.', { n: r.missingSchoolIds })) : null),
      ...r.sheets.map((s) => h('div', { class: 'stack small-gap' }, h('h3', null, s.name, h('span', { class: 'small muted' }, ` · ${t('{r} rows, {c} columns', { r: s.rows, c: s.columns })}`)),
        h('div', { class: 'table-wrap' }, h('table', { class: 'table exp-preview' }, h('thead', null, h('tr', null, (s.sample[0] || []).map((c) => h('th', null, c)))),
          h('tbody', null, s.sample.slice(1).map((row) => h('tr', null, row.map((c) => h('td', null, c === null ? '' : String(c)))))))))));
  }));
  dlBtn.addEventListener('click', busy(dlBtn, async () => {
    if (!chosen.size) { toast(t('Choose at least one class.'), 'error'); return; }
    try { await download(body()); toast(t('Downloaded. Keep the file safe: it contains pupils’ names and marks.')); } catch (e) { toast(errorText(e), 'error'); }
  }));

  syncControls(); drawPresets('isams'); draw();
  main.append(h('a', { class: 'btn ghost', href: back }, '← ', t('Back')),
    h('h1', null, '📤 ', t('Export assessment')),
    h('p', { class: 'muted' }, t('Choose what to export. Everything is included unless you narrow it down.')),
    h('div', { class: 'card stack' }, h('h2', null, '1. ', t('Classes')), classBox, h('label', { class: 'check' }, perClass, ' ', t('One sheet per class (Excel)'))),
    h('div', { class: 'card stack' }, h('h2', null, '2. ', t('What to include')), h('div', { class: 'row wrap' }, incBoxes),
      h('div', { class: 'grid two' }, field(t('From (optional)'), from), field(t('To (optional)'), to))),
    h('details', { class: 'card', open: true }, h('summary', null, h('strong', null, '3. ', t('Subjects and areas'))), subjBox),
    h('details', { class: 'card' }, h('summary', null, h('strong', null, '4. ', t('Tasks'))), taskBox),
    h('details', { class: 'card' }, h('summary', null, h('strong', null, '5. ', t('Pupils'))), pupilBox),
    h('div', { class: 'card stack' }, h('h2', null, '6. ', t('File')), presetRow, presetHint,
      h('div', { class: 'grid two' }, field(t('File type'), ctl.format), field(t('Rows'), ctl.layout), field(t('Columns'), ctl.columns), field(t('Column names'), ctl.headers), field(t('Levels as'), ctl.values), field(t('Language'), ctl.lang))),
    h('div', { class: 'row wrap between' }, counts, h('div', { class: 'row' }, previewBtn, dlBtn)),
    preview,
    h('details', { class: 'card small' }, h('summary', null, t('How to import into iSAMS')),
      h('ol', null,
        h('li', null, t('In iSAMS, open Tracking → External data → Import External Data.')),
        h('li', null, t('Choose “Microsoft Excel Spreadsheet” and the downloaded file.')),
        h('li', null, t('iSAMS matches pupils by the School ID column. Match any pupil marked ⚠ by hand.')),
        h('li', null, t('Map each column to a tracking field, give the import a name and code, check the preview and import.'))),
      h('p', { class: 'muted' }, t('Your iSAMS administrator may have set up tracking fields and import codes already; ask them which to use.'))));
}
