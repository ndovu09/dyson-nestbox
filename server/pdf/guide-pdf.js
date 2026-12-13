// Printable guides as PDF (1.20.1), with no outside libraries. The guides are written in Markdown
// (docs/guides/pdf/<role>.<lang>.md); this turns one into a tagged PDF – headings, paragraphs, lists and tables
// are marked up for screen readers, and the document has a title and a language. The text uses the PDF standard
// font Helvetica, so the files are small; it covers the letters of English, French, German and Luxembourgish.
// The same Markdown file is shown on Codeberg and in the built-in documentation.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import zlib from 'node:zlib';
import { WIDTHS } from './helvetica-widths.js';

// ---- Markdown (the small part the guides use) ---------------------------------------------------------------
/** Inline text → runs [{ text, bold }]. Only **bold**, `code` and [links](…) (their text) are known. */
export function runsOf(text) {
  const runs = [];
  const clean = String(text).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/`([^`]+)`/g, '$1');
  clean.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
    if (!part) return;
    if (/^\*\*[^*]+\*\*$/.test(part)) runs.push({ text: part.slice(2, -2), bold: true });
    else runs.push({ text: part, bold: false });
  });
  return runs;
}
const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

/** Markdown → { title, blocks }. Blocks: h2, p, ol, ul, table, flow (a quote whose steps are joined by →). */
export function parseGuide(md) {
  const lines = String(md).replace(/\r/g, '').split('\n');
  let title = '';
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || /^<!--.*-->$/.test(line.trim())) { i++; continue; }
    // 1.33.0: a fixed anchor ("{#anchor}") is for the web pages only, never printed
    if (/^# /.test(line)) { title = line.slice(2).replace(/\s*\{#[a-z0-9-]+\}\s*$/, '').trim(); i++; continue; }
    if (/^#{2,3} /.test(line)) { blocks.push({ type: 'h2', text: line.replace(/^#+ /, '').replace(/\s*\{#[a-z0-9-]+\}\s*$/, '').trim() }); i++; continue; }
    if (/^> /.test(line)) {
      const text = line.slice(2).trim();
      if (text.includes('→')) blocks.push({ type: 'flow', steps: text.split('→').map((s) => s.trim()).filter(Boolean) });
      else blocks.push({ type: 'note', runs: runsOf(text) });
      i++; continue;
    }
    if (/^\|/.test(line)) {
      const head = cells(line); i++;
      if (lines[i] && /^\|[\s:|-]+\|?\s*$/.test(lines[i])) i++;
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
      blocks.push({ type: 'table', head, rows });
      continue;
    }
    if (/^\d+\.\s/.test(line) || /^[-*]\s/.test(line)) {
      const ordered = /^\d+\./.test(line);
      const items = [];
      while (i < lines.length && (ordered ? /^\d+\.\s/ : /^[-*]\s/).test(lines[i])) {
        let text = lines[i].replace(/^(\d+\.|[-*])\s+/, '');
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i])) { text += ' ' + lines[i].trim(); i++; }
        items.push(runsOf(text));
      }
      blocks.push({ type: ordered ? 'ol' : 'ul', items });
      continue;
    }
    let text = line.trim(); i++;
    while (i < lines.length && lines[i].trim() && !/^(#|>|\||\d+\.\s|[-*]\s)/.test(lines[i])) { text += ' ' + lines[i].trim(); i++; }
    blocks.push({ type: 'p', runs: runsOf(text) });
  }
  return { title, blocks };
}

// ---- Text in Windows-1252 (the encoding of the standard fonts) ----------------------------------------------
const CP1252 = { 0x20ac: 128, 0x201a: 130, 0x0192: 131, 0x201e: 132, 0x2026: 133, 0x2020: 134, 0x2021: 135, 0x02c6: 136, 0x2030: 137, 0x0160: 138, 0x2039: 139, 0x0152: 140, 0x017d: 142,
  0x2018: 145, 0x2019: 146, 0x201c: 147, 0x201d: 148, 0x2022: 149, 0x2013: 150, 0x2014: 151, 0x02dc: 152, 0x2122: 153, 0x0161: 154, 0x203a: 155, 0x0153: 156, 0x017e: 158, 0x0178: 159 };
const SWAP = { '→': '>', '←': '<', '‑': '-', '−': '-', ' ': ' ', ' ': ' ', ' ': ' ', '✕': 'x', '×': 'x' };
function codeOf(ch, missing) {
  const s = SWAP[ch] ?? ch;
  const c = s.codePointAt(0);
  if (c >= 32 && c < 127) return c;
  if (c >= 160 && c <= 255) return c;
  if (CP1252[c]) return CP1252[c];
  missing.add(ch);
  return 63; // ?
}
const widthOf = (text, bold, size) => { let w = 0; for (const ch of text) { const c = codeOf(ch, new Set()); w += (WIDTHS[bold ? 'bold' : 'regular'][c - 32] || 556); } return (w * size) / 1000; };

// ---- Layout ----------------------------------------------------------------------------------------------------
const A4 = [595.28, 841.89];
const COLOR = { text: [0.17, 0.13, 0.09], wood: [0.494, 0.282, 0.157], comb: [0.843, 0.149, 0.239], cream: [1, 0.957, 0.871], cream2: [0.98, 0.925, 0.82], line: [0.85, 0.78, 0.68], muted: [0.42, 0.36, 0.3], white: [1, 1, 1] };
const rgb = (c, stroke = false) => `${c.map((v) => +v.toFixed(3)).join(' ')} ${stroke ? 'RG' : 'rg'}`;

/** Lines of [{ text, bold }] no wider than `width`. */
function wrap(runs, width, size) {
  const words = [];
  for (const r of runs) for (const piece of r.text.split(/(\s+)/)) if (piece) words.push({ text: piece, bold: r.bold, space: /^\s+$/.test(piece) });
  const lines = []; let line = []; let w = 0;
  for (const word of words) {
    const ww = widthOf(word.space ? ' ' : word.text, word.bold, size);
    if (word.space) { if (line.length) { line.push({ text: ' ', bold: word.bold }); w += ww; } continue; }
    if (w + ww > width && line.length) {
      while (line.length && line[line.length - 1].text === ' ') line.pop();
      lines.push(line); line = []; w = 0;
    }
    line.push({ text: word.text, bold: word.bold }); w += ww;
  }
  while (line.length && line[line.length - 1].text === ' ') line.pop();
  if (line.length) lines.push(line);
  return lines.length ? lines : [[{ text: '', bold: false }]];
}

/**
 * renderGuide({ markdown, lang, version, date, docLabel, pageLabel, large }) → { pdf: Buffer, missing: [characters it could not show] }.
 * pageLabel(n, total) gives the footer's page text in the guide's language.
 */
export function renderGuide({ markdown, lang = 'en', version = '', date = '', docLabel = '', pageLabel = (n, m) => `${n} / ${m}`, large = false, subtitle = '' }) {
  const { title, blocks } = parseGuide(markdown);
  const missing = new Set();
  const M = { l: 56, r: 56, t: 56, b: 64 };
  const W = A4[0] - M.l - M.r;
  const body = large ? 12.5 : 10.5;
  const lead = 1.42;
  const pages = []; // { ops: [], mcid: 0, parents: [] }
  let page; let y;
  // Structure tree for screen readers: { type, kids: [elem | { page, mcid }], parent }
  const root = { type: 'Document', kids: [] };
  const newPage = () => {
    page = { ops: [], mcid: 0, parents: [] }; pages.push(page);
    y = A4[1] - M.t;
    if (pages.length > 1) { // running header (decoration)
      page.ops.push('/Artifact BMC', rgb(COLOR.muted), 'BT', `/F1 8.5 Tf ${M.l} ${A4[1] - 34} Td`, `(${pdfText(title, missing)}) Tj`, 'ET', `${rgb(COLOR.line, true)} 0.6 w ${M.l} ${A4[1] - 40} m ${A4[0] - M.r} ${A4[1] - 40} l S`, 'EMC');
      y = A4[1] - M.t - 6;
    }
  };
  const room = (h) => { if (y - h < M.b) newPage(); };
  const tagged = (elem, draw) => { // marked content linked to a structure element
    const id = page.mcid++;
    page.parents[id] = elem;
    elem.kids.push({ page, mcid: id });
    page.ops.push(`/${elem.type === 'TH' || elem.type === 'TD' || elem.type === 'LI' || elem.type === 'L' ? 'P' : elem.type} <</MCID ${id}>> BDC`);
    draw();
    page.ops.push('EMC');
  };
  const elem = (type, parent = root, extra = {}) => { const e = { type, kids: [], ...extra }; parent.kids.push(e); return e; };
  const artifact = (...ops) => page.ops.push('/Artifact BMC', ...ops, 'EMC');
  const textLine = (segs, x, yy, size, color = COLOR.text) => {
    const ops = [rgb(color), 'BT', `${x.toFixed(2)} ${yy.toFixed(2)} Td`];
    let cur = null;
    for (const s of segs) {
      if (s.bold !== cur) { ops.push(`/${s.bold ? 'F2' : 'F1'} ${size} Tf`); cur = s.bold; }
      ops.push(`(${pdfText(s.text, missing)}) Tj`);
    }
    ops.push('ET');
    page.ops.push(...ops);
  };
  /** Draws wrapped runs; may continue on the next page. Returns the height used on the last page. */
  const para = (runs, { x = M.l, width = W, size = body, color = COLOR.text, struct, gapAfter = size * 0.7 } = {}) => {
    const lines = wrap(runs, width, size);
    const lh = size * lead;
    for (const ln of lines) {
      room(lh);
      tagged(struct, () => textLine(ln, x, y - size, size, color));
      y -= lh;
    }
    y -= gapAfter;
  };

  newPage();
  // Title band
  const titleLines = wrap([{ text: title, bold: true }], W - 20, 22);
  const subLines = subtitle ? wrap([{ text: subtitle, bold: false }], W - 20, 10.5) : [];
  const band = 40 + titleLines.length * 27 + subLines.length * 15;
  artifact(rgb(COLOR.cream), `0 ${(A4[1] - band).toFixed(2)} ${A4[0]} ${band} re f`, rgb(COLOR.comb), `0 ${(A4[1] - band).toFixed(2)} ${A4[0]} 4 re f`);
  y = A4[1] - 26;
  const h1 = elem('H1');
  for (const ln of titleLines) { tagged(h1, () => textLine(ln, M.l, y - 22, 22, COLOR.wood)); y -= 27; }
  if (subLines.length) { const sp = elem('P'); for (const ln of subLines) { tagged(sp, () => textLine(ln, M.l, y - 11, 10.5, COLOR.muted)); y -= 15; } }
  y = A4[1] - band - 18;

  for (const b of blocks) {
    if (b.type === 'h2') {
      room(body * 2 + 46); // keep with what follows
      y -= 8;
      const e = elem('H2');
      const lines = wrap([{ text: b.text, bold: true }], W, 14.5);
      for (const ln of lines) { tagged(e, () => textLine(ln, M.l, y - 14.5, 14.5, COLOR.wood)); y -= 19; }
      artifact(`${rgb(COLOR.comb, true)} 1.6 w ${M.l} ${(y - 1).toFixed(2)} m ${M.l + 36} ${(y - 1).toFixed(2)} l S`);
      y -= 10;
    } else if (b.type === 'p') {
      para(b.runs, { struct: elem('P') });
    } else if (b.type === 'note') {
      const lines = wrap(b.runs, W - 24, body);
      const h = lines.length * body * lead + 14;
      room(h);
      artifact(rgb(COLOR.cream2), `${M.l} ${(y - h).toFixed(2)} ${W} ${h.toFixed(2)} re f`, rgb(COLOR.wood), `${M.l} ${(y - h).toFixed(2)} 3 ${h.toFixed(2)} re f`);
      y -= 7;
      const e = elem('P');
      for (const ln of lines) { tagged(e, () => textLine(ln, M.l + 14, y - body, body)); y -= body * lead; }
      y -= 7 + body * 0.7;
    } else if (b.type === 'ol' || b.type === 'ul') {
      const list = elem('L');
      b.items.forEach((runs, n) => {
        const li = elem('LI', list);
        const lbl = elem('Lbl', li);
        const lb = elem('LBody', li);
        const lh = body * lead;
        room(lh + 2);
        const cy = y - body * 0.62;
        if (b.type === 'ol') {
          const r = body * 0.78;
          artifact(rgb(COLOR.wood), circle(M.l + r, cy, r));
          tagged(lbl, () => { const s = String(n + 1); textLine([{ text: s, bold: true }], M.l + r - widthOf(s, true, body * 0.85) / 2, cy - body * 0.3, body * 0.85, COLOR.white); });
        } else {
          artifact(rgb(COLOR.comb), circle(M.l + 5, cy, 2.4));
        }
        para(runs, { x: M.l + 24, width: W - 24, struct: lb, gapAfter: body * 0.35 });
      });
      y -= body * 0.4;
    } else if (b.type === 'table') {
      const cols = b.head.length;
      const widths = cols === 2 ? [W * 0.4, W * 0.6] : Array(cols).fill(W / cols);
      const pad = 6; const size = body - 0.5; const lh = size * 1.35;
      const table = elem('Table');
      const drawRow = (vals, isHead, shade) => {
        const wrapped = vals.map((v, c) => wrap(isHead ? [{ text: v, bold: true }] : runsOf(v), widths[c] - pad * 2, size));
        const h = Math.max(...wrapped.map((l) => l.length)) * lh + pad * 2;
        return { h, draw: () => {
          const tr = elem('TR', table);
          artifact(rgb(isHead ? COLOR.wood : shade ? COLOR.cream : COLOR.white), `${M.l} ${(y - h).toFixed(2)} ${W} ${h.toFixed(2)} re f`, `${rgb(COLOR.line, true)} 0.5 w ${M.l} ${(y - h).toFixed(2)} m ${M.l + W} ${(y - h).toFixed(2)} l S`);
          let x = M.l;
          wrapped.forEach((lines, c) => {
            const cell = elem(isHead ? 'TH' : 'TD', tr);
            let yy = y - pad;
            for (const ln of lines) { tagged(cell, () => textLine(ln, x + pad, yy - size, size, isHead ? COLOR.white : COLOR.text)); yy -= lh; }
            x += widths[c];
          });
          y -= h;
        } };
      };
      const head = drawRow(b.head, true);
      room(head.h + 30);
      head.draw();
      b.rows.forEach((row, n) => {
        const r = drawRow(row, false, n % 2 === 0);
        if (y - r.h < M.b) { newPage(); drawRow(b.head, true).draw(); }
        r.draw();
      });
      y -= body;
    } else if (b.type === 'flow') {
      const list = elem('L');
      const n = b.steps.length;
      const perRow = n <= 5 ? n : Math.ceil(n / Math.ceil(n / 5));
      const gap = 16; const bw = (W - gap * (perRow - 1)) / perRow; const size = body - 1;
      for (let start = 0; start < n; start += perRow) {
        const row = b.steps.slice(start, start + perRow);
        const wrapped = row.map((s) => wrap([{ text: s, bold: true }], bw - 14, size));
        const bh = Math.max(...wrapped.map((l) => l.length)) * size * 1.3 + 26;
        room(bh + 10);
        row.forEach((s, k) => {
          const x = M.l + k * (bw + gap);
          artifact(rgb(COLOR.cream), `${rgb(COLOR.wood, true)} 1 w`, roundRect(x, y - bh, bw, bh, 7), 'B');
          const li = elem('LI', list); const lbl = elem('Lbl', li); const lb = elem('LBody', li);
          tagged(lbl, () => textLine([{ text: String(start + k + 1), bold: true }], x + 7, y - 13, 8.5, COLOR.comb));
          let yy = y - 16;
          for (const ln of wrapped[k]) { tagged(lb, () => textLine(ln, x + 7, yy - size, size, COLOR.wood)); yy -= size * 1.3; }
          if (k < row.length - 1) { const ax = x + bw + 2; const ay = y - bh / 2; artifact(rgb(COLOR.comb), `${rgb(COLOR.comb, true)} 1.4 w ${ax.toFixed(2)} ${ay.toFixed(2)} m ${(ax + gap - 7).toFixed(2)} ${ay.toFixed(2)} l S`, `${(ax + gap - 4).toFixed(2)} ${ay.toFixed(2)} m ${(ax + gap - 9).toFixed(2)} ${(ay + 3.5).toFixed(2)} l ${(ax + gap - 9).toFixed(2)} ${(ay - 3.5).toFixed(2)} l f`); }
        });
        y -= bh + 10;
      }
      y -= body * 0.5;
    }
  }

  // Footers, now that the number of pages is known
  pages.forEach((p, k) => {
    const left = [docLabel, version ? `Dyson-Nestbox ${version}` : '', date].filter(Boolean).join(' · ');
    const right = pageLabel(k + 1, pages.length);
    p.ops.push('/Artifact BMC', `${rgb(COLOR.line, true)} 0.6 w ${M.l} 44 m ${A4[0] - M.r} 44 l S`, rgb(COLOR.muted), 'BT /F1 8.5 Tf', `${M.l} 30 Td (${pdfText(left, missing)}) Tj`, 'ET',
      'BT /F1 8.5 Tf', `${(A4[0] - M.r - widthOf(right, false, 8.5)).toFixed(2)} 30 Td (${pdfText(right, missing)}) Tj`, 'ET', 'EMC');
  });

  return { pdf: writePdf({ pages, root, title, lang, date, subject: docLabel, version }), missing: [...missing] };
}

function circle(cx, cy, r) {
  const k = 0.5523 * r;
  const f = (v) => v.toFixed(2);
  return `${f(cx + r)} ${f(cy)} m ${f(cx + r)} ${f(cy + k)} ${f(cx + k)} ${f(cy + r)} ${f(cx)} ${f(cy + r)} c ${f(cx - k)} ${f(cy + r)} ${f(cx - r)} ${f(cy + k)} ${f(cx - r)} ${f(cy)} c ${f(cx - r)} ${f(cy - k)} ${f(cx - k)} ${f(cy - r)} ${f(cx)} ${f(cy - r)} c ${f(cx + k)} ${f(cy - r)} ${f(cx + r)} ${f(cy - k)} ${f(cx + r)} ${f(cy)} c f`;
}
function roundRect(x, y, w, h, r) {
  const k = 0.5523 * r; const f = (v) => v.toFixed(2);
  return [`${f(x + r)} ${f(y)} m`, `${f(x + w - r)} ${f(y)} l`, `${f(x + w - r + k)} ${f(y)} ${f(x + w)} ${f(y + r - k)} ${f(x + w)} ${f(y + r)} c`, `${f(x + w)} ${f(y + h - r)} l`,
    `${f(x + w)} ${f(y + h - r + k)} ${f(x + w - r + k)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} c`, `${f(x + r)} ${f(y + h)} l`, `${f(x + r - k)} ${f(y + h)} ${f(x)} ${f(y + h - r + k)} ${f(x)} ${f(y + h - r)} c`,
    `${f(x)} ${f(y + r)} l`, `${f(x)} ${f(y + r - k)} ${f(x + r - k)} ${f(y)} ${f(x + r)} ${f(y)} c`, 'h'].join(' ');
}

/** A string for a PDF content stream: Windows-1252 bytes, with ( ) \ escaped. */
function pdfText(s, missing) {
  let out = '';
  for (const ch of String(s)) {
    const c = codeOf(ch, missing);
    if (c === 40 || c === 41 || c === 92) out += '\\' + String.fromCharCode(c);
    else if (c < 127) out += String.fromCharCode(c);
    else out += '\\' + c.toString(8).padStart(3, '0');
  }
  return out;
}
/** A string for the document's information (title): UTF-16 with a byte-order mark, as hex. */
const pdfUtf16 = (s) => '<FEFF' + [...String(s)].map((ch) => { const c = ch.codePointAt(0); if (c > 0xffff) { const v = c - 0x10000; return (0xd800 + (v >> 10)).toString(16).padStart(4, '0') + (0xdc00 + (v & 0x3ff)).toString(16).padStart(4, '0'); } return c.toString(16).padStart(4, '0'); }).join('').toUpperCase() + '>';
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function writePdf({ pages, root, title, lang, date, subject, version }) {
  const objs = []; // index = object number - 1
  const add = (body) => { objs.push(body); return objs.length; };
  const set = (n, body) => { objs[n - 1] = body; };
  const catalog = add(null); const pagesObj = add(null); const structRoot = add(null); const parentTree = add(null);
  const font1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const font2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const stream = (dict, data) => { const z = zlib.deflateSync(Buffer.from(data, 'latin1'), { level: 9 }); return { dict: `<< ${dict} /Length ${z.length} /Filter /FlateDecode >>`, data: z }; };
  const pageNums = [];
  pages.forEach((p, k) => {
    const content = add(stream('', p.ops.join('\n')));
    const num = add(null);
    pageNums.push(num); p.num = num; p.index = k;
    set(num, `<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${A4[0]} ${A4[1]}] /Resources << /Font << /F1 ${font1} 0 R /F2 ${font2} 0 R >> >> /Contents ${content} 0 R /StructParents ${k} /Tabs /S >>`);
  });
  set(pagesObj, `<< /Type /Pages /Kids [${pageNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  // Structure elements
  const assign = (e) => { e.num = add(null); e.kids.forEach((k) => { if (k.type) assign(k); }); };
  assign(root);
  const fill = (e, parentNum) => {
    const kids = e.kids.map((k) => (k.type ? `${k.num} 0 R` : `<< /Type /MCR /Pg ${k.page.num} 0 R /MCID ${k.mcid} >>`));
    set(e.num, `<< /Type /StructElem /S /${e.type} /P ${parentNum} 0 R${e.type === 'Document' ? ` /Lang (${lang})` : ''}${e.type === 'TH' ? ' /A << /O /Table /Scope /Column >>' : ''} /K [${kids.join(' ')}] >>`);
    e.kids.forEach((k) => { if (k.type) fill(k, e.num); });
  };
  fill(root, structRoot);
  set(parentTree, `<< /Nums [${pages.map((p, k) => `${k} [${p.parents.map((e) => `${e.num} 0 R`).join(' ')}]`).join(' ')}] >>`);
  set(structRoot, `<< /Type /StructTreeRoot /K ${root.num} 0 R /ParentTree ${parentTree} 0 R /ParentTreeNextKey ${pages.length} >>`);
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
  const stamp = d ? `D:${d[1]}${d[2]}${d[3]}120000Z` : '';
  const xmp = `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><dc:title><rdf:Alt><rdf:li xml:lang="${lang}">${xmlEsc(title)}</rdf:li></rdf:Alt></dc:title><dc:language><rdf:Bag><rdf:li>${lang}</rdf:li></rdf:Bag></dc:language><dc:creator><rdf:Seq><rdf:li>Dyson-Nestbox</rdf:li></rdf:Seq></dc:creator><pdf:Producer>Dyson-Nestbox</pdf:Producer></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="r"?>`;
  const xmpBuf = Buffer.from(xmp, 'utf8');
  const meta = add({ dict: `<< /Type /Metadata /Subtype /XML /Length ${xmpBuf.length} >>`, data: xmpBuf });
  set(catalog, `<< /Type /Catalog /Pages ${pagesObj} 0 R /StructTreeRoot ${structRoot} 0 R /MarkInfo << /Marked true >> /Lang (${lang}) /ViewerPreferences << /DisplayDocTitle true >> /Metadata ${meta} 0 R >>`);
  const info = add(`<< /Title ${pdfUtf16(title)} /Subject ${pdfUtf16(subject || '')} /Author (Dyson-Nestbox) /Creator (Dyson-Nestbox) /Producer (Dyson-Nestbox)${version ? ` /DysonNestboxVersion (${String(version).replace(/[^\w.-]/g, '')})` : ''}${stamp ? ` /CreationDate (${stamp}) /ModDate (${stamp})` : ''} >>`);
  // Write
  const parts = [Buffer.from('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  let pos = parts[0].length;
  const offsets = [];
  objs.forEach((o, k) => {
    offsets.push(pos);
    const head = Buffer.from(`${k + 1} 0 obj\n`, 'latin1');
    const tail = Buffer.from('\nendobj\n', 'latin1');
    const bodyBuf = typeof o === 'string' ? Buffer.from(o, 'latin1') : Buffer.concat([Buffer.from(o.dict + '\nstream\n', 'latin1'), o.data, Buffer.from('\nendstream', 'latin1')]);
    parts.push(head, bodyBuf, tail);
    pos += head.length + bodyBuf.length + tail.length;
  });
  const xref = [`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`, ...offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)].join('');
  parts.push(Buffer.from(`${xref}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${pos}\n%%EOF\n`, 'latin1'));
  return Buffer.concat(parts);
}
