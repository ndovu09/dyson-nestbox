// Phonics (1.23.0): sounds and words in English, French, German and Luxembourgish.
// Teachers: the board (sound cards, words with sound buttons, tricky and alien words), a sound-by-sound check for
// each child, the class at a glance (sets, groups, the mark book), their own voices, and the school's own words.
// Pupils: short games with only the sounds their class has been taught – in class on a tablet, or at home.
// Families: a short summary on their child's page.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, field, modal, query, state, errorText, featureOn, upload, LANGS, confirmBox, shuffled } from '../core.js';
import { speakNow, voiceFor } from '../speak.js';
import { standardsPicker } from './markbook.js';
import { howLink } from './common.js';
import { sendOrKeep } from '../kept.js';

export const phonicsOn = () => featureOn('phonics');
const LANG_OPTS = ['en', 'fr', 'de', 'lb'];
const langName = (l) => LANGS[l] || l;
const act = (fn) => async (e) => { const b = e?.currentTarget; if (b) b.disabled = true; try { await fn(e); } catch (err) { toast(errorText(err), 'error'); } finally { if (b) b.disabled = false; } };
const shuffle = shuffled;;
const pick = (a, n) => shuffle(a).slice(0, n);
const STATUS = () => ({ secure: ['st-approved', t('Secure')], practised: ['st-practised', t('Practised well')], learning: ['st-pending', t('Still learning')], new: ['', t('Not yet')] });

const cache = new Map();
async function content(lang, fresh = false) {
  if (!fresh && cache.has(lang)) return cache.get(lang);
  const d = await get(`/api/phonics/content?lang=${lang}`);
  d.sounds = new Map(d.sets.flatMap((s) => s.sounds.map((g) => [g.id, { ...g, set: s.index }])));
  cache.set(lang, d);
  return d;
}

// ---- Hearing sounds and words ---------------------------------------------------------------------------------------
let playing = null;
/** Plays a teacher's recording; for a word without one, the device's voice. → whether anything was heard. */
async function hear(d, kind, key, text) {
  const url = d.voices[`${kind}:${key}`];
  try { playing?.pause(); } catch { /* ignore */ }
  if (url) { playing = new Audio(url); try { await playing.play(); return true; } catch { return false; } }
  if (kind === 'w' && text) return speakNow(text, d.lang);
  return false;
}
const canHearWords = async (d) => Object.keys(d.voices).some((k) => k.startsWith('w:')) || !!(await voiceFor(d.lang));
const beep = (good) => {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(); const g = ac.createGain();
    o.frequency.value = good ? 880 : 220; g.gain.value = 0.06; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + (good ? 0.12 : 0.25));
  } catch { /* no sound */ }
};

/** A word with sound buttons: a dot under each single letter, a line under letters that make one sound. */
function soundWord(d, w, { big = false, tap = true } = {}) {
  return h('span', { class: 'ph-word' + (big ? ' big' : ''), lang: d.lang },
    w.parts.map((p) => {
      const cls = 'ph-part' + (p.silent ? ' silent' : '') + (p.split || p.splitStart ? ' split' : '') + (p.t.length > 1 && !p.silent ? ' multi' : '');
      const sid = p.splitStart ? p.id : p.split ? null : p.id;
      return h(tap && sid ? 'button' : 'span', { class: cls, type: tap && sid ? 'button' : undefined, onclick: tap && sid ? () => hear(d, 's', sid) : undefined }, p.t);
    }));
}

// ======================================================================================================================
// Teachers
// ======================================================================================================================
const TABS = () => [['board', '🧑‍🏫', t('On the board')], ['stories', '📖', t('Stories')], ['check', '✅', t('Check a child')], ['class', '👥', t('The class')], ['voices', '🎙️', t('Our voices')], ['words', '📝', t('Words')], ['print', '🖨️', t('Print')]];

export async function staffPage(main) {
  const classes = (state.me.classes || []).filter((c) => !c.archived);
  const q = query();
  const classId = Number(q.class) || classes[0]?.id;
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '🔤 ', t('Phonics')), howLink('guides/phonics.md')));
  if (!classId) return main.append(h('div', { class: 'empty' }, t('You have no class yet.')));
  const d = await get(`/api/phonics/class/${classId}`);
  const lang = d.langs.some((x) => x.lang === q.lang) ? q.lang : d.langs[0]?.lang || '';
  const tab = TABS().some(([k]) => k === q.tab) ? q.tab : 'board';
  const to = (o) => go(`/phonics?${new URLSearchParams({ class: classId, lang, tab, ...o })}`);
  const classSel = h('select', { 'aria-label': t('Class'), onchange: () => go(`/phonics?class=${classSel.value}`) }, classes.map((c) => h('option', { value: c.id, selected: c.id === classId }, c.name)));
  const setSel = (L) => {
    const sel = h('select', { 'aria-label': t('Set') }, Array.from({ length: L.sets }, (_, i) => h('option', { value: i, selected: i === L.set }, t('Set {n}', { n: i + 1 }))));
    sel.addEventListener('change', act(async () => { await api('PUT', `/api/phonics/class/${classId}`, { lang: L.lang, set: Number(sel.value) }); toast(t('Saved.')); to({ lang: L.lang, t: Date.now() }); }));
    return sel;
  };
  const addLang = h('select', { 'aria-label': t('Add a language') }, h('option', { value: '' }, '＋ ' + t('Add a language')),
    LANG_OPTS.filter((l) => !d.langs.some((x) => x.lang === l)).map((l) => h('option', { value: l }, langName(l))));
  addLang.addEventListener('change', act(async () => { if (!addLang.value) return; await api('PUT', `/api/phonics/class/${classId}`, { lang: addLang.value, set: 0 }); to({ lang: addLang.value }); }));
  main.append(h('div', { class: 'card stack small-gap' },
    h('div', { class: 'row wrap' }, field(t('Class'), classSel)),
    d.langs.length ? h('div', { class: 'row wrap ph-langs' }, d.langs.map((L) => h('div', { class: 'chip' + (L.lang === lang ? ' on' : '') },
      h('a', { href: `#/phonics?class=${classId}&lang=${L.lang}&tab=${tab}` }, langName(L.lang)), ' · ', t('the class is on'), ' ', setSel(L),
      h('button', { class: 'icon-btn tiny', type: 'button', 'aria-label': t('Remove'), onclick: act(async () => { await api('PUT', `/api/phonics/class/${classId}`, { lang: L.lang, set: null }); to({ lang: '' }); }) }, '✕'))), addLang)
      : h('div', { class: 'stack small-gap ph-langs' }, h('p', null, t('Choose the language(s) this class learns to read in. Children practise only the sounds of their set and the sets before it.')), addLang)));
  if (!lang) return;
  main.append(h('nav', { class: 'tabs', role: 'tablist' }, TABS().map(([k, i, label]) => h('a', { class: 'tab' + (k === tab ? ' on' : ''), role: 'tab', href: `#/phonics?class=${classId}&lang=${lang}&tab=${k}` }, i, ' ', label))));
  const body = h('div', { class: 'stack' });
  main.append(body);
  const c = await content(lang, tab === 'voices' || tab === 'words');
  const L = d.langs.find((x) => x.lang === lang);
  await ({ board, check, classTab, voices, words, stories: staffStories, print: printTab }[tab === 'class' ? 'classTab' : tab])(body, { c, L, d, classId, lang });
}

// ---- On the board ---------------------------------------------------------------------------------------------------
async function board(body, { c, L }) {
  let from = L.set, kind = 'sounds', i = 0, list = [], timer = null, review = false;
  const card = h('div', { class: 'ph-card', 'aria-live': 'polite' });
  const counter = h('span', { class: 'small muted' });
  const build = () => {
    const sets = review ? c.sets.slice(0, from + 1) : [c.sets[from]];
    if (kind === 'sounds') list = sets.flatMap((s) => s.sounds).map((g) => ({ g }));
    else if (kind === 'words') list = c.words.filter((w) => !w.hidden && (review ? w.set <= from : w.set === from)).map((w) => ({ w }));
    else if (kind === 'tricky') list = sets.flatMap((s) => s.tricky).map((x) => ({ tricky: x }));
    else if (kind === 'alien') list = sets.flatMap((s) => s.pseudo).map((w) => ({ w, alien: true }));
    else list = sets.flatMap((s) => s.syllables).map((w) => ({ w }));
    i = 0; draw();
  };
  const draw = () => {
    const x = list[i];
    counter.textContent = list.length ? `${i + 1} / ${list.length}` : '';
    if (!x) { card.replaceChildren(h('p', { class: 'muted' }, t('Nothing here for this set.'))); return; }
    if (x.g) card.replaceChildren(h('button', { class: 'ph-big', type: 'button', lang: c.lang, onclick: () => hear(c, 's', x.g.id) }, x.g.display), h('p', { class: 'ph-hint muted' }, x.g.pic, ' ', x.g.hint));
    else if (x.tricky) card.replaceChildren(h('button', { class: 'ph-big tricky', type: 'button', lang: c.lang, onclick: () => hear(c, 'w', x.tricky.toLowerCase(), x.tricky) }, x.tricky), h('p', { class: 'small muted' }, '⭐ ', t('Tricky word')));
    else {
      const pic = h('span', { class: 'ph-pic', hidden: true }, x.w.pic || '');
      card.replaceChildren(x.alien ? h('div', { class: 'ph-alien' }, '👽') : null, soundWord(c, x.w, { big: true }),
        h('div', { class: 'row ph-nav wrap' },
          x.alien ? h('span', { class: 'small muted' }, t('An alien word: it means nothing – just read the sounds.')) : h('button', { class: 'btn ghost', type: 'button', onclick: () => hear(c, 'w', x.w.text.toLowerCase(), x.w.text) }, '🔊 ', t('The whole word')),
          x.w.pic ? h('button', { class: 'btn ghost', type: 'button', onclick: () => { pic.hidden = !pic.hidden; } }, '🖼️ ', t('Picture')) : null), pic);
    }
  };
  const go2 = (n) => { if (!list.length) return; i = (i + n + list.length) % list.length; draw(); };
  const kinds = [['sounds', t('Sounds')], ['words', t('Words')], ['tricky', t('Tricky words')], c.lang === 'en' ? ['alien', t('Alien words')] : ['syllables', t('Syllables')]];
  const kindSel = h('select', { 'aria-label': t('Show') }, kinds.map(([k, l]) => h('option', { value: k }, l)));
  kindSel.addEventListener('change', () => { kind = kindSel.value; build(); });
  const setSel = h('select', { 'aria-label': t('Set') }, c.sets.map((s) => h('option', { value: s.index, selected: s.index === from }, t('Set {n}', { n: s.index + 1 }))));
  setSel.addEventListener('change', () => { from = Number(setSel.value); build(); });
  const rev = h('input', { type: 'checkbox' }); rev.addEventListener('change', () => { review = rev.checked; build(); });
  const speed = h('button', { class: 'btn ghost', type: 'button' }, '⏱ ', t('Speed round'));
  speed.addEventListener('click', () => {
    if (timer) { clearInterval(timer); timer = null; speed.classList.remove('on'); return; }
    speed.classList.add('on'); timer = setInterval(() => { if (!card.isConnected) { clearInterval(timer); timer = null; return; } go2(1); }, 2500);
  });
  const keys = (e) => { if (!card.isConnected) { document.removeEventListener('keydown', keys); return; } if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go2(1); } if (e.key === 'ArrowLeft') go2(-1); };
  document.addEventListener('keydown', keys);
  const wrap = h('section', { class: 'card stack ph-board' },
    h('div', { class: 'row wrap ph-tools' }, kindSel, setSel, h('label', { class: 'check' }, rev, ' ', t('and the sets before')),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => { list = shuffle(list); i = 0; draw(); } }, '🔀 ', t('Mix')), speed,
      h('button', { class: 'btn ghost', type: 'button', onclick: () => (document.fullscreenElement ? document.exitFullscreen() : wrap.requestFullscreen?.()) }, '⛶ ', t('Full screen'))),
    card,
    h('div', { class: 'row ph-nav' }, h('button', { class: 'btn big', type: 'button', onclick: () => go2(-1) }, '◀'), counter, h('button', { class: 'btn big primary', type: 'button', onclick: () => go2(1) }, '▶')),
    h('p', { class: 'small muted' }, t('Tap a sound to hear it in your voice (record it under “Our voices”). Arrow keys or the space bar move on.')));
  body.append(wrap);
  build();
}

// ---- Checking one child ---------------------------------------------------------------------------------------------------
async function check(body, { c, d, classId, lang }) {
  const pupilId = Number(query().pupil) || d.pupils[0]?.id;
  if (!pupilId) return body.append(h('div', { class: 'empty' }, t('No pupils in this class.')));
  const sel = h('select', { 'aria-label': t('Pupil'), onchange: () => go(`/phonics?class=${classId}&lang=${lang}&tab=check&pupil=${sel.value}`) },
    d.pupils.map((p) => h('option', { value: p.id, selected: p.id === pupilId }, `${p.avatar || ''} ${p.name}`)));
  const pd = await get(`/api/phonics/pupil/${pupilId}?lang=${lang}`);
  const marks = new Map(); // key → true/false
  const tile = (key, label, kind, status) => {
    const b = h('button', { class: `ph-tile ${status ? STATUS()[status]?.[0] || '' : ''}`, type: 'button', lang, title: status ? STATUS()[status]?.[1] : '' }, label);
    b.addEventListener('click', () => {
      const now = marks.get(key);
      const next = now === undefined ? true : now === true ? false : undefined;
      if (next === undefined) marks.delete(key); else marks.set(key, { kind, ok: next });
      b.dataset.mark = next === undefined ? '' : next ? 'ok' : 'no';
    });
    return b;
  };
  const set = pd.set ?? 0;
  const words = pick(c.words.filter((w) => !w.hidden && w.set === set), 6);
  const aliens = pick(c.sets[set]?.pseudo || [], 3);
  const tricky = c.sets.slice(0, set + 1).flatMap((s) => s.tricky);
  body.append(h('section', { class: 'card stack' },
    h('div', { class: 'row between wrap ph-check-head' }, field(t('Pupil'), sel), pd.set === null ? h('span', { class: 'notice small' }, t('Not learning phonics in this language yet.')) : h('strong', null, t('Set {n}', { n: set + 1 }))),
    h('p', { class: 'small muted' }, t('Point to each one and let the child say it. Tap once for right ✓, twice for not yet ✗, a third time to clear. Coloured tiles show what is known already.')),
    h('h3', null, t('Sounds')), h('div', { class: 'ph-grid' }, pd.sounds.map((s) => tile(s.id, s.display, 'sound', s.status))),
    words.length ? [h('h3', null, t('Words')), h('div', { class: 'ph-grid words' }, words.map((w) => tile(w.text.toLowerCase(), w.text, 'word')))] : null,
    aliens.length ? [h('h3', null, '👽 ', t('Alien words')), h('div', { class: 'ph-grid words' }, aliens.map((w) => tile(w.text.toLowerCase(), w.text, 'pseudo')))] : null,
    tricky.length ? [h('h3', null, '⭐ ', t('Tricky words')), h('div', { class: 'ph-grid words' }, tricky.map((w) => tile(w.toLowerCase(), w, 'tricky')))] : null,
    h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'button', onclick: act(async () => {
      if (!marks.size) return toast(t('Tap the sounds the child read first.'), 'error');
      await post('/api/phonics/checks', { pupilId, lang, items: [...marks].map(([item, m]) => ({ item, kind: m.kind, ok: m.ok })) });
      toast(t('Saved.'));
      const next = d.pupils[d.pupils.findIndex((p) => p.id === pupilId) + 1];
      go(`/phonics?class=${classId}&lang=${lang}&tab=check&pupil=${next ? next.id : pupilId}&t=${Date.now()}`);
    }) }, '💾 ', t('Save and next child')))),
  pd.missed?.length ? h('section', { class: 'card stack small-gap' }, h('h3', null, t('Words missed in practice this week')), h('p', null, pd.missed.map((m) => `${m.item} (${m.n})`).join(', '))) : null);
}

// ---- The class --------------------------------------------------------------------------------------------------------------
async function classTab(body, { d, L, lang, classId }) {
  const rows = d.pupils.map((p) => {
    const s = p.summary.find((x) => x.lang === lang);
    const own = p.own[lang];
    const sel = h('select', { 'aria-label': t('Set for {name}', { name: p.firstName }) }, h('option', { value: '' }, t('Class set ({n})', { n: L.set + 1 })),
      Array.from({ length: L.sets }, (_, i) => h('option', { value: i, selected: own === i }, t('Set {n}', { n: i + 1 }))));
    sel.addEventListener('change', act(async () => { await api('PUT', `/api/phonics/pupil/${p.id}`, { lang, set: sel.value === '' ? null : Number(sel.value) }); toast(t('Saved.')); }));
    const known = s ? s.secure + s.practised : 0;
    return h('tr', null, h('td', null, h('a', { href: `#/phonics?class=${classId}&lang=${lang}&tab=check&pupil=${p.id}` }, p.avatar || '', ' ', p.name)), h('td', null, sel),
      h('td', null, s && s.taught ? [h('span', { class: 'ph-bar', title: t('{n} of {m} sounds', { n: known, m: s.taught }) }, h('span', { class: 'ph-bar-fill', 'data-w': Math.round((known / s.taught) * 100) })), ` ${known}/${s.taught}`] : '–'),
      h('td', null, s?.reading !== null && s?.reading !== undefined ? `${s.reading} %` : '–'),
      h('td', null, s ? `${s.weekTries} · ${s.weekMinutes} min` : '–'), h('td', { class: 'small muted' }, s?.lastPractice ? new Date(s.lastPractice).toLocaleDateString() : '–'));
  });
  const groups = {};
  for (const p of d.pupils) { const own = p.own[lang]; const k = own ?? L.set; (groups[k] ||= []).push(p.firstName); }
  const std = standardsPicker([]);
  body.append(
    h('section', { class: 'card stack small-gap' }, h('h2', null, t('Groups by set')),
      h('ul', { class: 'plain' }, Object.keys(groups).sort((a, b) => a - b).map((k) => h('li', null, h('strong', null, t('Set {n}', { n: Number(k) + 1 })), ': ', groups[k].join(', '))))),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, [t('Pupil'), t('Set'), t('Sounds known'), t('Words read'), t('Practice this week'), t('Last practice')].map((x) => h('th', null, x)))), h('tbody', null, rows))),
    h('p', { class: 'small muted' }, t('“Sounds known”: checked by a teacher, or practised well (at least 4 tries, 8 in 10 right). “Words read”: the last 30 words read in practice.')),
    h('section', { class: 'card stack small-gap' }, h('h2', null, '📏 ', t('Put it in the mark book')),
      h('p', { class: 'small muted' }, t('Each child gets a mark for the standard you choose, from the share of sounds known so far: under 40 % not yet, under 70 % working towards, under 95 % met, otherwise exceeding.')),
      std.el, h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'button', onclick: act(async () => {
        const [standard] = std.value();
        if (!standard) return toast(t('Choose a curriculum standard first.'), 'error');
        const r = await post('/api/phonics/markbook', { classId, lang, standard });
        toast(t('{n} marks added to the mark book.', { n: r.marked }));
      }) }, t('Add the marks')))));
  for (const el of body.querySelectorAll('.ph-bar-fill')) el.style.width = `${el.dataset.w}%`;
}

// ---- Our voices ---------------------------------------------------------------------------------------------------------------
function recordButton(seconds, done) {
  const btn = h('button', { class: 'btn small', type: 'button', title: t('Record') }, '🎙️');
  let rec = null; let timer = null;
  btn.addEventListener('click', async () => {
    if (rec && rec.state === 'recording') { rec.stop(); return; }
    if (!window.MediaRecorder) return toast(t('Recording is not supported on this device.'), 'error');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast(t('Please allow the microphone to record.'), 'error'); }
    const chunks = []; rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      clearTimeout(timer); stream.getTracks().forEach((x) => x.stop()); btn.classList.remove('on'); btn.textContent = '⏳';
      try { const f = await upload('phonics_audio', new Blob(chunks, { type: rec.mimeType || 'audio/webm' }), 'sound'); await done(f.id); btn.textContent = '✅'; }
      catch (e) { btn.textContent = '🎙️'; toast(errorText(e), 'error'); }
    };
    rec.start(); btn.classList.add('on'); btn.textContent = '⏹️';
    timer = setTimeout(() => rec.state === 'recording' && rec.stop(), seconds * 1000);
  });
  return btn;
}
async function voices(body, { c, lang }) {
  const { recordings } = await get(`/api/phonics/recordings?lang=${lang}`);
  const setIx = Math.min(c.sets.length - 1, Number(query().set) || 0);
  const row = (item, label, sub, secs) => {
    const list = recordings[item] || [];
    const mine = list.find((x) => x.mine);
    const save = async (fileId) => { await post('/api/phonics/recordings', { lang, item, fileId }); cache.delete(lang); };
    return h('tr', null, h('th', { lang }, label), h('td', { class: 'small muted' }, sub || ''),
      h('td', null, list.map((x) => h('button', { class: 'btn small ghost', type: 'button', title: x.by, onclick: () => new Audio(x.url).play() }, '🔊', x.mine ? ` ${t('mine')}` : ''))),
      h('td', null, recordButton(secs, save), mine ? h('button', { class: 'btn small ghost', type: 'button', 'aria-label': t('Delete my recording'), onclick: act(async () => { await save(null); go(`${location.hash.slice(1)}&t=${Date.now()}`); }) }, '🗑') : null));
  };
  const s = c.sets[setIx];
  const setNav = h('div', { class: 'row wrap' }, c.sets.map((x) => h('a', { class: 'chip' + (x.index === setIx ? ' on' : ''), href: `#${location.hash.slice(1).replace(/&set=\d+/, '')}&set=${x.index}` }, t('Set {n}', { n: x.index + 1 }))));
  body.append(h('section', { class: 'card stack' },
    h('p', null, t('Record each sound once, as you say it in class: the pure sound, short – “mmm”, not “muh”. Children hear their own teachers’ voices first, then a colleague’s. Words without a recording are read by the device’s voice where it has one (most devices have no Luxembourgish voice).')),
    h('p', { class: 'small notice' }, '🔒 ', t('Recording is voluntary. Your recordings are heard by the children of your classes, in class and at home. You can delete each one here (🗑) at any time; they are deleted with your account.')),
    setNav,
    h('h3', null, t('Sounds')), h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('tbody', null, s.sounds.map((g) => row(`s:${g.id}`, g.display, `${g.pic} ${g.hint}`, 3))))),
    h('h3', null, t('Words')), h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('tbody', null,
      [...c.words.filter((w) => w.set === setIx && !w.hidden).map((w) => row(`w:${w.text.toLowerCase()}`, w.text, w.pic, 4)), ...s.tricky.map((w) => row(`w:${w.toLowerCase()}`, w, '⭐', 4))])))));
}

// ---- Words: the school's own, and hiding built-in ones ----------------------------------------------------------------------
async function words(body, { c, lang }) {
  const input = h('input', { maxlength: 80, placeholder: lang === 'en' ? 'sh·i·p|🚢' : lang === 'fr' ? 'l·ou·p°|🐺' : 'F·i·sch|🐟', lang });
  body.append(
    h('section', { class: 'card stack small-gap' }, h('h2', null, '＋ ', t('Add a word')),
      h('p', { class: 'small muted' }, t('Write the word sound by sound with “·”, “-” or “.” between the sounds; add “|” and an emoji for a picture. A silent letter gets “°”. Dyson-Nestbox works out from which set children can read it.')),
      h('div', { class: 'row wrap' }, input, h('button', { class: 'btn primary', type: 'button', onclick: act(async () => {
        try { await post('/api/phonics/words', { lang, word: input.value }); cache.delete(lang); toast(t('Saved.')); go(`${location.hash.slice(1)}&t=${Date.now()}`); }
        catch (e) { toast(e.code === 'sound_not_taught' ? t('These sounds are not in the list: {list}', { list: (e.data?.sounds || []).join(', ') }) : errorText(e), 'error'); }
      }) }, t('Add')))),
    ...c.sets.map((s) => h('details', { class: 'card' }, h('summary', null, t('Set {n}', { n: s.index + 1 }), ': ', s.sounds.map((g) => g.display).join(' ')),
      h('div', { class: 'ph-wordlist' }, c.words.filter((w) => w.set === s.index).map((w) => {
        const box = h('input', { type: 'checkbox', checked: !w.hidden });
        box.addEventListener('change', act(async () => { await post('/api/phonics/hide', { lang, text: w.text.toLowerCase(), hidden: !box.checked }); cache.delete(lang); }));
        return h('label', { class: 'ph-wl' + (w.own ? ' own' : '') }, w.own ? h('button', { class: 'icon-btn tiny', type: 'button', 'aria-label': t('Delete'), onclick: act(async () => { await api('DELETE', `/api/phonics/words/${w.id}`); cache.delete(lang); go(`${location.hash.slice(1)}&t=${Date.now()}`); }) }, '🗑') : box, ' ', w.pic || '', ' ', soundWord(c, w, { tap: false }));
      })),
      s.tricky.length ? h('p', { class: 'small' }, '⭐ ', t('Tricky words'), ': ', s.tricky.join(', ')) : null)));
}

// ======================================================================================================================
// Pupils
// ======================================================================================================================
export async function pupilPage(main) {
  const me = await get('/api/phonics/me');
  if (!me.langs.length) return main.append(h('h1', null, '🔤 ', t('Phonics')), h('div', { class: 'empty big-text' }, t('Your teacher has not started phonics with your class yet.')));
  const lang = me.langs.some((x) => x.lang === query().lang) ? query().lang : me.langs[0].lang;
  const s = me.langs.find((x) => x.lang === lang);
  const c = await content(lang, true);
  const words = await canHearWords(c);
  const game = query().game;
  if (game) return playGame(main, c, game, s);
  if (query().story) return readStory(main, c, query().story, { back: `#/phonics?lang=${lang}&stories=1`, pupil: true });
  if (query().stories) return pupilStories(main, c);
  main.append(h('h1', { class: 'center' }, '🔤 ', t('Phonics')),
    me.langs.length > 1 ? h('nav', { class: 'tabs center' }, me.langs.map((L) => h('a', { class: 'tab' + (L.lang === lang ? ' on' : ''), href: `#/phonics?lang=${L.lang}` }, langName(L.lang)))) : null,
    h('p', { class: 'center big-text' }, t('Set {n}', { n: (s.set ?? 0) + 1 }), ' · ', t('{n} sounds I know', { n: s.secure + s.practised })),
    h('div', { class: 'tile-grid' },
      gameTile(lang, 'sound', '👂', t('Find the sound')),
      gameTile(lang, 'read', '📖', t('Read and find')),
      gameTile(lang, 'spell', '🧩', t('Build the word')),
      words && c.sets.slice(0, (s.set ?? 0) + 1).some((x) => x.tricky.length) ? gameTile(lang, 'tricky', '⭐', t('Tricky words')) : null,
      lang !== 'en' && (await voiceFor(lang)) ? gameTile(lang, 'syllable', '🔡', t('Syllables')) : null,
      h('a', { class: 'tile', href: `#/phonics?lang=${lang}&stories=1` }, h('span', { class: 'tile-icon' }, '📖'), h('span', { class: 'tile-label' }, t('Stories')))),
    h('div', { class: 'ph-known center', lang }, (s.known || []).map((x) => h('span', { class: 'ph-chip' }, x))));
}
const gameTile = (lang, g, icon, label) => h('a', { class: 'tile', href: `#/phonics?lang=${lang}&game=${g}` }, h('span', { class: 'tile-icon' }, icon), h('span', { class: 'tile-label' }, label));

/** Ten short rounds, sounds of the child's own set more often than older ones; the results go to the teacher. */
async function playGame(main, c, game, s) {
  const set = s.set ?? 0;
  const sounds = [...c.sounds.values()].filter((g) => g.set <= set);
  const weighted = (list, setOf) => { const now = list.filter((x) => setOf(x) === set); const old = list.filter((x) => setOf(x) < set); return shuffle([...pick(now, 6), ...pick(old, 6)]).concat(shuffle(list)); };
  const pics = c.words.filter((w) => w.set <= set && w.pic);
  const results = [];
  let round = 0, stars = 0, t0 = 0;
  const ROUNDS = 10;
  const stage = h('div', { class: 'ph-stage', lang: c.lang });
  const bar = h('div', { class: 'ph-progress' });
  main.append(h('div', { class: 'row between' }, h('a', { class: 'btn ghost', href: `#/phonics?lang=${c.lang}` }, '← ', t('Back')), bar), stage);
  let queue = [];
  if (game === 'sound') queue = weighted(sounds, (g) => g.set);
  else if (game === 'read' || game === 'spell') queue = weighted(pics.filter((w) => game === 'read' || !w.parts.some((p) => p.split || p.splitStart)), (w) => w.set);
  else if (game === 'tricky') queue = shuffle(c.sets.slice(0, set + 1).flatMap((x) => x.tricky));
  else queue = shuffle(c.sets.slice(0, set + 1).flatMap((x) => x.syllables));
  if (!queue.length) { stage.append(h('div', { class: 'empty big-text' }, t('Nothing to practise here yet.'))); return; }
  const answer = (ok, item, activity = game) => { results.push({ activity, item, ok, ms: Date.now() - t0 }); };
  const next = () => {
    if (round >= ROUNDS || round >= queue.length) return finish();
    bar.textContent = `${'⭐'.repeat(stars)}${'·'.repeat(Math.max(0, ROUNDS - round - stars))}`;
    const x = queue[round++]; t0 = Date.now();
    ({ sound: roundSound, read: roundRead, spell: roundSpell, tricky: roundTricky, syllable: roundSyllable }[game])(x);
  };
  const done = (ok, item, el) => {
    answer(ok, item); beep(ok); if (ok) stars++;
    el?.classList.add(ok ? 'right' : 'wrong');
    setTimeout(next, ok ? 700 : 1400);
  };
  const choices = (items, render, isRight, item) => {
    const btns = items.map((x) => { const b = h('button', { class: 'ph-choice', type: 'button' }, render(x)); b.dataset.right = isRight(x) ? '1' : ''; return b; });
    btns.forEach((b, i) => b.addEventListener('click', () => {
      btns.forEach((y) => { y.disabled = true; });
      const ok = isRight(items[i]);
      if (!ok) btns.find((y) => y.dataset.right)?.classList.add('right'); // a wrong answer shows the right one
      done(ok, item, b);
    }));
    return h('div', { class: 'ph-choices' }, btns);
  };

  // 👂 Hear a sound (the teacher's voice), or see a picture, and find the letters
  async function roundSound(g) {
    const others = pick(sounds.filter((x) => x.id !== g.id && x.display !== g.display), 3);
    const say = () => hear(c, 's', g.id);
    stage.replaceChildren(h('p', { class: 'ph-q' }, t('Which sound is it?')),
      h('div', { class: 'row ph-nav' }, h('button', { class: 'btn big', type: 'button', onclick: say }, '🔊'), h('span', { class: 'ph-hintpic', title: g.hint }, g.pic)),
      choices(shuffle([g, ...others]), (x) => h('span', { class: 'ph-letters' }, x.display), (x) => x.id === g.id, g.id));
    if (!(await say())) { stage.querySelector('.ph-q').textContent = t('Which sound do you hear in {word}?', { word: g.pic }); speakNow(g.hint, c.lang); }
  }
  // 📖 Read the word (tap its sounds), then find its picture
  function roundRead(w) {
    const others = pick(pics.filter((x) => x.pic !== w.pic), 2);
    stage.replaceChildren(h('p', { class: 'ph-q' }, t('Read the word. Which picture is it?')), soundWord(c, w, { big: true }),
      choices(shuffle([w, ...others]), (x) => h('span', { class: 'ph-picbtn' }, x.pic), (x) => x.text === w.text, w.text.toLowerCase()));
  }
  // 🧩 See the picture, hear the word, build it from its sounds
  function roundSpell(w) {
    const parts = w.parts.filter((p) => !p.split);
    const need = parts.map((p) => p.t.toLowerCase());
    const extra = pick(sounds.filter((g) => !need.includes(g.display)), 2).map((g) => ({ t: g.display, id: g.id }));
    const slots = h('div', { class: 'ph-slots' }, parts.map(() => h('span', { class: 'ph-slot' })));
    let at = 0; let mistakes = 0;
    stage.replaceChildren(h('p', { class: 'ph-q' }, t('Build the word')), h('div', { class: 'row ph-nav' }, h('span', { class: 'ph-picbig' }, w.pic), h('button', { class: 'btn big', type: 'button', onclick: () => hear(c, 'w', w.text.toLowerCase(), w.text) }, '🔊')), slots,
      h('div', { class: 'ph-choices' }, shuffle([...parts, ...extra]).map((p) => {
        const b = h('button', { class: 'ph-choice small', type: 'button' }, p.t.toLowerCase());
        b.addEventListener('click', () => {
          const want = parts[at];
          const ok = p.t.toLowerCase() === want.t.toLowerCase();
          results.push({ activity: 'spell', item: want.id || want.t.toLowerCase(), ok, ms: Date.now() - t0 });
          if (!ok) { mistakes++; beep(false); b.classList.add('wrong'); setTimeout(() => b.classList.remove('wrong'), 500); return; }
          slots.children[at].textContent = want.t; b.disabled = true; at++;
          if (at === parts.length) { const good = mistakes === 0; if (good) stars++; beep(true); setTimeout(next, 900); }
        });
        return b;
      })));
    hear(c, 'w', w.text.toLowerCase(), w.text);
  }
  // ⭐ Hear a tricky word and find it
  async function roundTricky(word) {
    const all = c.sets.slice(0, set + 1).flatMap((x) => x.tricky);
    const say = () => hear(c, 'w', word.toLowerCase(), word);
    stage.replaceChildren(h('p', { class: 'ph-q' }, t('Listen. Which word is it?')), h('div', { class: 'row ph-nav' }, h('button', { class: 'btn big', type: 'button', onclick: say }, '🔊')),
      choices(shuffle([word, ...pick(all.filter((x) => x !== word), 3)]), (x) => h('span', { class: 'ph-letters' }, x), (x) => x === word, word.toLowerCase()));
    say();
  }
  // 🔡 Hear a syllable and find it
  function roundSyllable(w) {
    const all = c.sets.slice(0, set + 1).flatMap((x) => x.syllables);
    const say = () => speakNow(w.text, c.lang);
    stage.replaceChildren(h('p', { class: 'ph-q' }, t('Listen. Which one is it?')), h('div', { class: 'row ph-nav' }, h('button', { class: 'btn big', type: 'button', onclick: say }, '🔊')),
      choices(shuffle([w, ...pick(all.filter((x) => x.text !== w.text), 2)]), (x) => soundWord(c, x, { tap: false }), (x) => x.text === w.text, w.text));
    say();
  }
  async function finish() {
    bar.textContent = '⭐'.repeat(stars);
    stage.replaceChildren(h('div', { class: 'ph-done center' }, h('p', { class: 'ph-stars' }, '⭐'.repeat(Math.max(1, Math.round(stars / 2)))), h('p', { class: 'big-text' }, t('Well done!')),
      h('div', { class: 'row ph-nav wrap' }, h('a', { class: 'btn primary big', href: `#/phonics?lang=${c.lang}&game=${game}&t=${Date.now()}` }, '🔁 ', t('Again')), h('a', { class: 'btn ghost big', href: `#/phonics?lang=${c.lang}` }, t('Other games')))));
    try { await sendOrKeep('/api/phonics/attempts', { lang: c.lang, results }); } catch { /* practice still counts for the child */ } // 1.42.0: kept and sent later without a connection
  }
  next();
}

// ======================================================================================================================
// Families
// ======================================================================================================================
export async function parentPhonics(childId, firstName) {
  if (!phonicsOn()) return null;
  const d = await get(`/api/phonics/child/${childId}`).catch(() => null);
  if (!d?.langs?.length) return null;
  return h('details', { class: 'card' }, h('summary', null, '🔤 ', t('Phonics')),
    d.langs.map((L) => h('div', { class: 'stack small-gap' },
      h('strong', null, langName(L.lang), ' · ', t('Set {n} of {m}', { n: (L.set ?? 0) + 1, m: L.sets })),
      h('p', null, t('{name} knows {n} of the {m} sounds taught so far.', { name: firstName, n: L.secure + L.practised, m: L.taught })),
      L.known.length ? h('div', { class: 'ph-known start', lang: L.lang }, L.known.map((x) => h('span', { class: 'ph-chip' }, x))) : null,
      h('p', { class: 'small muted' }, L.weekTries ? t('Practised this week: {n} answers, about {m} min.', { n: L.weekTries, m: Math.max(1, L.weekMinutes) }) : t('Not practised this week yet.')))),
    h('p', { class: 'small' }, t('To practise at home, {name} opens 🔤 Phonics with their own sign-in. A few minutes a day is plenty: let {name} say each sound aloud, then blend the sounds into the word.', { name: firstName })));
}

// Mark book and report notes ---------------------------------------------------------------------------------------------------
export function phonicsReport(list) {
  if (!list?.length) return null;
  return h('div', { class: 'card stack' }, h('h2', null, '🔤 ', t('Phonics')),
    h('ul', { class: 'plain' }, list.map((L) => h('li', null, h('strong', null, langName(L.lang)), ': ', t('Set {n} of {m}', { n: (L.set ?? 0) + 1, m: L.sets }), ' · ',
      t('{n} of {m} sounds known', { n: L.secure + L.practised, m: L.taught }), L.reading !== null ? ` · ${t('words read: {n} %', { n: L.reading })}` : '',
      h('div', { class: 'small', lang: L.lang }, L.known.join(' '))))));
}
export function phonicsTable(d) {
  const langs = [...new Set(d.pupils.flatMap((p) => (p.phonics || []).map((x) => x.lang)))];
  if (!langs.length) return h('p', { class: 'muted' }, t('No phonics in this class yet.'));
  return h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('thead', null, h('tr', null, h('th', null, t('Pupil')), langs.map((l) => h('th', null, langName(l))))),
    h('tbody', null, d.pupils.map((p) => h('tr', null, h('td', null, p.avatar || '', ' ', p.name), langs.map((l) => {
      const x = (p.phonics || []).find((y) => y.lang === l);
      return h('td', null, x ? [t('Set {n}', { n: (x.set ?? 0) + 1 }), ' · ', `${x.secure + x.practised}/${x.taught}`, x.reading !== null ? ` · ${x.reading} %` : ''] : '–');
    }))))));
}

// ======================================================================================================================
// Decodable stories (1.24.0)
// ======================================================================================================================
/** A word of a story: its sounds can be tapped (dots and lines under them); tricky words are marked. */
function storyWord(c, w, { onTap } = {}) {
  if (w.gap !== undefined) return document.createTextNode(w.gap);
  if (w.tricky) return h('button', { class: 'ph-sword tricky', type: 'button', title: t('Tricky word'), onclick: () => { hear(c, 'w', w.word.toLowerCase(), w.word); onTap?.(); } }, w.word);
  if (!w.parts) return h('span', { class: 'ph-sword unknown', title: t('Not yet decodable') }, w.word);
  const el = h('span', { class: 'ph-sword' + (w.unchecked ? ' unchecked' : '') }, w.parts.map((p) => {
    const sid = p.splitStart ? p.id : p.split ? null : p.id;
    const cls = 'ph-part' + (p.silent ? ' silent' : '') + (p.split || p.splitStart ? ' split' : '') + (p.t.length > 1 && !p.silent ? ' multi' : '');
    return h(sid ? 'button' : 'span', { class: cls, type: sid ? 'button' : undefined, onclick: sid ? () => hear(c, 's', sid) : undefined }, p.t);
  }));
  el.addEventListener('dblclick', () => hear(c, 'w', w.word.toLowerCase(), w.word));
  return el;
}

/** One story, a page at a time – big on the board, finger-sized on a tablet. */
async function readStory(main, c, key, { back, pupil = false } = {}) {
  const s = await get(`/api/phonics/stories/${key}?lang=${c.lang}`);
  let i = -1; // -1: the cover
  const stage = h('div', { class: 'ph-story', lang: c.lang });
  const counter = h('span', { class: 'small muted' });
  const t0 = Date.now();
  const draw = () => {
    counter.textContent = i < 0 ? '' : `${i + 1} / ${s.pages.length}`;
    if (i < 0) stage.replaceChildren(h('div', { class: 'ph-story-cover' }, h('p', { class: 'ph-story-pic' }, s.pages[0]?.pic || '📖'), h('h1', { class: 'ph-story-title' }, s.titleWords.map((w) => storyWord(c, w)))));
    else if (i >= s.pages.length) {
      stage.replaceChildren(h('div', { class: 'ph-done center' }, h('p', { class: 'ph-stars' }, '⭐⭐⭐'), h('p', { class: 'big-text' }, t('You read the whole story!')),
        h('div', { class: 'row ph-nav wrap' }, h('button', { class: 'btn ghost big', type: 'button', onclick: () => { i = -1; draw(); } }, '🔁 ', t('Read it again')), h('a', { class: 'btn primary big', href: back }, t('Other stories')))));
      if (pupil) post('/api/phonics/attempts', { lang: c.lang, results: [{ activity: 'story', item: key, ok: true, ms: Date.now() - t0 }] }).catch(() => {});
    } else {
      const p = s.pages[i];
      stage.replaceChildren(h('div', { class: 'ph-story-page' }, p.pic ? h('p', { class: 'ph-story-pic' }, p.pic) : null, h('p', { class: 'ph-story-text' }, p.words.map((w) => storyWord(c, w)))));
    }
  };
  const move = (n) => { i = Math.max(-1, Math.min(s.pages.length, i + n)); draw(); };
  const keys = (e) => { if (!stage.isConnected) { document.removeEventListener('keydown', keys); return; } if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); move(1); } if (e.key === 'ArrowLeft') move(-1); };
  document.addEventListener('keydown', keys);
  const wrap = h('section', { class: 'card stack ph-board' }, stage,
    h('div', { class: 'row ph-nav' }, h('button', { class: 'btn big', type: 'button', 'aria-label': t('Back'), onclick: () => move(-1) }, '◀'), counter, h('button', { class: 'btn big primary', type: 'button', 'aria-label': t('Next'), onclick: () => move(1) }, '▶')),
    h('p', { class: 'small muted' }, t('Tap a sound to hear it; tap a tricky word (marked) to hear the whole word.')));
  main.append(h('div', { class: 'row between wrap' }, h('a', { class: 'btn ghost', href: back }, '← ', t('Back')),
    pupil ? null : h('button', { class: 'btn ghost', type: 'button', onclick: () => (document.fullscreenElement ? document.exitFullscreen() : wrap.requestFullscreen?.()) }, '⛶ ', t('Full screen'))), wrap);
  draw();
}

async function pupilStories(main, c) {
  const { stories } = await get(`/api/phonics/stories?lang=${c.lang}`);
  main.append(h('a', { class: 'btn ghost', href: `#/phonics?lang=${c.lang}` }, '← ', t('Back')), h('h1', { class: 'center' }, '📖 ', t('Stories')));
  if (!stories.length) return main.append(h('div', { class: 'empty big-text' }, t('No stories yet.')));
  main.append(h('div', { class: 'tile-grid' }, stories.map((x) => h('a', { class: 'tile', href: `#/phonics?lang=${c.lang}&story=${x.key}` },
    h('span', { class: 'tile-icon' }, x.pic), h('span', { class: 'tile-label', lang: c.lang }, x.title), x.read ? h('span', { class: 'badge' }, '⭐') : null))));
}

async function staffStories(body, { c, L, lang, classId }) {
  const q = query();
  if (q.story) return readStory(body, c, q.story, { back: `#/phonics?class=${classId}&lang=${lang}&tab=stories` });
  if (q.write !== undefined) return writeStory(body, c, { lang, classId, key: q.write, set: L.set });
  const { stories } = await get(`/api/phonics/stories?lang=${lang}`);
  const reload = () => go(`/phonics?class=${classId}&lang=${lang}&tab=stories&t=${Date.now()}`);
  body.append(h('div', { class: 'row between wrap' }, h('p', { class: 'muted' }, t('Short books with only the sounds of each set and the sets before it. Children see the stories of their set on their tablet.')),
    h('a', { class: 'btn primary', href: `#/phonics?class=${classId}&lang=${lang}&tab=stories&write=` }, '✏️ ', t('Write a story'))));
  for (const set of [...new Set(stories.map((x) => x.set))].sort((a, b) => a - b)) {
    body.append(h('section', { class: 'card stack small-gap' }, h('h2', null, t('Set {n}', { n: set + 1 })),
      h('ul', { class: 'plain stack small-gap' }, stories.filter((x) => x.set === set).map((x) => {
        const show = h('input', { type: 'checkbox', checked: !x.hidden });
        show.addEventListener('change', act(async () => { await post('/api/phonics/stories/hide', { lang, key: x.key, hidden: !show.checked }); }));
        return h('li', { class: 'row between wrap' },
          h('span', null, x.pic, ' ', h('strong', { lang }, x.title), x.own ? h('span', { class: 'pill' }, t('Ours')) : null, x.problems?.length ? h('span', { class: 'pill warn', title: x.problems.join(', ') }, t('{n} words not yet decodable', { n: x.problems.length })) : null),
          h('span', { class: 'row small-gap' },
            h('a', { class: 'btn ghost small', href: `#/phonics?class=${classId}&lang=${lang}&tab=stories&story=${x.key}` }, '📖 ', t('Read on the board')),
            h('a', { class: 'btn ghost small', href: `#/phonics-print?lang=${lang}&kind=story&story=${x.key}`, target: '_blank' }, '🖨️'),
            x.own ? h('a', { class: 'btn ghost small', href: `#/phonics?class=${classId}&lang=${lang}&tab=stories&write=${x.key}` }, '✏️') : null,
            x.own ? h('button', { class: 'btn ghost small', type: 'button', 'aria-label': t('Delete'), onclick: act(async () => { if (await confirmBox(t('Delete this story?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/phonics/stories/${x.key.slice(1)}`); reload(); } }) }, '🗑') : null,
            h('label', { class: 'check small' }, show, ' ', t('Children see it'))));
      }))));
  }
}

/** Writing a story: each word is checked against the sounds of the set as you type. */
async function writeStory(body, c, { lang, classId, key, set: classSet = 0 }) {
  const old = key ? await get(`/api/phonics/stories/${key}?lang=${lang}`) : null;
  const back = `#/phonics?class=${classId}&lang=${lang}&tab=stories`;
  const title = h('input', { maxlength: 120, value: old?.raw?.title || '', lang });
  const set = h('select', null, c.sets.map((s) => h('option', { value: s.index, selected: s.index === (old?.raw?.set ?? classSet) }, t('Set {n}', { n: s.index + 1 }), ': ', s.sounds.map((g) => g.display).join(' '))));
  const pages = h('div', { class: 'stack small-gap' });
  const addPage = (p = { text: '', pic: '' }) => {
    const text = h('textarea', { rows: 2, maxlength: 400, lang }, p.text);
    const pic = h('input', { maxlength: 16, value: p.pic, size: 3, 'aria-label': t('Picture (emoji)'), title: t('Picture (emoji)'), placeholder: '🖼️' });
    const row = h('div', { class: 'row ph-wpage' }, pic, text, h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Remove'), onclick: () => { row.remove(); check(); } }, '✕'));
    text.addEventListener('input', () => check());
    pages.append(row);
  };
  for (const p of old?.raw?.pages || [{ text: '' }, { text: '' }, { text: '' }]) addPage(p);
  const report = h('div', { class: 'small', 'aria-live': 'polite' });
  const read = () => ({ lang, set: Number(set.value), title: title.value, pages: [...pages.children].map((r) => ({ pic: r.querySelector('input').value, text: r.querySelector('textarea').value })).filter((p) => p.text.trim()) });
  let timer = null;
  const check = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const b = read();
      if (!b.title || !b.pages.length) { report.replaceChildren(); return; }
      try {
        const r = await post('/api/phonics/stories/check', b);
        report.replaceChildren(
          !r.problems.length ? h('p', { class: 'ok-text' }, '✓ ', t('Every word can be read with the sounds of this set.')) : null,
          r.notTaught.length ? h('p', { class: 'warn-text' }, '⛔ ', t('Sounds not taught yet: {words}', { words: r.notTaught.join(', ') })) : null,
          r.check.length ? h('p', null, '👀 ', t('Not in the word lists – check they read as they are written, or make them tricky words: {words}', { words: r.check.join(', ') })) : null);
      } catch { /* checked again on save */ }
    }, 400);
  };
  title.addEventListener('input', check); set.addEventListener('change', check);
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  save.addEventListener('click', act(async () => {
    const b = read();
    if (old) await api('PUT', `/api/phonics/stories/${key.slice(1)}`, b); else await post('/api/phonics/stories', b);
    toast(t('Saved.')); go(back.slice(1) + `&t=${Date.now()}`);
  }));
  body.append(h('div', { class: 'row' }, h('a', { class: 'btn ghost', href: back }, '← ', t('Stories'))),
    h('section', { class: 'card stack' }, h('h2', null, old ? t('Change the story') : t('Write a story')),
      h('div', { class: 'row wrap' }, field(t('Title'), title), field(t('For set'), set)),
      h('p', { class: 'small muted' }, t('One or two short sentences a page, with an emoji as the picture. Words the children cannot read yet are shown below; tricky words of the set are fine.')),
      pages, h('button', { class: 'btn ghost small', type: 'button', onclick: () => addPage() }, '＋ ', t('Page')), report, h('div', { class: 'row end' }, save)));
  check();
}

// ======================================================================================================================
// Printables (1.24.0): sound mats, sound cards, word cards and stories, drawn here and printed by the browser
// ======================================================================================================================
async function printTab(body, { c, L, lang }) {
  const set = h('select', null, c.sets.map((s) => h('option', { value: s.index, selected: s.index === L.set }, t('Set {n}', { n: s.index + 1 }))));
  const link = (kind, label, hint) => h('a', { class: 'card stack small-gap print-choice', href: '#', onclick: (e) => { e.preventDefault(); window.open(`#/phonics-print?lang=${lang}&set=${set.value}&kind=${kind}`, '_blank'); } }, h('strong', null, label), h('span', { class: 'small muted' }, hint));
  body.append(h('div', { class: 'card stack' }, field(t('Up to set'), set),
    h('div', { class: 'grid-2' },
      link('mat', '🗺️ ' + t('Sound mat'), t('Every sound taught up to this set on one page, with its picture – for the table or the wall.')),
      link('cards', '🃏 ' + t('Sound cards'), t('One big sound per card, eight to a page, to cut out. Sounds of this set only.')),
      link('words', '🔤 ' + t('Word cards'), t('Words of this set with sound buttons and pictures, to cut out.')),
      link('tricky', '⭐ ' + t('Tricky word cards'), t('The tricky words up to this set.'))),
    h('p', { class: 'small muted' }, t('Each opens in a new tab; print from there (A4). Our own pictures are emoji, so they print in colour or black and white.'))));
}

export async function printPage(main) {
  const q = query();
  const lang = ['en', 'fr', 'de', 'lb'].includes(q.lang) ? q.lang : 'en';
  const c = await content(lang);
  const set = Math.max(0, Math.min(c.sets.length - 1, Number(q.set) || 0));
  document.body.classList.add('print-page');
  const tools = h('div', { class: 'row wrap no-print' }, h('button', { class: 'btn primary', type: 'button', onclick: () => window.print() }, '🖨️ ', t('Print')), h('button', { class: 'btn ghost', type: 'button', onclick: () => window.close() }, t('Close')));
  const sheet = h('div', { class: 'ph-print', lang });
  if (q.kind === 'mat') {
    sheet.append(h('h1', null, t('Sounds up to set {n}', { n: set + 1 })),
      h('div', { class: 'ph-mat' }, c.sets.slice(0, set + 1).flatMap((s) => s.sounds.map((g) => h('div', { class: 'ph-mat-cell' + (s.index === set ? ' new' : '') }, h('span', { class: 'ph-mat-pic' }, g.pic), h('strong', null, g.display), h('span', { class: 'small' }, g.hint))))));
  } else if (q.kind === 'cards') {
    sheet.append(h('div', { class: 'ph-cards' }, c.sets[set].sounds.map((g) => h('div', { class: 'ph-pcard' }, h('strong', { class: 'ph-pcard-big' }, g.display), h('span', { class: 'ph-pcard-pic' }, g.pic, ' ', g.hint)))));
  } else if (q.kind === 'words') {
    sheet.append(h('div', { class: 'ph-cards words' }, c.words.filter((w) => w.set === set && !w.hidden).map((w) => h('div', { class: 'ph-pcard' }, soundWord(c, w, { big: true, tap: false }), w.pic ? h('span', { class: 'ph-pcard-pic' }, w.pic) : null))));
  } else if (q.kind === 'tricky') {
    sheet.append(h('div', { class: 'ph-cards words' }, c.sets.slice(0, set + 1).flatMap((s) => s.tricky).map((w) => h('div', { class: 'ph-pcard tricky' }, h('strong', { class: 'ph-pcard-big' }, w), h('span', { class: 'small' }, '⭐')))));
  } else if (q.kind === 'story' && q.story) {
    const s = await get(`/api/phonics/stories/${q.story}?lang=${lang}`);
    const words = (ws) => ws.map((w) => (w.gap !== undefined ? w.gap : w.word)).join('');
    sheet.append(h('div', { class: 'ph-pbook' },
      h('div', { class: 'ph-pbook-page cover' }, h('p', { class: 'ph-story-pic' }, s.pages[0]?.pic || '📖'), h('h1', null, words(s.titleWords)), h('p', { class: 'small' }, t('Set {n}', { n: s.set + 1 }))),
      s.pages.map((p, i) => h('div', { class: 'ph-pbook-page' }, p.pic ? h('p', { class: 'ph-story-pic' }, p.pic) : null, h('p', { class: 'ph-story-text' }, words(p.words)), h('span', { class: 'small muted' }, String(i + 1))))));
  }
  main.append(tools, sheet);
}
