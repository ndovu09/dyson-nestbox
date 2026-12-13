// The word check for reading books (1.19.0). Old books can use words for people that hurt today, rude
// words, or portray a group of people in a way a teacher should look at first. This list finds the words;
// a member of staff reads the page and decides – nothing is changed or hidden automatically, because a
// word on the list can be harmless (a "savage" storm, "Hell Gill" on a map) and a hurtful passage can use
// none of these words. The list is in the code so that schools can add to it in a pull request.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

// [category, pattern]. Patterns are matched as whole words (a few with endings), ignoring case.
//  slur  – a slur or a word for people that is hurtful today: always read the page.
//  dated – an outdated word for a group of people or a disability: read the page.
//  rude  – a swear word or rude word.
//  check – a group of people often portrayed unkindly in old tales: read how they are shown.
const WORDS = {
  en: [
    ['slur', 'niggers?|nigg?ah?s?|darkeys?|darkies|darky|pickaninn(y|ies)|golliwogs?|gollywogs?|coons?|sambos?|chinks?|japs?|wogs?|redskins?|injuns?|squaws?|half-breeds?|hottentots?|kaffirs?|coolies?|spades?(?= ?(man|men|woman))|savages?(?= (tribe|chief|men|people|race))'],
    ['dated', 'negro(es)?|negress(es)?|mulattos?|blackamoors?|savages|natives|chinamen|chinaman|orientals?|eskimos?|gipsy|gipsies|gypsy|gypsies|red indians?|cripples?|crippled|lame boy|idiots?|imbeciles?|morons?|lunatics?|midgets?|dwarfish|half-wits?|spastics?|retarded|deaf and dumb|deaf-and-dumb|dumb boy|dumb girl'],
    ['rude', 'damn(ed|ation)?|bloody|bastards?|bitch(es)?|arse|ass(es)?(?= ?(hole|hat))|shit|piss(ed)?|crap|bugger(s|ed)?|fuck\\w*'],
    ['check', 'jews?|jewess|jewish'],
  ],
  fr: [
    ['slur', 'nègres?|négresses?|négrillons?|bamboulas?|bougnoules?|youpins?|youtres?|bicots?|chinetoques?|peaux?-rouges?'],
    ['dated', 'sauvages|indigènes|mulâtres?|bohémiens?|bohémiennes?|romanichels?|esquimaux|esquimau|nains?|infirmes?|estropiés?|idiots?|crétins?|imbéciles?|débiles?|sourds?-muets?|fous|folles'],
    ['rude', 'merde|putains?|cons?|connards?|salauds?|salopes?|bordel|foutre|foutu|chiant|enculés?|crotte(?= alors)'],
    ['check', 'juifs?|juives?|judaïque'],
  ],
  de: [
    ['slur', 'neger(n|s|lein|kind|knabe|junge)?|nigger|mohrenkopf|mohren(könig|knabe)?|mohr|hottentotten?|kaffern?|kanaken?|rothäute|rothaut|schlitzaugen?'],
    ['dated', 'zigeuner(in|innen|n|kind|kinder|leben)?|wilden|wilde(?= (stämme|völker|männer))|eingeborenen?|eskimos?|indianer(n|in)?|mulatten?|zwerge(?=s? (mensch|wuchs))|krüppel|krüppelhaft|idioten?|schwachsinnig(e|en)?|taubstumm(e|en)?|irren?|verrückte'],
    ['rude', 'scheiße|scheisse|scheiß|scheiss|arsch(loch)?|verdammt(e|en|er)?|verflucht(e|en|er)?|mist(?=kerl|stück)|hure|blöde kuh|dreckskerl|teufel noch mal'],
    ['check', 'juden?|jüdin|jüdisch(e|en|er)?|judenkind'],
  ],
};
WORDS.lb = WORDS.de; // Luxembourgish books share the German list for now
const LETTER = '\\p{L}';
const compiled = {};
function patternsFor(lang) {
  const key = WORDS[lang] ? lang : 'en';
  if (!compiled[key]) {
    // English words also catch quoted English in other books; that is rare, so only the book's own list runs.
    compiled[key] = WORDS[key].map(([cat, src]) => [cat, new RegExp(`(?<!${LETTER})(?:${src})(?!${LETTER})`, 'giu')]);
  }
  return compiled[key];
}

/** Words to look at on one page: [{ word, category }], each word once. */
export function checkText(text, lang = 'en') {
  const found = new Map();
  const s = String(text || '');
  for (const [category, re] of patternsFor(lang)) {
    re.lastIndex = 0;
    for (const m of s.matchAll(re)) {
      const w = m[0].toLowerCase();
      if (!found.has(w)) found.set(w, category);
    }
  }
  return [...found].map(([word, category]) => ({ word, category }));
}

export const CATEGORIES = ['slur', 'dated', 'rude', 'check'];
