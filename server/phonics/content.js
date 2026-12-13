// Phonics (1.23.0): the sounds taught in each language, in order, with words made only of sounds already taught.
// Dyson-Nestbox's own sequence – no published scheme is followed or copied. The idea of systematic synthetic phonics
// (teach a few sounds, blend them into words at once, read "alien" words to check decoding) comes from common
// practice, as seen in Read Write Inc. (Ruth Miskin) and Reading Eggs; none of their pictures, rhymes, mnemonics,
// cards, words lists or orders are used. Teachers can add their own words and hide any word here.
//
// A word is written sound by sound, with "·" between the sounds, then "|" and an emoji if it can be drawn:
//   "sh·i·p|🚢"   three sounds: sh, i, p
//   "c·a_·k·_e|🎂" a split sound (a-e): "a_" and "_e" belong together
//   "l·ou·p°|🐺"  "°" marks a silent letter (shown pale, no sound)
//   "ow#2"        the second sound of the same letters (snow, not cow)
// Capital letters are kept for display (German nouns); sounds are matched in small letters.
// Each sound has a hint word and picture, used when no teacher has recorded the sound yet.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

const G = (id, hint, pic, kind = 'd') => ({ id, hint, pic, kind });
const c = (id, hint, pic) => G(id, hint, pic, 'c');
const v = (id, hint, pic) => G(id, hint, pic, 'v');

export const PHONICS = {
  en: {
    sets: [
      { graphemes: [c('s', 'sun', '☀️'), v('a', 'ant', '🐜'), c('t', 'tent', '⛺'), c('p', 'pig', '🐷'), v('i', 'insect', '🐞'), c('n', 'net', '🥅')],
        words: ['s·a·t', 'p·a·t', 't·a·p|🚰', 'n·a·p', 'p·i·n|📌', 't·i·n|🥫', 's·i·t', 't·i·p', 'a·n·t|🐜', 'p·a·n|🍳', 'p·i·t', 'n·i·p', 'i·n', 'a·t', 'i·t', 's·n·a·p', 's·p·i·n'],
        tricky: ['the', 'I'], pseudo: ['t·a·s', 'n·a·s', 's·a·n', 'n·i·n', 'p·a·s'] },
      { graphemes: [c('m', 'moon', '🌙'), c('d', 'dog', '🐶'), c('g', 'goat', '🐐'), v('o', 'octopus', '🐙'), c('c', 'cat', '🐱'), c('k', 'kite', '🪁')],
        words: ['d·o·g|🐶', 'c·a·t|🐱', 'm·a·p|🗺️', 'p·i·g|🐷', 'c·a·p|🧢', 'm·o·p', 'p·o·t|🍲', 't·o·p', 'k·i·d', 'd·i·g', 'm·a·n|👨', 't·a·g|🏷️', 'c·o·t', 'g·a·p', 'm·i·n·t|🌿', 'p·o·n·d', 's·k·i·p', 'c·a·m·p|🏕️', 'd·o·t', 'c·o·g|⚙️', 'n·o·t'],
        tricky: ['to', 'no', 'go', 'into'], pseudo: ['k·a·g', 'g·o·k', 'd·o·m', 'm·i·g', 'p·o·d'] },
      { graphemes: [G('ck', 'duck', '🦆'), v('e', 'egg', '🥚'), v('u', 'umbrella', '☂️'), c('r', 'rabbit', '🐰'), c('h', 'hat', '🎩'), c('b', 'ball', '⚽')],
        words: ['d·u·ck|🦆', 's·o·ck|🧦', 'b·e·d|🛏️', 'h·e·n|🐔', 'b·u·s|🚌', 's·u·n|☀️', 'h·a·t|🎩', 'b·a·t|🦇', 'r·o·ck|🪨', 'r·e·d', 'b·u·g|🐛', 'n·e·t|🥅', 't·u·b|🛁', 'c·u·p|🥤', 'r·u·g', 'h·u·g|🤗', 'b·u·n', 'p·e·n|🖊️', 't·e·n|🔟', 'm·u·d', 'k·i·ck', 'b·a·ck', 'h·o·p', 'r·u·n', 'd·r·u·m|🥁', 'c·r·a·b|🦀', 't·r·u·ck|🚚', 'b·r·i·ck|🧱', 'n·e·ck', 'p·e·g'],
        tricky: ['he', 'she', 'we', 'me', 'be'], pseudo: ['h·e·g', 'r·u·d', 'b·e·ck', 'm·u·b', 'h·o·ck'] },
      { graphemes: [c('f', 'fish', '🐟'), G('ff', 'muffin', '🧁'), c('l', 'leaf', '🍃'), G('ll', 'bell', '🔔'), G('ss', 'dress', '👗'), c('j', 'jellyfish', '🪼'), c('v', 'van', '🚐'), c('w', 'web', '🕸️'), c('x', 'box', '📦'), c('y', 'yo-yo', '🪀'), c('z', 'zebra', '🦓'), G('zz', 'buzz', '🐝'), G('qu', 'queen', '👸')],
        words: ['f·a·n|🪭', 'f·o·x|🦊', 'b·o·x|📦', 'b·e·ll|🔔', 'd·o·ll|🪆', 'j·a·m', 'j·e·t|🛩️', 'v·a·n|🚐', 'w·e·b|🕸️', 'z·i·p|🤐', 'b·u·zz|🐝', 'qu·i·z', 'l·e·g|🦵', 'l·o·g|🪵', 's·i·x|6️⃣', 'y·e·s|✅', 'w·i·g', 'h·i·ll', 'f·i·zz', 'd·r·e·ss|👗', 'l·a·m·p|🪔', 'f·r·o·g|🐸', 'p·l·u·g|🔌', 'f·l·a·g|🚩', 's·m·e·ll', 'qu·a·ck', 'y·u·m', 'j·u·g', 'v·e·t', 'w·i·n·d|🌬️', 'c·l·i·ff', 'b·e·l·t', 'p·l·a·n·t|🪴'],
        tricky: ['was', 'you', 'they', 'all', 'are'], pseudo: ['v·o·ss', 'j·e·ll', 'w·u·x', 'y·i·ff', 'qu·o·z'] },
      { graphemes: [G('ch', 'chick', '🐥'), G('sh', 'ship', '🚢'), G('th', 'thumb', '👍'), G('ng', 'ring', '💍'), G('nk', 'skunk', '🦨')],
        words: ['ch·i·p', 'ch·i·ck|🐥', 'sh·i·p|🚢', 'f·i·sh|🐟', 'sh·e·ll|🐚', 'b·a·th|🛁', 'r·i·ng|💍', 'k·i·ng|👑', 'w·i·ng|🪽', 's·i·nk', 'p·i·nk|🩷', 'b·a·nk|🏦', 'th·i·n', 'th·i·ck', 'ch·e·s·t', 'sh·o·p|🏪', 'l·u·n·ch|🍱', 'm·o·th', 's·o·ng|🎵', 's·k·u·nk|🦨', 'th·i·nk|🤔', 'sh·e·d', 'b·r·u·sh|🪥', 'c·r·a·sh', 'ch·o·p', 'd·i·sh|🍽️', 'm·u·ch', 'w·i·sh', 'th·a·t', 'th·e·m', 'th·i·s', 'l·o·ng', 's·w·i·ng'],
        tricky: ['my', 'by', 'said', 'have', 'like'], pseudo: ['ch·e·g', 'sh·o·b', 'th·e·p', 'j·i·ng', 'v·u·nk'] },
      { graphemes: [G('ai', 'rain', '🌧️'), G('ee', 'tree', '🌳'), G('igh', 'light', '💡'), G('oa', 'boat', '⛵'), G('oo', 'moon', '🌙'), G('oo#2', 'book', '📖'), G('ar', 'car', '🚗'), G('or', 'fork', '🍴'), G('ur', 'turtle', '🐢'), G('ow', 'cow', '🐮'), G('oi', 'coin', '🪙'), G('ear', 'ear', '👂'), G('air', 'chair', '🪑'), G('er', 'tiger', '🐯')],
        words: ['r·ai·n|🌧️', 's·n·ai·l|🐌', 't·r·ee|🌳', 'b·ee|🐝', 'f·ee·t|🦶', 'l·igh·t|💡', 'n·igh·t|🌃', 'b·oa·t|⛵', 'g·oa·t|🐐', 'm·oo·n|🌙', 's·p·oo·n|🥄', 'b·oo#2·k|📖', 'f·oo#2·t', 'c·ar|🚗', 's·t·ar|⭐', 'f·or·k|🍴', 'c·or·n|🌽', 't·ur·n', 'c·ow|🐮', 'ow·l|🦉', 'c·oi·n|🪙', 'ear|👂', 'h·air', 'ch·air|🪑', 'f·ar·m|🚜', 'sh·ar·k|🦈', 'z·oo', 'f·oo·d', 'l·oo#2·k|👀', 'c·oo#2·k|🧑‍🍳', 's·ee·d|🌱', 'sh·ee·p|🐑', 't·ai·l', 't·oa·s·t|🍞', 'r·oo·f', 'b·ur·n', 'h·ur·t', 'd·ow·n', 't·ow·n', 'b·oi·l', 'oi·l|🛢️', 'n·ear', 'f·air', 'h·er', 'f·or', 'sh·or·t', 'h·igh', 'r·oa·d|🛣️', 'c·oa·t|🧥'],
        tricky: ['so', 'do', 'some', 'come', 'were', 'there'], pseudo: ['b·ai·m', 'f·ee·n', 'v·oa·t', 'p·ar·b', 'z·or·m', 'g·oo·t', 's·oi·b', 'j·ur·p'] },
      { graphemes: [G('ay', 'play', '🛝'), G('a-e', 'cake', '🎂'), G('ea', 'tea', '🍵'), G('ie', 'pie', '🥧'), G('i-e', 'bike', '🚲'), G('o-e', 'bone', '🦴'), G('u-e', 'cube', '🧊'), G('ou', 'cloud', '☁️'), G('ow#2', 'snow', '❄️'), G('ue', 'blue', '🔵'), G('ew', 'screw', '🔩'), G('aw', 'saw', '🪚'), G('au', 'astronaut', '🧑‍🚀'), G('ir', 'bird', '🐦'), G('ph', 'phone', '📱'), G('wh', 'whale', '🐳'), G('kn', 'knot', '🪢')],
        words: ['d·ay', 'p·l·ay|🛝', 'c·a_·k·_e|🎂', 's·n·a_·k·_e|🐍', 'b·i_·k·_e|🚲', 'k·i_·t·_e|🪁', 'h·o_·m·_e|🏠', 'b·o_·n·_e|🦴', 'c·u_·b·_e|🧊', 't·ea|🍵', 's·ea|🌊', 'p·ie|🥧', 'c·l·ou·d|☁️', 's·n·ow#2|❄️', 'b·l·ue|🔵', 'g·l·ue', 'n·ew|🆕', 's·aw|🪚', 'p·aw|🐾', 'b·ir·d|🐦', 'g·ir·l|👧', 'sh·ir·t|👕', 'ph·o_·n·_e|📱', 'wh·a_·l·_e|🐳', 'kn·o·t|🪢', 'l·au·n·ch', 'r·ow#2', 'b·l·ow#2', 't·ea·m', 'ea·t', 'l·ea·f|🍃', 'r·o_·p·_e', 't·u_·b·_e', 's·m·i_·l·_e|😊', 'm·ou·th|👄', 'r·ou·n·d', 'ou·t', 'f·l·ew', 'd·r·aw', 'c·l·aw', 'wh·ee·l|🛞'],
        tricky: ['little', 'one', 'what', 'people', 'oh', 'their', 'could'], pseudo: ['b·ay·m', 'l·a_·f·_e', 'z·o_·b·_e', 'w·ir·b', 'k·aw·n', 'p·ou·d', 'ch·ea·b'] },
    ],
  },

  fr: {
    sets: [
      { graphemes: [v('a', 'avion', '✈️'), v('i', 'île', '🏝️'), v('o', 'orange', '🍊'), v('u', 'lune', '🌙'), v('e', 'renard', '🦊'), v('é', 'éléphant', '🐘'), c('l', 'lion', '🦁'), c('m', 'moto', '🏍️'), c('r', 'rat', '🐀')],
        words: ['a·m·i|👫', 'l·a·m·a|🦙', 'r·i·r·e|😂', 'l·i·r·e|📖', 'r·a·m·e|🚣', 'm·u·r|🧱', 'r·u·e', 'm·u·l·e|🫏', 'l·i·m·e', 'm·i·m·e', 'm·a·r·e', 'é·m·u', 'l·u', 'l·a'],
        tricky: ['le', 'la', 'un'] },
      { graphemes: [c('s', 'soleil', '☀️'), G('s#2', 'rose', '🌹'), c('t', 'tomate', '🍅'), c('p', 'pomme', '🍎'), c('n', 'nid', '🪺'), c('v', 'vélo', '🚲'), c('f', 'feu', '🔥'), c('z', 'zèbre', '🦓')],
        words: ['v·é·l·o|🚲', 't·o·m·a·t·e|🍅', 'l·u·n·e|🌙', 'p·i·l·e|🔋', 'n·o·t·e|🎵', 'm·o·t·o|🏍️', 't·o·r·t·u·e|🐢', 'f·i·l|🧵', 'a·n·a·n·a·s°|🍍', 'f·u·s#2·é·e|🚀', 'r·o·s#2·e|🌹', 's·a·l·a·m·i', 'p·a·p·a|👨', 't·a·p·i·s°', 'z·é·r·o|0️⃣', 'n·a·v·i·r·e|🚢', 's·i·r·o·p°', 'f·a·r·i·n·e', 'p·i·r·a·t·e|🏴‍☠️', 'p·u·r·é·e', 'l·i·t°|🛏️', 'v·a·s#2·e|🏺', 's·o·f·a|🛋️'],
        tricky: ['les', 'et', 'est'] },
      { graphemes: [c('c', 'carotte', '🥕'), c('d', 'dé', '🎲'), c('b', 'banane', '🍌'), c('g', 'gorille', '🦍'), G('ch', 'chat', '🐱'), c('j', 'jupe', '👗'), G('qu', 'quatre', '4️⃣'), c('k', 'koala', '🐨')],
        words: ['c·a·f·é|☕', 'b·é·b·é|👶', 'ch·a·t°|🐱', 'j·u·d·o|🥋', 'j·u·p·e|👗', 'b·o·l|🥣', 'c·a·b·a·n·e|🛖', 'r·o·b·e', 'g·a·r·e|🚉', 'ch·e·v·a·l|🐴', 'b·i·ch·e|🦌', 'c·a·n·a·r·d°|🦆', 'd·o·m·i·n·o', 'qu·a·t·r·e|4️⃣', 'k·a·r·a·t·é', 'c·o·l·i·s°|📦', 'ch·o·c·o·l·a·t°|🍫', 'b·a·l·a·d·e', 'c·u·b·e|🧊', 'd·u·r', 'm·a·d·a·m·e', 'c·r·o·c·o·d·i·l·e|🐊', 'b·o·b·o|🩹'],
        tricky: ['il', 'elle', 'une', 'des'] },
      { graphemes: [G('ou', 'loup', '🐺'), G('on', 'bonbon', '🍬'), G('an', 'gant', '🧤'), G('en', 'dent', '🦷'), G('in', 'lapin', '🐰'), G('oi', 'roi', '🤴')],
        words: ['l·ou·p°|🐺', 'm·ou·t·on|🐑', 'l·i·on|🦁', 'p·on·t°|🌉', 'm·a·m·an|👩', 'en·f·an·t°|🧒', 'l·a·p·in|🐰', 's·a·p·in|🎄', 'r·oi|🤴', 'é·t·oi·l·e|⭐', 'b·on·b·on|🍬', 'd·en·t°|🦷', 'ch·ou|🥬', 'j·a·r·d·in|🏡', 'm·ou·l·in', 'c·ou', 's·ou·r·i·s°|🐭', 'p·ou·l·e|🐔', 'g·an·t°|🧤', 'v·i·o·l·on|🎻', 'm·on·t·r·e|⌚', 'p·oi·r·e|🍐', 't·r·oi·s°|3️⃣', 'c·o·ch·on|🐷', 'd·r·a·g·on|🐉', 'c·a·m·i·on|🚚', 'm·oi', 't·oi'],
        tricky: ['dans', 'avec', 'ils'] },
      { graphemes: [G('eau', 'bateau', '⛵'), G('au', 'auto', '🚗'), G('ai', 'lait', '🥛'), G('ei', 'baleine', '🐋'), v('è', 'flèche', '🏹'), v('ê', 'forêt', '🌲'), G('e#2', 'mer', '🌊'), G('er', 'panier', '🧺'), G('ez', 'nez', '👃'), G('et', 'poulet', '🐔')],
        words: ['b·a·t·eau|⛵', 'ch·au·d°', 'au·t·o|🚗', 'l·ai·t°|🥛', 'm·è·r·e', 't·ê·t·e', 'f·ê·t·e|🎉', 'n·ez|👃', 'ch·an·t·er|🎤', 'p·ou·l·et|🍗', 'b·a·l·ai|🧹', 'f·o·r·ê·t°|🌲', 'm·e#2·r|🌊', 'f·r·ai·s#2·e|🍓', 's·e#2·l|🧂', 'c·a·d·eau|🎁', 'ch·a·p·eau|👒', 's·au·t·er', 'l·a·v·er', 'b·a·l·ei·n·e|🐋', 'j·ou·et|🧸', 'b·eau', 'p·è·r·e|👨', 's·ou·l·i·er|👞'],
        tricky: ['sont', 'mais', 'très', 'aussi'] },
      { graphemes: [G('gn', 'montagne', '⛰️'), G('ph', 'phoque', '🦭'), G('ill', 'fille', '👧'), G('eu', 'feu', '🔥'), G('œu', 'cœur', '❤️'), G('ui', 'nuit', '🌙'), G('ien', 'chien', '🐕'), G('ain', 'pain', '🍞'), G('ein', 'peinture', '🎨'), G('c#2', 'citron', '🍋'), G('ç', 'glaçon', '🧊'), G('g#2', 'girafe', '🦒')],
        words: ['m·on·t·a·gn·e|⛰️', 't·é·l·é·ph·o·n·e|📱', 'f·ill·e|👧', 'f·eu·ill·e|🍃', 'c·œu·r|❤️', 'b·l·eu|🔵', 'f·l·eu·r|🌸', 'n·ui·t°|🌙', 'ch·ien|🐕', 'p·ain|🍞', 'm·ain|✋', 'c#2·i·t·r·on|🍋', 'g·l·a·ç·on|🧊', 'g#2·i·r·a·f·e|🦒', 's·in·g#2·e|🐒', 'p·in·g·ou·in|🐧', 'n·ei·g#2·e|❄️', 'p·ein·t·u·r·e|🎨', 'f·eu|🔥', 'ph·o·qu·e|🦭', 'ch·e·n·ill·e|🐛', 'p·a·p·ill·on|🦋', 'a·b·e#2·ill·e|🐝', 'c#2·e·r·i·s#2·e|🍒', 'o·r·an·g#2·e|🍊', 'c·ui·s#2·i·n·e'],
        tricky: ['beaucoup', 'femme', 'monsieur', 'second'] },
    ],
  },

  de: {
    sets: [
      { graphemes: [c('m', 'Maus', '🐭'), v('a', 'Affe', '🐒'), v('i', 'Igel', '🦔'), v('o', 'Oma', '👵'), c('l', 'Löwe', '🦁'), c('s', 'Sonne', '☀️')],
        words: ['M·a·m·a|👩', 'O·m·a|👵', 'L·a·m·a|🦙', 'S·a·l·a·m·i', 'm·a·l', 's·o', 'l·i·l·a|🟣', 'i·m', 'a·m'],
        tricky: ['ist', 'und'] },
      { graphemes: [v('e', 'Esel', '🫏'), v('u', 'Uhu', '🦉'), c('r', 'Rose', '🌹'), c('n', 'Nase', '👃'), c('t', 'Tomate', '🍅'), c('f', 'Fisch', '🐟')],
        words: ['R·o·s·e|🌹', 'N·a·s·e|👃', 'T·o·r|🥅', 'E·n·t·e|🦆', 'T·o·m·a·t·e|🍅', 'S·o·f·a|🛋️', 'N·o·t·e|🎵', 'r·o·t|🔴', 'N·e·s·t|🪺', 'O·f·e·n', 'T·u·r·m|🗼', 'M·u·t', 'F·e·l·s|🪨', 'F·o·t·o|📷', 'U·f·o|🛸', 'E·s·e·l|🫏', 'T·a·n·t·e', 'M·o·n·a·t'],
        tricky: ['der', 'die', 'das'] },
      { graphemes: [c('d', 'Dose', '🥫'), c('b', 'Ball', '⚽'), c('h', 'Hund', '🐕'), c('k', 'Kamel', '🐫'), c('g', 'Gabel', '🍴'), c('w', 'Wal', '🐳'), c('p', 'Papa', '👨')],
        words: ['P·a·p·a|👨', 'P·i·r·a·t|🏴‍☠️', 'H·u·n·d|🐕', 'K·i·n·d|🧒', 'H·a·s·e|🐰', 'I·g·e·l|🦔', 'G·a·b·e·l|🍴', 'B·a·n·a·n·e|🍌', 'K·a·m·e·l|🐫', 'H·o·s·e|👖', 'D·o·s·e|🥫', 'R·a·d|🛞', 'W·a·l|🐳', 'H·e·m·d|👕', 'B·u·s|🚌', 'W·i·n·d|🌬️', 'G·o·l·d|🥇', 'W·o·l·k·e|☁️', 'W·a·l·d|🌲', 'K·o·m·e·t|☄️', 'B·l·u·m·e|🌸', 'H·e·l·m|⛑️', 'D·a·m·e', 'W·u·r·m|🪱', 'N·a·d·e·l|🪡'],
        tricky: ['ich', 'du', 'sie', 'er'] },
      { graphemes: [G('ei', 'Eis', '🍦'), G('au', 'Auto', '🚗'), G('eu', 'Eule', '🦉'), G('ie', 'Biene', '🐝'), G('ch', 'Buch', '📖'), G('ch#2', 'Milch', '🥛'), G('sch', 'Schaf', '🐑')],
        words: ['Ei·s|🍦', 'Ei|🥚', 'H·au·s|🏠', 'M·au·s|🐭', 'B·au·m|🌳', 'Au·t·o|🚗', 'Eu·l·e|🦉', 'B·ie·n·e|🐝', 'B·u·ch|📖', 'M·i·l·ch#2|🥛', 'Sch·a·f|🐑', 'F·i·sch|🐟', 'Sch·u·l·e|🏫', 'T·i·sch', 'K·u·ch·e·n|🍰', 'L·i·ch#2·t|💡', 'D·a·ch', 'B·ei·n|🦵', 'S·ei·l|🪢', 'B·r·ie·f|✉️', 'T·ie·r', 'L·ie·d', 'N·eu·n|9️⃣', 'H·eu'],
        tricky: ['ein', 'eine', 'nicht', 'mit'] },
      { graphemes: [G('st', 'Stern', '⭐'), G('sp', 'Spinne', '🕷️'), G('ng', 'Ring', '💍'), G('nk', 'Bank', '🏦'), G('pf', 'Pferd', '🐴'), c('z', 'Zug', '🚂'), v('ä', 'Bär', '🐻'), v('ö', 'Löwe', '🦁'), v('ü', 'Tür', '🚪'), c('ß', 'Fuß', '🦶'), c('j', 'Jojo', '🪀'), c('v', 'Vogel', '🐦'), G('v#2', 'Vase', '🏺')],
        words: ['St·e·r·n|⭐', 'Sp·ie·l|🎲', 'R·i·ng|💍', 'B·a·nk|🏦', 'A·pf·e·l|🍎', 'Z·u·g|🚂', 'B·ä·r|🐻', 'K·ä·s·e|🧀', 'L·ö·w·e|🦁', 'T·ü·r|🚪', 'F·u·ß|🦶', 'J·o·j·o|🪀', 'V·o·g·e·l|🐦', 'V#2·a·s·e|🏺', 'Pf·e·r·d|🐴', 'Z·e·l·t|⛺', 'St·ie·f·e·l|👢', 'K·ö·n·i·g|🤴', 'F·r·o·sch|🐸', 'g·r·ü·n|🟢', 'Z·e·b·r·a|🦓', 'Ä·pf·e·l|🍏'],
        tricky: ['sind', 'auf', 'hat', 'war'] },
      { graphemes: [G('qu', 'Qualle', '🪼'), c('x', 'Hexe', '🧙'), G('ck', 'Jacke', '🧥'), G('tz', 'Katze', '🐱'), G('ll', 'Ball', '⚽'), G('mm', 'Kamm', '🪮'), G('nn', 'Sonne', '☀️'), G('ss', 'Tasse', '☕'), G('tt', 'Butter', '🧈'), G('ff', 'Schiff', '🚢'), G('er', 'Tiger', '🐯'), G('ah', 'Zahn', '🦷'), G('eh', 'Reh', '🦌'), G('oh', 'Ohr', '👂'), G('uh', 'Kuh', '🐄'), G('äu', 'Häuser', '🏘️'), G('ee', 'Tee', '🍵')],
        words: ['Qu·a·ll·e|🪼', 'H·e·x·e|🧙', 'J·a·ck·e|🧥', 'K·a·tz·e|🐱', 'S·o·nn·e|☀️', 'B·a·ll|⚽', 'K·a·mm|🪮', 'T·a·ss·e|☕', 'B·u·tt·er|🧈', 'M·u·tt·er|👩', 'V·a·t·er|👨', 'T·i·g·er|🐯', 'Z·ah·n|🦷', 'K·uh|🐄', 'Sch·uh|👟', 'M·äu·s·e|🐭', 'H·äu·s·er|🏘️', 'T·ee|🍵', 'F·ee|🧚', 'Sch·n·e·ck·e|🐌', 'Sch·i·ff|🚢', 'Sp·i·nn·e|🕷️', 'Oh·r|👂', 'R·eh|🦌'],
        tricky: ['viel', 'vor', 'von', 'ihr'] },
    ],
  },

  // Luxembourgish (spelling of 2019). Please have a Luxembourgish teacher look through these words: teachers can
  // hide any word and add their own.
  lb: {
    sets: [
      { graphemes: [c('m', 'Mamm', '👩'), v('a', 'Apel', '🍎'), v('i', 'Bir', '🍐'), v('o', 'Bomi', '👵'), c('l', 'Léiw', '🦁'), c('s', 'Sonn', '☀️')],
        words: ['M·a·m·a|👩', 'L·a·m·a|🦙', 'S·a·l·a·m·i', 'm·a·l', 's·o'],
        tricky: ['an', 'ass'] },
      { graphemes: [v('e', 'Apel', '🍎'), v('u', 'Bus', '🚌'), c('r', 'Rad', '🛞'), c('n', 'Nues', '👃'), c('t', 'Tomat', '🍅'), c('f', 'Fësch', '🐟'), c('p', 'Papp', '👨'), c('d', 'Dier', '🚪')],
        words: ['T·o·m·a·t|🍅', 'S·o·f·a|🛋️', 'F·o·t·o|📷', 'U·f·o|🛸', 'R·a·d|🛞', 'M·o·t·o|🏍️', 'A·p·e·l|🍎', 'F·r·a|👩', 'T·e·l·e·f·o·n|☎️'],
        tricky: ['ech', 'du'] },
      { graphemes: [c('b', 'Ball', '⚽'), c('h', 'Hond', '🐕'), c('k', 'Kaz', '🐱'), c('g', 'Gromper', '🥔'), c('w', 'Wollek', '☁️'), c('z', 'Zuch', '🚂'), c('v', 'Vull', '🐦'), c('j', 'Joer', '📅')],
        words: ['H·o·n·d|🐕', 'K·a·z|🐱', 'B·a·m|🌳', 'B·u·s|🚌', 'H·a·n·d|✋', 'K·a·n·d|🧒', 'W·i·n·d|🌬️', 'Z·e·l·t|⛺', 'G·o·l·d|🥇', 'B·i·r|🍐', 'K·a·m·e·l|🐫', 'B·a·n·a·n|🍌', 'H·e·l·m|⛑️', 'W·a·l|🐳', 'Z·e·b·r·a|🦓', 'G·r·a·s|🌱', 'K·r·o·k·o·d·i·l|🐊'],
        tricky: ['den', 'net', 'mat'] },
      { graphemes: [v('é', 'Méck', '🪰'), v('ë', 'Fësch', '🐟'), v('ä', 'Stär', '⭐'), G('ee', 'Ee', '🥚'), G('ie', 'Dier', '🚪'), G('ou', 'Mound', '🌙'), G('au', 'Haus', '🏠'), G('ei', 'Eisebunn', '🚂'), G('ai', 'Haiser', '🏘️'), G('éi', 'Schnéi', '❄️'), G('äi', 'Äis', '🧊'), G('ue', 'Hues', '🐰')],
        words: ['Ee|🥚', 'M·ou·n·d|🌙', 'H·au·s|🏠', 'M·au·s|🐭', 'Au·t·o|🚗', 'D·ie·r|🚪', 'H·ue·s|🐰', 'N·ue·s|👃', 'K·éi·s|🧀', 'B·r·ou·t|🍞', 'K·ou|🐄', 'Äi·s|🧊', 'H·ai·s·e·r|🏘️', 'B·l·éi|🌸', 'S·ee', 'R·ou·s|🌹'],
        tricky: ['wat', 'wéi', 'eng'] },
      { graphemes: [G('ch', 'Buch', '📖'), G('ch#2', 'Mëllech', '🥛'), G('sch', 'Schof', '🐑'), G('ng', 'Zong', '👅'), G('st', 'Stär', '⭐'), G('sp', 'Spill', '🎲')],
        words: ['B·u·ch|📖', 'Sch·o·f|🐑', 'F·ë·sch|🐟', 'Sch·ou·l|🏫', 'Z·o·ng|👅', 'St·ä·r|⭐', 'Sch·n·éi|❄️', 'Z·u·ch|🚂', 'D·a·ch', 'K·i·r·ch|⛪', 'L·i·ch#2·t|💡', 'Sch·o·ng|👟', 'D·ë·sch'],
        tricky: ['een', 'si', 'hien'] },
      { graphemes: [G('ll', 'Ball', '⚽'), G('mm', 'Mamm', '👩'), G('nn', 'Sonn', '☀️'), G('ss', 'Fouss', '🦶'), G('tt', 'Bett', '🛏️'), G('pp', 'Papp', '👨'), G('ff', 'Kaffi', '☕'), G('ck', 'Méck', '🪰'), G('äe', 'Päerd', '🐴')],
        words: ['M·a·mm|👩', 'P·a·pp|👨', 'S·o·nn|☀️', 'B·a·ll|⚽', 'V·u·ll|🐦', 'M·ë·ll·e·ch#2|🥛', 'Sp·i·ll|🎲', 'Sch·ë·ff|🚢', 'P·äe·r·d|🐴', 'K·a·ff·i|☕', 'W·o·ll·e·k|☁️', 'F·ou·ss|🦶', 'M·é·ck|🪰', 'B·e·tt|🛏️'],
        tricky: ['och', 'nach', 'mir'] },
    ],
  },
};

export const PHONICS_LANGS = Object.keys(PHONICS);

// ---- Reading a word ------------------------------------------------------------------------------------------------
/** "sh·i·p|🚢" → { text: 'ship', pic: '🚢', parts: [{ t: 'sh', id: 'sh' }, …] }. Split sounds: "a_" and "_e" → id "a-e". */
export function parseWord(raw) {
  const [seg, pic = ''] = String(raw).split('|');
  const parts = seg.split('·').filter(Boolean).map((tok) => {
    if (tok.endsWith('°')) return { t: tok.slice(0, -1), id: null, silent: true };
    if (tok.startsWith('_')) return { t: tok.slice(1), id: null, split: true };
    const [letters, variant] = tok.split('#');
    if (letters.endsWith('_')) return { t: letters.slice(0, -1), id: `${letters.slice(0, -1).toLowerCase()}-e`, splitStart: true };
    return { t: letters, id: letters.toLowerCase() + (variant ? `#${variant}` : '') };
  });
  return { raw, text: parts.map((p) => p.t).join(''), pic: pic.trim(), parts };
}

/** Every sound of a language with the set (0-based) where it is taught. */
export function soundIndex(lang) {
  const out = new Map();
  (PHONICS[lang]?.sets || []).forEach((s, i) => s.graphemes.forEach((g) => out.set(g.id, { ...g, set: i, display: g.id.replace(/#\d+$/, '') })));
  return out;
}

/** The first set from which a written word can be read with the sounds taught, or -1 if a sound is never taught. */
export function setOfWord(lang, raw, idx = soundIndex(lang)) {
  let max = 0;
  for (const p of parseWord(raw).parts) {
    if (!p.id) continue;
    const g = idx.get(p.id);
    if (!g) return -1;
    max = Math.max(max, g.set);
  }
  return max;
}

/** Simple syllables (consonant + vowel) from the single letters taught up to a set – French, German, Luxembourgish. */
export function syllables(lang, upTo) {
  const sets = (PHONICS[lang]?.sets || []).slice(0, upTo + 1);
  const cons = sets.flatMap((s) => s.graphemes.filter((g) => g.kind === 'c').map((g) => g.id));
  const vows = sets.flatMap((s) => s.graphemes.filter((g) => g.kind === 'v').map((g) => g.id));
  return cons.flatMap((cc) => vows.map((vv) => `${cc}·${vv}`));
}
