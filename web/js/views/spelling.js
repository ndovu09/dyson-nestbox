// Weekly spelling: teacher lists and results, pupil games and tests, parent view.
// Words are heard from the teacher's own recording, or the device's voice for that
// language if it has one. Without either, games use the example sentence or a quick look.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, go, toast, fieldError, field, busy, modal, confirmBox, fmtDate, upload, query, errorText, randomInt, schoolLangs, langName } from '../core.js';
import { audioRecorder } from '../media.js';
import { tryAsPupil } from './common.js';
import { sendOrKeep } from '../kept.js';
import { voiceFor as findVoice } from '../speak.js';

/** 1.19.2: a pupil's own list of words picked while reading has a name in the reader's language. */
const named = (l) => { if (l?.fromBooks) l.title = t('Words from my books'); return l; };

const SPEECH = { en: 'en-GB', fr: 'fr-FR', de: 'de-DE', lb: 'lb-LU' };
const MAX_WORDS = 30;

// ---- Sound -----------------------------------------------------------------------
if ('speechSynthesis' in window) { try { speechSynthesis.getVoices(); } catch {} }
// Browsers load their voices a moment after the page opens, so the games wait for them first
// (otherwise the first game opened would think there is no voice and show the gap sentence).
const loadedVoice = {};
async function loadVoice(lang) { if (!(lang in loadedVoice)) loadedVoice[lang] = await findVoice(lang); return loadedVoice[lang]; }
function voiceFor(lang) {
  if (loadedVoice[lang]) return loadedVoice[lang];
  if (!('speechSynthesis' in window)) return null;
  const vs = speechSynthesis.getVoices();
  return vs.find((v) => v.lang === SPEECH[lang]) || vs.find((v) => v.lang.toLowerCase().startsWith(lang + '-') || v.lang.toLowerCase() === lang) || null;
}
const canHear = (w, lang) => !!w.audio || !!voiceFor(lang);
function sayWord(w, lang) {
  if (w.audio) { new Audio(w.audio).play().catch(() => {}); return true; }
  const v = voiceFor(lang);
  if (!v) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(w.word);
  u.voice = v; u.lang = v.lang; u.rate = 0.8;
  speechSynthesis.speak(u);
  return true;
}
const hearBtn = (w, lang, label = t('Hear it again')) => (canHear(w, lang)
  ? h('button', { class: 'btn ghost', type: 'button', onclick: () => sayWord(w, lang) }, '🔊 ', label) : null);

// ---- Helpers ---------------------------------------------------------------------
export function spellingMatch(typed, word, caseSensitive = false) {
  const norm = (s) => String(s ?? '').normalize('NFC').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim();
  const a = norm(typed), b = norm(word);
  return caseSensitive ? a === b : a.toLocaleLowerCase() === b.toLocaleLowerCase();
}
function shuffle(a) {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) { const j = randomInt(i + 1); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}
// No spell-check, autocorrect or suggestions: those would do the spelling for the pupil.
const wordInput = (lang) => h('input', { class: 'spell-input', lang, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': t('Type the word') });
function onEnter(input, fn) { input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); fn(); } }); }
function diffView(typed, word) {
  const out = h('div', { class: 'spell-diff', 'aria-label': word });
  const a = [...String(typed || '')], b = [...word];
  b.forEach((ch, i) => out.append(h('span', { class: a[i] && a[i].toLocaleLowerCase() === ch.toLocaleLowerCase() ? 'ok' : 'bad', 'aria-hidden': 'true' }, ch)));
  return out;
}
function blanked(sentence, word) {
  if (!sentence) return '';
  const re = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  return re.test(sentence) ? sentence.replace(re, '＿＿＿') : sentence;
}
function weekStart(d = new Date()) {
  const x = new Date(d); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day);
  return x.toISOString().slice(0, 10);
}
const addDaysIso = (iso, n) => { const x = new Date(iso + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const weekLabel = (l) => [l.weekOf ? t('Week of {date}', { date: fmtDate(l.weekOf) }) : null, l.testDate ? t('Test on {date}', { date: fmtDate(l.testDate) }) : null].filter(Boolean).join(' · ');
const GAME_INFO = () => [
  ['learn', '👀', t('Look, cover, write, check')],
  ['listen', '👂', t('Listen and spell')],
  ['unscramble', '🔀', t('Unscramble')],
  ['missing', '🧩', t('Missing letters')],
];

/** Shows how to find out the word when there is no sound: the sentence with a gap, or a quick look. */
let noVoiceNoted = false;
function prompt(stage, w, lang, { autoplay = true } = {}) {
  if (canHear(w, lang)) {
    if (autoplay) setTimeout(() => sayWord(w, lang), 150);
    stage.append(h('div', { class: 'spell-prompt' }, h('span', { class: 'spell-ear', 'aria-hidden': 'true' }, '👂'), hearBtn(w, lang, t('Hear the word'))));
    if (w.sentence) stage.append(h('p', { class: 'spell-sentence', lang }, blanked(w.sentence, w.word)));
    return;
  }
  if (!noVoiceNoted) {
    noVoiceNoted = true;
    stage.append(h('p', { class: 'notice small' }, '🔇 ', t('This tablet has no voice for this language, and the teacher has not recorded the words. Ask your teacher to record them.')));
  }
  if (w.sentence) {
    stage.append(h('p', { class: 'small muted' }, t('Fill in the gap:')), h('p', { class: 'spell-sentence big-text', lang }, blanked(w.sentence, w.word)));
    return;
  }
  const flash = h('div', { class: 'spell-word flash', lang }, w.word);
  stage.append(h('p', { class: 'small muted' }, t('Remember it!')), flash);
  setTimeout(() => { flash.textContent = '❓'; }, 2500);
}

// ---- Teacher: class tab ------------------------------------------------------------
export async function spellingTab(body, classId) {
  const { lists } = await get(`/api/spelling?classId=${classId}`);
  body.append(h('div', { class: 'row end' }, h('a', { class: 'btn primary', href: `#/spelling-edit/new?class=${classId}` }, '＋ ', t('New spelling list'))));
  if (!lists.length) body.append(h('div', { class: 'empty' }, '🐝 ', t('No spelling lists yet.')));
  body.append(lists.map((l) => h('div', { class: 'card row between wrap' },
    h('div', null, h('strong', null, l.title), ' ', h('span', { class: 'tag' }, langName(l.lang)),
      h('div', { class: 'small muted' }, [weekLabel(l), t('{n} words', { n: l.wordCount }), t('{n} pupils tested', { n: l.tested })].filter(Boolean).join(' · '))),
    h('div', { class: 'row' },
      h('a', { class: 'btn ghost small', href: `#/spelling-results/${l.id}?class=${classId}` }, t('Results')),
      h('a', { class: 'btn ghost small', href: `#/spelling-edit/${l.id}?class=${classId}` }, t('Edit')),
      h('button', { class: 'btn ghost small', type: 'button', 'aria-label': t('Delete'), onclick: async () => {
        if (await confirmBox(t('Delete this spelling list and all its results?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/spelling/${l.id}`); go(`/class/${classId}/spelling?t=${Date.now()}`); }
      } }, '🗑')))));
}

// ---- Teacher: create or edit a list -------------------------------------------------
export async function spellingEdit(main, { id }) {
  const classId = query().class;
  const isNew = id === 'new';
  const [cls, existing] = await Promise.all([get(`/api/classes/${classId}`), isNew ? null : get(`/api/spelling/${id}`).then((r) => r.list)]);
  if (!isNew) main.append(tryAsPupil(classId, `/spelling/${id}`));
  const thisWeek = weekStart();
  const title = h('input', { required: true, maxlength: 120, value: existing?.title || t('Spelling – week of {date}', { date: fmtDate(thisWeek) }) });
  const SL = { ...schoolLangs(), ...(existing?.lang ? { [existing.lang]: langName(existing.lang) } : {}) }; // 1.44.0
  const lang = h('select', null, Object.entries(SL).map(([c, n]) => h('option', { value: c, selected: (existing?.lang || Object.keys(SL)[0]) === c }, n)));
  const weekOf = h('input', { type: 'date', value: existing ? existing.weekOf || '' : thisWeek });
  const testDate = h('input', { type: 'date', value: existing ? existing.testDate || '' : addDaysIso(thisWeek, 4) });
  const caseSens = h('input', { type: 'checkbox', checked: !!existing?.caseSensitive });
  const rows = (existing?.words || []).map((w) => ({ word: w.word, sentence: w.sentence, audioFileId: w.audioFileId, audio: w.audio }));
  const rowsBox = h('div', { class: 'stack small-gap' });

  function recordFor(row) {
    const rec = audioRecorder({ maxSeconds: 15 });
    const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
    const close = modal(t('Record “{word}”', { word: row.word || '…' }), [h('p', { class: 'small muted' }, t('Say the word clearly. You can also read the example sentence.')), rec.el, save]);
    save.addEventListener('click', busy(save, async () => {
      rec.stop(); await new Promise((r) => setTimeout(r, 300));
      const blob = rec.getBlob();
      if (!blob) { toast(t('Nothing recorded yet.'), 'error'); return; }
      row.audioFileId = (await upload('spelling_audio', blob, row.word || 'word')).id;
      row.audio = URL.createObjectURL(blob);
      close();
      draw();
    }));
  }
  function draw() {
    rowsBox.replaceChildren(...rows.map((row, i) => {
      const word = h('input', { value: row.word, maxlength: 40, lang: lang.value, placeholder: t('Word'), 'aria-label': t('Word {n}', { n: i + 1 }), spellcheck: 'true' });
      const sentence = h('input', { value: row.sentence, maxlength: 200, lang: lang.value, placeholder: t('Example sentence (optional)'), 'aria-label': t('Example sentence (optional)') });
      word.addEventListener('input', () => { row.word = word.value; });
      sentence.addEventListener('input', () => { row.sentence = sentence.value; });
      return h('div', { class: 'spell-row' },
        h('span', { class: 'spell-num' }, i + 1), word, sentence,
        h('div', { class: 'row' },
          row.audio ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Play recording'), onclick: () => new Audio(row.audio).play().catch(() => {}) }, '▶️') : null,
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': row.audio ? t('Record again') : t('Record'), title: row.audio ? t('Record again') : t('Record'), onclick: () => recordFor(row) }, row.audio ? '🔁' : '🎙️'),
          row.audio ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Remove recording'), onclick: () => { row.audio = null; row.audioFileId = null; draw(); } }, '🔇') : null,
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Remove'), onclick: () => { rows.splice(i, 1); draw(); } }, '✕')));
    }), rows.length ? null : h('p', { class: 'small muted' }, t('No words yet. Add them below.')));
  }
  lang.addEventListener('change', draw);
  const bulk = h('textarea', { rows: 4, lang: lang.value, placeholder: 'because | I stayed in because it was raining.\nfriend\nschool' });
  const addBulk = h('button', { class: 'btn', type: 'button' }, '＋ ', t('Add words'));
  addBulk.addEventListener('click', () => {
    for (const line of bulk.value.split('\n')) {
      const [w, ...s] = line.split('|');
      if (w.trim() && rows.length < MAX_WORDS) rows.push({ word: w.trim(), sentence: s.join('|').trim(), audioFileId: null, audio: null });
    }
    bulk.value = '';
    draw();
  });
  const addOne = h('button', { class: 'btn ghost', type: 'button', onclick: () => { if (rows.length < MAX_WORDS) { rows.push({ word: '', sentence: '', audioFileId: null, audio: null }); draw(); rowsBox.querySelector('.spell-row:last-child input')?.focus(); } } }, '＋ ', t('Add one word'));
  const everyone = h('input', { type: 'checkbox', checked: !existing?.pupilIds?.length });
  const pick = h('div', { class: 'row wrap' + (existing?.pupilIds?.length ? '' : ' hidden') }, cls.pupils.map((p) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', value: p.id, checked: existing?.pupilIds?.includes(p.id) }), ' ', p.avatar, ' ', p.name)));
  everyone.addEventListener('change', () => pick.classList.toggle('hidden', everyone.checked));
  const save = h('button', { class: 'btn primary big', type: 'button' }, isNew ? t('Create spelling list') : t('Save spelling list'));
  save.addEventListener('click', busy(save, async () => {
    const words = rows.filter((r) => r.word.trim());
    if (!title.value.trim()) { fieldError(title, t('Please add a title.')); return; }
    if (!words.length) { toast(t('Please add at least one word.'), 'error'); return; }
    const body = {
      classId: Number(classId), title: title.value, lang: lang.value, weekOf: weekOf.value || null, testDate: testDate.value || null, caseSensitive: caseSens.checked,
      words: words.map((r) => ({ word: r.word, sentence: r.sentence, audioFileId: r.audioFileId })),
      pupilIds: everyone.checked ? [] : [...pick.querySelectorAll('input:checked')].map((x) => Number(x.value)),
    };
    if (isNew) await post('/api/spelling', body); else await api('PUT', `/api/spelling/${id}`, body);
    toast(t('Spelling list saved.'));
    go(`/class/${classId}/spelling`);
  }));
  draw();
  main.append(h('a', { class: 'btn ghost', href: `#/class/${classId}/spelling` }, '← ', cls.class.name),
    h('h1', null, '🐝 ', isNew ? t('New spelling list') : t('Edit spelling list')),
    h('div', { class: 'card stack' },
      field(t('Title'), title),
      h('div', { class: 'grid two' }, field(t('Week of'), weekOf), field(t('Test day'), testDate)),
      field(t('Language of the words'), lang, t('Pupils hear your recording. Without one, the device reads the word aloud if it has a voice for this language. Luxembourgish voices are rare, so please record Luxembourgish words.')),
      h('label', { class: 'check' }, caseSens, ' ', t('Capital letters count (for example German nouns)'))),
    h('div', { class: 'card stack' }, h('h2', null, t('Words ({n} of {m})', { n: rows.length, m: MAX_WORDS })), rowsBox, addOne,
      field(t('Add several words'), bulk, t('One word per line. To add an example sentence, write it after a | sign.')), h('div', null, addBulk)),
    h('div', { class: 'card stack' }, h('div', { class: 'field' }, h('label', { class: 'check' }, everyone, ' ', t('Whole class')), pick)),
    save);
}

// ---- Teacher: results -----------------------------------------------------------
export async function spellingResults(main, { id }) {
  const classId = query().class;
  const d = await get(`/api/spelling/${id}/results`);
  main.append(tryAsPupil(classId, `/spelling/${id}`));
  const l = d.list;
  const wordById = new Map(l.words.map((w) => [w.id, w.word]));
  main.append(h('a', { class: 'btn ghost', href: `#/class/${classId}/spelling` }, '← ', t('Spelling')),
    h('h1', null, '🐝 ', l.title), h('p', { class: 'muted' }, weekLabel(l)),
    h('div', { class: 'card' }, h('h2', null, t('Words')), h('p', { class: 'spell-chips', lang: l.lang }, l.words.map((w) => h('span', { class: 'tag big-tag' }, w.word)))),
    d.hardest.length ? h('div', { class: 'card stack small-gap' }, h('h2', null, t('Hardest words')), h('p', { class: 'small muted' }, t('How many pupils got each word wrong in their latest test.')),
      h('ul', { class: 'plain' }, d.hardest.map((x) => h('li', null, h('strong', { lang: l.lang }, x.word), ' – ', t('{n} pupils', { n: x.missed }))))) : null,
    h('div', { class: 'card stack' }, h('h2', null, t('Pupils')),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, h('th', null, t('Pupil')), h('th', null, t('Games played')), h('th', null, t('Tests')), h('th', null, t('Best test')), h('th', null, t('Latest test')))),
        h('tbody', null, d.pupils.map((p) => h('tr', null,
          h('td', null, p.avatar, ' ', p.name),
          h('td', null, p.games),
          h('td', null, p.tests),
          h('td', null, p.best ? `${p.best.score} / ${p.best.max}` : '–'),
          h('td', null, p.latest ? h('details', null, h('summary', null, `${p.latest.score} / ${p.latest.max}`),
            h('ul', { class: 'plain small', lang: l.lang }, p.latest.answers.map((a) => h('li', null, a.correct ? '✅ ' : '❌ ', a.typed || '—', !a.correct ? h('span', { class: 'muted' }, ' → ', wordById.get(a.wordId) || '') : null)))) : '–'))))))));
}

// ---- Pupils -------------------------------------------------------------------------
export async function pupilLists(main) {
  const { lists } = await get('/api/spelling');
  lists.forEach(named);
  main.append(h('h1', null, '🐝 ', t('My spelling')));
  if (!lists.length) return main.append(h('div', { class: 'empty big-text' }, t('No spelling words right now.')));
  main.append(h('div', { class: 'stack' }, lists.map((l) => h('a', { class: 'card task-card', href: `#/spelling/${l.id}` },
    h('span', { class: 'task-icon' }, l.best ? (l.best.score === l.best.max ? '🏆' : '✅') : '🐝'),
    h('div', { class: 'grow' }, h('strong', { class: 'big-text' }, l.title), h('div', { class: 'small muted' }, weekLabel(l)),
      l.best ? h('div', { class: 'small' }, t('Best: {s} of {m}', { s: l.best.score, m: l.best.max })) : null)))));
}

export async function pupilList(main, { id }) {
  const { list } = await get(`/api/spelling/${id}`);
  named(list);
  main.append(h('a', { class: 'btn ghost', href: '#/spelling' }, '← ', t('My spelling')),
    h('h1', null, '🐝 ', list.title), h('p', { class: 'muted' }, weekLabel(list)),
    h('div', { class: 'card stack small-gap' }, h('p', { class: 'small muted' }, canHear(list.words[0] || {}, list.lang) ? t('Tap a word to hear it.') : t('Look at each word carefully.')),
      h('div', { class: 'spell-chips', lang: list.lang }, list.words.map((w) => h('button', { class: 'chip big-chip', type: 'button', onclick: () => sayWord(w, list.lang) }, w.word)))),
    h('h2', null, t('Practise')),
    h('div', { class: 'tile-grid' }, GAME_INFO().map(([g, icon, label]) => h('a', { class: 'tile', href: `#/spelling/${id}/${g}` }, h('span', { class: 'tile-icon' }, icon), h('span', { class: 'tile-label' }, label)))),
    h('div', { class: 'card stack center' },
      h('h2', null, '📝 ', t('The test')),
      list.best ? h('p', null, t('Best: {s} of {m}', { s: list.best.score, m: list.best.max })) : h('p', { class: 'muted' }, t('Practise first, then take the test when you are ready.')),
      h('a', { class: 'btn primary big', href: `#/spelling/${id}/test` }, list.best ? t('Take the test again') : t('Take the test'))));
}

// Each game shows one word in `stage` and calls done(correctFirstTime) once; next() moves on.
const GAMES = {
  learn(stage, w, list, done, next) {
    let first = true;
    const look = () => {
      stage.replaceChildren(
        h('p', { class: 'small muted' }, t('Look carefully, then cover it and write it.')),
        h('div', { class: 'spell-word', lang: list.lang }, w.word),
        w.sentence ? h('p', { class: 'spell-sentence', lang: list.lang }, w.sentence) : null,
        h('div', { class: 'row wrap center-row' }, hearBtn(w, list.lang, t('Hear it')), h('button', { class: 'btn primary', type: 'button', onclick: write }, '🙈 ', t('Cover it and write'))));
      sayWord(w, list.lang);
    };
    const write = () => {
      const input = wordInput(list.lang);
      const fb = h('div', { class: 'spell-feedback', role: 'status' });
      const check = h('button', { class: 'btn primary', type: 'button' }, t('Check'));
      const doCheck = () => {
        const ok = spellingMatch(input.value, w.word, list.caseSensitive);
        if (first) { done(ok); first = false; }
        input.disabled = true; check.remove();
        fb.replaceChildren(h('p', { class: ok ? 'good' : 'oops' }, ok ? '🌟 ' + t('Well done!') : t('Not quite! Try again.')), ok ? null : diffView(input.value, w.word),
          h('div', { class: 'row wrap center-row' }, ok ? null : h('button', { class: 'btn ghost', type: 'button', onclick: look }, '👀 ', t('Look again')), h('button', { class: 'btn primary', type: 'button', onclick: next }, t('Next'), ' →')));
        fb.querySelector('.btn.primary')?.focus();
      };
      check.addEventListener('click', doCheck); onEnter(input, doCheck);
      stage.replaceChildren(h('div', { class: 'spell-word covered', 'aria-hidden': 'true' }, '🙈'), input, check, fb);
      input.focus();
    };
    look();
  },

  listen(stage, w, list, done, next) {
    const input = wordInput(list.lang);
    const fb = h('div', { class: 'spell-feedback', role: 'status' });
    const check = h('button', { class: 'btn primary', type: 'button' }, t('Check'));
    const doCheck = () => {
      const ok = spellingMatch(input.value, w.word, list.caseSensitive);
      done(ok);
      input.disabled = true; check.remove();
      fb.replaceChildren(h('p', { class: ok ? 'good' : 'oops' }, ok ? '🌟 ' + t('Well done!') : t('It is spelt:')), ok ? null : diffView(input.value, w.word),
        h('button', { class: 'btn primary', type: 'button', onclick: next }, t('Next'), ' →'));
      fb.querySelector('.btn')?.focus();
    };
    check.addEventListener('click', doCheck); onEnter(input, doCheck);
    stage.replaceChildren();
    prompt(stage, w, list.lang);
    stage.append(input, check, fb);
    input.focus();
  },

  unscramble(stage, w, list, done, next) {
    const letters = [...w.word];
    let order = shuffle(letters.map((_, i) => i));
    for (let k = 0; k < 5 && letters.length > 1 && order.map((i) => letters[i]).join('') === w.word; k++) order = shuffle(order);
    const picked = [];
    const answer = h('div', { class: 'spell-slots', lang: list.lang, 'aria-live': 'polite' });
    const tiles = h('div', { class: 'spell-tiles', lang: list.lang });
    const fb = h('div', { class: 'spell-feedback', role: 'status' });
    const draw = () => {
      answer.replaceChildren(...letters.map((_, i) => (picked[i] !== undefined
        ? h('button', { class: 'slot filled', type: 'button', onclick: () => { picked.splice(i, 1); draw(); } }, letters[picked[i]])
        : h('span', { class: 'slot' }, ''))));
      tiles.replaceChildren(...order.map((i) => (picked.includes(i) ? h('span', { class: 'tile-letter used' }, letters[i])
        : h('button', { class: 'tile-letter', type: 'button', onclick: () => { picked.push(i); draw(); if (picked.length === letters.length) finish(); } }, letters[i]))));
    };
    const finish = () => {
      const typed = picked.map((i) => letters[i]).join('');
      const ok = spellingMatch(typed, w.word, true);
      done(ok);
      tiles.replaceChildren();
      answer.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      fb.replaceChildren(h('p', { class: ok ? 'good' : 'oops' }, ok ? '🌟 ' + t('Well done!') : t('It is spelt:')), ok ? null : diffView(typed, w.word),
        h('button', { class: 'btn primary', type: 'button', onclick: next }, t('Next'), ' →'));
      fb.querySelector('.btn')?.focus();
    };
    stage.replaceChildren(h('p', { class: 'small muted' }, t('Tap the letters in the right order.')), h('div', { class: 'row wrap center-row' }, hearBtn(w, list.lang, t('Hear it'))),
      w.sentence ? h('p', { class: 'spell-sentence', lang: list.lang }, blanked(w.sentence, w.word)) : null, answer, tiles, fb);
    draw();
    sayWord(w, list.lang);
  },

  missing(stage, w, list, done, next) {
    const chars = [...w.word];
    const letterIdx = chars.map((c, i) => (/\p{L}/u.test(c) ? i : -1)).filter((i) => i >= 0);
    const n = Math.max(1, Math.round(letterIdx.length / 3));
    const holes = new Set(shuffle(letterIdx).slice(0, n));
    const inputs = [];
    const row = h('div', { class: 'spell-missing', lang: list.lang }, chars.map((c, i) => {
      if (!holes.has(i)) return h('span', { class: 'given' }, c);
      const inp = h('input', { class: 'hole', maxlength: 1, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': t('Missing letter') });
      inp.addEventListener('input', () => { if (inp.value) inputs[inputs.indexOf(inp) + 1]?.focus(); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !inp.value) inputs[inputs.indexOf(inp) - 1]?.focus(); if (e.key === 'Enter') doCheck(); });
      inputs.push(inp);
      inp.dataset.i = i;
      return inp;
    }));
    const fb = h('div', { class: 'spell-feedback', role: 'status' });
    const check = h('button', { class: 'btn primary', type: 'button' }, t('Check'));
    function doCheck() {
      if (check.disabled) return;
      const typed = chars.map((c, i) => (holes.has(i) ? (inputs.find((x) => Number(x.dataset.i) === i)?.value || '') : c)).join('');
      const ok = spellingMatch(typed, w.word, list.caseSensitive);
      done(ok);
      check.disabled = true; check.remove();
      inputs.forEach((x) => { x.disabled = true; x.classList.add(spellingMatch(x.value, chars[Number(x.dataset.i)], list.caseSensitive) ? 'ok' : 'bad'); });
      fb.replaceChildren(h('p', { class: ok ? 'good' : 'oops' }, ok ? '🌟 ' + t('Well done!') : t('It is spelt:')), ok ? null : diffView(typed, w.word),
        h('button', { class: 'btn primary', type: 'button', onclick: next }, t('Next'), ' →'));
      fb.querySelector('.btn')?.focus();
    }
    check.addEventListener('click', doCheck);
    stage.replaceChildren(h('p', { class: 'small muted' }, t('Fill in the missing letters.')), h('div', { class: 'row wrap center-row' }, hearBtn(w, list.lang, t('Hear it'))),
      w.sentence ? h('p', { class: 'spell-sentence', lang: list.lang }, blanked(w.sentence, w.word)) : null, row, check, fb);
    inputs[0]?.focus();
    sayWord(w, list.lang);
  },
};

function resultScreen(score, max, again, backHref, againLabel = t('Play again')) {
  const r = max ? score / max : 0;
  return h('div', { class: 'card stack center spell-result' },
    h('div', { class: 'stars', 'aria-hidden': 'true' }, r >= 0.9 ? '🌟🌟🌟' : r >= 0.6 ? '🌟🌟' : '🌟'),
    h('h2', null, t('You got {s} out of {m}!', { s: score, m: max })),
    h('p', null, r === 1 ? t('Perfect! 🏆') : r >= 0.6 ? t('Great work!') : t('Keep practising – you are getting there!')),
    h('div', { class: 'row wrap center-row' }, h('button', { class: 'btn', type: 'button', onclick: again }, '🔁 ', againLabel), h('a', { class: 'btn primary', href: backHref }, t('Back to my spelling'))));
}

export async function pupilGame(main, { id, game }) {
  const { list } = await get(`/api/spelling/${id}`);
  named(list);
  await loadVoice(list.lang);
  noVoiceNoted = false;
  if (game === 'test') return runTest(main, list);
  if (!GAMES[game]) return go(`/spelling/${id}`);
  const info = GAME_INFO().find((g) => g[0] === game);
  const play = () => {
    const order = shuffle(list.words);
    let i = 0, score = 0;
    const counter = h('div', { class: 'spell-progress' });
    const stage = h('div', { class: 'card stack spell-stage' });
    main.replaceChildren(h('a', { class: 'btn ghost', href: `#/spelling/${id}` }, '← ', list.title), h('h1', null, info[1], ' ', info[2]), counter, stage);
    const show = () => {
      counter.textContent = t('Word {n} of {m}', { n: i + 1, m: order.length });
      let reported = false;
      GAMES[game](stage, order[i], list, (ok) => { if (!reported) { reported = true; if (ok) score++; } }, () => { i++; if (i < order.length) show(); else end(); });
    };
    const end = () => {
      sendOrKeep(`/api/spelling/${id}/attempt`, { mode: game, score, max: order.length }).catch(() => {}); // 1.42.0: kept and sent later without a connection
      counter.textContent = '';
      stage.replaceWith(resultScreen(score, order.length, play, `#/spelling/${id}`));
    };
    show();
  };
  play();
}

async function runTest(main, list) {
  const order = shuffle(list.words);
  const answers = [];
  let i = 0;
  const counter = h('div', { class: 'spell-progress' });
  const stage = h('div', { class: 'card stack spell-stage' });
  main.replaceChildren(h('a', { class: 'btn ghost', href: `#/spelling/${list.id}` }, '← ', list.title), h('h1', null, '📝 ', t('Spelling test')), counter, stage);
  const show = () => {
    const w = order[i];
    counter.textContent = t('Word {n} of {m}', { n: i + 1, m: order.length });
    const input = wordInput(list.lang);
    const last = i === order.length - 1;
    const nextBtn = h('button', { class: 'btn primary', type: 'button' }, last ? t('Finish the test') : t('Next') + ' →');
    const go2 = () => { answers.push({ wordId: w.id, typed: input.value }); i++; if (i < order.length) show(); else submit(); };
    nextBtn.addEventListener('click', go2); onEnter(input, go2);
    stage.replaceChildren();
    prompt(stage, w, list.lang);
    stage.append(input, nextBtn);
    input.focus();
  };
  const submit = async () => {
    counter.textContent = '';
    stage.replaceChildren(h('p', { class: 'center' }, t('Marking…')));
    try {
      const r = await sendOrKeep(`/api/spelling/${list.id}/attempt`, { mode: 'test', answers });
      if (r.kept) { // 1.42.0: the school marks the test when the answers arrive
        return stage.replaceChildren(h('p', { class: 'notice' }, '📤 ', t('No connection: your answers are saved on this device and are sent when you are connected again. You see your result in the list then.')),
          h('a', { class: 'btn primary', href: `#/spelling/${list.id}` }, t('Back')));
      }
      stage.replaceWith(h('div', { class: 'stack' }, resultScreen(r.score, r.max, () => runTest(main, list), `#/spelling/${list.id}`, t('Take the test again')),
        h('div', { class: 'card stack small-gap' }, h('h2', null, t('Your answers')),
          h('ul', { class: 'plain spell-answers', lang: list.lang }, r.results.map((x) => h('li', null, x.correct ? '✅ ' : '❌ ', h('strong', null, x.word),
            x.correct ? null : h('span', { class: 'muted' }, ' – ', t('you wrote “{w}”', { w: x.typed || '…' }))))))));
    } catch (e) {
      stage.replaceChildren(h('p', { class: 'notice error' }, errorText(e)), h('button', { class: 'btn primary', type: 'button', onclick: submit }, t('Try again')));
    }
  };
  show();
}

// ---- Parents ------------------------------------------------------------------------
export async function parentSpelling(childId) {
  const { lists } = await get(`/api/spelling?pupilId=${childId}`).catch(() => ({ lists: [] }));
  lists.forEach(named);
  if (!lists.length) return null;
  return h('details', { class: 'card', open: true }, h('summary', null, '🐝 ', t('Spelling words to practise at home')),
    lists.map((l) => h('div', { class: 'stack small-gap spell-parent' },
      h('strong', null, l.title), h('div', { class: 'small muted' }, weekLabel(l), l.best ? ' · ' + t('Best: {s} of {m}', { s: l.best.score, m: l.best.max }) : ''),
      h('p', { class: 'spell-chips', lang: l.lang }, l.words.map((w) => h('span', { class: 'tag big-tag' }, w.word, w.audio ? h('button', { class: 'icon-btn tiny', type: 'button', 'aria-label': t('Hear it'), onclick: () => new Audio(w.audio).play().catch(() => {}) }, '🔊') : null))))));
}
