// The languages a school's own content can be in (1.44.0): task instructions, "I can" lines, spelling lists, books
// and the task library. Each school chooses its own (Admin → Settings → School); a Luxembourg school keeps English,
// French, German and Luxembourgish, a Gambian school can add the national languages of its pupils. This is not the
// language of the interface: buttons and menus stay in en, fr, de, lb, pt, it (web/i18n). No page and no network
// here, so the server and the browser use the same list.
// The Gambian languages are the seven of The Gambia's "Learning in Language Policy 2025–2030" (MoBSE), with their
// ISO 639 codes; names are written as the policy writes them.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

/** code → name, in the order they are offered. Names are written as speakers of the language write them where it is usual. */
export const CONTENT_LANGS = {
  en: 'English', fr: 'Français', de: 'Deutsch', lb: 'Lëtzebuergesch', pt: 'Português', it: 'Italiano',
  dyo: 'Jola', mnk: 'Mandinka', mfv: 'Manjak', fuc: 'Pulaar', srr: 'Serer', snk: 'Soninke (Sarahule)', wo: 'Wolof',
};
/** Languages a school has when it has chosen none: the four of Luxembourg, as before 1.44.0. */
export const DEFAULT_CONTENT_LANGS = ['en', 'fr', 'de', 'lb'];
/** Languages with a spoken voice in most browsers; for the others, teachers record words themselves. */
export const VOICED = ['en', 'fr', 'de', 'pt', 'it'];
export const isContentLang = (c) => Object.hasOwn(CONTENT_LANGS, c);

/**
 * A school's languages from what is stored (a JSON list, or nothing): known codes only, each once, in the catalogue's
 * order, never empty. English stays first when chosen.
 */
export function cleanContentLangs(stored) {
  let list = stored;
  if (typeof list === 'string') { try { list = JSON.parse(list || '[]'); } catch { list = []; } }
  const set = new Set((Array.isArray(list) ? list : []).filter((c) => typeof c === 'string' && isContentLang(c)));
  const out = Object.keys(CONTENT_LANGS).filter((c) => set.has(c));
  return out.length ? out : [...DEFAULT_CONTENT_LANGS];
}

/**
 * The best voice in a list for a language, or null: the exact locale first, then the same language (the whole first part
 * of the tag – "mnk" never matches Mongolian "mn", "srr" never Serbian "sr"), a voice on the device before one online.
 * `voices` is speechSynthesis.getVoices() or anything with { lang, localService }.
 */
export function pickVoice(voices, want) {
  const norm = (s) => String(s || '').toLowerCase().replace('_', '-');
  const w = norm(want || 'en'), base = w.split('-')[0];
  const same = (v) => norm(v.lang) === w, lang = (v) => norm(v.lang).split('-')[0] === base;
  const list = Array.isArray(voices) ? voices : [];
  return list.find((v) => same(v) && v.localService) || list.find(same) || list.find((v) => lang(v) && v.localService) || list.find(lang) || null;
}

/** { code: name } for a list of codes, in that order. */
export const langNames = (codes) => Object.fromEntries(codes.filter(isContentLang).map((c) => [c, CONTENT_LANGS[c]]));
