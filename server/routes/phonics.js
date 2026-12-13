// Phonics (1.23.0): sounds and the words made from them, in English, French, German and Luxembourgish.
// - In class: the teacher shows sound cards and words on the board (with their own voice), and checks each child's
//   sounds one by one; children are grouped by the set they are on.
// - At home (or in class, on a tablet): each child practises only the sounds their class has been taught – hear a
//   sound and find it, read a word and find its picture, build a word from its sounds, tricky words.
// - Results: for each child and sound – checked by the teacher, practised well, still learning – in the class mark
//   book, the report notes and, as a short summary, for the family.
// Teachers record the sounds and words themselves; a child hears their own class teacher's voice first. Children's
// voices are never recorded here.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, requireClass, canSeePupil, isStaff, pupilClassIds, fullName, STAFF } from '../perms.js';
import { PHONICS, PHONICS_LANGS, parseWord, soundIndex, setOfWord, syllables } from '../phonics/content.js';
import { STORIES, storyOut, storyCheck } from '../phonics/stories.js';

const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
const fileUrl = (id) => (id ? `/files/${id}` : null);
const ACTIVITIES = ['sound', 'read', 'spell', 'tricky', 'syllable', 'story'];
const KINDS = ['sound', 'word', 'pseudo', 'tricky'];
const weekAgo = () => new Date(Date.now() - 7 * 86400000).toISOString();

/** Built-in words not hidden by the school, then the school's own words – each with the set where it can be read. */
export function wordsOf(db, schoolId, lang) {
  const idx = soundIndex(lang);
  const hidden = new Set(db.all('SELECT text FROM phon_hidden WHERE school_id = ? AND lang = ?', schoolId, lang).map((x) => x.text));
  const out = [];
  PHONICS[lang].sets.forEach((s, i) => s.words.forEach((w) => out.push({ ...parseWord(w), set: i, own: false, hidden: hidden.has(parseWord(w).text.toLowerCase()) })));
  for (const w of db.all('SELECT * FROM phon_words WHERE school_id = ? AND lang = ? ORDER BY id', schoolId, lang)) {
    const set = setOfWord(lang, w.word, idx);
    if (set >= 0) out.push({ ...parseWord(w.word), set, own: true, id: w.id, hidden: false });
  }
  return out;
}

/** The set a pupil is on in a language: their own (moved on or back by a teacher), else their class's furthest. */
export function pupilSet(db, pupilId, lang) {
  const own = db.get('SELECT set_index FROM phon_pupils WHERE pupil_id = ? AND lang = ?', pupilId, lang);
  if (own) return own.set_index;
  const cls = pupilClassIds(db, pupilId);
  const r = db.get(`SELECT MAX(set_index) AS s FROM phon_classes WHERE lang = ? AND class_id IN ${inList(cls)}`, lang, ...cls);
  return r?.s ?? null;
}
export const pupilLangs = (db, pupilId) => {
  const cls = pupilClassIds(db, pupilId);
  const langs = new Set([...db.all(`SELECT DISTINCT lang FROM phon_classes WHERE class_id IN ${inList(cls)}`, ...cls).map((x) => x.lang),
    ...db.all('SELECT lang FROM phon_pupils WHERE pupil_id = ?', pupilId).map((x) => x.lang)]);
  return PHONICS_LANGS.filter((l) => langs.has(l));
};

/**
 * Where a pupil stands with each sound taught so far. A teacher's latest check decides ("secure" or "learning");
 * otherwise practice: at least 4 tries at the sound with 80 % of the last 6 right is "practised".
 */
export function soundStatus(db, pupilId, lang, upTo) {
  const idx = soundIndex(lang);
  const taught = [...idx.values()].filter((g) => upTo !== null && g.set <= upTo);
  const checks = new Map();
  for (const c of db.all("SELECT item, ok FROM phon_checks WHERE pupil_id = ? AND lang = ? AND kind = 'sound' ORDER BY id", pupilId, lang)) checks.set(c.item, c.ok);
  const tries = new Map();
  for (const a of db.all("SELECT item, ok FROM phon_attempts WHERE pupil_id = ? AND lang = ? AND activity IN ('sound','spell') ORDER BY id DESC LIMIT 2000", pupilId, lang)) {
    const l = tries.get(a.item) || []; if (l.length < 6) l.push(a.ok); tries.set(a.item, l);
  }
  return taught.map((g) => {
    let status = 'new';
    if (checks.has(g.id)) status = checks.get(g.id) ? 'secure' : 'learning';
    else if (tries.has(g.id)) { const l = tries.get(g.id); status = l.length >= 4 && l.filter(Boolean).length / l.length >= 0.8 ? 'practised' : 'learning'; }
    return { id: g.id, display: g.display, set: g.set, status };
  });
}

/** The short summary used by the mark book, report notes and the family's page. */
export function phonicsSummary(db, pupilId) {
  return pupilLangs(db, pupilId).map((lang) => {
    const set = pupilSet(db, pupilId, lang);
    const st = soundStatus(db, pupilId, lang, set);
    const reads = db.all("SELECT ok FROM phon_attempts WHERE pupil_id = ? AND lang = ? AND activity = 'read' ORDER BY id DESC LIMIT 30", pupilId, lang);
    const week = db.get('SELECT COUNT(*) AS n, COALESCE(SUM(ms), 0) AS ms, MAX(created_at) AS last FROM phon_attempts WHERE pupil_id = ? AND lang = ? AND created_at >= ?', pupilId, lang, weekAgo());
    const last = db.get('SELECT MAX(created_at) AS at FROM phon_attempts WHERE pupil_id = ? AND lang = ?', pupilId, lang)?.at || null;
    return {
      lang, set, sets: PHONICS[lang].sets.length, taught: st.length,
      secure: st.filter((x) => x.status === 'secure').length, practised: st.filter((x) => x.status === 'practised').length, learning: st.filter((x) => x.status === 'learning').length,
      known: st.filter((x) => x.status === 'secure' || x.status === 'practised').map((x) => x.display),
      reading: reads.length >= 5 ? Math.round((reads.filter((x) => x.ok).length / reads.length) * 100) : null,
      weekTries: week.n, weekMinutes: Math.round(week.ms / 60000), lastPractice: last,
    };
  });
}

export function register(r, app) {
  app.phonicsFor = (db, pupilId) => phonicsSummary(db, pupilId);

  const checkLang = (l) => { if (!PHONICS_LANGS.includes(l)) fail(400, 'bad_language'); return l; };

  /** Recordings for this person: a pupil hears their own teachers first; staff hear their own first. */
  function voicesFor(db, user, lang) {
    const rows = db.all('SELECT a.item, a.file_id, a.owner_id, a.created_at, u.first_name, u.last_name FROM phon_audio a JOIN users u ON u.id = a.owner_id WHERE a.school_id = ? AND a.lang = ? ORDER BY a.created_at DESC', user.school_id, lang);
    const mine = user.role === 'pupil'
      ? new Set(db.all(`SELECT DISTINCT user_id FROM class_staff WHERE class_id IN ${inList(pupilClassIds(db, user.id))}`, ...pupilClassIds(db, user.id)).map((x) => x.user_id))
      : new Set([user.id]);
    const out = {};
    for (const x of [...rows.filter((y) => mine.has(y.owner_id)), ...rows.filter((y) => !mine.has(y.owner_id))]) if (!out[x.item]) out[x.item] = fileUrl(x.file_id);
    return out;
  }

  // ---- What there is to learn -------------------------------------------------------------------------------------
  r.get('/api/phonics/content', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil']);
    const lang = checkLang(String(ctx.query.lang || 'en'));
    const staff = isStaff(u);
    const words = wordsOf(ctx.db, u.school_id, lang).filter((w) => staff || !w.hidden);
    return {
      lang,
      sets: PHONICS[lang].sets.map((s, i) => ({
        index: i,
        sounds: s.graphemes.map((g) => ({ id: g.id, display: g.id.replace(/#\d+$/, ''), hint: g.hint, pic: g.pic, kind: g.kind })),
        tricky: s.tricky || [], pseudo: (s.pseudo || []).map(parseWord),
        syllables: lang === 'en' ? [] : syllables(lang, i).map(parseWord).filter((x) => !i || setOfWord(lang, x.raw) === i).slice(0, 40),
      })),
      words, voices: voicesFor(ctx.db, u, lang), mySet: u.role === 'pupil' ? pupilSet(ctx.db, u.id, lang) : null,
    };
  });

  // ---- Pupils: their languages, and what they practised ----------------------------------------------------------
  r.get('/api/phonics/me', (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    return { langs: phonicsSummary(ctx.db, u.id) };
  });
  r.post('/api/phonics/attempts', async (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const b = await readJson(ctx.req);
    const lang = checkLang(String(b.lang || ''));
    if (pupilSet(ctx.db, u.id, lang) === null) fail(400, 'not_learning_this');
    const list = (Array.isArray(b.results) ? b.results : []).slice(0, 60);
    if (!app.limiter.hit('phonics:' + u.id, 40, 10 * 60000)) fail(429, 'too_many_requests');
    ctx.db.tx(() => {
      for (const x of list) {
        if (!ACTIVITIES.includes(x.activity)) continue;
        ctx.db.run('INSERT INTO phon_attempts(school_id, pupil_id, lang, activity, item, ok, ms) VALUES (?,?,?,?,?,?,?)',
          u.school_id, u.id, lang, x.activity, String(x.item || '').slice(0, 60), x.ok ? 1 : 0, Math.max(0, Math.min(120000, Number(x.ms) || 0)));
      }
    });
    return { ok: true, saved: list.length };
  });

  // ---- Families: a short summary for their child ------------------------------------------------------------------
  r.get('/api/phonics/child/:id', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const p = canSeePupil(ctx.db, u, ctx.params.id);
    if (!p) fail(404, 'pupil_not_found');
    return { langs: phonicsSummary(ctx.db, p.id) };
  });

  // ---- Teachers: a class ------------------------------------------------------------------------------------------
  r.get('/api/phonics/class/:classId', (ctx) => {
    const c = requireClass(ctx, ctx.params.classId);
    const langs = ctx.db.all('SELECT lang, set_index FROM phon_classes WHERE class_id = ?', c.id);
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", c.id)
      .map((p) => ({ id: p.id, name: fullName(p), firstName: p.first_name, avatar: p.avatar,
        own: Object.fromEntries(ctx.db.all('SELECT lang, set_index FROM phon_pupils WHERE pupil_id = ?', p.id).map((x) => [x.lang, x.set_index])),
        summary: phonicsSummary(ctx.db, p.id) }));
    return { class: { id: c.id, name: c.name }, langs: langs.map((x) => ({ lang: x.lang, set: x.set_index, sets: PHONICS[x.lang]?.sets.length || 0 })), pupils, available: PHONICS_LANGS };
  });
  r.put('/api/phonics/class/:classId', async (ctx) => {
    const c = requireClass(ctx, ctx.params.classId);
    const b = await readJson(ctx.req);
    const lang = checkLang(String(b.lang || ''));
    if (b.set === null) ctx.db.run('DELETE FROM phon_classes WHERE class_id = ? AND lang = ?', c.id, lang);
    else {
      const set = Math.max(0, Math.min(PHONICS[lang].sets.length - 1, parseInt(b.set, 10) || 0));
      ctx.db.run('INSERT INTO phon_classes(class_id, lang, set_index) VALUES (?,?,?) ON CONFLICT(class_id, lang) DO UPDATE SET set_index = excluded.set_index', c.id, lang, set);
    }
    return { ok: true };
  });
  /** Move one child on (or back), or back to the class's set (set: null). */
  r.put('/api/phonics/pupil/:pupilId', async (ctx) => {
    const u = requireStaff(ctx);
    const p = canSeePupil(ctx.db, u, ctx.params.pupilId);
    if (!p) fail(404, 'pupil_not_found');
    const b = await readJson(ctx.req);
    const lang = checkLang(String(b.lang || ''));
    if (b.set === null) ctx.db.run('DELETE FROM phon_pupils WHERE pupil_id = ? AND lang = ?', p.id, lang);
    else ctx.db.run('INSERT INTO phon_pupils(pupil_id, lang, set_index) VALUES (?,?,?) ON CONFLICT(pupil_id, lang) DO UPDATE SET set_index = excluded.set_index',
      p.id, lang, Math.max(0, Math.min(PHONICS[lang].sets.length - 1, parseInt(b.set, 10) || 0)));
    return { ok: true, set: pupilSet(ctx.db, p.id, lang) };
  });
  /** One child: every sound taught so far and where they stand, recent checks and practice. */
  r.get('/api/phonics/pupil/:pupilId', (ctx) => {
    const u = requireStaff(ctx);
    const p = canSeePupil(ctx.db, u, ctx.params.pupilId);
    if (!p) fail(404, 'pupil_not_found');
    const lang = checkLang(String(ctx.query.lang || pupilLangs(ctx.db, p.id)[0] || 'en'));
    const set = pupilSet(ctx.db, p.id, lang);
    const words = ctx.db.all("SELECT item, ok, kind, created_at FROM phon_checks WHERE pupil_id = ? AND lang = ? AND kind != 'sound' ORDER BY id DESC LIMIT 100", p.id, lang);
    const practice = ctx.db.all("SELECT activity, COUNT(*) AS n, SUM(ok) AS ok FROM phon_attempts WHERE pupil_id = ? AND lang = ? AND created_at >= ? GROUP BY activity", p.id, lang, weekAgo());
    const missed = ctx.db.all("SELECT item, COUNT(*) AS n FROM phon_attempts WHERE pupil_id = ? AND lang = ? AND activity = 'read' AND ok = 0 AND created_at >= ? GROUP BY item ORDER BY n DESC LIMIT 10", p.id, lang, weekAgo());
    return { pupil: { id: p.id, name: fullName(p), firstName: p.first_name }, lang, set, sounds: soundStatus(ctx.db, p.id, lang, set), checks: words, practice, missed, summary: phonicsSummary(ctx.db, p.id).find((x) => x.lang === lang) || null };
  });
  /** The teacher's check: a child reads sounds or words aloud and the teacher taps right or not yet. */
  r.post('/api/phonics/checks', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const p = canSeePupil(ctx.db, u, b.pupilId);
    if (!p) fail(404, 'pupil_not_found');
    const lang = checkLang(String(b.lang || ''));
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 200).filter((x) => KINDS.includes(x.kind) && String(x.item || '').trim());
    ctx.db.tx(() => { for (const x of items) ctx.db.run('INSERT INTO phon_checks(school_id, pupil_id, lang, kind, item, ok, checked_by) VALUES (?,?,?,?,?,?,?)', u.school_id, p.id, lang, x.kind, String(x.item).slice(0, 60), x.ok ? 1 : 0, u.id); });
    return { ok: true, saved: items.length, sounds: soundStatus(ctx.db, p.id, lang, pupilSet(ctx.db, p.id, lang)) };
  });

  // ---- The mark book: phonics as evidence for a curriculum standard ----------------------------------------------
  // Level from the share of sounds taught so far that are secure or practised: under 40 % not yet, under 70 %
  // working towards, under 95 % met, otherwise exceeding.
  r.post('/api/phonics/markbook', async (ctx) => {
    requireStaff(ctx);
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId);
    const lang = checkLang(String(b.lang || ''));
    const standard = String(b.standard || '').slice(0, 60);
    if (!standard) fail(400, 'standard_needed');
    const pupils = ctx.db.all("SELECT u.id FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0", c.id);
    let n = 0;
    ctx.db.tx(() => {
      for (const p of pupils) {
        const set = pupilSet(ctx.db, p.id, lang);
        if (set === null) continue;
        const st = soundStatus(ctx.db, p.id, lang, set);
        if (!st.length) continue;
        const share = st.filter((x) => x.status === 'secure' || x.status === 'practised').length / st.length;
        const level = share < 0.4 ? 0 : share < 0.7 ? 1 : share < 0.95 ? 2 : 3;
        ctx.db.run('INSERT INTO standard_marks(school_id, pupil_id, assignment_id, task_title, standard, level, marked_by) VALUES (?,?,NULL,?,?,?,?)',
          c.school_id, p.id, `Phonics (${lang.toUpperCase()}) – set ${set + 1}`, standard, level, ctx.user.id);
        n++;
      }
    });
    app.audit(ctx, 'phonics_markbook', `${c.id} ${lang} ${standard}`);
    return { ok: true, marked: n };
  });

  // ---- Teachers' voices ---------------------------------------------------------------------------------------------
  r.get('/api/phonics/recordings', (ctx) => {
    const u = requireStaff(ctx);
    const lang = checkLang(String(ctx.query.lang || 'en'));
    const rows = ctx.db.all('SELECT a.item, a.file_id, a.owner_id, u.first_name, u.last_name FROM phon_audio a JOIN users u ON u.id = a.owner_id WHERE a.school_id = ? AND a.lang = ? ORDER BY a.created_at', u.school_id, lang);
    const out = {};
    for (const x of rows) (out[x.item] ||= []).push({ url: fileUrl(x.file_id), mine: x.owner_id === u.id, by: fullName(x) });
    return { recordings: out };
  });
  r.post('/api/phonics/recordings', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const lang = checkLang(String(b.lang || ''));
    const item = String(b.item || '');
    const idx = soundIndex(lang);
    const known = (item.startsWith('s:') && idx.has(item.slice(2)))
      || (item.startsWith('w:') && (wordsOf(ctx.db, u.school_id, lang).some((w) => w.text.toLowerCase() === item.slice(2))
        || PHONICS[lang].sets.some((s) => (s.tricky || []).some((x) => x.toLowerCase() === item.slice(2)))));
    if (!known) fail(400, 'unknown_item');
    const old = ctx.db.get('SELECT file_id FROM phon_audio WHERE school_id = ? AND lang = ? AND item = ? AND owner_id = ?', u.school_id, lang, item, u.id);
    let fid = null;
    if (b.fileId) {
      const f = ctx.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose = 'phonics_audio'", String(b.fileId), u.id);
      if (!f) fail(400, 'bad_file');
      fid = f.id;
      ctx.db.run('INSERT INTO phon_audio(school_id, lang, item, owner_id, file_id) VALUES (?,?,?,?,?) ON CONFLICT(school_id, lang, item, owner_id) DO UPDATE SET file_id = excluded.file_id, created_at = excluded.created_at',
        u.school_id, lang, item, u.id, fid);
    } else ctx.db.run('DELETE FROM phon_audio WHERE school_id = ? AND lang = ? AND item = ? AND owner_id = ?', u.school_id, lang, item, u.id);
    if (old && old.file_id !== fid) {
      const p = ctx.db.get('SELECT path FROM files WHERE id = ?', old.file_id)?.path;
      ctx.db.run('DELETE FROM files WHERE id = ?', old.file_id);
      if (p) app.files.removePaths([p]);
    }
    return { ok: true, url: fileUrl(fid) };
  });

  // ---- The school's own words, and hiding built-in ones ------------------------------------------------------------
  r.post('/api/phonics/words', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const lang = checkLang(String(b.lang || ''));
    const raw = String(b.word || '').trim().replace(/\s*·\s*/g, '·').replace(/[-.]/g, '·').slice(0, 80);
    const w = parseWord(raw);
    if (w.parts.length < 1 || w.parts.length > 15 || !w.text) fail(400, 'word_needed');
    const set = setOfWord(lang, raw);
    if (set < 0) fail(400, 'sound_not_taught', { sounds: w.parts.filter((p) => p.id && !soundIndex(lang).has(p.id)).map((p) => p.t) });
    if (wordsOf(ctx.db, u.school_id, lang).some((x) => x.text.toLowerCase() === w.text.toLowerCase())) fail(409, 'word_exists');
    const id = ctx.db.insert('INSERT INTO phon_words(school_id, lang, word, created_by) VALUES (?,?,?,?)', u.school_id, lang, raw, u.id);
    return { word: { ...w, set, own: true, id } };
  });
  r.del('/api/phonics/words/:id', (ctx) => {
    const u = requireStaff(ctx);
    ctx.db.run('DELETE FROM phon_words WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    return { ok: true };
  });
  r.post('/api/phonics/hide', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const lang = checkLang(String(b.lang || ''));
    const text = String(b.text || '').toLowerCase().slice(0, 60);
    if (b.hidden) ctx.db.run('INSERT OR IGNORE INTO phon_hidden(school_id, lang, text) VALUES (?,?,?)', u.school_id, lang, text);
    else ctx.db.run('DELETE FROM phon_hidden WHERE school_id = ? AND lang = ? AND text = ?', u.school_id, lang, text);
    return { ok: true };
  });

  // ---- Decodable stories (1.24.0) ------------------------------------------------------------------------------------
  // Built-in stories are "b<number>", a school's own "s<id>". A child sees the stories of their set and the sets before.
  const ownWordsOf = (db, schoolId, lang) => db.all('SELECT word FROM phon_words WHERE school_id = ? AND lang = ?', schoolId, lang).map((x) => x.word);
  const storyList = (db, schoolId, lang) => {
    const hidden = new Set(db.all('SELECT story FROM phon_story_hidden WHERE school_id = ? AND lang = ?', schoolId, lang).map((x) => x.story));
    return [
      ...(STORIES[lang] || []).map((st, i) => ({ key: `b${i}`, own: false, story: st })),
      ...db.all('SELECT * FROM phon_stories WHERE school_id = ? AND lang = ? ORDER BY set_index, id', schoolId, lang)
        .map((x) => ({ key: `s${x.id}`, own: true, id: x.id, story: { set: x.set_index, title: x.title, pages: JSON.parse(x.pages || '[]'), extra: [] } })),
    ].map((x) => ({ ...x, hidden: hidden.has(x.key) }));
  };
  r.get('/api/phonics/stories', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil']);
    const lang = checkLang(String(ctx.query.lang || 'en'));
    const staff = isStaff(u);
    const upTo = staff ? Infinity : pupilSet(ctx.db, u.id, lang);
    if (upTo === null) return { stories: [] };
    const own = ownWordsOf(ctx.db, u.school_id, lang);
    const read = staff ? new Set() : new Set(ctx.db.all("SELECT DISTINCT item FROM phon_attempts WHERE pupil_id = ? AND lang = ? AND activity = 'story'", u.id, lang).map((x) => x.item));
    return {
      stories: storyList(ctx.db, u.school_id, lang).filter((x) => (staff || !x.hidden) && x.story.set <= upTo).map((x) => ({
        key: x.key, own: x.own, hidden: x.hidden, set: x.story.set, title: x.story.title, pages: x.story.pages.length, pic: x.story.pages[0]?.pic || '📖', read: read.has(x.key),
        ...(staff && x.own ? { problems: storyCheck(lang, x.story, own).notTaught } : {}),
      })),
    };
  });
  r.get('/api/phonics/stories/:key', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil']);
    const lang = checkLang(String(ctx.query.lang || 'en'));
    const x = storyList(ctx.db, u.school_id, lang).find((s) => s.key === ctx.params.key);
    if (!x || (!isStaff(u) && (x.hidden || x.story.set > (pupilSet(ctx.db, u.id, lang) ?? -1)))) fail(404, 'not_found');
    const own = ownWordsOf(ctx.db, u.school_id, lang);
    return { key: x.key, own: x.own, lang, ...storyOut(lang, x.story, own), ...(isStaff(u) && x.own ? { raw: x.story, ...storyCheck(lang, x.story, own) } : {}) };
  });
  const readStory = (b) => {
    const lang = checkLang(String(b.lang || ''));
    const set = Math.max(0, Math.min(PHONICS[lang].sets.length - 1, parseInt(b.set, 10) || 0));
    const title = String(b.title || '').trim().slice(0, 120);
    const pages = (Array.isArray(b.pages) ? b.pages : []).slice(0, 20).map((p) => ({ text: String(p.text || '').trim().slice(0, 400), pic: String(p.pic || '').slice(0, 16) })).filter((p) => p.text);
    if (!title || !pages.length) fail(400, 'missing_fields');
    return { lang, set, title, pages };
  };
  /** Check a story while it is written: words a child on that set cannot read yet. */
  r.post('/api/phonics/stories/check', async (ctx) => {
    const u = requireStaff(ctx);
    const v = readStory(await readJson(ctx.req));
    return storyCheck(v.lang, { ...v, extra: [] }, ownWordsOf(ctx.db, u.school_id, v.lang));
  });
  r.post('/api/phonics/stories', async (ctx) => {
    const u = requireStaff(ctx);
    const v = readStory(await readJson(ctx.req));
    const id = ctx.db.insert('INSERT INTO phon_stories(school_id, lang, set_index, title, pages, created_by) VALUES (?,?,?,?,?,?)', u.school_id, v.lang, v.set, v.title, JSON.stringify(v.pages), u.id);
    return { key: `s${id}`, ...storyCheck(v.lang, { ...v, extra: [] }, ownWordsOf(ctx.db, u.school_id, v.lang)) };
  });
  r.put('/api/phonics/stories/:id', async (ctx) => {
    const u = requireStaff(ctx);
    const old = ctx.db.get('SELECT * FROM phon_stories WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!old) fail(404, 'not_found');
    const v = readStory({ ...(await readJson(ctx.req)), lang: old.lang });
    ctx.db.run('UPDATE phon_stories SET set_index = ?, title = ?, pages = ? WHERE id = ?', v.set, v.title, JSON.stringify(v.pages), old.id);
    return { ok: true, ...storyCheck(v.lang, { ...v, extra: [] }, ownWordsOf(ctx.db, u.school_id, v.lang)) };
  });
  r.del('/api/phonics/stories/:id', (ctx) => {
    const u = requireStaff(ctx);
    ctx.db.run('DELETE FROM phon_stories WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    return { ok: true };
  });
  r.post('/api/phonics/stories/hide', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const lang = checkLang(String(b.lang || ''));
    const key = String(b.key || '');
    if (!/^[bs]\d+$/.test(key)) fail(400, 'bad_story');
    if (b.hidden) ctx.db.run('INSERT OR IGNORE INTO phon_story_hidden(school_id, lang, story) VALUES (?,?,?)', u.school_id, lang, key);
    else ctx.db.run('DELETE FROM phon_story_hidden WHERE school_id = ? AND lang = ? AND story = ?', u.school_id, lang, key);
    return { ok: true };
  });

}
