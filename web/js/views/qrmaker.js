// The QR code maker (1.41.0): links, Wi-Fi, contact cards and e-mail as QR codes; many codes at once from a list (one
// per room, per pupil, per piece of equipment); and printing on A4 sticker sheets or a thermal label printer.
// Everything is made on this device: nothing typed here is sent anywhere, and no outside service is used. The
// rules (what goes into each kind of code, sheet sizes, checks) are in ../qrcontent.js, the encoder in ../qr.js.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, go, toast, field, busy, state, featureOn } from '../core.js';
import { howLink } from './common.js';
import { qrEncode, qrSvg, qrSvgString, maxBytes, byteLength } from '../qr.js';
import { wifiText, vcardText, mailtoText, linkFix, parseList, LIST_MAX, colourProblems, thermalPlan, SHEETS, cleanSheet, sheetPages, labelLayout } from '../qrcontent.js';

const QUIET = 4;
const save = (blob, name) => { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
const fileName = (text, ext) => 'qr-' + (String(text).replace(/^https?:\/\//, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'code') + '.' + ext;

/** The code drawn on a canvas with each module a whole number of pixels, so that every edge is sharp. */
function drawCode(q, px, { dark = '#000000', light = '#ffffff', logo = null, logoShare = 0.2 } = {}) {
  const total = q.size + 2 * QUIET;
  const dot = Math.max(1, Math.floor(px / total));
  const c = document.createElement('canvas');
  c.width = c.height = dot * total;
  const ctx = c.getContext('2d');
  ctx.fillStyle = light; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = dark;
  for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.modules[y][x]) ctx.fillRect((x + QUIET) * dot, (y + QUIET) * dot, dot, dot);
  if (logo) {
    const side = Math.round(c.width * logoShare), at = Math.round((c.width - side) / 2), pad = Math.round(dot * 1.2);
    ctx.fillStyle = light; ctx.fillRect(at - pad, at - pad, side + 2 * pad, side + 2 * pad);
    ctx.drawImage(logo.img, at, at, side, side);
  }
  return c;
}
const toBlob = (canvas) => new Promise((res) => canvas.toBlob(res, 'image/png'));

// A PNG with its printing size written in (the pHYs chunk), so that a thermal label prints at its true width.
const CRC = (() => { const tb = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; tb[n] = c >>> 0; } return tb; })();
const crc32 = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
async function withDpi(blob, dpi) {
  const src = new Uint8Array(await blob.arrayBuffer());
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21);
  const v = new DataView(chunk.buffer);
  v.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); chunk[16] = 1;
  v.setUint32(17, crc32(chunk.subarray(4, 17)));
  const out = new Uint8Array(src.length + 21);
  out.set(src.subarray(0, 33)); out.set(chunk, 33); out.set(src.subarray(33), 54); // straight after the header chunk
  return new Blob([out], { type: 'image/png' });
}

/** A logo from the device, drawn afresh at a small size: nothing of the original file (place, camera, date) is kept. */
function readLogo(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const side = 256, c = document.createElement('canvas');
      c.width = c.height = side;
      const scale = Math.min(side / img.naturalWidth, side / img.naturalHeight);
      const w = img.naturalWidth * scale, hh = img.naturalHeight * scale;
      c.getContext('2d').drawImage(img, (side - w) / 2, (side - hh) / 2, w, hh);
      URL.revokeObjectURL(url);
      const clean = new Image();
      clean.onload = () => res({ img: clean, data: clean.src });
      clean.src = c.toDataURL('image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    img.src = url;
  });
}

// ---- Printing a sheet of stickers -------------------------------------------------------------------------------------------
/** Prints `items` ({ label, content }) on the sheet. Only the sheet is printed, at the paper's true size. */
function printSheet(sheet, items, opt) {
  document.querySelector('.qr-sheet-pages')?.remove();
  const box = h('div', { class: 'qr-sheet-pages', 'aria-hidden': 'true' });
  const mm = (el, props) => { for (const [k, v] of Object.entries(props)) el.style.setProperty(k, `${v}mm`); return el; };
  for (const cells of sheetPages(sheet, items.length, opt)) {
    const page = h('div', { class: 'qr-page' });
    for (const c of cells) {
      const it = items[c.n];
      const L = labelLayout(c.w, c.h, !opt.testOnly && !!it.label);
      const cell = mm(h('div', { class: 'qr-cell' + (L.side ? ' side' : '') + (sheet.outline || opt.outline || opt.testOnly ? ' outline' : '') }), { left: c.x, top: c.y, width: c.w, height: c.h, padding: L.pad });
      if (!opt.testOnly) {
        const svg = qrSvg(it.q, { dark: opt.dark, light: opt.light });
        svg.removeAttribute('width'); svg.removeAttribute('height');
        cell.append(mm(h('div', { class: 'qr-cell-code' }, svg), { width: L.code, height: L.code }));
        if (it.label) { const txt = h('div', { class: 'qr-cell-text' }, it.label); txt.style.setProperty('font-size', `${Math.max(6, Math.min(13, c.h * 0.19)).toFixed(1)}pt`); cell.append(txt); }
      }
      page.append(cell);
    }
    box.append(page);
  }
  document.body.append(box);
  document.body.classList.add('print-qr-sheet');
  // The paper's own size and no margins, only while the sheet prints. The rule is added to the app's stylesheet
  // through the browser's own interface: the site's security policy refuses style text written into the page.
  const css = [...document.styleSheets].find((x) => { try { return x.href && new URL(x.href).origin === location.origin && x.cssRules; } catch { return false; } });
  let at = -1;
  try { if (css) at = css.insertRule('@page { size: A4; margin: 0; }', css.cssRules.length); } catch { /* the printer's own margins are used */ }
  let over = false;
  const done = () => { if (over) return; over = true; document.body.classList.remove('print-qr-sheet'); box.remove(); try { if (at >= 0) css.deleteRule(at); } catch { /* already gone */ } window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 60000); // browsers that never say the printing is over
}

const SHEET_NAME = () => ({
  21: t('21 per sheet · 63.5 × 38.1 mm'), 24: t('24 per sheet · 63.5 × 33.9 mm'), 14: t('14 per sheet · 99.1 × 38.1 mm'), 8: t('8 per sheet · 99.1 × 67.7 mm'),
  65: t('65 per sheet · 38.1 × 21.2 mm'), cut: t('Plain paper to cut out · 12 per sheet · 60 × 60 mm'), custom: t('My own sheet…'),
});

export async function qrMaker(main) {
  if (!featureOn('qr')) return go('/');
  const S = { tab: 'link', ecl: 'auto', dark: '#000000', light: '#ffffff', logo: null, logoShare: 0.2, q: null, text: '', sheetId: '21', custom: { cols: 3, rows: 7, w: 63.5, h: 38.1, left: 7.2, top: 15.15, gapX: 2.55, gapY: 0 }, startAt: 1, nudgeX: 0, nudgeY: 0, outline: false, copies: 21, caption: '' };
  const F = { link: '', ssid: '', pass: '', sec: 'WPA', hidden: false, first: '', last: '', org: '', title: '', phone: '', email: '', url: '', to: '', subject: '', body: '', list: '', pattern: '{label}' };
  const text = () => (S.tab === 'link' ? F.link.trim() : S.tab === 'wifi' ? wifiText({ ssid: F.ssid, password: F.pass, security: F.sec, hidden: F.hidden })
    : S.tab === 'contact' ? vcardText(F) : S.tab === 'email' ? mailtoText({ to: F.to, subject: F.subject, body: F.body }) : '');
  const level = () => (S.ecl === 'auto' ? (S.logo ? 'H' : 'M') : S.ecl);
  const bind = (key, el, obj = F) => { el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', () => { obj[key] = el.type === 'checkbox' ? el.checked : el.value; render(); }); return el; };
  const inp = (key, attrs = {}, obj = F) => bind(key, h('input', { value: obj[key], maxlength: 300, ...attrs }), obj);

  const preview = h('div', { class: 'qr-preview', 'aria-live': 'polite' });
  const info = h('p', { class: 'small muted' });
  const warns = h('div', { class: 'stack small-gap', role: 'status' });
  const checkLine = h('p', { class: 'small' });
  const form = h('div', { class: 'stack' });
  const outputs = h('div', { class: 'stack' });
  let checkToken = 0;

  /** Where the browser can read codes itself, the finished picture is read back and compared with what was typed. */
  async function selfCheck(q, txt) {
    const my = ++checkToken;
    checkLine.textContent = '';
    if (!('BarcodeDetector' in window) || S.tab === 'many') return;
    try {
      const det = new window.BarcodeDetector({ formats: ['qr_code'] });
      const found = await det.detect(drawCode(q, 600, { dark: S.dark, light: S.light, logo: S.logo, logoShare: S.logoShare }));
      if (my !== checkToken) return;
      const ok = found.some((f) => f.rawValue === txt);
      checkLine.className = 'small ' + (ok ? 'ok-text' : 'warn');
      checkLine.textContent = ok ? t('✓ Checked on this device: the code scans correctly.') : t('⚠ This device could not read the code back. Try more contrast or a smaller logo, and test it with a phone before printing many.');
    } catch { /* this browser cannot check: say nothing */ }
  }

  function encodeNow(txt) {
    const ecl = level();
    try { return qrEncode(txt, { ecl }); } catch { return null; }
  }
  function render() {
    warns.replaceChildren();
    const warn = (msg, fix) => warns.append(h('p', { class: 'notice' }, msg, fix ? [' ', fix] : null));
    for (const p of colourProblems(S.dark, S.light)) warn(p === 'inverted' ? t('The code is lighter than its background. Many scanners cannot read inverted codes.') : t('Low contrast — some phones may not read this code. Use a darker code colour or a lighter background.'));
    if (S.logo && S.ecl === 'auto') warns.append(h('p', { class: 'small muted' }, t('Logo added: error correction set to H so the code still scans.')));
    if (S.logo && !['auto', 'H'].includes(S.ecl)) warn(t('A logo covers part of the code. Use error correction H (or Auto).'));
    if (S.tab === 'many') return renderMany();
    const txt = text();
    S.text = txt;
    if (S.tab === 'link' && linkFix(txt)) {
      const fix = h('button', { class: 'btn ghost small', type: 'button' }, t('Add https://'));
      fix.addEventListener('click', () => { F.link = linkFix(txt); paintForm(); render(); });
      warn(t('Phones only open this as a link if it starts with https://.'), fix);
    }
    if (!txt) { S.q = null; preview.replaceChildren(h('p', { class: 'muted' }, t('Type something to create your QR code.'))); info.textContent = ''; checkLine.textContent = ''; outputs.hidden = true; return; }
    const q = encodeNow(txt);
    S.q = q;
    if (!q) {
      preview.replaceChildren();
      warn(t('Too much content for one QR code ({len} bytes; the maximum is {max} at this error correction level). Please shorten it.', { len: byteLength(txt), max: maxBytes(level()) }));
      info.textContent = ''; outputs.hidden = true; return;
    }
    outputs.hidden = false;
    const svg = qrSvg(q, { size: 260, label: t('QR code preview'), dark: S.dark, light: S.light });
    if (S.logo) {
      const n = q.size + 2 * QUIET, side = n * S.logoShare, at = (n - side) / 2, ns = 'http://www.w3.org/2000/svg';
      const back = document.createElementNS(ns, 'rect');
      for (const [k, v] of Object.entries({ x: at - 0.6, y: at - 0.6, width: side + 1.2, height: side + 1.2, fill: S.light })) back.setAttribute(k, v);
      const im = document.createElementNS(ns, 'image');
      for (const [k, v] of Object.entries({ x: at, y: at, width: side, height: side, href: S.logo.data })) im.setAttribute(k, v);
      svg.append(back, im);
    }
    preview.replaceChildren(svg);
    info.textContent = t('Version {v} · {n}×{n} modules · error correction {ec} · {used} of {cap} bytes', { v: q.version, n: q.size, ec: q.ecl, used: q.bytes, cap: q.capacity });
    paintThermal();
    selfCheck(q, txt);
  }

  // ---- the forms ---------------------------------------------------------------------------------------------------------------
  const many = h('div', { class: 'stack' });
  function renderMany() {
    const r = parseList(F.list, F.pattern);
    const ecl = level();
    const items = []; const bad = [];
    for (const it of r.items) { try { items.push({ ...it, q: qrEncode(it.content, { ecl }) }); } catch { bad.push(it.label); } }
    S.items = items;
    preview.replaceChildren(...(items.length ? items.slice(0, 6).map((it) => h('figure', { class: 'qr-mini' }, qrSvg(it.q, { size: 84, label: it.label, dark: S.dark, light: S.light }), h('figcaption', null, it.label)))
      : [h('p', { class: 'muted' }, t('Type or paste a list to make one code for each line.'))]));
    info.textContent = items.length ? t('{n} codes. The first six are shown.', { n: items.length }) : '';
    if (r.tooMany) warns.append(h('p', { class: 'notice' }, t('Only the first {max} lines are used; {n} more were left out.', { max: LIST_MAX, n: r.tooMany })));
    if (bad.length) warns.append(h('p', { class: 'notice' }, t('{n} lines are too long for a QR code and were left out: {list}', { n: bad.length, list: bad.slice(0, 5).join(', ') })));
    checkLine.textContent = '';
    outputs.hidden = !items.length;
    paintOutputs();
  }
  function paintForm() {
    const pw = inp('pass', { type: 'password', autocomplete: 'off' });
    const show = h('button', { class: 'btn ghost small', type: 'button' }, t('Show'));
    show.addEventListener('click', () => { pw.type = pw.type === 'password' ? 'text' : 'password'; show.textContent = pw.type === 'password' ? t('Show') : t('Hide'); });
    const sec = bind('sec', h('select', null, [['WPA', 'WPA / WPA2 / WPA3'], ['WEP', t('WEP (outdated)')], ['nopass', t('None (open network)')]].map(([v, l]) => h('option', { value: v, selected: F.sec === v }, l))));
    sec.addEventListener('change', paintForm);
    const forms = {
      link: () => [field(t('Website address or text'), bind('link', h('textarea', { rows: 3, maxlength: 2900 }, F.link)), t('A web address, a sentence, a room name: whatever a phone should show when it scans the code.'))],
      wifi: () => [field(t('Network name (SSID)'), inp('ssid', { maxlength: 64, autocomplete: 'off' })), field(t('Encryption'), sec),
        F.sec === 'nopass' ? '' : h('div', { class: 'row wrap end-items' }, field(t('Password'), pw), show),
        h('label', { class: 'check' }, bind('hidden', h('input', { type: 'checkbox', checked: F.hidden })), ' ', t('Hidden network')),
        h('p', { class: 'small muted' }, t('Anyone who scans this code joins the network. Use it for a guest network, not for the network your staff computers are on.'))],
      contact: () => [h('div', { class: 'row wrap' }, field(t('First name'), inp('first')), field(t('Last name'), inp('last'))), field(t('Organisation'), inp('org')), field(t('Job title'), inp('title')),
        field(t('Phone'), inp('phone', { type: 'tel' })), field(t('Email'), inp('email', { type: 'email' })), field(t('Website'), inp('url', { type: 'url' }))],
      email: () => [field(t('To (email address)'), inp('to', { type: 'email' })), field(t('Subject'), inp('subject')), field(t('Message'), bind('body', h('textarea', { rows: 4, maxlength: 1500 }, F.body)))],
      many: () => [many],
    };
    form.replaceChildren(...forms[S.tab]());
  }
  // "Many codes": the list, what each code holds, and lists the school already has
  const listBox = bind('list', h('textarea', { rows: 8, maxlength: 60000, spellcheck: false, placeholder: t('Room 12 ; https://example.org/room-12') + '\n' + t('Library ; https://example.org/library') }, F.list));
  const pattern = inp('pattern', { maxlength: 500, spellcheck: false });
  const classes = state.me.classes || [];
  const fromClass = h('select', { 'aria-label': t('Fill the list from a class') }, h('option', { value: '' }, t('Fill the list from a class…')), classes.map((c) => h('option', { value: c.id }, c.name)));
  fromClass.addEventListener('change', async () => {
    if (!fromClass.value) return;
    const d = await get(`/api/classes/${fromClass.value}`).catch(() => null);
    fromClass.value = '';
    if (!d) return;
    F.list = d.pupils.filter((p) => !p.sample).map((p) => p.name).join('\n'); listBox.value = F.list; render();
  });
  const fromRooms = h('button', { class: 'btn ghost small', type: 'button' }, t('Fill the list from Rooms'));
  fromRooms.addEventListener('click', busy(fromRooms, async () => { const d = await get('/api/rooms'); F.list = d.rooms.map((r) => r.name).join('\n'); listBox.value = F.list; render(); }));
  many.append(
    field(t('One line for each code'), listBox, t('Write “label ; text”. The label is printed beside the code; the text is what the code holds. A line without “;” is a label only, and the code holds the text below.')),
    field(t('What each code holds, for lines without “;”'), pattern, t('{label} stands for the line and {n} for its number. Example: https://example.org/rooms/{n}')),
    h('div', { class: 'row wrap' }, classes.length ? fromClass : '', featureOn('rooms') ? fromRooms : ''),
    h('p', { class: 'small muted' }, t('Anyone can scan a printed code. Put nothing private in it: no passwords, no notes about a child. A class list gives first names and initials only.')));

  // ---- options ------------------------------------------------------------------------------------------------------------------
  const logoFile = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
  const logoOff = h('button', { class: 'btn ghost small', type: 'button', hidden: true }, t('Remove logo'));
  const logoSize = h('input', { type: 'range', min: 12, max: 26, value: 20, 'aria-label': t('Logo size') });
  logoFile.addEventListener('change', async () => {
    const f = logoFile.files[0];
    if (!f) return;
    try { S.logo = await readLogo(f); logoOff.hidden = false; render(); } catch { toast(t('This file could not be read as an image.')); logoFile.value = ''; }
  });
  logoOff.addEventListener('click', () => { S.logo = null; logoFile.value = ''; logoOff.hidden = true; render(); });
  logoSize.addEventListener('input', () => { S.logoShare = Number(logoSize.value) / 100; render(); });
  const options = h('details', { class: 'card' }, h('summary', null, t('Colours, logo and error correction')), h('div', { class: 'stack' },
    h('div', { class: 'row wrap' }, field(t('Code colour'), bind('dark', h('input', { type: 'color', value: S.dark }), S)), field(t('Background'), bind('light', h('input', { type: 'color', value: S.light }), S))),
    field(t('Error correction'), bind('ecl', h('select', null, [['auto', t('Auto (recommended)')], ['L', t('L – 7% (smallest code)')], ['M', t('M – 15%')], ['Q', t('Q – 25%')], ['H', t('H – 30% (most robust)')]].map(([v, l]) => h('option', { value: v }, l))), S),
      t('A higher level survives more damage or dirt, and makes the code denser.')),
    field(t('Centre logo'), logoFile, t('The picture is redrawn small on this device. Nothing of the original file is kept, and nothing is uploaded.')),
    h('div', { class: 'row wrap' }, field(t('Logo size'), logoSize), logoOff)));

  // ---- outputs: files, a thermal label, a sheet of stickers ------------------------------------------------------------------------
  const pngSize = h('select', { 'aria-label': t('PNG size') }, [512, 1024, 2048].map((n) => h('option', { value: n, selected: n === 1024 }, `${n} px`)));
  const svgBtn = h('button', { class: 'btn primary', type: 'button' }, '⬇ ', t('Download SVG (vector)'));
  svgBtn.addEventListener('click', () => {
    let svg = qrSvgString(S.q, { dark: S.dark, light: S.light, size: 1024, title: S.tab === 'wifi' ? 'Wi-Fi' : '' });
    if (S.logo) { const n = S.q.size + 2 * QUIET, side = n * S.logoShare, at = (n - side) / 2; svg = svg.replace('</svg>', `<rect x="${at - 0.6}" y="${at - 0.6}" width="${side + 1.2}" height="${side + 1.2}" fill="${S.light}"/><image x="${at}" y="${at}" width="${side}" height="${side}" href="${S.logo.data}"/></svg>`); }
    save(new Blob([svg], { type: 'image/svg+xml' }), fileName(S.text, 'svg'));
  });
  const pngBtn = h('button', { class: 'btn ghost', type: 'button' }, '⬇ ', t('Download PNG'));
  pngBtn.addEventListener('click', busy(pngBtn, async () => save(await toBlob(drawCode(S.q, Number(pngSize.value), { dark: S.dark, light: S.light, logo: S.logo, logoShare: S.logoShare })), fileName(S.text, 'png'))));

  const dpi = h('select', null, h('option', { value: 203 }, t('203 dpi (most common)')), h('option', { value: 300 }, t('300 dpi')));
  const widthMm = h('input', { type: 'number', min: 15, max: 120, step: 1, value: 48 });
  const caption = h('input', { maxlength: 60, placeholder: t('Scan me') });
  const thermalInfo = h('p', { class: 'small', role: 'status' });
  const thermalBtn = h('button', { class: 'btn ghost', type: 'button' }, '⬇ ', t('Download thermal label (PNG)'));
  const plan = () => (S.q ? thermalPlan(S.q.size + 2 * QUIET, dpi.value, widthMm.value) : null);
  function paintThermal() {
    const p = plan();
    if (!p) return;
    thermalBtn.disabled = !p.ok;
    thermalInfo.className = 'small ' + (p.ok ? 'muted' : 'warn');
    thermalInfo.textContent = p.ok ? t('{w} × {h} px at {dpi} dpi · {m} dots per module · code {mm} mm wide', { w: p.labelPx, h: p.codePx + (caption.value.trim() ? Math.round(Math.max(14, p.labelPx * 0.07) * 1.6) : 0), dpi: p.dpi, m: p.dots, mm: p.codeMm })
      : t('Too dense for this label: each module would be smaller than 3 printer dots and may not scan. Use a wider label or shorter content.');
  }
  for (const el of [dpi, widthMm, caption]) el.addEventListener('input', paintThermal);
  thermalBtn.addEventListener('click', busy(thermalBtn, async () => {
    const p = plan();
    if (!p?.ok) return;
    const cap = caption.value.trim(), font = Math.max(14, Math.round(p.labelPx * 0.07)), capH = cap ? Math.round(font * 1.6) : 0;
    const c = document.createElement('canvas');
    c.width = p.labelPx; c.height = p.codePx + capH;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#000';
    const ox = Math.floor((p.labelPx - p.codePx) / 2);
    for (let y = 0; y < S.q.size; y++) for (let x = 0; x < S.q.size; x++) if (S.q.modules[y][x]) ctx.fillRect(ox + (x + QUIET) * p.dots, (y + QUIET) * p.dots, p.dots, p.dots);
    if (cap) {
      ctx.font = `bold ${font}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let s = cap; while (ctx.measureText(s).width > p.labelPx - 8 && s.length > 1) s = s.slice(0, -2) + '…';
      ctx.fillText(s, p.labelPx / 2, p.codePx + capH / 2);
      // text has soft grey edges: a thermal printer prints black or nothing, so every pixel is made one or the other
      const id = ctx.getImageData(0, p.codePx, c.width, capH), px = id.data;
      for (let i = 0; i < px.length; i += 4) { const v = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2] < 128 ? 0 : 255; px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255; }
      ctx.putImageData(id, 0, p.codePx);
    }
    save(await withDpi(await toBlob(c), p.dpi), `qr-label-${p.dpi}dpi-${p.mm}mm.png`);
  }));
  const thermal = h('details', { class: 'card' }, h('summary', null, '🧾 ', t('Thermal label printer')), h('div', { class: 'stack' },
    h('p', { class: 'small muted' }, t('A pure black-and-white PNG sized for your printer: whole printer dots per module, no grey pixels.'), ' ', t('A logo and colours are left out.')),
    h('div', { class: 'row wrap' }, field(t('Printer resolution'), dpi), field(t('Printable width (mm)'), widthMm)), field(t('Text under the code (optional)'), caption), thermalInfo, h('div', { class: 'row end' }, thermalBtn)));

  // the sheet of stickers
  const sheetBox = h('div', { class: 'stack' });
  const currentSheet = () => (S.sheetId === 'custom' ? cleanSheet({ ...S.custom, outline: S.outline }) : SHEETS.find((s) => s.id === S.sheetId));
  function paintSheet() {
    const numIn = (key, attrs, obj = S) => { const el = h('input', { type: 'number', value: obj[key], step: 'any', ...attrs }); el.addEventListener('input', () => { obj[key] = el.value; note(); }); return el; };
    const pick = h('select', null, [...SHEETS.map((s) => s.id), 'custom'].map((id) => h('option', { value: id, selected: S.sheetId === id }, SHEET_NAME()[id])));
    pick.addEventListener('change', () => { S.sheetId = pick.value; const s = currentSheet(); if (s && S.tab !== 'many') S.copies = s.cols * s.rows; paintSheet(); });
    const outline = h('input', { type: 'checkbox', checked: S.outline }); outline.addEventListener('change', () => { S.outline = outline.checked; });
    const status = h('p', { class: 'small', role: 'status' });
    const printBtn = h('button', { class: 'btn primary', type: 'button' }, '🖨 ', t('Print the sheet'));
    const testBtn = h('button', { class: 'btn ghost', type: 'button' }, t('Print a test page (outlines only)'));
    const items = () => (S.tab === 'many' ? S.items || [] : S.q ? Array.from({ length: Math.min(LIST_MAX, Math.max(1, Math.round(Number(S.copies) || 1))) }, () => ({ label: S.caption.trim(), q: S.q })) : []);
    const note = () => {
      const s = currentSheet();
      printBtn.disabled = testBtn.disabled = !s;
      status.className = 'small ' + (s ? 'muted' : 'warn');
      if (!s) { status.textContent = t('These labels do not fit on an A4 sheet. Check the numbers.'); return; }
      const n = items().length, per = s.cols * s.rows, start = Math.min(per, Math.max(1, Math.round(Number(S.startAt) || 1)));
      status.textContent = t('{n} stickers on {p} sheets of {per}.', { n, p: Math.max(1, Math.ceil((n + start - 1) / per)), per });
    };
    const opt = (testOnly) => ({ startAt: S.startAt, nudgeX: S.nudgeX, nudgeY: S.nudgeY, outline: S.outline, dark: S.dark, light: S.light, testOnly });
    printBtn.addEventListener('click', () => { const s = currentSheet(); if (s && items().length) printSheet(s, items(), opt(false)); });
    testBtn.addEventListener('click', () => { const s = currentSheet(); if (s) printSheet(s, Array.from({ length: s.cols * s.rows }, () => ({ label: '' })), { ...opt(true), startAt: 1 }); });
    const cap = h('input', { value: S.caption, maxlength: 80 }); cap.addEventListener('input', () => { S.caption = cap.value; });
    sheetBox.replaceChildren(
      field(t('Sticker sheet (A4)'), pick),
      S.sheetId === 'custom' ? h('div', { class: 'row wrap' }, field(t('Across'), numIn('cols', { min: 1, max: 10, step: 1 }, S.custom)), field(t('Down'), numIn('rows', { min: 1, max: 20, step: 1 }, S.custom)),
        field(t('Label width (mm)'), numIn('w', { min: 10, max: 210 }, S.custom)), field(t('Label height (mm)'), numIn('h', { min: 10, max: 297 }, S.custom)),
        field(t('From the left edge (mm)'), numIn('left', { min: 0, max: 100 }, S.custom)), field(t('From the top edge (mm)'), numIn('top', { min: 0, max: 100 }, S.custom)),
        field(t('Gap across (mm)'), numIn('gapX', { min: 0, max: 50 }, S.custom)), field(t('Gap down (mm)'), numIn('gapY', { min: 0, max: 50 }, S.custom))) : '',
      S.tab === 'many' ? '' : h('div', { class: 'row wrap' }, field(t('How many stickers of this code'), numIn('copies', { min: 1, max: LIST_MAX, step: 1 })), field(t('Text beside the code (optional)'), cap)),
      h('div', { class: 'row wrap' }, field(t('Start at sticker number'), numIn('startAt', { min: 1, max: 65, step: 1 }), t('For a sheet that is partly used.')),
        field(t('Move right (mm)'), numIn('nudgeX', { min: -10, max: 10, step: 0.5 })), field(t('Move down (mm)'), numIn('nudgeY', { min: -10, max: 10, step: 0.5 }))),
      h('label', { class: 'check' }, outline, ' ', t('Print an outline round each sticker')),
      status,
      h('p', { class: 'small muted' }, t('In the print window choose A4, scale 100 % (“actual size”) and no margins. Print the test page on plain paper first and hold it against a sticker sheet to the light. If it is off, move it with the two numbers above.')),
      h('div', { class: 'row wrap end' }, testBtn, printBtn));
    note();
  }
  const sheet = h('details', { class: 'card', open: true }, h('summary', null, '🏷 ', t('Sticker sheets')), sheetBox);

  const files = h('div', { class: 'card stack' }, h('h2', null, t('Download')), h('div', { class: 'row wrap' }, svgBtn, pngBtn, pngSize));
  function paintOutputs() {
    const manyTab = S.tab === 'many';
    files.hidden = thermal.hidden = manyTab;
    paintSheet();
  }
  outputs.append(files, sheet, thermal);

  // ---- the page -----------------------------------------------------------------------------------------------------------------
  const TABS = [['link', t('Link / Text')], ['wifi', t('Wi-Fi')], ['contact', t('Contact')], ['email', t('Email')], ['many', t('Many codes')]];
  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': t('Content type') });
  const paintTabs = () => tabs.replaceChildren(...TABS.map(([k, label]) => h('button', { class: 'tab' + (S.tab === k ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': S.tab === k ? 'true' : 'false', onclick: () => { S.tab = k; paintTabs(); paintForm(); paintOutputs(); render(); } }, label)));
  paintTabs(); paintForm(); paintOutputs(); render();
  main.append(
    h('div', { class: 'row between wrap' }, h('h1', null, '🔳 ', t('QR codes')), howLink('guides/qr.md')),
    h('p', { class: 'small muted' }, t('Every code is made on this device. What you type is not sent anywhere and no outside service is used.')),
    tabs,
    h('div', { class: 'qr-layout' }, h('div', { class: 'stack' }, h('section', { class: 'card stack' }, form), options),
      h('div', { class: 'stack' }, h('section', { class: 'card stack center' }, preview, info, checkLine, warns), outputs)));
}
