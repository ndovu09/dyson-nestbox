// The school's library of tasks and quizzes: save a copy, share it with colleagues, and use
// it again in any class, this year or next.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, state, go, toast, field, busy, modal, confirmBox, fmtDate, query, langName } from '../core.js';

const KIND = () => ({ task: ['📝', t('Task')], quiz: ['❓', t('Quiz')] });
const firstText = (ins) => ins[state.lang] || ins.en || Object.values(ins)[0] || '';

function detailsFields(item, lists) {
  const title = h('input', { maxlength: 200, value: item.title || '' });
  const subject = h('input', { maxlength: 60, value: item.subject || '', list: 'lib-subjects', placeholder: t('For example Computing, Maths, Luxembourgish') });
  const year = h('input', { maxlength: 20, value: item.yearGroup || '', list: 'lib-years', placeholder: t('For example 2 or Cycle 3') });
  const shared = h('input', { type: 'checkbox', checked: item.shared !== false });
  const dl = [h('datalist', { id: 'lib-subjects' }, (lists.subjects || []).map((s) => h('option', { value: s }))), h('datalist', { id: 'lib-years' }, (lists.yearGroups || []).map((s) => h('option', { value: s })))];
  return {
    el: [field(t('Title'), title), h('div', { class: 'grid two' }, field(t('Subject ##school'), subject), field(t('Year group'), year)),
      h('label', { class: 'check' }, shared, ' ', t('Share with all staff at this school')), dl],
    value: () => ({ title: title.value, subject: subject.value, yearGroup: year.value, shared: shared.checked }),
  };
}

/** "Save to library" for a task or quiz. */
export async function saveToLibrary(kind, id, title) {
  const lists = await get('/api/library?kind=none').catch(() => ({}));
  const f = detailsFields({ title, shared: true }, lists);
  const save = h('button', { class: 'btn primary', type: 'button' }, '📚 ', t('Save to library'));
  const close = modal(t('Save to the library'), [h('p', { class: 'small muted' }, kind === 'task'
    ? t('A copy of the task is saved: instructions, recording, picture, link and curriculum standards. Pupils’ work is not copied.')
    : t('A copy of the quiz and its questions is saved. Pupils’ answers are not copied.')), f.el, save]);
  save.addEventListener('click', busy(save, async () => {
    await post('/api/library', { from: kind, id, ...f.value() });
    close();
    toast(t('Saved to the library.'));
  }));
}

function useDialog(item) {
  const classes = state.me.classes || [];
  const boxes = classes.map((c) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', value: c.id, checked: String(c.id) === query().class }), ' ', c.name));
  const due = h('input', { type: 'date' });
  const go2 = h('button', { class: 'btn primary', type: 'button' }, t('Add to these classes'));
  const close = modal(t('Use “{title}”', { title: item.title }), [
    h('div', { class: 'field' }, h('label', null, t('Classes')), h('div', { class: 'row wrap' }, boxes)),
    item.kind === 'task' ? field(t('Due date (optional)'), due) : null,
    h('p', { class: 'small muted' }, t('Each class gets its own copy, which you can then change.')), go2]);
  go2.addEventListener('click', busy(go2, async () => {
    const classIds = boxes.map((b) => b.querySelector('input')).filter((x) => x.checked).map((x) => Number(x.value));
    if (!classIds.length) { toast(t('Please choose at least one class.'), 'error'); return; }
    const r = await post(`/api/library/${item.id}/use`, { classIds, dueDate: due.value || null });
    close();
    toast(t('Added to {n} classes.', { n: r.created.length }));
    go(`/class/${r.created[0].classId}/${item.kind === 'task' ? 'tasks' : 'quizzes'}`);
  }));
}

export async function libraryPage(main) {
  const q0 = query();
  const back = q0.class ? `#/class/${q0.class}/${q0.kind === 'quiz' ? 'quizzes' : 'tasks'}` : '#/';
  const search = h('input', { type: 'search', placeholder: t('Search'), 'aria-label': t('Search'), value: q0.q || '' });
  const kind = h('select', { 'aria-label': t('Type') }, [['', t('Tasks and quizzes')], ['task', t('Tasks')], ['quiz', t('Quizzes')]].map(([v, l]) => h('option', { value: v, selected: (q0.kind || '') === v }, l)));
  const subject = h('select', { 'aria-label': t('Subject ##school') });
  const year = h('select', { 'aria-label': t('Year group') });
  const mine = h('input', { type: 'checkbox' });
  const list = h('div', { class: 'stack' });
  let data = { items: [], subjects: [], yearGroups: [] };
  const fillSel = (sel, values, all) => { const cur = sel.value; sel.replaceChildren(h('option', { value: '' }, all), ...values.map((v) => h('option', { value: v, selected: v === cur }, v))); };
  const load = async () => {
    data = await get(`/api/library?${new URLSearchParams({ kind: kind.value, q: search.value, ...(mine.checked ? { mine: 1 } : {}) })}`);
    fillSel(subject, data.subjects, t('All subjects'));
    fillSel(year, data.yearGroups, t('All year groups'));
    draw();
  };
  const draw = () => {
    const items = data.items.filter((it) => (!subject.value || it.subject === subject.value) && (!year.value || it.yearGroup === year.value));
    list.replaceChildren(...items.map(card), items.length ? null : h('div', { class: 'empty' }, '📚 ', t('Nothing here yet. Use “Save to library” on any task or quiz.')));
  };
  const card = (it) => {
    const [icon, kindName] = KIND()[it.kind];
    const ins = firstText(it.instructions);
    return h('div', { class: 'card stack small-gap lib-card' },
      h('div', { class: 'row between wrap' },
        h('div', null, h('strong', { class: 'big-text' }, icon, ' ', it.title),
          h('div', { class: 'small muted' }, [kindName, it.subject, it.yearGroup ? t('Year {y}', { y: it.yearGroup }) : null,
            it.mine ? t('Saved by you') : it.author ? t('Saved by {name}', { name: it.author }) : t('Saved by a former colleague'),
            it.shared ? t('Shared with all staff') : t('Only you'), t('Used {n} times', { n: it.uses }), fmtDate(it.updatedAt)].filter(Boolean).join(' · '))),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn primary small', type: 'button', onclick: () => useDialog(it) }, '➕ ', t('Use in my classes')),
          it.canEdit ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => editDialog(it) }, t('Edit details')) : null,
          it.canEdit ? h('button', { class: 'btn ghost small', type: 'button', 'aria-label': t('Delete'), onclick: async () => {
            if (await confirmBox(t('Remove “{title}” from the library? Classes that already use it keep their copy.', { title: it.title }), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/library/${it.id}`); load(); }
          } }, '🗑') : null)),
      h('details', null, h('summary', { class: 'small' }, t('Preview')),
        h('div', { class: 'stack small-gap' },
          ins ? h('p', { class: 'pre' }, ins) : null,
          Object.keys(it.instructions).length > 1 ? h('p', { class: 'small muted' }, t('Instructions in: {list}', { list: Object.keys(it.instructions).map((l) => langName(l)).join(', ') })) : null,
          it.audio ? h('audio', { controls: true, src: it.audio, preload: 'none' }) : null,
          it.image ? h('img', { src: it.image, alt: '', class: 'lib-img' }) : null,
          it.linkUrl ? h('p', { class: 'small' }, '🔗 ', it.linkUrl) : null,
          it.standards.length ? h('p', { class: 'small' }, '📏 ', it.standards.map((k) => k.split(':').slice(1).join(':')).join(', ')) : null,
          it.questions ? h('ol', { class: 'small' }, it.questions.map((x) => h('li', null, x.prompt))) : null)));
  };
  const editDialog = (it) => {
    const f = detailsFields(it, data);
    const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
    const close = modal(t('Edit details'), [f.el, h('p', { class: 'small muted' }, t('To change the content, use it in a class, edit it there, and save it to the library again.')), save]);
    save.addEventListener('click', busy(save, async () => { await api('PUT', `/api/library/${it.id}`, f.value()); close(); load(); }));
  };
  let timer;
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 250); });
  [kind, mine].forEach((x) => x.addEventListener('change', load));
  [subject, year].forEach((x) => x.addEventListener('change', draw));
  main.append(h('a', { class: 'btn ghost', href: back }, '← ', t('Back')),
    h('h1', null, '📚 ', t('Task library')),
    h('p', { class: 'muted' }, t('Tasks and quizzes saved by staff at this school. They stay from year to year, even when classes change.')),
    h('div', { class: 'card row wrap lib-filters' }, search, kind, subject, year, h('label', { class: 'check' }, mine, ' ', t('Only mine'))),
    list);
  await load();
}
