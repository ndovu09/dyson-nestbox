// Clubs (1.27.0): staff run clubs with places, a waiting list and a register; families ask for a place; children see
// their clubs. No payments.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, field, modal, busy, confirmBox, fmtDate, query, state } from '../core.js';
import { howLink } from './common.js';

const addDays = (day, n) => { const x = new Date(day + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const REPEAT = () => ({ weekly: t('Every week'), fortnightly: t('Every two weeks'), once: t('Once') });
const MARK = () => ({ present: ['✓', t('Present')], late: ['⏰', t('Late')], absent: ['✗', t('Absent')], excused: ['✉', t('Excused')] });
const when = (c) => `${c.nextDay ? fmtDate(c.nextDay, { weekday: 'long', day: 'numeric', month: 'short' }) : t('No more sessions')} · ${c.starts}–${c.ends}`;
const placesLine = (c) => (c.places ? t('{n} of {m} places left', { n: c.placesLeft, m: c.places }) : t('No limit on places'));

function clubDialog(c = null) {
  const v = c || { repeat: 'weekly', places: 12, yearGroups: [], open: true };
  const name = h('input', { maxlength: 120, value: v.name || '' });
  const desc = h('textarea', { rows: 2, maxlength: 2000 }, v.description || '');
  const place = h('input', { maxlength: 120, value: v.place || '' });
  const leaderName = h('input', { maxlength: 120, value: v.leaderId ? '' : v.leader || '', placeholder: t('For example: Coach Marc (FC Quail)') });
  const starts = h('input', { type: 'time', value: v.starts || '15:30' }), ends = h('input', { type: 'time', value: v.ends || '16:30' });
  const first = h('input', { type: 'date', value: v.firstDay || '' }), last = h('input', { type: 'date', value: v.lastDay || '' });
  const repeat = h('select', null, Object.entries(REPEAT()).map(([k, l]) => h('option', { value: k, selected: k === v.repeat }, l)));
  const places = h('input', { type: 'number', min: 0, max: 500, value: v.places, class: 'short' });
  const years = h('input', { value: (v.yearGroups || []).join(', '), placeholder: '2, 3', class: 'short' });
  const bring = h('input', { maxlength: 300, value: v.bring || '' });
  const open = h('input', { type: 'checkbox', checked: v.open });
  const ok = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  const close = modal(c ? c.name : t('New club'), [
    field(t('Name'), name), field(t('What happens'), desc),
    h('div', { class: 'row wrap' }, field(t('Where'), place), field(t('Run by someone from outside the school? Their name'), leaderName, t('Leave empty if you run it.'))),
    h('div', { class: 'row wrap' }, field(t('Starts'), starts), field(t('Ends'), ends), field(t('Repeat'), repeat)),
    h('div', { class: 'row wrap' }, field(t('First day'), first), field(t('Last day'), last)),
    h('div', { class: 'row wrap' }, field(t('Places'), places, t('0 = no limit')), field(t('Year groups'), years, t('Empty = everyone'))),
    field(t('What to bring'), bring),
    h('label', { class: 'check' }, open, t('Families can ask for a place')),
    h('p', { class: 'small muted' }, t('When the club is full, children go on a waiting list. When a place comes free, the first child waiting gets it and the family gets an e-mail. School holidays (closed days under Rooms) are skipped.')),
    h('div', { class: 'row end' }, ok)], { wide: true });
  ok.addEventListener('click', busy(ok, async () => {
    const body = { name: name.value, description: desc.value, place: place.value, leaderName: leaderName.value, leaderId: leaderName.value ? null : (v.leaderId || state.me.user.id),
      starts: starts.value, ends: ends.value, firstDay: first.value, lastDay: last.value || first.value, repeat: repeat.value, places: Number(places.value) || 0,
      yearGroups: years.value.split(/[,;\s]+/).filter(Boolean), bring: bring.value, open: open.checked };
    const d = c ? await api('PUT', `/api/clubs/${c.id}`, body) : await post('/api/clubs', body);
    close(); go(`/clubs/${c ? c.id : d.id}?t=${Date.now()}`);
  }));
}

// ---- Staff ------------------------------------------------------------------------------------------------------------
export async function staffList(main) {
  const { clubs } = await get('/api/clubs');
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '⚽ ', t('Clubs')), howLink('guides/clubs.md')),
    h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'button', onclick: () => clubDialog() }, '＋ ', t('New club'))));
  if (!clubs.length) { main.append(h('div', { class: 'empty' }, t('No clubs yet. Add the first one – chess, football, choir…'))); return; }
  main.append(h('div', { class: 'card-grid' }, clubs.map((c) => h('a', { class: 'card stack small-gap club-card', href: `#/clubs/${c.id}` },
    h('strong', null, c.name), h('span', { class: 'small muted' }, [c.place, c.leader].filter(Boolean).join(' · ')), h('span', { class: 'small' }, when(c)),
    h('span', { class: 'row wrap small-gap' }, h('span', { class: 'pill' }, c.places ? t('{n} of {m}', { n: c.members, m: c.places }) : t('{n} children', { n: c.members })),
      c.waiting ? h('span', { class: 'pill warn' }, t('{n} waiting', { n: c.waiting })) : null, c.open ? null : h('span', { class: 'pill' }, t('Closed to new children')))))));
}

export async function clubPage(main, { id }) {
  const d = await get(`/api/clubs/${id}`);
  const c = d.club;
  const reload = () => go(`/clubs/${id}?t=${Date.now()}`);
  main.append(h('a', { class: 'btn ghost', href: '#/clubs' }, '← ', t('Clubs')),
    h('div', { class: 'row between wrap' }, h('h1', null, '⚽ ', c.name), h('div', { class: 'row small-gap' },
      c.canEdit ? h('button', { class: 'btn ghost', type: 'button', onclick: () => clubDialog(c) }, '✏️ ', t('Change')) : null,
      h('a', { class: 'btn ghost', href: `/api/clubs/${id}/register.csv`, download: '' }, '⬇ ', t('Register (CSV)')),
      c.canEdit ? h('button', { class: 'linklike small danger-text', type: 'button', onclick: async () => { if (await confirmBox(t('Delete this club, its places and registers?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/clubs/${id}`); go('/clubs'); } } }, '🗑') : null)),
    h('p', { class: 'muted' }, [c.place, c.leader, `${c.starts}–${c.ends}`, REPEAT()[c.repeat], `${fmtDate(c.firstDay)} – ${fmtDate(c.lastDay)}`].filter(Boolean).join(' · ')),
    c.description ? h('p', null, c.description) : null, c.bring ? h('p', { class: 'small' }, '🎒 ', c.bring) : null);

  // Today's register first
  const todays = d.sessions.find((s) => s.day === d.today && !s.cancelled);
  if (todays) main.append(h('a', { class: 'notice link-notice', href: `#/clubs/${id}/register/${todays.id}` }, '📋 ', t('Take today’s register'), todays.marked ? ` (${t('{n} marked', { n: todays.marked })})` : ''));

  // Children and the waiting list
  const members = d.members.filter((m) => m.status === 'member'), waiting = d.members.filter((m) => m.status === 'waiting');
  const row = (m) => h('li', { class: 'row between wrap' }, h('span', null, m.avatar, ' ', m.name, h('span', { class: 'small muted' }, ' · ', m.classes || m.yearGroup || '')),
    h('span', { class: 'row small-gap' },
      m.status === 'waiting' ? h('button', { class: 'btn small', type: 'button', onclick: async () => { await post(`/api/clubs/${id}/promote`, { pupilId: m.pupilId }); reload(); } }, t('Give a place')) : null,
      h('button', { class: 'linklike small', type: 'button', onclick: async () => { if (await confirmBox(t('Take {name} off the list?', { name: m.name }))) { await post(`/api/clubs/${id}/leave`, { pupilId: m.pupilId }); reload(); } } }, '✕')));
  const clsSel = h('select', { 'aria-label': t('Class') }, h('option', { value: '' }, t('Class…')), (state.me.classes || []).map((k) => h('option', { value: k.id }, k.name)));
  const kidSel = h('select', { disabled: true, 'aria-label': t('Child') }, h('option', { value: '' }, t('Child…')));
  clsSel.addEventListener('change', async () => {
    kidSel.replaceChildren(h('option', { value: '' }, t('Child…')));
    if (!clsSel.value) return;
    const cl = await get(`/api/classes/${clsSel.value}`);
    kidSel.append(...cl.pupils.filter((p) => !p.sample && !d.members.some((m) => m.pupilId === p.id)).map((p) => h('option', { value: p.id }, p.name)));
    kidSel.disabled = false;
  });
  const add = h('button', { class: 'btn', type: 'button' }, '＋ ', t('Add'));
  add.addEventListener('click', busy(add, async () => { if (!kidSel.value) return; const r = await post(`/api/clubs/${id}/join`, { pupilId: Number(kidSel.value) }); toast(r.status === 'waiting' ? t('The club is full: on the waiting list.') : t('Added.')); reload(); }));
  main.append(h('div', { class: 'card stack' }, h('h2', null, t('Children'), ' ', h('span', { class: 'small muted' }, placesLine(c))),
    members.length ? h('ul', { class: 'plain-list' }, members.map(row)) : h('p', { class: 'muted' }, t('No children yet.')),
    waiting.length ? [h('h3', null, t('Waiting list')), h('ol', { class: 'plain-list' }, waiting.map(row))] : null,
    h('div', { class: 'row wrap small-gap inline-selects' }, clsSel, kidSel, add)));

  // Sessions
  const sessionRow = (s) => h('tr', { class: s.cancelled ? 'muted' : null },
      h('td', null, fmtDate(s.day, { weekday: 'short', day: 'numeric', month: 'short' }), s.day === d.today ? h('span', { class: 'pill ok' }, ' ', t('Today')) : null),
      h('td', null, s.cancelled ? `🚫 ${t('Cancelled')}${s.note ? ' – ' + s.note : ''}` : s.marked ? t('{n} marked', { n: s.marked }) : ''),
      h('td', null, s.cancelled ? null : h('a', { class: 'btn small ghost', href: `#/clubs/${id}/register/${s.id}` }, '📋 ', t('Register'))),
      h('td', null, s.day >= d.today ? h('button', { class: 'linklike small', type: 'button', onclick: async () => {
        if (s.cancelled) { await api('PUT', `/api/clubs/${id}/sessions/${s.id}`, { cancelled: false }); reload(); return; }
        const note = h('input', { maxlength: 300, placeholder: t('Why (sent to families)') });
        const ok = h('button', { class: 'btn danger', type: 'button' }, t('Cancel this session'));
        const close = modal(t('Cancel {date}?', { date: fmtDate(s.day) }), [h('p', null, t('Families of the children in the club get an e-mail.')), note, h('div', { class: 'row end' }, ok)]);
        ok.addEventListener('click', busy(ok, async () => { await api('PUT', `/api/clubs/${id}/sessions/${s.id}`, { cancelled: true, note: note.value }); close(); reload(); }));
      } }, s.cancelled ? t('Restore') : t('Cancel')) : null));
  const table = (list) => h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('tbody', null, list.map(sessionRow))));
  const recent = addDays(d.today, -14);
  const older = d.sessions.filter((s) => s.day < recent), later = d.sessions.filter((s) => s.day >= recent);
  main.append(h('div', { class: 'card stack' }, h('h2', null, t('Sessions')),
    older.length ? h('details', null, h('summary', null, t('Earlier sessions ({n})', { n: older.length })), table(older)) : null, table(later)));
}

export async function registerPage(main, { id, sid }) {
  const [d, r] = await Promise.all([get(`/api/clubs/${id}`), get(`/api/clubs/${id}/register/${sid}`)]);
  const marks = Object.fromEntries(r.pupils.map((p) => [p.id, p.mark]));
  const today = r.session.day === d.today;
  main.append(h('a', { class: 'btn ghost', href: `#/clubs/${id}` }, '← ', d.club.name),
    h('h1', null, '📋 ', t('Register'), ' · ', fmtDate(r.session.day, { weekday: 'long', day: 'numeric', month: 'long' })),
    today ? h('p', { class: 'small muted' }, t('Families of children marked absent today get an e-mail when you save, so nobody is missing without anyone knowing.')) : null);
  if (!r.pupils.length) { main.append(h('div', { class: 'empty' }, t('No children in this club yet.'))); return; }
  const list = h('div', { class: 'stack small-gap' }, r.pupils.map((p) => {
    const btns = Object.entries(MARK()).map(([k, [icon, label]]) => {
      const b = h('button', { class: 'chip mark-' + k + (marks[p.id] === k ? ' on' : ''), type: 'button', 'aria-pressed': String(marks[p.id] === k) }, icon, ' ', label);
      b.addEventListener('click', () => { marks[p.id] = marks[p.id] === k ? null : k; for (const x of b.parentElement.children) { const on = x === b && marks[p.id] === k; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); } });
      return b;
    });
    return h('div', { class: 'card row between wrap register-row' }, h('strong', null, p.avatar, ' ', p.name), h('div', { class: 'row wrap small-gap' }, btns));
  }));
  const allHere = h('button', { class: 'btn ghost', type: 'button', onclick: () => { for (const p of r.pupils) if (!marks[p.id]) marks[p.id] = 'present'; list.querySelectorAll('.register-row').forEach((row, i) => { const k = marks[r.pupils[i].id]; row.querySelectorAll('.chip').forEach((x) => { const on = x.classList.contains('mark-' + k); x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); }); } }, t('Everyone else is here'));
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save the register'));
  save.addEventListener('click', busy(save, async () => {
    const res = await api('PUT', `/api/clubs/${id}/register/${sid}`, { marks });
    toast(res.told ? t('Saved. {n} families told their child was absent.', { n: res.told }) : t('Saved.'));
    go(`/clubs/${id}?t=${Date.now()}`);
  }));
  main.append(list, h('div', { class: 'row wrap end' }, allHere, save));
}

// ---- Families -----------------------------------------------------------------------------------------------------------
export async function parentClubs(main) {
  const kids = state.me.children || [];
  if (!kids.length) return main.append(h('div', { class: 'empty' }, t('No children are linked to your account yet. Please contact the school.')));
  const q = query();
  const child = kids.find((k) => String(k.id) === q.child) || kids[0];
  const { clubs } = await get(`/api/clubs?pupilId=${child.id}`);
  main.append(h('h1', null, '⚽ ', t('Clubs')),
    kids.length > 1 ? h('nav', { class: 'tabs' }, kids.map((k) => h('a', { class: 'tab' + (k.id === child.id ? ' on' : ''), href: `#/clubs?child=${k.id}` }, k.avatar, ' ', k.firstName))) : null,
    h('p', { class: 'muted' }, t('Clubs {name} can go to. Ask for a place; if a club is full, {name} goes on the waiting list and you get an e-mail when a place comes free.', { name: child.firstName })));
  if (!clubs.length) { main.append(h('div', { class: 'empty' }, t('No clubs for {name} at the moment.', { name: child.firstName }))); return; }
  main.append(h('div', { class: 'stack' }, clubs.map((c) => {
    const act = h('button', { class: 'btn ' + (c.status ? 'ghost' : 'primary'), type: 'button' }, c.status ? t('Give up the place') : c.placesLeft === 0 ? t('Join the waiting list') : t('Ask for a place'));
    act.addEventListener('click', busy(act, async () => {
      if (c.status) { if (!(await confirmBox(t('Take {name} out of {club}?', { name: child.firstName, club: c.name })))) return; await post(`/api/clubs/${c.id}/leave`, { pupilId: child.id }); }
      else { const r = await post(`/api/clubs/${c.id}/join`, { pupilId: child.id }); toast(r.status === 'waiting' ? t('{name} is on the waiting list.', { name: child.firstName }) : t('{name} has a place.', { name: child.firstName })); }
      go(`/clubs?child=${child.id}&t=${Date.now()}`);
    }));
    return h('div', { class: 'card stack small-gap' },
      h('div', { class: 'row between wrap' }, h('strong', { class: 'big-text' }, c.name),
        c.status === 'member' ? h('span', { class: 'pill ok' }, '✓ ', t('{name} has a place', { name: child.firstName })) : c.status === 'waiting' ? h('span', { class: 'pill warn' }, t('Waiting list: number {n}', { n: c.position })) : h('span', { class: 'pill' }, placesLine(c))),
      c.description ? h('p', null, c.description) : null,
      h('span', { class: 'small muted' }, [c.place, c.leader, when(c)].filter(Boolean).join(' · ')), c.bring ? h('span', { class: 'small' }, '🎒 ', c.bring) : null,
      h('div', null, act));
  })));
}
/** The card in a child's nest: the clubs they go to. */
export async function parentClubsCard(child) {
  const { clubs } = await get(`/api/clubs?pupilId=${child.id}`).catch(() => ({ clubs: [] }));
  const mine = clubs.filter((c) => c.status);
  if (!mine.length) return null;
  return h('div', { class: 'card stack small-gap' }, h('div', { class: 'row between wrap' }, h('h2', null, '⚽ ', t('Clubs')), h('a', { href: `#/clubs?child=${child.id}`, class: 'small' }, t('All clubs'))),
    h('ul', { class: 'plain-list' }, mine.map((c) => h('li', null, h('strong', null, c.name), ' · ', c.status === 'waiting' ? t('Waiting list: number {n}', { n: c.position }) : when(c)))));
}

// ---- Children -----------------------------------------------------------------------------------------------------------
export async function pupilClubs(main) {
  const { clubs } = await get('/api/clubs/mine');
  main.append(h('h1', null, '⚽ ', t('My clubs')));
  if (!clubs.length) return main.append(h('div', { class: 'empty big-text' }, t('You are not in a club yet.')));
  main.append(h('div', { class: 'stack' }, clubs.map((c) => h('div', { class: 'card stack small-gap' }, h('strong', { class: 'big-text' }, c.name),
    h('span', null, c.nextDay ? t('Next time: {date}', { date: fmtDate(c.nextDay, { weekday: 'long', day: 'numeric', month: 'long' }) }) : '', ' · ', `${c.starts}–${c.ends}`), c.place ? h('span', { class: 'muted' }, '📍 ', c.place) : null, c.bring ? h('span', null, '🎒 ', c.bring) : null))));
}
