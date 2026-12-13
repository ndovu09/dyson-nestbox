// Decodable stories (1.24.0): short books for each phonics set, written for Dyson Nestbox. Every word in a story can be
// read with the sounds of its set and the sets before it, or is a tricky word already taught. Words that are not in
// the word lists of content.js are listed under "extra", written sound by sound, so a test can check them – and so a
// child can tap any word to see and hear its sounds.
// Original texts – no published reading scheme's stories, characters or pictures are used.
// Luxembourgish and French stories: please have a teacher of the language read them through; schools can hide any
// story and write their own.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { PHONICS, parseWord, setOfWord, soundIndex } from './content.js';

const S = (set, title, pages, extra = []) => ({ set, title, pages: pages.map(([text, pic = '']) => ({ text, pic })), extra });

export const STORIES = {
  en: [
    S(0, 'An ant', [
      ['Pip sat in a pit.', '🧒'],
      ['An ant sat in the pit.', '🐜'],
      ['The ant nips Pip.', '😮'],
      ['Pip taps the ant.', '👆'],
      ['Pip naps. The ant sits.', '😴'],
    ], ['P·i·p', 'a', 'a·n', 'n·i·p·s', 't·a·p·s', 'n·a·p·s', 's·i·t·s']),
    S(1, 'Dad and Tom', [
      ['Dad and Tom go to the pond.', '🏞️'],
      ['Tom dips a mop in the pond.', '🧹'],
      ['A cod! It snaps at the mop.', '🐟'],
      ['Dad and Tom go into the camp.', '🏕️'],
      ['Tom naps on a mat. Dad naps on a cot.', '😴'],
    ], ['D·a·d', 'T·o·m', 'a·n·d', 'd·i·p·s', 'a', 'c·o·d', 's·n·a·p·s', 'o·n', 'm·a·t', 'n·a·p·s']),
    S(2, 'The red bus', [
      ['The red bus is at the stop.', '🚌'],
      ['Mum and Ben get on the bus.', '👩'],
      ['The bus hums. It bumps and rocks.', '🛣️'],
      ['Ben has a nap on Mum.', '😴'],
      ['We get to the pond!', '🦆'],
    ], ['i·s', 's·t·o·p', 'M·u·m', 'a·n·d', 'B·e·n', 'g·e·t', 'o·n', 'h·u·m·s', 'b·u·m·p·s', 'r·o·ck·s', 'h·a·s', 'a']),
    S(3, 'The fox and the hen', [
      ['A fox was in the hills.', '🦊'],
      ['The fox can smell a hen.', '👃'],
      ['The hen is on a log. She is quick.', '🐔'],
      ['The fox jumps, but the hen is fast.', '💨'],
      ['Yes! The hen is up a big hill. Well, well, well.', '⛰️'],
    ], ['a', 'h·i·ll·s', 'a·n·d', 'c·a·n', 'i·s', 'o·n', 'qu·i·ck', 'j·u·m·p·s', 'b·u·t', 'f·a·s·t', 'u·p', 'b·i·g', 'w·e·ll']),
    S(4, 'My ship', [
      ['This is my ship. It has a long mast.', '⛵'],
      ['I sing a song on the deck.', '🎵'],
      ['Then I fish. I get a big fish!', '🎣'],
      ['Splash! The fish jumps back in.', '💦'],
      ['I think it said, "Thanks!"', '🐟'],
    ], ['i·s', 'h·a·s', 'a', 'm·a·s·t', 's·i·ng', 'o·n', 'd·e·ck', 'th·e·n', 'g·e·t', 'b·i·g', 's·p·l·a·sh', 'j·u·m·p·s', 'th·a·nk·s']),
    S(5, 'Night at the farm', [
      ['It is night at the farm.', '🌃'],
      ['The moon is high. The stars are bright.', '🌙'],
      ['An owl sits on the barn roof.', '🦉'],
      ['The sheep sleep. The goat is in the shed.', '🐑'],
      ['Down in the wood, a fox looks for food.', '🦊'],
      ['Hoot, hoot! The fox runs off.', '💨'],
    ], ['i·s', 's·t·ar·s', 'b·r·igh·t', 'a·n', 's·i·t·s', 'o·n', 'b·ar·n', 's·l·ee·p', 'w·oo#2·d', 'a', 'l·oo#2·k·s', 'h·oo·t', 'r·u·n·s', 'o·ff']),
    S(6, 'The snowman', [
      ['Today the snow is deep and white.', '❄️'],
      ['Jake and June make a snowman.', '⛄'],
      ['The snowman has a stone nose and a blue scarf.', '🧣'],
      ['Then the sun peeps out.', '☀️'],
      ['Oh no! The snowman is melting. Drip, drip, drip.', '💧'],
      ['What is left? A stone nose and a blue scarf.', '🪨'],
    ], ['t·o·d·ay', 'i·s', 'd·ee·p', 'a·n·d', 'wh·i_·t·_e', 'J·a_·k·_e', 'J·u_·n·_e', 'm·a_·k·_e', 'a', 's·n·ow#2·m·a·n', 'h·a·s', 's·t·o_·n·_e', 'n·o_·s·_e', 's·c·ar·f', 'th·e·n', 'p·ee·p·s', 'm·e·l·t·i·ng', 'd·r·i·p', 'l·e·f·t']),
  ],

  fr: [
    S(0, 'Rémi a ri', [
      ['Lili a lu.', '📖'],
      ['Rémi a ri.', '😂'],
      ['Le lama a ri.', '🦙'],
      ['La mule a ri.', '🫏'],
      ['Rémi a un ami : le lama !', '🦙'],
    ], ['L·i·l·i', 'R·é·m·i', 'a', 'r·i']),
    S(1, 'La tortue', [
      ['La tortue est sur le sofa.', '🐢'],
      ['Papa est sur le vélo.', '🚲'],
      ['Lili a la purée et la tomate.', '🍅'],
      ['La tortue a vu la tomate !', '👀'],
      ['Lili, la tortue a la tomate !', '🐢'],
    ], ['s·u·r', 'L·i·l·i', 'a', 'v·u']),
    S(2, 'Le chat de Jules', [
      ['Jules a un chat.', '🐱'],
      ['Le chat de Jules a une cabane.', '🛖'],
      ['Le chat a vu le chocolat de Jules.', '🍫'],
      ['Il a pris le chocolat !', '😼'],
      ['Le chat est malade. Il a mal.', '🤢'],
    ], ['J·u·l·e·s°', 'a', 'd·e', 'v·u', 'p·r·i·s°', 'm·a·l·a·d·e', 'm·a·l']),
    S(3, 'Le lapin et le loup', [
      ['Un lapin est dans le jardin.', '🐰'],
      ['Il a un bonbon rond.', '🍬'],
      ['Un loup est dans le jardin !', '🐺'],
      ['Le lapin court, court, court.', '💨'],
      ['Il va dans son trou.', '🕳️'],
      ['Le loup a un bonbon ? Non !', '🙅'],
    ], ['a', 'r·on·d°', 'c·ou·r·t°', 'v·a', 's·on', 't·r·ou', 'n·on']),
    S(4, 'Le bateau de Papa', [
      ['Papa a un bateau.', '⛵'],
      ['Le bateau est sur la mer. Il fait chaud.', '🌊'],
      ['Papa et moi, nous allons pêcher.', '🎣'],
      ['Papa a un poisson !', '🐟'],
      ['Mais le poisson saute dans la mer.', '💦'],
      ['Papa rit. Moi aussi.', '😄'],
    ], ['a', 'd·e', 's·u·r', 'f·ai·t°', 'n·ou·s°', 'a·l·l°·on·s°', 'p·ê·ch·er', 'p·oi·s·s°·on', 's·au·t·e', 'r·i·t°']),
    S(5, 'Une nuit en montagne', [
      ['Il fait nuit sur la montagne.', '⛰️'],
      ['Un chien et une fille sont dans la neige.', '🐕'],
      ['Il fait froid. La fille a un pull bleu.', '🧶'],
      ['Le chien a beaucoup de poils.', '🐾'],
      ['Une étoile brille.', '⭐'],
      ['Le chien et la fille vont dormir.', '😴'],
    ], ['f·ai·t°', 's·u·r', 'en', 'f·r·oi·d°', 'a', 'p·u·l·l°', 'd·e', 'p·oi·l·s°', 'b·r·ill·e', 'v·on·t°', 'd·o·r·m·i·r']),
  ],

  de: [
    S(0, 'Lila', [
      ['Lisa und Oma.', '👵'],
      ['Oma ist lila.', '🟣'],
      ['Lisa ist lila.', '🟣'],
      ['Mama, Mama! Oma ist lila!', '😮'],
      ['Mama ist so lila.', '😄'],
    ], ['L·i·s·a']),
    S(1, 'Die Ente und der Turm', [
      ['Die Ente ist am Turm.', '🦆'],
      ['Tim ist im Turm.', '🗼'],
      ['Tim ruft: Ente, Ente!', '📣'],
      ['Die Ente ruft: Nanu, Tim!', '🦆'],
      ['Tim malt die Ente.', '🖍️'],
    ], ['T·i·m', 'r·u·f·t', 'N·a·n·u', 'm·a·l·t']),
    S(2, 'Bodo und der Hase', [
      ['Das ist Bodo, der Hund.', '🐕'],
      ['Bodo ist im Wald.', '🌲'],
      ['Im Wald ist der Hase.', '🐰'],
      ['Bodo rast los. Der Hase ist weg!', '💨'],
      ['Wo ist der Hase?', '❓'],
      ['Da! Der Hase ist im Gras.', '🌱'],
    ], ['B·o·d·o', 'r·a·s·t', 'l·o·s', 'w·e·g', 'w·o', 'd·a', 'G·r·a·s']),
    S(3, 'Die Eule und die Maus', [
      ['Es ist Nacht. Der Mond ist da.', '🌙'],
      ['Die Eule ist im Baum.', '🦉'],
      ['Sie schaut. Sie ruft: Schuhu!', '👀'],
      ['Eine Maus ist im Laub.', '🐭'],
      ['Die Maus ist leise. Die Eule sieht sie nicht.', '🤫'],
      ['Die Maus lacht. Sie ist schlau!', '😄'],
    ], ['E·s', 'N·a·ch·t', 'M·o·n·d', 'd·a', 'sch·au·t', 'r·u·f·t', 'Sch·u·h·u', 'L·au·b', 'l·ei·s·e', 's·ie·h°·t', 'l·a·ch·t', 'sch·l·au']),
    S(4, 'Der Frosch und die Krone', [
      ['Ein Frosch ist am Teich.', '🐸'],
      ['Da ist der König. Er hat eine Krone.', '👑'],
      ['Plumps! Die Krone ist im Teich.', '💦'],
      ['Der Frosch springt in den Teich.', '🐸'],
      ['Er bringt die Krone zum König.', '👑'],
      ['Der König ist froh. Danke, Frosch!', '😄'],
    ], ['T·ei·ch#2', 'd·a', 'K·r·o·n·e', 'P·l·u·m·p·s', 'sp·r·i·ng·t', 'i·n', 'd·e·n', 'b·r·i·ng·t', 'z·u·m', 'f·r·o·h°', 'D·a·nk·e']),
    S(5, 'Mimi im Schnee', [
      ['Im Winter fällt Schnee.', '❄️'],
      ['Die Katze Mimi sitzt am Fenster.', '🐱'],
      ['Mimi will hinaus.', '🚪'],
      ['Der Schnee ist kalt an den Pfoten.', '🐾'],
      ['Schnell rennt Mimi zurück ins Haus.', '🏠'],
      ['Da ist es warm. Mimi schläft.', '😴'],
    ], ['W·i·n·t·er', 'f·ä·ll·t', 'Sch·n·ee', 'M·i·m·i', 's·i·tz·t', 'F·e·n·st·er', 'w·i·ll', 'h·i·n·au·s', 'k·a·l·t', 'a·n', 'd·e·n', 'Pf·o·t·e·n', 'Sch·n·e·ll', 'r·e·nn·t', 'z·u·r·ü·ck', 'i·n·s', 'd·a', 'e·s', 'w·a·r·m', 'sch·l·ä·f·t']),
  ],

  lb: [
    S(0, 'Mama, Mimi a Lisa', [
      ['Mama.', '👩'],
      ['Mimi.', '👧'],
      ['Lisa.', '👧'],
      ['Mama, Mimi a Lisa.', '👩‍👧‍👧'],
      ['Mama, Mimi, Lisa a Lama!', '🦙'],
    ], ['M·i·m·i', 'L·i·s·a', 'a']),
    S(1, 'Foto', [
      ['Mama ass um Sofa.', '🛋️'],
      ['Papa ass um Moto.', '🏍️'],
      ['Do! Do ass en Ufo!', '🛸'],
      ['Mama, Papa: Foto, Foto!', '📷'],
      ['Ech an du, mam Ufo op der Foto!', '🤳'],
    ], ['u·m', 'P·a·p·a', 'D·o', 'e·n', 'm·a·m', 'o·p', 'd·e·r']),
    S(2, 'De Bodo', [
      ['Do ass de Bodo, en Hond.', '🐕'],
      ['De Bodo ass am Gras.', '🌱'],
      ['Am Gras ass d’Kaz.', '🐱'],
      ['Hop! D’Kaz ass um Bam.', '🌳'],
      ['Den Hond ass net um Bam!', '🐕'],
    ], ['D·o', 'd·e', 'B·o·d·o', 'e·n', 'a·m', 'G·r·a·s', 'd', 'H·o·p', 'u·m', 'd·e·n']),
    S(3, 'Owend', [
      ['Et ass Owend.', '🌆'],
      ['De Mound ass do.', '🌙'],
      ['D’Kou ass um Feld. D’Kou ass frou.', '🐄'],
      ['Den Hues ass um Feld. Den Hues ass frou.', '🐰'],
      ['Wat ass dat? Eng Eil!', '🦉'],
    ], ['E·t', 'O·w·e·n·d', 'd·e', 'd·o', 'd', 'u·m', 'F·e·l·d', 'f·r·ou', 'd·e·n', 'd·a·t', 'Ei·l']),
    S(4, 'De Fësch', [
      ['Am Séi ass e Fësch.', '🐟'],
      ['De Fësch ass rout. Hien ass séier.', '💨'],
      ['Do ass e Kand. Et sicht de Fësch.', '🧒'],
      ['Mee de Fësch ass fort!', '💦'],
      ['Schued!', '😮'],
    ], ['A·m', 'S·éi', 'e', 'd·e', 'r·ou·t', 's·éi·e·r', 'D·o', 'E·t', 's·i·ch#2·t', 'M·ee', 'f·o·r·t', 'Sch·ue·d']),
    S(5, 'D’Bella', [
      ['Mir hunn e Päerd.', '🐴'],
      ['D’Päerd heescht Bella.', '🐴'],
      ['D’Bella ass brong a wäiss.', '🤎'],
      ['Mir ginn op d’Wiss.', '🌾'],
      ['D’Bella frësst Gras.', '🌱'],
      ['Duerno schléift d’Bella am Stall.', '😴'],
    ], ['h·u·nn', 'e', 'd', 'h·ee·sch·t', 'B·e·ll·a', 'b·r·o·ng', 'a', 'w·äi·ss', 'g·i·nn', 'o·p', 'W·i·ss', 'f·r·ë·ss·t', 'G·r·a·s', 'D·ue·r·n·o', 'sch·l·éi·f·t', 'a·m', 'St·a·ll']),
  ],
};

/** Words of a text, as a reader meets them: letters only, so "d’Kaz" is "d" and "Kaz". */
export const storyWords = (text) => String(text).split(/[^\p{L}]+/u).filter(Boolean);

/**
 * What a reader on `set` can read: every word list entry and tricky word up to that set, plus `extra` (sound by sound).
 * → Map of lower-case word → { parts, tricky, set }.
 */
export function readableWords(lang, set, extra = [], ownWords = []) {
  const idx = soundIndex(lang);
  const out = new Map();
  (PHONICS[lang]?.sets || []).slice(0, set + 1).forEach((s, i) => {
    for (const raw of s.words) { const w = parseWord(raw); out.set(w.text.toLowerCase(), { parts: w.parts, set: i }); }
    for (const tw of s.tricky || []) if (!out.has(tw.toLowerCase())) out.set(tw.toLowerCase(), { tricky: true, set: i });
  });
  for (const raw of [...ownWords, ...extra]) {
    const at = setOfWord(lang, raw, idx);
    const w = parseWord(raw);
    if (at >= 0 && at <= set && !out.has(w.text.toLowerCase())) out.set(w.text.toLowerCase(), { parts: w.parts, set: at });
  }
  return out;
}

/** Words of a story a reader on its set could not yet read (for the tests, and for teachers writing their own). */
export function storyProblems(lang, story, ownWords = []) {
  const ok = readableWords(lang, story.set, story.extra, ownWords);
  const bad = new Map();
  for (const p of [{ text: story.title }, ...story.pages]) for (const w of storyWords(p.text)) if (!ok.has(w.toLowerCase()) && !bad.has(w.toLowerCase())) bad.set(w.toLowerCase(), w);
  return [...bad.values()];
}

/**
 * A word that is not in the lists, split into the longest sounds taught up to `set` (letters left to right).
 * → parts, or null if some letters are not taught yet. A split word is not proof the word is decodable ("was"
 * splits into w-a-s), so teachers are asked to check such words.
 */
export function segment(lang, word, set) {
  const idx = soundIndex(lang);
  const sounds = [...idx.values()].filter((g) => g.set <= set && !g.id.includes('-'));
  const byText = new Map();
  for (const g of sounds) { const k = g.display.toLowerCase(); if (!byText.has(k)) byText.set(k, g.id); }
  const keys = [...byText.keys()].sort((a, b) => b.length - a.length);
  const lower = word.toLowerCase();
  const parts = [];
  for (let i = 0; i < lower.length;) {
    const k = keys.find((x) => lower.startsWith(x, i));
    if (!k) return null;
    parts.push({ t: word.slice(i, i + k.length), id: byText.get(k) });
    i += k.length;
  }
  return parts;
}

/** For a teacher's own story: words using sounds not taught yet, and words to check by eye. */
export function storyCheck(lang, story, ownWords = []) {
  const notTaught = [], check = [];
  for (const w of storyProblems(lang, story, ownWords)) (segment(lang, w, story.set) ? check : notTaught).push(w);
  return { problems: [...notTaught, ...check], notTaught, check };
}

/** A story ready to show: each page as words with their sounds (or marked tricky) and the spaces and marks between. */
export function storyOut(lang, story, ownWords = []) {
  const ok = readableWords(lang, story.set, story.extra, ownWords);
  const page = (text) => String(text).split(/([^\p{L}]+)/u).filter((x) => x !== '').map((tok) => {
    if (!/\p{L}/u.test(tok)) return { gap: tok };
    const w = ok.get(tok.toLowerCase());
    if (!w) { const parts = segment(lang, tok, story.set); return parts ? { word: tok, parts, unchecked: true } : { word: tok, unknown: true }; }
    if (w.tricky) return { word: tok, tricky: true };
    // keep the reader's capitals: map the parts back onto the word as written
    let i = 0;
    const parts = w.parts.map((p) => { const seg = tok.slice(i, i + p.t.length); i += p.t.length; return { ...p, t: seg || p.t }; });
    return { word: tok, parts };
  });
  return { title: story.title, set: story.set, titleWords: page(story.title), pages: story.pages.map((p) => ({ pic: p.pic, words: page(p.text) })) };
}
