// Moving a whole library in and out (1.20.0): CSV and Excel files with any column names (Reading Cloud,
// Accelerated Reader and most library systems can export one), MARC 21 (.mrc) and MARCXML. What each column
// holds is guessed from its name; the librarian checks the guess before anything is imported.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { readZip } from '../books/gutenberg.js';
import { parseIso2709, parseMarcXml, recordToTitle } from './marc.js';

// ---- Reading files ----------------------------------------------------------------------------------------
/** A CSV or tab-separated text → { head, rows }. The separator is whichever of , ; tab the first line uses most. */
export function parseTable(text) {
  text = String(text || '').replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  const count = (c) => firstLine.split(c).length - 1;
  const delim = [['\t', count('\t')], [';', count(';')], [',', count(',')]].sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch;
    } else if (ch === '"' && cell === '') q = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  const head = (rows.shift() || []).map((h) => h.trim());
  return { head, rows: rows.map((r) => head.map((_, i) => String(r[i] ?? '').trim().replace(/^'(?=[=+\-@])/, ''))) };
}

const xmlText = (s) => String(s).replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()] ?? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))));
/** The first sheet of an .xlsx file → { head, rows }. */
export function parseXlsx(buf) {
  const files = readZip(buf, { maxFiles: 200, maxBytes: 60 * 1024 * 1024 });
  const shared = [];
  const ss = files.get('xl/sharedStrings.xml');
  if (ss) for (const m of ss.toString('utf8').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) shared.push([...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((x) => xmlText(x[1])).join(''));
  const sheetName = [...files.keys()].filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10))[0];
  if (!sheetName) throw new Error('bad_xlsx');
  const xml = files.get(sheetName).toString('utf8');
  const col = (ref) => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
  const grid = [];
  for (const rm of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const cm of rm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1]; const inner = cm[2] || '';
      const ref = (attrs.match(/\br="([A-Z]+)\d+"/) || [])[1];
      const type = (attrs.match(/\bt="(\w+)"/) || [])[1];
      let v = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      if (type === 's') v = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') v = [...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((x) => xmlText(x[1])).join('');
      else v = v === undefined ? '' : xmlText(v);
      row[ref ? col(ref) : row.length] = String(v).trim();
    }
    if (row.some((c) => c)) grid.push(Array.from(row, (c) => c ?? ''));
  }
  const head = (grid.shift() || []).map((h) => String(h).trim());
  return { head, rows: grid.map((r) => head.map((_, i) => r[i] ?? '')) };
}

/** What a file is: 'marc' (ISO 2709), 'marcxml', 'xlsx' or 'table'. */
export function sniffFormat(buf, name = '') {
  const head = buf.subarray(0, 400).toString('latin1');
  if (buf[0] === 0x50 && buf[1] === 0x4b) return 'xlsx';
  if (/^\s*(<\?xml|<)/.test(head.replace(/^﻿|^ï»¿/, '')) && /record|collection|marc/i.test(buf.subarray(0, 4000).toString('utf8'))) return 'marcxml';
  if (/^\d{5}[a-z ][a-z][a-z ]/.test(head) && buf.includes(0x1e)) return 'marc';
  if (/\.mrc$/i.test(name)) return 'marc';
  return 'table';
}

export function readMarc(buf, fmt) { return fmt === 'marc' ? parseIso2709(buf) : parseMarcXml(buf.toString('utf8')); }

// ---- Guessing columns -------------------------------------------------------------------------------------
// Names library systems use for each field (compared in small letters, without punctuation).
export const FIELD_NAMES = {
  isbn: ['isbn', 'isbn13', 'isbn 13', 'isbn10', 'isbn 10', 'ean', 'isbn issn', 'isbn ean'],
  title: ['title', 'book title', 'title proper', 'resource title', 'item title'],
  subtitle: ['subtitle', 'sub title', 'other title'],
  author: ['author', 'authors', 'author s', 'main author', 'creator', 'author name', 'writer', 'auteur', 'autor', 'verfasser'],
  illustrator: ['illustrator', 'illustrators', 'illustrated by', 'illustrateur', 'illustrator in'],
  publisher: ['publisher', 'publisher name', 'publishers', 'editeur', 'éditeur', 'verlag'],
  year: ['year', 'publication year', 'pub year', 'publication date', 'date published', 'published', 'copyright', 'year published', 'annee', 'année', 'jahr'],
  lang: ['language', 'lang', 'langue', 'sprache'],
  age: ['interest age', 'interest level', 'age', 'age range', 'reading age', 'audience', 'target audience', 'il'],
  level: ['book level', 'reading level', 'atos', 'atos book level', 'bl', 'level', 'zpd', 'lexile', 'book band', 'band', 'ar level'],
  shelfmark: ['classification', 'dewey', 'dewey number', 'shelfmark', 'shelf mark', 'class mark', 'classmark', 'call number', 'callnumber', 'spine label', 'class number', 'class no', 'cote'],
  series: ['series', 'series title', 'collection title', 'série', 'serie', 'reihe'],
  pages: ['pages', 'page count', 'no of pages', 'number of pages', 'pagination', 'extent'],
  summary: ['summary', 'description', 'abstract', 'blurb', 'notes', 'note', 'résumé', 'resume', 'zusammenfassung'],
  price: ['price', 'price eur', 'price (eur)', 'list price', 'replacement cost', 'replacement price', 'cost', 'value', 'prix', 'preis'],
  subjects: ['subject', 'subjects', 'keywords', 'genre', 'genres', 'topic', 'topics', 'category', 'categories'],
  extId: ['control number', 'record id', 'title id', 'resource id', 'bib id', 'biblio id', 'catalogue id', 'catalog id'],
  barcode: ['barcode', 'copy barcode', 'item barcode', 'accession', 'accession number', 'accession no', 'copy number', 'resource barcode', 'copy id', 'item id', 'book barcode'],
  location: ['location', 'shelf', 'site', 'collection', 'branch', 'room', 'shelf location'],
  status: ['status', 'copy status', 'item status', 'availability'],
  // Loans and library cards
  borrower: ['borrower', 'borrower name', 'pupil', 'pupil name', 'student', 'student name', 'name', 'full name', 'reader', 'patron', 'user'],
  firstName: ['first name', 'forename', 'given name', 'firstname', 'legal forename', 'preferred forename', 'prénom', 'prenom', 'vorname'],
  lastName: ['last name', 'surname', 'family name', 'lastname', 'legal surname', 'nom', 'nachname'],
  card: ['card', 'card number', 'library card', 'borrower barcode', 'borrower id', 'borrower number', 'patron barcode', 'patron id', 'upn', 'admission number', 'adno', 'pupil id', 'student id'],
  className: ['class', 'form', 'tutor group', 'reg group', 'registration group', 'year group', 'classe', 'klasse'],
  issued: ['issue date', 'date issued', 'issued', 'loan date', 'checkout date', 'checked out', 'date borrowed', 'borrowed'],
  due: ['due date', 'due', 'date due', 'return by', 'return date due'],
};
export const KIND_FIELDS = {
  catalogue: ['isbn', 'title', 'subtitle', 'author', 'illustrator', 'publisher', 'year', 'lang', 'age', 'level', 'shelfmark', 'series', 'pages', 'summary', 'subjects', 'price', 'extId', 'barcode', 'location', 'status'],
  loans: ['barcode', 'isbn', 'title', 'borrower', 'firstName', 'lastName', 'card', 'className', 'issued', 'due'],
  cards: ['borrower', 'firstName', 'lastName', 'className', 'card'],
};
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** For each field of this kind of import, the column that probably holds it (or -1). */
export function guessMapping(head, kind) {
  const names = head.map(norm);
  const used = new Set(); const map = {};
  for (const f of KIND_FIELDS[kind] || []) {
    const wanted = (FIELD_NAMES[f] || []).map(norm);
    let i = names.findIndex((n, k) => !used.has(k) && wanted.includes(n));
    if (i < 0) i = names.findIndex((n, k) => !used.has(k) && wanted.some((w) => w.length > 3 && (n.startsWith(w + ' ') || n.endsWith(' ' + w))));
    map[f] = i;
    if (i >= 0) used.add(i);
  }
  return map;
}
/** Which kind of file this looks like. */
export function guessKind(head) {
  const l = guessMapping(head, 'loans');
  const person = l.borrower >= 0 || l.card >= 0 || l.lastName >= 0;
  if (person && (l.due >= 0 || l.issued >= 0) && (l.barcode >= 0 || l.isbn >= 0)) return 'loans';
  const c = guessMapping(head, 'catalogue');
  if (c.title >= 0 || c.isbn >= 0) return 'catalogue';
  const k = guessMapping(head, 'cards');
  if (k.card >= 0 && (k.borrower >= 0 || k.lastName >= 0)) return 'cards';
  return 'catalogue';
}
/** A date in a CSV (2026-12-07, 07/12/2026, 07.12.2026, 7 Dec 2026, an Excel day number) → YYYY-MM-DD or ''. */
export function parseDay(s) {
  s = String(s || '').trim();
  if (!s) return '';
  let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return ymd(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/))) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return ymd(y, +m[2], +m[1]); } // day first (Europe and the UK)
  if (/^\d{5}(\.\d+)?$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000); return d.toISOString().slice(0, 10); }
  // 1.33.0: "7 Dec 2026" is read as local midnight, so its date is the local one – toISOString() (UTC) made it the
  // 6th on servers east of Greenwich, such as in Luxembourg (found by tests/library-import.test.js).
  const t = Date.parse(s);
  if (!Number.isFinite(t)) return '';
  const d = new Date(t);
  return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
function ymd(y, mo, d) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return '';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Rows as objects with the mapped fields only. */
export function mapRows(table, mapping) {
  return table.rows.map((r, n) => {
    const o = { _row: n + 2 };
    for (const [f, i] of Object.entries(mapping)) if (Number.isInteger(i) && i >= 0) o[f] = String(r[i] ?? '').trim();
    return o;
  });
}

/** MARC records → the same rows as a catalogue CSV (one per copy). */
export function marcRows(records, opts) {
  const rows = [];
  records.forEach((rec, n) => {
    const t = recordToTitle(rec, opts);
    if (!t.title) return;
    const { copies, ...title } = t;
    if (!copies.length) rows.push({ _row: n + 1, ...title });
    for (const c of copies) rows.push({ _row: n + 1, ...title, barcode: c.barcode, location: c.location, shelfmark: c.shelfmark || title.shelfmark });
  });
  return rows;
}

export const nameKey = norm;
