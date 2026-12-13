// Class → 🗣️ Vocabulary (1.11.0): results by skill, a class word map, spoken answers to listen to,
// the teacher's own word lists, real voices for the built-in words, term checks and settings.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, toast, modal, field, busy, confirmBox, fmtDate, query, go, upload } from '../core.js';
import { standardsPicker, stdLabel } from './markbook.js';

export const SKILLS = () => [
  ['listen', '👂', t('Listening')], ['read', '📖', t('Reading')], ['spell', '⌨️', t('Spelling')],
  ['speak', '🎤', t('Speaking')], ['sentence', '🧩', t('Sentences')], ['gender', '🎩', t('Le / la')],
];
const pctText = (x) => (x ? `${x.pct} %` : '–');
const LIST_LANGS = () => [['fr', 'Français'], ['de', 'Deutsch'], ['lb', 'Lëtzebuergesch'], ['en', 'English']];

export async function vocabTab(body, classId) {
  const view = query().v || 'results';
  const d = await get(`/api/vocab/class/${classId}`);
  const tabs = [['results', '📊 ' + t('Results')], ['map', '🗺️ ' + t('Word map')], ['speaking', '🎤 ' + t('Speaking') + (d.toMark ? ` (${d.toMark})` : '')],
    ['lists', '📝 ' + t('Word lists')], ['voices', '🎙️ ' + t('Record the words')], ['checks', '📋 ' + t('Checks')], ['settings', '⚙️ ' + t('Settings')]];
  body.append(
    h('p', { class: 'small muted' }, t('Pupils practise in the “Bonjour, Pip !” app. Every answer is recorded by skill; spoken answers wait for you to listen. You still decide the curriculum levels.')),
    h('div', { class: 'row wrap' }, tabs.map(([k, label]) => h('a', { class: 'chip' + (k === view ? ' on' : ''), href: `#/class/${classId}/vocab?v=${k}` }, label))));
  const area = h('div', { class: 'stack' });
  body.append(area);
  const reload = () => go(`/class/${classId}/vocab?v=${view}&t=${Date.now()}`);
  if (view === 'results') results(area, d);
  if (view === 'map') await wordMap(area, d, classId);
  if (view === 'speaking') await speaking(area, classId, reload);
  if (view === 'lists') lists(area, d, classId, reload);
  if (view === 'voices') await voices(area);
  if (view === 'checks') checks(area, d, classId, reload);
  if (view === 'settings') settings(area, d, classId, reload);
}

const allSources = (d) => [...d.topics.map((x) => [x.key, `${x.emoji} ${x.title}`]), ...d.lists.map((l) => [l.key, `${l.emoji} ${l.title} (${l.lang})`])];
const trend = (weekly) => (weekly.length ? weekly.map((w) => w.pct).join(' → ') : '–');

function results(area, d) {
  if (!d.pupils.some((p) => Object.values(p.skills).some(Boolean))) area.append(h('div', { class: 'empty' }, t('No results yet. Pupils find “Bonjour, Pip !” on their home screen.')));
  const std = (s) => (d.standards[s] ? h('div', { class: 'small muted', title: stdLabel(d.standards[s]) }, d.standards[s].code) : null);
  area.append(h('div', { class: 'table-wrap' }, h('table', { class: 'table markbook' },
    h('thead', null, h('tr', null, h('th', null, t('Pupil')), SKILLS().map(([k, i, label]) => h('th', null, i, ' ', label, std(k))),
      h('th', null, t('Words known')), h('th', null, t('Mistakes')), h('th', null, t('Week by week (% right)')),
      d.checks.map((c) => h('th', null, '📋 ', c.title, h('div', { class: 'small muted' }, fmtDate(c.at)))), h('th', null, t('To work on')))),
    h('tbody', null, d.pupils.map((p) => h('tr', null,
      h('th', { scope: 'row' }, p.avatar, ' ', p.name, p.pending ? h('span', { class: 'badge', title: t('Spoken answers to listen to') }, '🎤 ', p.pending) : null),
      SKILLS().map(([k]) => h('td', { title: p.skills[k] ? t('{n} answers', { n: p.skills[k].n }) : '' }, pctText(p.skills[k]))),
      h('td', null, String(p.known)),
      h('td', { class: 'small' }, [['accent', t('accents')], ['gender', t('le/la')], ['spelling', t('spelling')], ['missed', t('too slow')]].filter(([k]) => p.errors[k]).map(([k, l]) => `${l} ${p.errors[k]}`).join(' · ') || '–'),
      h('td', { class: 'small' }, trend(p.weekly)),
      d.checks.map((c) => h('td', null, p.checks[c.id] !== undefined ? `${p.checks[c.id]} %` : '–')),
      h('td', { class: 'small' }, p.toWork.join(', ') || '–')))))),
  h('p', { class: 'small muted' }, t('Percentages are the share of right answers among each pupil’s latest 100 answers for that skill. A word is known when it was right on 3 different days. Picture cards are not counted: pupils rate themselves there.')));
}

async function wordMap(area, d, classId) {
  const sources = allSources(d);
  const list = query().list || sources[0]?.[0];
  const sel = h('select', { 'aria-label': t('Topic or list') }, sources.map(([k, l]) => h('option', { value: k, selected: k === list }, l)));
  sel.addEventListener('change', () => go(`/class/${classId}/vocab?v=map&list=${encodeURIComponent(sel.value)}`));
  area.append(field(t('Topic or list'), sel));
  if (!list) return;
  const m = await get(`/api/vocab/class/${classId}/map?list=${encodeURIComponent(list)}`);
  const cell = (c) => {
    if (!c) return h('td', { class: 'vm-cell vm-none', title: t('Not tried yet') }, '·');
    const recent = c.last.filter((x) => x === 2).length / c.last.length;
    const cls = recent >= 0.8 ? 'vm-good' : recent >= 0.4 ? 'vm-mixed' : 'vm-bad';
    const errs = Object.entries(c.errors).map(([k, n]) => `${k} ${n}`).join(', ');
    return h('td', { class: 'vm-cell ' + cls, title: `${c.ok} / ${c.n}${errs ? ' · ' + errs : ''}` }, cls === 'vm-good' ? '✓' : cls === 'vm-mixed' ? '~' : '✗');
  };
  const classShare = (w) => {
    const cs = m.pupils.map((p) => p.cells[w]).filter(Boolean);
    const ok = cs.reduce((s, c) => s + c.ok, 0), n = cs.reduce((s, c) => s + c.n, 0);
    return n ? Math.round((ok / n) * 100) : null;
  };
  area.append(h('p', { class: 'small muted' }, t('✓ mostly right lately · ~ mixed · ✗ mostly wrong · · not tried. Point at a square for the numbers and kinds of mistakes. The bottom row shows the whole class – the lowest are the words to teach again.')),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table vocab-map' },
      h('thead', null, h('tr', null, h('th', null, t('Pupil')), m.words.map((w) => h('th', { class: 'vm-word' }, h('span', null, w))))),
      h('tbody', null, m.pupils.map((p) => h('tr', null, h('th', { scope: 'row' }, p.avatar, ' ', p.name), m.words.map((w) => cell(p.cells[w])))),
        h('tr', { class: 'vm-total' }, h('th', null, t('Whole class')), m.words.map((w) => { const s = classShare(w); return h('td', { class: s === null ? '' : s < 50 ? 'vm-bad' : s < 80 ? 'vm-mixed' : 'vm-good' }, s === null ? '–' : `${s}%`); }))))));
}

async function speaking(area, classId, reload) {
  const { items } = await get(`/api/vocab/class/${classId}/speaking`);
  if (!items.length) { area.append(h('div', { class: 'empty' }, t('No spoken answers yet. Pupils record them in “Dis-le” (only with their parents’ agreement to voice recordings).'))); return; }
  area.append(h('p', { class: 'small muted' }, t('Listen and tap how well the word was said. Nothing is scored automatically.')),
    h('div', { class: 'stack small-gap' }, items.map((x) => {
      const mark = (result) => async () => { await api('PUT', `/api/vocab/attempts/${x.id}`, { result }); toast(t('Saved.')); reload(); };
      return h('div', { class: 'card row between wrap' + (x.result === null ? '' : ' muted-card') },
        h('div', { class: 'stack small-gap' }, h('strong', null, x.avatar, ' ', x.pupil, ' – ', x.word), h('span', { class: 'small muted' }, fmtDate(x.at)), h('audio', { controls: true, src: x.audio, preload: 'none' })),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn' + (x.result === 2 ? ' primary' : ''), type: 'button', onclick: mark(2) }, '😀 ', t('Said well')),
          h('button', { class: 'btn' + (x.result === 1 ? ' primary' : ''), type: 'button', onclick: mark(1) }, '🙂 ', t('Nearly')),
          h('button', { class: 'btn' + (x.result === 0 ? ' primary' : ''), type: 'button', onclick: mark(0) }, '🤔 ', t('Not yet')),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Delete'), onclick: async () => { if (await confirmBox(t('Delete this recording?'), { danger: true })) { await api('DELETE', `/api/vocab/attempts/${x.id}`); reload(); } } }, '🗑')));
    })));
}

// ---- Word lists ------------------------------------------------------------------------------------------
function lists(area, d, classId, reload) {
  area.append(h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => listForm(null, classId, reload) }, '＋ ', t('New word list'))),
    h('p', { class: 'small muted' }, t('Your lists appear as topics in the pupils’ app, with all the games. The built-in topics are always there too.')),
    d.lists.length ? h('div', { class: 'stack small-gap' }, d.lists.map((l) => h('div', { class: 'card stack small-gap' },
      h('div', { class: 'row between wrap' }, h('strong', null, l.emoji, ' ', l.title, ' ', h('span', { class: 'small muted' }, `${l.lang} · ${t('{n} words', { n: l.words.length })}`, l.classId ? '' : ' · ' + t('whole school'))),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn ghost', type: 'button', onclick: () => listForm(l, classId, reload) }, '✏️ ', t('Edit')),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => listMedia(l, reload) }, '🎙️ ', t('Voices and pictures')),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Delete'), onclick: async () => { if (await confirmBox(t('Delete this list? Pupils’ results for it are kept until the end of the year.'), { danger: true })) { await api('DELETE', `/api/vocab/lists/${l.id}`); reload(); } } }, '🗑'))),
      h('div', { class: 'small' }, l.words.map((w) => `${w.pic || ''}${w.audio ? '🔊' : ''} ${w.art ? (/'$/.test(w.art) ? w.art + w.w : w.art + ' ' + w.w) : w.w}`).join(' · ')))))
      : h('div', { class: 'empty' }, t('No word lists yet.')));
}
function listForm(l, classId, reload) {
  const title = h('input', { value: l?.title || '', maxlength: 80, required: true });
  const emoji = h('input', { value: l?.emoji || '📝', maxlength: 8, class: 'input-narrow' });
  const lang = h('select', null, LIST_LANGS().map(([v, n]) => h('option', { value: v, selected: v === (l?.lang || 'fr') }, n)));
  const text = h('textarea', { rows: 10, placeholder: 'la fusée 🚀 | La fusée décolle.\nle cartable 🎒\nl’étoile ⭐ / l’etoile' },
    l ? l.words.map((w) => `${w.art ? (/'$/.test(w.art) ? w.art + w.w : w.art + ' ' + w.w) : w.w}${w.pic ? ' ' + w.pic : ''}${w.alt.length ? ' / ' + w.alt.join(' / ') : ''}${w.sentence ? ' | ' + w.sentence : ''}`).join('\n') : '');
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  const close = modal(l ? t('Edit word list') : t('New word list'), [
    h('div', { class: 'grid two' }, field(t('Title'), title), field(t('Language of the words'), lang)), field(t('Picture for the topic (an emoji)'), emoji),
    field(t('Words, one per line'), text, t('Write the article first (le, la, l’, les…), then the word and an emoji for the picture. Add other accepted spellings after “/” and a short sentence after “|”. You can add recordings and photos after saving.')),
    h('div', { class: 'row end' }, save)], { wide: true });
  save.addEventListener('click', busy(save, async () => {
    const b = { classId, title: title.value, lang: lang.value, emoji: emoji.value, text: text.value };
    if (l) await api('PUT', `/api/vocab/lists/${l.id}`, b); else await post('/api/vocab/lists', b);
    close(); toast(t('Saved.')); reload();
  }));
}

// A small record button: press to record (up to 6 seconds), press again to stop; it uploads and calls done(fileId).
function recordButton(done, { label = '🎙️' } = {}) {
  const btn = h('button', { class: 'btn small', type: 'button', title: t('Record') }, label);
  let rec = null, chunks = [], stream = null, timer = null;
  btn.addEventListener('click', async () => {
    if (rec && rec.state === 'recording') { rec.stop(); return; }
    if (!window.MediaRecorder) { toast(t('Recording is not supported on this device.'), 'error'); return; }
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { toast(t('Please allow the microphone to record.'), 'error'); return; }
    chunks = []; rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      clearTimeout(timer); stream.getTracks().forEach((x) => x.stop()); btn.classList.remove('on'); btn.textContent = '⏳';
      try { const f = await upload('vocab_audio', new Blob(chunks, { type: rec.mimeType || 'audio/webm' }), 'word'); await done(f.id); btn.textContent = '✅'; }
      catch { btn.textContent = label; toast(t('Something went wrong. Please try again.'), 'error'); }
    };
    rec.start(); btn.classList.add('on'); btn.textContent = '⏹️';
    timer = setTimeout(() => rec.state === 'recording' && rec.stop(), 6000);
  });
  return btn;
}
const playButton = (url) => (url ? h('button', { class: 'btn small ghost', type: 'button', title: t('Listen'), onclick: () => new Audio(url).play() }, '🔊') : h('span', { class: 'small muted' }, '–'));

function listMedia(l, reload) {
  const rows = l.words.map((w) => {
    const img = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
    img.addEventListener('change', async () => {
      if (!img.files[0]) return;
      const f = await upload('vocab_image', img.files[0], img.files[0].name);
      await post(`/api/vocab/items/${w.id}/media`, { kind: 'image', fileId: f.id }); toast(t('Saved.'));
    });
    return h('tr', null, h('th', null, w.pic, ' ', w.art ? (/'$/.test(w.art) ? w.art + w.w : w.art + ' ' + w.w) : w.w),
      h('td', null, playButton(w.audio), ' ', recordButton((id) => post(`/api/vocab/items/${w.id}/media`, { kind: 'audio', fileId: id }))),
      h('td', null, w.sentence ? [h('span', { class: 'small' }, w.sentence), ' ', playButton(w.sAudio), ' ', recordButton((id) => post(`/api/vocab/items/${w.id}/media`, { kind: 'sentence', fileId: id }))] : '–'),
      h('td', null, w.img ? h('img', { src: w.img, alt: '', class: 'vm-thumb' }) : null, h('button', { class: 'btn small ghost', type: 'button', onclick: () => img.click() }, '📷'), img));
  });
  modal(t('Voices and pictures'), [
    h('p', { class: 'small muted' }, t('Press 🎙️, say the word clearly (with its article), press ⏹️. Recordings play instead of the device’s voice. A photo replaces the emoji.')),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, h('th', null, t('Word')), h('th', null, t('Recording')), h('th', null, t('Sentence')), h('th', null, t('Picture')))), h('tbody', null, rows))),
    h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'button', onclick: reload }, t('Done')))], { wide: true });
}

async function voices(area) {
  const d = await get('/api/vocab/recordings');
  const topic = query().topic || d.words.topics[0]?.id;
  const sel = h('select', null, d.words.topics.map((x) => h('option', { value: x.id, selected: x.id === topic }, `${x.e} ${x.name}`)));
  sel.addEventListener('change', () => go(`${location.hash.slice(1).split('?')[0]}?v=voices&topic=${sel.value}`));
  const tp = d.words.topics.find((x) => x.id === topic);
  const said = (a, w) => (a ? (/'$/.test(a) ? a + w : a + ' ' + w) : w);
  const row = (text, pic) => {
    const play = h('span', null, playButton(d.recordings[text]));
    const remove = d.recordings[text] ? h('button', { class: 'btn small ghost', type: 'button', title: t('Remove recording'), onclick: async () => { await post('/api/vocab/recordings', { word: text }); play.replaceChildren(playButton(null)); remove.remove(); } }, '✕') : '';
    return h('tr', null, h('th', null, pic || '', ' ', text), h('td', null, play, ' ', recordButton(async (id) => { const r = await post('/api/vocab/recordings', { word: text, fileId: id }); play.replaceChildren(playButton(r.url)); }), ' ', remove));
  };
  area.append(h('p', { class: 'small muted' }, t('Record the built-in words once for the whole school – a teacher, a French-speaking colleague or parent. Recordings play instead of the device’s voice, also on devices with no French voice.')),
    field(t('Topic'), sel),
    tp ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('tbody', null,
      tp.words.map(([a, w, pic]) => row(said(a, w), /^#|^\d/.test(pic) ? '' : pic)),
      (tp.sentences || []).map(([s, pic]) => row(s, pic))))) : null);
}

function checks(area, d, classId, reload) {
  const sources = allSources(d);
  const title = h('input', { value: t('Term check') + ' ' + fmtDate(new Date().toISOString(), { month: 'short', year: 'numeric' }), maxlength: 80 });
  const src = h('select', null, sources.map(([k, l]) => h('option', { value: k }, l)));
  const make = h('button', { class: 'btn primary', type: 'button' }, t('Start this check'));
  make.addEventListener('click', busy(make, async () => { await post('/api/vocab/checks', { classId, title: title.value, list: src.value }); toast(t('Pupils see the check on their “Bonjour, Pip !” home screen.')); reload(); }));
  area.append(h('div', { class: 'card stack' }, h('h2', null, '📋 ', t('New check')),
    h('p', { class: 'small muted' }, t('A check asks each word once (listen and tap the picture), with no help and no second try, so results can be compared fairly. Use the same topic at the start of the year and each term to see progress.')),
    h('div', { class: 'grid two' }, field(t('Title'), title), field(t('Topic or list'), src)), h('div', null, make)),
  d.checks.length ? h('div', { class: 'stack small-gap' }, [...d.checks].reverse().map((c) => {
    const done = d.pupils.filter((p) => p.checks[c.id] !== undefined);
    const avg = done.length ? Math.round(done.reduce((s, p) => s + p.checks[c.id], 0) / done.length) : null;
    return h('div', { class: 'card row between wrap' },
      h('div', null, h('strong', null, '📋 ', c.title), h('div', { class: 'small muted' }, fmtDate(c.at), ' · ', t('{n} words', { n: c.words.length }), ' · ', t('{n} of {m} pupils done', { n: done.length, m: d.pupils.length }), avg !== null ? ' · ' + t('class average {p} %', { p: avg }) : '', c.closed ? ' · ' + t('closed') : '')),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost', type: 'button', onclick: async () => { await post(`/api/vocab/checks/${c.id}/close`, { open: c.closed }); reload(); } }, c.closed ? t('Open again') : t('Close')),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Delete'), onclick: async () => { if (await confirmBox(t('Delete this check and its results?'), { danger: true })) { await api('DELETE', `/api/vocab/checks/${c.id}`); reload(); } } }, '🗑')));
  })) : null);
}

function settings(area, d, classId, reload) {
  const s = d.settings;
  const show = h('select', null, [['auto', t('Normal: words are written in reading and spelling games')], ['always', t('Always show the written word, also under the pictures')], ['never', t('Pictures and sound only (for children who cannot read yet)')]].map(([v, l]) => h('option', { value: v, selected: v === s.showText }, l)));
  const daily = h('select', null, [h('option', { value: '' }, t('No daily words')), ...allSources(d).map(([k, l]) => h('option', { value: k, selected: k === s.dailyList }, l))]);
  const n = h('input', { type: 'number', min: 3, max: 15, value: s.dailyN, class: 'input-narrow' });
  const pickers = Object.fromEntries(SKILLS().map(([k]) => [k, standardsPicker(s.standards[k] ? [s.standards[k]] : [])]));
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save settings'));
  save.addEventListener('click', busy(save, async () => {
    await api('PUT', `/api/vocab/class/${classId}/settings`, { showText: show.value, dailyList: daily.value, dailyN: Number(n.value), standards: Object.fromEntries(Object.entries(pickers).map(([k, p]) => [k, p.value()[0] || ''])) });
    toast(t('Saved.')); reload();
  }));
  area.append(h('div', { class: 'card stack' },
    field(t('Written words'), show),
    h('div', { class: 'grid two' }, field(t('Words for today'), daily, t('Pupils get a “My words for today” button with this many words, the ones due for review first.')), field(t('How many'), n))),
  h('div', { class: 'card stack' }, h('h2', null, '📏 ', t('Curriculum standards for each skill')),
    h('p', { class: 'small muted' }, t('Choose the standard each skill is evidence for. The mark book and report notes then show the results next to it – you still set the level.')),
    SKILLS().map(([k, i, label]) => h('div', { class: 'stack small-gap' }, h('strong', null, i, ' ', label), pickers[k].el))),
  h('div', null, save));
}
