// Reading aloud log (1.0.0): pupils record themselves reading a passage; the teacher listens,
// taps the words that were read wrongly and checks the time. Words read correctly per minute
// are worked out from that. No speech recognition and no automatic scoring.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, go, toast, field, busy, modal, confirmBox, fmtDate, fmtTime, upload, query, state, schoolLangs, langName } from '../core.js';
import { howLink } from './common.js';

const LANG_NAMES = () => ({ ...schoolLangs(), other: t('Other language') }); // 1.44.0: the school's content languages
const wordsOf = (text) => String(text || '').split(/\s+/).filter(Boolean);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// ---- Pupils ------------------------------------------------------------------------------
export async function pupilList(main) {
  const { passages } = await get('/api/reading');
  main.append(h('h1', null, '📖 ', t('Reading aloud')));
  if (!passages.length) return main.append(h('div', { class: 'empty big-text' }, t('Nothing to read yet.')));
  main.append(h('div', { class: 'stack' }, passages.map((p) => {
    const last = p.attempts.at(-1);
    const status = !last ? ['📖', t('Read it')] : last.reviewed ? ['✅', t('Your teacher listened')] : ['⏳', t('Waiting for your teacher')];
    return h('a', { class: 'card task-card', href: `#/reading/${p.id}` }, h('span', { class: 'task-icon' }, status[0]),
      h('div', { class: 'grow' }, h('strong', { class: 'big-text' }, p.title), h('div', { class: 'small muted' }, status[1])));
  })));
}

export async function pupilRead(main, { id }) {
  const d = await get(`/api/reading/${id}`);
  const p = d.passage;
  const left = d.maxAttempts - d.attempts.length;
  const rec = recorder();
  const send = h('button', { class: 'btn primary big hidden', type: 'button' }, '📤 ', t('Send to my teacher'));
  rec.onReady = () => send.classList.remove('hidden');
  send.addEventListener('click', busy(send, async () => {
    const r = rec.result();
    if (!r) return;
    const up = await upload('reading_audio', r.blob, 'reading');
    await post(`/api/reading/${id}/attempts`, { audioFileId: up.id, seconds: r.seconds });
    toast(t('Sent! Your teacher will listen soon.'));
    go(`/reading/${id}?t=${Date.now()}`);
  }));
  main.append(h('a', { class: 'btn ghost', href: '#/reading' }, '← ', t('Reading aloud')),
    h('h1', null, p.title),
    h('div', { class: 'card' }, h('p', { class: 'reading-text', lang: p.lang }, p.body)),
    state.me?.consent && !state.me.consent.voice ? h('p', { class: 'notice' }, '🎤 ', t('Recordings are not switched on for you. Ask your teacher.'))
    : left > 0 ? h('div', { class: 'card stack center' }, h('p', { class: 'big-text' }, t('Press the red button, read the text out loud, then press it again.')), rec.el, send)
      : h('p', { class: 'notice' }, t('You have read this text {n} times. Well done!', { n: d.attempts.length })),
    d.attempts.length ? h('div', { class: 'stack' }, h('h2', null, t('My readings')), d.attempts.map((a) => h('div', { class: 'card stack small-gap' },
      h('div', { class: 'small muted' }, fmtTime(a.at), ' · ', a.reviewed ? '✅ ' + t('Your teacher listened') : '⏳ ' + t('Waiting for your teacher')),
      a.audio ? h('audio', { src: a.audio, controls: true, preload: 'none' }) : null,
      a.note ? h('p', null, '💬 ', a.note) : null,
      a.reviewed ? null : h('button', { class: 'linklike small', type: 'button', onclick: async () => { if (await confirmBox(t('Delete this reading?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/reading/attempts/${a.id}`); go(`/reading/${id}?t=${Date.now()}`); } } }, '🗑 ', t('Delete'))))) : null);
}

// A recorder that also measures how long the reading took.
function recorder() {
  let rec = null, stream = null, chunks = [], started = 0, seconds = 0, blob = null, iv = null;
  const clock = h('div', { class: 'big-text rec-clock', 'aria-live': 'off' }, '0:00');
  const btn = h('button', { class: 'rec-btn big', type: 'button', 'aria-label': t('Record') }, h('span', { class: 'rec-dot' }));
  const player = h('audio', { controls: true, class: 'hidden' });
  const out = { el: h('div', { class: 'stack center' }, btn, clock, player), onReady: null, result: () => (blob ? { blob, seconds } : null) };
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported?.(m)) || '';
  btn.addEventListener('click', async () => {
    if (rec && rec.state === 'recording') { rec.stop(); return; }
    if (!window.MediaRecorder) { clock.textContent = t('Recording is not supported on this device.'); return; }
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { clock.textContent = t('Please allow the microphone to record.'); return; }
    chunks = []; blob = null;
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      clearInterval(iv);
      seconds = Math.round((Date.now() - started) / 100) / 10;
      stream.getTracks().forEach((x) => x.stop());
      blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
      player.src = URL.createObjectURL(blob); player.classList.remove('hidden');
      btn.classList.remove('on');
      clock.textContent = mmss(seconds);
      out.onReady?.();
    };
    rec.start();
    started = Date.now();
    btn.classList.add('on');
    iv = setInterval(() => { const s = (Date.now() - started) / 1000; clock.textContent = mmss(s); if (s > 600) rec.stop(); }, 250);
  });
  return out;
}

// ---- Teachers ----------------------------------------------------------------------------
export async function readingTab(body, classId) {
  const { passages } = await get(`/api/reading?classId=${classId}`);
  body.append(h('div', { class: 'row between wrap' }, h('p', { class: 'small muted' }, t('Pupils record themselves reading. You listen and tap the words they read wrongly – nothing is marked automatically.'), ' ', howLink('guides/teacher.md#reading-aloud-log')),
    h('button', { class: 'btn primary', type: 'button', onclick: () => passageDialog(classId) }, '＋ ', t('New text to read'))));
  if (!passages.length) return body.append(h('div', { class: 'empty' }, t('No texts yet.')));
  body.append(passages.map((p) => h('div', { class: 'card row between wrap' },
    h('div', null, h('strong', null, p.title), h('div', { class: 'small muted' }, LANG_NAMES()[p.lang] || langName(p.lang), ' · ', t('{n} words', { n: p.words }), ' · ', t('{n} readings', { n: p.attempts }))),
    h('div', { class: 'row' }, p.toReview ? h('span', { class: 'badge' }, p.toReview) : null,
      h('a', { class: 'btn ghost small', href: `#/reading-review/${p.id}?class=${classId}` }, '🎧 ', t('Listen and mark')),
      h('button', { class: 'btn ghost small', type: 'button', onclick: () => passageDialog(classId, p) }, t('Edit')),
      h('button', { class: 'btn ghost small', type: 'button', 'aria-label': t('Delete'), onclick: async () => { if (await confirmBox(t('Delete this text and all recordings of it?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/reading/${p.id}`); go(`/class/${classId}/reading?t=${Date.now()}`); } } }, '🗑')))));
}

function passageDialog(classId, p = null) {
  const title = h('input', { maxlength: 200, required: true, value: p?.title || '' });
  const lang = h('select', null, Object.entries(LANG_NAMES()).map(([k, n]) => h('option', { value: k, selected: (p?.lang || Object.keys(schoolLangs())[0]) === k }, n)));
  const text = h('textarea', { rows: 10, maxlength: 4000, value: p?.body || '' });
  const count = h('span', { class: 'small muted' });
  const upd = () => { count.textContent = t('{n} words', { n: wordsOf(text.value).length }); };
  text.addEventListener('input', upd); upd();
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  const close = modal(p ? t('Edit text') : t('New text to read'), [field(t('Title'), title), field(t('Language'), lang), field(t('Text'), text, t('Type or paste a short text. Only use texts you are allowed to copy.')), count, save]);
  save.addEventListener('click', busy(save, async () => {
    const b = { classId: Number(classId), title: title.value, lang: lang.value, body: text.value };
    if (p) await api('PUT', `/api/reading/${p.id}`, b); else await post('/api/reading', b);
    close(); go(`/class/${classId}/reading?t=${Date.now()}`);
  }));
}

export async function review(main, { id }) {
  const classId = query().class;
  const d = await get(`/api/reading/${id}`);
  const words = wordsOf(d.passage.body);
  main.append(h('a', { class: 'btn ghost', href: `#/class/${classId}/reading` }, '← ', t('Reading aloud')),
    h('h1', null, '🎧 ', d.passage.title),
    h('p', { class: 'small muted' }, t('{n} words', { n: words.length }), ' · ', t('Tap each word the pupil read wrongly, check the time, then save.')));
  if (!d.attempts.length) return main.append(h('div', { class: 'empty' }, t('No readings yet.')));
  main.append(h('div', { class: 'stack' }, d.attempts.map((a) => reviewCard(a, words, classId, id))));
}

function reviewCard(a, words, classId, passageId) {
  const wrong = new Set(a.errors || []);
  const secs = h('input', { type: 'number', min: 1, max: 1800, step: 0.1, value: a.seconds ?? '', class: 'narrow-input', 'aria-label': t('Seconds') });
  const note = h('input', { maxlength: 500, value: a.note || '', placeholder: t('Note for the pupil (optional)'), 'aria-label': t('Note for the pupil (optional)') });
  const result = h('strong', { class: 'wcpm' });
  const calc = () => {
    const s = Number(secs.value);
    result.textContent = s > 0 ? t('{n} words read correctly a minute', { n: Math.round(((words.length - wrong.size) / (s / 60)) * 10) / 10 }) : '';
  };
  const grid = h('p', { class: 'word-grid' }, words.map((w, i) => {
    const b = h('button', { type: 'button', class: 'word' + (wrong.has(i) ? ' wrong' : ''), 'aria-pressed': String(wrong.has(i)) }, w);
    b.addEventListener('click', () => { if (wrong.has(i)) wrong.delete(i); else wrong.add(i); b.classList.toggle('wrong'); b.setAttribute('aria-pressed', String(wrong.has(i))); calc(); });
    return b;
  }));
  secs.addEventListener('input', calc); calc();
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  save.addEventListener('click', busy(save, async () => {
    const r = await api('PUT', `/api/reading/attempts/${a.id}`, { errors: [...wrong], seconds: Number(secs.value) || undefined, note: note.value });
    toast(t('Saved: {n} words a minute.', { n: r.wcpm ?? '–' }));
    go(`/reading-review/${passageId}?class=${classId}&t=${Date.now()}`);
  }));
  return h('details', { class: 'card', open: !a.reviewed || null },
    h('summary', null, a.avatar, ' ', h('strong', null, a.pupil), ' · ', fmtTime(a.at), ' · ', a.reviewed ? `✅ ${a.wcpm ?? '–'} ${t('words a minute')}, ${t('{n} wrong', { n: (a.errors || []).length })}` : '⏳ ' + t('To listen to')),
    h('div', { class: 'stack small-gap' },
      a.audio ? h('audio', { src: a.audio, controls: true, preload: 'metadata' }) : null,
      grid,
      h('div', { class: 'row wrap' }, h('label', { class: 'row' }, t('Time'), ' ', secs, ' ', t('seconds')), result),
      note,
      h('div', { class: 'row between' }, save,
        h('button', { class: 'linklike small danger-text', type: 'button', onclick: async () => { if (await confirmBox(t('Delete this reading?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/reading/attempts/${a.id}`); go(`/reading-review/${passageId}?class=${classId}&t=${Date.now()}`); } } }, '🗑 ', t('Delete')))));
}

/** A small line chart of words read correctly per minute over time (teachers' views). */
export function readingChart(series) {
  const pts = series.filter((s) => s.wcpm !== null && s.wcpm !== undefined);
  if (!pts.length) return h('p', { class: 'muted' }, t('No readings marked yet.'));
  const W = 560, H = 200, L = 40, B = 28, T = 12, R = 34;
  const max = Math.max(20, ...pts.map((p) => p.wcpm)) * 1.1;
  const x = (i) => L + (pts.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (pts.length - 1));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const ns = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, text) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'reading-chart', role: 'img', 'aria-label': t('Words read correctly a minute, over time') });
  for (const v of [0, Math.round(max / 2), Math.round(max)]) {
    svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }), el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }, String(v)));
  }
  svg.append(el('polyline', { points: pts.map((p, i) => `${x(i)},${y(p.wcpm)}`).join(' '), class: 'line' }));
  pts.forEach((p, i) => {
    const c = el('circle', { cx: x(i), cy: y(p.wcpm), r: 5, class: 'dot' });
    c.append(el('title', {}, `${p.title} · ${fmtDate(p.at)} · ${p.wcpm}`));
    svg.append(c, el('text', { x: x(i), y: H - 8, 'text-anchor': 'middle', class: 'axis' }, fmtDate(p.at, { day: 'numeric', month: 'short' })));
  });
  const table = h('table', { class: 'sr-only' }, h('tbody', null, pts.map((p) => h('tr', null, h('td', null, fmtDate(p.at)), h('td', null, p.title), h('td', null, String(p.wcpm))))));
  return h('figure', { class: 'chart-wrap' }, svg, table, h('figcaption', { class: 'small muted' }, t('Words read correctly a minute, as marked by the teacher.')));
}
