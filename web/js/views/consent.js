// Parents' choices (1.2.0): the screen where parents answer, the class overview and paper forms for
// teachers, the admin overview, and the check teachers confirm before photos or recordings of a
// child without the family's agreement can be shown.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, state, go, toast, modal, field, busy, fmtDate, confirmBox, errorText } from '../core.js';
import { countryOf } from '../country.js';

// 1.38.0: Luxembourg's Civil Code is quoted only to families of schools in Luxembourg
const lu = () => countryOf().parents === 'lu';

export const ITEM_TEXT = (item, name) => ({
  account: {
    icon: '🥚', title: t('Using Dyson-Nestbox for school work'),
    detail: t('{name} can add drawings, writing, answers and practice to their nest. Only {name}’s teachers and family can see it. If you say no, {name} can still look at tasks, but nothing {name} does is saved.', { name }),
  },
  photos: {
    icon: '📷', title: t('Photos and videos in which {name} can be seen', { name }),
    detail: t('In {name}’s own nest, seen only by teachers and {name}’s family. If you say no, the teacher checks every photo and video first, and only keeps photos of the work itself.', { name }),
  },
  voice: {
    icon: '🎤', title: t('Recordings of {name}’s voice', { name }),
    detail: t('Voice notes, reading aloud and spoken answers in quizzes, heard only by teachers and {name}’s family. If you say no, {name} cannot make recordings.', { name }),
  },
  share: {
    icon: '👥', title: t('Photos of {name} seen by other families in the class', { name }),
    detail: t('For example group work that also goes into classmates’ nests. Never public and never outside the class. Every parent with parental responsibility has to agree.'),
  },
  yearbook: {
    icon: '📚', title: t('Photos and videos of {name} in the printed school yearbook', { name }),
    detail: t('The school keeps a full-quality copy of photos and videos in which {name} can be seen, and may choose some for the yearbook that every family receives. If you say no, no full-quality copies are kept. Every parent with parental responsibility has to agree.', { name }),
  },
}[item]);

const SHORT = () => ({ account: t('Use Dyson-Nestbox'), photos: t('Photos'), voice: t('Voice'), share: t('Other families'), yearbook: t('Yearbook') });
export const STATE_TEXT = () => ({
  yes: ['✓', t('Allowed')], no: ['✕', t('Not allowed')], waiting: ['⏳', t('No answer yet (counts as no)')],
  disagree: ['⚠️', t('Parents gave different answers (counts as no)')], partial: ['½', t('Waiting for the other parent (counts as no)')],
});
const stateCell = (s) => { const [ico, label] = STATE_TEXT()[s] || ['?', s]; return h('span', { class: `consent-state cs-${s}`, title: label }, ico, h('span', { class: 'sr-only' }, ' ', label)); };

/** Small badges for a pupil's name button: what is not allowed. */
export function consentBadges(c) {
  if (!c) return null;
  const a = c.allowed;
  if (!a.account) return h('span', { class: 'tag small', title: t('No parent has agreed yet: nothing this pupil does is saved') }, '⏳');
  return [
    !a.photos ? h('span', { class: 'tag small', title: t('No agreement for photos or videos of this pupil') }, '📷✕') : null,
    !a.voice ? h('span', { class: 'tag small', title: t('No agreement for recordings of this pupil’s voice') }, '🎤✕') : null,
    a.photos && !a.share ? h('span', { class: 'tag small', title: t('No agreement for other families to see photos of this pupil') }, '👥✕') : null,
  ];
}

const ISSUE_TEXT = (i) => ({
  photos: t('{name}’s family has not agreed to photos or videos in which {name} can be seen.', { name: i.firstName }),
  share: t('{name}’s family has not agreed that other families see photos of {name}.', { name: i.firstName }),
  voice: t('{name}’s family has not agreed to recordings of {name}’s voice.', { name: i.firstName }),
}[i.type]);

/** The notice on a piece of work a teacher must check. */
export function issueNotice(list) {
  if (!list?.length) return null;
  return h('div', { class: 'notice consent-notice', role: 'note' }, h('strong', null, '🛡️ ', t('Check before families can see this')), h('ul', null, list.map((i) => h('li', null, ISSUE_TEXT(i)))));
}

/** Asks the teacher to confirm, and runs fn again with consentConfirmed if they do. */
export async function withConsentCheck(fn) {
  try { return await fn({}); } catch (e) {
    if (e.code !== 'consent_check') throw e;
    const ok = await confirmBox([issueNotice(e.data?.consent), h('p', null, t('Only continue if you have checked that these children cannot be seen or heard in this work. Otherwise send it back or delete it.'))],
      { ok: t('I have checked – continue') });
    if (!ok) return null;
    return fn({ consentConfirmed: true });
  }
}

// ---- Parents -------------------------------------------------------------------------------
export async function parentChoices(main, { id }) {
  const d = await get(`/api/consent/${id}`);
  const name = d.pupil.firstName;
  const answers = { ...(d.mine || {}) };
  const privacy = d.privacyUrl || (state.lang === 'en' ? '/docs/legal/privacy-notice.md' : `/docs/legal/privacy-notice.${state.lang}.md`);
  main.append(h('h1', null, '🛡️ ', t('Choices for {name}', { name })),
    h('p', null, t('Dyson-Nestbox is the school’s online portfolio. Please tell the school what you agree to. You can change your answers at any time on this page, and saying no has no effect on {name}’s place or treatment at school.', { name })),
    h('p', null, h('a', { href: privacy, target: '_blank', rel: 'noopener' }, t('How the school uses Dyson-Nestbox (privacy notice)')), ' · ', h('a', { href: '#/privacy' }, t('What Dyson-Nestbox stores')), ' · ', h('a', { href: '#/guide/parent' }, t('Pip’s guide for parents'))));
  if (!d.canAnswer) {
    main.append(h('p', { class: 'notice' }, t('The school has recorded that you do not hold parental responsibility for {name}, so your answers are not counted. Please contact the school if this is not right.', { name })));
  }
  const cards = h('div', { class: 'stack' });
  const save = h('button', { class: 'btn primary big', type: 'button' }, t('Save my choices'));
  const draw = () => {
    cards.replaceChildren(...d.items.map((item) => {
      const txt = ITEM_TEXT(item, name);
      const blocked = (d.required && item !== 'account' && answers.account === 0) || ((item === 'share' || item === 'yearbook') && answers.photos !== 1);
      if (blocked && answers[item] === 1) answers[item] = 0;
      const radio = (val, label) => h('label', { class: 'consent-choice' + (answers[item] === val ? ' on' : '') },
        h('input', { type: 'radio', name: 'c-' + item, value: String(val), checked: answers[item] === val, disabled: !d.canAnswer || (blocked && val === 1),
          onchange: () => { answers[item] = val; draw(); } }), ' ', label);
      const [ico, now] = STATE_TEXT()[d.state[item]] || [];
      return h('fieldset', { class: 'card consent-card' + (blocked ? ' muted' : '') },
        h('legend', null, txt.icon, ' ', txt.title),
        h('p', null, txt.detail),
        blocked && (item === 'share' || item === 'yearbook') ? h('p', { class: 'small muted' }, t('Only possible if you agree to photos above.')) : null,
        h('div', { class: 'row wrap' }, radio(1, t('Yes, I agree')), radio(0, t('No'))),
        h('p', { class: 'small muted' }, t('At the moment:'), ' ', ico, ' ', now));
    }));
    save.disabled = !d.canAnswer || d.items.some((i) => answers[i] !== 0 && answers[i] !== 1);
  };
  draw();
  save.addEventListener('click', busy(save, async () => {
    await api('PUT', `/api/consent/${id}`, { answers });
    toast(t('Thank you – your choices are saved.'));
    const { refreshMe } = await import('./public.js');
    await refreshMe();
    const next = state.me.consentNeeded?.[0];
    go(next ? `/consent/${next}` : `/child/${id}`);
  }));
  main.append(cards,
    h('div', { class: 'card stack small-gap' },
      h('p', { class: 'small' }, '• ', t('No answer counts as no.')),
      h('p', { class: 'small' }, '• ', t('If parents give different answers, the school treats it as no until you agree.'), lu() ? ' ' + t('Under Luxembourg law (Civil Code, art. 372-1) parents who share parental authority decide together.') : ''),
      h('p', { class: 'small' }, '• ', t('{name}’s own wishes count too: teachers will not take or share a photo if {name} does not want them to.', { name })),
      h('p', { class: 'small' }, '• ', t('You can ask the school for a copy of everything, or for it to be corrected or deleted.'))),
    h('div', { class: 'row end' }, save));
  if (d.history?.length) {
    main.append(h('details', { class: 'card' }, h('summary', null, t('Your earlier answers')),
      h('ul', null, d.history.map((r) => h('li', null, fmtDate(r.at), ': ', Object.entries(r.answers).map(([k, v]) => `${SHORT()[k]} ${v ? '✓' : '✕'}`).join(' · '))))));
  }
}

// ---- Teachers ------------------------------------------------------------------------------
export async function classConsentTab(body, classId) {
  const d = await get(`/api/consent/class/${classId}`);
  const reload = () => go(`/class/${classId}/consent?t=${Date.now()}`);
  body.append(h('p', null, t('What each family has agreed to. No answer counts as no. Dyson-Nestbox enforces these choices: work is not saved, recordings are refused, and photos wait for you to check them.')),
    h('p', { class: 'small muted' }, Object.values(STATE_TEXT()).map(([i, l]) => `${i} ${l}`).join(' · ')));
  if (d.check.length || d.recordings.length) {
    const box = h('div', { class: 'card stack' }, h('h2', null, '🛡️ ', t('To check because of parents’ choices')));
    if (d.check.length) box.append(h('p', null, t('Work showing or recording a child whose family has not agreed: {n}. Families cannot see it until you check it in the pupil’s nest.', { n: d.check.length })),
      h('ul', null, [...new Set(d.check.map((c) => c.pupilId))].map((pid) => { const p = d.pupils.find((x) => x.id === pid); return p ? h('li', null, h('a', { href: `#/pupil/${pid}?class=${classId}` }, p.avatar, ' ', p.name), ' – ', d.check.filter((c) => c.pupilId === pid).length) : null; })));
    if (d.recordings.length) {
      box.append(h('p', null, t('Reading aloud recordings of pupils whose families have not agreed to voice recordings:')),
        h('ul', null, d.recordings.map((r) => {
          const p = d.pupils.find((x) => x.id === r.pupilId);
          const del = h('button', { class: 'btn small danger', type: 'button' }, t('Delete'));
          del.addEventListener('click', busy(del, async () => { if (await confirmBox(t('Delete this recording?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/reading/attempts/${r.id}`); reload(); } }));
          return h('li', null, p ? `${p.avatar} ${p.name}` : '', ' – ', r.title, ' (', fmtDate(r.at), ') ', del);
        })));
    }
    body.append(box);
  }
  body.append(h('div', { class: 'table-wrap' }, h('table', { class: 'table consent-table' },
    h('thead', null, h('tr', null, h('th', null, t('Pupil')), d.items.map((i) => h('th', null, ITEM_TEXT(i, '').icon, ' ', SHORT()[i])), h('th', null, ''))),
    h('tbody', null, d.pupils.map((p) => {
      const btn = h('button', { class: 'btn small ghost', type: 'button' }, t('Details'));
      btn.addEventListener('click', () => pupilConsentModal(p.id, reload));
      return h('tr', null, h('td', null, p.avatar, ' ', p.name, p.parents ? '' : h('span', { class: 'small muted' }, ' · ', t('no parent account'))),
        d.items.map((i) => h('td', { class: 'center' }, stateCell(p.state[i]))), h('td', null, btn));
    })))));
}

export async function pupilConsentModal(pupilId, onChange) {
  const d = await get(`/api/consent/${pupilId}`);
  const name = d.pupil.firstName;
  const content = [];
  content.push(h('table', { class: 'table' },
    h('thead', null, h('tr', null, h('th', null, ''), d.items.map((i) => h('th', null, SHORT()[i])))),
    h('tbody', null,
      h('tr', null, h('th', null, t('Result')), d.items.map((i) => h('td', { class: 'center' }, stateCell(d.state[i])))),
      d.parents.map((p) => h('tr', null, h('th', null, p.name, p.responsible ? '' : h('span', { class: 'small muted' }, ' (', t('not counted'), ')')),
        d.items.map((i) => h('td', { class: 'center' }, p.answers ? (p.answers[i] === 1 ? '✓' : p.answers[i] === 0 ? '✕' : '–') : '⏳')))))));
  // Record a paper form, email or letter.
  const label = h('input', { placeholder: t('For example: mother, both parents, guardian') });
  const all = h('input', { type: 'checkbox' });
  const ans = {};
  const radios = d.items.map((i) => h('div', { class: 'row wrap' }, h('span', { class: 'grow' }, SHORT()[i]),
    ...[[1, t('Yes')], [0, t('No')]].map(([v, l]) => h('label', { class: 'chip' }, h('input', { type: 'radio', name: 'p-' + i, onchange: () => { ans[i] = v; } }), ' ', l))));
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save paper form'));
  content.push(h('details', { class: 'card' }, h('summary', null, '📝 ', t('Record a paper form, letter or email')),
    h('div', { class: 'stack' }, field(t('Who signed it'), label), h('label', { class: 'check' }, all, ' ', t('Signed by everyone with parental responsibility')), ...radios,
      h('p', { class: 'small muted' }, t('Keep the signed form: the school must be able to show that a parent agreed.')), save)));
  if (d.history.length) {
    content.push(h('details', null, h('summary', null, t('History')), h('ul', { class: 'small' }, d.history.map((r) => h('li', null, fmtDate(r.at), ' · ', r.who || '', r.source === 'paper' ? ` (${t('paper form')}${r.recordedBy ? ', ' + t('recorded by {name}', { name: r.recordedBy }) : ''})` : r.source === 'import' ? ` (${t('from the earlier photo setting')})` : ` (${t('online')})`,
      r.round !== d.round ? ` · ${t('earlier round')}` : '', ': ', Object.entries(r.answers).map(([k, v]) => `${SHORT()[k]} ${v ? '✓' : '✕'}`).join(' · '))))));
  }
  const close = modal(t('Choices for {name}', { name }), content, { wide: true });
  save.addEventListener('click', busy(save, async () => {
    if (d.items.some((i) => ans[i] === undefined)) return toast(errorText({ code: 'consent_answer_missing' }), 'error');
    await post(`/api/consent/${pupilId}/paper`, { label: label.value, allParents: all.checked, answers: ans });
    toast(t('Saved.')); close(); onChange?.();
  }));
}

// ---- Admin ---------------------------------------------------------------------------------
export async function adminConsent(main, { nav, needs2fa }) {
  main.append(h('h1', null, '🛡️ ', t('Parents’ choices')), nav('consent'));
  let d;
  try { d = await get('/api/admin/consent'); } catch (e) { return needs2fa(main, e); }
  const reload = () => go(`/admin/consent?t=${Date.now()}`);
  const req = h('input', { type: 'checkbox', checked: d.required });
  req.addEventListener('change', async () => { await api('PUT', '/api/admin/settings', { consentRequired: req.checked }); toast(t('Saved.')); reload(); });
  const again = h('button', { class: 'btn ghost', type: 'button' }, '🔄 ', t('Ask all families again'));
  again.addEventListener('click', busy(again, async () => {
    if (!(await confirmBox(t('Every family will be asked to answer again. Until they do, the earlier answers no longer count and pupils cannot add work. Earlier answers are kept as history. Do this at the start of a school year.'), { ok: t('Ask again'), danger: true }))) return;
    await post('/api/admin/consent/round'); reload();
  }));
  main.append(
    h('div', { class: 'card stack' },
      h('label', { class: 'check' }, req, ' ', t('Pupils can only add work after a parent has agreed to the use of Dyson-Nestbox')),
      h('p', { class: 'small muted' }, t('Turn this off only if your school’s data protection officer has decided that using Dyson-Nestbox for school work is part of the school’s public task and needs no agreement. Photos, voice recordings and sharing with other families always need the parents’ agreement.')),
      h('p', null, t('Round of asking: {n}', { n: d.round }), ' ', again),
      h('p', null, h('a', { class: 'btn ghost', href: '/api/admin/consent?format=csv' }, '⬇ ', t('Download as a spreadsheet (CSV)')))),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', null, h('tr', null, h('th', null, t('Class')), h('th', null, t('Pupils')), h('th', null, t('No answer')), d.items.map((i) => h('th', null, ITEM_TEXT(i, '').icon, ' ', SHORT()[i], ' ✓')))),
      h('tbody', null, d.classes.map((c) => h('tr', null, h('td', null, h('a', { href: `#/class/${c.id}/consent` }, c.name)), h('td', { class: 'center' }, c.total),
        h('td', { class: 'center' }, c.waiting ? h('strong', null, c.waiting) : '0'), d.items.map((i) => h('td', { class: 'center' }, `${c.counts[i]} / ${c.total}`))))))),
    h('div', { class: 'card stack small-gap' }, h('h2', null, t('How the answers are combined')),
      h('p', { class: 'small' }, '• ', t('No answer counts as no.')),
      h('p', { class: 'small' }, '• ', t('A no from any parent with parental responsibility wins. If parents disagree, the answer is no until they agree or a court decides.'), lu() ? ' ' + t('(Luxembourg Civil Code, art. 372-1)') : ''),
      h('p', { class: 'small' }, '• ', t('Using Dyson-Nestbox, photos and voice in the child’s own nest: one parent’s yes is enough (an everyday act of parental authority).')),
      h('p', { class: 'small' }, '• ', t('Photos seen by other families: every parent with parental responsibility must agree, or a paper form signed by all of them.')),
      h('p', { class: 'small' }, '• ', t('Mark parents who do not hold parental responsibility on the pupil’s page in Pupils; their answers are then not counted.')),
      h('p', { class: 'small' }, h('a', { href: '/docs/admin/consent.md', target: '_blank', rel: 'noopener' }, t('More about parents’ choices')))));
}
