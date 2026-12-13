// Reading books from Project Gutenberg (1.19.0). The school's server downloads one book at a time when a
// member of staff asks for it (or reads the "HTML (zip)" file they downloaded themselves), keeps the story
// and its pictures, leaves out Project Gutenberg's licence pages, contents lists and the chapters the
// starter list says to drop, and cuts the story into pages that suit the age group.
// No outside libraries: a small, forgiving HTML reader and a small ZIP reader.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import zlib from 'node:zlib';
import { promisify } from 'node:util';
const inflateRaw = promisify(zlib.inflateRaw);

export const HOST = 'www.gutenberg.org';
export const htmlUrl = (n) => `https://${HOST}/cache/epub/${n}/pg${n}-images.html`;
export const baseUrl = (n) => `https://${HOST}/cache/epub/${n}/`;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  laquo: '«', raquo: '»', shy: '', copy: '©', middot: '·', bull: '•', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', times: '×', pound: '£', euro: '€', sect: '§',
  aelig: 'æ', AElig: 'Æ', oelig: 'œ', OElig: 'Œ', szlig: 'ß', thinsp: ' ', ensp: ' ', emsp: ' ', zwnj: '', zwj: '', lrm: '', rlm: '', dagger: '†', prime: '′', Prime: '″' };
const ACCENTS = { grave: '̀', acute: '́', circ: '̂', tilde: '̃', uml: '̈', ring: '̊', cedil: '̧' };
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);?/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n < 0x110000 && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '';
    }
    if (ENTITIES[e] !== undefined) return ENTITIES[e];
    const acc = /^([a-zA-Z])(grave|acute|circ|tilde|uml|ring|cedil)$/.exec(e);
    if (acc) return (acc[1] + ACCENTS[acc[2]]).normalize('NFC');
    return m;
  });
}

/** Text from bytes: UTF-8 unless the page says otherwise (older files are ISO-8859-1 or windows-1252). */
export function decodeHtml(buf) {
  const head = buf.subarray(0, 4096).toString('latin1');
  const cs = /charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1]?.toLowerCase();
  if (cs && cs !== 'utf-8' && cs !== 'utf8') { try { return new TextDecoder(cs === 'iso-8859-1' ? 'windows-1252' : cs).decode(buf); } catch {} }
  return new TextDecoder('utf-8').decode(buf);
}

const BLOCK = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'ul', 'ol', 'td', 'th', 'tr', 'table', 'blockquote', 'pre', 'section', 'article',
  'center', 'dd', 'dt', 'dl', 'figure', 'figcaption', 'hr', 'header', 'footer', 'body', 'caption', 'tbody', 'thead']);
const SKIP = new Set(['script', 'style', 'head', 'title', 'noscript', 'svg', 'math', 'object', 'iframe']);
const attr = (s, name) => {
  const m = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(s);
  return m ? decodeEntities(m[2] ?? m[3] ?? m[4] ?? '') : null;
};

/** The book's details from the page header: title, author, language. */
export function readMeta(html) {
  const meta = (name) => { const m = new RegExp(`<meta[^>]+name=["']${name}["'][^>]*>`, 'i').exec(html); return m ? attr(m[0], 'content') : null; };
  const head = html.slice(0, 60000).replace(/<[^>]+>/g, '\n');
  const line = (label) => decodeEntities(new RegExp(`^\\s*${label}\\s*:\\s*(.+)$`, 'mi').exec(head)?.[1] || '').trim();
  const title = meta('dc.title') || line('Title') || decodeEntities(/<title>([^<]*)<\/title>/i.exec(html)?.[1] || '').replace(/^The Project Gutenberg e?Book of\s*/i, '').replace(/,? by .*$/i, '');
  const author = meta('dc.creator') || line('Author');
  const lang = (meta('dc.language') || line('Language') || '').toLowerCase();
  const langCode = /^fr|french/.test(lang) ? 'fr' : /^de|german/.test(lang) ? 'de' : /^en|english/.test(lang) ? 'en' : lang.slice(0, 2);
  return { title: String(title || '').replace(/\s+/g, ' ').trim(), author: String(author || '').replace(/\s+/g, ' ').trim(), lang: langCode };
}

/** Just the story: between Project Gutenberg's START and END lines, without its licence. */
export function storyPart(html) {
  const start = /\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG E-?BOOK[^*]*\*\*\*/i.exec(html);
  const end = /\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG E-?BOOK[^*]*\*\*\*/i.exec(html);
  let s = html;
  if (start) s = s.slice(start.index + start[0].length);
  else { const b = /<body[^>]*>/i.exec(s); if (b) s = s.slice(b.index + b[0].length); }
  const e2 = end && start ? end.index - (start.index + start[0].length) : end ? end.index : -1;
  if (e2 >= 0) s = s.slice(0, e2);
  // Leftovers of the header and footer sections
  return s.replace(/<section[^>]*pg-(?:header|footer)[^>]*>[\s\S]*?<\/section>/gi, '');
}

/**
 * Blocks of the story in order: { type: 'h', level, text } | { type: 'p', text } | { type: 'img', src, alt }.
 * Page numbers, footnote anchors and "[Illustration]" placeholders are left out.
 */
export function toBlocks(html) {
  const blocks = [];
  let buf = '', heading = 0, pre = 0, skip = 0;
  const flush = () => {
    let text = buf.replace(/[ \t\r\f\v ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    buf = '';
    text = text.replace(/\[(?:Illustration|Illustrations?|Pg\.? ?\d+|Page \d+|Abbildung|Bild)[^\]]{0,200}\]/gi, '').trim();
    if (!text || /^[\s*.·•–—_-]*$/.test(text)) return;
    if (heading) blocks.push({ type: 'h', level: heading, text: text.replace(/\n+/g, ' ') });
    else blocks.push({ type: 'p', text });
  };
  // Page-number spans and footnote markers carry no story.
  const cleaned = html.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<span[^>]*class=["'][^"']*\bpagenum\b[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, '')
    .replace(/<a[^>]*class=["'][^"']*\b(?:fnanchor|pginternal-footnote)\b[^"']*["'][^>]*>[\s\S]*?<\/a>/gi, '');
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>|([^<]+)/g;
  let m;
  while ((m = re.exec(cleaned))) {
    if (m[4] !== undefined) {
      if (skip) continue;
      const text = decodeEntities(m[4]);
      buf += pre ? text : text.replace(/\s+/g, ' ');
      continue;
    }
    const close = m[1] === '/';
    const tag = m[2].toLowerCase();
    if (SKIP.has(tag)) { if (!/\/\s*$/.test(m[3])) skip += close ? -1 : 1; if (skip < 0) skip = 0; continue; }
    if (skip) continue;
    if (tag === 'br') { buf += '\n'; continue; }
    if (tag === 'img' && !close) {
      flush();
      const src = attr(m[3], 'src');
      if (src && !/^data:/i.test(src)) blocks.push({ type: 'img', src, alt: (attr(m[3], 'alt') || attr(m[3], 'title') || '').replace(/^\[?Illustration:?\s*|\]$/gi, '').trim() });
      continue;
    }
    if (/^h[1-6]$/.test(tag)) {
      flush();
      heading = close ? 0 : Number(tag[1]);
      continue;
    }
    if (tag === 'pre') { flush(); pre += close ? -1 : 1; if (pre < 0) pre = 0; continue; }
    if (BLOCK.has(tag)) flush();
  }
  flush();
  return blocks;
}

const LISTS = /^(contents|table of contents|list of illustrations|illustrations|list of plates|table des matières|table des gravures|inhalt|inhaltsverzeichnis|verzeichnis der bilder)\.?$/i;
const NOTES = /^(transcriber'?s? notes?|footnotes|notes|note du transcripteur|anmerkungen)\.?$/i;
const wordRe = (w) => new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'iu');
const listLike = (b) => b.type === 'p' && b.text.split('\n').every((l) => (l.match(/\S+/g) || []).length <= 14);

/**
 * Leave out contents lists and lists of pictures (just the list), transcriber's notes, and the chapters the
 * starter list names (with everything under them, up to the next chapter of the same level).
 */
export function dropSections(blocks, drop = []) {
  const res = (drop || []).map(wordRe);
  const out = [];
  let skipLevel = 0, inList = false;
  for (const b of blocks) {
    if (b.type === 'h') {
      inList = false;
      if (skipLevel && b.level > skipLevel) continue;
      skipLevel = 0;
      const text = b.text.trim();
      if (LISTS.test(text)) { inList = true; continue; }
      if (NOTES.test(text) || res.some((r) => r.test(text))) { skipLevel = b.level; continue; }
    }
    if (skipLevel) continue;
    if (inList) { if (listLike(b)) continue; inList = false; }
    out.push(b);
  }
  // A contents list without a heading: many short lines that end in page numbers.
  return out.filter((b) => !(b.type === 'p' && b.text.split('\n').length > 4 && b.text.split('\n').filter((l) => /(\d+|[ivxlc]+)\.?\s*$/i.test(l.trim())).length > b.text.split('\n').length * 0.7));
}

export const WORDS_PER_PAGE = { '5-6': 45, '7-8': 120, '9-10': 220 };
const countWords = (s) => (String(s).match(/\S+/g) || []).length;

/**
 * Pages: { text, image: { src, alt } | null }. A heading starts a page; a picture starts a page and the words
 * after it go with it; a page holds about as many words as the age group reads comfortably.
 */
export function paginate(blocks, { age = '', maxPages = 800 } = {}) {
  const limit = WORDS_PER_PAGE[age] || 180;
  const pages = [];
  let cur = null;
  const fresh = () => ({ parts: [], words: 0, image: null, onlyHeadings: true });
  const push = () => { if (cur && (cur.parts.length || cur.image)) pages.push({ text: cur.parts.join('\n\n'), image: cur.image }); cur = fresh(); };
  cur = fresh();
  for (const b of blocks) {
    if (pages.length >= maxPages) break;
    if (b.type === 'h') {
      if (!(cur.onlyHeadings && !cur.image)) push();
      cur.parts.push('# ' + b.text);
      continue;
    }
    if (b.type === 'img') {
      // In Project Gutenberg's books a picture comes before the words it goes with.
      if (cur.image || cur.words > 0) push();
      cur.image = { src: b.src, alt: b.alt };
      continue;
    }
    // Text
    const n = countWords(b.text);
    if (cur.words && cur.words + n > limit) push();
    if (n > limit * 1.6) {
      // A very long paragraph is split at sentence ends.
      const sentences = b.text.match(/[^.!?…]+[.!?…]+["'’”»)]*\s*|[^.!?…]+$/g) || [b.text];
      let part = '';
      for (const s of sentences) {
        if (part && countWords(part) + countWords(s) > limit) { cur.parts.push(part.trim()); cur.words += countWords(part); cur.onlyHeadings = false; push(); part = ''; }
        part += s;
      }
      if (part.trim()) { cur.parts.push(part.trim()); cur.words += countWords(part); cur.onlyHeadings = false; }
      continue;
    }
    cur.parts.push(b.text);
    cur.words += n;
    cur.onlyHeadings = false;
  }
  push();
  return pages.slice(0, maxPages);
}

/** Where a picture lives: only on Project Gutenberg, only under the book's own folder. */
export function pictureUrl(src, ebook) {
  let u;
  try { u = new URL(src, baseUrl(ebook)); } catch { return null; }
  if (u.protocol !== 'https:' || u.hostname !== HOST) return null;
  if (!u.pathname.startsWith(`/cache/epub/${ebook}/`) && !u.pathname.startsWith(`/files/${ebook}/`)) return null;
  if (!/\.(jpe?g|png|gif)$/i.test(u.pathname)) return null;
  return u.href;
}

/** Width and height of a JPEG, PNG or GIF, or null. */
export function imageSize(buf) {
  if (buf.length > 24 && buf.toString('latin1', 1, 4) === 'PNG') return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (buf.length > 10 && buf.toString('latin1', 0, 4) === 'GIF8') return { w: buf.readUInt16LE(6), h: buf.readUInt16LE(8) };
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

/**
 * The files in a ZIP (stored or deflated), as Map(name → Buffer). Limits: 400 files, 120 MB unpacked.
 * Used for Project Gutenberg's "Download HTML (zip)" file when the server cannot reach the site.
 */
export function readZip(buf, { maxFiles = 400, maxBytes = 120 * 1024 * 1024 } = {}) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not_zip');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  if (count > maxFiles) throw new Error('zip_too_many_files');
  const files = new Map();
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad_zip');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    if (name.endsWith('/')) continue;
    total += usize;
    if (total > maxBytes) throw new Error('zip_too_large');
    if (off + 30 > buf.length || buf.readUInt32LE(off) !== 0x04034b50) throw new Error('bad_zip');
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const data = buf.subarray(start, start + csize);
    if (method === 0) files.set(name, Buffer.from(data));
    else if (method === 8) files.set(name, zlib.inflateRawSync(data, { maxOutputLength: Math.max(usize, 1) + 1024 }));
  }
  return files;
}

/**
 * 1.25.0: the same, unpacking in Node's worker pool instead of on the main thread, so a large book file does not
 * hold up everyone else's requests while it is unpacked.
 */
export async function readZipAsync(buf, { maxFiles = 400, maxBytes = 120 * 1024 * 1024 } = {}) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not_zip');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  if (count > maxFiles) throw new Error('zip_too_many_files');
  const files = new Map();
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad_zip');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    if (name.endsWith('/')) continue;
    total += usize;
    if (total > maxBytes) throw new Error('zip_too_large');
    if (off + 30 > buf.length || buf.readUInt32LE(off) !== 0x04034b50) throw new Error('bad_zip');
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const data = buf.subarray(start, start + csize);
    if (method === 0) files.set(name, Buffer.from(data));
    else if (method === 8) files.set(name, await inflateRaw(data, { maxOutputLength: Math.max(usize, 1) + 1024 }));
  }
  return files;
}

/** The story's HTML file in a Project Gutenberg ZIP, and the folder its pictures are relative to. */
export function htmlInZip(files) {
  const names = [...files.keys()].filter((n) => /\.x?html?$/i.test(n) && !/(^|\/)(__MACOSX|\.)/.test(n));
  names.sort((a, b) => (files.get(b).length - files.get(a).length));
  const name = names[0];
  if (!name) return null;
  return { name, dir: name.includes('/') ? name.slice(0, name.lastIndexOf('/') + 1) : '' };
}

/** A picture's path inside the ZIP, resolved like a browser would, or null if it points outside. */
export function zipPath(dir, src) {
  if (/^[a-z]+:/i.test(src) || src.startsWith('/')) return null;
  const parts = (dir + src.split(/[?#]/)[0]).split('/');
  const out = [];
  for (const p of parts) { if (p === '..') { if (!out.length) return null; out.pop(); } else if (p && p !== '.') out.push(p); }
  try { return decodeURIComponent(out.join('/')); } catch { return out.join('/'); }
}

/** Loose title match: the downloaded book must be the one on the list. */
export function sameTitle(a, b) {
  const norm = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\b(the|a|an|le|la|les|l|der|die|das|de|of|by)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y || x.includes(y) || y.includes(x)) return true;
  const wx = new Set(x.split(' ')), wy = y.split(' ');
  return wy.filter((w) => wx.has(w)).length >= Math.ceil(Math.min(wx.size, wy.length) * 0.6);
}
