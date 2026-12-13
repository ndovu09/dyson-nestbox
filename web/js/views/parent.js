// Parent screens: each child's approved work, learning from home, tasks and Hatch packs.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, state, go, fmtDate, query, featureOn } from '../core.js';
import { postCard, addWork, nextStepsCard, bookDialog } from './common.js';
import { parentSpelling } from './spelling.js';
import { parentTimes } from './times.js';
import { parentLibrary } from './lending.js';
import { parentPhonics } from './phonics.js';
import { parentFormsCard } from './forms.js';
import { parentReadingCard } from './homereading.js';
import { notificationsSuggestion } from '../appnotify.js';
import { parentClubsCard } from './clubs.js';
import { myLessons, familyNotice } from './lessons.js'; // 1.29.0
import { parentPlanCard } from './plans.js';
import { parentPraiseCard } from './seating.js';

export async function feed(main, params = {}) {
  const kids = state.me.children || [];
  if (!kids.length) return main.append(h('h1', null, t('Welcome')), h('div', { class: 'empty' }, t('No children are linked to your account yet. Please contact the school.')));
  const childId = params.id || query().child || String(kids[0].id);
  const child = kids.find((k) => String(k.id) === String(childId)) || kids[0];
  const [{ posts }, { assignments }, spellingCard, timesCard, stepsCard, libraryCard, phonicsCard, formsCard, readingCard] = await Promise.all([get(`/api/posts?pupilId=${child.id}`), get(`/api/assignments?pupilId=${child.id}`), parentSpelling(child.id), parentTimes(child.id), nextStepsCard(child.id), parentLibrary(child.id, child.firstName), parentPhonics(child.id, child.firstName), featureOn('forms') ? parentFormsCard(child.id) : null, child.status === 'active' ? parentReadingCard(child.id, child.firstName) : null]);
  // 1.27.0: praise, clubs and a shared learning plan
  const [praiseCard, clubsCard, planCard] = await Promise.all([featureOn('praise') ? parentPraiseCard(child) : null, featureOn('clubs') ? parentClubsCard(child) : null, featureOn('plans') ? parentPlanCard(child) : null]);
  const liveNotice = familyNotice(await myLessons()); // 1.29.0: live lessons for the children's classes
  const s = state.me.school;
  const daysLeft = s?.yearEnd ? Math.ceil((Date.parse(s.yearEnd) - Date.now()) / 86400000) : null;
  main.append(
    notificationsSuggestion() || '',
    liveNotice,
    kids.length > 1 ? h('nav', { class: 'tabs', 'aria-label': t('Children') }, kids.map((k) => h('a', { class: 'tab' + (k.id === child.id ? ' on' : ''), href: `#/child/${k.id}` }, k.avatar, ' ', k.firstName))) : null,
    h('div', { class: 'row between wrap' }, h('h1', null, child.avatar, ' ', t('{name}’s nest', { name: child.firstName })),
      h('div', { class: 'row wrap' },
        h('a', { class: 'btn ghost', href: `#/consent/${child.id}` }, '🛡️ ', t('Choices for {name}', { name: child.firstName })),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => bookDialog(child.id, child.firstName) }, '📖 ', t('Printable journal')),
        child.status === 'active' && featureOn('family_posts') ? h('a', { class: 'btn ghost', href: `#/home-learning/${child.id}` }, '🏠 ', t('Add learning from home')) : null)),
    child.status === 'leaving' ? h('a', { class: 'notice link-notice', href: '#/packs' }, '🐣 ', t('The school year has ended. Download {name}’s Hatch pack before it is deleted.', { name: child.firstName })) : null,
    daysLeft !== null && daysLeft >= 0 && daysLeft <= 14 && child.status === 'active' ? h('p', { class: 'notice' }, t('The school year ends on {date}. You will then get a link to download everything.', { date: fmtDate(s.yearEnd) })) : null,
    assignments.filter((a) => !a.done).length ? h('details', { class: 'card' }, h('summary', null, '📝 ', t('Tasks to do: {n}', { n: assignments.filter((a) => !a.done).length })),
      h('ul', null, assignments.filter((a) => !a.done).map((a) => h('li', null, a.title, a.dueDate ? h('span', { class: 'small muted' }, ' · ', t('By {date}', { date: fmtDate(a.dueDate) })) : null)))) : null,
    praiseCard,
    formsCard,
    clubsCard,
    planCard,
    stepsCard,
    readingCard,
    libraryCard,
    phonicsCard,
    spellingCard,
    timesCard,
    posts.length ? h('div', { class: 'stack' }, posts.map((p) => postCard(p, { showPupil: false, parent: true }))) : h('div', { class: 'empty' }, t('No work shared yet. Work appears here after the teacher has looked at it.')));
}

export function homeLearning(main, { id }) {
  const kid = (state.me.children || []).find((k) => String(k.id) === String(id));
  if (!kid) return go('/');
  main.append(h('a', { class: 'btn ghost', href: `#/child/${id}` }, '← ', t('Back')),
    h('p', { class: 'notice' }, t('Share something {name} has learned at home. The teacher sees it first.', { name: kid.firstName })));
  addWork(main, { pupilId: Number(id), title: t('Learning from home'), onDone: () => go(`/child/${id}`) });
}

export async function packs(main) {
  const { packs: list } = await get('/api/parent/packs');
  main.append(h('h1', null, '🐣 ', t('Hatch packs')),
    h('p', null, t('At the end of the school year, everything in your child’s nest is packed into a file you can keep. It opens in any web browser, even offline.')));
  if (!list.length) return main.append(h('div', { class: 'empty' }, t('No Hatch packs yet. They appear here at the end of the school year.')));
  main.append(list.map((k) => h('div', { class: 'card row between wrap' },
    h('div', null, h('strong', null, k.label), h('div', { class: 'small muted' }, t('Available until {date}', { date: fmtDate(k.expiresAt) }), ' · ', t('{n} of {m} downloads used', { n: k.downloads, m: k.maxDownloads }))),
    h('a', { class: 'btn primary', href: `/api/parent/packs/${k.id}/download`, download: true }, '⬇ ', t('Download')))));
}
