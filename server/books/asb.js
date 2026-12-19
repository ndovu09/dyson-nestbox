// African Storybook books in English (1.43.0), for every school whatever its country. The African Storybook
// (africanstorybook.org, an initiative of Saide) publishes picture books by African writers and illustrators under
// Creative Commons licences. The Global African Storybook Project keeps their English text and their pictures on
// GitHub; server/books/african-storybook.json lists the stories a school can bring in – only CC BY ones whose
// pictures go on the right pages – with the SHA-256 of every file (tools/books/african_storybook_list.py builds it).
// A school's server fetches one story when a teacher asks for it, from that list's fixed commits only, and keeps
// nothing that does not match its SHA-256. Pupils never load anything from GitHub: the pictures are stored here.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ASB_HOSTS = ['raw.githubusercontent.com'];
export const LEVELS = [1, 2, 3, 4];
const HEX40 = /^[0-9a-f]{40}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const REPO = /^[a-z0-9-]+\/[a-z0-9-]+$/;
const DIR = /^[a-z]+\/$/;
const FILE = /^\d{4}_[a-z0-9._-]{1,120}\.md$/;
const IMAGE = /^\d{1,3}\.jpg$/;
const name = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 300);

/** Reads and checks the list. An entry that does not look right is left out, so a bad edit cannot open other addresses. */
export function readList(json) {
  const src = (x) => (x && REPO.test(x.repo) && HEX40.test(x.commit) && DIR.test(x.path) ? { repo: x.repo, commit: x.commit, path: x.path } : null);
  const text = src(json?.text), images = src(json?.images);
  if (!text || !images) return { text: null, images: null, books: [] };
  const seen = new Set();
  const books = (Array.isArray(json.books) ? json.books : []).filter((b) => b && /^\d{4}$/.test(b.id) && !seen.has(b.id) && FILE.test(b.file) && b.file.startsWith(b.id + '_')
    && HEX64.test(b.sha256) && typeof b.title === 'string' && b.title.trim() && b.licence === 'CC BY 4.0' && LEVELS.includes(b.level)
    && Array.isArray(b.images) && b.images.length >= 2 && b.images.length <= 60 && b.images.every((x) => Array.isArray(x) && IMAGE.test(x[0]) && HEX64.test(x[1]))
    && Number.isInteger(b.pages) && b.pages === b.images.length - 1 && seen.add(b.id))
    .map((b) => ({ id: b.id, file: b.file, sha256: b.sha256, title: name(b.title).slice(0, 200), text: name(b.text), pictures: name(b.pictures), translation: name(b.translation),
      adaptation: name(b.adaptation), licence: b.licence, level: b.level, pages: b.pages, words: Number(b.words) || 0, images: b.images.map(([f, s]) => [f, s]),
      translations: cleanTranslations(b) }));
  return { text, images, books };
}

/** 1.44.0: the same story in other languages, with the English story's pictures. Only languages on TRANSLATED. */
export const TRANSLATED = ['fr', 'pt'];
function cleanTranslations(b) {
  const out = {};
  for (const [lang, x] of Object.entries(b.translations && typeof b.translations === 'object' ? b.translations : {})) {
    if (!TRANSLATED.includes(lang) || !x || !FILE.test(x.file) || !x.file.startsWith(b.id + '_') || !HEX64.test(x.sha256) || typeof x.title !== 'string' || !x.title.trim()) continue;
    out[lang] = { file: x.file, sha256: x.sha256, title: name(x.title).slice(0, 200), translation: name(x.translation), words: Number(x.words) || 0 };
  }
  return out;
}
/** The languages a story can be read in: English and its translations. */
export const langsOf = (b) => ['en', ...Object.keys(b.translations || {})];

export const ASB = readList(JSON.parse(fs.readFileSync(path.join(here, 'african-storybook.json'), 'utf8')));

const raw = (src, rest) => `https://raw.githubusercontent.com/${src.repo}/${src.commit}/${src.path}${rest}`;
export const textUrl = (list, b, lang = 'en') => (lang === 'en' ? raw(list.text, b.file)
  : b.translations?.[lang] ? raw({ ...list.text, path: `${lang}/` }, b.translations[lang].file) : null);
/** The fields of a story in one language (title, file, checksum, translator), for the import and the credits. */
export const inLang = (b, lang = 'en') => (lang === 'en' ? { lang: 'en', title: b.title, file: b.file, sha256: b.sha256, translation: b.translation }
  : b.translations?.[lang] ? { lang, ...b.translations[lang] } : null);
export const imageUrl = (list, b, file) => raw(list.images, `${b.id}/${file}`);
export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/** The African Storybook's reading levels. The age band is only a starting point: children read at their own level. */
export const ageOf = (level) => (level <= 2 ? '5-6' : level === 3 ? '7-8' : '9-10');

/**
 * The pages of a story file: the text between the first and the last line "##" (after the last come the credits).
 * The lines were broken where the printed page broke them, so they are joined again; a new line starts only where a
 * sentence ends and the next line starts a new one.
 */
export function pagesFrom(md) {
  const parts = String(md).replace(/\r\n?/g, '\n').split(/^##[ \t]*$/m).slice(1, -1);
  return parts.map((part) => {
    const lines = part.split('\n').map((l) => l.trim()).filter(Boolean);
    let out = '';
    for (const l of lines) {
      if (!out) out = l;
      else if (/[.!?…]["”’)]?$/.test(out) && /^["“‘(]?[\p{Lu}\d]/u.test(l)) out += '\n' + l;
      else out += ' ' + l;
    }
    return out;
  });
}

/** The credits line pupils see on the last page. CC BY asks for the names, the licence, the source and the changes. */
export function creditsOf(b, lang = 'en') {
  const v = inLang(b, lang) || inLang(b);
  return [
    b.text && `Text: ${b.text}`,
    b.pictures && `Pictures: ${b.pictures}`,
    v.translation && `Translation: ${v.translation}`,
    b.adaptation && `Adaptation: ${b.adaptation}`,
    'From the African Storybook (africanstorybook.org), an initiative of Saide',
    'Licence: Creative Commons Attribution 4.0 (CC BY 4.0, creativecommons.org/licenses/by/4.0)',
    `Text and pictures as published by the Global African Storybook Project (github.com/global-asp), story ${b.id}${lang === 'en' ? '' : ` (${lang})`}; Dyson-Nestbox joined the lines of each page again`,
  ].filter(Boolean).join(' · ');
}
