// What goes into a QR code, and how codes are laid out for printing (1.41.0). No page and no network here, so that
// every rule can be tested: the text of Wi-Fi, contact and e-mail codes, a pasted list turned into many codes,
// colour checks, label sizes for thermal printers, and the positions of stickers on an A4 sheet.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

// ---- The text of a code ---------------------------------------------------------------------------------------------------
const wifiEsc = (s) => String(s).replace(/([\\;,:"])/g, '\\$1');
/** A Wi-Fi code as phones read it. `security`: 'WPA' (also WPA2/WPA3), 'WEP' or 'nopass'. '' when there is no name. */
export function wifiText({ ssid = '', password = '', security = 'WPA', hidden = false } = {}) {
  if (!String(ssid).trim()) return '';
  const sec = ['WPA', 'WEP', 'nopass'].includes(security) ? security : 'WPA';
  let s = `WIFI:T:${sec};S:${wifiEsc(ssid)};`;
  if (sec !== 'nopass') s += `P:${wifiEsc(password)};`; // an open network has no password field
  if (hidden) s += 'H:true;';
  return s + ';';
}
const vEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const oneLine = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim();
/** A contact card (vCard 3.0, which needs N and FN, and lines ending CR LF). '' when every field is empty. */
export function vcardText({ first = '', last = '', org = '', title = '', phone = '', email = '', url = '' } = {}) {
  [first, last, org, title, phone, email, url] = [first, last, org, title, phone, email, url].map(oneLine);
  if (!(first || last || org || phone || email || url)) return '';
  const fn = [first, last].filter(Boolean).join(' ') || org || email || phone;
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEsc(last)};${vEsc(first)};;;`, `FN:${vEsc(fn)}`];
  if (org) lines.push(`ORG:${vEsc(org)}`);
  if (title) lines.push(`TITLE:${vEsc(title)}`);
  if (phone) lines.push(`TEL;TYPE=VOICE:${phone}`);
  if (email) lines.push(`EMAIL;TYPE=INTERNET:${email}`);
  if (url) lines.push(`URL:${url}`);
  lines.push('END:VCARD');
  return lines.join('\r\n');
}
/** An e-mail code: opens a new message to `to` with the subject and text filled in. */
export function mailtoText({ to = '', subject = '', body = '' } = {}) {
  to = oneLine(to); subject = oneLine(subject);
  if (!to && !subject && !String(body).trim()) return '';
  const q = [];
  if (subject) q.push('subject=' + encodeURIComponent(subject));
  if (String(body).trim()) q.push('body=' + encodeURIComponent(body));
  return 'mailto:' + to + (q.length ? '?' + q.join('&') : '');
}
/** "example.org/page" typed without https:// opens nothing on many phones: the address to offer instead, or ''. */
export function linkFix(text) {
  const s = String(text || '').trim();
  if (!s || /\s/.test(s) || /^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
  const parts = s.split(/[/?#]/)[0].split('.'); // the host name, checked part by part (no pattern that could run long)
  const host = parts.length >= 2 && parts.every((p) => /^[a-z0-9-]+$/i.test(p)) && /^[a-z]{2,}$/i.test(parts[parts.length - 1]);
  return host ? 'https://' + s : '';
}

// ---- Many codes from a list -----------------------------------------------------------------------------------------------
export const LIST_MAX = 500;
/** One code per line. "Label ; text" (or a tab, or " | ") gives the label printed beside the code and the text inside
 *  it. A line without a separator is the label, and the code holds `pattern` with {label} and {n} filled in.
 *  Lines starting with # and empty lines are skipped. */
export function parseList(text, pattern = '{label}') {
  const items = [];
  let tooMany = 0;
  const fill = (label, n) => String(pattern || '{label}').replace(/\{label\}/g, label).replace(/\{n\}/g, String(n));
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (items.length >= LIST_MAX) { tooMany++; continue; }
    const m = /^(.*?)(?:\t+|\s*;\s*|\s+\|\s+)(.*)$/.exec(line);
    const label = (m ? m[1] : line).trim().slice(0, 120);
    const content = m && m[2].trim() ? m[2].trim() : fill(label, items.length + 1);
    if (content) items.push({ label, content });
  }
  return { items, tooMany };
}

// ---- Colours --------------------------------------------------------------------------------------------------------------
const lum = (hex) => {
  const n = parseInt(String(hex).slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
};
export const isHex = (s) => /^#[0-9a-fA-F]{6}$/.test(String(s));
/** Contrast between the two colours, from 1 (the same) to 21 (black on white). */
export function contrast(a, b) {
  if (!isHex(a) || !isHex(b)) return 1;
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** What would stop a scanner: 'inverted' (the code lighter than its background) and 'low_contrast' (under 4 to 1). */
export function colourProblems(dark, light) {
  const out = [];
  if (isHex(dark) && isHex(light) && lum(dark) > lum(light)) out.push('inverted');
  if (contrast(dark, light) < 4) out.push('low_contrast');
  return out;
}

// ---- Thermal label printers -------------------------------------------------------------------------------------------------
export const THERMAL_DPI = [203, 300];
/** A label `widthMm` wide on a printer of `dpi` dots per inch, for a code `total` modules across (quiet zone included).
 *  Each module is a whole number of printer dots, so every edge is sharp. Under 3 dots a module, phones stop reading
 *  the printed code: ok is false and nothing should be printed. */
export function thermalPlan(total, dpi, widthMm) {
  dpi = THERMAL_DPI.includes(Number(dpi)) ? Number(dpi) : 203;
  const mm = Math.min(120, Math.max(15, Number(widthMm) || 48));
  const labelPx = Math.round((mm / 25.4) * dpi);
  const dots = Math.floor(labelPx / total);
  return { dpi, mm, labelPx, dots, codePx: dots * total, codeMm: Math.round(((dots * total) / dpi) * 254) / 10, ok: dots >= 3 };
}

// ---- Sticker sheets (A4) ---------------------------------------------------------------------------------------------------
export const A4 = { w: 210, h: 297 };
/** Common sheets, by the size of one label. Sizes in millimetres. Sheets differ between makers by fractions of a
 *  millimetre, so the page offers a test print and a nudge. "cut" is plain paper to cut out, with outlines. */
export const SHEETS = Object.freeze([
  { id: '21', cols: 3, rows: 7, w: 63.5, h: 38.1, left: 7.2, top: 15.15, gapX: 2.55, gapY: 0 },
  { id: '24', cols: 3, rows: 8, w: 63.5, h: 33.9, left: 7.2, top: 12.9, gapX: 2.55, gapY: 0 },
  { id: '14', cols: 2, rows: 7, w: 99.1, h: 38.1, left: 4.65, top: 15.15, gapX: 2.5, gapY: 0 },
  { id: '8', cols: 2, rows: 4, w: 99.1, h: 67.7, left: 4.65, top: 13.1, gapX: 2.5, gapY: 0 },
  { id: '65', cols: 5, rows: 13, w: 38.1, h: 21.2, left: 4.75, top: 10.7, gapX: 2.5, gapY: 0 },
  { id: 'cut', cols: 3, rows: 4, w: 60, h: 60, left: 10, top: 21, gapX: 5, gapY: 5, outline: true },
]);
const num = (v, min, max, def) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
/** A sheet typed in by hand, kept inside the page. Returns null when the labels would not fit on A4. */
export function cleanSheet(s = {}) {
  const c = {
    id: 'custom', cols: Math.round(num(s.cols, 1, 10, 3)), rows: Math.round(num(s.rows, 1, 20, 7)),
    w: num(s.w, 10, 210, 63.5), h: num(s.h, 10, 297, 38.1), left: num(s.left, 0, 100, 7), top: num(s.top, 0, 100, 15),
    gapX: num(s.gapX, 0, 50, 2.5), gapY: num(s.gapY, 0, 50, 0), outline: !!s.outline,
  };
  const width = c.left + c.cols * c.w + (c.cols - 1) * c.gapX;
  const height = c.top + c.rows * c.h + (c.rows - 1) * c.gapY;
  return width <= A4.w + 0.01 && height <= A4.h + 0.01 ? c : null;
}
/** Where each of `count` stickers goes: pages of { n, x, y, w, h } in millimetres from the top left of the paper.
 *  `startAt` (1…) skips the stickers already used on a part-used sheet; `nudge` shifts everything for a printer that
 *  prints a little off. */
export function sheetPages(sheet, count, { startAt = 1, nudgeX = 0, nudgeY = 0 } = {}) {
  const per = sheet.cols * sheet.rows;
  const skip = Math.min(per - 1, Math.max(0, Math.round(Number(startAt) || 1) - 1));
  const dx = num(nudgeX, -10, 10, 0), dy = num(nudgeY, -10, 10, 0);
  const pages = [];
  for (let i = 0; i < count; i++) {
    const slot = i + skip;
    const page = Math.floor(slot / per), k = slot % per;
    const col = k % sheet.cols, row = Math.floor(k / sheet.cols);
    (pages[page] ||= []).push({ n: i, x: round(sheet.left + col * (sheet.w + sheet.gapX) + dx), y: round(sheet.top + row * (sheet.h + sheet.gapY) + dy), w: sheet.w, h: sheet.h });
  }
  return pages.map((p) => p || []);
}
const round = (v) => Math.round(v * 100) / 100;
/** How one sticker is filled: the code beside the text on a wide label, above it on a square one. Sizes in mm. */
export function labelLayout(w, h, hasText = true) {
  const pad = Math.min(2.5, Math.min(w, h) * 0.08);
  if (!hasText) { const s = Math.min(w, h) - 2 * pad; return { side: false, pad, code: round(s), text: 0 }; }
  if (w >= h * 1.5) { const s = h - 2 * pad; return { side: true, pad, code: round(s), text: round(w - s - 3 * pad) }; }
  const s = Math.min(w - 2 * pad, h * 0.72 - pad);
  return { side: false, pad, code: round(s), text: round(h - s - 2 * pad) };
}
