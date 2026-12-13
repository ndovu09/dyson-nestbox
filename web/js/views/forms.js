// Trip and activity forms (1.24.0).
// Staff: a list of forms, a new form (what, when, where, cost, deadline, a few questions, which classes or children),
// who has answered, reminders, paper slips, a printable list and a CSV file.
// Families: the forms for their children – answer on the page, change the answer until the form closes.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, field, modal, busy, confirmBox, fmtDate, fmtTime, query, state, errorText } from '../core.js';
import { translateButton } from '../translate.js';
import { howLink } from './common.js';

const money = (c) => { const v = ((c || 0) / 100).toFixed(2); return state.lang === 'en' ? `€${v}` : `${v.replace('.', ',')} €`; };
const KIND = () => ({ trip: ['🚌', t('Trip')], activity: ['🎨', t('Activity')], club: ['⚽', t('Club')], other: ['📋', t('Other')] });
const STATUS = () => ({ yes: ['ok', '✓ ' + t('Yes')], no: ['warn', '✕ ' + t('No')], seen: ['ok', '✓ ' + t('Read')], done: ['ok', '✓ ' + t('Answered')], partly: ['', '½ ' + t('One parent so far')], waiting: ['', '… ' + t('Waiting')], changed: ['warn', '↻ ' + t('Changed – asked again')] });
const qLabel = (l) => (/[?:？]\s*$/.test(l) ? `${l} ` : `${l}: `);
const pill = (st) => { const [c, l] = STATUS()[st] || ['', st]; return h('span', { class: 'pill ' + c }, l); };
const whenText = (f) => {
  if (!f.startsAt) return '';
  const d = fmtDate(f.startsAt.slice(0, 10), { weekday: 'short', day: 'numeric', month: 'short' });
  const time = (x) => (x && x.length > 10 ? x.slice(11, 16) : '');
  return [d, time(f.startsAt) ? `${time(f.startsAt)}${f.endsAt && time(f.endsAt) ? '–' + time(f.endsAt) : ''}` : '', f.endsAt && f.endsAt.slice(0, 10) !== f.startsAt.slice(0, 10) ? '→ ' + fmtDate(f.endsAt.slice(0, 10)) : ''].filter(Boolean).join(' ');
};
/** The facts of a form, as families and staff see them. */
function factsOf(f) {
  return h('div', { class: 'stack small-gap' },
    f.startsAt ? h('p', null, '📅 ', whenText(f)) : null,
    f.place ? h('p', null, '📍 ', f.place) : null,
    f.costCents ? h('p', null, '💶 ', money(f.costCents), f.payNote ? ' · ' + f.payNote : '') : null,
    f.deadline ? h('p', null, '⏳ ', t('Please answer by {date}', { date: fmtDate(f.deadline.slice(0, 10)) })) : null,
    f.body ? h('p', { class: 'pre' }, f.body) : null);
}

// ======================================================================================================================
// Staff
// ======================================================================================================================
export async function staffList(main) {
  const q = query();
  const classes = (state.me.classes || []).filter((c) => !c.archived);
  const d = await get('/api/forms' + (q.class ? `?classId=${q.class}` : ''));
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '📋 ', t('Trip and activity forms')),
    h('div', { class: 'row wrap' }, howLink('guides/forms.md'), h('a', { class: 'btn primary', href: `#/forms/new${q.class ? `?class=${q.class}` : ''}` }, '＋ ', t('New form')))));
  if (classes.length > 1) {
    main.append(h('nav', { class: 'tabs' }, h('a', { class: 'tab' + (!q.class ? ' on' : ''), href: '#/forms' }, t('All')),
      classes.map((c) => h('a', { class: 'tab' + (String(c.id) === q.class ? ' on' : ''), href: `#/forms?class=${c.id}` }, c.name))));
  }
  if (!d.forms.length) return main.append(h('div', { class: 'empty' }, t('No forms yet. Ask families about a trip, an activity or a club – they answer on their child’s page.')));
  main.append(h('div', { class: 'stack' }, d.forms.map((f) => h('a', { class: 'card row between wrap form-row', href: `#/forms/${f.id}` },
    h('div', { class: 'grow' }, h('strong', null, KIND()[f.kind]?.[0] || '📋', ' ', f.title), h('div', { class: 'small muted' }, [whenText(f), f.by, f.closed ? t('Closed') : ''].filter(Boolean).join(' · '))),
    h('div', { class: 'row wrap small-gap' },
      f.counts.yes || f.counts.seen || f.counts.done ? h('span', { class: 'pill ok' }, '✓ ', String(f.counts.yes + f.counts.seen + f.counts.done)) : null,
      f.counts.no ? h('span', { class: 'pill warn' }, '✕ ', String(f.counts.no)) : null,
      h('span', { class: 'pill' }, '… ', String(f.counts.waiting + f.counts.partly + (f.counts.changed || 0)), ' / ', String(f.counts.total)))))));
}

export async function formEdit(main, params = {}) {
  const q = query();
  const classes = (state.me.classes || []).filter((c) => !c.archived);
  // 1.25.0: changing a form. Once families have answered, the questions stay as they are, and a change to the facts
  // (day, place, cost, text) asks every family who answered to read it again and confirm.
  const old = params.id ? await get(`/api/forms/${params.id}`) : null;
  const of = old?.form;
  const answered = !!old?.pupils?.some((p) => p.answers.length);
  const title = h('input', { maxlength: 150, required: true, placeholder: t('For example: Visit to the Natural History Museum') });
  const kind = h('select', null, Object.entries(KIND()).map(([k, [i, l]]) => h('option', { value: k }, `${i} ${l}`)));
  const body = h('textarea', { rows: 5, maxlength: 4000, placeholder: t('What will happen, what to bring, how the children travel…') });
  const place = h('input', { maxlength: 200 });
  const day = h('input', { type: 'date' });
  const from = h('input', { type: 'time' });
  const to = h('input', { type: 'time' });
  const endDay = h('input', { type: 'date' });
  const deadline = h('input', { type: 'date' });
  const cost = h('input', { type: 'number', min: 0, step: '0.5', inputmode: 'decimal', placeholder: '0' });
  const payNote = h('input', { maxlength: 500, placeholder: t('For example: in an envelope with the child’s name, by Friday') });
  const consent = h('select', null, [['yesno', t('May my child take part? (yes / no)')], ['seen', t('I have read this')], ['none', t('Only the questions below')]].map(([v, l]) => h('option', { value: v }, l)));
  const who = h('select', null, [['one', t('One parent answers for the child')], ['all', t('Every parent with parental responsibility answers')]].map(([v, l]) => h('option', { value: v }, l)));
  const classBoxes = classes.map((c) => { const b = h('input', { type: 'checkbox', value: c.id, checked: String(c.id) === q.class || classes.length === 1 }); return [c, b]; });
  // Questions
  const qs = [];
  const qList = h('div', { class: 'stack small-gap' });
  const addQ = (type) => {
    const label = h('input', { maxlength: 300, placeholder: type === 'yesno' ? t('For example: May we take photos of your child on the trip?') : type === 'choice' ? t('For example: Packed lunch or school lunch?') : t('For example: A phone number for the day') });
    const opts = h('input', { maxlength: 400, placeholder: t('Choices, separated by commas'), hidden: type !== 'choice' });
    const req = h('input', { type: 'checkbox' });
    const row = h('div', { class: 'card stack small-gap' },
      h('div', { class: 'row between' }, h('strong', { class: 'small' }, { yesno: t('Yes / no question'), text: t('Written answer'), choice: t('Choice') }[type]),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Remove'), onclick: () => { row.remove(); qs.splice(qs.indexOf(item), 1); } }, '✕')),
      label, opts, h('label', { class: 'check small' }, req, ' ', t('An answer is needed')));
    const item = { type, label, opts, req };
    qs.push(item); qList.append(row);
  };
  const save = h('button', { class: 'btn primary big', type: 'button' }, '📨 ', of ? t('Save the changes') : t('Send to families'));
  if (of) {
    title.value = of.title; kind.value = of.kind; body.value = of.body; place.value = of.place;
    day.value = (of.startsAt || '').slice(0, 10); from.value = (of.startsAt || '').slice(11, 16); to.value = (of.endsAt || '').slice(11, 16);
    endDay.value = of.endsAt && of.endsAt.slice(0, 10) !== (of.startsAt || '').slice(0, 10) ? of.endsAt.slice(0, 10) : '';
    deadline.value = (of.deadline || '').slice(0, 10); cost.value = of.costCents ? String(of.costCents / 100) : ''; payNote.value = of.payNote;
    consent.value = of.consent; who.value = of.who; consent.disabled = who.disabled = answered;
  }
  save.addEventListener('click', busy(save, async () => {
    const classIds = classBoxes.filter(([, b]) => b.checked).map(([c]) => c.id);
    const dt = (d, tm) => (d ? (tm ? `${d}T${tm}` : d) : null);
    const body2 = {
      kind: kind.value, title: title.value, body: body.value, place: place.value, startsAt: dt(day.value, from.value), endsAt: dt(endDay.value || (to.value ? day.value : ''), to.value),
      deadline: deadline.value || null, costCents: Math.round(Number(String(cost.value).replace(',', '.')) * 100) || 0, payNote: payNote.value, consent: consent.value, who: who.value, classIds,
      questions: qs.map((x) => ({ type: x.type, label: x.label.value, options: x.opts.value.split(',').map((o) => o.trim()).filter(Boolean), required: x.req.checked })),
    };
    if (/\b(allerg|medic|médic|krank|asthm|diabet|epilep|santé|gesundheit|gesondheet|health)/i.test(body2.questions.map((x) => x.label).join(' '))
      && !(await confirmBox(t('This looks like a question about health. Health details are sensitive: please use your school’s medical form for them, not this form. Send anyway?')))) return;
    if (of) {
      if (answered) delete body2.questions; else if (!qs.length) body2.questions = of.questions;
      const r = await api('PUT', `/api/forms/${of.id}`, body2);
      toast(r.changed ? t('Saved. {n} families who had answered are asked to read it again and confirm.', { n: r.asked }) : t('Saved.'));
      return go(`/forms/${of.id}?t=${Date.now()}`);
    }
    const r = await post('/api/forms', body2);
    toast(t('Sent to the families of {n} children.', { n: r.pupils }));
    go(`/forms/${r.id}`);
  }));
  main.append(h('a', { class: 'btn ghost', href: of ? `#/forms/${of.id}` : '#/forms' }, '← ', of ? of.title : t('Forms')), h('h1', null, '📋 ', of ? t('Change the form') : t('New form')),
    answered ? h('p', { class: 'notice' }, '↻ ', t('Families have already answered. If you change the day, times, place, cost or text, each family who answered is asked by e-mail to read the form again and confirm – until they do, their answer does not count. The questions cannot be changed.')) : null,
    h('div', { class: 'card stack' },
      h('div', { class: 'row wrap' }, field(t('Title'), title), field(t('Kind'), kind)),
      field(t('What families should know'), body),
      h('div', { class: 'row wrap' }, field(t('Day'), day), field(t('From'), from), field(t('Until'), to), field(t('Last day (if longer)'), endDay)),
      field(t('Where'), place),
      h('div', { class: 'row wrap' }, field(t('Cost (€)'), cost), field(t('How to pay'), payNote)),
      h('div', { class: 'row wrap' }, field(t('Answers needed by'), deadline, t('Families who have not answered get one reminder the day before.')), field(t('What families answer'), consent), field(t('Who answers'), who))),
    answered ? null : h('div', { class: 'card stack small-gap' }, h('h2', null, t('Questions (optional)')),
      h('p', { class: 'small notice' }, '🩺 ', t('Please do not ask about health, allergies or medicines here: these are sensitive details. Use your school’s medical form, which has its own rules for who may see it.')),
      qList, h('div', { class: 'row wrap' },
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => addQ('yesno') }, '＋ ', t('Yes / no question')),
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => addQ('choice') }, '＋ ', t('Choice')),
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => addQ('text') }, '＋ ', t('Written answer')))),
    of ? null : h('div', { class: 'card stack small-gap' }, h('h2', null, t('Which classes')),
      classes.length ? h('div', { class: 'row wrap' }, classBoxes.map(([c, b]) => h('label', { class: 'check' }, b, ' ', c.name))) : h('p', { class: 'muted' }, t('You have no class yet.')),
      h('p', { class: 'small muted' }, t('Families of every child in these classes are asked, by email and on their child’s page. Forms and answers are deleted 90 days after the day.'))),
    h('div', { class: 'row end' }, save));
}

export async function formView(main, { id }) {
  const d = await get(`/api/forms/${id}`);
  const f = d.form;
  const reload = () => go(`/forms/${id}?t=${Date.now()}`);
  const answersOf = (p) => (p.answers.length ? p.answers.map((a) => h('div', { class: 'small' },
    a.onPaper ? '📄 ' + t('On paper') : a.by, a.signedName && !a.onPaper ? ` (${t('typed: {name}', { name: a.signedName })})` : '', ' · ', fmtTime(a.at),
    a.outdated ? h('span', { class: 'pill warn' }, t('earlier version')) : null,
    d.questions.length ? h('ul', { class: 'plain small' }, d.questions.filter((q) => a.answers[q.id]).map((q) => h('li', null, h('span', { class: 'muted' }, qLabel(q.label)), a.answers[q.id]))) : null)) : null);
  const paper = (p) => {
    const choices = f.consent === 'yesno' ? [['yes', t('Yes')], ['no', t('No')]] : [[f.consent === 'seen' ? 'seen' : 'done', t('Answered on paper')]];
    const sel = h('select', { 'aria-label': t('Paper answer') }, h('option', { value: '' }, t('Paper slip…')), choices.map(([v, l]) => h('option', { value: v }, l)), p.answers.some((a) => a.onPaper) ? h('option', { value: 'clear' }, t('Remove the paper answer')) : null);
    sel.addEventListener('change', async () => {
      if (!sel.value) return;
      try { await post(`/api/forms/${id}/paper`, { pupilId: p.id, answer: sel.value === 'clear' ? null : sel.value }); reload(); } catch (e) { toast(errorText(e), 'error'); }
    });
    return sel;
  };
  const remind = h('button', { class: 'btn ghost', type: 'button' }, '🔔 ', t('Remind those who have not answered'));
  remind.addEventListener('click', busy(remind, async () => { const r = await post(`/api/forms/${id}/remind`); toast(t('{n} reminder(s) sent.', { n: r.sent })); reload(); }));
  const close = h('button', { class: 'btn ghost', type: 'button' }, f.closed ? '🔓 ' + t('Open again') : '🔒 ' + t('Close the form'));
  close.addEventListener('click', busy(close, async () => { await api('PUT', `/api/forms/${id}`, { closed: !f.closed }); reload(); }));
  const change = h('a', { class: 'btn ghost', href: `#/forms/${id}/edit` }, '✏️ ', t('Change'));
  const del = h('button', { class: 'btn ghost danger-text', type: 'button' }, '🗑 ', t('Delete'));
  del.addEventListener('click', async () => { if (await confirmBox(t('Delete this form and all answers?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/forms/${id}`); go('/forms'); } });
  const c = f.counts;
  main.append(h('a', { class: 'btn ghost no-print', href: '#/forms' }, '← ', t('Forms')),
    h('div', { class: 'row between wrap' }, h('h1', null, KIND()[f.kind]?.[0] || '📋', ' ', f.title), f.closed ? h('span', { class: 'pill' }, t('Closed')) : null),
    h('div', { class: 'card' }, factsOf(f)),
    h('div', { class: 'row wrap no-print' }, remind, h('button', { class: 'btn ghost', type: 'button', onclick: () => window.print() }, '🖨 ', t('Print the list')),
      h('a', { class: 'btn ghost', href: `/api/forms/${id}/export`, download: true }, '⬇ ', t('Download (CSV)')), change, close, del),
    f.version > 1 ? h('p', { class: 'small muted' }, '↻ ', t('Changed after families answered (version {n}). Answers to an earlier version are marked and do not count until the family confirms.', { n: f.version })) : null,
    h('p', { class: 'row wrap small-gap' }, f.consent === 'yesno' ? [pill('yes'), ' ', String(c.yes), ' · ', pill('no'), ' ', String(c.no)] : [pill(f.consent === 'seen' ? 'seen' : 'done'), ' ', String(c.seen + c.done)], ' · ', pill('waiting'), ' ', String(c.waiting + c.partly), ' / ', String(c.total),
      f.remindedAt ? h('span', { class: 'small muted' }, ' · ', t('Last reminder {when}', { when: fmtTime(f.remindedAt) })) : null),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table form-table' },
      h('thead', null, h('tr', null, h('th', null, t('Child')), h('th', null, t('Class')), h('th', null, t('Answer')), h('th', null, t('Details')), h('th', { class: 'no-print' }, ''))),
      h('tbody', null, d.pupils.map((p) => h('tr', { class: 'st-' + p.status },
        h('td', null, p.name, p.parents ? null : h('div', { class: 'small muted' }, t('No family account – use a paper slip'))),
        h('td', null, p.className), h('td', null, pill(p.status)), h('td', null, answersOf(p)), h('td', { class: 'no-print' }, paper(p))))))));
}

// ======================================================================================================================
// Families
// ======================================================================================================================
/** On a child's page: forms waiting for an answer (nothing if none). */
export async function parentFormsCard(childId) {
  const d = await get('/api/forms/mine').catch(() => ({ forms: [] }));
  const todo = d.forms.filter((f) => f.open && f.children.some((c) => c.id === Number(childId) && !c.mine && !c.onPaper));
  if (!todo.length) return null;
  return h('a', { class: 'notice link-notice', href: `#/forms?child=${childId}` }, '📋 ', t('{n} form(s) to answer: {titles}', { n: todo.length, titles: todo.map((f) => f.title).join(', ') }));
}

export async function parentList(main) {
  const d = await get('/api/forms/mine');
  const q = query();
  main.append(h('h1', null, '📋 ', t('Forms')),
    h('p', { class: 'muted' }, t('Questions from the school about trips, activities and clubs. You can change an answer until the form closes.')));
  if (!d.forms.length) return main.append(h('div', { class: 'empty' }, t('No forms at the moment.')));
  const sorted = [...d.forms].sort((a, b) => b.todo - a.todo);
  for (const f of sorted) {
    if (q.child && !f.children.some((c) => String(c.id) === q.child)) continue;
    main.append(h('article', { class: 'card stack small-gap' + (f.todo ? ' attention' : '') },
      h('h2', null, KIND()[f.kind]?.[0] || '📋', ' ', f.title),
      h('p', { class: 'small muted' }, f.by, ' · ', fmtTime(f.createdAt)),
      factsOf(f),
      translateButton({ kind: 'form', id: f.id }),
      f.children.map((c) => childAnswer(f, c))));
  }
}

function childAnswer(f, c) {
  const wrap = h('div', { class: 'card inset stack small-gap' });
  const draw = (editing) => {
    wrap.replaceChildren();
    wrap.append(h('div', { class: 'row between wrap' }, h('strong', null, c.name), pill(c.status)));
    if (c.onPaper && !c.mine) wrap.append(h('p', { class: 'small muted' }, '📄 ', t('The school has your paper answer.')));
    if (c.mine?.outdated && f.open) {
      wrap.append(h('p', { class: 'notice' }, '↻ ', t('The school changed this form after you answered. Please read it again and confirm your answer – until then it does not count.')));
      editing = true;
    }
    if (c.mine && !editing) {
      wrap.append(h('p', { class: 'small' }, t('You answered: {a}', { a: STATUS()[c.mine.answer]?.[1] || c.mine.answer }), ' · ', fmtTime(c.mine.at)),
        f.questions.length ? h('ul', { class: 'plain small' }, f.questions.filter((q) => c.mine.answers[q.id]).map((q) => h('li', null, h('span', { class: 'muted' }, qLabel(q.label)), c.mine.answers[q.id]))) : null,
        f.open ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => draw(true) }, '✏️ ', t('Change my answer')) : null);
      return;
    }
    if (!f.open) { wrap.append(h('p', { class: 'small muted' }, t('This form is closed.'))); return; }
    const inputs = f.questions.map((q) => {
      const old = c.mine?.answers?.[q.id] || '';
      let el;
      if (q.type === 'yesno') el = h('select', null, h('option', { value: '' }, '–'), h('option', { value: 'yes', selected: old === 'yes' }, t('Yes')), h('option', { value: 'no', selected: old === 'no' }, t('No')));
      else if (q.type === 'choice') el = h('select', null, h('option', { value: '' }, '–'), q.options.map((o) => h('option', { value: o, selected: old === o }, o)));
      else el = h('input', { maxlength: 1000, value: old });
      return [q, el];
    });
    const name = h('input', { maxlength: 120, value: c.mine?.signedName || `${state.me.user.firstName} ${state.me.user.lastName || ''}`.trim(), autocomplete: 'name' });
    const send = async (answer) => {
      const answers = Object.fromEntries(inputs.map(([q, el]) => [q.id, el.value]));
      const r = await post(`/api/forms/${f.id}/answer`, { pupilId: c.id, answer, answers, signedName: name.value, version: f.version });
      c.mine = { answer, answers, signedName: name.value, at: new Date().toISOString(), outdated: false }; c.status = r.status;
      toast(t('Thank you – your answer is saved.')); draw(false);
    };
    const btn = (answer, label, cls) => { const b = h('button', { class: 'btn ' + cls, type: 'button' }, label); b.addEventListener('click', busy(b, () => send(answer))); return b; };
    wrap.append(
      inputs.map(([q, el]) => field(q.label + (q.required ? ' *' : ''), el)),
      field(t('Your name'), name, t('Typing your name counts as your signature on this form.')),
      h('div', { class: 'row wrap' },
        f.consent === 'yesno' ? [btn('yes', '✓ ' + t('Yes, {name} may take part', { name: c.name }), 'primary'), btn('no', '✕ ' + t('No'), 'ghost')]
          : btn(f.consent === 'seen' ? 'seen' : 'done', f.consent === 'seen' ? '✓ ' + t('I have read this') : '✓ ' + t('Send my answers'), 'primary')),
      f.who === 'all' ? h('p', { class: 'small muted' }, t('Each parent with parental responsibility is asked to answer.')) : null);
  };
  draw(false);
  return wrap;
}
