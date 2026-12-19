// QR code generator: byte mode, versions 1–40, error correction levels L, M, Q and H, automatic mask.
//
// Written for Dyson-Nestbox so the app needs no outside libraries and no outside service: every code is made on the
// device. 1.41.0 replaced the first engine (versions 1–10, level M, 213 bytes at most) with the one from the school's
// own QR tool, so that one engine serves the whole app: class codes, letters, risk-assessment labels and the QR code
// maker. The encoder follows the QR Code specification (ISO/IEC 18004) and the structure of Project Nayuki's QR Code
// generator library (MIT licence, see NOTICE).
//
// DEBUGGING: qrEncode('text') returns { version, size, ecl, mask, modules }. A code that does not scan is nearly
// always too dense for its printed size or too low in contrast, not wrongly encoded: tests/qr.test.js checks the
// structure of every version and level, and codes of all four levels were read back with a decoder (see CHANGELOG).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-FileCopyrightText: Project Nayuki (QR Code generator library, whose structure this encoder follows)
// SPDX-License-Identifier: EUPL-1.2 AND MIT

const ECL = { L: { ord: 0, fb: 1 }, M: { ord: 1, fb: 0 }, Q: { ord: 2, fb: 3 }, H: { ord: 3, fb: 2 } };
const ECL_ORDER = ['L', 'M', 'Q', 'H'];

const ECC_PER_BLOCK = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
];
const NUM_BLOCKS = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
];

function numRawDataModules(ver) {
  let r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const na = Math.floor(ver / 7) + 2;
    r -= (25 * na - 10) * na - 55;
    if (ver >= 7) r -= 36;
  }
  return r;
}
function numDataCodewords(ver, ecl) {
  const o = ECL[ecl].ord;
  return Math.floor(numRawDataModules(ver) / 8) - ECC_PER_BLOCK[o][ver] * NUM_BLOCKS[o][ver];
}
/** Max payload bytes in byte mode for a version/level. */
function byteCapacity(ver, ecl) {
  return Math.floor((numDataCodewords(ver, ecl) * 8 - 4 - (ver < 10 ? 8 : 16)) / 8);
}
function alignmentPositions(ver) {
  if (ver === 1) return [];
  const na = Math.floor(ver / 7) + 2;
  const step = Math.floor((ver * 8 + na * 3 + 5) / (na * 4 - 4)) * 2;
  const res = [];
  for (let pos = ver * 4 + 17 - 7; res.length < na - 1; pos -= step) res.unshift(pos);
  res.unshift(6);
  return res;
}

// ---------------------------------------------------------- Reed–Solomon
function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}
function rsDivisor(degree) {
  const r = new Array(degree).fill(0);
  r[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      r[j] = gfMul(r[j], root);
      if (j + 1 < degree) r[j] ^= r[j + 1];
    }
    root = gfMul(root, 0x02);
  }
  return r;
}
function rsRemainder(data, div) {
  const r = new Array(div.length).fill(0);
  for (const b of data) {
    const f = b ^ r.shift();
    r.push(0);
    for (let i = 0; i < div.length; i++) r[i] ^= gfMul(div[i], f);
  }
  return r;
}
function addEccAndInterleave(data, ver, ecl) {
  const o = ECL[ecl].ord;
  const numBlocks = NUM_BLOCKS[o][ver];
  const eccLen = ECC_PER_BLOCK[o][ver];
  const raw = Math.floor(numRawDataModules(ver) / 8);
  const numShort = numBlocks - (raw % numBlocks);
  const shortLen = Math.floor(raw / numBlocks);
  const div = rsDivisor(eccLen);
  const blocks = [];
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const dat = data.slice(k, k + shortLen - eccLen + (i < numShort ? 0 : 1));
    k += dat.length;
    const ecc = rsRemainder(dat, div);
    if (i < numShort) dat.push(0);
    blocks.push(dat.concat(ecc));
  }
  const out = [];
  for (let i = 0; i < blocks[0].length; i++) {
    for (let j = 0; j < blocks.length; j++) {
      if (i !== shortLen - eccLen || j >= numShort) out.push(blocks[j][i]);
    }
  }
  return out;
}

// ---------------------------------------------------------------- encode
function toBytes(text) {
  if (typeof text !== 'string') return Array.from(text);
  if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(text));
  return Array.from(unescape(encodeURIComponent(text)), c => c.charCodeAt(0));
}

/**
 * Encode text into a QR matrix.
 * @param {string|Uint8Array} text
 * @param {{ecl?:'L'|'M'|'Q'|'H', boost?:boolean, mask?:number}} opts
 * @returns {{version:number,size:number,ecl:string,mask:number,modules:Uint8Array[],functionModules:Uint8Array[],bytes:number,capacity:number}}
 */
function encode(text, opts) {
  opts = opts || {};
  const bytes = toBytes(text);
  let ecl = ECL[opts.ecl] ? opts.ecl : 'M';
  let ver = 0;
  for (let v = 1; v <= 40; v++) if (bytes.length <= byteCapacity(v, ecl)) { ver = v; break; }
  if (!ver) {
    const e = new Error('Text too long for QR code');
    e.code = 'DATA_TOO_LONG'; e.length = bytes.length; e.max = byteCapacity(40, ecl);
    throw e;
  }
  if (opts.boost !== false) {
    for (let i = ECL[ecl].ord + 1; i < 4; i++) if (bytes.length <= byteCapacity(ver, ECL_ORDER[i])) ecl = ECL_ORDER[i];
  }

  // bit stream
  const bb = [];
  const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bb.push((val >>> i) & 1); };
  put(4, 4);
  put(bytes.length, ver < 10 ? 8 : 16);
  for (const b of bytes) put(b, 8);
  const capBits = numDataCodewords(ver, ecl) * 8;
  put(0, Math.min(4, capBits - bb.length));
  put(0, (8 - (bb.length % 8)) % 8);
  for (let p = 0xec; bb.length < capBits; p ^= 0xec ^ 0x11) put(p, 8);
  const data = [];
  for (let i = 0; i < bb.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bb[i + j];
    data.push(b);
  }

  // matrix
  const size = ver * 4 + 17;
  const mod = Array.from({ length: size }, () => new Uint8Array(size));
  const fn = Array.from({ length: size }, () => new Uint8Array(size));
  const setF = (x, y, d) => { mod[y][x] = d ? 1 : 0; fn[y][x] = 1; };

  for (let i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && x < size && y >= 0 && y < size) setF(x, y, d !== 2 && d !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const ap = alignmentPositions(ver), na = ap.length;
  for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      setF(ap[i] + dx, ap[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const drawFormat = (mask) => {
    const d = (ECL[ecl].fb << 3) | mask;
    let rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((d << 10) | rem) ^ 0x5412;
    const g = i => (bits >>> i) & 1;
    for (let i = 0; i <= 5; i++) setF(8, i, g(i));
    setF(8, 7, g(6)); setF(8, 8, g(7)); setF(7, 8, g(8));
    for (let i = 9; i < 15; i++) setF(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) setF(size - 1 - i, 8, g(i));
    for (let i = 8; i < 15; i++) setF(8, size - 15 + i, g(i));
    setF(8, size - 8, 1);
  };
  drawFormat(0);
  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bt = (bits >>> i) & 1, a = size - 11 + (i % 3), b = Math.floor(i / 3);
      setF(a, b, bt); setF(b, a, bt);
    }
  }

  // codewords
  const all = addEccAndInterleave(data, ver, ecl);
  let bi = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j;
      const upward = ((right + 1) & 2) === 0;
      const y = upward ? size - 1 - vert : vert;
      if (!fn[y][x] && bi < all.length * 8) {
        mod[y][x] = (all[bi >>> 3] >>> (7 - (bi & 7))) & 1;
        bi++;
      }
    }
  }

  const applyMask = (m) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (fn[y][x]) continue;
      let inv;
      switch (m) {
        case 0: inv = (x + y) % 2 === 0; break;
        case 1: inv = y % 2 === 0; break;
        case 2: inv = x % 3 === 0; break;
        case 3: inv = (x + y) % 3 === 0; break;
        case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
        case 5: inv = ((x * y) % 2) + ((x * y) % 3) === 0; break;
        case 6: inv = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; break;
        default: inv = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
      }
      if (inv) mod[y][x] ^= 1;
    }
  };
  const P1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], P2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  const penalty = () => {
    let r = 0;
    const line = new Uint8Array(size);
    for (let pass = 0; pass < 2; pass++) {
      for (let a = 0; a < size; a++) {
        let color = -1, run = 0;
        for (let b = 0; b < size; b++) {
          const v = pass === 0 ? mod[a][b] : mod[b][a];
          line[b] = v;
          if (v === color) { run++; if (run === 5) r += 3; else if (run > 5) r++; }
          else { color = v; run = 1; }
        }
        for (let b = 0; b + 11 <= size; b++) {
          let m1 = true, m2 = true;
          for (let k = 0; k < 11 && (m1 || m2); k++) {
            if (line[b + k] !== P1[k]) m1 = false;
            if (line[b + k] !== P2[k]) m2 = false;
          }
          if (m1) r += 40;
          if (m2) r += 40;
        }
      }
    }
    let dark = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const c = mod[y][x];
      dark += c;
      if (x < size - 1 && y < size - 1 && c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) r += 3;
    }
    const total = size * size;
    const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    return r + Math.max(0, k) * 10;
  };

  let mask = Number.isInteger(opts.mask) && opts.mask >= 0 && opts.mask < 8 ? opts.mask : -1;
  if (mask < 0) {
    let best = Infinity;
    for (let m = 0; m < 8; m++) {
      applyMask(m); drawFormat(m);
      const p = penalty();
      if (p < best) { best = p; mask = m; }
      applyMask(m);
    }
  }
  applyMask(mask); drawFormat(mask);

  return { version: ver, size, ecl, mask, modules: mod, functionModules: fn, bytes: bytes.length, capacity: byteCapacity(ver, ecl) };
}

// ---- What the rest of the app uses ---------------------------------------------------------------------------------
export const QR_LEVELS = ECL_ORDER;
export { byteCapacity };
/** The most bytes a code can hold at a level (version 40). */
export const maxBytes = (ecl = 'M') => byteCapacity(40, ECL[ecl] ? ecl : 'M');
/** How many bytes a text takes in a code (UTF-8). */
export const byteLength = (text) => toBytes(text).length;

/** The full result: { version, size, ecl, mask, modules, bytes, capacity }. Level M and no raising of the level
 *  unless asked: `boost: true` uses a higher level when it fits in the same size. Throws when the text is too long. */
export function qrEncode(text, { ecl = 'M', boost = false, mask } = {}) {
  return encode(String(text ?? ''), { ecl, boost, mask });
}

/** A square matrix of true/false, as before 1.41.0 (level M). Longer texts now simply give a larger code. */
export function encodeQr(text) {
  return qrEncode(text).modules.map((row) => Array.from(row, (v) => !!v));
}

const HEX = /^#[0-9a-fA-F]{6}$/;
/** The path of the dark modules, with `quiet` modules of margin, in a viewBox of size + 2 × quiet. */
export function qrPath(modules, quiet = 4) {
  let d = '';
  for (let y = 0; y < modules.length; y++) {
    for (let x = 0; x < modules.length; x++) {
      if (!modules[y][x]) continue;
      let w = 1;
      while (x + w < modules.length && modules[y][x + w]) w++; // one rectangle for a run: far smaller files
      d += `M${x + quiet} ${y + quiet}h${w}v1h-${w}z`;
      x += w - 1;
    }
  }
  return d;
}
/** The code as SVG text, for a file to download. Colours are "#rrggbb"; anything else falls back to black on white. */
export function qrSvgString(text, { ecl = 'M', boost = false, dark = '#000000', light = '#ffffff', quiet = 4, size = 0, title = '' } = {}) {
  const q = typeof text === 'object' && text?.modules ? text : qrEncode(text, { ecl, boost });
  const n = q.size + 2 * quiet;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wh = size ? ` width="${Number(size)}" height="${Number(size)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}"${wh} shape-rendering="crispEdges" role="img">${title ? `<title>${esc(title)}</title>` : ''}`
    + `<rect width="${n}" height="${n}" fill="${HEX.test(light) ? light : '#ffffff'}"/><path d="${qrPath(q.modules, quiet)}" fill="${HEX.test(dark) ? dark : '#000000'}"/></svg>`;
}

// Build an SVG element for the QR code (with a 4-module quiet zone).
export function qrSvg(text, { size = 240, label = '', ecl = 'M', boost = false, dark = '#000000', light = '#ffffff', quiet = 4 } = {}) {
  const q = typeof text === 'object' && text?.modules ? text : qrEncode(text, { ecl, boost });
  const n = q.size + 2 * quiet;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
  svg.setAttribute('width', size); svg.setAttribute('height', size);
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label || 'QR code');
  svg.setAttribute('shape-rendering', 'crispEdges');
  const bg = document.createElementNS(ns, 'rect');
  bg.setAttribute('width', n); bg.setAttribute('height', n); bg.setAttribute('fill', HEX.test(light) ? light : '#ffffff');
  svg.appendChild(bg);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', qrPath(q.modules, quiet)); path.setAttribute('fill', HEX.test(dark) ? dark : '#000000');
  svg.appendChild(path);
  return svg;
}
