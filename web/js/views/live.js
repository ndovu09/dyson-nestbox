// Live class practice (1.0.0): the teacher shows questions on the classroom board and the
// whole class answers together (aloud or on mini-whiteboards). One shared class score, no
// names, no pupil devices – and nothing is saved.
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, go, toast, LANGS } from '../core.js';
import { howLink } from './common.js';
import { speakNow } from '../speak.js';

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export async function livePage(main, { classId }) {
  const [cls, sp, qz] = await Promise.all([get(`/api/classes/${classId}`), get(`/api/spelling?classId=${classId}`).catch(() => ({ lists: [] })), get(`/api/quizzes?classId=${classId}`).catch(() => ({ quizzes: [] }))]);
  const area = h('div', { class: 'stack' });
  main.append(h('a', { class: 'btn ghost', href: `#/class/${classId}` }, '← ', cls.class.name),
    h('h1', null, '📺 ', t('Live class practice')),
    h('p', { class: 'muted' }, t('Show this on the board. The class answers together, you tap whether they got it. One class score, no names, nothing is saved.'), ' ', howLink('guides/teacher.md#live-class-practice')),
    area);

  const count = h('select', null, [5, 10, 15, 20].map((n) => h('option', { value: n, selected: n === 10 }, String(n))));
  // Times tables
  const tables = h('div', { class: 'row wrap' }, Array.from({ length: 12 }, (_, i) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', value: i + 1, checked: [2, 5, 10].includes(i + 1) }), ' ', String(i + 1))));
  const division = h('input', { type: 'checkbox' });
  const startTimes = h('button', { class: 'btn primary', type: 'button' }, '▶ ', t('Start'));
  startTimes.addEventListener('click', () => {
    const chosen = [...tables.querySelectorAll('input:checked')].map((x) => Number(x.value));
    if (!chosen.length) { toast(t('Choose at least one table.'), 'error'); return; }
    const qs = [];
    for (let k = 0; k < Number(count.value); k++) {
      const a = chosen[Math.floor(Math.random() * chosen.length)], b = 1 + Math.floor(Math.random() * 10);
      qs.push(division.checked && Math.random() < 0.5 ? { q: `${a * b} ÷ ${a} = ?`, a: String(b) } : { q: `${a} × ${b} = ?`, a: String(a * b) });
    }
    board(area, qs, t('Times tables'), classId);
  });
  // Spelling
  const listSel = h('select', null, sp.lists.map((l) => h('option', { value: l.id }, `${l.title} (${LANGS[l.lang] || l.lang})`)));
  const startSpell = h('button', { class: 'btn primary', type: 'button', disabled: !sp.lists.length }, '▶ ', t('Start'));
  startSpell.addEventListener('click', async () => {
    const { list } = await get(`/api/spelling/${listSel.value}`);
    const qs = shuffle(list.words).slice(0, Number(count.value)).map((w) => ({ q: '🔊', say: w.word, sentence: w.sentence, audio: w.audio, a: w.word, lang: list.lang }));
    board(area, qs, list.title, classId);
  });
  // Quiz
  const quizSel = h('select', null, qz.quizzes.map((q) => h('option', { value: q.id }, q.title)));
  const startQuiz = h('button', { class: 'btn primary', type: 'button', disabled: !qz.quizzes.length }, '▶ ', t('Start'));
  startQuiz.addEventListener('click', async () => {
    const { quiz } = await get(`/api/quizzes/${quizSel.value}`);
    const qs = quiz.questions.map((q) => {
      if (q.type === 'choice') return { q: q.prompt, options: q.options, a: q.options[q.answer] };
      if (q.type === 'truefalse') return { q: q.prompt, options: [t('True'), t('False')], a: q.answer ? t('True') : t('False') };
      if (q.type === 'short') return { q: q.prompt, a: q.answer[0] };
      if (q.type === 'multi') return { q: q.prompt, options: q.options, a: q.answer.map((k) => q.options[k]).join(', ') };
      return null;
    }).filter(Boolean);
    if (!qs.length) { toast(t('This quiz has no questions that work on the board.'), 'error'); return; }
    board(area, qs, quiz.title, classId);
  });
  area.append(
    h('div', { class: 'card stack' }, h('h2', null, '✖️ ', t('Times tables')), tables, h('label', { class: 'check' }, division, ' ', t('Include division')), h('div', { class: 'row' }, t('Questions'), count, startTimes)),
    h('div', { class: 'card stack' }, h('h2', null, '🐝 ', t('Spelling')), sp.lists.length ? [listSel, h('p', { class: 'small muted' }, t('Each word is spoken (or your recording is played); the class writes it, then you show it.')), startSpell] : h('p', { class: 'muted' }, t('No spelling lists in this class yet.'))),
    h('div', { class: 'card stack' }, h('h2', null, '❓ ', t('Quiz')), qz.quizzes.length ? [quizSel, startQuiz] : h('p', { class: 'muted' }, t('No quizzes in this class yet.'))));
}

function board(area, qs, title, classId) {
  let i = 0, score = 0, shown = false;
  const box = h('section', { class: 'live-board' });
  const say = (q) => {
    if (q.audio) { new Audio(q.audio).play().catch(() => speakNow(q.say, q.lang)); return; }
    speakNow(q.sentence ? `${q.say}. ${q.sentence}. ${q.say}.` : q.say, q.lang).then((ok) => { if (!ok) toast(t('This device has no voice for this language. Say the word yourself.'), 'error'); });
  };
  const paint = () => {
    const q = qs[i];
    if (!q) {
      box.replaceChildren(h('div', { class: 'live-q center stack' }, h('div', { class: 'big-emoji' }, score >= qs.length * 0.8 ? '🏆' : score >= qs.length / 2 ? '🌟' : '🐣'),
        h('h2', null, t('Class score: {s} out of {m}', { s: score, m: qs.length })),
        h('div', { class: 'row center' }, h('button', { class: 'btn primary big', type: 'button', onclick: () => { i = 0; score = 0; shown = false; paint(); } }, '↺ ', t('Play again')),
          h('button', { class: 'btn ghost big', type: 'button', onclick: () => go(`/live/${classId}?t=${Date.now()}`) }, t('Choose something else')))));
      return;
    }
    const answer = h('div', { class: 'live-answer' + (shown ? '' : ' hidden') }, q.a);
    const reveal = h('button', { class: 'btn primary big', type: 'button' }, '👀 ', t('Show the answer'));
    const got = h('button', { class: 'btn primary big', type: 'button', disabled: !shown }, '✓ ', t('We got it'));
    const miss = h('button', { class: 'btn ghost big', type: 'button', disabled: !shown }, '✗ ', t('Not this time'));
    reveal.addEventListener('click', () => { shown = true; answer.classList.remove('hidden'); got.disabled = miss.disabled = false; reveal.disabled = true; });
    got.addEventListener('click', () => { score++; i++; shown = false; paint(); });
    miss.addEventListener('click', () => { i++; shown = false; paint(); });
    box.replaceChildren(
      h('div', { class: 'live-top' }, h('strong', null, title), h('span', null, t('Question {n} of {m}', { n: i + 1, m: qs.length })), h('span', { class: 'live-score' }, '🐔 ', t('Class score: {s}', { s: score }))),
      h('div', { class: 'live-q' }, q.say ? h('button', { class: 'live-say', type: 'button', onclick: () => say(q), 'aria-label': t('Say the word') }, '🔊') : h('p', null, q.q),
        q.options ? h('ol', { class: 'live-options', type: 'A' }, q.options.map((o) => h('li', null, o))) : null, answer),
      h('div', { class: 'row center wrap' }, reveal, got, miss));
    if (q.say && !shown) setTimeout(() => say(q), 300);
  };
  area.replaceChildren(box);
  const full = h('button', { class: 'btn ghost', type: 'button', onclick: () => (document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen()).catch(() => {}) }, '⛶ ', t('Full screen'));
  area.prepend(h('div', { class: 'row end' }, document.fullscreenEnabled ? full : null));
  paint();
}
