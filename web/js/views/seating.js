// Seating plans and praise (1.27.0). No points totals for others, no league tables, no behaviour marks.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, field, modal, busy, confirmBox, fmtDate, query, state, shuffled } from '../core.js';
import { howLink } from './common.js';

// The default words, translated; a school's own words are shown as they wrote them.
const DEFAULTS = () => ({ Kindness: t('Kindness'), Effort: t('Effort'), Teamwork: t('Teamwork'), Curiosity: t('Curiosity'), 'Being brave': t('Being brave'), Listening: t('Listening'), 'Helping others': t('Helping others'), 'Good thinking': t('Good thinking') });
export const valueLabel = (v) => DEFAULTS()[v] || v;

/** "Well done!" for one child or several: choose the word, add a line, share with the family or not. */
export async function praiseDialog(pupils, classId, onDone) {
  const { values } = await get('/api/praise/values');
  let chosen = null;
  const chips = h('div', { class: 'chips' }, values.map((v) => {
    const b = h('button', { class: 'chip praise-chip', type: 'button' }, '⭐ ', valueLabel(v));
    b.addEventListener('click', () => { chosen = v; for (const x of chips.children) x.classList.toggle('on', x === b); });
    return b;
  }));
  const note = h('input', { maxlength: 300, placeholder: t('What did they do? (optional)') });
  const share = h('input', { type: 'checkbox', checked: true });
  const ok = h('button', { class: 'btn primary', type: 'button' }, t('Give praise'));
  const close = modal(pupils.length === 1 ? t('Praise for {name}', { name: pupils[0].name }) : t('Praise for {n} children', { n: pupils.length }), [
    chips, field(t('Note'), note), h('label', { class: 'check' }, share, t('Show it to the family too')),
    h('p', { class: 'small muted' }, t('The child sees it on their home screen. Nobody sees totals or how others did.')), h('div', { class: 'row end' }, ok)]);
  ok.addEventListener('click', busy(ok, async () => {
    if (!chosen) { toast(t('Choose what the praise is for.'), 'error'); return; }
    await post('/api/praise', { pupilIds: pupils.map((p) => p.id), value: chosen, note: note.value, shareFamily: share.checked, classId: Number(classId) });
    close(); toast('⭐ ' + t('Praise given.')); onDone?.();
  }));
}

// ---- Seating plans (class tab) ----------------------------------------------------------------------------------------
export async function seatingTab(body, classId) {
  const [d, cls] = await Promise.all([get(`/api/classes/${classId}/seating`), get(`/api/classes/${classId}`)]);
  const q = query();
  const kids = cls.pupils.filter((p) => !p.sample);
  const byId = new Map(kids.map((k) => [k.id, k]));
  const reload = (sid) => go(`/class/${classId}/seating?plan=${sid || ''}&t=${Date.now()}`);
  const newPlan = h('button', { class: 'btn primary', type: 'button' }, '＋ ', t('New seating plan'));
  newPlan.addEventListener('click', busy(newPlan, async () => {
    const r = await post(`/api/classes/${classId}/seating`, { name: t('Seating plan'), cols: 6, rows: 5, seats: {} });
    reload(r.id);
  }));
  body.append(h('div', { class: 'row between wrap no-print' }, h('div', { class: 'row wrap small-gap' },
    d.plans.map((p) => h('a', { class: 'chip' + (String(p.id) === String(q.plan || d.plans[0]?.id) ? ' on' : ''), href: `#/class/${classId}/seating?plan=${p.id}` }, p.name)), newPlan), howLink('guides/seating-praise.md')));
  const plan = d.plans.find((p) => String(p.id) === String(q.plan)) || d.plans[0];
  if (!plan) { body.append(h('div', { class: 'empty' }, t('No seating plan yet. Make one, then tap a desk and a child to seat them.'))); return; }

  const seats = { ...plan.seats };
  let picked = null; // a child picked from the list or a desk, waiting to be placed
  let praiseMode = false;
  const name = h('input', { value: plan.name, maxlength: 60, class: 'short', 'aria-label': t('Name') });
  const cols = h('input', { type: 'number', min: 1, max: 12, value: plan.cols, class: 'short', 'aria-label': t('Columns') });
  const rows = h('input', { type: 'number', min: 1, max: 10, value: plan.rows, class: 'short', 'aria-label': t('Rows') });
  const grid = h('div', { class: 'seat-grid' });
  const unplaced = h('div', { class: 'chips seat-unplaced' });
  const status = h('p', { class: 'small muted no-print', role: 'status' });
  const draw = () => {
    const R = Number(rows.value) || plan.rows, C = Number(cols.value) || plan.cols;
    grid.style.gridTemplateColumns = `repeat(${C}, minmax(70px, 1fr))`;
    grid.replaceChildren(...Array.from({ length: R * C }, (_, i) => {
      const key = `${Math.floor(i / C)}-${i % C}`;
      const has = key in seats, kid = byId.get(seats[key]);
      const cell = h('button', { class: 'seat' + (has ? ' desk' : ' gap') + (kid ? ' taken' : '') + (picked && picked.from === key ? ' picked' : ''), type: 'button', 'aria-label': kid ? kid.name : has ? t('Empty desk') : t('No desk') },
        kid ? [h('span', { class: 'seat-avatar' }, kid.avatar), h('span', { class: 'seat-name' }, kid.name)] : has ? '' : '·');
      cell.addEventListener('click', () => {
        if (praiseMode) { if (kid) praiseDialog([kid], classId); return; }
        if (picked) {
          // Put the picked child here (swapping with whoever sits here)
          const here = seats[key];
          if (picked.from) seats[picked.from] = here || 0;
          seats[key] = picked.id;
          picked = null;
        } else if (kid) picked = { id: kid.id, from: key };
        else if (has) delete seats[key]; // empty desk → no desk
        else seats[key] = 0; // no desk → empty desk
        draw();
      });
      return cell;
    }));
    const seated = new Set(Object.values(seats).filter(Boolean));
    unplaced.replaceChildren(...kids.filter((k) => !seated.has(k.id)).map((k) => {
      const b = h('button', { class: 'chip' + (picked && picked.id === k.id ? ' on' : ''), type: 'button' }, k.avatar, ' ', k.name);
      b.addEventListener('click', () => { picked = picked?.id === k.id ? null : { id: k.id, from: null }; draw(); });
      return b;
    }));
    status.textContent = praiseMode ? t('Tap a child to praise them.') : picked ? t('Now tap a desk for {name}.', { name: byId.get(picked.id)?.name || '' }) : t('Tap a child, then a desk. Tap an empty square to add or remove a desk.');
  };
  for (const el of [cols, rows]) el.addEventListener('change', draw);
  const shuffle = h('button', { class: 'btn ghost', type: 'button', onclick: () => {
    const desks = Object.keys(seats), list = shuffled(kids); // 1.30.2: a fair shuffle
    for (const k of desks) seats[k] = 0;
    desks.forEach((k, i) => { if (list[i]) seats[k] = list[i].id; });
    draw();
  } }, '🔀 ', t('Mix up'));
  const fill = h('button', { class: 'btn ghost', type: 'button', onclick: () => {
    const R = Number(rows.value), C = Number(cols.value);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (!(`${r}-${c}` in seats)) seats[`${r}-${c}`] = 0;
    draw();
  } }, '▦ ', t('Desks everywhere'));
  const praiseBtn = h('button', { class: 'btn ghost', type: 'button', 'aria-pressed': 'false' }, '⭐ ', t('Praise mode'));
  praiseBtn.addEventListener('click', () => { praiseMode = !praiseMode; picked = null; praiseBtn.classList.toggle('on', praiseMode); praiseBtn.setAttribute('aria-pressed', String(praiseMode)); draw(); });
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  save.addEventListener('click', busy(save, async () => { await api('PUT', `/api/classes/${classId}/seating/${plan.id}`, { name: name.value, cols: Number(cols.value), rows: Number(rows.value), seats }); toast(t('Saved.')); }));
  const del = h('button', { class: 'linklike small danger-text', type: 'button', onclick: async () => { if (await confirmBox(t('Delete this seating plan?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/classes/${classId}/seating/${plan.id}`); reload(''); } } }, '🗑');
  body.append(h('div', { class: 'card stack' },
    h('div', { class: 'row wrap small-gap no-print' }, field(t('Name'), name), field(t('Columns'), cols), field(t('Rows'), rows)),
    h('div', { class: 'row wrap small-gap no-print' }, fill, shuffle, praiseBtn, h('button', { class: 'btn ghost', type: 'button', onclick: () => window.print() }, '🖨 ', t('Print')), save, del),
    status, h('div', { class: 'board-label' }, t('Board')), grid,
    h('div', { class: 'no-print stack small-gap' }, h('strong', { class: 'small' }, t('Not seated yet')), unplaced)));
  draw();
}

// ---- Praise (class tab) -------------------------------------------------------------------------------------------------
export async function praiseTab(body, classId) {
  const d = await get(`/api/praise?classId=${classId}`);
  const reload = () => go(`/class/${classId}/praise?t=${Date.now()}`);
  const chosen = new Set();
  const give = h('button', { class: 'btn primary', type: 'button', disabled: true }, '⭐ ', t('Praise'));
  const kids = h('div', { class: 'name-grid' }, d.pupils.map((p) => {
    const b = h('button', { class: 'name-btn' + (p.thisWeek ? '' : ' quiet-week'), type: 'button', 'aria-pressed': 'false', title: p.thisWeek ? '' : t('Not praised this week') },
      h('span', { class: 'avatar' }, p.avatar), h('span', null, p.name), p.thisWeek ? null : h('span', { class: 'small muted' }, ' ·'));
    b.addEventListener('click', () => { if (chosen.has(p.id)) chosen.delete(p.id); else chosen.add(p.id); b.classList.toggle('on', chosen.has(p.id)); b.setAttribute('aria-pressed', String(chosen.has(p.id))); give.disabled = !chosen.size; });
    return b;
  }));
  give.addEventListener('click', () => praiseDialog(d.pupils.filter((p) => chosen.has(p.id)), classId, reload));
  const quiet = d.pupils.filter((p) => !p.thisWeek);
  body.append(h('div', { class: 'card stack' },
    h('div', { class: 'row between wrap' }, h('h2', null, '⭐ ', t('Praise')), howLink('guides/seating-praise.md')),
    h('p', { class: 'small muted' }, t('Tap one child or several, then Praise. Children see their own praise; families see what you share. There are no totals, points or league tables for anyone else.')),
    kids, h('div', { class: 'row end' }, give),
    quiet.length && quiet.length < d.pupils.length ? h('p', { class: 'small' }, '💡 ', t('Not praised this week: {names}', { names: quiet.map((p) => p.name).join(', ') })) : null));
  body.append(h('div', { class: 'card stack small-gap' }, h('h2', null, t('Last four weeks')),
    d.praise.length ? h('ul', { class: 'plain-list stack small-gap' }, d.praise.map((p) => {
      const kid = d.pupils.find((k) => k.id === p.pupilId);
      return h('li', { class: 'row between wrap' }, h('span', null, kid ? `${kid.avatar} ${kid.name}` : '', ' – ', h('strong', null, '⭐ ', valueLabel(p.value)), p.note ? ` · ${p.note}` : '',
        h('span', { class: 'small muted' }, ' · ', p.by, ' · ', fmtDate(p.at), p.shareFamily ? '' : ` · ${t('not shown to the family')}`)),
        p.mine || state.me.user.role === 'admin' ? h('button', { class: 'linklike small', type: 'button', 'aria-label': t('Delete'), onclick: async () => { await api('DELETE', `/api/praise/${p.id}`); reload(); } }, '✕') : null);
    })) : h('p', { class: 'muted' }, t('No praise yet.'))));
  if (state.me.user.role === 'admin') {
    const v = await get('/api/praise/values');
    const ta = h('textarea', { rows: 5, 'aria-label': t('The school’s own words for praise (admins)') }, v.own ? v.values.join('\n') : '');
    const save = h('button', { class: 'btn', type: 'button' }, t('Save'));
    save.addEventListener('click', busy(save, async () => { await api('PUT', '/api/admin/praise-values', { values: ta.value }); toast(t('Saved.')); reload(); }));
    body.append(h('details', { class: 'card' }, h('summary', null, t('The school’s own words for praise (admins)')),
      h('div', { class: 'stack small-gap' }, h('p', { class: 'small muted' }, t('One per line, for example your school values. Empty: {list}.', { list: Object.values(DEFAULTS()).join(', ') })), ta, h('div', null, save))));
  }
}

/** The child's own praise (home screen tile → this page). */
export async function myPraise(main) {
  const d = await get('/api/praise/mine');
  main.append(h('h1', null, '⭐ ', t('My praise')));
  if (!d.praise.length) return main.append(h('div', { class: 'empty big-text' }, t('Your praise will appear here.')));
  main.append(h('div', { class: 'stack' }, d.praise.map((p) => h('div', { class: 'card praise-card' + (p.isNew ? ' new' : '') },
    h('p', { class: 'big-text' }, '⭐ ', h('strong', null, valueLabel(p.value)), p.isNew ? h('span', { class: 'pill ok' }, ' ', t('New!')) : null),
    p.note ? h('p', null, p.note) : null, h('p', { class: 'small muted' }, t('From {name}', { name: p.by }), ' · ', fmtDate(p.at))))));
}

/** The card in a child's nest: praise the school shared with the family. */
export async function parentPraiseCard(child) {
  const { praise } = await get(`/api/praise?pupilId=${child.id}`).catch(() => ({ praise: [] }));
  if (!praise.length) return null;
  return h('div', { class: 'card stack small-gap' }, h('h2', null, '⭐ ', t('Praise for {name}', { name: child.firstName })),
    h('ul', { class: 'plain-list stack small-gap' }, praise.slice(0, 5).map((p) => h('li', null, h('strong', null, valueLabel(p.value)), p.note ? ` – ${p.note}` : '', h('span', { class: 'small muted' }, ' · ', p.by, ' · ', fmtDate(p.at))))));
}
