// Curriculum standards on tasks, the marking grid, the class mark book and report notes.
// Marks use 4 steps: Not yet · Working towards · Met · Exceeding. Pupils and families do
// not see these marks in the app (they are part of the Hatch pack at the end of the year).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, state, go, toast, fieldError, field, busy, modal, confirmBox, fmtDate, query, errorText } from '../core.js';
import { rankInfo } from './times.js';
import { appName } from './practice.js';
import { readingChart } from './reading.js';
import { progressTable, reportBooks, wordsTable } from './books.js';
import { phonicsReport, phonicsTable } from './phonics.js';

// Small pictures (or a line of text) of the work behind a mark – starred work first (1.0.0).
const evidenceThumbs = (work = []) => (work.length ? h('div', { class: 'evidence' }, work.map((w) => (w.thumb
  ? h('img', { src: w.thumb, alt: '', loading: 'lazy', class: 'evidence-img' + (w.starred ? ' starred' : ''), title: w.starred ? t('Proud of this') : '' })
  : h('span', { class: 'evidence-text' }, w.starred ? '⭐ ' : '', w.text || (w.kind === 'audio' ? '🎤' : w.kind === 'video' ? '🎬' : '📄'))))) : null);

export const LEVELS = () => [
  { v: 0, label: t('Not yet'), short: t('NY'), mark: '○', cls: 'lv-ny' },
  { v: 1, label: t('Working towards'), short: t('WT'), mark: '◐', cls: 'lv-wt' },
  { v: 2, label: t('Met'), short: t('M'), mark: '●', cls: 'lv-met' },
  { v: 3, label: t('Exceeding'), short: t('E'), mark: '★', cls: 'lv-ex' },
];
const level = (v) => LEVELS().find((l) => l.v === v);
const txt = (v) => (v && typeof v === 'object' ? v[state.lang] || v.en || Object.values(v)[0] : v || '');
const WORK = () => ({ approved: ['✅', t('Work added')], pending: ['⏳', t('Waiting for approval')], returned: ['↩️', t('Sent back to improve')] });
const levelChip = (v) => {
  const l = level(v);
  return l ? h('span', { class: 'lv-chip ' + l.cls, title: l.label }, h('span', { 'aria-hidden': 'true' }, l.mark), ' ', l.short) : h('span', { class: 'muted' }, '–');
};
export const levelLegend = () => h('div', { class: 'lv-legend small' }, LEVELS().map((l) => h('span', null, h('span', { class: 'lv-chip ' + l.cls }, l.mark, ' ', l.short), ' ', l.label)));

let cache = null;
async function loadStandards(fresh = false) {
  if (!cache || fresh) cache = await get('/api/standards');
  return cache;
}
const fwName = (fws, key) => txt(fws.find((f) => f.key === key)?.name) || key;
const bandName = (d, b) => txt(d.bands?.[b]) || b;
const strandName = (d, s) => txt(d.strands?.[s]) || s;
/** "CODE – text" for a standard object. */
export const stdLabel = (s) => (s.missing ? `${s.code} (${t('removed')})` : `${s.code} – ${txt(s.text)}`);

// ---- Picker used in the task editor ----------------------------------------------------
export function standardsPicker(initial = []) {
  let chosen = [...initial];
  const box = h('div', { class: 'stack small-gap' });
  const list = h('div', { class: 'row wrap' });
  const draw = async () => {
    const d = await loadStandards().catch(() => ({ frameworks: [] }));
    const all = new Map(d.frameworks.flatMap((f) => f.standards.map((s) => [s.key, s])));
    list.replaceChildren(...chosen.map((k) => {
      const s = all.get(k) || { code: k.split(':').slice(1).join(':') || k, text: '', missing: true };
      return h('span', { class: 'chip std-chip', title: txt(s.text) }, h('strong', null, s.code), ' ', h('span', { class: 'std-chip-text' }, txt(s.text)),
        h('button', { class: 'icon-btn tiny', type: 'button', 'aria-label': t('Remove'), onclick: () => { chosen = chosen.filter((x) => x !== k); draw(); } }, '✕'));
    }), chosen.length ? null : h('span', { class: 'small muted' }, t('None yet.')));
  };
  const add = h('button', { class: 'btn ghost', type: 'button' }, '＋ ', t('Add curriculum standards'));
  add.addEventListener('click', async () => {
    const d = await loadStandards();
    if (!d.frameworks.length) { toast(t('No curriculum frameworks are switched on. An admin can turn them on in School admin → Curriculum.'), 'error'); return; }
    const picked = new Set(chosen);
    const fw = h('select', { 'aria-label': t('Framework') }, d.frameworks.map((f) => h('option', { value: f.key }, txt(f.name))));
    const band = h('select', { 'aria-label': t('Level or year') });
    const strand = h('select', { 'aria-label': t('Area') });
    const q = h('input', { type: 'search', placeholder: t('Search'), 'aria-label': t('Search') });
    const results = h('div', { class: 'std-results' });
    const fill = (sel, values, nameFn) => sel.replaceChildren(h('option', { value: '' }, t('All')), ...values.map((v) => h('option', { value: v }, nameFn(v))));
    const syncFilters = () => {
      const f = d.frameworks.find((x) => x.key === fw.value);
      fill(band, [...new Set(f.standards.map((s) => s.band).filter(Boolean))], (b) => bandName(d, b));
      fill(strand, [...new Set(f.standards.map((s) => s.strand).filter(Boolean))], (s) => strandName(d, s));
    };
    const show = () => {
      const f = d.frameworks.find((x) => x.key === fw.value);
      const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      const rows = f.standards.filter((s) => (!band.value || s.band === band.value) && (!strand.value || s.strand === strand.value)
        && words.every((w) => `${s.code} ${txt(s.text)}`.toLowerCase().includes(w))).slice(0, 200);
      results.replaceChildren(...rows.map((s) => {
        const cb = h('input', { type: 'checkbox', checked: picked.has(s.key) });
        cb.addEventListener('change', () => { if (cb.checked) picked.add(s.key); else picked.delete(s.key); count.textContent = t('{n} chosen', { n: picked.size }); });
        return h('label', { class: 'std-row' }, cb, h('span', null, h('strong', null, s.code), ' ', txt(s.text),
          h('span', { class: 'small muted' }, ' · ', [bandName(d, s.band), strandName(d, s.strand)].filter(Boolean).join(' · '))));
      }), rows.length ? null : h('p', { class: 'muted' }, t('Nothing found.')));
    };
    fw.addEventListener('change', () => { syncFilters(); show(); });
    [band, strand].forEach((x) => x.addEventListener('change', show));
    q.addEventListener('input', show);
    const count = h('span', { class: 'small muted' }, t('{n} chosen', { n: picked.size }));
    const done = h('button', { class: 'btn primary', type: 'button' }, t('Done'));
    syncFilters(); show();
    const close = modal(t('Curriculum standards'), [
      h('div', { class: 'grid two std-filters' }, field(t('Framework'), fw), field(t('Search'), q), field(t('Level or year'), band), field(t('Area'), strand)),
      results,
      h('p', { class: 'small muted' }, t('Short summaries to help you find the right standard. Follow the link in the documentation for the official wording.')),
      h('div', { class: 'row between' }, count, done)], { wide: true });
    done.addEventListener('click', () => { chosen = [...chosen.filter((k) => picked.has(k)), ...[...picked].filter((k) => !chosen.includes(k))]; close(); draw(); });
  });
  box.append(list, h('div', null, add));
  draw();
  return { el: box, value: () => chosen };
}

// ---- Marking one task ---------------------------------------------------------------------
export async function taskMarks(main, { id }) {
  const classId = query().class;
  const d = await get(`/api/assignments/${id}/marks`);
  const back = `#/class/${classId}/tasks`;
  main.append(h('a', { class: 'btn ghost', href: back }, '← ', t('Tasks')), h('h1', null, '📏 ', d.task.title));
  if (!d.standards.length) {
    main.append(h('div', { class: 'empty' }, t('This task has no curriculum standards yet.'), ' ', h('a', { href: `#/task-edit/${id}?class=${classId}` }, t('Edit the task to add some.'))));
    return;
  }
  main.append(
    h('div', { class: 'card stack small-gap' }, h('h2', null, t('Standards for this task')),
      h('ol', { class: 'std-legend' }, d.standards.map((s) => h('li', null, h('strong', null, s.code), ' ', txt(s.text) || h('span', { class: 'muted' }, t('removed')))))),
    h('p', { class: 'small muted' }, t('Choose a level for each pupil. It is saved straight away. Pupils and families do not see these marks; they go into the Hatch pack at the end of the year.')),
    levelLegend());
  const W = WORK();
  const save = async (pupilId, standard, lv, sel) => {
    sel.disabled = true;
    try { await api('PUT', `/api/assignments/${id}/marks`, { pupilId, standard, level: lv === '' ? null : Number(lv) }); sel.className = 'lv-select ' + (level(Number(lv))?.cls || ''); if (lv === '') sel.className = 'lv-select'; }
    catch (e) { toast(errorText(e), 'error'); }
    sel.disabled = false;
  };
  const selects = new Map();
  const table = h('table', { class: 'table mark-grid' },
    h('thead', null, h('tr', null, h('th', null, t('Pupil')), h('th', null, t('Work')),
      d.standards.map((s, i) => {
        const fillBtn = h('button', { class: 'btn ghost tiny', type: 'button', title: t('Give “Met” to everyone without a mark') }, t('Empty → Met'));
        fillBtn.addEventListener('click', busy(fillBtn, async () => {
          const marks = d.pupils.filter((p) => p.marks[s.key] === undefined && selects.get(`${p.id}|${s.key}`).value === '').map((p) => ({ pupilId: p.id, standard: s.key, level: 2 }));
          if (!marks.length) return;
          await api('PUT', `/api/assignments/${id}/marks`, { marks });
          for (const m of marks) { const sel = selects.get(`${m.pupilId}|${s.key}`); sel.value = '2'; sel.className = 'lv-select lv-met'; }
          toast(t('Saved.'));
        }));
        return h('th', { title: txt(s.text) }, h('div', null, `${i + 1}. ${s.code}`), fillBtn);
      }))),
    h('tbody', null, d.pupils.map((p) => h('tr', null,
      h('th', { scope: 'row' }, h('a', { href: `#/report/${p.id}?class=${classId}` }, p.avatar, ' ', p.name)),
      h('td', null, p.work ? h('span', { title: W[p.work]?.[1] }, W[p.work]?.[0]) : h('span', { class: 'muted', title: t('No work yet') }, '–')),
      d.standards.map((s) => {
        const cur = p.marks[s.key];
        const sel = h('select', { class: 'lv-select ' + (level(cur)?.cls || ''), 'aria-label': `${p.name} – ${s.code}` },
          h('option', { value: '' }, '–'), LEVELS().map((l) => h('option', { value: l.v, selected: cur === l.v }, `${l.mark} ${l.label}`)));
        selects.set(`${p.id}|${s.key}`, sel);
        sel.addEventListener('change', () => save(p.id, s.key, sel.value, sel));
        return h('td', null, sel);
      })))));
  main.append(h('div', { class: 'table-wrap' }, table));
}

// ---- Class mark book --------------------------------------------------------------------------
function practiceCols(d) {
  // 1.10.0: an app can say which of its summary fields belong in the mark book (app.json "markbook").
  return d.apps.flatMap((a) => (a.markbook || Object.keys(a.summaryLabels || {}).slice(0, 3)).filter((k) => a.summaryLabels?.[k]).map((k) => ({ app: a, key: k, label: `${appName(a)}: ${txt(a.summaryLabels[k])}` })));
}
const timesText = (x) => (x ? `${rankInfo(x.rank)[2]} ${rankInfo(x.rank)[3]} · ${x.bestRate}/${t('min')}` : '–');
const pct = (x) => (x && x.average !== null ? `${x.average} % (${x.count})` : '–');

export async function markbookTab(body, classId) {
  const d = await get(`/api/markbook/${classId}`);
  const withStd = d.tasks.filter((x) => x.standards.length);
  const cols = practiceCols(d);
  let view = ['scores', 'books', 'phonics'].includes(query().view) ? query().view : 'standards';
  const anyPhonics = d.pupils.some((p) => p.phonics?.length); // 1.23.0
  // 1.19.0: books given to the class, and how far each pupil has read
  const bookList = [...new Map(d.pupils.flatMap((p) => p.books?.books || []).map((b) => [b.id, b])).values()];
  const anyWords = d.pupils.some((p) => Object.keys(p.books?.words || {}).length);
  const area = h('div', { class: 'stack' });
  const viewBtn = (v, label) => h('button', { class: 'chip' + (view === v ? ' on' : ''), type: 'button', 'aria-pressed': String(view === v), onclick: () => { view = v; draw(); } }, label);
  const nav = h('div', { class: 'row wrap' });
  const csv = h('div', { class: 'row wrap' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => downloadCsv(d, withStd, cols) }, '⬇️ ', t('Download as spreadsheet (CSV)')),
    h('a', { class: 'btn ghost', href: `#/export?class=${classId}` }, '📤 ', t('Export for iSAMS…')));
  const draw = () => {
    nav.replaceChildren(viewBtn('standards', '📏 ' + t('Curriculum standards')), viewBtn('scores', '📊 ' + t('Practice and scores')), bookList.length || anyWords ? viewBtn('books', '📚 ' + t('Books')) : '', anyPhonics ? viewBtn('phonics', '🔤 ' + t('Phonics')) : '');
    if (view === 'standards') area.replaceChildren(standardsTable(d, withStd, classId));
    else if (view === 'phonics' && anyPhonics) area.replaceChildren(phonicsTable(d), h('p', null, h('a', { class: 'btn ghost', href: `#/phonics?class=${classId}&tab=class` }, '🔤 ', t('Open phonics for this class'))));
    else if (view === 'books' && (bookList.length || anyWords)) area.replaceChildren(
      bookList.length ? progressTable({ books: bookList, pupils: d.pupils.map((p) => ({ ...p, progress: Object.fromEntries((p.books?.books || []).filter((b) => b.page).map((b) => [b.id, b])) })) }, classId, { removable: false }) : '',
      h('h2', null, '📝 ', t('Words to work on')), wordsTable(d.pupils.map((p) => ({ ...p, words: p.books?.words || {} }))));
    else area.replaceChildren(scoresTable(d, cols, classId));
  };
  body.append(h('div', { class: 'row between wrap' }, nav, csv),
    h('p', { class: 'small muted' }, t('Tap a pupil’s name for their report notes. Marks come from the tasks; scores come from quizzes, spelling, times tables and the practice apps; books show how far each pupil has read.')), area);
  draw();
}

function standardsTable(d, tasks, classId) {
  if (!tasks.length) return h('div', { class: 'empty' }, t('No tasks with curriculum standards yet. Add standards when you create or edit a task.'));
  return h('div', { class: 'stack' }, levelLegend(), h('div', { class: 'table-wrap' }, h('table', { class: 'table markbook' },
    h('thead', null,
      h('tr', null, h('th', { rowspan: 2 }, t('Pupil')), tasks.map((x) => h('th', { colspan: x.standards.length, class: 'mb-task' },
        h('a', { href: `#/task-marks/${x.id}?class=${classId}` }, x.title), x.dueDate ? h('div', { class: 'small muted' }, fmtDate(x.dueDate)) : null))),
      h('tr', null, tasks.flatMap((x) => x.standards.map((k) => h('th', { class: 'mb-std', title: txt(d.standards[k]?.text) }, d.standards[k]?.code || k))))),
    h('tbody', null, d.pupils.map((p) => h('tr', null,
      h('th', { scope: 'row' }, h('a', { href: `#/report/${p.id}?class=${classId}` }, p.avatar, ' ', p.name)),
      tasks.flatMap((x) => x.standards.map((k) => {
        const forPupil = !x.pupilIds.length || x.pupilIds.includes(p.id);
        return h('td', { class: 'mb-cell' }, forPupil ? levelChip(p.marks[x.id]?.[k]) : h('span', { class: 'muted', title: t('Not set for this pupil') }, '·'));
      }))))))));
}

// Vocabulary results by skill (1.11.0), with the standard each skill counts as evidence for.
const VSKILLS = () => [['listen', '👂', t('Listening')], ['read', '📖', t('Reading')], ['spell', '⌨️', t('Spelling')], ['speak', '🎤', t('Speaking')], ['sentence', '🧩', t('Sentences')], ['gender', '🎩', t('Le / la')]];
const vocabCols = (d) => (d.pupils.some((p) => p.vocab && Object.values(p.vocab.skills).some(Boolean)) ? VSKILLS().filter(([k]) => d.pupils.some((p) => p.vocab?.skills[k])) : []);
const vpct = (p, k) => (p.vocab?.skills[k] ? `${p.vocab.skills[k].pct} %` : '–');
function scoresTable(d, cols, classId) {
  const vc = vocabCols(d);
  const std = (k) => (d.vocabStandards?.[k] ? h('div', { class: 'small muted', title: stdLabel(d.vocabStandards[k]) }, '📏 ', d.vocabStandards[k].code) : null);
  return h('div', { class: 'table-wrap' }, h('table', { class: 'table markbook' },
    h('thead', null, h('tr', null, h('th', null, t('Pupil')), h('th', null, t('Quizzes (average best)')), h('th', null, t('Spelling tests (average best)')),
      h('th', null, t('Times tables')), h('th', null, t('Tables known well')), h('th', null, '📚 ', t('Books finished')), cols.map((c) => h('th', null, c.label)),
      vc.map(([k, i, label]) => h('th', null, '🗣️ ', i, ' ', label, std(k))), vc.length ? h('th', null, '🗣️ ', t('Words known')) : null)),
    h('tbody', null, d.pupils.map((p) => h('tr', null,
      h('th', { scope: 'row' }, h('a', { href: `#/report/${p.id}?class=${classId}` }, p.avatar, ' ', p.name)),
      h('td', null, pct(p.quizzes)), h('td', null, pct(p.spelling)), h('td', null, timesText(p.times)),
      h('td', null, p.times?.secure?.length ? p.times.secure.map((n) => '×' + n).join(' ') : '–'),
      h('td', null, p.books ? `${p.books.finished}${p.books.reading ? ` (+${p.books.reading} 📖)` : ''}` : '–'),
      cols.map((c) => { const v = p.practice[c.app.id]?.summary?.[c.key]; return h('td', null, v === undefined ? '–' : String(v)); }),
      vc.map(([k]) => h('td', null, vpct(p, k))), vc.length ? h('td', null, String(p.vocab?.known ?? '–')) : null))),
    vc.length ? h('caption', { class: 'small muted caption-bottom' }, h('a', { href: `#/class/${classId}/vocab` }, '🗣️ ', t('Vocabulary'), ': ', t('word map, spoken answers and checks'))) : null));
}

function csvCell(v) { const s = String(v ?? ''); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
function downloadCsv(d, tasks, cols) {
  const head = [t('Pupil'), ...tasks.flatMap((x) => x.standards.map((k) => `${x.title} – ${d.standards[k]?.code || k}`)),
    t('Quizzes (average best)'), t('Spelling tests (average best)'), t('Times tables'), t('Best speed'), t('Tables known well'), t('Books finished'), t('Reading now'), t('Words to work on'), ...cols.map((c) => c.label),
    ...vocabCols(d).map(([k, , label]) => `${t('Vocabulary')} – ${label}${d.vocabStandards?.[k] ? ` (${d.vocabStandards[k].code})` : ''} %`)];
  const rows = d.pupils.map((p) => [p.name,
    ...tasks.flatMap((x) => x.standards.map((k) => level(p.marks[x.id]?.[k])?.label || '')),
    p.quizzes.average ?? '', p.spelling.average ?? '', p.times ? rankInfo(p.times.rank)[3] : '', p.times?.bestRate ?? '', (p.times?.secure || []).join(' '),
    p.books?.finished ?? '', (p.books?.books || []).filter((b) => b.page && !b.finished).map((b) => `${b.title} (${b.page}/${b.pages})`).join('; '),
    Object.entries(p.books?.words || {}).map(([l, ws]) => `${l}: ${ws.map((w) => w.word).join(', ')}`).join(' | '),
    ...cols.map((c) => p.practice[c.app.id]?.summary?.[c.key] ?? ''),
    ...vocabCols(d).map(([k]) => p.vocab?.skills[k]?.pct ?? '')]);
  const text = '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })), download: `${d.class.name} – ${t('Mark book')}.csv` });
  document.body.append(a); a.click(); a.remove();
}

// ---- Report notes for one pupil -------------------------------------------------------------
export async function reportPage(main, { pupilId }) {
  const classId = query().class;
  const d = await get(`/api/report/${pupilId}`);
  const fws = (await loadStandards().catch(() => ({ frameworks: [] }))).frameworks;
  const back = classId ? `#/class/${classId}/markbook` : '#/';
  const groups = new Map();
  for (const s of d.standards) {
    const g = s.framework || '—';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(s);
  }
  const counts = LEVELS().map((l) => d.standards.filter((s) => s.latest.level === l.v).length);
  const textOut = reportText(d, groups, fws);
  const copy = h('button', { class: 'btn primary', type: 'button' }, '📋 ', t('Copy as text'));
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(textOut); toast(t('Copied. Paste it into your report.')); }
    catch { modal(t('Copy as text'), h('textarea', { rows: 16, class: 'report-text', readonly: true, value: textOut })); }
  });
  main.append(h('div', { class: 'row between wrap no-print' }, h('a', { class: 'btn ghost', href: back }, '← ', t('Mark book')),
    h('div', { class: 'row' }, copy, h('button', { class: 'btn ghost', type: 'button', onclick: () => window.print() }, '🖨 ', t('Print')))),
  h('h1', null, d.pupil.avatar, ' ', t('Report notes: {name}', { name: d.pupil.name })),
  h('p', { class: 'muted' }, d.classes.map((c) => c.name).join(', '), ' · ', fmtDate(new Date().toISOString())),
  h('div', { class: 'card stack' }, h('h2', null, '📏 ', t('Curriculum standards')),
    d.standards.length ? h('p', null, LEVELS().map((l, i) => counts[i] ? h('span', { class: 'report-count' }, levelChip(l.v), ' ', counts[i]) : null)) : h('p', { class: 'muted' }, t('No standards marked yet.')),
    [...groups].map(([fw, list]) => h('div', { class: 'stack small-gap' }, h('h3', null, fwName(fws, fw)),
      h('ul', { class: 'plain report-list' }, list.map((s) => h('li', null, levelChip(s.latest.level), ' ', h('strong', null, s.code), ' ', txt(s.text),
        h('div', { class: 'small muted' }, s.evidence.map((e) => `${e.title || t('Task')} (${fmtDate(e.at)}): ${level(e.level).label}`).join(' · ')),
        evidenceThumbs(s.evidence.flatMap((e) => e.work || []).slice(0, 4)))))))),
  d.proud?.length ? h('div', { class: 'card stack' }, h('h2', null, '⭐ ', t('Work the pupil is proudest of')),
    h('div', { class: 'proud-grid' }, d.proud.map((w) => h('figure', { class: 'proud-item' }, w.thumb ? h('img', { src: w.thumb, alt: '', loading: 'lazy' }) : h('p', null, w.text || '🎤'),
      h('figcaption', { class: 'small muted' }, w.task || '', w.task ? ' · ' : '', fmtDate(w.at)))))) : null,
  d.reading?.length ? h('div', { class: 'card stack' }, h('h2', null, '📖 ', t('Reading aloud')), readingChart(d.reading)) : null,
  reportBooks(d.books),
  phonicsReport(d.phonics),
  vocabCard(d.vocab),
  h('div', { class: 'card stack' }, h('h2', null, '📊 ', t('Practice and scores')),
    h('dl', { class: 'report-dl' },
      h('dt', null, '✖️ ', t('Times tables')), h('dd', null, d.times ? [
        h('div', null, timesText(d.times), ' · ', t('{n} games played', { n: d.times.games })),
        h('div', null, t('Tables known well'), ': ', d.times.secure.length ? d.times.secure.join(', ') : '–'),
        d.times.tricky.length ? h('div', null, t('Still tricky'), ': ', d.times.tricky.join(', ')) : null] : t('Not yet')),
      h('dt', null, '🐝 ', t('Spelling')), h('dd', null, d.spelling.length ? h('ul', { class: 'plain' }, d.spelling.map((s) => h('li', null, s.title, ': ', s.best ? t('Best: {s} of {m}', { s: s.best.score, m: s.best.max }) : t('No test yet'), ' · ', t('{n} games played', { n: s.games })))) : t('Not yet')),
      h('dt', null, '❓ ', t('Quizzes')), h('dd', null, d.quizzes.length ? h('ul', { class: 'plain' }, d.quizzes.map((q) => h('li', null, q.title, ': ', `${q.best} %`))) : t('Not yet')),
      d.practice.map((a) => [h('dt', null, a.iconUrl ? h('img', { src: a.iconUrl, alt: '', class: 'app-icon-sm' }) : a.icon, ' ', appName(a)),
        h('dd', null, Object.keys(a.summaryLabels).map((k) => (a.summary[k] !== undefined ? h('div', null, txt(a.summaryLabels[k]), ': ', String(a.summary[k])) : null)), h('div', { class: 'small muted' }, t('Last practised'), ': ', fmtDate(a.updatedAt)))]),
      h('dt', null, '📝 ', t('Tasks')), h('dd', null, t('{n} of {m} tasks with work added', { n: d.tasks.filter((x) => x.work).length, m: d.tasks.length })))));
}

// Vocabulary evidence in report notes (1.11.0): each skill with its standard, progress and what to work on.
function vocabCard(v) {
  if (!v || !Object.values(v.skills).some(Boolean)) return null;
  return h('div', { class: 'card stack' }, h('h2', null, '🗣️ ', t('Vocabulary')),
    h('dl', { class: 'report-dl' }, VSKILLS().filter(([k]) => v.skills[k]).map(([k, i, label]) => [h('dt', null, i, ' ', label),
      h('dd', null, `${v.skills[k].pct} % `, h('span', { class: 'small muted' }, t('of {n} answers', { n: v.skills[k].n })), v.standards?.[k] ? h('div', { class: 'small muted' }, '📏 ', stdLabel(v.standards[k])) : null)])),
    h('p', null, t('Words known'), ': ', String(v.known), v.weekly.length ? [' · ', t('Week by week (% right)'), ': ', v.weekly.map((w) => w.pct).join(' → ')] : null),
    v.toWork.length ? h('p', null, t('To work on'), ': ', v.toWork.join(', ')) : null,
    Object.values(v.errors).some(Boolean) ? h('p', { class: 'small muted' }, t('Mistakes'), ': ', [['accent', t('accents')], ['gender', t('le/la')], ['spelling', t('spelling')], ['missed', t('too slow')]].filter(([k]) => v.errors[k]).map(([k, l]) => `${l} ${v.errors[k]}`).join(' · ')) : null);
}
function vocabText(v) {
  if (!v || !Object.values(v.skills).some(Boolean)) return [];
  return [`${t('Vocabulary')}: ` + VSKILLS().filter(([k]) => v.skills[k]).map(([k, , label]) => `${label} ${v.skills[k].pct} %${v.standards?.[k] ? ` (${v.standards[k].code})` : ''}`).join(', ') + `; ${t('Words known')}: ${v.known}${v.toWork.length ? `; ${t('To work on')}: ${v.toWork.join(', ')}` : ''}`];
}

function reportText(d, groups, fws) {
  const L = [];
  L.push(`${d.pupil.name} – ${d.classes.map((c) => c.name).join(', ')} – ${fmtDate(new Date().toISOString())}`, '');
  if (d.standards.length) {
    L.push(t('Curriculum standards'));
    for (const [fw, list] of groups) {
      L.push(`${fwName(fws, fw)}:`);
      for (const s of list) L.push(`• ${s.code} ${txt(s.text)} – ${level(s.latest.level).label} (${s.latest.title || t('Task')}, ${fmtDate(s.latest.at)})`);
    }
    L.push('');
  }
  if (d.times) L.push(`${t('Times tables')}: ${rankInfo(d.times.rank)[3]}, ${t('Best: {n} right answers in a minute', { n: d.times.bestRate })}; ${t('Tables known well')}: ${d.times.secure.join(', ') || '–'}${d.times.tricky.length ? `; ${t('Still tricky')}: ${d.times.tricky.join(', ')}` : ''}`);
  for (const s of d.spelling) L.push(`${t('Spelling')} – ${s.title}: ${s.best ? t('Best: {s} of {m}', { s: s.best.score, m: s.best.max }) : t('No test yet')}`);
  for (const q of d.quizzes) L.push(`${t('Quizzes')} – ${q.title}: ${q.best} %`);
  for (const a of d.practice) L.push(`${appName(a)}: ${Object.keys(a.summaryLabels).filter((k) => a.summary[k] !== undefined).map((k) => `${txt(a.summaryLabels[k])} ${a.summary[k]}`).join(', ')}`);
  L.push(...vocabText(d.vocab));
  const read = (d.reading || []).filter((r) => r.wcpm !== null);
  if (read.length) L.push(`${t('Reading aloud')}: ${read.map((r) => `${r.title} ${r.wcpm} (${fmtDate(r.at)})`).join('; ')} – ${t('words read correctly a minute')}`);
  L.push(`${t('Tasks')}: ${t('{n} of {m} tasks with work added', { n: d.tasks.filter((x) => x.work).length, m: d.tasks.length })}`);
  return L.join('\n');
}

// ---- School admin: curriculum frameworks --------------------------------------------------
export async function adminCurriculum(main, { nav, needs2fa }) {
  main.append(h('h1', null, t('School admin')), nav('curriculum'));
  let d;
  try { d = await get('/api/admin/standards'); } catch (e) { return needs2fa(main, e); }
  const reload = () => { cache = null; go(`/admin/curriculum?t=${Date.now()}`); };
  const off = new Set(d.frameworks.filter((f) => !f.enabled).map((f) => f.key));
  const saveOn = async () => { await api('PUT', '/api/admin/standards/enabled', { off: [...off] }); cache = null; toast(t('Saved.')); };
  main.append(h('div', { class: 'card stack' }, h('h2', null, '📏 ', t('Curriculum frameworks')),
    h('p', { class: 'small muted' }, t('Teachers can link the frameworks that are switched on to their tasks. Built-in frameworks use short summaries; import the official wording if you need it.')),
    h('ul', { class: 'plain stack small-gap' }, d.frameworks.map((f) => {
      const cb = h('input', { type: 'checkbox', checked: f.enabled });
      cb.addEventListener('change', () => { if (cb.checked) off.delete(f.key); else off.add(f.key); saveOn(); });
      return h('li', { class: 'row between wrap' },
        h('label', { class: 'check' }, cb, ' ', h('strong', null, txt(f.name)), ' ', h('span', { class: 'small muted' }, t('{n} standards', { n: f.count }), f.licence ? ' · ' + f.licence : '')),
        f.builtin ? (f.source ? h('a', { class: 'small', href: f.source, target: '_blank', rel: 'noopener' }, t('Official source')) : null)
          : h('button', { class: 'btn ghost small', type: 'button', onclick: async () => {
            if (await confirmBox(t('Remove “{name}”? Marks already given stay, but show only the code.', { name: f.name }), { danger: true, ok: t('Remove') })) { await api('DELETE', `/api/admin/standards/import/${f.key}`); reload(); }
          } }, '🗑 ', t('Remove')));
    }))));
  const name = h('input', { required: true, maxlength: 120, placeholder: 'ISTE Standards for Students' });
  const key = h('input', { maxlength: 24, placeholder: 'iste' });
  const csvBox = h('textarea', { rows: 8, placeholder: 'code,text,strand,band\n1.1.a,…,Empowered Learner,\n1.1.b,…,Empowered Learner,' });
  const fileBtn = h('input', { type: 'file', accept: '.csv,text/csv,text/plain', 'aria-label': t('Choose a CSV file') });
  fileBtn.addEventListener('change', async () => { const f = fileBtn.files[0]; if (f) csvBox.value = await f.text(); });
  const go2 = h('button', { class: 'btn primary', type: 'button' }, '⬆️ ', t('Import'));
  go2.addEventListener('click', busy(go2, async () => {
    if (!name.value.trim() || !csvBox.value.trim()) { fieldError(name.value.trim() ? csvBox : name, t('Please add a name and the list of standards.')); return; }
    const r = await post('/api/admin/standards/import', { name: name.value, key: key.value || name.value, csv: csvBox.value });
    toast(t('{n} standards imported.', { n: r.count }));
    reload();
  }));
  main.append(h('div', { class: 'card stack' }, h('h2', null, '⬆️ ', t('Import a framework')),
    h('p', { class: 'small' }, t('Use this for the ISTE Standards, the full plan d’études, or your school’s own goals. The file needs the columns code and text; strand and band are optional. Importing again with the same short name replaces the list.')),
    h('p', { class: 'small muted' }, t('ISTE allows free use of its standards for non-commercial education under its permitted-use agreement. Accept that agreement on iste.org, then paste the standards here. Dyson-Nestbox does not include them.')),
    h('div', { class: 'grid two' }, field(t('Name'), name), field(t('Short name (letters and numbers)'), key)),
    field(t('Standards (CSV)'), csvBox), fileBtn, h('div', null, go2)));
}
