// Photos, drawings, voice and video capture, plus offline drafts.
// Photos are re-drawn on a canvas before upload, which removes location and camera
// data (EXIF) on the device itself.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, toast, upload, post, modal, field } from './core.js';
import { lowData } from './lowdata.js';
import { photoPlan } from './offline-rules.js';

export function pickFile(accept, capture) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, class: 'hidden' });
    if (capture) input.setAttribute('capture', capture);
    input.addEventListener('change', () => { resolve(input.files[0] || null); input.remove(); });
    document.body.appendChild(input);
    input.click();
  });
}

/** A photo as a JPEG, made smaller first. 1.42.0: in low-data mode the usual size is 1024 pixels instead of 1600. */
export async function imageToJpeg(file, maxSide = photoPlan(lowData()).maxSide, quality = photoPlan(lowData()).quality) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', quality));
  } finally { URL.revokeObjectURL(url); }
}

// ---- Drawing pad ----------------------------------------------------------------
// 1.8.0: an optional background picture (a worksheet the pupil works on) and a label tool
// for writing words onto the picture.
const COLOURS = ['#1C1C1C', '#D7263D', '#F4A300', '#FFD34D', '#3FA34D', '#2E86DE', '#8E44AD', '#7E4828', '#FFFFFF'];
export function drawingPad({ background = null } = {}) {
  const canvas = h('canvas', { class: 'draw-canvas', width: 900, height: 640, 'aria-label': background ? t('Worksheet') : t('Drawing area') });
  const g = canvas.getContext('2d');
  let bg = null;
  const paintBackground = () => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
    if (bg) g.drawImage(bg, 0, 0, canvas.width, canvas.height);
  };
  paintBackground();
  const ready = background ? new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      bg = img;
      const w = 1000, ht = Math.round(w * img.naturalHeight / img.naturalWidth);
      canvas.width = w; canvas.height = Math.max(300, Math.min(1500, ht));
      paintBackground(); res(true);
    };
    img.onerror = () => res(false);
    img.src = background;
  }) : Promise.resolve(true);
  let colour = COLOURS[0], size = 8, drawing = false, last = null, labelMode = false;
  const history = [];
  const snapshot = () => { history.push(g.getImageData(0, 0, canvas.width, canvas.height)); if (history.length > 30) history.shift(); };
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) }; };
  const writeLabel = (at) => {
    const input = h('input', { type: 'text', maxlength: 60, autocomplete: 'off', 'aria-label': t('Your label') });
    const ok = h('button', { class: 'btn primary', type: 'button' }, t('Add'));
    const close = modal(t('Write a label'), [field(t('Your label'), input), h('div', { class: 'row end' }, ok)]);
    const done = () => {
      const text = input.value.trim();
      close();
      if (!text) return;
      snapshot();
      const px = Math.round(18 + size * 1.5);
      g.font = `bold ${px}px system-ui, sans-serif`; g.textBaseline = 'middle';
      g.lineWidth = Math.max(3, px / 6); g.strokeStyle = colour === '#FFFFFF' ? '#1C1C1C' : '#FFFFFF';
      g.strokeText(text, at.x, at.y); g.fillStyle = colour; g.fillText(text, at.x, at.y);
    };
    ok.addEventListener('click', done);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done(); } });
    setTimeout(() => input.focus(), 50);
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (labelMode) { writeLabel(pos(e)); return; }
    canvas.setPointerCapture(e.pointerId); snapshot(); drawing = true; last = pos(e); g.beginPath(); g.fillStyle = colour; g.arc(last.x, last.y, size / 2, 0, Math.PI * 2); g.fill();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const p = pos(e);
    g.strokeStyle = colour; g.lineWidth = size * (e.pressure && e.pointerType === 'pen' ? 0.5 + e.pressure : 1);
    g.beginPath(); g.moveTo(last.x, last.y); g.lineTo(p.x, p.y); g.stroke();
    last = p;
  });
  const stop = () => { drawing = false; };
  canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop);
  const swatches = COLOURS.map((c) => {
    const b = h('button', { class: 'swatch' + (c === colour ? ' on' : ''), 'aria-label': t('Colour') + ' ' + c, type: 'button' });
    b.style.background = c;
    b.addEventListener('click', () => { colour = c; swatches.forEach((s) => s.classList.remove('on')); b.classList.add('on'); });
    return b;
  });
  const sizes = [4, 8, 16, 32].map((s) => {
    const b = h('button', { class: 'size-btn' + (s === size ? ' on' : ''), type: 'button', 'aria-label': t('Brush size') + ' ' + s }, h('span', { class: 'dot' }));
    b.firstChild.style.width = b.firstChild.style.height = Math.max(4, s / 1.5) + 'px';
    b.addEventListener('click', () => { size = s; sizes.forEach((x) => x.classList.remove('on')); b.classList.add('on'); });
    return b;
  });
  const labelBtn = h('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': 'false' }, '🔤 ', t('Label'));
  labelBtn.addEventListener('click', () => {
    labelMode = !labelMode;
    labelBtn.classList.toggle('on', labelMode); labelBtn.setAttribute('aria-pressed', String(labelMode));
    canvas.classList.toggle('label-mode', labelMode);
    if (labelMode) toast(t('Tap the picture where your label should go.'));
  });
  const tools = h('div', { class: 'draw-tools' }, swatches, h('span', { class: 'sep' }), sizes, h('span', { class: 'sep' }), labelBtn,
    h('button', { class: 'btn small ghost', type: 'button', onclick: () => { const s = history.pop(); if (s) g.putImageData(s, 0, 0); } }, '↶ ' + t('Undo')),
    h('button', { class: 'btn small ghost', type: 'button', onclick: () => { snapshot(); paintBackground(); } }, '🧽 ' + t('Clear')));
  return {
    el: h('div', { class: 'draw-wrap' + (background ? ' worksheet' : '') }, tools, canvas),
    toBlob: () => new Promise((res) => canvas.toBlob(res, background ? 'image/jpeg' : 'image/png', 0.9)),
    isEmpty: () => history.length === 0,
    ready,
  };
}

// ---- Voice recorder -------------------------------------------------------------
export function audioRecorder({ maxSeconds = 180 } = {}) {
  let rec = null, chunks = [], blob = null, timer = null, started = 0, stream = null;
  const status = h('div', { class: 'rec-status' }, t('Press the red button to record.'));
  const player = h('audio', { controls: true, class: 'hidden' });
  const btn = h('button', { class: 'rec-btn', type: 'button', 'aria-label': t('Record') }, h('span', { class: 'rec-dot' }));
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported?.(m)) || '';
  const stopRec = () => { if (rec && rec.state === 'recording') rec.stop(); };
  btn.addEventListener('click', async () => {
    if (rec && rec.state === 'recording') return stopRec();
    if (!window.MediaRecorder) { status.textContent = t('Recording is not supported on this device.'); return; }
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { status.textContent = t('Please allow the microphone to record.'); return; }
    chunks = []; blob = null;
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      clearInterval(timer);
      stream.getTracks().forEach((tr) => tr.stop());
      blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
      player.src = URL.createObjectURL(blob);
      player.classList.remove('hidden');
      btn.classList.remove('on');
      status.textContent = t('Listen back, or press record to try again.');
    };
    rec.start();
    started = Date.now();
    btn.classList.add('on');
    timer = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      status.textContent = t('Recording… {s} s (press again to stop)', { s });
      if (s >= maxSeconds) stopRec();
    }, 250);
  });
  // hasRecording (1.35.1): `started` is set when a recording begins and stays, so from then on there is a recording or one is being made.
  return { el: h('div', { class: 'recorder' }, btn, status, player), getBlob: () => blob, stop: stopRec, hasRecording: () => started > 0 };
}

// ---- Progress bar ---------------------------------------------------------------
export function progressBar() {
  const bar = h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('div', { class: 'progress-fill' }));
  return { el: bar, set: (f) => { bar.firstChild.style.width = Math.round(f * 100) + '%'; bar.setAttribute('aria-valuenow', Math.round(f * 100)); } };
}

// ---- Offline drafts (IndexedDB): the outbox. Sent by outbox.js; kept until sent or 14 days old. ----
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('nestbox', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('drafts', { keyPath: 'id', autoIncrement: true });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
export async function saveDraft(draft) {
  const db = await idb();
  await new Promise((res, rej) => { const tx = db.transaction('drafts', 'readwrite'); tx.objectStore('drafts').add({ ...draft, savedAt: Date.now() }); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
}
export async function listDrafts() {
  const db = await idb();
  return new Promise((res) => { const r = db.transaction('drafts').objectStore('drafts').getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => res([]); });
}
export async function removeDraft(id) {
  const db = await idb();
  await new Promise((res) => { const tx = db.transaction('drafts', 'readwrite'); tx.objectStore('drafts').delete(id); tx.oncomplete = res; tx.onerror = res; });
}
export async function updateDraft(d) {
  const db = await idb();
  await new Promise((res) => { const tx = db.transaction('drafts', 'readwrite'); tx.objectStore('drafts').put(d); tx.oncomplete = res; tx.onerror = res; });
}
export async function clearDrafts() {
  try { const db = await idb(); await new Promise((res) => { const tx = db.transaction('drafts', 'readwrite'); tx.objectStore('drafts').clear(); tx.oncomplete = res; tx.onerror = res; }); } catch {}
}
