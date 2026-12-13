// MARC records for the school library (1.20.0), with no outside libraries. Reads and writes MARC 21 in the
// exchange format (ISO 2709, ".mrc") and as MARCXML, and reads UNIMARC as MARCXchange (what the
// Bibliothèque nationale de France sends). Library systems such as Reading Cloud export their catalogue in
// one of these, or as CSV (see transfer.js).
// A record: { leader, format: 'MARC21'|'UNIMARC', fields: [{ tag, value } | { tag, ind1, ind2, sub: [[code, value], …] }] }
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

const FT = 0x1e; const RT = 0x1d; const SD = 0x1f;

// ---- Reading --------------------------------------------------------------------------------------------
function decodeText(buf, utf8) {
  if (utf8) return buf.toString('utf8');
  // MARC-8 is rare in school exports; most systems that say MARC-8 really send Latin-1 or UTF-8.
  const s = buf.toString('utf8');
  return s.includes('�') ? buf.toString('latin1') : s;
}

/** ISO 2709 (.mrc): one or more records. Broken records are skipped and counted. */
export function parseIso2709(buf, { maxRecords = 50000 } = {}) {
  const records = []; let skipped = 0; let p = 0;
  while (p + 24 <= buf.length && records.length < maxRecords) {
    while (p < buf.length && (buf[p] === 0x0a || buf[p] === 0x0d || buf[p] === 0x20)) p++; // line breaks between records
    if (p + 24 > buf.length) break;
    const len = parseInt(buf.toString('latin1', p, p + 5), 10);
    const base = parseInt(buf.toString('latin1', p + 12, p + 17), 10);
    let end = Number.isFinite(len) && len > 24 ? p + len : buf.indexOf(RT, p) + 1;
    if (end <= p || end > buf.length) { const rt = buf.indexOf(RT, p); if (rt < 0) break; end = rt + 1; }
    try {
      const rec = buf.subarray(p, end);
      const leader = rec.toString('latin1', 0, 24);
      const utf8 = leader[9] === 'a';
      const dirEnd = rec.indexOf(FT, 24);
      const dataStart = Number.isFinite(base) && base > 24 ? base : dirEnd + 1;
      const fields = [];
      for (let d = 24; d + 12 <= dirEnd; d += 12) {
        const tag = rec.toString('latin1', d, d + 3);
        const flen = parseInt(rec.toString('latin1', d + 3, d + 7), 10);
        const start = parseInt(rec.toString('latin1', d + 7, d + 12), 10);
        let raw = rec.subarray(dataStart + start, dataStart + start + flen);
        if (raw[raw.length - 1] === FT) raw = raw.subarray(0, raw.length - 1);
        if (/^00\d$/.test(tag)) { fields.push({ tag, value: decodeText(raw, utf8) }); continue; }
        const text = decodeText(raw, utf8);
        const parts = text.split(String.fromCharCode(SD));
        const ind = parts.shift() || '  ';
        fields.push({ tag, ind1: ind[0] || ' ', ind2: ind[1] || ' ', sub: parts.filter(Boolean).map((x) => [x[0], x.slice(1)]) });
      }
      records.push({ leader, format: guessFormat(fields), fields });
    } catch { skipped++; }
    p = end;
  }
  return { records, skipped };
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescape = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m));
const attr = (s, name) => (s.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`)) || s.match(new RegExp(`\\b${name}\\s*=\\s*'([^']*)'`)) || [])[1];

/** MARCXML or MARCXchange (any namespace prefix), also wrapped in an SRU answer. */
export function parseMarcXml(text, { maxRecords = 50000 } = {}) {
  const re = /<(\/?)(?:[\w.-]+:)?(record|leader|controlfield|datafield|subfield)\b([^>]*?)(\/?)>/g;
  const stack = []; const records = []; let field = null; let m;
  const textAfter = (i) => { const j = text.indexOf('<', i); return unescape(text.slice(i, j < 0 ? undefined : j)); };
  while ((m = re.exec(text)) && records.length < maxRecords) {
    const [, close, name, attrs, selfClose] = m;
    if (name === 'record') {
      if (close) { const r = stack.pop(); if (r && (r.fields.length || r.leader)) records.push({ ...r, format: r.format || guessFormat(r.fields) }); }
      else if (!selfClose) stack.push({ leader: '', format: /UNIMARC/i.test(attr(attrs, 'format') || '') ? 'UNIMARC' : '', fields: [] });
      continue;
    }
    const rec = stack[stack.length - 1];
    if (!rec || close) continue;
    if (name === 'leader') rec.leader = textAfter(re.lastIndex);
    else if (name === 'controlfield') rec.fields.push({ tag: attr(attrs, 'tag') || '000', value: selfClose ? '' : textAfter(re.lastIndex) });
    else if (name === 'datafield') { field = { tag: attr(attrs, 'tag') || '999', ind1: attr(attrs, 'ind1') || ' ', ind2: attr(attrs, 'ind2') || ' ', sub: [] }; rec.fields.push(field); }
    else if (name === 'subfield' && field && !selfClose) field.sub.push([attr(attrs, 'code') || 'a', textAfter(re.lastIndex)]);
  }
  return { records, skipped: 0 };
}

/** UNIMARC puts the title in 200; MARC 21 in 245. */
function guessFormat(fields) {
  const tags = new Set(fields.map((f) => f.tag));
  return tags.has('200') && !tags.has('245') ? 'UNIMARC' : 'MARC21';
}

// ---- From a record to a library title ---------------------------------------------------------------------
const subs = (rec, tag, code) => rec.fields.filter((f) => f.tag === tag && f.sub).flatMap((f) => f.sub.filter(([c]) => c === code).map(([, v]) => v.trim())).filter(Boolean);
const first = (rec, tag, code) => subs(rec, tag, code)[0] || '';
const ctrl = (rec, tag) => rec.fields.find((f) => f.tag === tag && 'value' in f)?.value || '';
const tidy = (s) => String(s || '').replace(/\s+/g, ' ').replace(/[\s/:;,=.]+$/, '').replace(/^\[|\]$/g, '').trim();
const LANG3 = { eng: 'en', fre: 'fr', fra: 'fr', ger: 'de', deu: 'de', ltz: 'lb', por: 'pt', ita: 'it', spa: 'es', dut: 'nl', nld: 'nl' };
export const LANG_TO3 = { en: 'eng', fr: 'fre', de: 'ger', lb: 'ltz', pt: 'por', it: 'ita', es: 'spa', nl: 'dut' };
/** 1.22.0: a price in euros in cents (“EUR 12.00 (DE)”, “15,50 €”, “12 EUR”), or null – other currencies are not used. */
export function eurCents(text) {
  const m = String(text || '').match(/(?:EUR|€)\s*(\d{1,4}(?:[.,]\d{1,2})?)|(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:EUR|€)/i);
  if (!m) return null;
  const n = Math.round(parseFloat((m[1] || m[2]).replace(',', '.')) * 100);
  return n > 0 && n < 100000 ? n : null;
}
const firstPrice = (rec, tag, code) => { for (const v of subs(rec, tag, code)) { const c = eurCents(v); if (c) return c; } return null; };
const year = (s) => (String(s || '').match(/\b(1[5-9]\d\d|20\d\d)\b/) || [])[1] || '';
const pagesOf = (s) => { const n = parseInt((String(s || '').match(/(\d+)\s*(?:p|S|pages|Seiten)\b/i) || String(s || '').match(/(\d+)/) || [])[1], 10); return Number.isFinite(n) && n > 0 && n < 5000 ? n : null; };

/** "Rowling, J. K." → "J. K. Rowling"; "Saint-Exupéry" + "Antoine de" → "Antoine de Saint-Exupéry". */
export function naturalName(a, b = '') {
  a = tidy(a); b = tidy(b);
  if (b) return `${b} ${a}`.trim();
  const parts = a.split(',');
  if (parts.length === 2 && parts[1].trim()) return `${parts[1].trim()} ${parts[0].trim()}`;
  return a;
}
/** "Julia Donaldson" → "Donaldson, Julia" (for exports). */
export function sortName(s) {
  s = String(s || '').trim();
  if (!s || s.includes(',')) return s;
  const parts = s.split(/\s+/);
  if (parts.length < 2) return s;
  return `${parts[parts.length - 1]}, ${parts.slice(0, -1).join(' ')}`;
}

/** Holdings: where each copy's barcode is. 852 $p (standard), 876 $p, 952 $p (Koha), 949 $p. */
const COPY_TAGS = ['852', '876', '952', '949', '945'];
function copiesOf(rec, override) {
  const out = [];
  const spec = override && /^\d{3}[a-z0-9]$/.test(override) ? [[override.slice(0, 3), override[3]]] : COPY_TAGS.map((t) => [t, 'p']);
  for (const [tag, code] of spec) {
    for (const f of rec.fields.filter((x) => x.tag === tag && x.sub)) {
      const get = (c) => tidy(f.sub.find(([k]) => k === c)?.[1] || '');
      const barcode = get(code);
      if (!barcode) continue;
      const shelf = tag === '952' ? get('o') : [get('h'), get('i')].filter(Boolean).join(' ');
      const location = tag === '952' ? (get('c') || get('a')) : (get('c') || get('b'));
      out.push({ barcode: barcode.slice(0, 40), location: location.slice(0, 80), shelfmark: shelf.slice(0, 40) });
    }
    if (out.length) break;
  }
  return out;
}

export function recordToTitle(rec, { barcodeField } = {}) {
  if (rec.format === 'UNIMARC') {
    const a700 = rec.fields.find((f) => f.tag === '700' && f.sub);
    const ill = rec.fields.find((f) => (f.tag === '702' || f.tag === '701') && f.sub && f.sub.some(([c, v]) => c === '4' && v === '440'));
    const nm = (f) => (f ? naturalName(f.sub.find(([c]) => c === 'a')?.[1] || '', f.sub.find(([c]) => c === 'b')?.[1] || '') : '');
    return {
      isbn: first(rec, '010', 'a'), title: tidy(first(rec, '200', 'a')), subtitle: tidy(first(rec, '200', 'e')),
      author: nm(a700) || tidy(first(rec, '200', 'f')), illustrator: nm(ill),
      publisher: tidy(first(rec, '210', 'c') || first(rec, '214', 'c')), year: year(first(rec, '210', 'd') || first(rec, '214', 'd') || first(rec, '100', 'a').slice(9, 13)),
      lang: LANG3[first(rec, '101', 'a')] || '', pages: pagesOf(first(rec, '215', 'a')), summary: tidy(first(rec, '330', 'a')).slice(0, 2000),
      series: tidy(first(rec, '225', 'a')), shelfmark: tidy(first(rec, '676', 'a')), subjects: subs(rec, '606', 'a').map(tidy).slice(0, 8).join('; '),
      age: '', level: '', priceCents: firstPrice(rec, '010', 'd'), extId: ctrl(rec, '001').trim(), copies: copiesOf(rec, barcodeField),
    };
  }
  const f008 = ctrl(rec, '008');
  const ill = rec.fields.find((f) => f.tag === '700' && f.sub && f.sub.some(([c, v]) => (c === 'e' && /illustr/i.test(v)) || (c === '4' && v === 'ill')));
  const reading = rec.fields.find((f) => f.tag === '526' && f.sub);
  return {
    isbn: first(rec, '020', 'a'), title: tidy(first(rec, '245', 'a')), subtitle: tidy(first(rec, '245', 'b')),
    author: naturalName(first(rec, '100', 'a') || first(rec, '110', 'a')), illustrator: ill ? naturalName(ill.sub.find(([c]) => c === 'a')?.[1] || '') : '',
    publisher: tidy(first(rec, '264', 'b') || first(rec, '260', 'b')), year: year(first(rec, '264', 'c') || first(rec, '260', 'c') || f008.slice(7, 11)),
    lang: LANG3[first(rec, '041', 'a')] || LANG3[f008.slice(35, 38)] || '', pages: pagesOf(first(rec, '300', 'a')), summary: tidy(first(rec, '520', 'a')).slice(0, 2000),
    series: tidy(first(rec, '490', 'a') || first(rec, '830', 'a')), shelfmark: tidy(first(rec, '082', 'a') || first(rec, '092', 'a') || first(rec, '090', 'a')),
    subjects: subs(rec, '650', 'a').map(tidy).slice(0, 8).join('; '),
    age: tidy(first(rec, '521', 'a')).slice(0, 20), level: reading ? tidy(reading.sub.find(([c]) => c === 'c')?.[1] || '') : '',
    priceCents: firstPrice(rec, '020', 'c'), extId: ctrl(rec, '001').trim(), copies: copiesOf(rec, barcodeField),
  };
}

// ---- Writing ---------------------------------------------------------------------------------------------
/** A library title and its copies as a MARC 21 record (with one 852 holdings field per copy). */
export function titleToRecord(t, copies = []) {
  const dewey = /^\d{3}(\.\d+)?$/.test(t.shelfmark || '');
  const f008 = (`${(t.created_at || '').slice(2, 4)}${(t.created_at || '').slice(5, 7)}${(t.created_at || '').slice(8, 10)}`.padEnd(6, '0')
    + (t.year ? 's' + String(t.year).slice(0, 4).padEnd(4, 'u') : 'nuuuu') + '    ' + 'xx ' + ' '.repeat(17) + (LANG_TO3[t.lang] || 'und') + ' d').slice(0, 40).padEnd(40, ' ');
  const F = (tag, ind1, ind2, pairs) => { const sub = pairs.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '').map(([c, v]) => [c, String(v)]); return sub.length ? { tag, ind1, ind2, sub } : null; };
  const fields = [
    { tag: '001', value: `nestbox-${t.id}` },
    { tag: '008', value: f008 },
    t.isbn || t.price_cents ? F('020', ' ', ' ', [['a', t.isbn], ['c', t.price_cents ? `EUR ${(t.price_cents / 100).toFixed(2)}` : '']]) : null,
    t.lang ? F('041', '0', ' ', [['a', LANG_TO3[t.lang] || t.lang]]) : null,
    dewey ? F('082', '0', '4', [['a', t.shelfmark]]) : null,
    t.author ? F('100', '1', ' ', [['a', sortName(t.author)], ['e', 'author']]) : null,
    F('245', t.author ? '1' : '0', '0', [['a', t.title], ['b', t.subtitle]]),
    t.publisher || t.year ? F('264', ' ', '1', [['b', t.publisher], ['c', t.year]]) : null,
    t.pages ? F('300', ' ', ' ', [['a', `${t.pages} pages`]]) : null,
    t.series ? F('490', '0', ' ', [['a', t.series]]) : null,
    t.summary ? F('520', ' ', ' ', [['a', t.summary]]) : null,
    t.age ? F('521', ' ', ' ', [['a', t.age]]) : null,
    t.level ? F('526', '0', ' ', [['a', 'Reading level'], ['c', t.level]]) : null,
    ...String(t.subjects || '').split(';').map((s) => s.trim()).filter(Boolean).map((s) => F('650', ' ', '4', [['a', s]])),
    t.illustrator ? F('700', '1', ' ', [['a', sortName(t.illustrator)], ['e', 'illustrator']]) : null,
    ...copies.map((c) => F('852', ' ', ' ', [['b', c.location], ['h', t.shelfmark], ['p', c.barcode], ['x', c.status !== 'available' && c.status !== 'loaned' ? c.status : '']])),
  ].filter(Boolean);
  return { leader: '     nam a22     4i 4500', format: 'MARC21', fields };
}

export function writeIso2709(records) {
  const out = [];
  for (const rec of records) {
    const dir = []; const data = []; let pos = 0;
    for (const f of rec.fields) {
      const body = 'value' in f ? Buffer.from(f.value, 'utf8')
        : Buffer.from((f.ind1 || ' ') + (f.ind2 || ' ') + f.sub.map(([c, v]) => String.fromCharCode(SD) + c + String(v).replace(/[\x1d\x1e\x1f]/g, ' ')).join(''), 'utf8');
      const chunk = Buffer.concat([body, Buffer.from([FT])]);
      dir.push(f.tag + String(chunk.length).padStart(4, '0') + String(pos).padStart(5, '0'));
      data.push(chunk); pos += chunk.length;
    }
    const dirBuf = Buffer.from(dir.join('') + String.fromCharCode(FT), 'latin1');
    const base = 24 + dirBuf.length;
    const total = base + pos + 1;
    const l = (rec.leader || '     nam a22     4i 4500').padEnd(24, ' ').split('');
    l.splice(0, 5, ...String(total).padStart(5, '0'));
    l[9] = 'a'; l[10] = '2'; l[11] = '2';
    l.splice(12, 5, ...String(base).padStart(5, '0'));
    l.splice(20, 4, '4', '5', '0', '0');
    out.push(Buffer.from(l.join(''), 'latin1'), dirBuf, ...data, Buffer.from([RT]));
  }
  return Buffer.concat(out);
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
export function writeMarcXml(records) {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<collection xmlns="http://www.loc.gov/MARC21/slim">'];
  for (const rec of records) {
    lines.push('  <record>', `    <leader>${esc((rec.leader || '').padEnd(24, ' ').slice(0, 24))}</leader>`);
    for (const f of rec.fields) {
      if ('value' in f) lines.push(`    <controlfield tag="${esc(f.tag)}">${esc(f.value)}</controlfield>`);
      else lines.push(`    <datafield tag="${esc(f.tag)}" ind1="${esc(f.ind1 || ' ')}" ind2="${esc(f.ind2 || ' ')}">${f.sub.map(([c, v]) => `<subfield code="${esc(c)}">${esc(v)}</subfield>`).join('')}</datafield>`);
    }
    lines.push('  </record>');
  }
  lines.push('</collection>', '');
  return lines.join('\n');
}
