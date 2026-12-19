// Pupil screens: big buttons, few words, pictures everywhere.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, state, go, fmtDate, featureOn, schoolLangs, langName, query } from '../core.js';
import { myLessons, pupilTile } from './lessons.js';
import { postCard, addWork, quizPlayer, mediaEl, nextStepsCard, icanText } from './common.js';
import { practiceApps, appName } from './practice.js';
import { readable, stopSpeaking } from '../speak.js';

/** The instructions in the pupil's language, or the first language the teacher wrote. */
/** 1.44.0: the pupil's language first, then the school's languages in their order, then any other. */
const langOrder = (obj) => [...new Set([state.lang, ...Object.keys(schoolLangs()), ...Object.keys(obj || {})])];
function instruction(ins, want) {
  for (const l of [want, ...langOrder(ins)]) if (l && ins?.[l]) return { lang: l, text: ins[l] };
  return { lang: state.lang, text: '' };
}

export async function home(main) {
  const [d, sp, tt, apps, rd, steps, wall, shelf, lib] = await Promise.all([get('/api/pupil/home'), get('/api/spelling').catch(() => ({ lists: [] })), get('/api/times').catch(() => ({ sets: [] })), practiceApps(), get('/api/reading').catch(() => ({ passages: [] })), nextStepsCard(state.me.user.id, { big: true }), get('/api/class-wall').catch(() => ({ posts: [] })), featureOn('books') ? get('/api/bookshelf').catch(() => ({ books: [] })) : { books: [] }, featureOn('lending') ? get('/api/lending/mine').catch(() => ({ current: [] })) : { current: [] }]);
  const live = await myLessons(); // 1.29.0: a live lesson running now or later today
  const ph = featureOn('phonics') ? await get('/api/phonics/me').catch(() => ({ langs: [] })) : { langs: [] };
  // 1.27.0: praise, clubs and own targets
  const [pr, cl, tg] = await Promise.all([featureOn('praise') ? get('/api/praise/mine?peek=1').catch(() => null) : null, featureOn('clubs') ? get('/api/clubs/mine').catch(() => null) : null, featureOn('plans') ? get(`/api/plans/pupil/${state.me.user.id}`).catch(() => null) : null]);
  const spellingToDo = sp.lists.filter((l) => !l.best).length;
  const readingToDo = rd.passages.filter((p) => !p.attempts.length).length;
  main.append(
    h('h1', { class: 'center pupil-hello' }, h('span', { class: 'avatar big' }, d.me.avatar), ' ', t('Hello {name}!', { name: [d.me.firstName, ...(state.me.partners || []).map((x) => x.firstName)].join(' & ') })),
    state.me.consent && !state.me.consent.account ? h('p', { class: 'notice big-text center' }, '🐣 ', t('Your grown-ups need to say yes before your work can be saved. You can still look around.')) : null,
    h('div', { class: 'tile-grid' },
      pupilTile(live),
      !state.me.consent || state.me.consent.account ? tile('#/add', '🥚', t('Add to my nest'), null, 'tile-main') : null,
      tile('#/tasks', '📝', t('My tasks'), d.todo ? String(d.todo) : null),
      tile('#/nest', '🪺', t('My nest'), d.newFeedback ? '💬' : null),
      featureOn('quizzes') ? tile('#/quizzes', '❓', t('Quizzes'), d.quizzes ? String(d.quizzes) : null) : null,
      featureOn('videos') ? tile('#/videos', '🎬', t('Videos'), null) : null,
      sp.lists.length ? tile('#/spelling', '🐝', t('Spelling'), spellingToDo ? String(spellingToDo) : null) : null,
      !featureOn('times') ? null : tile('#/times', '✖️', t('Times tables'), tt.sets.filter((s) => !s.played).length ? String(tt.sets.filter((s) => !s.played).length) : null),
      rd.passages.length ? tile('#/reading', '📖', t('Reading aloud'), readingToDo ? String(readingToDo) : null) : null,
      shelf.books.length ? tile('#/books', '📚', t('My books'), shelf.books.filter((b) => !b.finished).length ? String(shelf.books.filter((b) => !b.finished).length) : null) : null,
      ph.langs.length ? tile('#/phonics', '🔤', t('Phonics'), null) : null,
      featureOn('home_reading') ? tile('#/reading-record', '🏡', t('My reading'), null) : null,
      featureOn('lending') ? tile('#/my-library', '🏫', t('School library'), lib.current.length ? String(lib.current.length) : null) : null,
      pr?.praise.length ? tile('#/my-praise', '🌟', t('My praise'), pr.unseen ? String(pr.unseen) : null) : null,
      cl?.clubs.length ? tile('#/my-clubs', '⚽', t('My clubs'), null) : null,
      tg?.plans.length ? tile('#/my-targets', '🎯', t('My targets'), null) : null,
      tile('#/show', '⭐', t('Show my nest'), null),
      wall.posts.length ? tile('#/wall', '🧱', t('Class wall'), null) : null,
      tile('#/guide/pupil', h('img', { src: '/guides/pip.svg', alt: '', class: 'tile-img' }), t('Pip’s guide'), null),
      tile('#/my-privacy', '🔒', t('My privacy'), null), // 1.28.2
      apps.map((a) => tile(`#/practice/${a.id}`, a.iconUrl ? h('img', { src: a.iconUrl, alt: '', class: 'tile-img' }) : a.icon, appName(a), null))),
    steps || '');
}
function tile(href, icon, label, badge, extra = '') {
  return h('a', { class: 'tile ' + extra, href }, h('span', { class: 'tile-icon' }, icon), h('span', { class: 'tile-label' }, label), badge ? h('span', { class: 'badge' }, badge) : null);
}

export async function tasks(main) {
  const { assignments } = await get('/api/assignments');
  main.append(h('h1', null, '📝 ', t('My tasks')));
  if (!assignments.length) return main.append(h('div', { class: 'empty big-text' }, t('No tasks right now. 🎉')));
  main.append(h('div', { class: 'stack' }, assignments.map((a) => h('a', { class: 'card task-card' + (a.done ? ' done' : ''), href: `#/task/${a.id}` },
    h('span', { class: 'task-icon' }, a.done ? '✅' : '🥚'),
    h('div', { class: 'grow' }, h('strong', { class: 'big-text' }, a.title), a.dueDate ? h('div', { class: 'small muted' }, t('By {date}', { date: fmtDate(a.dueDate) })) : null)))));
}

export async function task(main, { id }) {
  const { assignments } = await get('/api/assignments');
  const a = assignments.find((x) => String(x.id) === id);
  if (!a) return go('/tasks');
  const ins = instruction(a.instructions, query().lang);
  const r = ins.text ? readable(ins.text, ins.lang) : null;
  // 1.44.0: instructions in several languages – the pupil can read them in another one
  const other = Object.keys(a.instructions || {}).filter((l) => a.instructions[l]);
  const langChips = other.length > 1 ? h('div', { class: 'row wrap', role: 'group', 'aria-label': t('Read in') }, h('span', { class: 'small muted' }, t('Read in')),
    other.map((l) => h('a', { class: 'chip' + (l === ins.lang ? ' on' : ''), href: `#/task/${a.id}?lang=${l}`, lang: l, hreflang: l, 'aria-current': l === ins.lang ? 'true' : null }, langName(l)))) : null;
  const card = h('div', { class: 'card stack' },
    h('h1', null, a.offScreen ? '🌳 ' : '', a.title),
    langChips,
    r ? r.el : null,
    a.audio ? h('div', null, h('p', { class: 'small muted' }, '🔊 ', t('Listen to your teacher')), h('audio', { src: a.audio, controls: true })) : null,
    r ? r.button : null,
    icanText(a.ican) ? h('p', { class: 'notice big-text' }, '🎯 ', t('I can {what}', { what: icanText(a.ican) })) : null,
    a.image ? mediaEl({ url: a.image, mime: 'image/jpeg' }) : null,
    a.worksheet ? h('p', { class: 'small muted' }, '📝 ', t('You can draw and write on this picture.')) : null,
    a.linkUrl ? h('a', { class: 'btn ghost', href: a.linkUrl, target: '_blank', rel: 'noopener noreferrer' }, '🌐 ', t('Open the activity')) : null,
    a.done ? h('p', { class: 'notice' }, '✅ ', t('You have already added work for this task. You can add more.')) : null);
  if (a.offScreen) {
    // A task done away from the screen: the tablet shows a calm page while the pupil works.
    const start = h('button', { class: 'btn primary big', type: 'button' }, '🌳 ', t('Start – put the tablet down'));
    start.addEventListener('click', () => offScreen(a));
    card.append(h('p', { class: 'notice off-screen-note' }, '🌳 ', t('This task happens away from the screen.'), a.offMinutes ? ' ' + t('About {n} minutes.', { n: a.offMinutes }) : ''),
      start, h('a', { class: 'btn ghost', href: `#/add?task=${a.id}` }, '📷 ', t('I have finished – add a photo')));
  } else card.append(h('a', { class: 'btn primary big', href: `#/add?task=${a.id}` }, '🥚 ', t('Add my work')));
  main.append(h('a', { class: 'btn ghost', href: '#/tasks' }, '← ', t('My tasks')), card);
  // Read aloud by itself when the teacher has set this for the pupil (and there is no recording).
  if (r && !a.audio && state.me?.user?.access?.autoRead) setTimeout(() => r.read().catch(() => {}), 400);
}

function offScreen(a) {
  stopSpeaking();
  const started = Date.now();
  const clock = h('div', { class: 'break-count', 'aria-live': 'off' }, '0:00');
  const done = h('button', { class: 'btn primary big', type: 'button' }, '📷 ', t('I’m back – add a photo of my work'));
  const box = h('div', { class: 'break-overlay calm', role: 'dialog', 'aria-modal': 'true', 'aria-label': a.title },
    h('div', { class: 'break-card stack center' }, h('div', { class: 'big-emoji' }, '🌳'), h('h1', null, a.title),
      h('p', { class: 'big-text' }, t('Put the tablet down and do your task. Come back when you have finished.')),
      a.offMinutes ? h('p', { class: 'muted' }, t('About {n} minutes.', { n: a.offMinutes })) : null,
      clock, done));
  document.body.append(box);
  const iv = setInterval(() => { const s = Math.floor((Date.now() - started) / 1000); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 1000);
  const close = () => { clearInterval(iv); box.remove(); window.removeEventListener('hashchange', close); };
  window.addEventListener('hashchange', close);
  done.addEventListener('click', () => { close(); go(`/add?task=${a.id}`); });
}

export async function add(main) {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  const id = q.get('task') ? Number(q.get('task')) : null;
  // The task itself (1.8.0): worksheet picture and "I can…". Offline, add work without it.
  const assignment = id ? await get('/api/assignments').then((r) => r.assignments.find((a) => a.id === id)).catch(() => null) : null;
  addWork(main, { assignmentId: id, assignment, onDone: () => go('/nest') });
}

export async function nest(main) {
  const { posts } = await get('/api/posts');
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '🪺 ', t('My nest')), posts.length ? h('a', { class: 'btn ghost', href: '#/show' }, '⭐ ', t('Show my nest')) : null));
  if (!posts.length) return main.append(h('div', { class: 'empty big-text' }, t('Your nest is empty. Add your first egg!')), h('a', { class: 'btn primary big', href: '#/add' }, '🥚 ', t('Add to my nest')));
  main.append(h('p', { class: 'muted' }, t('Tap ☆ on the work you are proudest of.')),
    h('div', { class: 'stack' }, posts.map((p) => postCard(p, { showPupil: false, canStar: true }))));
}

export async function quizzes(main) {
  const { quizzes: list } = await get('/api/quizzes');
  main.append(h('h1', null, '❓ ', t('Quizzes')));
  if (!list.length) return main.append(h('div', { class: 'empty big-text' }, t('No quizzes yet.')));
  main.append(h('div', { class: 'stack' }, list.map((q) => h('a', { class: 'card task-card', href: `#/quiz/${q.id}` },
    h('span', { class: 'task-icon' }, q.best !== null && q.best === q.max ? '🏆' : q.attempts ? '🌟' : '❓'),
    h('div', { class: 'grow' }, h('strong', { class: 'big-text' }, q.title),
      h('div', { class: 'small muted' }, q.attempts ? t('Best: {s} of {m}', { s: q.best, m: q.max }) : t('{n} questions', { n: q.questions })))))));
}
export const quiz = (main, { id }) => quizPlayer(main, id);

// 1.26.0: the player for checked videos, links and files: videos.js
export { pupilVideos as videos, pupilVideo as video } from './videos.js';

/**
 * 1.28.2: privacy explained for children (GDPR art. 12: "clear and plain language … in particular for a child").
 * Short sentences, read aloud on request, in the child's language.
 */
export function myPrivacy(main) {
  const points = [
    ['🪺', t('Your nest is yours. Your teachers, your family and the school can see your work. Other children see it only if your teacher shares it.')],
    ['📸', t('Other families see photos of you only if your family says yes.')],
    ['🗺️', t('When you add a photo or a video, Dyson-Nestbox removes the hidden information that could show where it was taken.')],
    ['🎂', t('We never ask for your birthday, your address, your phone number or where you are.')],
    ['🚫', t('There are no adverts here, and nobody follows what you do. If you press play on a YouTube or Vimeo video, that website can see your device.')],
    ['🤫', t('Do not write secrets in your work: no addresses, phone numbers or passwords.')],
    ['🧑‍🏫', t('If something online worries you, tell your teacher or a grown-up you trust.')],
    ['✋', t('You and your family can ask the school what it keeps about you, and ask for it to be changed or deleted.')],
  ];
  main.append(h('h1', null, '🔒 ', t('My privacy')),
    h('div', { class: 'stack' }, points.map(([icon, text]) => { const r = readable(text, state.lang, { big: false }); return h('div', { class: 'card row privacy-point' }, h('span', { class: 'big-icon', 'aria-hidden': 'true' }, icon), h('div', { class: 'stack small-gap' }, r.el, r.button)); })),
    h('p', null, h('a', { class: 'btn ghost', href: '#/' }, '🏠 ', t('Home'))));
}
