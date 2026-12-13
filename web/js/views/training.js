// Staff training and policies (1.27.0): what each member of staff has read or done, when it runs out, and who still
// has something to do. The courses themselves are elsewhere – a link or a file says where.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, field, modal, busy, confirmBox, fmtDate, state, upload } from '../core.js';
import { howLink } from './common.js';
import { pickFile } from '../media.js';

const STATE = () => ({ done: ['ok', '✓', t('Done')], due_soon: ['warn', '⏳', t('Runs out soon')], todo: ['', '○', t('To do')], overdue: ['bad', '!', t('Overdue')] });
const ROLE = () => ({ admin: t('Admins'), teacher: t('Teachers'), support: t('Support staff'), specialist: t('Specialist teachers') });
const KIND = () => ({ policy: t('Policy to read'), course: t('Training to do') });

function tabs(active, lead) {
  const L = (href, key, label) => h('a', { class: 'tab' + (active === key ? ' on' : ''), href }, label);
  return h('div', { class: 'row between wrap' }, h('h1', null, '🎓 ', t('Training and policies')), howLink('guides/training.md'),
    lead ? h('nav', { class: 'tabs' }, L('#/training', 'mine', t('Mine')), L('#/training/everyone', 'everyone', t('Everyone')), L('#/training/manage', 'manage', t('Manage'))) : null);
}
const stateLine = (s) => {
  const [cls, icon, label] = STATE()[s.state] || ['', '', s.state];
  const when = s.state === 'done' || s.state === 'due_soon' ? (s.expires ? t('until {date}', { date: fmtDate(s.expires) }) : fmtDate(s.doneOn)) : s.due ? t('by {date}', { date: fmtDate(s.due) }) : '';
  return h('span', { class: 'pill ' + cls }, icon, ' ', label, when ? ` · ${when}` : '');
};

export async function myTraining(main) {
  const d = await get('/api/training/mine');
  main.append(tabs('mine', d.lead));
  if (!d.items.length) { main.append(h('div', { class: 'empty' }, d.lead ? t('Nothing yet. Add the policies staff must read and the training they need under Manage.') : t('Nothing for you to read or do at the moment.'))); return; }
  const order = { overdue: 0, due_soon: 1, todo: 2, done: 3 };
  main.append(h('div', { class: 'stack' }, [...d.items].sort((a, b) => order[a.state] - order[b.state]).map((i) => {
    const act = h('button', { class: 'btn ' + (i.state === 'done' ? 'ghost' : 'primary'), type: 'button' }, i.kind === 'policy' ? t('I have read and understood it') : t('I have done this training'));
    act.addEventListener('click', () => {
      if (i.kind === 'policy') {
        confirmBox(t('I have read and understood “{title}”.', { title: i.title }), { ok: t('Yes') }).then(async (yes) => { if (yes) { await post(`/api/training/${i.id}/done`, {}); go(`/training?t=${Date.now()}`); } });
        return;
      }
      const day = h('input', { type: 'date', value: d.today, max: d.today });
      let fileId = null;
      const fileBtn = h('button', { class: 'btn ghost small', type: 'button' }, '📎 ', t('Add the certificate (optional)'));
      fileBtn.addEventListener('click', busy(fileBtn, async () => { const f = await pickFile('application/pdf,image/*'); if (!f) return; fileId = (await upload('training_file', f, f.name)).id; fileBtn.textContent = '✓ ' + f.name; }));
      const ok = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
      const close = modal(i.title, [field(t('Finished on'), day), fileBtn, h('div', { class: 'row end' }, ok)]);
      ok.addEventListener('click', busy(ok, async () => { await post(`/api/training/${i.id}/done`, { doneOn: day.value, fileId }); close(); go(`/training?t=${Date.now()}`); }));
    });
    return h('div', { class: 'card stack small-gap' },
      h('div', { class: 'row between wrap' }, h('strong', null, i.kind === 'policy' ? '📜 ' : '🎓 ', i.title), stateLine(i)),
      i.description ? h('p', { class: 'small' }, i.description) : null,
      h('div', { class: 'row wrap small-gap' }, i.link ? h('a', { class: 'btn ghost small', href: i.link, target: '_blank', rel: 'noopener' }, '🔗 ', i.kind === 'policy' ? t('Open the policy') : t('Open the course')) : null,
        i.file ? h('a', { class: 'btn ghost small', href: i.file, target: '_blank', rel: 'noopener' }, '📄 ', t('Open the file')) : null,
        i.everyMonths ? h('span', { class: 'small muted' }, t('Again every {n} months', { n: i.everyMonths })) : null),
      i.state === 'done' && !i.everyMonths ? null : h('div', null, act));
  })));
}

export async function everyone(main) {
  const d = await get('/api/training/matrix');
  main.append(tabs('everyone', true));
  if (!d.items.length) { main.append(h('div', { class: 'empty' }, t('Nothing yet. Add the policies staff must read and the training they need under Manage.'))); return; }
  main.append(h('div', { class: 'row end' }, h('a', { class: 'btn ghost', href: '/api/training/matrix?format=csv', download: '' }, '⬇ ', t('Spreadsheet (CSV)'))));
  const overdue = d.staff.filter((s) => s.cells.some((c) => c && c.state === 'overdue')).length;
  main.append(h('p', { class: overdue ? 'notice' : 'small muted' }, overdue ? t('{n} people have something overdue. They get a reminder e-mail once a week.', { n: overdue }) : t('Nobody has anything overdue.')));
  main.append(h('div', { class: 'table-wrap' }, h('table', { class: 'table training-matrix' },
    h('thead', null, h('tr', null, h('th', null, t('Name')), d.items.map((i) => h('th', { scope: 'col' }, i.title, h('br'), h('span', { class: 'small muted' }, KIND()[i.kind]))))),
    h('tbody', null, d.staff.map((s) => h('tr', null, h('th', { scope: 'row' }, s.name, h('div', { class: 'small muted' }, ROLE()[s.role] || s.role)),
      s.cells.map((c) => h('td', null, c ? [stateLine(c), c.recordId ? h('button', { class: 'linklike small', type: 'button', 'aria-label': t('Remove this record'), onclick: async () => { if (await confirmBox(t('Remove this record for {name}?', { name: s.name }))) { await api('DELETE', `/api/training/records/${c.recordId}`); go(`/training/everyone?t=${Date.now()}`); } } }, ' ✕') : null, c.file ? h('a', { href: c.file, target: '_blank', rel: 'noopener', class: 'small' }, ' 📄') : null] : h('span', { class: 'muted' }, '–')))))))));
}

function itemDialog(roles, i = null) {
  const v = i || { kind: 'policy', everyMonths: 12, dueDays: 30, forRoles: roles, active: true };
  const kind = h('select', null, Object.entries(KIND()).map(([k, l]) => h('option', { value: k, selected: k === v.kind }, l)));
  const title = h('input', { maxlength: 160, value: v.title || '' });
  const desc = h('textarea', { rows: 2, maxlength: 2000 }, v.description || '');
  const link = h('input', { type: 'url', placeholder: 'https://…', value: v.link || '' });
  const every = h('input', { type: 'number', min: 0, max: 120, value: v.everyMonths, class: 'short' });
  const due = h('input', { type: 'number', min: 1, max: 365, value: v.dueDays, class: 'short' });
  const roleBoxes = roles.map((r) => ({ r, box: h('input', { type: 'checkbox', checked: v.forRoles.includes(r) }) }));
  const active = h('input', { type: 'checkbox', checked: v.active });
  let fileId;
  const fileBtn = h('button', { class: 'btn ghost small', type: 'button' }, '📄 ', v.file ? t('Replace the file') : t('Add a file (PDF)'));
  fileBtn.addEventListener('click', busy(fileBtn, async () => { const f = await pickFile('application/pdf'); if (!f) return; fileId = (await upload('policy_file', f, f.name)).id; fileBtn.textContent = '✓ ' + f.name; }));
  const ok = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  const close = modal(i ? i.title : t('Add a policy or training'), [
    h('div', { class: 'row wrap' }, field(t('Kind'), kind), field(t('Title'), title)), field(t('Description (optional)'), desc),
    h('div', { class: 'row wrap' }, field(t('Link (optional)'), link), field(t('File (optional)'), fileBtn)),
    h('div', { class: 'row wrap' }, field(t('Again every … months'), every, t('0 = once only')), field(t('Days to do it'), due, t('For new staff, from the day they joined'))),
    h('fieldset', null, h('legend', null, t('For')), h('div', { class: 'chips' }, roleBoxes.map(({ r, box }) => h('label', { class: 'chip' }, box, ROLE()[r] || r)))),
    h('label', { class: 'check' }, active, t('In use (untick to keep the records but stop asking)')),
    h('div', { class: 'row end' }, ok)], { wide: true });
  ok.addEventListener('click', busy(ok, async () => {
    const body = { kind: kind.value, title: title.value, description: desc.value, link: link.value.trim(), everyMonths: Number(every.value) || 0, dueDays: Number(due.value) || 30, forRoles: roleBoxes.filter((x) => x.box.checked).map((x) => x.r), active: active.checked, ...(fileId ? { fileId } : {}) };
    if (i) await api('PUT', `/api/training/${i.id}`, body); else await post('/api/training', body);
    close(); go(`/training/manage?t=${Date.now()}`);
  }));
}

function recordDialog(i, staff) {
  const day = h('input', { type: 'date', value: new Date().toLocaleDateString('sv') });
  const note = h('input', { maxlength: 300, placeholder: t('For example: In school, with the Red Cross') });
  const boxes = staff.map((s) => ({ s, box: h('input', { type: 'checkbox' }) }));
  const ok = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  const close = modal(t('Record “{title}” for several people', { title: i.title }), [field(t('Done on'), day), field(t('Note'), note),
    h('div', { class: 'chips' }, boxes.map(({ s, box }) => h('label', { class: 'chip' }, box, s.name))), h('div', { class: 'row end' }, ok)], { wide: true });
  ok.addEventListener('click', busy(ok, async () => {
    const r = await post(`/api/training/${i.id}/record`, { userIds: boxes.filter((b) => b.box.checked).map((b) => b.s.id), doneOn: day.value, note: note.value });
    toast(t('Recorded for {n}.', { n: r.recorded })); close();
  }));
}

export async function manage(main) {
  const [d, m] = await Promise.all([get('/api/training'), get('/api/training/matrix')]);
  main.append(tabs('manage', true));
  main.append(h('div', { class: 'card stack' }, h('div', { class: 'row between wrap' }, h('h2', null, t('Policies and training')), h('button', { class: 'btn primary', type: 'button', onclick: () => itemDialog(d.roles) }, '＋ ', t('Add'))),
    d.items.length ? h('ul', { class: 'plain-list stack small-gap' }, d.items.map((i) => h('li', { class: 'row between wrap' + (i.active ? '' : ' muted') },
      h('span', null, i.kind === 'policy' ? '📜 ' : '🎓 ', h('strong', null, i.title), h('span', { class: 'small muted' }, ' · ', i.everyMonths ? t('every {n} months', { n: i.everyMonths }) : t('once'), ' · ', i.forRoles.map((r) => ROLE()[r] || r).join(', '), ' · ', t('{n} done', { n: i.done }))),
      h('span', { class: 'row small-gap' },
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => recordDialog(i, m.staff) }, '✍ ', t('Record for several')),
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => itemDialog(d.roles, i) }, '✏️ ', t('Change')),
        h('button', { class: 'linklike small danger-text', type: 'button', onclick: async () => { if (await confirmBox(t('Delete “{title}” and every record of it?', { title: i.title }), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/training/${i.id}`); go(`/training/manage?t=${Date.now()}`); } } }, '🗑'))))) : h('p', { class: 'muted' }, t('Nothing yet. For example: the child protection policy (every year), the online safety policy, first aid (every three years).'))));
  if (state.me.user.role === 'admin') {
    const leads = await get('/api/training-leads');
    const tBoxes = leads.staff.map((s) => ({ s, box: h('input', { type: 'checkbox', checked: s.trainingLead }) }));
    const pBoxes = leads.staff.map((s) => ({ s, box: h('input', { type: 'checkbox', checked: s.planLead }) }));
    const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
    save.addEventListener('click', busy(save, async () => {
      await api('PUT', '/api/training-leads', { userIds: tBoxes.filter((b) => b.box.checked).map((b) => b.s.id) });
      await api('PUT', '/api/plan-leads', { userIds: pBoxes.filter((b) => b.box.checked).map((b) => b.s.id) });
      toast(t('Saved.'));
    }));
    main.append(h('div', { class: 'card stack' }, h('h2', null, t('Leads (admins choose)')),
      h('p', { class: 'small muted' }, t('Training leads manage this page and see everyone’s records. Plan leads (for example the inclusion coordinator) can open every learning plan in the school. Admins always can.')),
      h('h3', null, t('Training leads')), h('div', { class: 'chips' }, tBoxes.map(({ s, box }) => h('label', { class: 'chip' }, box, s.name))),
      h('h3', null, t('Plan leads')), h('div', { class: 'chips' }, pBoxes.map(({ s, box }) => h('label', { class: 'chip' }, box, s.name))),
      h('div', null, save)));
  }
}
