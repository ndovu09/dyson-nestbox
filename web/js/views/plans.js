// Individual learning plans (1.27.0): staff write and review them; families see a plan the school shares with them and
// can comment; a child can see their own targets in their own words.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, field, modal, busy, confirmBox, fmtDate, query, state } from '../core.js';
import { howLink } from './common.js';

const TSTATUS = () => ({ working: ['', t('Working on it')], achieved: ['ok', t('Achieved')], changed: ['', t('Changed')] });
const NOTE = () => ({ review: t('Review'), staff: t('Staff only'), voice: t('What the child says'), family: t('From the family') });

/** The class tab: who has a plan, and when it is to be reviewed. */
export async function plansTab(body, classId) {
  const [d, cls] = await Promise.all([get(`/api/plans?classId=${classId}`), get(`/api/classes/${classId}`)]);
  const pick = h('select', { 'aria-label': t('Child') }, h('option', { value: '' }, t('Child…')), cls.pupils.filter((p) => !p.sample).map((p) => h('option', { value: p.id }, p.name)));
  body.append(h('div', { class: 'card stack small-gap' },
    h('div', { class: 'row between wrap' }, h('h2', null, '🧩 ', t('Learning plans')), howLink('guides/plans.md')),
    h('p', { class: 'small muted' }, t('Plans for children who need extra support: what helps them, targets, and reviews. Only the staff who teach the child, plan leads and admins can open them, and each time is logged. Families see a plan only if you share it.')),
    h('div', { class: 'row wrap small-gap inline-selects' }, pick, h('button', { class: 'btn primary', type: 'button', onclick: () => pick.value && go(`/plan/${pick.value}?class=${classId}&new=1`) }, '＋ ', t('New plan')))));
  if (!d.plans.length) { body.append(h('div', { class: 'empty' }, t('No learning plans in this class.'))); return; }
  body.append(h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('thead', null, h('tr', null, h('th', null, t('Child')), h('th', null, t('Plan')), h('th', null, t('Review')), h('th', null, ''))),
    h('tbody', null, d.plans.map((p) => h('tr', { class: p.status === 'closed' ? 'muted' : null },
      h('td', null, h('a', { href: `#/plan/${p.pupilId}?class=${classId}` }, p.avatar, ' ', p.pupil)), h('td', null, p.title, p.status === 'closed' ? ` (${t('closed')})` : ''),
      h('td', null, p.reviewOn ? h('span', { class: 'pill ' + (p.reviewOn < d.today ? 'warn' : '') }, fmtDate(p.reviewOn)) : '–'),
      h('td', null, p.familyCanSee ? h('span', { class: 'small muted' }, '👪 ', t('Shared with the family')) : null)))))));
}

function targetEditor(list) {
  const box = h('div', { class: 'stack small-gap' });
  const draw = () => box.replaceChildren(...list.map((x, i) => {
    const inp = (k, ph, rows) => { const el = rows ? h('textarea', { rows, placeholder: ph }, x[k] || '') : h('input', { value: x[k] || '', placeholder: ph }); el.addEventListener('input', () => { x[k] = el.value; }); return el; };
    const st = h('select', { 'aria-label': t('Status') }, Object.entries(TSTATUS()).map(([k, [, l]]) => h('option', { value: k, selected: k === x.status }, l)));
    st.addEventListener('change', () => { x.status = st.value; });
    return h('div', { class: 'card stack small-gap target-edit' },
      h('div', { class: 'row between' }, h('strong', null, t('Target {n}', { n: i + 1 })), h('button', { class: 'linklike small', type: 'button', 'aria-label': t('Remove'), onclick: () => { list.splice(i, 1); draw(); } }, '✕')),
      field(t('Target'), inp('text', t('For example: reads and writes CVC words'))), field(t('In the child’s words (optional)'), inp('pupilText', t('I can read short words')), t('Shown to the child if you let them see their targets.')),
      field(t('How we will help'), inp('strategies', '', 2)), h('div', { class: 'row wrap' }, field(t('How we will know'), inp('measure', '')), field(t('Status'), st)));
  }), h('button', { class: 'btn ghost', type: 'button', onclick: () => { list.push({ text: '', status: 'working' }); draw(); } }, '＋ ', t('Add a target')));
  draw();
  return box;
}

/** A child's plans (staff). */
export async function planPage(main, { pupilId }) {
  const q = query();
  const classId = q.class;
  const d = await get(`/api/plans/pupil/${pupilId}`);
  const reload = () => go(`/plan/${pupilId}?class=${classId || ''}&t=${Date.now()}`);
  main.append(h('div', { class: 'row between wrap no-print' }, classId ? h('a', { class: 'btn ghost', href: `#/class/${classId}/plans` }, '← ', t('Learning plans')) : h('span'),
    h('button', { class: 'btn ghost', type: 'button', onclick: () => window.print() }, '🖨 ', t('Print'))),
    h('h1', null, d.pupil.avatar, ' ', d.pupil.name));
  const edit = (p = null) => {
    const v = p ? structuredClone(p) : { title: t('Learning plan'), targets: [{ text: '', status: 'working' }], status: 'active' };
    const title = h('input', { maxlength: 120, value: v.title });
    const ta = (k, rows = 3) => h('textarea', { rows }, v[k] || '');
    const strengths = ta('strengths'), needs = ta('needs'), support = ta('support', 2), helps = ta('helps', 2);
    const review = h('input', { type: 'date', value: v.reviewOn || '' });
    const fam = h('input', { type: 'checkbox', checked: v.familyCanSee }), kid = h('input', { type: 'checkbox', checked: v.pupilCanSee });
    const status = h('select', { 'aria-label': t('Status') }, [['active', t('Active')], ['closed', t('Closed')]].map(([k, l]) => h('option', { value: k, selected: k === v.status }, l)));
    const ok = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
    const close = modal(p ? p.title : t('New plan'), [
      field(t('Title'), title), field(t('Strengths'), strengths), field(t('What is hard'), needs), field(t('What helps'), helps, t('Children see this if you let them see their targets.')),
      field(t('Support (who, when, how often)'), support), h('h3', null, t('Targets')), targetEditor(v.targets),
      h('div', { class: 'row wrap' }, field(t('Review on'), review), field(t('Status'), status)),
      h('label', { class: 'check' }, fam, t('Share with the family (they can read it and add a comment; staff-only notes stay hidden)')),
      h('label', { class: 'check' }, kid, t('Let the child see their targets in their own words')),
      h('div', { class: 'row end' }, ok)], { wide: true });
    ok.addEventListener('click', busy(ok, async () => {
      const body = { title: title.value, strengths: strengths.value, needs: needs.value, support: support.value, helps: helps.value, targets: v.targets.filter((x) => x.text?.trim()), reviewOn: review.value || null, familyCanSee: fam.checked, pupilCanSee: kid.checked, status: status.value };
      if (p) await api('PUT', `/api/plans/${p.id}`, body); else await post('/api/plans', { ...body, pupilId: Number(pupilId) });
      close(); reload();
    }));
  };
  main.append(h('div', { class: 'row wrap no-print' }, h('button', { class: 'btn primary', type: 'button', onclick: () => edit() }, '＋ ', t('New plan'))));
  if (q.new && !d.plans.length) edit();
  if (!d.plans.length) { main.append(h('div', { class: 'empty' }, t('No learning plan yet.'))); return; }
  for (const p of d.plans) main.append(planCard(p, { staff: true, onEdit: () => edit(p), onChange: reload }));
}

/** One plan, for staff or a family. */
function planCard(p, { staff = false, onEdit, onChange } = {}) {
  const sec = (label, text) => (text ? h('div', null, h('h3', null, label), h('p', { class: 'pre-wrap' }, text)) : null);
  const noteAsk = staff ? t('What has changed? What next?') : t('Your comment for the school');
  const noteText = h('textarea', { rows: 2, maxlength: 4000, placeholder: noteAsk, 'aria-label': noteAsk });
  const kind = h('select', { 'aria-label': t('Kind') }, ['review', 'voice', 'staff'].map((k) => h('option', { value: k }, NOTE()[k])));
  const add = h('button', { class: 'btn', type: 'button' }, staff ? t('Add') : t('Send'));
  add.addEventListener('click', busy(add, async () => { if (!noteText.value.trim()) return; await post(`/api/plans/${p.id}/notes`, { text: noteText.value, kind: kind.value }); toast(t('Saved.')); onChange?.(); }));
  return h('div', { class: 'card stack plan-card' + (p.status === 'closed' ? ' closed' : '') },
    h('div', { class: 'row between wrap' }, h('h2', null, '🧩 ', p.title, p.status === 'closed' ? ` (${t('closed')})` : ''),
      staff ? h('div', { class: 'row small-gap no-print' }, p.familyCanSee ? h('span', { class: 'pill' }, '👪 ', t('Shared with the family')) : null,
        h('button', { class: 'btn ghost small', type: 'button', onclick: onEdit }, '✏️ ', t('Change')),
        h('button', { class: 'linklike small danger-text', type: 'button', onclick: async () => { if (await confirmBox(t('Delete this plan and its reviews?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/plans/${p.id}`); onChange?.(); } } }, '🗑')) : null),
    h('p', { class: 'small muted' }, p.createdBy ? t('Written by {name}', { name: p.createdBy }) : '', p.reviewOn ? ` · ${t('Review on {date}', { date: fmtDate(p.reviewOn) })}` : ''),
    sec(t('Strengths'), p.strengths), sec(t('What is hard'), p.needs), sec(t('What helps'), p.helps), sec(t('Support (who, when, how often)'), p.support),
    p.targets.length ? h('div', null, h('h3', null, t('Targets')), h('ol', { class: 'stack small-gap' }, p.targets.map((x) => h('li', null,
      h('strong', null, x.text), ' ', h('span', { class: 'pill ' + (TSTATUS()[x.status]?.[0] || '') }, TSTATUS()[x.status]?.[1] || x.status),
      x.strategies ? h('div', { class: 'small' }, t('How we will help'), ': ', x.strategies) : null, x.measure ? h('div', { class: 'small muted' }, t('How we will know'), ': ', x.measure) : null)))) : null,
    p.notes?.length ? h('div', null, h('h3', null, t('Reviews and comments')), h('ul', { class: 'plain-list stack small-gap' }, p.notes.map((n) => h('li', { class: 'plan-note note-' + n.kind },
      h('div', { class: 'small muted' }, fmtDate(n.on), ' · ', NOTE()[n.kind] || n.kind, ' · ', n.by), h('p', { class: 'pre-wrap' }, n.text))))) : null,
    h('div', { class: 'stack small-gap no-print' }, staff ? h('div', { class: 'row wrap small-gap inline-selects' }, kind) : null, noteText, h('div', null, add)));
}

/** The card in a child's nest, when the school has shared a plan with the family. */
export async function parentPlanCard(child) {
  const { plans } = await get(`/api/plans/pupil/${child.id}`).catch(() => ({ plans: [] }));
  if (!plans.length) return null;
  return h('details', { class: 'card' }, h('summary', null, '🧩 ', t('Learning plan for {name}', { name: child.firstName })),
    h('div', { class: 'stack' }, plans.map((p) => planCard(p, { onChange: () => go(`/child/${child.id}?t=${Date.now()}`) }))));
}

/** A child's own targets (pupils). */
export async function pupilTargets(main) {
  const { plans } = await get(`/api/plans/pupil/${state.me.user.id}`);
  main.append(h('h1', null, '🎯 ', t('My targets')));
  if (!plans.length) return main.append(h('div', { class: 'empty big-text' }, t('No targets here yet.')));
  for (const p of plans) {
    main.append(h('div', { class: 'card stack' },
      p.targets.map((x) => h('p', { class: 'big-text' }, x.status === 'achieved' ? '🌟 ' : '🎯 ', x.text, x.status === 'achieved' ? h('span', { class: 'pill ok' }, ' ', t('Done!')) : null)),
      p.helps ? h('p', { class: 'muted' }, '💡 ', t('What helps me:'), ' ', p.helps) : null));
  }
}
