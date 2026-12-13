// Barcodes for the school library (1.20.0), with no outside libraries.
// – Code 39 labels and library cards as SVG (every USB barcode scanner reads Code 39).
// – Reading barcodes with the device's camera: the browser's own BarcodeDetector where there is one
//   (Chrome, Edge, Android), otherwise our own reader for EAN-13 (the ISBN on the back of a book) and Code 39
//   (our labels and cards), so iPads and Firefox can scan too.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

const C39 = {
  0: 'nnnwwnwnn', 1: 'wnnwnnnnw', 2: 'nnwwnnnnw', 3: 'wnwwnnnnn', 4: 'nnnwwnnnw', 5: 'wnnwwnnnn', 6: 'nnwwwnnnn', 7: 'nnnwnnwnw', 8: 'wnnwnnwnn', 9: 'nnwwnnwnn',
  A: 'wnnnnwnnw', B: 'nnwnnwnnw', C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn', F: 'nnwnwwnnn', G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww', O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn', S: 'nnwnnnwwn', T: 'nnnnwnwwn',
  U: 'wwnnnnnnw', V: 'nwwnnnnnw', W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn', Z: 'nwwnwnnnn', '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn',
  $: 'nwnwnwnnn', '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn',
};
const BY_PATTERN = Object.fromEntries(Object.entries(C39).map(([k, v]) => [v, k]));
export const code39Ok = (s) => !!s && [...String(s).toUpperCase()].every((ch) => ch !== '*' && C39[ch]);

/** A Code 39 barcode as an SVG element (height in units; one narrow bar = 1 unit). */
export function code39Svg(text, { height = 40, label = true } = {}) {
  const value = String(text).toUpperCase();
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  const W = 2.5; const quiet = 10;
  let x = quiet; const bars = [];
  for (const ch of `*${value}*`) {
    const p = C39[ch];
    if (!p) continue;
    [...p].forEach((e, i) => { const w = e === 'w' ? W : 1; if (i % 2 === 0) bars.push([x, w]); x += w; });
    x += 1; // gap between characters
  }
  const width = x - 1 + quiet;
  const textH = label ? 12 : 0;
  svg.setAttribute('viewBox', `0 0 ${width} ${height + textH}`);
  svg.setAttribute('class', 'barcode');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', value);
  const bg = document.createElementNS(NS, 'rect');
  Object.entries({ x: 0, y: 0, width, height: height + textH, fill: '#fff' }).forEach(([k, v]) => bg.setAttribute(k, v));
  svg.append(bg);
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', bars.map(([bx, w]) => `M${bx} 0h${w}v${height}h${-w}z`).join(''));
  path.setAttribute('fill', '#000');
  svg.append(path);
  if (label) {
    const tx = document.createElementNS(NS, 'text');
    Object.entries({ x: width / 2, y: height + 10, 'text-anchor': 'middle', 'font-size': 10, 'font-family': 'monospace', fill: '#000' }).forEach(([k, v]) => tx.setAttribute(k, v));
    tx.textContent = value;
    svg.append(tx);
  }
  return svg;
}

// ---- Reading from runs of dark and light (one line across the picture) --------------------------------------
const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map((s) => [...s].map(Number));
const G = L.map((p) => [...p].reverse());
const FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

function bestDigit(w, tables) {
  const total = w[0] + w[1] + w[2] + w[3];
  let best = null;
  for (const [name, table] of tables) table.forEach((p, d) => {
    const err = p.reduce((s, v, i) => s + Math.abs((w[i] * 7) / total - v), 0);
    if (!best || err < best.err) best = { d, name, err };
  });
  return best && best.err < 1.6 ? best : null;
}
const ean13Ok = (s) => { let sum = 0; for (let i = 0; i < 13; i++) sum += Number(s[i]) * (i % 2 ? 3 : 1); return sum % 10 === 0; };

/** EAN-13 from runs [{dark, len}] (starting anywhere). */
export function eanFromRuns(runs) {
  for (let i = 1; i + 59 <= runs.length; i++) {
    if (!runs[i].dark) continue;
    const m = (runs[i].len + runs[i + 1].len + runs[i + 2].len) / 3;
    if ([0, 1, 2].some((k) => Math.abs(runs[i + k].len - m) > m * 0.6)) continue;
    if (runs[i - 1].len < m * 3) continue; // quiet zone
    let p = i + 3; let parity = ''; let digits = '';
    let ok = true;
    for (let k = 0; k < 6 && ok; k++, p += 4) {
      const b = bestDigit([runs[p].len, runs[p + 1].len, runs[p + 2].len, runs[p + 3].len], [['L', L], ['G', G]]);
      if (!b) ok = false; else { digits += b.d; parity += b.name; }
    }
    if (!ok) continue;
    p += 5; // middle guard
    for (let k = 0; k < 6 && ok; k++, p += 4) {
      if (!runs[p + 3]) { ok = false; break; }
      const b = bestDigit([runs[p].len, runs[p + 1].len, runs[p + 2].len, runs[p + 3].len], [['R', L]]);
      if (!b) ok = false; else digits += b.d;
    }
    if (!ok) continue;
    const first = FIRST.indexOf(parity);
    if (first < 0) continue;
    const code = first + digits;
    if (ean13Ok(code)) return code;
  }
  return null;
}

/** Code 39 from runs: '*', characters, '*'. */
export function code39FromRuns(runs) {
  const charAt = (i) => {
    if (i + 9 > runs.length || !runs[i].dark) return null;
    const w = runs.slice(i, i + 9).map((r) => r.len);
    const sorted = [...w].sort((a, b) => b - a);
    if (sorted[2] < sorted[3] * 1.5) return null;
    const cut = (sorted[2] + sorted[3]) / 2;
    return BY_PATTERN[w.map((x) => (x > cut ? 'w' : 'n')).join('')] || null;
  };
  for (let i = 1; i + 19 <= runs.length; i++) {
    if (charAt(i) !== '*') continue;
    let p = i + 10; let out = '';
    while (p + 9 <= runs.length) {
      const ch = charAt(p);
      if (!ch) break;
      if (ch === '*') { if (out.length) return out; break; }
      out += ch; p += 10;
      if (out.length > 30) break;
    }
  }
  return null;
}

/** Runs of dark and light along one row of grey values (0–255). */
export function runsOf(row) {
  let min = 255, max = 0;
  for (const v of row) { if (v < min) min = v; if (v > max) max = v; }
  if (max - min < 40) return [];
  const cut = (min + max) / 2;
  const runs = [];
  let dark = row[0] < cut; let len = 0;
  for (const v of row) {
    const d = v < cut;
    if (d === dark) len++; else { runs.push({ dark, len }); dark = d; len = 1; }
  }
  runs.push({ dark, len });
  return runs;
}

/** Looks along several lines of a picture (ImageData) for an EAN-13 or Code 39 barcode, either way round. */
export function readImage(img) {
  const { width, height, data } = img;
  for (const f of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74]) {
    const y = Math.floor(height * f);
    const row = new Array(width);
    for (let x = 0; x < width; x++) { const o = (y * width + x) * 4; row[x] = data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114; }
    for (const r of [row, row.slice().reverse()]) {
      const runs = runsOf(r);
      if (runs.length < 20) continue;
      const code = eanFromRuns(runs) || code39FromRuns(runs);
      if (code) return code;
    }
  }
  return null;
}
