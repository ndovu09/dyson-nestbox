// ISBNs and looking a book up by its ISBN (1.20.0). Only the ISBN leaves the school's server: it asks the
// catalogues below itself, so no pupil's or teacher's address is ever sent to them. Covers are copied to the
// school's server, so pupils' devices only ever load pictures from the school.
// SPDX-License-Identifier: EUPL-1.2
import { parseMarcXml, recordToTitle } from './marc.js';

/** Digits (and a final X) of what was scanned or typed; an EAN-13 with a price add-on keeps its first 13. */
export function normaliseIsbn(raw) {
  let s = String(raw || '').toUpperCase().replace(/[^0-9X]/g, '');
  if (s.length === 18 || s.length === 15) s = s.slice(0, 13); // 978… + 5-digit or 2-digit add-on
  if (s.length === 10 && isValid10(s)) return to13(s);
  if (s.length === 13 && /^97[89]\d{10}$/.test(s) && isValid13(s)) return s;
  return null;
}
function isValid10(s) {
  if (!/^\d{9}[\dX]$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += (s[i] === 'X' ? 10 : Number(s[i])) * (10 - i);
  return sum % 11 === 0;
}
function isValid13(s) {
  let sum = 0;
  for (let i = 0; i < 13; i++) sum += Number(s[i]) * (i % 2 ? 3 : 1);
  return sum % 10 === 0;
}
function to13(s10) {
  const core = '978' + s10.slice(0, 9);
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(core[i]) * (i % 2 ? 3 : 1);
  return core + ((10 - (sum % 10)) % 10);
}
/** For catalogues that still file older books under the 10-digit number. */
export function to10(s13) {
  if (!/^978\d{10}$/.test(s13)) return null;
  const core = s13.slice(3, 12);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(core[i]) * (10 - i);
  const c = (11 - (sum % 11)) % 11;
  return core + (c === 10 ? 'X' : String(c));
}

// ---- Where to look --------------------------------------------------------------------------------------
// Each source: url for an ISBN, the hosts it (and its redirects) may use, and how to read the answer.
const json = (buf) => { try { return JSON.parse(buf.toString('utf8')); } catch { return null; } };
const LANG2 = { en: 'en', fr: 'fr', de: 'de', lb: 'lb', pt: 'pt', it: 'it', es: 'es', nl: 'nl' };

export const SOURCES = {
  openlibrary: {
    name: 'Open Library',
    url: (isbn) => `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`,
    hosts: ['openlibrary.org'],
    read(buf, isbn) {
      const d = json(buf)?.[`ISBN:${isbn}`];
      if (!d?.title) return null;
      return {
        title: d.title, subtitle: d.subtitle || '', author: (d.authors || []).map((a) => a.name).join(', '),
        publisher: (d.publishers || []).map((p) => p.name).join(', '), year: (String(d.publish_date || '').match(/\d{4}/) || [''])[0],
        pages: Number(d.number_of_pages) || null, subjects: (d.subjects || []).slice(0, 6).map((s) => s.name).join('; '),
        cover: d.cover?.large || d.cover?.medium || `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`,
      };
    },
  },
  bnf: {
    name: 'Bibliothèque nationale de France',
    url: (isbn) => `https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=${encodeURIComponent(`bib.isbn adj "${isbn}"`)}&recordSchema=unimarcXchange&maximumRecords=1`,
    hosts: ['catalogue.bnf.fr'],
    read(buf) { const r = parseMarcXml(buf.toString('utf8')).records[0]; return r ? marcHit(r) : null; },
  },
  dnb: {
    name: 'Deutsche Nationalbibliothek',
    url: (isbn) => `https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&query=${encodeURIComponent(`num=${isbn}`)}&recordSchema=MARC21-xml&maximumRecords=1`,
    hosts: ['services.dnb.de'],
    read(buf) { const r = parseMarcXml(buf.toString('utf8')).records[0]; return r ? marcHit(r) : null; },
  },
  google: {
    name: 'Google Books',
    url: (isbn) => `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&maxResults=1`,
    hosts: ['www.googleapis.com'],
    read(buf) {
      const v = json(buf)?.items?.[0]?.volumeInfo;
      if (!v?.title) return null;
      const img = v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || '';
      return {
        title: v.title, subtitle: v.subtitle || '', author: (v.authors || []).join(', '), publisher: v.publisher || '',
        year: (String(v.publishedDate || '').match(/\d{4}/) || [''])[0], pages: Number(v.pageCount) || null, lang: LANG2[v.language] || '',
        summary: String(v.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2000),
        subjects: (v.categories || []).join('; '), cover: img ? img.replace(/^http:/, 'https:').replace(/&edge=curl/, '') : '',
      };
    },
  },
};
export const SOURCE_KEYS = Object.keys(SOURCES);
export const COVER_HOSTS = ['covers.openlibrary.org', '.archive.org', 'books.google.com', 'books.googleusercontent.com'];

function marcHit(rec) {
  const t = recordToTitle(rec);
  if (!t.title) return null;
  const { copies, extId, ...rest } = t;
  return rest;
}

const FIELDS = ['title', 'subtitle', 'author', 'illustrator', 'publisher', 'year', 'lang', 'pages', 'summary', 'series', 'subjects', 'shelfmark', 'age', 'level'];

/**
 * Ask the school's chosen sources at the same time; the first one (in the school's order) that knows the book
 * gives each field, later ones fill what is missing. `get(url, hosts, maxBytes)` → Buffer (app.fetchUrl).
 */
export async function lookupIsbn(isbn, sources, get) {
  const keys = sources.filter((k) => SOURCES[k]);
  const answers = await Promise.all(keys.map(async (k) => {
    try { return SOURCES[k].read(await get(SOURCES[k].url(isbn), SOURCES[k].hosts, 2 * 1024 * 1024), isbn); } catch { return null; }
  }));
  const found = {}; const from = []; const covers = [];
  answers.forEach((a, i) => {
    if (!a) return;
    from.push(keys[i]);
    for (const f of FIELDS) if ((found[f] === undefined || found[f] === '' || found[f] === null) && a[f]) found[f] = a[f];
    if (a.cover) covers.push(a.cover);
  });
  if (!from.length) return null;
  return { isbn, ...found, covers, from };
}
