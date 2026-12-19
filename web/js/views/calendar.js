// Calendar (1.8.0): school and class events, replies, helpers' sign-ups, parent meetings and a
// private link for the phone's calendar.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, state, go, toast, errorText, field, fieldError, busy, modal, confirmBox, fmtDate, appCan, featureOn } from '../core.js';
import { isStaffRole } from './common.js';
import { lowData } from '../lowdata.js';
import { pollMs } from '../offline-rules.js';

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
  // 1.16.2: events and parent meetings can each be switched off by the school
  const noMeetings = { slots: [], children: [], evenings: [], waitlist: [], video: { available: false } };
  const [{ events, today }, meetings] = await Promise.all([
    featureOn('calendar') ? get('/api/events') : { events: [], today: new Date().toISOString().slice(0, 10) },
    featureOn('meetings') ? get('/api/meetings') : noMeetings]);
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '📅 ', t('Calendar')),
    h('div', { class: 'row wrap' },
      staff && featureOn('calendar') ? h('button', { class: 'btn primary', type: 'button', onclick: () => editEvent(null) }, '＋ ', t('New event')) : null,
      staff && featureOn('meetings') ? h('button', { class: 'btn ghost', type: 'button', onclick: () => offerMeetings(meetings) }, '🤝 ', t('Offer meeting times')) : null,
      meetings.canPlanEvenings ? h('button', { class: 'btn ghost', type: 'button', onclick: () => planEvening(meetings) }, '🌙 ', t('Plan a parents’ evening')) : null,
      featureOn('calendar') ? h('button', { class: 'btn ghost', type: 'button', onclick: phoneCalendar }, '📲 ', t('Add to my phone’s calendar')) : null)));
  // 1.16.0: the meetings keep themselves up to date while the page is open
  const holder = h('div', null, meetingsPart(meetings, staff));
  main.append(holder);
  if (featureOn('meetings')) keepFresh(holder, '/api/meetings', meetings, (d) => holder.replaceChildren(...[meetingsPart(d, staff)].filter(Boolean)));
  if (!staff && featureOn('meetings')) {
    const notes = (await get('/api/meetings/notes').catch(() => ({ notes: [] }))).notes;
    if (notes.length) main.append(h('details', { class: 'card stack small-gap' }, h('summary', null, h('strong', null, '📝 ', t('Summaries from your meetings ({n})', { n: notes.length }))),
      notes.map((n) => h('div', { class: 'stack small-gap' }, h('p', { class: 'small muted' }, `${fmtDate(n.met.slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' })} · ${n.teacher} · ${n.pupil}`), h('p', { class: 'pre' }, n.shared)))));
  }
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
    // 1.35.1: the words also go under the field that is missing, and the form scrolls back up to it.
    if (!title.value.trim() || !date.value) { fieldError(title.value.trim() ? date : title, t('Please add a title and a day.')); return; }
    if (!allDay.checked && !from.value) { fieldError(from, t('Please add a start time, or tick “All day”.')); return; }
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

// ---- Parent meetings and parents' evenings (1.8.0, 1.14.0) -----------------------------------------
const MODE_ICON = { in_person: '🏫', video: '📹', both: '🏫📹' };
const modeText = (m) => ({ in_person: t('In person'), video: t('Video call'), both: t('In person or video call') }[m] || t('In person'));
const LANG_NAMES = { en: 'English', fr: 'Français', de: 'Deutsch', lb: 'Lëtzebuergesch', pt: 'Português', it: 'Italiano' };
const dayText = (d) => fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' });
const joinable = (s) => s.call && Date.now() >= Date.parse(s.call.opensUtc) - 10 * 60000 && Date.now() <= Date.parse(s.call.endsUtc);

function meetingsPart(m, staff) {
  const { slots, children, evenings = [], waitlist = [] } = m;
  if (!slots.length && !evenings.length && !waitlist.length) return null;
  const box = h('div', { class: 'card stack small-gap meetings' }, h('h2', null, '🤝 ', t('Parent meetings')));
  // Parents' evenings first
  for (const ev of evenings) {
    const line = h('div', { class: 'notice stack small-gap' },
      h('strong', null, '🌙 ', ev.title, ' – ', dayText(ev.day), `, ${ev.from}–${ev.to}`),
      h('div', { class: 'small' }, MODE_ICON[ev.mode], ' ', modeText(ev.mode), ev.place ? ' · 📍 ' + ev.place : '', ' · ', t('{n} minutes each', { n: ev.minutes })),
      ev.notYet ? h('div', { class: 'small' }, '⏳ ', t('Booking opens on {date}.', { date: dayText(ev.opensOn) }))
        : !ev.open ? h('div', { class: 'small' }, t('Booking has closed.'))
          : ev.closesOn ? h('div', { class: 'small muted' }, t('Book by {date}.', { date: dayText(ev.closesOn) })) : null,
      h('div', { class: 'row wrap' },
        !staff && ev.open && children.length ? h('button', { class: 'btn primary small', type: 'button', onclick: () => bookAll(ev, m) }, '✨ ', t('Book all my child’s teachers')) : null,
        staff ? h('a', { class: 'btn ghost small', href: `#/meetings/evening/${ev.id}` }, '📋 ', m.canPlanEvenings ? t('Overview') : t('My schedule')) : null));
    box.append(line);
  }
  // Families: their bookings, with the video call button
  if (!staff) {
    for (const s of slots.filter((x) => x.mine)) box.append(myMeeting(s));
    for (const w of waitlist) box.append(h('div', { class: 'row between wrap small' }, h('span', null, '⏳ ', t('On the waiting list for {name}', { name: w.teacher }), w.told ? ' – ' + t('a time is free now') : ''),
      h('button', { class: 'btn ghost small', type: 'button', onclick: async () => { await api('DELETE', `/api/meetings/waitlist/${w.id}`); reload(); } }, t('Leave the list'))));
  } else if (waitlist.length) {
    box.append(h('details', null, h('summary', null, '⏳ ', t('Waiting list ({n})', { n: waitlist.length })),
      h('ul', null, waitlist.map((w) => h('li', null, `${w.pupil} – ${w.parent}`, w.told ? ` (${t('told about a free time')})` : '')))));
  }
  // The times, by teacher (and class)
  const groups = new Map();
  for (const s of slots) { const k = `${s.staffId}:${s.eveningId || 'c' + s.classId}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); }
  for (const list of groups.values()) {
    const first = list[0];
    const kids = staff ? [] : children.filter((c) => list.some((s) => (s.forPupils || []).includes(c.id)));
    const kidsLeft = kids.filter((k) => !slots.some((s) => s.mine && s.staffId === first.staffId && s.pupilId === k.id));
    const anyFree = list.some((s) => s.free);
    const det = h('details', { class: 'slot-group', open: staff ? null : (kidsLeft.length && anyFree ? true : null) },
      h('summary', null, h('strong', null, first.teacher), first.className ? ' · ' + first.className : first.scope === 'school' ? ' · ' + t('Whole school') : '',
        ' ', h('span', { class: 'small muted' }, staff ? t('{n} of {t} booked', { n: list.filter((s) => !s.free).length, t: list.length }) : anyFree ? t('times free') : t('all taken'))));
    let day = '';
    const wrap = h('div', { class: 'stack small-gap' });
    for (const s of list) {
      if (s.start.slice(0, 10) !== day) { day = s.start.slice(0, 10); wrap.append(h('p', { class: 'strong' }, dayText(day), s.place ? h('span', { class: 'small muted' }, ' · 📍 ', s.place) : null)); }
      wrap.append(slotRow(s, staff, kidsLeft, staff ? [] : slots.filter((x) => x.mine)));
    }
    if (!staff && !anyFree && kidsLeft.length && !waitlist.some((w) => w.staffId === first.staffId)) {
      wrap.append(h('button', { class: 'btn ghost small', type: 'button', onclick: async () => {
        const pupilId = await pickChild(kidsLeft); if (!pupilId) return;
        await post('/api/meetings/waitlist', { staffId: first.staffId, pupilId }); toast(t('You are on the waiting list. We will tell you if a time becomes free.')); reload();
      } }, '⏳ ', t('Join the waiting list')));
    }
    det.append(wrap);
    box.append(det);
  }
  return box;
}

/**
 * 1.16.0: keeps a list of bookings up to date while it is on screen. Every 30 seconds it asks the server again and
 * redraws only if something changed – not while a pop-up is open or someone is typing, and the sections that were
 * open stay open.
 */
const meetingSig = (d) => JSON.stringify([(d.slots || d.teachers?.flatMap((x) => x.slots) || []).map((s) => [s.id, s.free, s.bookedBy, s.bookedMode, s.pupil, s.hasNotes, s.start, s.call ? joinable(s) : 0]), d.waitlist?.map((w) => [w.id, w.told]), d.evenings?.map((e) => [e.id, e.open])]);
function keepFresh(el, url, first, redraw) {
  let last = meetingSig(first);
  const timer = setInterval(async () => {
    if (!el.isConnected) { clearInterval(timer); return; }
    if (document.hidden || document.querySelector('dialog[open]')) return;
    const a = document.activeElement;
    if (a && el.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    let d;
    try { d = await get(url); } catch { return; }
    const sig = meetingSig(d);
    if (sig === last || !el.isConnected) return;
    last = sig;
    const open = [...el.querySelectorAll('details')].map((x) => x.open);
    redraw(d);
    el.querySelectorAll('details').forEach((x, i) => { if (i < open.length) x.open = open[i]; });
  }, pollMs(30000, lowData())); // 1.42.0: every 30 seconds; every 2½ minutes in low-data mode
}

/** Notes during or after a meeting (1.15.0): private notes for staff, and a summary the family can receive. */
export function notesEditor(slotId, { onSaved } = {}) {
  const priv = h('textarea', { rows: 5, maxlength: 5000, placeholder: t('What was said, what to follow up…') });
  const shared = h('textarea', { rows: 3, maxlength: 2000, placeholder: t('For example: we agreed to read together 10 minutes a day.') });
  const send = h('input', { type: 'checkbox' });
  const sentNote = h('p', { class: 'small muted' });
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save notes'));
  const box = h('div', { class: 'stack small-gap meet-notes' },
    h('label', { class: 'field' }, h('span', null, '🔒 ', t('My notes (only staff see them)')), priv),
    h('label', { class: 'field' }, h('span', null, '👪 ', t('Summary for the family (optional)')), shared),
    h('label', { class: 'check' }, send, ' ', t('Send the summary to the family now')), sentNote, h('div', { class: 'row end' }, save));
  let saved = { priv: '', shared: '' };
  get(`/api/meetings/slots/${slotId}/notes`).then((n) => {
    priv.value = n.private; shared.value = n.shared; saved = { priv: n.private, shared: n.shared };
    if (n.sharedAt) sentNote.textContent = t('Summary sent on {date}.', { date: fmtDate(n.sharedAt, { day: 'numeric', month: 'long' }) });
  }).catch(() => {});
  const doSave = async () => {
    const r = await api('PUT', `/api/meetings/slots/${slotId}/notes`, { private: priv.value, shared: shared.value, send: send.checked });
    saved = { priv: priv.value, shared: shared.value };
    toast(r.sent ? t('Saved. The family has been sent the summary.') : t('Saved.'));
    if (r.sent) { send.checked = false; sentNote.textContent = t('Summary sent on {date}.', { date: fmtDate(new Date().toISOString(), { day: 'numeric', month: 'long' }) }); }
    onSaved?.();
  };
  save.addEventListener('click', busy(save, doSave));
  // 1.16.0: the call page saves unsaved notes before going to the next meeting
  box.dirty = () => priv.value !== saved.priv || shared.value !== saved.shared || send.checked;
  box.save = doSave;
  return box;
}
const notesButton = (s) => h('button', { class: 'btn ghost small', type: 'button', onclick: () => modal(`📝 ${t('Notes')}: ${s.pupil || ''} – ${timeOf(s.start)}`, [
  h('p', { class: 'small muted' }, t('Meetings are not recorded. Write what matters here, during or after the meeting.')), notesEditor(s.id)], { wide: true }) }, '📝 ', s.hasNotes ? '✓' : t('Notes'));

function myMeeting(s) {
  const when = `${dayText(s.start.slice(0, 10))}, ${timeOf(s.start)}`;
  const video = s.call;
  return h('div', { class: 'notice row between wrap' },
    h('span', null, '✅ ', t('Your meeting: {when}', { when }), ` – ${s.teacher}`, s.pupil ? ` (${s.pupil})` : '', video ? ' · 📹 ' + t('Video call') : s.place ? ' · 📍 ' + s.place : ''),
    h('span', { class: 'row wrap' },
      video ? h('a', { class: 'btn small ' + (joinable(s) ? 'primary' : 'ghost'), href: `#/meet/${s.id}` }, '📹 ', t('Join the video call')) : null,
      calendarButton({ title: `${t('Parent meeting')}: ${s.teacher}${s.pupil ? ' – ' + s.pupil : ''}`, place: video ? 'Dyson-Nestbox' : s.place, details: '', startUtc: s.startUtc, endUtc: new Date(Date.parse(s.startUtc) + s.minutes * 60000).toISOString(), allDay: false }, `/api/meetings/slots/${s.id}/ics`)));
}

function pickChild(kids) {
  if (kids.length === 1) return Promise.resolve(kids[0].id);
  return new Promise((res) => {
    const close = modal(t('Which child is this meeting about?'), h('div', { class: 'stack' }, kids.map((k) => h('button', { class: 'btn ghost', type: 'button', onclick: () => { res(k.id); close(); } }, k.name))), { onClose: () => res(null) });
  });
}

/** Language, what to talk about and (if both are offered) in person or video – asked when booking. */
function bookingQuestions(mode, video) {
  const lang = h('select', null, h('option', { value: '' }, t('No preference')), Object.entries(LANG_NAMES).map(([k, v]) => h('option', { value: k, selected: k === state.lang && k !== 'en' ? true : null }, v)));
  const note = h('textarea', { maxlength: 300, rows: 2, placeholder: t('for example: reading at home, friendships, homework') });
  const how = mode === 'both' && video ? h('select', null, h('option', { value: 'in_person' }, '🏫 ', t('In person')), h('option', { value: 'video' }, '📹 ', t('Video call'))) : null;
  const els = [how ? field(t('How would you like to meet?'), how) : null, field(t('Language you would like to speak (optional)'), lang), field(t('What would you like to talk about? (optional, only the teacher sees it)'), note)];
  return { els, read: () => ({ lang: lang.value || null, note: note.value, mode: how ? how.value : undefined }) };
}

const clashText = (err) => t('This time overlaps your meeting at {time} with {name}. Please choose another time.', { time: err.data?.at || '', name: err.data?.teacher || '' });
const minsOf = (at) => Date.parse(at.slice(0, 16) + ':00Z') / 60000;
/** 1.16.0: the family's own meeting at the same time as this free time, if any (shown beside it). */
const overlapping = (s, mine) => mine.find((o) => o.id !== s.id && o.start.slice(0, 10) === s.start.slice(0, 10) && minsOf(o.start) < minsOf(s.start) + s.minutes && minsOf(o.start) + o.minutes > minsOf(s.start));

function slotRow(s, staff, kids, mine = []) {
  const label = h('span', { class: 'slot-time' }, timeOf(s.start), ` (${s.minutes} min)`, s.mode !== 'in_person' ? ' ' + MODE_ICON[s.mode] : '');
  if (staff) {
    return h('div', { class: 'row between wrap slot-row' + (s.free ? '' : ' taken') },
      h('span', null, label, ' ', s.free ? h('span', { class: 'muted' }, t('free')) : h('strong', null, s.pupil || '', ' – ', s.bookedBy || ''),
        !s.free && s.bookedMode === 'video' ? ' 📹' : '', s.lang ? h('span', { class: 'tag' }, s.lang.toUpperCase()) : null,
        s.note ? h('div', { class: 'small muted' }, '💬 ', s.note) : null),
      h('div', { class: 'row' },
        s.call && s.call.canJoin ? h('a', { class: 'btn small ' + (joinable(s) ? 'primary' : 'ghost'), href: `#/meet/${s.id}` }, '📹 ', s.call.invited ? t('Join the video call') : t('Start the video call')) : null,
        s.call?.invited ? h('span', { class: 'tag' }, '👥 ', t('Invited')) : null,
        s.canManage && !s.free ? notesButton(s) : null,
        s.canManage && !s.free ? h('button', { class: 'btn ghost small', type: 'button', onclick: async () => { if (await confirmBox(t('Cancel this booking? The family is told.'))) { await post(`/api/meetings/slots/${s.id}/cancel`, {}); reload(); } } }, t('Cancel booking')) : null,
        s.canManage ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Delete'), onclick: async () => { if (await confirmBox(s.free ? t('Delete this time?') : t('Delete this time? The family is told.'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/meetings/slots/${s.id}`); reload(); } } }, '🗑') : null));
  }
  if (s.mine) return h('div', { class: 'row between slot-row mine' }, h('span', null, label, ' ✅ ', s.pupil || '', s.bookedMode === 'video' ? ' 📹' : ''),
    h('button', { class: 'btn ghost small', type: 'button', onclick: async () => { if (await confirmBox(t('Cancel your meeting?'))) { await post(`/api/meetings/slots/${s.id}/cancel`, {}); reload(); } } }, t('Cancel')));
  if (!s.free) return h('div', { class: 'row slot-row taken' }, label, ' ', h('span', { class: 'muted' }, t('taken')));
  const book = h('button', { class: 'btn primary small', type: 'button', disabled: !kids.length }, t('Book'));
  book.addEventListener('click', async () => {
    const pupilId = await pickChild(kids.filter((k) => (s.forPupils || []).includes(k.id)));
    if (!pupilId) return;
    const q = bookingQuestions(s.mode, true);
    const ok = h('button', { class: 'btn primary', type: 'button' }, t('Book this time'));
    const close = modal(`${t('Book')}: ${dayText(s.start.slice(0, 10))}, ${timeOf(s.start)} – ${s.teacher}`, [...q.els, h('div', { class: 'row end' }, ok)]);
    ok.addEventListener('click', busy(ok, async () => {
      try { await post(`/api/meetings/slots/${s.id}/book`, { pupilId, ...q.read() }); close(); toast(t('Booked. The teacher has been told, and you will get a confirmation by e-mail.')); reload(); }
      catch (err) { toast(err.code === 'already_booked' ? t('You have already booked a time with this teacher. Cancel it first to choose another.') : err.code === 'clash' ? clashText(err) : err.code === 'slot_taken' ? t('Sorry, someone has just booked this time.') : err.code === 'booking_closed' ? t('Booking has closed.') : errorText(err), 'error'); if (err.code === 'slot_taken') { close(); reload(); } }
    }));
  });
  const over = overlapping(s, mine);
  return h('div', { class: 'row between slot-row' }, h('span', null, label, over ? h('span', { class: 'small muted' }, ' ⚠ ', t('same time as your meeting with {name}', { name: over.teacher })) : null), book);
}

/** "Book all my child's teachers": Dyson-Nestbox finds the shortest run of times. */
async function bookAll(ev, m) {
  const pupilId = await pickChild(m.children);
  if (!pupilId) return;
  const teachers = [...new Map(m.slots.filter((s) => s.eveningId === ev.id && (s.forPupils || []).includes(pupilId)).map((s) => [s.staffId, s.teacher])).entries()];
  if (!teachers.length) { toast(t('There are no times for this child in this evening.'), 'error'); return; }
  const boxes = teachers.map(([id, name]) => { const c = h('input', { type: 'checkbox', checked: true, value: id }); return { c, el: h('label', { class: 'check' }, c, ' ', name) }; });
  const q = bookingQuestions(ev.mode, m.video?.available);
  const go2 = h('button', { class: 'btn primary', type: 'button' }, '✨ ', t('Find the times and book'));
  const close = modal(`${ev.title} – ${dayText(ev.day)}`, [
    h('p', null, t('Choose the teachers. Dyson-Nestbox finds the shortest set of free times, with {n} minutes between meetings.', { n: ev.gap })),
    h('div', { class: 'stack small-gap' }, boxes.map((b) => b.el)), ...q.els, h('div', { class: 'row end' }, go2)]);
  go2.addEventListener('click', busy(go2, async () => {
    const staffIds = boxes.filter((b) => b.c.checked).map((b) => Number(b.c.value));
    if (!staffIds.length) return;
    try {
      const r = await post(`/api/meetings/evenings/${ev.id}/autobook`, { pupilId, staffIds, ...q.read() });
      close();
      const names = (id) => teachers.find(([x]) => x === id)?.[1] || '';
      modal(t('Your meetings'), [
        r.booked.length ? h('ul', null, r.booked.map((s) => h('li', null, `${timeOf(s.start)} – ${s.teacher}`, s.call ? ' 📹' : s.place ? ` · 📍 ${s.place}` : ''))) : h('p', null, t('Nothing new was booked.')),
        r.already.length ? h('p', { class: 'small muted' }, t('Already booked: {list}', { list: r.already.map(names).join(', ') })) : null,
        r.full.length ? h('p', { class: 'notice' }, t('No free times left with: {list}. You can join their waiting list.', { list: r.full.map(names).join(', ') })) : null], { onClose: () => reload() });
    } catch (err) { toast(err.code === 'no_plan' ? t('These teachers have no free times that fit together. Try fewer teachers, or book times one by one.') : errorText(err), 'error'); }
  }));
}

function offerMeetings(m) {
  const sel = h('select', null, (state.me.classes || []).map((c) => h('option', { value: c.id }, c.name)));
  const date = h('input', { type: 'date', required: true, min: new Date().toLocaleDateString('sv') });
  const from = h('input', { type: 'time', value: '15:30' });
  const to = h('input', { type: 'time', value: '18:00' });
  const minutes = h('input', { type: 'number', min: 5, max: 60, value: 10, class: 'narrow-input' });
  const gap = h('input', { type: 'number', min: 0, max: 30, value: 0, class: 'narrow-input' });
  const mode = modeSelect(m);
  const place = h('input', { maxlength: 200, placeholder: t('for example: Classroom 2') });
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Offer these times'));
  const close = modal(t('Offer meeting times'), [
    h('p', null, t('Families of the class book one time each. They see which times are free, never who booked the others.')),
    field(t('Class'), sel), field(t('Day'), date), h('div', { class: 'row wrap' }, field(t('From'), from), field(t('Until'), to)),
    h('div', { class: 'row wrap' }, field(t('Minutes each'), minutes), field(t('Break between (minutes)'), gap)), field(t('How'), mode), field(t('Place (optional)'), place),
    h('div', { class: 'row end' }, save)]);
  save.addEventListener('click', busy(save, async () => {
    if (!date.value) { fieldError(date, t('Please choose a day.')); return; }
    const r = await post('/api/meetings/slots', { classId: Number(sel.value), date: date.value, from: from.value, to: to.value, minutes: Number(minutes.value), gap: Number(gap.value), place: place.value, mode: mode.value });
    close(); toast(t('{n} times offered. Families have been told.', { n: r.created })); reload();
  }));
}
function modeSelect(m) {
  const sel = h('select', null, h('option', { value: 'in_person' }, '🏫 ', t('In person')),
    m.video?.available ? [h('option', { value: 'video' }, '📹 ', t('Video call')), h('option', { value: 'both' }, '🏫📹 ', t('In person or video call – the family chooses'))] : null);
  return sel;
}

/** Admins: a parents' evening for the whole school. */
function planEvening(m) {
  const title = h('input', { maxlength: 120, value: t('Parents’ evening') });
  const day = h('input', { type: 'date', min: new Date().toLocaleDateString('sv') });
  const from = h('input', { type: 'time', value: '16:00' });
  const to = h('input', { type: 'time', value: '19:00' });
  const minutes = h('input', { type: 'number', min: 5, max: 60, value: 10, class: 'narrow-input' });
  const gap = h('input', { type: 'number', min: 0, max: 30, value: 2, class: 'narrow-input' });
  const mode = modeSelect(m);
  const place = h('input', { maxlength: 200, placeholder: t('for example: each teacher’s classroom') });
  const opens = h('input', { type: 'date', value: new Date().toLocaleDateString('sv') });
  const closes = h('input', { type: 'date' });
  const people = (m.staff || []).map((x) => {
    const c = h('input', { type: 'checkbox', value: x.id, checked: x.classes.length > 0 });
    return { c, el: h('label', { class: 'check' }, c, ' ', x.name, ' ', h('span', { class: 'small muted' }, x.classes.length ? x.classes.join(', ') : t('whole school'))) };
  });
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Plan the evening'));
  const close = modal('🌙 ' + t('Plan a parents’ evening'), [
    h('p', null, t('Class teachers meet the families of their own classes. Staff without a class (for example the head teacher or a SENCo) can be booked by every family.')),
    field(t('Title'), title), field(t('Day'), day), h('div', { class: 'row wrap' }, field(t('From'), from), field(t('Until'), to)),
    h('div', { class: 'row wrap' }, field(t('Minutes each'), minutes), field(t('Break between meetings (minutes)'), gap)), field(t('How'), mode), field(t('Place (optional)'), place),
    h('div', { class: 'row wrap' }, field(t('Booking opens'), opens), field(t('Booking closes (optional)'), closes)),
    h('fieldset', { class: 'stack small-gap' }, h('legend', null, t('Who takes part')), people.map((p) => p.el)),
    h('div', { class: 'row end' }, save)], { wide: true });
  save.addEventListener('click', busy(save, async () => {
    const staff = people.filter((p) => p.c.checked).map((p) => Number(p.c.value));
    if (!day.value || !title.value.trim() || !staff.length) { fieldError(!title.value.trim() ? title : !day.value ? day : null, t('Please add a title, a day and at least one person.')); return; }
    const r = await post('/api/meetings/evenings', { title: title.value, day: day.value, from: from.value, to: to.value, minutes: Number(minutes.value), gap: Number(gap.value), mode: mode.value, place: place.value, opensOn: opens.value || null, closesOn: closes.value || null, staff });
    close(); toast(t('{n} times offered. Families have been told.', { n: r.created })); go(`/meetings/evening/${r.id}`);
  }));
}

/** Staff: one evening – every teacher (admins) or one's own schedule, printable, with moves and substitution. */
export async function eveningPage(main, { id }) {
  let d;
  try { d = await get(`/api/meetings/evenings/${id}`); } catch { return go('/calendar'); }
  const ev = d.evening;
  const reloadHere = () => go(`/meetings/evening/${id}?t=${Date.now()}`);
  main.append(h('div', { class: 'row between wrap' },
    h('div', null, h('p', { class: 'eyebrow' }, '🌙 ', t('Parents’ evening')), h('h1', null, ev.title), h('p', null, dayText(ev.day), `, ${ev.from}–${ev.to} · ${MODE_ICON[ev.mode]} ${modeText(ev.mode)}`)),
    h('div', { class: 'row wrap no-print' },
      h('a', { class: 'btn ghost', href: '#/calendar' }, '← ', t('Calendar')),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => window.print() }, '🖨 ', t('Print')),
      d.canManage ? h('button', { class: 'btn ghost danger-text', type: 'button', onclick: async () => { if (await confirmBox(t('Delete this parents’ evening? Families who booked are told.'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/meetings/evenings/${id}`); go('/calendar'); } } }, '🗑 ', t('Delete')) : null)));
  const body = h('div', { class: 'stack' });
  main.append(body);
  const draw = () => {
    body.replaceChildren();
    if (d.canManage) {
      body.append(h('div', { class: 'stat-tiles' },
        h('div', { class: 'stat-tile' }, h('span', { class: 'eyebrow' }, t('Booked')), h('strong', null, String(d.teachers.reduce((a, x) => a + x.booked, 0))), h('span', { class: 'small muted' }, t('of {n} times', { n: d.teachers.reduce((a, x) => a + x.total, 0) }))),
        h('div', { class: 'stat-tile' }, h('span', { class: 'eyebrow' }, t('Teachers')), h('strong', null, String(d.teachers.length)))));
    }
    if (!d.teachers.length) { body.append(h('div', { class: 'empty' }, t('No times in this evening for you.'))); return; }
    for (const tch of d.teachers) {
      const freeOthers = (s) => tch.slots.filter((x) => x.free && x.id !== s.id);
      const card = h('div', { class: 'card stack small-gap' }, h('div', { class: 'row between wrap' }, h('h2', null, tch.teacher, ' ', h('span', { class: 'pill' }, t('{n} of {t} booked', { n: tch.booked, t: tch.total }))),
        d.canManage ? h('button', { class: 'btn ghost small no-print', type: 'button', onclick: () => substitute(tch) }, '🔁 ', t('Hand over to a colleague')) : null));
      const table = h('table', { class: 'table' }, h('thead', null, h('tr', null, h('th', null, t('Time ##clock')), h('th', null, t('Pupil')), h('th', null, t('Family')), h('th', null, t('Notes')), h('th', { class: 'no-print' }, ''))),
        h('tbody', null, tch.slots.map((s) => h('tr', null,
          h('td', null, timeOf(s.start), s.bookedMode === 'video' ? ' 📹' : ''),
          h('td', null, s.pupil || h('span', { class: 'muted' }, t('free'))),
          h('td', null, s.bookedBy || ''),
          h('td', null, s.lang ? h('span', { class: 'tag' }, s.lang.toUpperCase()) : '', s.note ? ' ' + s.note : ''),
          h('td', { class: 'no-print' }, h('div', { class: 'row' },
            s.call && s.call.canJoin ? h('a', { class: 'btn small ' + (joinable(s) ? 'primary' : 'ghost'), href: `#/meet/${s.id}`, 'aria-label': t('Start the video call') }, '📹') : null,
            !s.free && s.canManage ? notesButton(s) : null,
            !s.free && s.canManage && freeOthers(s).length ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => moveBooking(s, freeOthers(s)) }, t('Move')) : null))))));
      card.append(h('div', { class: 'table-wrap' }, table));
      body.append(card);
    }
  };
  draw();
  // 1.16.0: new bookings appear by themselves while the page is open
  keepFresh(body, `/api/meetings/evenings/${id}`, d, (fresh) => { d = fresh; draw(); });
  function moveBooking(s, free) {
    const sel = h('select', null, free.map((x) => h('option', { value: x.id }, timeOf(x.start))));
    const ok = h('button', { class: 'btn primary', type: 'button' }, t('Move'));
    const close = modal(t('Move this meeting'), [h('p', null, `${s.pupil} – ${timeOf(s.start)}`), field(t('New time'), sel), h('p', { class: 'small muted' }, t('The family is told.')), h('div', { class: 'row end' }, ok)]);
    ok.addEventListener('click', busy(ok, async () => {
      try { await post(`/api/meetings/slots/${s.id}/move`, { to: Number(sel.value) }); close(); toast(t('Moved. The family has been told.')); reloadHere(); }
      catch (err) { toast(err.code === 'clash' ? t('The family already has a meeting at {time} with {name}.', { time: err.data?.at || '', name: err.data?.teacher || '' }) : errorText(err), 'error'); }
    }));
  }
  function substitute(tch) {
    const sel = h('select', null, d.staff.filter((x) => x.id !== tch.staffId).map((x) => h('option', { value: x.id }, x.name)));
    const ok = h('button', { class: 'btn primary', type: 'button' }, t('Hand over'));
    const close = modal(t('Hand over to a colleague'), [h('p', null, t('All of {name}’s times in this evening move to the colleague you choose. Families who booked are told.', { name: tch.teacher })), field(t('Colleague'), sel), h('div', { class: 'row end' }, ok)]);
    ok.addEventListener('click', busy(ok, async () => {
      try { await post(`/api/meetings/evenings/${id}/substitute`, { from: tch.staffId, to: Number(sel.value) }); close(); toast(t('Done. Families have been told.')); reloadHere(); }
      catch (err) { toast(err.code === 'clash' ? t('That colleague already has times in this evening.') : errorText(err), 'error'); }
    }));
  }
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
