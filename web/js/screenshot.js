// A screenshot for a problem report (1.29.1): take a picture of the page (or add one taken with the device), then
// circle or draw on what is wrong and black out anything private. Everything happens in the browser; only the
// finished picture is sent, as a new JPEG (so it carries no metadata), and only if the person adds it.
//
// Two ways to get the picture:
//  - "Take a picture of this page" uses the browser's screen sharing for this one tab (getDisplayMedia). It asks the
//    person first, takes one frame and stops at once. Computers only: phones, tablets and the Android app cannot.
//  - "Add a screenshot" takes a picture made with the device's own screenshot buttons (works everywhere).
// DEBUGGING: if "Take a picture" does nothing, the browser refused screen sharing (permissions, or an iframe);
// the file button always works.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, toast } from './core.js';

const MAX_SIDE = 1600; // long side of the picture that is sent
const RED = '#e00000';

/** One frame of this tab, through the browser's screen sharing (asks the person first). */
async function captureTab(beforeShot, afterShot) {
  let stream;
  beforeShot();
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'browser' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.srcObject = stream;
    await v.play();
    await new Promise((r) => setTimeout(r, 500)); // let the browser's sharing prompt fade from the page
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    return c;
  } finally {
    stream?.getTracks().forEach((tr) => tr.stop());
    afterShot();
  }
}

/** A picture scaled so its long side is at most MAX_SIDE. */
function scaled(src, w, hgt) {
  const k = Math.min(1, MAX_SIDE / Math.max(w, hgt));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(hgt * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/**
 * The screenshot part of the report form. Returns { el, blob() – the finished JPEG or null, ready() – false while a
 * screenshot is added but the person has not confirmed nothing private is visible }.
 * `dialog` is the report's <dialog>, closed for a moment while the page is captured.
 */
export function screenshotPart(dialog) {
  let base = null; // the picture, scaled
  const marks = []; // { tool: 'circle' | 'pen' | 'hide', pts: [[x, y], …] }
  let tool = 'circle';
  const canvas = h('canvas', { class: 'shot-canvas', 'aria-label': t('Your screenshot. Draw on it to show what is wrong.') });
  const privacy = h('input', { type: 'checkbox' });
  const toolBtns = [['circle', '⭕ ' + t('Circle')], ['pen', '✏️ ' + t('Draw')], ['hide', '⬛ ' + t('Hide')]].map(([k, label]) => {
    const b = h('button', { class: 'btn small ghost' + (k === tool ? ' on' : ''), type: 'button', 'aria-pressed': String(k === tool) }, label);
    b.addEventListener('click', () => { tool = k; toolBtns.forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); });
    return b;
  });
  const undo = h('button', { class: 'btn small ghost', type: 'button' }, '↩ ', t('Undo'));
  undo.addEventListener('click', () => { marks.pop(); draw(); });
  const drop = h('button', { class: 'btn small ghost', type: 'button' }, '🗑 ', t('Remove the screenshot'));
  drop.addEventListener('click', () => { base = null; marks.length = 0; privacy.checked = false; show(); });
  const editor = h('div', { class: 'stack small-gap hidden' },
    h('div', { class: 'row wrap' }, toolBtns, undo, drop),
    h('p', { class: 'small muted' }, t('Circle or draw on what is wrong. Use ⬛ Hide to black out names, photos or anything private.')),
    canvas,
    h('label', { class: 'row small' }, privacy, ' ', t('No child’s name, photo or work, and nothing else private, can be seen (or I have hidden it).')));

  const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', class: 'hidden' });
  const add = h('button', { class: 'btn small ghost', type: 'button' }, '🖼 ', t('Add a screenshot'));
  add.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    try { const bmp = await createImageBitmap(f); use(scaled(bmp, bmp.width, bmp.height)); bmp.close?.(); } catch { toast(t('This picture could not be opened.'), 'error'); }
  });
  const canCapture = !!navigator.mediaDevices?.getDisplayMedia && !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const take = h('button', { class: 'btn small ghost', type: 'button' }, '📸 ', t('Take a picture of this page'));
  take.addEventListener('click', async () => {
    try {
      const c = await captureTab(() => dialog?.close(), () => { if (dialog && !dialog.open) dialog.showModal(); });
      use(scaled(c, c.width, c.height));
    } catch { toast(t('No picture was taken. You can add a screenshot made with your device instead.')); }
  });
  const starter = h('div', { class: 'stack small-gap' },
    h('div', { class: 'row wrap' }, canCapture ? take : null, add, file),
    h('p', { class: 'small muted' }, canCapture ? t('“Take a picture” asks your browser to share this tab once; choose this tab and press Share.') : t('Take a screenshot with your device’s buttons first, then add it here.')));

  function use(c) { base = c; marks.length = 0; privacy.checked = false; show(); }
  function show() {
    starter.classList.toggle('hidden', !!base);
    editor.classList.toggle('hidden', !base);
    if (base) { canvas.width = base.width; canvas.height = base.height; draw(); }
  }
  function draw() {
    if (!base) return;
    const g = canvas.getContext('2d');
    g.drawImage(base, 0, 0);
    const lw = Math.max(4, canvas.width / 300);
    for (const m of marks) {
      const [a, b] = [m.pts[0], m.pts.at(-1)];
      if (m.tool === 'hide') { g.fillStyle = '#000'; g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); continue; }
      g.strokeStyle = RED; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      if (m.tool === 'circle') g.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(2, Math.abs(b[0] - a[0]) / 2), Math.max(2, Math.abs(b[1] - a[1]) / 2), 0, 0, Math.PI * 2);
      else m.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  }
  // Drawing with a mouse, a finger or a pen
  const at = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * (canvas.width / r.width), (e.clientY - r.top) * (canvas.height / r.height)]; };
  let current = null;
  canvas.addEventListener('pointerdown', (e) => { if (!base) return; canvas.setPointerCapture(e.pointerId); current = { tool, pts: [at(e)] }; marks.push(current); });
  canvas.addEventListener('pointermove', (e) => { if (!current) return; if (current.tool === 'pen') current.pts.push(at(e)); else current.pts[1] = at(e); draw(); });
  const end = () => { if (current && current.pts.length < 2) marks.pop(); current = null; draw(); };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  const el = h('div', { class: 'stack small-gap shot-part' }, h('strong', null, t('Screenshot (optional)')), starter, editor);
  return {
    el,
    ready: () => !base || privacy.checked,
    blob: () => (base ? new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85)) : Promise.resolve(null)),
  };
}
