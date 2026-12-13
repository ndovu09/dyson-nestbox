// Cover teachers and moving classes up (1.24.0).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, field, modal, busy, confirmBox, fmtDate, query, state, errorText } from '../core.js';
import { howLink } from './common.js';

const day = (n = 0) => { const d = new Date(Date.now() + n * 86400000); return d.toLocaleDateString('sv'); };
const STATE = () => ({ active: ['ok', t('Now')], upcoming: ['', t('Coming')], ended: ['', t('Ended')] });

/** The banner a cover teacher sees on their start page. */
export function coverBanner() {
  const list = state.me?.cover || [];
  if (!list.length) return null;
  return h('p', { class: 'notice' }, '🧑‍🏫 ', list.map((c) => t('You are covering {class} until {date}.', { class: c.name, date: fmtDate(c.endsOn, { weekday: 'long', day: 'numeric', month: 'long' }) })).join(' '));
}

export async function coverPage(main) {
  const q = query();
  const d = await get('/api/cover');
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '🧑‍🏫 ', t('Class cover')), howLink('guides/cover.md')),
    h('p', { class: 'muted' }, t('Give a colleague or a supply teacher one of your classes for a day or a few weeks. From the first day they see the class like its own teacher; after the last day it goes from their list by itself.')));
  if (d.mine.length) main.append(h('div', { class: 'card stack small-gap' }, h('h2', null, t('Classes you are covering')),
    h('ul', null, d.mine.map((c) => h('li', null, c.class?.name, ' · ', fmtDate(c.startsOn), ' – ', fmtDate(c.endsOn), c.grantedBy ? h('span', { class: 'small muted' }, ' · ', t('from {name}', { name: c.grantedBy })) : null)))));
  if (d.classes.length) main.append(h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'button', onclick: () => coverDialog(d, q.class) }, '＋ ', t('Give cover'))));
  const others = d.covers.filter((c) => c.canEdit || c.state === 'ended');
  if (!others.length) { if (d.classes.length) main.append(h('div', { class: 'empty' }, t('No cover planned.'))); return; }
  main.append(h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('thead', null, h('tr', null, h('th', null, t('Class')), h('th', null, t('Who')), h('th', null, t('Days')), h('th', null, ''), h('th', null, ''))),
    h('tbody', null, others.map((c) => h('tr', null,
      h('td', null, c.class?.name), h('td', null, c.user?.name, c.user?.invited ? h('div', { class: 'small muted' }, t('Invited – has not signed in yet')) : null, c.user?.paused ? h('div', { class: 'small muted' }, '⏸ ', t('Account paused')) : null),
      h('td', null, fmtDate(c.startsOn), ' – ', fmtDate(c.endsOn), c.note ? h('div', { class: 'small muted' }, c.note) : null, c.pauseAfter ? h('div', { class: 'small muted' }, t('The account is paused afterwards')) : null),
      h('td', null, h('span', { class: 'pill ' + (STATE()[c.state]?.[0] || '') }, STATE()[c.state]?.[1] || c.state)),
      h('td', null, c.canEdit ? h('div', { class: 'row small-gap' },
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => coverDialog(d, null, c) }, '✏️ ', t('Change')),
        h('button', { class: 'btn ghost small', type: 'button', onclick: async () => {
          if (!(await confirmBox(c.state === 'upcoming' ? t('Call off this cover?') : t('End this cover now? {name} no longer sees the class from now on.', { name: c.user?.name })))) return;
          await post(`/api/cover/${c.id}/end`); go(`/cover?t=${Date.now()}`);
        } }, c.state === 'upcoming' ? t('Call off') : t('End now'))) : null)))))));
}

async function coverDialog(d, classId, edit = null) {
  const { staff } = edit ? { staff: [] } : await get('/api/cover/staff');
  const who = edit ? null : h('select', { required: true }, h('option', { value: '' }, t('Choose…')), staff.map((s) => h('option', { value: s.id }, s.name, s.invited ? ` (${t('invited')})` : '', s.paused ? ' ⏸' : '')));
  const boxes = edit ? [] : d.classes.map((c) => [c, h('input', { type: 'checkbox', checked: String(c.id) === String(classId) || d.classes.length === 1 })]);
  const from = h('input', { type: 'date', value: edit?.startsOn || day(), min: day() });
  const to = h('input', { type: 'date', value: edit?.endsOn || day(), min: day() });
  const note = h('input', { maxlength: 300, value: edit?.note || '', placeholder: t('For example: Mrs Weber on a course') });
  const pause = h('input', { type: 'checkbox', checked: edit ? edit.pauseAfter : false });
  const ok = h('button', { class: 'btn primary', type: 'button' }, edit ? t('Save') : t('Give cover'));
  const close = modal(edit ? t('Change the cover') : t('Give cover'), [
    edit ? h('p', null, h('strong', null, edit.class?.name), ' · ', edit.user?.name) : [
      field(t('Who covers'), who, t('Someone new? An admin first adds them as staff (Admin → Staff); they get an invitation by email.')),
      h('div', { class: 'stack small-gap' }, h('strong', { class: 'small' }, t('Classes')), h('div', { class: 'row wrap' }, boxes.map(([c, b]) => h('label', { class: 'check' }, b, ' ', c.name))))],
    h('div', { class: 'row wrap' }, field(t('First day'), from), field(t('Last day'), to)),
    field(t('Note (optional)'), note),
    d.canPause ? h('label', { class: 'check' }, pause, ' ', t('Pause their account after the last day (for supply teachers who have no class of their own)')) : null,
    h('p', { class: 'small muted' }, t('During the cover they see the class’s work, tasks, mark book and messages like its own teacher. Everything they do is saved under their own name.')),
    h('div', { class: 'row end' }, ok)]);
  ok.addEventListener('click', busy(ok, async () => {
    const b = { startsOn: from.value, endsOn: to.value, note: note.value, ...(d.canPause ? { pauseAfter: pause.checked } : {}) };
    if (edit) await api('PUT', `/api/cover/${edit.id}`, b);
    else {
      const classIds = boxes.filter(([, x]) => x.checked).map(([c]) => c.id);
      if (!who.value || !classIds.length) return toast(t('Please choose a person and at least one class.'), 'error');
      const r = await post('/api/cover', { ...b, userId: Number(who.value), classIds });
      if (r.invited) toast(t('Saved. They have not accepted their invitation yet – ask them to look for the email.'));
    }
    close(); toast(t('Saved.')); go(`/cover?t=${Date.now()}`);
  }));
}

// ---- Moving classes up (admin) ----------------------------------------------------------------------------------------
export async function moveUpPage(main, { nav }) {
  main.append(h('h1', null, t('School admin')), nav('classes'));
  const d = await get('/api/admin/move-up');
  main.append(h('div', { class: 'row between wrap' }, h('h2', null, '⬆️ ', t('Move classes up for the new year')), howLink('guides/move-up.md')),
    h('p', { class: 'muted' }, t('Each class moves on in one step. Choose what happens to each class, then look at the summary before anything changes. Last year’s classes are kept in the archive with the year in their name, so their work stays with last year’s teacher and the admin.')));
  if (d.classes.some((c) => c.fromRoster)) main.append(h('p', { class: 'notice' }, '🔄 ', t('Some classes come from your school’s roster (iSAMS, OneRoster or a file). If the roster already moves children up, use the roster instead of this page.')));
  const label = h('input', { value: d.label, maxlength: 20 });
  const rows = d.classes.map((c) => {
    const how = h('select', { 'aria-label': t('What happens to {class}', { class: c.name }) },
      [['new', t('Moves up to a new class')], ['rename', t('Keeps going under a new name')], ['leave', t('Leaves the school')], ['none', t('Stays as it is')]].map(([v, l]) => h('option', { value: v, selected: v === (c.pupils.length ? 'new' : 'none') }, l)));
    const name = h('input', { value: c.suggestName, maxlength: 80, 'aria-label': t('New name') });
    const year = h('input', { value: c.suggestYear, maxlength: 20, size: 4, 'aria-label': t('Year group') });
    const keep = h('input', { type: 'checkbox', checked: true });
    const staffBoxes = d.staff.map((s) => [s, h('input', { type: 'checkbox', checked: c.staff.some((x) => x.id === s.id) })]);
    const staffList = h('div', { class: 'row wrap small-gap', hidden: true }, staffBoxes.map(([s, b]) => h('label', { class: 'check small' }, b, ' ', s.name)));
    keep.addEventListener('change', () => { staffList.hidden = keep.checked; });
    const per = c.pupils.map((p) => [p, h('select', { 'aria-label': p.name },
      h('option', { value: 'go' }, t('Goes with the class')), h('option', { value: 'stay' }, t('Stays in {class}', { class: c.name })), h('option', { value: 'leave' }, t('Leaves the school')),
      d.classes.filter((o) => o.id !== c.id).map((o) => h('option', { value: `with:${o.id}` }, t('Goes where {class} goes', { class: o.name }))))]);
    const sync = () => { const v = how.value; name.disabled = year.disabled = v === 'leave' || v === 'none'; keep.disabled = v === 'leave' || v === 'none'; };
    how.addEventListener('change', sync); sync();
    const el = h('div', { class: 'card stack small-gap' },
      h('div', { class: 'row between wrap' }, h('strong', null, c.name, c.yearGroup ? h('span', { class: 'small muted' }, ' · ', t('Year {y}', { y: c.yearGroup })) : null), h('span', { class: 'small muted' }, t('{n} children', { n: c.pupils.length }), ' · ', c.staff.map((s) => s.name).join(', ') || t('No teacher'))),
      h('div', { class: 'row wrap' }, field(t('What happens'), how), field(t('New name'), name), field(t('Year group'), year)),
      h('label', { class: 'check small' }, keep, ' ', t('The same teachers')), staffList,
      c.pupils.length ? h('details', null, h('summary', { class: 'small' }, t('Children one by one (staying down, another class, leaving)')),
        h('div', { class: 'stack small-gap move-pupils' }, per.map(([p, sel]) => h('div', { class: 'row between' }, h('span', null, p.name), sel)))) : null);
    return { c, el, read: () => ({
      classId: c.id, how: how.value, name: name.value, yearGroup: year.value, ...(keep.checked ? {} : { staffIds: staffBoxes.filter(([, b]) => b.checked).map(([s]) => s.id) }),
      pupils: Object.fromEntries(per.filter(([, s]) => s.value !== 'go').map(([p, s]) => [p.id, s.value])),
    }) };
  });
  const out = h('div', { class: 'stack' });
  const check = h('button', { class: 'btn primary big', type: 'button' }, '👀 ', t('Show what will change'));
  check.addEventListener('click', busy(check, async () => {
    const plan = rows.map((r) => r.read());
    const s = (await post('/api/admin/move-up', { label: label.value, plan, dryRun: true })).summary;
    const go2 = h('button', { class: 'btn primary big', type: 'button' }, '⬆️ ', t('Move the classes up now'));
    out.replaceChildren(h('div', { class: 'card stack small-gap' }, h('h2', null, t('What will change')),
      h('ul', null,
        s.newClasses.map((x) => h('li', null, t('{from} → new class {to} with {n} children', { from: x.from, to: x.to, n: x.pupils }))),
        s.renamed.map((x) => h('li', null, t('{from} is renamed {to}', { from: x.from, to: x.to }))),
        s.archived.length ? h('li', null, t('Kept in the archive: {names}', { names: s.archived.map((n) => label.value ? `${n} (${label.value})` : n).join(', ') })) : null,
        s.leaving ? h('li', null, t('{n} children leave the school: their families get the Hatch pack, then their work is deleted.', { n: s.leaving })) : null,
        s.staying.length ? h('li', null, t('Staying in their class: {names}', { names: s.staying.join(', ') })) : null),
      h('p', { class: 'small muted' }, t('New classes get new class QR codes: print the new sign-in cards. Families’ and children’s accounts stay as they are.')), h('div', { class: 'row end' }, go2)));
    go2.addEventListener('click', busy(go2, async () => {
      if (!(await confirmBox(t('Move the classes up now? This cannot be undone in one step.'), { ok: t('Move up') }))) return;
      await post('/api/admin/move-up', { label: label.value, plan });
      toast(t('Done. Welcome to the new school year!')); go('/admin/classes');
    }));
    out.scrollIntoView({ behavior: 'smooth' });
  }));
  main.append(h('div', { class: 'card' }, field(t('Name for last year (added to the archived classes)'), label)), h('div', { class: 'stack' }, rows.map((r) => r.el)), h('div', { class: 'row end' }, check), out);
}
