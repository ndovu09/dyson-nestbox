// Booking rooms and equipment (1.26.0) – for staff only.
// Day grid (every room and item, by period), a room's week, my bookings, requests for managers, managing rooms,
// the school day and closures, and the usage map (how full each weekday and period is, and who was turned away).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, fieldError, field, modal, busy, confirmBox, fmtDate, query, state, upload } from '../core.js';
import { howLink } from './common.js';
import { pickFile, imageToJpeg } from '../media.js';

const addDays = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const weekday = (day) => { const w = new Date(day + 'T12:00:00Z').getUTCDay(); return w === 0 ? 7 : w; };
const monday = (day) => addDays(day, 1 - weekday(day));
const hm = (local) => local.slice(11, 16);
const DAYS = () => [t('Monday'), t('Tuesday'), t('Wednesday'), t('Thursday'), t('Friday'), t('Saturday'), t('Sunday')];
const KIND = () => ({ room: t('Room'), equipment: t('Equipment') });
const pct = (x) => `${Math.round(x * 100)}%`;

/** The slots of a day: the school's periods, or hours 8–17 when it has none. */
const slotsOf = (periods, day) => (periods.length ? periods.filter((p) => !day || p.days.includes(String(weekday(day)))) : Array.from({ length: 9 }, (_, i) => {
  const a = String(8 + i).padStart(2, '0'), b = String(9 + i).padStart(2, '0');
  return { label: `${a}:00`, starts: `${a}:00`, ends: `${b}:00`, days: '12345' };
}));

function tabs(active, info) {
  info.faults ??= (info.rooms || []).reduce((n, r) => n + (r.faults || 0), 0);
  const L = (href, key, label) => h('a', { class: 'tab' + (active === key ? ' on' : ''), href, 'aria-current': active === key ? 'page' : null }, label);
  return h('div', { class: 'row between wrap' },
    h('h1', null, '🚪 ', t('Rooms and equipment')),
    howLink('guides/rooms.md'),
    h('nav', { class: 'tabs', 'aria-label': t('Rooms and equipment') },
      L('#/rooms', 'day', t('Day')), L('#/rooms/mine', 'mine', t('My bookings')),
      L('#/rooms/faults', 'faults', info.faults ? t('Faults ({n})', { n: info.faults }) : t('Faults')),
      info.manager ? L('#/rooms/requests', 'requests', info.pending ? t('Requests ({n})', { n: info.pending }) : t('Requests')) : null,
      info.manager ? L('#/rooms/usage', 'usage', t('Usage')) : null,
      info.manager ? L('#/rooms/manage', 'manage', t('Manage')) : null));
}

const roomPhoto = (r, cls = 'room-photo') => (r.photo ? h('img', { src: r.photo, alt: '', class: cls }) : h('span', { class: cls + ' none', 'aria-hidden': 'true' }, r.kind === 'equipment' ? '🧰' : '🚪'));
const ruleLine = (r) => [r.needsApproval ? '✋ ' + t('Needs approval') : '', r.units > 1 ? t('{n} available', { n: r.units }) : '', r.capacity ? t('{n} people', { n: r.capacity }) : '',
  r.maxWeeksAhead ? t('Up to {n} weeks ahead', { n: r.maxWeeksAhead }) : '', r.maxHoursWeek ? t('{n} hours a week each', { n: r.maxHoursWeek }) : '', r.onlyUsers.length ? '🔒 ' + t('Only some staff') : ''].filter(Boolean).join(' · ');

// ---- Booking ------------------------------------------------------------------------------------------------------------
export function bookDialog(info, { room, day, slot, onDone }) {
  const rooms = info.rooms.filter((r) => r.mayBook);
  const sel = h('select', null, rooms.map((r) => h('option', { value: r.id, selected: r.id === room?.id }, `${r.kind === 'equipment' ? '🧰' : '🚪'} ${r.name}`)));
  const date = h('input', { type: 'date', value: day || info.today, min: info.today });
  const periodSel = h('select');
  const from = h('input', { type: 'time', step: 300 }), to = h('input', { type: 'time', step: 300 });
  const units = h('input', { type: 'number', min: 1, value: 1, class: 'short' });
  const title = h('input', { maxlength: 120, placeholder: t('For example: Coding with Class 3') });
  const cls = h('select', null, h('option', { value: '' }, '—'), (state.me.classes || []).map((c) => h('option', { value: c.id }, c.name)));
  const note = h('textarea', { rows: 2, maxlength: 500 });
  const repeat = h('select', null, [['none', t('Just once')], ['weekly', t('Every week')], ['fortnightly', t('Every two weeks')], ['daily', t('Every school day')]].map(([v, l]) => h('option', { value: v }, l)));
  const until = h('input', { type: 'date' });
  const remind = h('input', { type: 'checkbox' });
  const about = h('div', { class: 'room-about' });
  const untilField = field(t('Until'), until); untilField.hidden = true;
  const unitsField = field(t('How many'), units);
  repeat.addEventListener('change', () => { untilField.hidden = repeat.value === 'none'; });
  const fillPeriods = () => {
    const list = slotsOf(info.periods, date.value);
    periodSel.replaceChildren(...list.map((p, i) => h('option', { value: i }, info.periods.length ? `${t('Period {p}', { p: p.label })} · ${p.starts}–${p.ends}` : `${p.starts}–${p.ends}`)), h('option', { value: 'own' }, t('Other times…')));
    periodSel.dataset.n = list.length;
    const i = slot ? list.findIndex((p) => p.starts === slot.starts) : 0;
    periodSel.value = i >= 0 ? String(i) : '0';
    setTimes();
  };
  const setTimes = () => {
    const list = slotsOf(info.periods, date.value);
    const own = periodSel.value === 'own';
    from.closest('.field').hidden = !own; to.closest('.field').hidden = !own;
    if (!own && list[Number(periodSel.value)]) { from.value = list[Number(periodSel.value)].starts; to.value = list[Number(periodSel.value)].ends; }
  };
  const showRoom = () => {
    const r = rooms.find((x) => String(x.id) === sel.value);
    if (!r) return;
    units.max = r.units; if (Number(units.value) > r.units) units.value = r.units;
    unitsField.hidden = r.units <= 1;
    about.replaceChildren(roomPhoto(r, 'room-photo small'), h('div', { class: 'stack small-gap' }, r.description ? h('p', { class: 'small' }, r.description) : null, h('span', { class: 'small muted' }, ruleLine(r))));
  };
  sel.addEventListener('change', showRoom);
  date.addEventListener('change', fillPeriods);
  periodSel.addEventListener('change', setTimes);
  const ok = h('button', { class: 'btn primary', type: 'button' }, t('Book'));
  const result = h('div', { class: 'stack small-gap' });
  const timesRow = h('div', { class: 'row wrap' }, field(t('Starts'), from), field(t('Ends'), to));
  const close = modal(t('Book a room or equipment'), [
    field(t('Room or equipment'), sel), about,
    h('div', { class: 'row wrap' }, field(t('Day'), date), field(info.periods.length ? t('Period') : t('Time ##clock'), periodSel)), timesRow, unitsField,
    field(t('What for'), title), h('div', { class: 'row wrap' }, field(t('Class'), cls), field(t('Repeat'), repeat), untilField),
    field(t('Note'), note), h('label', { class: 'check' }, remind, t('E-mail me a reminder the day before')),
    result, h('div', { class: 'row end' }, ok)], { wide: true });
  showRoom(); fillPeriods();
  if (slot && slot.own) { periodSel.value = 'own'; setTimes(); }
  ok.addEventListener('click', busy(ok, async () => {
    if (!from.value || !to.value || to.value <= from.value) { toast(t('Please choose a start and an end.'), 'error'); return; }
    const body = { roomId: Number(sel.value), startsAt: `${date.value}T${from.value}`, endsAt: `${date.value}T${to.value}`, units: Number(units.value) || 1, title: title.value, note: note.value,
      classId: cls.value ? Number(cls.value) : null, repeat: repeat.value, until: until.value, remind: remind.checked };
    const d = await post('/api/rooms/book', body);
    const lines = [];
    if (d.made) lines.push(h('p', { class: 'notice ok' }, d.status === 'pending' ? '⏳ ' + t('Requested: {n}. A room manager will say yes or no; you will get an e-mail.', { n: d.made }) : '✓ ' + t('Booked: {n}.', { n: d.made })));
    if (d.closed.length) lines.push(h('p', { class: 'small muted' }, t('Closed, so not booked: {days}', { days: d.closed.map((c) => `${fmtDate(c.day)}${c.label ? ' (' + c.label + ')' : ''}`).join(', ') })));
    for (const c of d.clashes) {
      lines.push(h('div', { class: 'notice warn stack small-gap' }, h('span', null, '⚠ ', fmtDate(c.day, { weekday: 'short', day: 'numeric', month: 'short' }), ' – ',
        c.reason === 'hours_week' ? t('more than {n} hours this week', { n: c.max }) : t('already taken')),
        c.free?.length ? h('div', { class: 'row wrap small-gap' }, h('span', { class: 'small' }, t('Free instead:')), c.free.map((f) => h('button', { class: 'btn small', type: 'button', onclick: async (e) => {
          e.target.disabled = true;
          const one = await post('/api/rooms/book', { ...body, roomId: f.id, startsAt: `${c.day}T${from.value}`, endsAt: `${c.day}T${to.value}`, repeat: 'none' });
          e.target.textContent = one.made ? '✓ ' + f.name : '✗ ' + f.name;
        } }, f.name))) : null));
    }
    result.replaceChildren(...lines);
    onDone?.();
    if (!d.clashes.length) { close(); toast(d.status === 'pending' ? t('Request sent.') : t('Booked.')); }
  }));
}

function bookingDialog(b, roomName, onDone) {
  const title = h('input', { maxlength: 120, value: b.title });
  const note = h('textarea', { rows: 2, maxlength: 500 }, b.note || '');
  const remind = h('input', { type: 'checkbox', checked: b.remind });
  const reason = h('input', { maxlength: 300, placeholder: t('Why (sent to {name})', { name: b.by }) });
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  const cancel = h('button', { class: 'btn danger', type: 'button' }, t('Cancel this booking'));
  const cancelAll = b.series ? h('button', { class: 'btn ghost', type: 'button' }, t('Cancel this and the rest of the series')) : null;
  const close = modal(roomName, [
    h('p', null, fmtDate(b.startsAt.slice(0, 10), { weekday: 'long', day: 'numeric', month: 'long' }), ' · ', hm(b.startsAt), '–', hm(b.endsAt), b.units > 1 ? ` · ${t('{n} of them', { n: b.units })}` : ''),
    h('p', { class: 'small muted' }, t('Booked by {name}', { name: b.by }), b.className ? ` · ${b.className}` : '', b.status === 'pending' ? ` · ⏳ ${t('Waiting for approval')}` : ''),
    b.canChange && b.mine ? [field(t('What for'), title), field(t('Note'), note), h('label', { class: 'check' }, remind, t('E-mail me a reminder the day before')), h('div', { class: 'row end' }, save)]
      : [b.title ? h('p', null, h('strong', null, b.title)) : null, b.note ? h('p', { class: 'small' }, b.note) : null],
    b.canChange ? h('div', { class: 'stack small-gap' }, h('hr'), !b.mine ? field(t('Message'), reason) : null, h('div', { class: 'row wrap' }, cancel, cancelAll)) : null]);
  save.addEventListener('click', busy(save, async () => { await api('PUT', `/api/rooms/bookings/${b.id}`, { title: title.value, note: note.value, remind: remind.checked }); close(); onDone(); }));
  const doCancel = (series) => async () => {
    if (!(await confirmBox(series ? t('Cancel this booking and every later one in the series?') : t('Cancel this booking?'), { danger: true, ok: t('Cancel booking'), cancel: t('Keep it') }))) return;
    const d = await post(`/api/rooms/bookings/${b.id}/cancel`, { series, reason: reason.value });
    toast(t('Cancelled: {n}.', { n: d.cancelled })); close(); onDone();
  };
  cancel.addEventListener('click', doCancel(false));
  cancelAll?.addEventListener('click', doCancel(true));
}

// ---- The day grid -------------------------------------------------------------------------------------------------------
export async function roomsDay(main) {
  const q = query();
  const info = await get('/api/rooms');
  const day = /^\d{4}-\d{2}-\d{2}$/.test(q.day || '') ? q.day : info.today;
  const kind = q.kind === 'equipment' ? 'equipment' : q.kind === 'room' ? 'room' : '';
  const d = await get(`/api/rooms/day?day=${day}`);
  main.append(tabs('day', info));
  if (!info.rooms.length) {
    main.append(h('div', { class: 'empty' }, info.manager ? [t('No rooms or equipment yet.'), ' ', h('a', { href: '#/rooms/manage' }, t('Add the first one'))] : t('No rooms or equipment yet. Ask a room manager or an admin to add them.')));
    return;
  }
  const nav = (dd, k = kind) => go(`/rooms?day=${dd}${k ? '&kind=' + k : ''}`);
  const dateIn = h('input', { type: 'date', value: day, 'aria-label': t('Day') });
  dateIn.addEventListener('change', () => dateIn.value && nav(dateIn.value));
  const kindSel = h('select', { 'aria-label': t('Show') }, [['', t('Everything')], ['room', t('Rooms')], ['equipment', t('Equipment')]].map(([v, l]) => h('option', { value: v, selected: v === kind }, l)));
  kindSel.addEventListener('change', () => nav(day, kindSel.value));
  main.append(h('div', { class: 'row wrap between room-toolbar' },
    h('div', { class: 'row wrap small-gap' },
      h('button', { class: 'btn ghost', type: 'button', 'aria-label': t('Previous day'), onclick: () => nav(addDays(day, weekday(day) === 1 ? -3 : -1)) }, '←'),
      dateIn,
      h('button', { class: 'btn ghost', type: 'button', 'aria-label': t('Next day'), onclick: () => nav(addDays(day, weekday(day) === 5 ? 3 : 1)) }, '→'),
      day !== info.today ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => nav(info.today) }, t('Today')) : null,
      h('strong', null, fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' }))),
    h('div', { class: 'row wrap small-gap' }, kindSel,
      h('button', { class: 'btn primary', type: 'button', onclick: () => bookDialog(info, { day: day >= info.today ? day : info.today, onDone: () => nav(day) }) }, '＋ ', t('Book')))));
  const slots = slotsOf(info.periods, day);
  const rooms = info.rooms.filter((r) => !kind || r.kind === kind);
  const closedFor = (r) => d.closures.find((c) => (c.roomId === null || c.roomId === r.id) && c.startsOn <= day && c.endsOn >= day);
  const past = day < info.today;
  main.append(h('div', { class: 'table-wrap' }, h('table', { class: 'table room-grid' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, ''), slots.map((s) => h('th', { scope: 'col' }, info.periods.length ? h('span', null, s.label, h('br'), h('span', { class: 'small muted' }, `${s.starts}–${s.ends}`)) : s.starts)))),
    h('tbody', null, rooms.map((r) => {
      const shut = closedFor(r) || (r.out >= r.units ? { label: '🔧 ' + t('Out of use') } : null);
      return h('tr', { class: shut ? 'closed' : null },
        h('th', { scope: 'row' }, h('a', { href: `#/rooms/room/${r.id}`, class: 'room-name' }, roomPhoto(r, 'room-photo tiny'), h('span', null, r.name, r.units > 1 ? h('span', { class: 'small muted' }, ` ×${r.units - r.out}`) : null, r.faults ? h('span', { title: t('Fault reported') }, ' 🔧') : null))),
        shut ? h('td', { colspan: slots.length, class: 'muted small' }, '🚫 ', shut.label || t('Closed')) : slots.map((s) => {
          const here = d.bookings.filter((b) => b.roomId === r.id && hm(b.startsAt) < s.ends && hm(b.endsAt) > s.starts && b.startsAt.slice(0, 10) === day);
          const used = here.reduce((n, b) => n + b.units, 0);
          const full = used >= r.units - r.out;
          const cell = h('td', { class: 'room-cell' + (here.length ? (full ? ' full' : ' part') : ' free') + (here.some((b) => b.status === 'pending') ? ' pending' : '') });
          for (const b of here) cell.append(h('button', { class: 'booking' + (b.mine ? ' mine' : ''), type: 'button', onclick: () => bookingDialog(b, r.name, () => nav(day)) },
            b.status === 'pending' ? '⏳ ' : '', b.title || t('Booked'), r.units > 1 ? ` (${b.units})` : '', h('span', { class: 'small muted' }, ' · ', b.by.split(' ')[0])));
          if (!full && !past && r.mayBook) cell.append(h('button', { class: 'book-free', type: 'button', 'aria-label': t('Book {room}, {time}', { room: r.name, time: `${s.starts}–${s.ends}` }), onclick: () => bookDialog(info, { room: r, day, slot: s, onDone: () => nav(day) }) },
            r.units > 1 && (used || r.out) ? t('{n} free', { n: r.units - r.out - used }) : '＋'));
          return cell;
        }));
    })))));
  main.append(h('p', { class: 'small muted' }, t('Tap ＋ to book. ⏳ waits for a room manager. Times outside the periods show in the room’s own week.')));
}

// ---- A room's week ------------------------------------------------------------------------------------------------------
export async function roomWeek(main, { id }) {
  const q = query();
  const info = await get('/api/rooms');
  const r = info.rooms.find((x) => String(x.id) === id);
  if (!r) return go('/rooms');
  const start = monday(/^\d{4}-\d{2}-\d{2}$/.test(q.week || '') ? q.week : info.today);
  const d = await get(`/api/rooms/day?day=${start}&days=7&roomId=${r.id}`);
  const nav = (w) => go(`/rooms/room/${r.id}?week=${w}`);
  main.append(tabs('', info), h('a', { class: 'btn ghost', href: '#/rooms' }, '← ', t('All rooms')),
    h('div', { class: 'card room-card' }, roomPhoto(r, 'room-photo big'), h('div', { class: 'stack small-gap' }, h('h2', null, r.name), h('span', { class: 'small muted' }, [KIND()[r.kind], r.type, r.building].filter(Boolean).join(' · ')),
      r.description ? h('p', null, r.description) : null, h('span', { class: 'small' }, ruleLine(r)),
      h('div', { class: 'row wrap small-gap' }, r.mayBook && r.out < r.units ? h('button', { class: 'btn primary', type: 'button', onclick: () => bookDialog(info, { room: r, onDone: () => nav(start) }) }, '＋ ', t('Book')) : null,
        !r.mayBook ? h('span', { class: 'small muted' }, '🔒 ', t('Only some staff can book this.')) : null,
        h('button', { class: 'btn ghost', type: 'button', onclick: () => faultDialog(info, r) }, '🔧 ', t('Report a fault'))),
      r.faults ? h('a', { class: 'small', href: '#/rooms/faults' }, '🔧 ', t('{n} faults reported', { n: r.faults }), r.out ? ` · ${t('{n} out of use', { n: r.out })}` : '') : null)),
    h('div', { class: 'row wrap small-gap' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => nav(addDays(start, -7)) }, '← ', t('Last week')),
      h('strong', null, t('Week of {date}', { date: fmtDate(start, { day: 'numeric', month: 'long' }) })),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => nav(addDays(start, 7)) }, t('Next week'), ' →')));
  const days = [0, 1, 2, 3, 4].map((i) => addDays(start, i));
  main.append(h('div', { class: 'week-grid' }, days.map((day) => {
    const shut = d.closures.find((c) => (c.roomId === null || c.roomId === r.id) && c.startsOn <= day && c.endsOn >= day);
    const list = d.bookings.filter((b) => b.startsAt.slice(0, 10) === day);
    return h('div', { class: 'card stack small-gap week-day' + (day === info.today ? ' today' : '') },
      h('strong', null, DAYS()[weekday(day) - 1], ' ', h('span', { class: 'small muted' }, fmtDate(day, { day: 'numeric', month: 'short' }))),
      shut ? h('p', { class: 'small muted' }, '🚫 ', shut.label || t('Closed')) : list.length ? list.map((b) => h('button', { class: 'booking' + (b.mine ? ' mine' : '') + (b.status === 'pending' ? ' pending' : ''), type: 'button', onclick: () => bookingDialog(b, r.name, () => nav(start)) },
        h('span', { class: 'strong' }, `${hm(b.startsAt)}–${hm(b.endsAt)}`), ' ', b.status === 'pending' ? '⏳ ' : '', b.title || '', r.units > 1 ? ` (${b.units})` : '', h('div', { class: 'small muted' }, b.by))) : h('p', { class: 'small muted' }, t('Free all day')),
      !shut && r.mayBook && day >= info.today ? h('button', { class: 'linklike small', type: 'button', onclick: () => bookDialog(info, { room: r, day, onDone: () => nav(start) }) }, '＋ ', t('Book')) : null);
  })));
}

// ---- My bookings --------------------------------------------------------------------------------------------------------
export async function roomsMine(main) {
  const [info, d] = await Promise.all([get('/api/rooms'), get('/api/rooms/mine')]);
  main.append(tabs('mine', info));
  if (!d.bookings.length) { main.append(h('div', { class: 'empty' }, t('You have no bookings coming up.'))); return; }
  const STATUS = { confirmed: ['ok', t('Booked')], pending: ['warn', t('Waiting for approval')], refused: ['', t('Not accepted')] };
  main.append(h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('thead', null, h('tr', null, h('th', null, t('When')), h('th', null, t('Room or equipment')), h('th', null, t('What for')), h('th', null, ''), h('th', null, ''))),
    h('tbody', null, d.bookings.map((b) => h('tr', null,
      h('td', null, fmtDate(b.startsAt.slice(0, 10), { weekday: 'short', day: 'numeric', month: 'short' }), ' ', `${hm(b.startsAt)}–${hm(b.endsAt)}`, b.series ? h('span', { class: 'small muted' }, ' ↻') : null),
      h('td', null, b.room, b.units > 1 ? ` (${b.units})` : ''), h('td', null, b.title, b.className ? h('div', { class: 'small muted' }, b.className) : null),
      h('td', null, h('span', { class: 'pill ' + (STATUS[b.status]?.[0] || '') }, STATUS[b.status]?.[1] || b.status)),
      h('td', null, b.canChange ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => bookingDialog(b, b.room, () => go(`/rooms/mine?t=${Date.now()}`)) }, t('Open')) : null)))))));
}

// ---- Requests (room managers) -------------------------------------------------------------------------------------------
export async function roomsRequests(main) {
  const [info, d] = await Promise.all([get('/api/rooms'), get('/api/rooms/requests')]);
  main.append(tabs('requests', info));
  if (!d.requests.length) { main.append(h('div', { class: 'empty' }, t('No requests waiting.'))); return; }
  main.append(h('div', { class: 'stack' }, d.requests.map((b) => {
    const reason = h('input', { maxlength: 300, placeholder: t('A message (optional)'), 'aria-label': t('A message (optional)') });
    const decide = (approve) => async (e) => {
      e.target.disabled = true;
      await post(`/api/rooms/bookings/${b.id}/decide`, { approve, series: b.inSeries > 1, reason: reason.value });
      toast(approve ? t('Confirmed.') : t('Not accepted.')); go(`/rooms/requests?t=${Date.now()}`);
    };
    return h('div', { class: 'card stack small-gap' },
      h('div', { class: 'row between wrap' }, h('strong', null, b.room, ' · ', fmtDate(b.startsAt.slice(0, 10), { weekday: 'long', day: 'numeric', month: 'long' }), ' ', `${hm(b.startsAt)}–${hm(b.endsAt)}`),
        b.inSeries > 1 ? h('span', { class: 'pill' }, '↻ ', t('{n} dates', { n: b.inSeries })) : null),
      h('span', null, b.by, b.title ? ` – ${b.title}` : '', b.className ? ` (${b.className})` : ''), b.note ? h('p', { class: 'small' }, b.note) : null,
      h('div', { class: 'row wrap' }, reason, h('button', { class: 'btn primary', type: 'button', onclick: decide(true) }, '✓ ', t('Yes')), h('button', { class: 'btn ghost', type: 'button', onclick: decide(false) }, '✗ ', t('No'))));
  })));
}

// ---- Usage map (room managers) ------------------------------------------------------------------------------------------
/** One cell of the heat map: one hue, lighter to darker with how full it was; the number is always written too. */
function heatCell(share, demand, tip) {
  const td = h('td', { class: 'heat', title: tip });
  if (share === null) { td.classList.add('none'); td.append('–'); return td; }
  const p = Math.round(share * 100);
  td.style.background = `color-mix(in srgb, var(--focus) ${Math.max(4, p)}%, var(--paper))`;
  if (p >= 55) td.classList.add('dark');
  td.append(h('span', null, `${p}%`));
  if (demand) td.append(h('span', { class: 'heat-demand', 'aria-label': t('{n} turned away', { n: demand }) }, ` ⚠${demand}`));
  return td;
}
export async function roomsUsage(main) {
  const q = query();
  const info = await get('/api/rooms');
  main.append(tabs('usage', info));
  const to = /^\d{4}-\d{2}-\d{2}$/.test(q.to || '') ? q.to : info.today;
  const from = /^\d{4}-\d{2}-\d{2}$/.test(q.from || '') ? q.from : addDays(to, -83);
  const kind = ['room', 'equipment'].includes(q.kind) ? q.kind : '';
  const d = await get(`/api/rooms/usage?from=${from}&to=${to}${kind ? '&kind=' + kind : ''}`);
  const pick = q.room || 'all';
  const nav = (o) => { const p = { from, to, kind, room: pick, ...o }; go(`/rooms/usage?${new URLSearchParams(Object.entries(p).filter(([, v]) => v))}`); };
  const fromIn = h('input', { type: 'date', value: from }), toIn = h('input', { type: 'date', value: to });
  const kindSel = h('select', null, [['', t('Everything')], ['room', t('Rooms')], ['equipment', t('Equipment')]].map(([v, l]) => h('option', { value: v, selected: v === kind }, l)));
  const roomSel = h('select', null, h('option', { value: 'all' }, t('All of them together')), d.rooms.map((r) => h('option', { value: r.id, selected: String(r.id) === pick }, r.name)));
  const apply = h('button', { class: 'btn', type: 'button', onclick: () => nav({ from: fromIn.value, to: toIn.value, kind: kindSel.value, room: roomSel.value }) }, t('Show'));
  main.append(h('div', { class: 'card row wrap usage-filters' }, field(t('From'), fromIn), field(t('Until'), toIn), field(t('Show'), kindSel), field(t('Room or equipment'), roomSel), apply,
    h('div', { class: 'row small-gap' },
      h('button', { class: 'btn ghost small', type: 'button', onclick: () => nav({ from: addDays(info.today, -27), to: info.today }) }, t('Last 4 weeks')),
      h('button', { class: 'btn ghost small', type: 'button', onclick: () => nav({ from: addDays(info.today, -83), to: info.today }) }, t('Last 12 weeks'))),
    h('a', { class: 'btn ghost small', href: `/api/rooms/usage?from=${from}&to=${to}${kind ? '&kind=' + kind : ''}&format=csv`, download: '' }, '⬇ ', t('Spreadsheet (CSV)'))));
  if (!d.rooms.length) { main.append(h('div', { class: 'empty' }, t('Nothing to show yet.'))); return; }
  main.append(h('p', { class: 'small muted' }, t('{n} school days. A square shows how much of that period was booked on that weekday (for equipment: how many of the items). ⚠ counts the times someone wanted it and could not have it.', { n: d.schoolDays })));

  // The heat map: weekdays × periods
  const chosen = pick === 'all' ? d.rooms : d.rooms.filter((r) => String(r.id) === pick);
  const cell = (w, i) => {
    const shares = chosen.map((r) => r.cells[w][i].share).filter((x) => x !== null);
    return { share: shares.length ? shares.reduce((a, b) => a + b, 0) / shares.length : null, demand: chosen.reduce((n, r) => n + r.cells[w][i].demand, 0) };
  };
  main.append(h('div', { class: 'card stack' }, h('h2', null, pick === 'all' ? t('When is it busiest?') : chosen[0]?.name),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table heat-map' },
      h('caption', { class: 'sr-only' }, t('How full each weekday and period was')),
      h('thead', null, h('tr', null, h('th', null, ''), d.slots.map((s) => h('th', { scope: 'col' }, s.label, h('br'), h('span', { class: 'small muted' }, `${s.starts}–${s.ends}`))))),
      h('tbody', null, [0, 1, 2, 3, 4].map((w) => h('tr', null, h('th', { scope: 'row' }, DAYS()[w]),
        d.slots.map((s, i) => { const c = cell(w, i); return heatCell(c.share, c.demand, `${DAYS()[w]} ${s.starts}–${s.ends}: ${c.share === null ? '–' : pct(c.share)}${c.demand ? ' · ' + t('{n} turned away', { n: c.demand }) : ''}`); })))))),
    h('div', { class: 'heat-legend small muted', 'aria-hidden': 'true' }, t('Less booked'), [0, 25, 50, 75, 100].map((p) => { const s = h('span', { class: 'heat-swatch' }); s.style.background = `color-mix(in srgb, var(--focus) ${Math.max(4, p)}%, var(--paper))`; return s; }), t('More booked'))));

  // The busiest, and who was turned away
  const top = [...d.rooms].sort((a, b) => b.share - a.share);
  main.append(h('div', { class: 'card stack' }, h('h2', null, t('Most used')),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', null, h('tr', null, h('th', null, t('Room or equipment')), h('th', null, t('Booked')), h('th', null, t('Hours')), h('th', null, t('Bookings')), h('th', null, t('Turned away')), h('th', null, t('Not accepted')))),
      h('tbody', null, top.map((r) => {
        const bar = h('span', { class: 'share-bar' }, h('span'));
        bar.firstChild.style.width = pct(r.share);
        return h('tr', null, h('th', { scope: 'row' }, h('a', { href: `#/rooms/usage?${new URLSearchParams({ from, to, kind, room: r.id })}` }, r.name), r.units > 1 ? h('span', { class: 'small muted' }, ` ×${r.units}`) : null),
          h('td', null, h('span', { class: 'row small-gap' }, bar, pct(r.share))), h('td', null, String(r.hours)), h('td', null, String(r.bookings)),
          h('td', null, r.demand.clash ? h('strong', null, '⚠ ', r.demand.clash) : '0'), h('td', null, String(r.demand.refused)));
      }))))));
  if (d.noneFree.length) main.append(h('div', { class: 'card stack small-gap' }, h('h2', null, t('Nothing free')),
    h('p', { class: 'small muted' }, t('Times staff looked for a free one and every one was taken.')),
    h('ul', null, d.noneFree.map((x) => h('li', null, `${x.type || KIND()[x.kind]}: `, h('strong', null, x.n))))));
}

// ---- Managing rooms (room managers) -------------------------------------------------------------------------------------
function roomDialog(settings, r = null) {
  const v = r || { kind: 'room', units: 1, onlyUsers: [] };
  const kind = h('select', null, Object.entries(KIND()).map(([k, l]) => h('option', { value: k, selected: k === v.kind }, l)));
  const name = h('input', { maxlength: 120, value: v.name || '', required: true });
  const type = h('input', { maxlength: 60, value: v.type || '', list: 'room-types', placeholder: t('For example: Computer room, Tablets') });
  const building = h('input', { maxlength: 60, value: v.building || '' });
  const capacity = h('input', { type: 'number', min: 0, value: v.capacity ?? '', class: 'short' });
  const units = h('input', { type: 'number', min: 1, max: 500, value: v.units || 1, class: 'short' });
  const desc = h('textarea', { rows: 3, maxlength: 2000 }, v.description || '');
  const approval = h('input', { type: 'checkbox', checked: v.needsApproval });
  const weeks = h('input', { type: 'number', min: 0, max: 104, value: v.maxWeeksAhead || '', class: 'short', placeholder: '–' });
  const hours = h('input', { type: 'number', min: 0, max: 100, value: v.maxHoursWeek || '', class: 'short', placeholder: '–' });
  const only = settings.staff.map((s) => ({ s, box: h('input', { type: 'checkbox', checked: v.onlyUsers.includes(s.id) }) }));
  const active = h('input', { type: 'checkbox', checked: r ? r.active : true });
  let photoId, photoUrl = v.photo;
  const photoBox = h('div', { class: 'row wrap small-gap' });
  const drawPhoto = () => photoBox.replaceChildren(photoUrl ? h('img', { src: photoUrl, alt: '', class: 'room-photo small' }) : h('span', { class: 'small muted' }, t('No photo')),
    h('button', { class: 'btn ghost small', type: 'button', onclick: async (e) => {
      const f = await pickFile('image/*'); if (!f) return;
      e.target.disabled = true;
      try { const up = await upload('room_photo', await imageToJpeg(f, 1200), 'room'); photoId = up.id; photoUrl = `/files/${up.id}`; drawPhoto(); } finally { e.target.disabled = false; }
    } }, '📷 ', photoUrl ? t('Change the photo') : t('Add a photo')),
    photoUrl ? h('button', { class: 'linklike small', type: 'button', onclick: () => { photoId = ''; photoUrl = null; drawPhoto(); } }, t('Remove')) : null);
  drawPhoto();
  const unitsField = field(t('How many are there?'), units, t('For example 24 iPads: staff can book some of them.'));
  const capField = field(t('Places'), capacity);
  const sync = () => { unitsField.hidden = kind.value !== 'equipment'; capField.hidden = kind.value === 'equipment'; };
  kind.addEventListener('change', sync); sync();
  const ok = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  const close = modal(r ? r.name : t('Add a room or equipment'), [
    h('div', { class: 'row wrap' }, field(t('Kind'), kind), field(t('Name'), name)),
    h('datalist', { id: 'room-types' }, [...new Set(settings.rooms.map((x) => x.type).filter(Boolean))].map((x) => h('option', { value: x }))),
    h('div', { class: 'row wrap' }, field(t('Type'), type, t('Rooms of the same type are suggested when one is taken.')), field(t('Building'), building), capField, unitsField),
    field(t('Description (optional)'), desc), field(t('Photo (optional)'), photoBox),
    h('details', null, h('summary', null, t('Rules')),
      h('div', { class: 'stack small-gap' },
        h('label', { class: 'check' }, approval, t('Bookings need approval by a room manager')),
        h('div', { class: 'row wrap' }, field(t('Book at most this many weeks ahead'), weeks), field(t('Hours a week for each person'), hours)),
        h('fieldset', { class: 'stack small-gap' }, h('legend', null, t('Only these staff can book it (none ticked: everyone)')),
          h('div', { class: 'chips' }, only.map(({ s, box }) => h('label', { class: 'chip' }, box, s.name)))),
        h('label', { class: 'check' }, active, t('Can be booked (untick to hide it without losing its history)')))),
    h('div', { class: 'row end' }, ok)], { wide: true });
  ok.addEventListener('click', busy(ok, async () => {
    if (!name.value.trim()) { fieldError(name, t('Please add a name.')); return; }
    const body = { kind: kind.value, name: name.value, type: type.value, building: building.value, capacity: capacity.value === '' ? null : Number(capacity.value), units: Number(units.value) || 1,
      description: desc.value, needsApproval: approval.checked, maxWeeksAhead: Number(weeks.value) || 0, maxHoursWeek: Number(hours.value) || 0,
      onlyUsers: only.filter((o) => o.box.checked).map((o) => o.s.id), active: active.checked, ...(photoId !== undefined ? { photoFileId: photoId || null } : {}) };
    if (r) await api('PUT', `/api/rooms/${r.id}`, body); else await post('/api/rooms', body);
    close(); go(`/rooms/manage?t=${Date.now()}`);
  }));
}

export async function roomsManage(main) {
  const [info, settings, all] = await Promise.all([get('/api/rooms'), get('/api/rooms-settings'), get('/api/rooms?all=1')]);
  settings.rooms = all.rooms;
  const reload = () => go(`/rooms/manage?t=${Date.now()}`);
  main.append(tabs('manage', info));
  // Rooms and equipment
  main.append(h('div', { class: 'card stack' }, h('div', { class: 'row between wrap' }, h('h2', null, t('Rooms and equipment')), h('button', { class: 'btn primary', type: 'button', onclick: () => roomDialog(settings) }, '＋ ', t('Add'))),
    all.rooms.length ? h('div', { class: 'room-list' }, all.rooms.map((r) => h('div', { class: 'room-item' + (r.active ? '' : ' inactive') }, roomPhoto(r, 'room-photo small'),
      h('div', { class: 'stack small-gap grow' }, h('strong', null, r.name, r.active ? '' : ` (${t('hidden')})`), h('span', { class: 'small muted' }, [KIND()[r.kind], r.type, r.building].filter(Boolean).join(' · ')), h('span', { class: 'small' }, ruleLine(r))),
      h('div', { class: 'row small-gap' }, h('button', { class: 'btn ghost small', type: 'button', onclick: () => roomDialog(settings, r) }, '✏️ ', t('Change')),
        h('button', { class: 'linklike small danger-text', type: 'button', onclick: async () => {
          if (!(await confirmBox(t('Delete {name} and its history? To keep the history, hide it instead.', { name: r.name }), { danger: true, ok: t('Delete') }))) return;
          await api('DELETE', `/api/rooms/${r.id}`); reload();
        } }, '🗑'))))) : h('p', { class: 'muted' }, t('Nothing yet. Add rooms (the hall, the computer room) and equipment (an iPad trolley, Bee-Bots), with a photo or just a name.'))));

  // The school day
  const rows = h('div', { class: 'stack small-gap' });
  const addRow = (p = { label: '', starts: '', ends: '', days: '12345' }) => {
    const label = h('input', { maxlength: 40, value: p.label, class: 'short', 'aria-label': t('Name') });
    const a = h('input', { type: 'time', value: p.starts, 'aria-label': t('Starts') }), b = h('input', { type: 'time', value: p.ends, 'aria-label': t('Ends') });
    const days = [1, 2, 3, 4, 5].map((n) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', checked: p.days.includes(String(n)), value: n }), DAYS()[n - 1].slice(0, 2)));
    const row = h('div', { class: 'row wrap small-gap period-row' }, label, a, '–', b, h('span', { class: 'chips' }, days), h('button', { class: 'linklike small', type: 'button', 'aria-label': t('Remove'), onclick: () => row.remove() }, '✕'));
    row.read = () => ({ label: label.value.trim(), starts: a.value, ends: b.value, days: days.map((d) => d.firstChild).filter((x) => x.checked).map((x) => x.value).join('') });
    rows.append(row);
  };
  settings.periods.forEach(addRow);
  const savePeriods = h('button', { class: 'btn primary', type: 'button' }, t('Save the school day'));
  savePeriods.addEventListener('click', busy(savePeriods, async () => { await api('PUT', '/api/rooms-settings/periods', { periods: [...rows.children].map((r) => r.read()).filter((p) => p.label || p.starts) }); toast(t('Saved.')); reload(); }));
  main.append(h('div', { class: 'card stack' }, h('h2', null, t('The school day')),
    h('p', { class: 'small muted' }, t('The periods staff book by. Without periods, staff book by the hour. Untick a day when a period does not happen (for example Wednesday afternoons).')),
    rows, h('div', { class: 'row wrap' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => addRow() }, '＋ ', t('Add a period')), savePeriods)));

  // Closures
  const cFrom = h('input', { type: 'date' }), cTo = h('input', { type: 'date' }), cLabel = h('input', { maxlength: 80, placeholder: t('For example: Half term, Painting') });
  const cRoom = h('select', null, h('option', { value: '' }, t('The whole school')), all.rooms.map((r) => h('option', { value: r.id }, r.name)));
  const addClosure = h('button', { class: 'btn', type: 'button' }, '＋ ', t('Add'));
  addClosure.addEventListener('click', busy(addClosure, async () => {
    const d = await post('/api/rooms-settings/closures', { startsOn: cFrom.value, endsOn: cTo.value || cFrom.value, label: cLabel.value, roomId: cRoom.value ? Number(cRoom.value) : null });
    toast(d.affected ? t('Added. {n} bookings fall in it; their owners have been told.', { n: d.affected }) : t('Added.')); reload();
  }));
  main.append(h('div', { class: 'card stack' }, h('h2', null, t('Closed days')),
    h('p', { class: 'small muted' }, t('Holidays, or a room that cannot be used. Repeating bookings skip these days.')),
    settings.closures.length ? h('ul', null, settings.closures.map((c) => h('li', null, fmtDate(c.startsOn), c.endsOn !== c.startsOn ? ` – ${fmtDate(c.endsOn)}` : '', ' · ',
      c.roomId ? (all.rooms.find((r) => r.id === c.roomId)?.name || '') : t('The whole school'), c.label ? ` · ${c.label}` : '', ' ',
      h('button', { class: 'linklike small', type: 'button', 'aria-label': t('Remove'), onclick: async () => { await api('DELETE', `/api/rooms-settings/closures/${c.id}`); reload(); } }, '✕')))) : null,
    h('div', { class: 'row wrap' }, field(t('From'), cFrom), field(t('Until'), cTo), field(t('Which'), cRoom), field(t('Why'), cLabel), addClosure)));

  // Room managers (admins choose them)
  if (settings.canSetManagers) {
    const boxes = settings.staff.filter((s) => s.role !== 'admin').map((s) => ({ s, box: h('input', { type: 'checkbox', checked: s.manager }) }));
    const cBoxes = settings.staff.filter((s) => s.role !== 'admin').map((s) => ({ s, box: h('input', { type: 'checkbox', checked: s.caretaker }) }));
    const saveM = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
    saveM.addEventListener('click', busy(saveM, async () => { await api('PUT', '/api/rooms-settings/managers', { userIds: boxes.filter((b) => b.box.checked).map((b) => b.s.id), caretakerIds: cBoxes.filter((b) => b.box.checked).map((b) => b.s.id) }); toast(t('Saved.')); }));
    main.append(h('div', { class: 'card stack' }, h('h2', null, t('Room managers')),
      h('p', { class: 'small muted' }, t('Room managers add rooms, say yes or no to requests, close rooms and see the usage map. Admins always can.')),
      h('div', { class: 'chips' }, boxes.map(({ s, box }) => h('label', { class: 'chip' }, box, s.name))),
      h('h3', null, t('Caretakers')), h('p', { class: 'small muted' }, t('Caretakers get an e-mail when a fault is reported and work through the list. Room managers can too.')),
      h('div', { class: 'chips' }, cBoxes.map(({ s, box }) => h('label', { class: 'chip' }, box, s.name))), h('div', null, saveM)));
  }
}

// ---- Faults (1.27.0) ----------------------------------------------------------------------------------------------------
export function faultDialog(info, room = null) {
  const sel = h('select', null, info.rooms.map((r) => h('option', { value: r.id, selected: r.id === room?.id }, `${r.kind === 'equipment' ? '🧰' : '🚪'} ${r.name}`)));
  const desc = h('textarea', { rows: 3, maxlength: 1000, placeholder: t('What is wrong? For example: the projector does not switch on') });
  const out = h('input', { type: 'checkbox' });
  const units = h('input', { type: 'number', min: 1, value: 1, class: 'short' });
  const unitsField = field(t('How many are out of use?'), units);
  const sync = () => { const r = info.rooms.find((x) => String(x.id) === sel.value); units.max = r?.units || 1; unitsField.hidden = !out.checked || !r || r.units <= 1; };
  sel.addEventListener('change', sync); out.addEventListener('change', sync);
  let photoId = null;
  const photo = h('button', { class: 'btn ghost small', type: 'button' }, '📷 ', t('Add a photo (optional)'));
  photo.addEventListener('click', busy(photo, async () => { const f = await pickFile('image/*', 'environment'); if (!f) return; photoId = (await upload('fault_photo', await imageToJpeg(f, 1400), 'fault')).id; photo.textContent = '✓ ' + t('Photo added'); }));
  const ok = h('button', { class: 'btn primary', type: 'button' }, t('Report'));
  const close = modal(t('Report a fault'), [field(t('Room or equipment'), sel), field(t('What is wrong'), desc), photo,
    h('label', { class: 'check' }, out, t('Out of use – nobody can book it until it is fixed')), unitsField,
    h('p', { class: 'small muted' }, t('The caretakers and room managers get an e-mail. You get one when it is fixed.')), h('div', { class: 'row end' }, ok)]);
  sync();
  ok.addEventListener('click', busy(ok, async () => {
    if (!desc.value.trim()) { fieldError(desc, t('Please say what is wrong.')); return; }
    await post(`/api/rooms/${sel.value}/faults`, { description: desc.value, photoFileId: photoId, outOfUse: out.checked, unitsOut: Number(units.value) || 1 });
    close(); toast(t('Thank you – reported.')); go(`/rooms/faults?t=${Date.now()}`);
  }));
}

export async function roomsFaults(main) {
  const q = query();
  const [info, d] = await Promise.all([get('/api/rooms'), get(`/api/faults${q.done ? '?status=done' : ''}`)]);
  main.append(tabs('faults', info),
    h('div', { class: 'row between wrap' }, h('div', { class: 'row small-gap' },
      h('a', { class: 'chip' + (q.done ? '' : ' on'), href: '#/rooms/faults' }, t('Open ##status')), h('a', { class: 'chip' + (q.done ? ' on' : ''), href: '#/rooms/faults?done=1' }, t('Closed (90 days)'))),
      h('button', { class: 'btn primary', type: 'button', onclick: () => faultDialog(info) }, '🔧 ', t('Report a fault'))));
  if (!d.faults.length) { main.append(h('div', { class: 'empty' }, q.done ? t('Nothing closed lately.') : t('No faults reported. 🎉'))); return; }
  const STATUS = { open: ['warn', t('Reported')], in_progress: ['', t('Being fixed')], done: ['ok', t('Fixed')], wont_fix: ['', t('Closed without a repair')] };
  main.append(h('div', { class: 'stack' }, d.faults.map((f) => {
    const card = h('div', { class: 'card stack small-gap' + (f.unitsOut ? ' fault-out' : '') },
      h('div', { class: 'row between wrap' }, h('strong', null, '🔧 ', f.room), h('span', { class: 'row small-gap' }, f.unitsOut ? h('span', { class: 'pill warn' }, '🚫 ', f.units > 1 ? t('{n} out of use', { n: f.unitsOut }) : t('Out of use')) : null, h('span', { class: 'pill ' + STATUS[f.status][0] }, STATUS[f.status][1]))),
      h('p', null, f.description), f.photo ? h('a', { href: f.photo, target: '_blank', rel: 'noopener' }, h('img', { src: f.photo, alt: t('Photo of the fault'), class: 'fault-photo' })) : null,
      h('span', { class: 'small muted' }, t('Reported by {name}', { name: f.by }), ' · ', fmtDate(f.createdAt), f.assigned ? ` · ${t('With {name}', { name: f.assigned })}` : '', f.doneAt ? ` · ${fmtDate(f.doneAt)}` : ''),
      f.notes ? h('p', { class: 'small' }, '📝 ', f.notes) : null);
    if (!q.done && d.caretaker) {
      const st = h('select', { 'aria-label': t('Status') }, Object.entries(STATUS).map(([k, [, l]]) => h('option', { value: k, selected: k === f.status }, l)));
      const who = h('select', { 'aria-label': t('Who fixes it') }, h('option', { value: '' }, t('Nobody yet')), d.staff.map((s) => h('option', { value: s.id, selected: s.id === f.assignedTo }, s.name)));
      const notes = h('input', { value: f.notes, maxlength: 2000, placeholder: t('Notes (sent to the person who reported it when you close it)'), 'aria-label': t('Notes') });
      const outN = h('input', { type: 'number', min: 0, max: f.units, value: f.unitsOut, class: 'short', 'aria-label': t('How many are out of use?') });
      const save = h('button', { class: 'btn small primary', type: 'button' }, t('Save'));
      save.addEventListener('click', busy(save, async () => { await api('PUT', `/api/faults/${f.id}`, { status: st.value, assignedTo: who.value ? Number(who.value) : null, notes: notes.value, unitsOut: Number(outN.value) || 0 }); toast(t('Saved.')); go(`/rooms/faults?t=${Date.now()}`); }));
      card.append(h('div', { class: 'row wrap small-gap inline-selects' }, st, who, h('label', { class: 'row small-gap small' }, t('Out of use'), outN), notes, save));
    } else if (!q.done && f.mine) {
      card.append(h('div', null, h('button', { class: 'btn small ghost', type: 'button', onclick: async () => { await api('PUT', `/api/faults/${f.id}`, { status: 'done', notes: t('Fixed itself, or I fixed it') }); go(`/rooms/faults?t=${Date.now()}`); } }, '✓ ', t('It works again'))));
    }
    return card;
  })));
}
