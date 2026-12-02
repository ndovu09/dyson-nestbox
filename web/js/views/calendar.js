// Calendar (1.8.0): school and class events, replies, helpers' sign-ups, parent meetings and a
// private link for the phone's calendar.
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, state, go, toast, errorText, field, busy, modal, confirmBox, fmtDate, appCan } from '../core.js';
import { isStaffRole } from './common.js';

const dayOf = (s) => String(s || '').slice(0, 10);
const timeOf = (s) => (String(s || '').length > 10 ? String(s).slice(11, 16) : '');
const whenText = (e) => {
  const d = fmtDate(dayOf(e.start), { weekday: 'long', day: 'numeric', month: 'long' });
  if (e.allDay) return e.end && dayOf(e.end) !== dayOf(e.start) ? `${d} – ${fmtDate(dayOf(e.end), { weekday: 'long', day: 'numeric', month: 'long' })}` : d;
  return `${d}, ${timeOf(e.start)}${e.end ? '–' + timeOf(e.end) : ''}`;
};
const reload = (path = '/calendar') => go(`${path}?t=${Date.now()}`);

export async function calendarPage(main) {
  const staff = isStaffRole(state.me.user.role);
  const [{ events, today }, meetings] = await Promise.all([get('/api/events'), get('/api/meetings')]);
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '📅 ', t('Calendar')),
    h('div', { class: 'row wrap' },
      staff ? h('button', { class: 'btn primary', type: 'button', onclick: () => editEvent(null) }, '＋ ', t('New event')) : null,
      staff ? h('button', { class: 'btn ghost', type: 'button', onclick: offerMeetings }, '🤝 ', t('Offer meeting times')) : null,
      h('button', { class: 'btn ghost', type: 'button', onclick: phoneCalendar }, '📲 ', t('Add to my phone’s calendar')))));
  main.append(meetingsPart(meetings, staff));
  const upcoming = events.filter((e) => dayOf(e.end || e.start) >= today);
  if (!upcoming.length) { main.append(h('div', { class: 'empty' }, t('Nothing in the calendar yet.'))); return; }
  let month = '';
  const list = h('div', { class: 'stack small-gap' });
  for (const e of upcoming) {
    const m = dayOf(e.start).slice(0, 7);
    if (m !== month) { month = m; list.append(h('h2', { class: 'cal-month' }, fmtDate(m + '-15', { month: 'long', year: 'numeric' }))); }
    const d = new Date(dayOf(e.start) + 'T12:00:00');
    list.append(h('a', { class: 'card cal-item', href: `#/calendar/${e.id}` },
      h('div', { class: 'cal-date', 'aria-hidden': 'true' }, h('span', { class: 'cal-day' }, String(d.getDate())), h('span', { class: 'small' }, fmtDate(dayOf(e.start), { weekday: 'short' }))),
      h('div', { class: 'grow' }, h('strong', null, e.title),
        h('div', { class: 'small muted' }, e.allDay ? t('All day') : `${timeOf(e.start)}${e.end ? '–' + timeOf(e.end) : ''}`, ' · ', e.className || t('Whole school'), e.place ? ' · 📍 ' + e.place : ''),
        h('div', { class: 'small' }, e.myReply ? h('span', { class: 'tag' }, { yes: '✅ ' + t('Coming'), no: '❌ ' + t('Not coming'), maybe: '🤔 ' + t('Maybe') }[e.myReply.answer]) : e.rsvp && !staff ? h('span', { class: 'tag st-pending' }, t('Please reply')) : null,
          e.slots.some((s) => s.mine) ? h('span', { class: 'tag' }, '🙋 ', t('You are helping')) : e.slots.length ? h('span', { class: 'tag' }, '🙋 ', t('Helpers wanted')) : null,
          staff && e.rsvp ? h('span', { class: 'small muted' }, ' ', t('{yes} coming · {no} not · {maybe} maybe', e.replies)) : null))));
  }
  main.append(list);
}

export async function eventPage(main, { id }) {
  const staff = isStaffRole(state.me.user.role);
  let e;
  try { e = (await get(`/api/events/${id}`)).event; } catch { return go('/calendar'); }
  const area = h('div', { class: 'card stack' });
  const draw = () => {
    area.replaceChildren(
      h('h1', null, e.title),
      h('p', { class: 'big-text' }, '🗓 ', whenText(e)),
      e.place ? h('p', null, '📍 ', e.place) : null,
      h('p', { class: 'small muted' }, e.className || t('Whole school')),
      e.body ? h('p', { class: 'pre' }, e.body) : null,
      h('div', { class: 'row wrap' }, calendarButton({ title: e.title, place: e.place, details: e.body, startUtc: e.startUtc, endUtc: e.endUtc, allDay: e.allDay }, `/api/events/${e.id}/ics`),
        e.canEdit ? h('button', { class: 'btn ghost', type: 'button', onclick: () => editEvent(e) }, '✏️ ', t('Edit')) : null,
        e.canEdit ? h('button', { class: 'btn ghost danger-text', type: 'button', onclick: async () => {
          if (await confirmBox(t('Delete this event? People who said yes or offered to help are told.'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/events/${e.id}`); toast(t('Deleted.')); go('/calendar'); }
        } }, '🗑 ', t('Delete')) : null),
      e.rsvp ? replyPart() : null,
      e.slots.length ? slotsPart() : null);
  };
  const replyPart = () => {
    const box = h('div', { class: 'stack small-gap' }, h('h2', null, '✉️ ', t('Will you come?')));
    const people = h('input', { type: 'number', min: 1, max: 20, value: e.myReply?.people || 1, class: 'narrow-input', 'aria-label': t('How many people') });
    const answer = async (a) => {
      try { e = (await post(`/api/events/${e.id}/reply`, { answer: a, people: Number(people.value) || 1 })).event; toast(t('Thank you – saved.')); draw(); } catch (err) { toast(errorText(err), 'error'); }
    };
    box.append(h('div', { class: 'row wrap' },
      [['yes', '✅ ' + t('Yes')], ['maybe', '🤔 ' + t('Maybe')], ['no', '❌ ' + t('No')]].map(([a, label]) => h('button', { class: 'btn' + (e.myReply?.answer === a ? ' primary' : ' ghost'), type: 'button', onclick: () => answer(a) }, label))),
    h('label', { class: 'row small-gap' }, t('How many people (if yes)'), people));
    box.append(h('p', { class: 'small muted' }, t('{yes} coming · {no} not · {maybe} maybe', e.replies)));
    if (staff && e.replies.list?.length) box.append(h('details', null, h('summary', null, t('Who replied')), h('ul', null, e.replies.list.map((x) => h('li', null, x.name, ' – ', { yes: t('Yes') + ` (${x.people})`, no: t('No'), maybe: t('Maybe') }[x.answer])))));
    return box;
  };
  const slotsPart = () => h('div', { class: 'stack small-gap' }, h('h2', null, '🙋 ', t('Helpers wanted')),
    e.slots.map((s) => {
      const full = s.taken >= s.need;
      const btn = h('button', { class: 'btn small' + (s.mine ? ' ghost' : ' primary'), type: 'button', disabled: full && !s.mine }, s.mine ? t('Cancel my help') : full ? t('Full') : t('I can help'));
      btn.addEventListener('click', busy(btn, async () => {
        try { e = (await post(`/api/events/${e.id}/signup`, { slot: s.i, on: !s.mine })).event; draw(); } catch (err) { toast(errorText(err), 'error'); }
      }));
      return h('div', { class: 'row between wrap slot-row' }, h('div', null, h('strong', null, s.label), h('div', { class: 'small muted' }, t('{n} of {m} places taken', { n: s.taken, m: s.need }), staff && s.names?.length ? ' · ' + s.names.join(', ') : '')), btn);
    }));
  draw();
  main.append(h('a', { class: 'btn ghost', href: '#/calendar' }, '← ', t('Calendar')), area);
}

/** "Add to my calendar": the app opens the phone's calendar with the event filled in; browsers get an .ics file. */
function calendarButton(ev, icsUrl) {
  if (appCan('addToCalendar')) {
    return h('button', { class: 'btn ghost', type: 'button', onclick: () => {
      const ok = window.NestboxApp.addToCalendar(JSON.stringify({ title: ev.title, place: ev.place || '', details: ev.details || '', start: Date.parse(ev.startUtc), end: Date.parse(ev.endUtc), allDay: !!ev.allDay }));
      if (!ok) toast(t('Something went wrong. Please try again.'), 'error');
    } }, '📲 ', t('Add to my calendar'));
  }
  return icsUrl ? h('a', { class: 'btn ghost', href: icsUrl, download: icsUrl.split('/').slice(-2, -1)[0] + '.ics' }, '📲 ', t('Add to my calendar')) : null;
}

function editEvent(e) {
  const me = state.me;
  const sel = h('select', { disabled: !!e }, me.user.role === 'admin' ? h('option', { value: '' }, t('Whole school')) : null, (me.classes || []).map((c) => h('option', { value: c.id, selected: e && e.classId === c.id }, c.name)));
  const title = h('input', { required: true, maxlength: 200, value: e?.title || '' });
  const allDay = h('input', { type: 'checkbox', checked: !!e?.allDay });
  const date = h('input', { type: 'date', required: true, value: dayOf(e?.start) || '' });
  const from = h('input', { type: 'time', value: timeOf(e?.start) || '' });
  const to = h('input', { type: 'time', value: timeOf(e?.end) || '' });
  const endDate = h('input', { type: 'date', value: e?.allDay && e?.end ? dayOf(e.end) : '' });
  const times = h('div', { class: 'row wrap' }, field(t('From'), from), field(t('To (optional)'), to));
  const lastDay = field(t('Last day (optional)'), endDate);
  const sync = () => { times.classList.toggle('hidden', allDay.checked); lastDay.classList.toggle('hidden', !allDay.checked); };
  allDay.addEventListener('change', sync); sync();
  const place = h('input', { maxlength: 200, value: e?.place || '' });
  const body = h('textarea', { rows: 4, maxlength: 5000, value: e?.body || '' });
  const rsvp = h('input', { type: 'checkbox', checked: !!e?.rsvp });
  const slotRows = h('div', { class: 'stack small-gap' });
  const addSlot = (s = {}) => {
    const label = h('input', { maxlength: 120, value: s.label || '', placeholder: t('for example: Bake a cake, Help at the stand 14:00–15:00'), 'aria-label': t('Job') });
    const need = h('input', { type: 'number', min: 1, max: 200, value: s.need || 2, class: 'narrow-input', 'aria-label': t('How many helpers') });
    const row = h('div', { class: 'row small-gap slot-edit' }, label, need, h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Remove'), onclick: () => row.remove() }, '✕'));
    row.read = () => ({ label: label.value.trim(), need: Number(need.value) || 1 });
    slotRows.append(row);
  };
  (e?.slots || []).forEach(addSlot);
  const notify = h('input', { type: 'checkbox', checked: true });
  const save = h('button', { class: 'btn primary', type: 'button' }, e ? t('Save') : t('Add to the calendar'));
  const close = modal(e ? t('Edit event') : t('New event'), [
    field(t('For'), sel), field(t('Title'), title),
    h('label', { class: 'check' }, allDay, ' ', t('All day')),
    field(t('Day'), date), times, lastDay, field(t('Place (optional)'), place), field(t('Details (optional)'), body),
    h('label', { class: 'check' }, rsvp, ' ✉️ ', t('Ask families to reply (yes, no, maybe and how many people)')),
    h('div', { class: 'field' }, h('label', null, '🙋 ', t('Helpers wanted (optional)')), slotRows, h('button', { class: 'btn ghost small', type: 'button', onclick: () => addSlot() }, '＋ ', t('Add a job'))),
    h('label', { class: 'check' }, notify, ' 🔔 ', e ? t('Tell families about the change') : t('Tell families about this event')),
    h('div', { class: 'row end' }, save)], { wide: true });
  save.addEventListener('click', busy(save, async () => {
    if (!title.value.trim() || !date.value) { toast(t('Please add a title and a day.'), 'error'); return; }
    if (!allDay.checked && !from.value) { toast(t('Please add a start time, or tick “All day”.'), 'error'); return; }
    const payload = {
      classId: sel.value ? Number(sel.value) : null, title: title.value, allDay: allDay.checked, place: place.value, body: body.value, rsvp: rsvp.checked, notify: notify.checked,
      start: allDay.checked ? date.value : `${date.value}T${from.value}`,
      end: allDay.checked ? (endDate.value || null) : (to.value ? `${date.value}T${to.value}` : null),
      slots: [...slotRows.children].map((r) => r.read()).filter((s) => s.label),
    };
    const r = e ? await api('PUT', `/api/events/${e.id}`, payload) : await post('/api/events', payload);
    close(); toast(t('Saved.')); reload(`/calendar/${r.event.id}`);
  }));
}

// ---- Parent meetings ------------------------------------------------------------------
function meetingsPart({ slots, children }, staff) {
  if (!slots.length) return null;
  const box = h('div', { class: 'card stack small-gap meetings' }, h('h2', null, '🤝 ', t('Parent meetings')));
  const groups = new Map();
  for (const s of slots) { const k = `${s.staffId}:${s.classId}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); }
  for (const list of groups.values()) {
    const first = list[0];
    const kids = children.filter((c) => c.classIds.includes(first.classId));
    const mineList = list.filter((s) => s.mine);
    const kidsLeft = kids.filter((k) => !mineList.some((s) => s.pupilId === k.id));
    box.append(h('h3', null, first.teacher, ' · ', first.className));
    if (!staff) for (const booked of mineList) box.append(h('div', { class: 'notice row between wrap' }, h('span', null, '✅ ', t('Your meeting: {when}', { when: `${fmtDate(dayOf(booked.start), { weekday: 'long', day: 'numeric', month: 'long' })}, ${timeOf(booked.start)}` }), booked.pupil ? ` (${booked.pupil})` : '', booked.place ? ' · 📍 ' + booked.place : ''),
      appCan('addToCalendar') ? calendarButton({ title: `${t('Parent meeting')}: ${booked.teacher}${booked.pupil ? ' – ' + booked.pupil : ''}`, place: booked.place, details: '', startUtc: booked.startUtc, endUtc: new Date(Date.parse(booked.startUtc) + booked.minutes * 60000).toISOString(), allDay: false }, null) : null));
    let day = '';
    const wrap = h('div', { class: 'stack small-gap' });
    for (const s of list) {
      if (dayOf(s.start) !== day) { day = dayOf(s.start); wrap.append(h('p', { class: 'strong' }, fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' }), s.place ? h('span', { class: 'small muted' }, ' · 📍 ', s.place) : null)); }
      wrap.append(slotRow(s, staff, kidsLeft));
    }
    box.append(wrap);
  }
  return box;
}
function slotRow(s, staff, kids) {
  const label = h('span', { class: 'slot-time' }, timeOf(s.start), ` (${s.minutes} min)`);
  if (staff) {
    return h('div', { class: 'row between wrap slot-row' + (s.free ? '' : ' taken') }, h('span', null, label, ' ', s.free ? h('span', { class: 'muted' }, t('free')) : h('strong', null, s.pupil || '', ' – ', s.bookedBy || '')),
      s.canManage ? h('div', { class: 'row' },
        !s.free ? h('button', { class: 'btn ghost small', type: 'button', onclick: async () => { if (await confirmBox(t('Cancel this booking? The family is told.'))) { await post(`/api/meetings/slots/${s.id}/cancel`, {}); reload(); } } }, t('Cancel booking')) : null,
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Delete'), onclick: async () => { if (await confirmBox(s.free ? t('Delete this time?') : t('Delete this time? The family is told.'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/meetings/slots/${s.id}`); reload(); } } }, '🗑')) : null);
  }
  if (s.mine) return h('div', { class: 'row between slot-row mine' }, h('span', null, label, ' ✅ ', s.pupil || ''),
    h('button', { class: 'btn ghost small', type: 'button', onclick: async () => { if (await confirmBox(t('Cancel your meeting?'))) { await post(`/api/meetings/slots/${s.id}/cancel`, {}); reload(); } } }, t('Cancel')));
  if (!s.free) return h('div', { class: 'row slot-row taken' }, label, ' ', h('span', { class: 'muted' }, t('taken')));
  const book = h('button', { class: 'btn primary small', type: 'button', disabled: !kids.length }, t('Book'));
  book.addEventListener('click', busy(book, async () => {
    let pupilId = kids[0]?.id;
    if (kids.length > 1) {
      pupilId = await new Promise((res) => {
        const close = modal(t('Which child is this meeting about?'), h('div', { class: 'stack' }, kids.map((k) => h('button', { class: 'btn ghost', type: 'button', onclick: () => { close(); res(k.id); } }, k.name))));
      });
    }
    try { await post(`/api/meetings/slots/${s.id}/book`, { pupilId }); toast(t('Booked. The teacher has been told.')); reload(); }
    catch (err) { toast(err.code === 'already_booked' ? t('You have already booked a time with this teacher. Cancel it first to choose another.') : err.code === 'slot_taken' ? t('Sorry, someone has just booked this time.') : errorText(err), 'error'); if (err.code === 'slot_taken') reload(); }
  }));
  return h('div', { class: 'row between slot-row' }, label, book);
}
function offerMeetings() {
  const sel = h('select', null, (state.me.classes || []).map((c) => h('option', { value: c.id }, c.name)));
  const date = h('input', { type: 'date', required: true, min: new Date().toLocaleDateString('sv') });
  const from = h('input', { type: 'time', value: '15:30' });
  const to = h('input', { type: 'time', value: '18:00' });
  const minutes = h('input', { type: 'number', min: 5, max: 60, value: 10, class: 'narrow-input' });
  const gap = h('input', { type: 'number', min: 0, max: 30, value: 0, class: 'narrow-input' });
  const place = h('input', { maxlength: 200, placeholder: t('for example: Classroom 2, or a video call') });
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Offer these times'));
  const close = modal(t('Offer meeting times'), [
    h('p', null, t('Families of the class book one time each. They see which times are free, never who booked the others.')),
    field(t('Class'), sel), field(t('Day'), date), h('div', { class: 'row wrap' }, field(t('From'), from), field(t('Until'), to)),
    h('div', { class: 'row wrap' }, field(t('Minutes each'), minutes), field(t('Break between (minutes)'), gap)), field(t('Place (optional)'), place),
    h('div', { class: 'row end' }, save)]);
  save.addEventListener('click', busy(save, async () => {
    if (!date.value) { toast(t('Please choose a day.'), 'error'); return; }
    const r = await post('/api/meetings/slots', { classId: Number(sel.value), date: date.value, from: from.value, to: to.value, minutes: Number(minutes.value), gap: Number(gap.value), place: place.value });
    close(); toast(t('{n} times offered. Families have been told.', { n: r.created })); reload();
  }));
}

// ---- Private calendar link ----------------------------------------------------------------
async function phoneCalendar() {
  const st = await get('/api/calendar/feed');
  const out = h('div', { class: 'stack small-gap' });
  const make = h('button', { class: 'btn primary', type: 'button' }, st.active ? t('Make a new link') : t('Make my calendar link'));
  const stop = h('button', { class: 'btn ghost danger-text', type: 'button' }, t('Stop my link'));
  stop.classList.toggle('hidden', !st.active);
  make.addEventListener('click', busy(make, async () => {
    const r = await post('/api/calendar/feed', {});
    const input = h('input', { readonly: true, value: r.url, class: 'grow', 'aria-label': t('Calendar link') });
    out.replaceChildren(
      h('p', { class: 'notice' }, t('Keep this link private: anyone who has it can see your school calendar. Making a new link stops this one.')),
      h('div', { class: 'row small-gap' }, input, h('button', { class: 'btn small', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(r.url); toast(t('Copied.')); } catch { input.select(); } } }, t('Copy'))),
      h('a', { class: 'btn ghost', href: r.webcal }, '📲 ', t('Open in my calendar app')));
    stop.classList.remove('hidden');
  }));
  stop.addEventListener('click', busy(stop, async () => { await api('DELETE', '/api/calendar/feed'); out.replaceChildren(h('p', null, t('Your link has been stopped.'))); stop.classList.add('hidden'); }));
  modal(t('Add to my phone’s calendar'), [
    h('p', null, t('Your phone’s calendar (Google Calendar, Apple Calendar, Outlook…) can show the school events and your meetings. It checks for changes by itself.')),
    h('p', { class: 'small muted' }, t('Android: Google Calendar on a phone cannot follow a link by itself. Either add the link once in Google Calendar on a computer (Other calendars → From URL) – it then appears on your phone too – or install the free app ICSx⁵.')),
    st.active ? h('p', { class: 'small muted' }, t('You already have a link. For your privacy we cannot show it again; make a new one if you need it.')) : null,
    out, h('div', { class: 'row wrap' }, make, stop)]);
}
