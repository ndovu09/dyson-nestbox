// Pen marks and pinned notes on a picture of a pupil's work (1.0.0).
// The marks are saved as a separate transparent picture laid over the pupil's picture, so
// the pupil's own work never changes. Pins hold a short written note and/or a voice note.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, post, upload, modal, busy, toast, api, confirmBox, guideUrl } from './core.js';
import { audioRecorder } from './media.js';

const PENS = ['#D7263D', '#2E86DE', '#3FA34D', '#F4A300', '#1C1C1C'];
// Positions are set through the DOM (not a style attribute), which the Content Security Policy allows.
const place = (el, p) => { el.style.left = `${p.x * 100}%`; el.style.top = `${p.y * 100}%`; return el; };
// The picture keeps its own proportions (so the pen layer lines up exactly) but is never taller
// than maxH pixels.
function fitWidth(box, img, maxH) {
  const fit = () => { const w = img.naturalWidth || 300, hgt = img.naturalHeight || 150; box.style.maxWidth = Math.round((maxH * w) / hgt) + 'px'; };
  if (img.complete && img.naturalWidth) fit(); else img.addEventListener('load', fit);
}

/** Shows a picture with any teacher marks over it. `marks` = feedback items for this picture. */
export function markedPicture(file, marks) {
  const img = h('img', { src: file.url, alt: '', loading: 'lazy', class: 'post-img' });
  const mine = marks.filter((m) => m.target === file.id);
  if (!mine.length) return img;
  const wrap = h('div', { class: 'marked' }, img);
  fitWidth(wrap, img, 520);
  const notes = h('div', { class: 'pin-notes', 'aria-live': 'polite' });
  for (const m of mine) {
    if (m.overlay) wrap.append(h('img', { src: m.overlay, alt: t('Teacher’s pen marks'), class: 'mark-layer' }));
    for (const p of m.pins) {
      const b = place(h('button', { type: 'button', class: 'pin', 'aria-label': t('Note {n}', { n: p.n }) }, String(p.n)), p);
      b.addEventListener('click', () => {
        notes.replaceChildren(h('div', { class: 'pin-note' }, h('strong', null, p.n, '. '), p.text || '', p.audio ? h('audio', { src: p.audio, controls: true, autoplay: true }) : null));
      });
      wrap.append(b);
    }
  }
  return h('div', { class: 'marked-wrap' }, wrap, notes);
}

/** Opens the mark-up editor for a post. Calls onDone() after saving. */
export function markUp(work, onDone) {
  const images = work.files.filter((f) => f.mime.startsWith('image/') && !f.processing);
  if (!images.length) { toast(t('There is no picture to mark up in this work.'), 'error'); return; }
  const area = h('div', { class: 'stack' });
  const close = modal(t('Mark up the work'), area, { wide: true });
  const choose = () => {
    if (images.length === 1) return editor(images[0]);
    area.replaceChildren(h('p', null, t('Which picture?')), h('div', { class: 'row wrap' }, images.map((f) => h('button', { class: 'thumb-btn', type: 'button', onclick: () => editor(f) }, h('img', { src: f.url, alt: '' })))));
  };
  function editor(file) {
    const img = h('img', { src: file.url, alt: '', class: 'mark-base' });
    const canvas = h('canvas', { class: 'mark-canvas', 'aria-label': t('Drawing area') });
    const stage = h('div', { class: 'mark-stage' }, img, canvas);
    const g = canvas.getContext('2d');
    let pen = PENS[0], size = 6, mode = 'pen', drawing = false, last = null, drawn = false;
    const history = [];
    const pins = [];
    const pinLayer = h('div', { class: 'pin-layer' });
    stage.append(pinLayer);
    fitWidth(stage, img, Math.max(260, Math.round(window.innerHeight * 0.6)));
    img.addEventListener('load', () => {
      // Pictures without a size of their own (some SVG drawings) get a sensible drawing area.
      const w = img.naturalWidth || 1200, hgt = img.naturalHeight || Math.round(1200 * ((img.clientHeight || 600) / (img.clientWidth || 800)));
      // Enough pixels for clean lines on small pictures, but never more than 2000 across.
      const scale = Math.min(2000 / Math.max(w, hgt), Math.max(1, 1400 / Math.max(w, hgt)));
      canvas.width = Math.round(w * scale); canvas.height = Math.round(hgt * scale);
      g.lineCap = 'round'; g.lineJoin = 'round';
    });
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
    canvas.addEventListener('pointerdown', (e) => {
      const p = pos(e);
      if (mode === 'pin') { addPin(p); return; }
      canvas.setPointerCapture(e.pointerId);
      history.push(g.getImageData(0, 0, canvas.width, canvas.height));
      drawing = true; drawn = true; last = p;
      g.fillStyle = pen; g.beginPath(); g.arc(p.x * canvas.width, p.y * canvas.height, (size * canvas.width) / 1000, 0, Math.PI * 2); g.fill();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = pos(e);
      g.strokeStyle = pen; g.lineWidth = (size * 2 * canvas.width) / 1000;
      g.beginPath(); g.moveTo(last.x * canvas.width, last.y * canvas.height); g.lineTo(p.x * canvas.width, p.y * canvas.height); g.stroke();
      last = p;
    });
    const stop = () => { drawing = false; };
    canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop);

    const pinList = h('ol', { class: 'pin-list' });
    const paintPins = () => {
      pinLayer.replaceChildren(...pins.map((p, i) => place(h('span', { class: 'pin' }, String(i + 1)), p)));
      pinList.replaceChildren(...pins.map((p, i) => h('li', null, p.text || (p.rec ? '🎤' : ''), ' ',
        h('button', { class: 'icon-btn tiny', type: 'button', 'aria-label': t('Remove'), onclick: () => { pins.splice(i, 1); paintPins(); } }, '✕'))));
    };
    function addPin(p) {
      const text = h('input', { maxlength: 300, placeholder: t('Short note (optional)') });
      const rec = audioRecorder({ maxSeconds: 60 });
      const ok = h('button', { class: 'btn primary', type: 'button' }, t('Add note'));
      const box = h('div', { class: 'card stack small-gap pin-form' }, h('strong', null, '📍 ', t('Note {n}', { n: pins.length + 1 })), text, rec.el,
        h('div', { class: 'row' }, ok, h('button', { class: 'btn ghost', type: 'button', onclick: () => box.remove() }, t('Cancel'))));
      ok.addEventListener('click', async () => {
        rec.stop(); await new Promise((r) => setTimeout(r, 300));
        const blob = rec.getBlob();
        if (!text.value.trim() && !blob) { toast(t('Write a note or record one.'), 'error'); return; }
        pins.push({ x: p.x, y: p.y, text: text.value.trim(), rec: blob });
        box.remove(); paintPins();
        setMode('pen');
      });
      tools.after(box);
      text.focus();
    }
    const swatches = PENS.map((c) => {
      const b = h('button', { class: 'swatch' + (c === pen ? ' on' : ''), type: 'button', 'aria-label': t('Colour') + ' ' + c });
      b.style.background = c;
      b.addEventListener('click', () => { pen = c; setMode('pen'); swatches.forEach((x) => x.classList.toggle('on', x === b)); });
      return b;
    });
    const pinBtn = h('button', { class: 'btn small ghost', type: 'button' }, '📍 ', t('Add a note'));
    const setMode = (m) => { mode = m; pinBtn.classList.toggle('on', m === 'pin'); stage.classList.toggle('pin-mode', m === 'pin'); };
    pinBtn.addEventListener('click', () => setMode(mode === 'pin' ? 'pen' : 'pin'));
    const tools = h('div', { class: 'draw-tools' }, swatches, h('span', { class: 'sep' }),
      [3, 6, 12].map((s) => { const b = h('button', { class: 'size-btn' + (s === size ? ' on' : ''), type: 'button', 'aria-label': t('Brush size') + ' ' + s }, h('span', { class: 'dot' })); b.firstChild.style.width = b.firstChild.style.height = s + 4 + 'px'; b.addEventListener('click', () => { size = s; setMode('pen'); b.parentNode.querySelectorAll('.size-btn').forEach((x) => x.classList.toggle('on', x === b)); }); return b; }),
      h('span', { class: 'sep' }), pinBtn,
      h('button', { class: 'btn small ghost', type: 'button', onclick: () => { const s = history.pop(); if (s) g.putImageData(s, 0, 0); drawn = history.length > 0; } }, '↶ ', t('Undo')));
    const save = h('button', { class: 'btn primary big', type: 'button' }, t('Save marks'));
    save.addEventListener('click', busy(save, async () => {
      if (!drawn && !pins.length) { toast(t('Draw on the picture or add a note first.'), 'error'); return; }
      let overlayFileId;
      if (drawn) {
        const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
        overlayFileId = (await upload('annotation_image', blob, 'marks.png')).id;
      }
      const outPins = [];
      for (const p of pins) outPins.push({ x: p.x, y: p.y, text: p.text, audioFileId: p.rec ? (await upload('feedback_audio', p.rec, 'note')).id : undefined });
      await post(`/api/posts/${work.id}/annotate`, { targetFileId: file.id, overlayFileId, pins: outPins });
      close(); toast(t('Marks saved. The pupil’s own picture is unchanged.')); onDone?.();
    }));
    area.replaceChildren(
      h('p', { class: 'small muted' }, t('Draw with the pen, or tap “Add a note” and then the picture to pin a written or spoken note. The pupil’s picture itself is never changed.'), ' ',
        h('a', { href: guideUrl('guides/teacher.md#pen-marks-and-notes-on-work'), target: '_blank', rel: 'noopener', class: 'how-link' }, 'ⓘ ', t('How this works'))),
      tools, stage, pinList, save);
  }
  choose();
}

/** One line in the feedback list for a marked-up picture. */
export function markFeedback(f, { canDelete, onChange } = {}) {
  return h('div', { class: 'stack small-gap' },
    h('p', null, '✏️ ', f.pins.length > 1 ? t('Marks and {n} notes on the picture', { n: f.pins.length }) : f.pins.length ? t('Marks and a note on the picture') : t('Marks on the picture')),
    f.pins.length ? h('ul', { class: 'pin-list plain' }, f.pins.map((p) => h('li', null, h('span', { class: 'pin-num' }, String(p.n)), ' ', p.text || '', p.audio ? h('audio', { src: p.audio, controls: true, preload: 'none' }) : null))) : null,
    canDelete ? h('button', { class: 'linklike small danger-text', type: 'button', onclick: async () => {
      if (await confirmBox(t('Remove these marks?'), { danger: true, ok: t('Remove') })) { await api('DELETE', `/api/feedback/${f.id}`); onChange?.(); }
    } }, '🗑 ', t('Remove marks')) : null);
}
