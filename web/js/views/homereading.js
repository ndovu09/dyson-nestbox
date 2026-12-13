// Home reading (1.24.0): the reading record ("we read together tonight"), class reading challenges, and books a child
// might like from the school library.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, field, modal, busy, confirmBox, fmtDate, query, state, featureOn } from '../core.js';
import { howLink } from './common.js';

const HOW = () => ({ together: ['👨‍👧', t('We read together')], to_me: ['🗣️', t('Read to me')], alone: ['📖', t('On my own')], listened: ['🎧', t('Listened (audio book)')] });
const today = () => new Date().toLocaleDateString('sv');

function bar(value, max) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const fill = h('span', { class: 'hr-fill' });
  fill.style.width = pct + '%';
  return h('span', { class: 'hr-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(value) }, fill);
}
/** A challenge as a child or family sees it: the class together, and the child's own books. */
function challengeCard(c, { forPupil = false } = {}) {
  const left = Math.ceil((Date.parse(c.endsOn + 'T23:59:59') - Date.now()) / 86400000);
  return h('div', { class: 'card stack small-gap hr-challenge' },
    h('h3', null, '🏆 ', c.title),
    h('p', { class: 'small muted' }, fmtDate(c.startsOn), ' – ', fmtDate(c.endsOn), left >= 0 ? ' · ' + t('{n} days left', { n: left }) : ' · ' + t('Finished')),
    c.goalBooks ? h('div', { class: 'stack small-gap' }, h('span', null, t('Our class: {n} of {m} books', { n: c.total, m: c.goalBooks })), bar(c.total, c.goalBooks)) : h('span', null, t('Our class has read {n} books', { n: c.total })),
    c.mine ? h('div', { class: 'stack small-gap' },
      h('span', null, forPupil ? t('My books: {n}', { n: c.mine.length }) : t('Books finished: {n}', { n: c.mine.length }), c.eachBooks ? ` / ${c.eachBooks}` : '', c.eachBooks && c.mine.length >= c.eachBooks ? ' 🌟' : ''),
      c.mine.length ? h('ul', { class: 'plain small' }, c.mine.map((b) => h('li', null, b.from === 'library' ? '🏫 ' : '🏡 ', b.title))) : null) : null);
}

function entryRow(e, { onChange, staff = false } = {}) {
  const [ico, how] = HOW()[e.how] || ['📖', e.how];
  const noteBox = staff ? h('input', { maxlength: 500, value: e.teacherNote || '', placeholder: t('A word back (optional)'), 'aria-label': t('A word back') }) : null;
  if (noteBox) noteBox.addEventListener('change', async () => { await post(`/api/home-reading/entry/${e.id}/note`, { note: noteBox.value }); toast(t('Saved.')); });
  return h('li', { class: 'hr-entry' + (!e.seen && staff && e.byRole !== 'staff' ? ' unseen' : '') },
    h('div', { class: 'row between wrap' },
      h('div', null, h('strong', null, e.title || t('Reading')), e.finished ? h('span', { class: 'pill ok' }, '✓ ', t('Finished')) : null,
        h('div', { class: 'small muted' }, fmtDate(e.day, { weekday: 'short', day: 'numeric', month: 'short' }), ' · ', ico, ' ', how, e.minutes ? ' · ' + t('{n} min', { n: e.minutes }) : '', e.by ? ' · ' + e.by : '')),
      e.canChange ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Delete'), onclick: async () => { if (await confirmBox(t('Delete this entry?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/home-reading/entry/${e.id}`); onChange?.(); } } }, '🗑') : null),
    e.comment ? h('p', { class: 'small pre' }, '💬 ', e.comment) : null,
    !staff && e.teacherNote ? h('p', { class: 'small teacher-note' }, '🧑‍🏫 ', e.teacherNote) : null,
    noteBox);
}

/** The form to note reading – big and simple for children, a little more for families. */
function addForm(pupilId, { forPupil, onDone }) {
  const title = h('input', { maxlength: 200, placeholder: forPupil ? t('The book’s name') : t('Title of the book'), list: 'hr-books' });
  const day = h('input', { type: 'date', value: today(), max: today() });
  const minutes = h('input', { type: 'number', min: 1, max: 600, inputmode: 'numeric', placeholder: '15', size: 4 });
  const howSel = h('div', { class: 'row wrap small-gap hr-how' });
  let how = forPupil ? 'alone' : 'together';
  const drawHow = () => howSel.replaceChildren(...Object.entries(HOW()).map(([k, [i, l]]) => h('button', { type: 'button', class: 'chip' + (k === how ? ' on' : ''), 'aria-pressed': String(k === how), onclick: () => { how = k; drawHow(); } }, i, ' ', l)));
  drawHow();
  const finished = h('input', { type: 'checkbox' });
  const comment = h('textarea', { rows: 2, maxlength: 1000, placeholder: forPupil ? t('What did you like?') : t('A word for the teacher (optional): what went well, what was tricky…') });
  const save = h('button', { class: 'btn primary' + (forPupil ? ' big' : ''), type: 'button' }, '✓ ', t('Save'));
  save.addEventListener('click', busy(save, async () => {
    await post('/api/home-reading', { pupilId, title: title.value, day: day.value, minutes: minutes.value ? Number(minutes.value) : null, how, finished: finished.checked, comment: comment.value });
    toast(forPupil ? t('Well done! 📚') : t('Saved – thank you!'));
    onDone?.();
  }));
  return h('div', { class: 'stack small-gap' },
    field(forPupil ? t('What did you read?') : t('What did you read?'), title),
    h('div', { class: 'row wrap' }, field(t('Day'), day), field(t('Minutes (about)'), minutes)),
    howSel,
    h('label', { class: 'check' }, finished, ' ', forPupil ? t('I finished the book! 🎉') : t('We finished the book')),
    field(forPupil ? t('My comment') : t('Comment'), comment),
    h('div', { class: 'row end' }, save));
}

/** "Books you might like": school library books, available ones first. */
export async function suggestCard(pupilId, { forPupil = false, name = '' } = {}) {
  if (!featureOn('lending')) return null;
  const d = await get(`/api/lending/suggest/${pupilId}?n=8`).catch(() => ({ books: [] }));
  if (!d.books.length) return null;
  const WHY = { author: t('Same author'), series: t('Same series'), subjects: t('About things you like'), classmates: t('Liked in your class'), popular: t('Popular in the library') };
  return h('section', { class: 'card stack small-gap' }, h('h2', null, '✨ ', forPupil ? t('Books you might like') : t('Books {name} might like', { name })),
    h('div', { class: 'hr-suggest' }, d.books.map((b) => h('a', { class: 'hr-book', href: `#/lending/title/${b.id}` },
      b.cover ? h('img', { src: b.cover, alt: '', loading: 'lazy' }) : h('span', { class: 'hr-nocover', 'aria-hidden': 'true' }, '📕'),
      h('strong', { class: 'small' }, b.title), b.author ? h('span', { class: 'small muted' }, b.author) : null,
      h('span', { class: 'small' }, b.available ? '🟢 ' + t('On the shelf') : '⏳ ' + t('On loan')),
      b.why?.length ? h('span', { class: 'small muted' }, b.why.map((w) => WHY[w]).filter(Boolean).join(' · ')) : null))));
}

/** The record page: a family (?child=) or a child (their own). */
export async function recordPage(main) {
  const forPupil = state.me.user.role === 'pupil';
  const kids = state.me.children || [];
  const childId = forPupil ? 'me' : query().child || kids[0]?.id;
  if (!childId) return go('/');
  const d = await get(`/api/home-reading/${childId}`);
  const reload = () => go(forPupil ? `/reading-record?t=${Date.now()}` : `/reading-record?child=${d.pupil.id}&t=${Date.now()}`);
  main.append(
    forPupil ? h('a', { class: 'btn ghost', href: '#/' }, '← ', t('Back')) : h('a', { class: 'btn ghost', href: `#/child/${d.pupil.id}` }, '← ', d.pupil.firstName),
    h('div', { class: 'row between wrap' }, h('h1', null, '🏡 ', forPupil ? t('My reading') : t('Reading at home with {name}', { name: d.pupil.firstName })), forPupil ? null : howLink('guides/home-reading.md')),
    h('p', { class: forPupil ? 'big-text center' : 'muted' }, (d.week.days === 1 ? t('This week: 1 day of reading') : t('This week: {n} days of reading', { n: d.week.days })), d.week.minutes ? ` · ${t('{n} min', { n: d.week.minutes })}` : '', d.streak > 1 ? ` · 🔥 ${t('{n} days in a row', { n: d.streak })}` : ''),
    d.challenges.map((c) => challengeCard(c, { forPupil })),
    h('section', { class: 'card stack' }, h('h2', null, '＋ ', forPupil ? t('I read today') : t('We read together')), addForm(forPupil ? undefined : d.pupil.id, { forPupil, onDone: reload })),
    d.entries.length ? h('section', { class: 'card stack small-gap' }, h('h2', null, t('Reading record')), h('ul', { class: 'plain hr-list' }, d.entries.map((e) => entryRow(e, { onChange: reload }))))
      : h('div', { class: 'empty' }, forPupil ? t('Nothing yet. What are you reading?') : t('Nothing noted yet. A few minutes of reading together every day makes a big difference.')),
    (await suggestCard(forPupil ? state.me.user.id : d.pupil.id, { forPupil, name: d.pupil.firstName })) || '');
}

/** On a child's page for families: this week, and a quick "we read together tonight". */
export async function parentReadingCard(childId, firstName) {
  if (!featureOn('home_reading')) return null;
  const d = await get(`/api/home-reading/${childId}`).catch(() => null);
  if (!d) return null;
  const quick = h('button', { class: 'btn primary small', type: 'button' }, '📖 ', t('We read together tonight'));
  quick.addEventListener('click', () => {
    const close = modal(t('Reading at home with {name}', { name: firstName }), addForm(childId, { forPupil: false, onDone: () => { close(); go(`/child/${childId}?t=${Date.now()}`); } }));
  });
  const c = d.challenges.find((x) => x.endsOn >= today());
  return h('section', { class: 'card stack small-gap' },
    h('div', { class: 'row between wrap' }, h('h2', null, '🏡 ', t('Reading at home')), h('a', { class: 'small', href: `#/reading-record?child=${childId}` }, t('Reading record'), ' →')),
    h('p', { class: 'small' }, (d.week.days === 1 ? t('This week: 1 day of reading') : t('This week: {n} days of reading', { n: d.week.days })), d.week.minutes ? ` · ${t('{n} min', { n: d.week.minutes })}` : '', d.streak > 1 ? ` · 🔥 ${t('{n} days in a row', { n: d.streak })}` : ''),
    c ? h('p', { class: 'small' }, '🏆 ', c.title, ': ', c.goalBooks ? t('Our class: {n} of {m} books', { n: c.total, m: c.goalBooks }) : t('Our class has read {n} books', { n: c.total })) : null,
    d.entries.find((e) => e.teacherNote) ? h('p', { class: 'small teacher-note' }, '🧑‍🏫 ', d.entries.find((e) => e.teacherNote).teacherNote) : null,
    h('div', { class: 'row' }, quick));
}

// ---- Staff: the class tab --------------------------------------------------------------------------------------------
export async function classTab(body, classId) {
  const q = query();
  const d = await get(`/api/home-reading/class/${classId}${q.from ? `?from=${q.from}&to=${q.to || today()}` : ''}`);
  const reload = () => go(`/class/${classId}/homereading?t=${Date.now()}`);
  const seenAll = h('button', { class: 'btn ghost small', type: 'button' }, '👀 ', t('Mark all as seen'));
  seenAll.addEventListener('click', busy(seenAll, async () => { await post(`/api/home-reading/class/${classId}/seen`); reload(); }));
  body.append(h('div', { class: 'row between wrap' }, h('p', { class: 'muted' }, t('Reading noted by families and children from {from} to {to}.', { from: fmtDate(d.from), to: fmtDate(d.to) })),
    h('div', { class: 'row wrap small-gap' }, howLink('guides/home-reading.md'), seenAll)));
  // Challenges
  const newCh = h('button', { class: 'btn ghost small', type: 'button', onclick: () => challengeDialog(classId, null, reload) }, '🏆 ', t('New reading challenge'));
  body.append(h('section', { class: 'card stack small-gap' }, h('div', { class: 'row between wrap' }, h('h2', null, '🏆 ', t('Reading challenges')), newCh),
    d.challenges.length ? d.challenges.map((c) => h('div', { class: 'stack small-gap hr-challenge' },
      h('div', { class: 'row between wrap' }, h('strong', null, c.title), h('span', { class: 'small muted' }, fmtDate(c.startsOn), ' – ', fmtDate(c.endsOn)),
        h('div', { class: 'row small-gap' }, h('button', { class: 'btn ghost small', type: 'button', onclick: () => challengeDialog(classId, c, reload) }, '✏️'),
          h('button', { class: 'btn ghost small', type: 'button', 'aria-label': t('Delete'), onclick: async () => { if (await confirmBox(t('Delete this challenge?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/reading-challenges/${c.id}`); reload(); } } }, '🗑'))),
      c.goalBooks ? h('div', { class: 'row wrap small-gap' }, t('{n} of {m} books', { n: c.total, m: c.goalBooks }), bar(c.total, c.goalBooks)) : h('span', null, t('{n} books', { n: c.total })),
      c.eachBooks ? h('span', { class: 'small muted' }, t('{n} of {m} children have read {k} books or more', { n: c.reachedEach, m: c.pupils, k: c.eachBooks })) : null,
      h('span', { class: 'small muted' }, { both: t('Counts: books finished in the reading record and library books brought back'), log: t('Counts: books finished in the reading record'), library: t('Counts: library books brought back') }[c.counts]))) : h('p', { class: 'small muted' }, t('A challenge counts the class’s books together – children see the class total and their own books, never a ranking.'))));
  // Pupils
  body.append(h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('thead', null, h('tr', null, h('th', null, t('Child')), h('th', null, t('Days')), h('th', null, t('Minutes')), h('th', null, t('Finished')), h('th', null, t('Last')), h('th', null, ''))),
    h('tbody', null, d.pupils.map((p) => {
      const det = h('tr', { class: 'hr-detail', hidden: true }, h('td', { colspan: 6 }, p.entries.length ? h('ul', { class: 'plain hr-list' }, p.entries.map((e) => entryRow(e, { staff: true }))) : h('p', { class: 'small muted' }, t('Nothing noted in these days.'))));
      const open = h('button', { class: 'btn ghost small', type: 'button', 'aria-expanded': 'false' }, p.unseen ? h('span', { class: 'badge' }, String(p.unseen)) : '', ' ', t('Open'));
      open.addEventListener('click', () => { det.hidden = !det.hidden; open.setAttribute('aria-expanded', String(!det.hidden)); });
      return [h('tr', { class: p.days ? '' : 'muted' }, h('td', null, p.avatar || '', ' ', p.name), h('td', null, String(p.days)), h('td', null, p.minutes ? String(p.minutes) : '–'), h('td', null, String(p.finished)),
        h('td', null, p.last ? fmtDate(p.last, { day: 'numeric', month: 'short' }) : '–'), h('td', null, open)), det];
    })))));
}

function challengeDialog(classId, c, done) {
  const title = h('input', { maxlength: 120, value: c?.title || t('Our reading challenge'), required: true });
  const goal = h('input', { type: 'number', min: 0, max: 10000, value: c?.goalBooks ?? 50 });
  const each = h('input', { type: 'number', min: 0, max: 1000, value: c?.eachBooks ?? 0 });
  const from = h('input', { type: 'date', value: c?.startsOn || today() });
  const to = h('input', { type: 'date', value: c?.endsOn || new Date(Date.now() + 30 * 86400000).toLocaleDateString('sv') });
  const counts = h('select', null, [['both', t('Books finished in the reading record and library books brought back')], ['log', t('Only books finished in the reading record')], ['library', t('Only library books brought back')]].map(([v, l]) => h('option', { value: v, selected: v === (c?.counts || 'both') }, l)));
  const ok = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  const close = modal(c ? t('Change the challenge') : t('New reading challenge'), [
    field(t('Title'), title), h('div', { class: 'row wrap' }, field(t('Books for the class together'), goal), field(t('Books for each child (optional)'), each, t('0: no target for each child'))),
    h('div', { class: 'row wrap' }, field(t('From'), from), field(t('Until'), to)), field(t('What counts'), counts), h('div', { class: 'row end' }, ok)]);
  ok.addEventListener('click', busy(ok, async () => {
    const b = { classId, title: title.value, goalBooks: Number(goal.value), eachBooks: Number(each.value), startsOn: from.value, endsOn: to.value, counts: counts.value };
    if (c) await api('PUT', `/api/reading-challenges/${c.id}`, b); else await post('/api/reading-challenges', b);
    close(); done();
  }));
}
