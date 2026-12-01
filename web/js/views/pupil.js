// Pupil screens: big buttons, few words, pictures everywhere.
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, state, go, fmtDate } from '../core.js';
import { postCard, addWork, quizPlayer, safeVideo, mediaEl } from './common.js';
import { practiceApps, appName } from './practice.js';

function instructionText(ins) {
  return ins[state.lang] || ins.en || ins.fr || ins.de || ins.lb || '';
}
function speak(text) {
  if (!('speechSynthesis' in window) || !text) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = { en: 'en-GB', fr: 'fr-FR', de: 'de-DE', lb: 'lb-LU' }[state.lang] || 'en-GB';
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

export async function home(main) {
  const [d, sp, tt, apps] = await Promise.all([get('/api/pupil/home'), get('/api/spelling').catch(() => ({ lists: [] })), get('/api/times').catch(() => ({ sets: [] })), practiceApps()]);
  const spellingToDo = sp.lists.filter((l) => !l.best).length;
  main.append(
    h('h1', { class: 'center pupil-hello' }, h('span', { class: 'avatar big' }, d.me.avatar), ' ', t('Hello {name}!', { name: d.me.firstName })),
    h('div', { class: 'tile-grid' },
      tile('#/add', '🥚', t('Add to my nest'), null, 'tile-main'),
      tile('#/tasks', '📝', t('My tasks'), d.todo ? String(d.todo) : null),
      tile('#/nest', '🪺', t('My nest'), d.newFeedback ? '💬' : null),
      tile('#/quizzes', '❓', t('Quizzes'), d.quizzes ? String(d.quizzes) : null),
      tile('#/videos', '🎬', t('Videos'), null),
      sp.lists.length ? tile('#/spelling', '🐝', t('Spelling'), spellingToDo ? String(spellingToDo) : null) : null,
      tile('#/times', '✖️', t('Times tables'), tt.sets.filter((s) => !s.played).length ? String(tt.sets.filter((s) => !s.played).length) : null),
      apps.map((a) => tile(`#/practice/${a.id}`, a.iconUrl ? h('img', { src: a.iconUrl, alt: '', class: 'tile-img' }) : a.icon, appName(a), null))));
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
  const text = instructionText(a.instructions);
  main.append(h('a', { class: 'btn ghost', href: '#/tasks' }, '← ', t('My tasks')),
    h('div', { class: 'card stack' },
      h('h1', null, a.title),
      text ? h('p', { class: 'big-text pre' }, text) : null,
      a.audio ? h('div', null, h('p', { class: 'small muted' }, '🔊 ', t('Listen to your teacher')), h('audio', { src: a.audio, controls: true })) : text ? h('button', { class: 'btn ghost', type: 'button', onclick: () => speak(text) }, '🔊 ', t('Read it to me')) : null,
      a.image ? mediaEl({ url: a.image, mime: 'image/jpeg' }) : null,
      a.linkUrl ? h('a', { class: 'btn ghost', href: a.linkUrl, target: '_blank', rel: 'noopener noreferrer' }, '🌐 ', t('Open the activity')) : null,
      a.done ? h('p', { class: 'notice' }, '✅ ', t('You have already added work for this task. You can add more.')) : null,
      h('a', { class: 'btn primary big', href: `#/add?task=${a.id}` }, '🥚 ', t('Add my work'))));
}

export function add(main) {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  addWork(main, { assignmentId: q.get('task') ? Number(q.get('task')) : null, onDone: () => go('/nest') });
}

export async function nest(main) {
  const { posts } = await get('/api/posts');
  main.append(h('h1', null, '🪺 ', t('My nest')));
  if (!posts.length) return main.append(h('div', { class: 'empty big-text' }, t('Your nest is empty. Add your first egg!')), h('a', { class: 'btn primary big', href: '#/add' }, '🥚 ', t('Add to my nest')));
  main.append(h('div', { class: 'stack' }, posts.map((p) => postCard(p, { showPupil: false }))));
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

export async function videos(main) {
  const { videos: list } = await get('/api/videos');
  main.append(h('h1', null, '🎬 ', t('Videos')));
  if (!list.length) return main.append(h('div', { class: 'empty big-text' }, t('Videos your teacher adds will appear here.')));
  main.append(h('div', { class: 'video-grid' }, list.map((v) => h('a', { class: 'card video-card', href: `#/video/${v.id}` }, h('span', { class: 'task-icon' }, '▶️'), h('strong', null, v.title)))));
}
export async function video(main, { id }) {
  const { videos: list } = await get('/api/videos');
  const v = list.find((x) => String(x.id) === id);
  if (!v) return go('/videos');
  main.append(h('a', { class: 'btn ghost', href: '#/videos' }, '← ', t('Videos')), h('h1', null, v.title),
    v.processing ? h('p', { class: 'notice' }, t('This video is still being prepared. Try again in a minute.')) : safeVideo(v.url, { onBack: () => go('/tasks') }));
}
