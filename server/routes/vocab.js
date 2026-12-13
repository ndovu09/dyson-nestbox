// Vocabulary practice (1.11.0): the "Bonjour, Pip !" app's words, teachers' own word lists, recordings
// by real voices, pupils' results by skill, a class word map, speaking that a teacher listens to,
// term checks, and evidence for the mark book.
//
// Every answer a pupil gives in the app is one row in vocab_attempts: the word, the skill practised
// (listen, read, spell, speak, sentence, gender), right / nearly / wrong, and the kind of mistake
// (accent, gender, spelling, missed). Spoken answers are recordings that wait for the teacher.
// Nothing is scored automatically from a child's voice.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, requireClass, accessibleClass, pupilClassIds, canSeePupil, pupilName, isStaff, staffClassIds } from '../perms.js';
import { consentState } from '../consent.js';
import { standardInfo } from './standards.js';

export const SKILLS = ['listen', 'read', 'spell', 'speak', 'sentence', 'gender'];
const ERRORS = ['', 'accent', 'gender', 'spelling', 'missed'];
const LANGS = ['fr', 'de', 'lb', 'en'];
const SHOW = ['auto', 'always', 'never'];
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');

// Articles recognised at the start of a word, per language (for word lists and the "le or la?" game).
const ARTICLES = {
  fr: ["l'", 'le', 'la', 'les', 'un', 'une', 'des'],
  de: ['der', 'die', 'das', 'ein', 'eine', 'den'],
  lb: ["d'", 'den', 'de', 'dat', 'en', 'eng'],
  en: ['the', 'a', 'an'],
};

/** The built-in words of the French app (web/apps/french/words.json). */
let builtIn = null;
export function builtInWords() {
  if (builtIn) return builtIn;
  try { builtIn = JSON.parse(fs.readFileSync(new URL('../../web/apps/french/words.json', import.meta.url), 'utf8')); }
  catch { builtIn = { lang: 'fr', topics: [] }; }
  return builtIn;
}
const said = (art, w) => (art ? (/'$/.test(art) ? art + w : `${art} ${w}`) : w);

/** One line of a teacher's list: "la fusée 🚀 / la fusee | La fusée décolle." */
export function parseLine(line, lang = 'fr') {
  let [main, sentence = ''] = String(line).split('|');
  main = main.trim();
  if (!main) return null;
  const pics = main.match(/\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*/gu) || [];
  main = main.replace(/\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*/gu, '').replace(/\s+/g, ' ').trim();
  const [first, ...alts] = main.split(/\s+\/\s+/).map((s) => s.trim()).filter(Boolean);
  if (!first) return null;
  let art = '', word = first;
  const lower = first.toLowerCase().replace('’', "'");
  for (const a of ARTICLES[lang] || []) {
    if (a.endsWith("'") ? lower.startsWith(a) && lower.length > a.length : lower.startsWith(a + ' ')) {
      art = first.slice(0, a.length).replace('’', "'"); word = first.slice(a.length).trim(); break;
    }
  }
  return { art, word: word.slice(0, 60), alt: alts.map((x) => x.slice(0, 60)).slice(0, 4), pic: pics[0] || '', sentence: sentence.trim().slice(0, 160) };
}

export function register(r, app) {
  // ---- What the app needs for one pupil ----------------------------------------------------
  const fileUrl = (id) => (id ? `/files/${id}` : null);
  const itemOut = (i) => ({ id: i.id, art: i.art, w: i.word, alt: JSON.parse(i.alt || '[]'), pic: i.pic, img: fileUrl(i.image_file), sentence: i.sentence, audio: fileUrl(i.audio_file), sAudio: fileUrl(i.sentence_audio) });
  const listOut = (db, l, withItems = true) => ({
    key: 'l:' + l.id, id: l.id, title: l.title, lang: l.lang, emoji: l.emoji, classId: l.class_id,
    ...(withItems ? { words: db.all('SELECT * FROM vocab_items WHERE list_id = ? ORDER BY position, id', l.id).map(itemOut) } : { count: db.get('SELECT COUNT(*) AS n FROM vocab_items WHERE list_id = ?', l.id).n }),
  });
  const settingsOf = (db, classId) => {
    const s = db.get('SELECT * FROM vocab_settings WHERE class_id = ?', classId) || {};
    let standards = {};
    try { standards = JSON.parse(s.standards || '{}'); } catch {}
    return { showText: s.show_text || 'auto', dailyList: s.daily_list || '', dailyN: s.daily_n || 5, standards };
  };
  const recordingsOf = (db, schoolId) => Object.fromEntries(db.all('SELECT word, file_id FROM vocab_recordings WHERE school_id = ?', schoolId).map((x) => [x.word, fileUrl(x.file_id)]));

  r.get('/api/vocab/me', (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const classIds = pupilClassIds(ctx.db, u.id);
    const lists = ctx.db.all(`SELECT * FROM vocab_lists WHERE school_id = ? AND (class_id IS NULL OR class_id IN ${inList(classIds)}) ORDER BY created_at DESC`, u.school_id, ...classIds)
      .map((l) => listOut(ctx.db, l)).filter((l) => l.words.length);
    // The strictest text setting of the pupil's classes, and the first daily set.
    const settings = classIds.map((c) => settingsOf(ctx.db, c));
    const showText = settings.some((s) => s.showText === 'never') ? 'never' : settings.some((s) => s.showText === 'always') ? 'always' : 'auto';
    const daily = settings.find((s) => s.dailyList);
    const done = new Set(ctx.db.all('SELECT DISTINCT check_id FROM vocab_attempts WHERE pupil_id = ? AND check_id IS NOT NULL', u.id).map((x) => x.check_id));
    const checks = ctx.db.all(`SELECT * FROM vocab_checks WHERE class_id IN ${inList(classIds)} AND closed = 0 ORDER BY created_at`, ...classIds)
      .filter((c) => !done.has(c.id)).map((c) => ({ id: c.id, title: c.title, list: c.list_key, words: JSON.parse(c.words || '[]') }));
    return {
      recordings: recordingsOf(ctx.db, u.school_id), lists, showText,
      daily: daily ? { list: daily.dailyList, n: daily.dailyN } : null, checks,
      voice: !!consentState(ctx.db, ctx.school, u.id).allowed.voice,
    };
  });

  // Answers from the app, sent in small batches.
  r.post('/api/vocab/attempts', async (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const b = await readJson(ctx.req);
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 60);
    const classId = pupilClassIds(ctx.db, u.id)[0] || null;
    let saved = 0;
    for (const x of items) {
      const skill = String(x.skill || '');
      const list = String(x.list || '').slice(0, 40);
      const word = String(x.word || '').trim().slice(0, 60);
      if (!SKILLS.includes(skill) || !word || !/^(b|l):/.test(list)) continue;
      let check = null;
      if (x.check) {
        const c = ctx.db.get('SELECT * FROM vocab_checks WHERE id = ? AND school_id = ?', Number(x.check), u.school_id);
        if (c && pupilClassIds(ctx.db, u.id).includes(c.class_id)) check = c.id;
      }
      let audio = null, result = [0, 1, 2].includes(x.result) ? x.result : 0;
      if (skill === 'speak') {
        // A recording the teacher listens to: needs the parents' agreement to voice recordings.
        if (!consentState(ctx.db, ctx.school, u.id).allowed.voice) fail(403, 'consent_voice');
        const f = ctx.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose = 'vocab_speak'", String(x.audioFileId || ''), u.id);
        if (!f || ctx.db.get('SELECT 1 AS x FROM vocab_attempts WHERE audio_file = ?', f.id)) continue;
        audio = f.id; result = null;
      }
      ctx.db.run('INSERT INTO vocab_attempts(pupil_id, class_id, list_key, word, skill, result, error, check_id, audio_file) VALUES (?,?,?,?,?,?,?,?,?)',
        u.id, classId, list, word, skill, result, ERRORS.includes(x.error) ? x.error : '', check, audio);
      saved++;
    }
    return { saved };
  });

  // ---- Teachers: word lists -----------------------------------------------------------------
  const requireList = (ctx) => {
    const u = requireStaff(ctx);
    const l = ctx.db.get('SELECT * FROM vocab_lists WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!l || (l.class_id !== null && !accessibleClass(ctx.db, u, l.class_id))) fail(404, 'not_found');
    return { u, l };
  };
  const saveItems = (db, listId, lang, text, keep = []) => {
    const lines = String(text || '').split('\n').map((x) => parseLine(x, lang)).filter(Boolean).slice(0, 80);
    db.run('DELETE FROM vocab_items WHERE list_id = ?', listId);
    lines.forEach((w, i) => {
      // Keep recordings and pictures of words that are still in the list.
      const old = keep.find((k) => k.word === w.word && k.art === w.art);
      db.run('INSERT INTO vocab_items(list_id, position, art, word, alt, pic, sentence, audio_file, image_file, sentence_audio) VALUES (?,?,?,?,?,?,?,?,?,?)',
        listId, i, w.art, w.word, JSON.stringify(w.alt), w.pic, w.sentence, old?.audio_file || null, old?.image_file || null, old && old.sentence === w.sentence ? old.sentence_audio : null);
    });
    return lines.length;
  };
  r.post('/api/vocab/lists', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const classId = b.classId ? requireClass(ctx, b.classId).id : null;
    if (!classId && u.role !== 'admin') fail(400, 'missing_fields');
    const title = String(b.title || '').trim().slice(0, 80);
    if (!title) fail(400, 'missing_fields');
    const lang = LANGS.includes(b.lang) ? b.lang : 'fr';
    const id = ctx.db.insert('INSERT INTO vocab_lists(school_id, class_id, owner_id, title, lang, emoji) VALUES (?,?,?,?,?,?)', u.school_id, classId, u.id, title, lang, String(b.emoji || '📝').slice(0, 8));
    const n = saveItems(ctx.db, id, lang, b.text);
    if (!n) { ctx.db.run('DELETE FROM vocab_lists WHERE id = ?', id); fail(400, 'no_words'); }
    app.audit(ctx, 'vocab_list_created', id);
    return { list: listOut(ctx.db, ctx.db.get('SELECT * FROM vocab_lists WHERE id = ?', id)) };
  });
  r.put('/api/vocab/lists/:id', async (ctx) => {
    const { l } = requireList(ctx);
    const b = await readJson(ctx.req);
    const title = String(b.title ?? l.title).trim().slice(0, 80) || l.title;
    const lang = LANGS.includes(b.lang) ? b.lang : l.lang;
    ctx.db.run('UPDATE vocab_lists SET title = ?, lang = ?, emoji = ? WHERE id = ?', title, lang, String(b.emoji ?? l.emoji).slice(0, 8) || '📝', l.id);
    if (b.text !== undefined) {
      const keep = ctx.db.all('SELECT * FROM vocab_items WHERE list_id = ?', l.id);
      if (!saveItems(ctx.db, l.id, lang, b.text, keep)) fail(400, 'no_words');
    }
    return { list: listOut(ctx.db, ctx.db.get('SELECT * FROM vocab_lists WHERE id = ?', l.id)) };
  });
  r.del('/api/vocab/lists/:id', (ctx) => {
    const { l } = requireList(ctx);
    const files = ctx.db.all('SELECT audio_file, image_file, sentence_audio FROM vocab_items WHERE list_id = ?', l.id).flatMap((i) => [i.audio_file, i.image_file, i.sentence_audio]).filter(Boolean);
    const paths = files.map((id) => ctx.db.get('SELECT path FROM files WHERE id = ?', id)?.path).filter(Boolean);
    ctx.db.tx(() => { ctx.db.run('DELETE FROM vocab_lists WHERE id = ?', l.id); for (const id of files) ctx.db.run('DELETE FROM files WHERE id = ?', id); });
    app.files.removePaths(paths);
    return { ok: true };
  });
  // A recording (or picture) for one word of a list: { audioFileId | imageFileId | sentenceAudioFileId | clear }
  r.post('/api/vocab/items/:id/media', async (ctx) => {
    const u = requireStaff(ctx);
    const i = ctx.db.get('SELECT i.*, l.school_id, l.class_id FROM vocab_items i JOIN vocab_lists l ON l.id = i.list_id WHERE i.id = ?', Number(ctx.params.id));
    if (!i || i.school_id !== u.school_id || (i.class_id !== null && !accessibleClass(ctx.db, u, i.class_id))) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    const col = { audio: 'audio_file', image: 'image_file', sentence: 'sentence_audio' }[b.kind];
    if (!col) fail(400, 'bad_request');
    let fid = null;
    if (b.fileId) {
      const f = ctx.db.get('SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose = ?', String(b.fileId), u.id, b.kind === 'image' ? 'vocab_image' : 'vocab_audio');
      if (!f) fail(400, 'bad_file');
      fid = f.id;
    }
    const old = i[col];
    ctx.db.run(`UPDATE vocab_items SET ${col} = ? WHERE id = ?`, fid, i.id);
    if (old && old !== fid) { const p = ctx.db.get('SELECT path FROM files WHERE id = ?', old)?.path; ctx.db.run('DELETE FROM files WHERE id = ?', old); if (p) app.files.removePaths([p]); }
    return { ok: true, url: fileUrl(fid) };
  });

  // ---- Teachers: real voices for the built-in words ----------------------------------------
  r.get('/api/vocab/recordings', (ctx) => {
    const u = requireStaff(ctx);
    return { words: builtInWords(), recordings: recordingsOf(ctx.db, u.school_id) };
  });
  r.post('/api/vocab/recordings', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const all = builtInWords().topics.flatMap((t) => [...t.words.map(([a, w]) => said(a, w)), ...(t.sentences || []).map(([s]) => s)]);
    const word = String(b.word || '');
    if (!all.includes(word)) fail(400, 'unknown_word');
    const old = ctx.db.get('SELECT file_id FROM vocab_recordings WHERE school_id = ? AND word = ?', u.school_id, word);
    let fid = null;
    if (b.fileId) {
      const f = ctx.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose = 'vocab_audio'", String(b.fileId), u.id);
      if (!f) fail(400, 'bad_file');
      fid = f.id;
      ctx.db.run('INSERT INTO vocab_recordings(school_id, word, file_id, owner_id) VALUES (?,?,?,?) ON CONFLICT(school_id, word) DO UPDATE SET file_id = excluded.file_id, owner_id = excluded.owner_id', u.school_id, word, fid, u.id);
    } else ctx.db.run('DELETE FROM vocab_recordings WHERE school_id = ? AND word = ?', u.school_id, word);
    if (old && old.file_id !== fid) { const p = ctx.db.get('SELECT path FROM files WHERE id = ?', old.file_id)?.path; ctx.db.run('DELETE FROM files WHERE id = ?', old.file_id); if (p) app.files.removePaths([p]); }
    return { ok: true, url: fileUrl(fid) };
  });

  // ---- Teachers: class settings, checks --------------------------------------------------------
  r.put('/api/vocab/class/:classId/settings', async (ctx) => {
    requireStaff(ctx);
    const c = requireClass(ctx, ctx.params.classId);
    const b = await readJson(ctx.req);
    const cur = settingsOf(ctx.db, c.id);
    const standards = {};
    for (const s of SKILLS) {
      const k = b.standards?.[s] ?? cur.standards[s];
      if (k && !standardInfo(ctx.db, ctx.user.school_id, String(k)).missing) standards[s] = String(k);
    }
    const dailyList = b.dailyList !== undefined ? String(b.dailyList || '').slice(0, 40) : cur.dailyList;
    ctx.db.run(`INSERT INTO vocab_settings(class_id, show_text, daily_list, daily_n, standards) VALUES (?,?,?,?,?)
      ON CONFLICT(class_id) DO UPDATE SET show_text = excluded.show_text, daily_list = excluded.daily_list, daily_n = excluded.daily_n, standards = excluded.standards`,
      c.id, SHOW.includes(b.showText) ? b.showText : cur.showText, /^(b|l):/.test(dailyList) ? dailyList : '', Math.max(3, Math.min(15, Number(b.dailyN) || cur.dailyN)), JSON.stringify(standards));
    return { settings: settingsOf(ctx.db, c.id) };
  });
  const wordsOfList = (db, schoolId, key) => {
    if (key.startsWith('b:')) {
      const t = builtInWords().topics.find((x) => x.id === key.slice(2));
      return t ? t.words.map(([a, w]) => w) : [];
    }
    return db.all('SELECT i.word FROM vocab_items i JOIN vocab_lists l ON l.id = i.list_id WHERE l.id = ? AND l.school_id = ? ORDER BY i.position', Number(key.slice(2)), schoolId).map((x) => x.word);
  };
  r.post('/api/vocab/checks', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId);
    const list = String(b.list || '');
    let words = wordsOfList(ctx.db, u.school_id, list);
    if (Array.isArray(b.words) && b.words.length) words = words.filter((w) => b.words.includes(w));
    words = words.slice(0, 30);
    if (!words.length) fail(400, 'no_words');
    const id = ctx.db.insert('INSERT INTO vocab_checks(school_id, class_id, title, list_key, words, created_by) VALUES (?,?,?,?,?,?)',
      u.school_id, c.id, String(b.title || '').trim().slice(0, 80) || 'Check', list, JSON.stringify(words), u.id);
    return { id };
  });
  r.post('/api/vocab/checks/:id/close', async (ctx) => {
    const u = requireStaff(ctx);
    const ch = ctx.db.get('SELECT * FROM vocab_checks WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!ch || !accessibleClass(ctx.db, u, ch.class_id)) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    ctx.db.run('UPDATE vocab_checks SET closed = ? WHERE id = ?', b.open ? 0 : 1, ch.id);
    return { ok: true };
  });
  r.del('/api/vocab/checks/:id', (ctx) => {
    const u = requireStaff(ctx);
    const ch = ctx.db.get('SELECT * FROM vocab_checks WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!ch || !accessibleClass(ctx.db, u, ch.class_id)) fail(404, 'not_found');
    ctx.db.run('DELETE FROM vocab_attempts WHERE check_id = ?', ch.id);
    ctx.db.run('DELETE FROM vocab_checks WHERE id = ?', ch.id);
    return { ok: true };
  });

  // ---- Teachers: the class overview ----------------------------------------------------------------
  r.get('/api/vocab/class/:classId', (ctx) => {
    requireStaff(ctx);
    const c = requireClass(ctx, ctx.params.classId);
    const lists = ctx.db.all('SELECT * FROM vocab_lists WHERE school_id = ? AND (class_id = ? OR class_id IS NULL) ORDER BY created_at DESC', c.school_id, c.id).map((l) => listOut(ctx.db, l));
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", c.id);
    const checks = ctx.db.all('SELECT * FROM vocab_checks WHERE class_id = ? ORDER BY created_at', c.id);
    const settings = settingsOf(ctx.db, c.id);
    return {
      class: { id: c.id, name: c.name }, settings, lists,
      topics: builtInWords().topics.map((t) => ({ key: 'b:' + t.id, title: t.name, emoji: t.e, count: t.words.length })),
      standards: Object.fromEntries(Object.entries(settings.standards).map(([s, k]) => [s, standardInfo(ctx.db, c.school_id, k)])),
      checks: checks.map((ch) => ({ id: ch.id, title: ch.title, list: ch.list_key, words: JSON.parse(ch.words || '[]'), closed: !!ch.closed, at: ch.created_at })),
      pupils: pupils.map((p) => ({ id: p.id, name: pupilName(p), avatar: p.avatar, ...pupilVocab(ctx.db, p.id, checks) })),
      toMark: ctx.db.get(`SELECT COUNT(*) AS n FROM vocab_attempts a JOIN class_pupils cp ON cp.pupil_id = a.pupil_id WHERE cp.class_id = ? AND a.skill = 'speak' AND a.result IS NULL AND a.audio_file IS NOT NULL`, c.id).n,
    };
  });

  // Word map: pupils × words of one list or topic.
  r.get('/api/vocab/class/:classId/map', (ctx) => {
    requireStaff(ctx);
    const c = requireClass(ctx, ctx.params.classId);
    const list = String(ctx.query.list || 'b:animaux');
    const words = wordsOfList(ctx.db, c.school_id, list);
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name", c.id);
    return {
      list, words,
      pupils: pupils.map((p) => {
        const cells = {};
        for (const a of ctx.db.all("SELECT word, result, error, skill FROM vocab_attempts WHERE pupil_id = ? AND list_key = ? AND result IS NOT NULL ORDER BY id", p.id, list)) {
          const x = (cells[a.word] ||= { n: 0, ok: 0, last: [], errors: {} });
          x.n++; if (a.result === 2) x.ok++;
          x.last = [...x.last, a.result].slice(-5);
          if (a.error) x.errors[a.error] = (x.errors[a.error] || 0) + 1;
        }
        return { id: p.id, name: pupilName(p), avatar: p.avatar, cells };
      }),
    };
  });

  // Spoken answers waiting for the teacher, and marking them.
  r.get('/api/vocab/class/:classId/speaking', (ctx) => {
    requireStaff(ctx);
    const c = requireClass(ctx, ctx.params.classId);
    const rows = ctx.db.all(`SELECT a.*, u.first_name, u.last_name, u.avatar FROM vocab_attempts a JOIN users u ON u.id = a.pupil_id JOIN class_pupils cp ON cp.pupil_id = a.pupil_id
      WHERE cp.class_id = ? AND a.skill = 'speak' AND a.audio_file IS NOT NULL ORDER BY a.result IS NOT NULL, a.id DESC LIMIT 200`, c.id);
    return { items: rows.map((a) => ({ id: a.id, pupil: pupilName(a), avatar: a.avatar, word: a.word, list: a.list_key, audio: fileUrl(a.audio_file), result: a.result, at: a.created_at })) };
  });
  r.put('/api/vocab/attempts/:id', async (ctx) => {
    const u = requireStaff(ctx);
    const a = ctx.db.get("SELECT * FROM vocab_attempts WHERE id = ? AND skill = 'speak'", Number(ctx.params.id));
    if (!a || !canSeePupil(ctx.db, u, a.pupil_id)) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    const result = [0, 1, 2].includes(b.result) ? b.result : null;
    ctx.db.run('UPDATE vocab_attempts SET result = ?, marked_by = ? WHERE id = ?', result, u.id, a.id);
    return { ok: true };
  });

  // Pupils' own recordings can be deleted by the teacher (for example a recording of the wrong thing).
  r.del('/api/vocab/attempts/:id', (ctx) => {
    const u = requireStaff(ctx);
    const a = ctx.db.get('SELECT * FROM vocab_attempts WHERE id = ?', Number(ctx.params.id));
    if (!a || !canSeePupil(ctx.db, u, a.pupil_id)) fail(404, 'not_found');
    const p = a.audio_file ? ctx.db.get('SELECT path FROM files WHERE id = ?', a.audio_file)?.path : null;
    ctx.db.run('DELETE FROM vocab_attempts WHERE id = ?', a.id);
    if (a.audio_file) ctx.db.run('DELETE FROM files WHERE id = ?', a.audio_file);
    if (p) app.files.removePaths([p]);
    return { ok: true };
  });

  app.vocabFor = (db, pupilId, classIds) => pupilVocab(db, pupilId, db.all(`SELECT * FROM vocab_checks WHERE class_id IN ${inList(classIds)} ORDER BY created_at`, ...classIds));
  app.vocabSettings = settingsOf;
}

/** One pupil's results: by skill, kinds of mistakes, words known, weekly progress and checks. */
export function pupilVocab(db, pupilId, checks = []) {
  const rows = db.all('SELECT word, list_key, skill, result, error, check_id, created_at FROM vocab_attempts WHERE pupil_id = ? AND result IS NOT NULL ORDER BY id', pupilId);
  const skills = {};
  for (const s of SKILLS) {
    const xs = rows.filter((r) => r.skill === s && r.check_id === null).slice(-100); // the latest 100 answers per skill
    skills[s] = xs.length ? { n: xs.length, pct: Math.round((xs.filter((r) => r.result === 2).length / xs.length) * 100) } : null;
  }
  const errors = { accent: 0, gender: 0, spelling: 0, missed: 0 };
  for (const r of rows.slice(-200)) if (errors[r.error] !== undefined) errors[r.error]++;
  // A word is "known" when the pupil got it right on at least 3 different days.
  const days = new Map();
  for (const r of rows) if (r.result === 2) { const k = r.list_key + '|' + r.word; (days.get(k) || days.set(k, new Set()).get(k)).add(r.created_at.slice(0, 10)); }
  const known = [...days.values()].filter((d) => d.size >= 3).length;
  const wrong = new Map();
  for (const r of rows.slice(-150)) if (r.result === 0) wrong.set(r.word, (wrong.get(r.word) || 0) + 1);
  const toWork = [...wrong.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w]) => w);
  // Weekly progress (last 8 weeks): answers and share right.
  const weekOf = (iso) => { const d = new Date(iso); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
  const weeks = new Map();
  for (const r of rows) { if (r.check_id !== null) continue; const w = weekOf(r.created_at); const x = weeks.get(w) || { week: w, n: 0, ok: 0 }; x.n++; if (r.result === 2) x.ok++; weeks.set(w, x); }
  const weekly = [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)).slice(-8).map((x) => ({ week: x.week, n: x.n, pct: Math.round((x.ok / x.n) * 100) }));
  const checkResults = {};
  for (const c of checks) {
    const xs = rows.filter((r) => r.check_id === c.id);
    if (xs.length) checkResults[c.id] = Math.round((xs.filter((r) => r.result === 2).length / xs.length) * 100);
  }
  const lastWeek = rows.filter((r) => Date.now() - Date.parse(r.created_at) < 7 * 86400000);
  return {
    skills, errors, known, toWork, weekly, checks: checkResults,
    week: { answers: lastWeek.length, words: new Set(lastWeek.filter((r) => r.result === 2).map((r) => r.word)).size, lastWord: lastWeek.filter((r) => r.result === 2).at(-1)?.word || '' },
    pending: db.get("SELECT COUNT(*) AS n FROM vocab_attempts WHERE pupil_id = ? AND skill = 'speak' AND result IS NULL", pupilId).n,
  };
}
