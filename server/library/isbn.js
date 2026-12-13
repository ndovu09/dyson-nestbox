// ISBNs and looking a book up by its ISBN (1.20.0). Only the ISBN leaves the school's server: it asks the
// catalogues below itself, so no pupil's or teacher's address is ever sent to them. Covers are copied to the
// school's server, so pupils' devices only ever load pictures from the school.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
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
// Each source: `look(isbn, get, opts)` asks the catalogue (only its own hosts) and returns what it knows, or null.
// 1.22.0: several requests per source where that gives more (Open Library's description, Google's big covers),
// the Library of Congress, and prices in euros for lost books.
const json = (buf) => { try { return JSON.parse(buf.toString('utf8')); } catch { return null; } };
const LANG2 = { en: 'en', fr: 'fr', de: 'de', lb: 'lb', pt: 'pt', it: 'it', es: 'es', nl: 'nl' };
const MB2 = 2 * 1024 * 1024;
const clean = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, '’').replace(/\s+/g, ' ').trim().slice(0, 2000);
const yearOf = (s) => (String(s || '').match(/\d{4}/) || [''])[0];
const marcSource = (name, hosts, urls) => ({
  name, hosts,
  async look(isbn, get) {
    for (const url of urls(isbn)) {
      const r = parseMarcXml((await get(url, hosts, MB2)).toString('utf8')).records[0];
      if (r) return marcHit(r);
    }
    return null;
  },
});

export const SOURCES = {
  openlibrary: {
    name: 'Open Library',
    hosts: ['openlibrary.org'],
    async look(isbn, get) {
      const d = json(await get(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`, this.hosts, MB2))?.[`ISBN:${isbn}`];
      if (!d?.title) return null;
      const out = {
        title: d.title, subtitle: d.subtitle || '', author: (d.authors || []).map((a) => a.name).join(', '),
        publisher: (d.publishers || []).map((p) => p.name).join(', '), year: yearOf(d.publish_date),
        pages: Number(d.number_of_pages) || null, subjects: (d.subjects || []).slice(0, 6).map((s) => s.name).join('; '),
        covers: [d.cover?.large, `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`].filter(Boolean),
      };
      // 1.22.0: the description is kept on the edition or on the "work" (all editions of the book)
      try {
        const ed = json(await get(`https://openlibrary.org/isbn/${isbn}.json`, this.hosts, MB2));
        const desc = (x) => clean(typeof x === 'string' ? x : x?.value);
        out.summary = desc(ed?.description);
        const work = ed?.works?.[0]?.key;
        if (!out.summary && /^\/works\/OL\d+W$/.test(work || '')) out.summary = desc(json(await get(`https://openlibrary.org${work}.json`, this.hosts, MB2))?.description);
      } catch { /* the basic record is enough */ }
      return out;
    },
  },
  bnf: marcSource('Bibliothèque nationale de France', ['catalogue.bnf.fr'], (isbn) => [
    `https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=${encodeURIComponent(`bib.isbn adj "${isbn}"`)}&recordSchema=unimarcXchange&maximumRecords=1`]),
  dnb: marcSource('Deutsche Nationalbibliothek', ['services.dnb.de'], (isbn) => [
    `https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&query=${encodeURIComponent(`num=${isbn}`)}&recordSchema=MARC21-xml&maximumRecords=1`]),
  // 1.22.0: many American (and British) children's books there carry a short summary. Older books are filed under
  // the 10-digit ISBN, so that is tried when the 13-digit one finds nothing.
  loc: marcSource('Library of Congress', ['lx2.loc.gov'], (isbn) => [isbn, to10(isbn)].filter(Boolean).map((n) =>
    `https://lx2.loc.gov/sru/lcdb?version=1.1&operation=searchRetrieve&query=${encodeURIComponent(`bath.isbn=${n}`)}&maximumRecords=1&recordSchema=marcxml`)),
  google: {
    name: 'Google Books',
    hosts: ['www.googleapis.com'],
    async look(isbn, get, { googleKey } = {}) {
      const key = googleKey ? `&key=${encodeURIComponent(googleKey)}` : '';
      const item = json(await get(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&maxResults=1${key}`, this.hosts, MB2))?.items?.[0];
      let v = item?.volumeInfo;
      if (!v?.title) return null;
      let sale = item.saleInfo;
      // 1.22.0: the volume itself has bigger pictures and the whole description
      if (/^[\w-]{6,20}$/.test(item.id || '')) {
        try { const full = json(await get(`https://www.googleapis.com/books/v1/volumes/${item.id}?${key.slice(1)}`, this.hosts, MB2)); if (full?.volumeInfo?.title) { v = { ...v, ...full.volumeInfo }; sale = full.saleInfo || sale; } } catch { /* the search answer is enough */ }
      }
      // 1.25.0: Google's terms (Google APIs Terms of Service §5(e)) do not allow keeping copies of its content, so
      // only the facts about the book are taken – never its description or cover pictures, which are kept here.
      const price = sale?.listPrice?.currencyCode === 'EUR' ? Math.round(Number(sale.listPrice.amount) * 100) || null : null;
      return {
        title: v.title, subtitle: v.subtitle || '', author: (v.authors || []).join(', '), publisher: v.publisher || '',
        year: yearOf(v.publishedDate), pages: Number(v.pageCount || v.printedPageCount) || null, lang: LANG2[v.language] || '',
        subjects: (v.categories || []).slice(0, 6).join('; '), priceCents: price,
      };
    },
  },
};
export const SOURCE_KEYS = Object.keys(SOURCES);
export const DEFAULT_SOURCES = ['openlibrary', 'bnf', 'dnb', 'loc', 'google'];
export const COVER_HOSTS = ['covers.openlibrary.org', '.archive.org']; // 1.25.0: no Google Books pictures

function marcHit(rec) {
  const t = recordToTitle(rec);
  if (!t.title) return null;
  const { copies, extId, ...rest } = t;
  return rest;
}

const FIELDS = ['title', 'subtitle', 'author', 'illustrator', 'publisher', 'year', 'lang', 'pages', 'series', 'subjects', 'shelfmark', 'age', 'level', 'priceCents'];

/**
 * Ask the school's chosen sources at the same time. The first one (in the school's order) that knows the book gives
 * each field and later ones fill what is missing – except (1.22.0) the description: the longest one in the book's
 * own language wins, so a full blurb beats a one-line note. `origin` says which source gave each field.
 * `get(url, hosts, maxBytes)` → Buffer (app.fetchUrl). Covers are ranked afterwards (rankCovers).
 */
export async function lookupIsbn(isbn, sources, get, opts = {}) {
  const keys = sources.filter((k) => SOURCES[k]);
  const answers = await Promise.all(keys.map(async (k) => {
    try { return await SOURCES[k].look(isbn, get, opts); } catch { return null; }
  }));
  const found = {}; const from = []; const origin = {}; const covers = [];
  answers.forEach((a, i) => {
    if (!a) return;
    from.push(keys[i]);
    for (const f of FIELDS) if ((found[f] === undefined || found[f] === '' || found[f] === null) && a[f]) { found[f] = a[f]; origin[f] = keys[i]; }
    for (const c of a.covers || (a.cover ? [a.cover] : [])) if (!covers.some((x) => x.url === c)) covers.push({ url: c, from: keys[i] });
  });
  if (!from.length) return null;
  const summaries = answers.map((a, i) => ({ text: a?.summary || '', lang: a?.lang || '', key: keys[i] })).filter((x) => x.text.length >= 20);
  const inLang = summaries.filter((x) => !found.lang || !x.lang || x.lang === found.lang);
  const best = (inLang.length ? inLang : summaries).sort((a, b) => b.text.length - a.text.length)[0];
  if (best) { found.summary = best.text; origin.summary = best.key; }
  return { isbn, ...found, covers: covers.map((c) => c.url), coverFrom: covers.map((c) => c.from), from, origin };
}

/** Width and height of a JPEG, PNG or WebP picture from its first bytes, or null. */
export function imageSize(buf) {
  if (!buf || buf.length < 24) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
    if (kind === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') { const b = buf.readUInt32LE(21); return { w: 1 + (b & 0x3fff), h: 1 + ((b >> 14) & 0x3fff) }; }
    return null;
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

/**
 * 1.22.0: fetch the candidate covers (at most 5) and put the biggest real picture first; placeholders (tiny files,
 * 1×1 pixels, broken pictures) are dropped. → [{ url, w, h, from }]
 */
export async function rankCovers(found, get) {
  const list = (found?.covers || []).slice(0, 5).map((url, i) => ({ url, from: found.coverFrom?.[i] || '' }));
  const sized = await Promise.all(list.map(async (c) => {
    try {
      const buf = await get(c.url, COVER_HOSTS, 3 * 1024 * 1024);
      if (!buf || buf.length < 1200) return null; // "no cover" placeholders are tiny
      const s = imageSize(buf);
      if (s && (s.w < 60 || s.h < 60)) return null;
      return { ...c, w: s?.w || 0, h: s?.h || 0 };
    } catch { return null; }
  }));
  return sized.filter(Boolean).sort((a, b) => b.w * b.h - a.w * a.h);
}
