// Weekly spelling: teachers set word lists (with optional example sentences and their
// own voice recordings); pupils practise them as games and take the test, which is
// marked on the server. Results stay with the pupil until their data is deleted.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { pickLang } from '../contentlangs.js';
import {
  requireUser, requireStaff, requireClass, accessibleClass, pupilClassIds, childIds, staffClassIds, pupilName, isStaff,
} from '../perms.js';

const GAMES = ['learn', 'listen', 'unscramble', 'missing'];
const MAX_WORDS = 30;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');

/** How a typed answer is compared: accents always count; capitals only if the teacher says so. */
export function spellingMatch(typed, word, caseSensitive = false) {
  const norm = (s) => String(s ?? '').normalize('NFC').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim();
  const a = norm(typed), b = norm(word);
  return caseSensitive ? a === b : a.toLocaleLowerCase() === b.toLocaleLowerCase();
}

export function register(r, app) {
  const words = (db, listId) => db.all('SELECT * FROM spelling_words WHERE list_id = ? ORDER BY position, id', listId);
  const targets = (db, listId) => db.all('SELECT pupil_id FROM spelling_pupils WHERE list_id = ?', listId).map((x) => x.pupil_id);
  const forPupil = (db, l, pupilId) => { const t = targets(db, l.id); return !t.length || t.includes(pupilId); };

  const wordOut = (w) => ({ id: w.id, word: w.word, sentence: w.sentence, audio: w.audio_file ? `/files/${w.audio_file}` : null, audioFileId: w.audio_file });
  const listOut = (db, l, { withWords = false, pupilId = null } = {}) => {
    const out = {
      id: l.id, classId: l.class_id, title: l.title, lang: l.lang, weekOf: l.week_of, testDate: l.test_date, caseSensitive: !!l.case_sensitive,
      className: db.get('SELECT name FROM classes WHERE id = ?', l.class_id)?.name, wordCount: db.get('SELECT COUNT(*) AS n FROM spelling_words WHERE list_id = ?', l.id).n,
      pupilIds: targets(db, l.id), fromBooks: !!l.words_of,
    };
    if (withWords) out.words = words(db, l.id).map(wordOut);
    if (pupilId) {
      const best = db.get("SELECT score, max, created_at FROM spelling_attempts WHERE list_id = ? AND pupil_id = ? AND mode = 'test' ORDER BY score * 1.0 / MAX(max, 1) DESC, id DESC LIMIT 1", l.id, pupilId);
      out.best = best ? { score: best.score, max: best.max, at: best.created_at } : null;
      out.games = db.get("SELECT COUNT(*) AS n FROM spelling_attempts WHERE list_id = ? AND pupil_id = ? AND mode != 'test'", l.id, pupilId).n;
    }
    return out;
  };

  // Lists that are current: no test date yet, or a test date in the last 3 weeks (and future ones).
  function currentLists(db, classIds, pupilId) {
    const since = new Date(Date.now() - 21 * 86400000).toISOString().slice(0, 10);
    return db.all(`SELECT * FROM spelling_lists WHERE class_id IN ${inList(classIds)} AND (test_date IS NULL OR test_date >= ?)
      ORDER BY COALESCE(week_of, test_date, created_at) DESC LIMIT 20`, ...classIds, since).filter((l) => !pupilId || forPupil(db, l, pupilId));
  }

  function requireList(ctx, id, { write = false } = {}) {
    const u = requireUser(ctx);
    const l = ctx.db.get('SELECT * FROM spelling_lists WHERE id = ? AND school_id = ?', Number(id), u.school_id);
    if (!l) fail(404, 'not_found');
    if (isStaff(u)) { if (!accessibleClass(ctx.db, u, l.class_id)) fail(404, 'not_found'); return l; }
    if (write) fail(403, 'forbidden');
    if (u.role === 'pupil' && pupilClassIds(ctx.db, u.id).includes(l.class_id) && forPupil(ctx.db, l, u.id)) return l;
    if (u.role === 'parent' && childIds(ctx.db, u.id).some((c) => pupilClassIds(ctx.db, c).includes(l.class_id) && forPupil(ctx.db, l, c))) return l;
    fail(404, 'not_found');
  }

  r.get('/api/spelling', (ctx) => {
    const u = requireUser(ctx);
    if (u.role === 'pupil') return { lists: currentLists(ctx.db, pupilClassIds(ctx.db, u.id), u.id).map((l) => listOut(ctx.db, l, { pupilId: u.id })) };
    if (u.role === 'parent') {
      const kid = Number(ctx.query.pupilId);
      if (!childIds(ctx.db, u.id).includes(kid)) fail(404, 'pupil_not_found');
      return { lists: currentLists(ctx.db, pupilClassIds(ctx.db, kid), kid).map((l) => listOut(ctx.db, l, { withWords: true, pupilId: kid })) };
    }
    requireStaff(ctx);
    const ids = ctx.query.classId ? [requireClass(ctx, ctx.query.classId).id] : staffClassIds(ctx.db, u);
    // Pupils' own "Words from my books" lists (1.19.2) are shown with the books, not here
    const rows = ctx.db.all(`SELECT * FROM spelling_lists WHERE class_id IN ${inList(ids)} AND words_of IS NULL ORDER BY COALESCE(week_of, test_date, created_at) DESC LIMIT 100`, ...ids);
    return {
      lists: rows.map((l) => ({
        ...listOut(ctx.db, l),
        tested: ctx.db.get("SELECT COUNT(DISTINCT pupil_id) AS n FROM spelling_attempts WHERE list_id = ? AND mode = 'test'", l.id).n,
      })),
    };
  });

  r.get('/api/spelling/:id', (ctx) => {
    const l = requireList(ctx, ctx.params.id);
    return { list: listOut(ctx.db, l, { withWords: true, pupilId: ctx.user.role === 'pupil' ? ctx.user.id : null }) };
  });

  async function save(ctx, existing) {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId ?? existing?.class_id);
    const title = String(b.title ?? existing?.title ?? '').trim().slice(0, 120);
    if (!title) fail(400, 'missing_fields');
    const lang = pickLang(ctx.school, b.lang, existing?.lang || 'en'); // 1.44.0: the school's content languages
    const list = Array.isArray(b.words) ? b.words : null;
    if (!existing && !list) fail(400, 'missing_fields');
    let clean = null;
    if (list) {
      clean = list.map((w) => ({ word: String(w?.word ?? '').trim().slice(0, 40), sentence: String(w?.sentence ?? '').trim().slice(0, 200), audioFileId: w?.audioFileId ? String(w.audioFileId) : null }))
        .filter((w) => w.word);
      if (!clean.length) fail(400, 'no_words');
      if (clean.length > MAX_WORDS) fail(400, 'too_many_words');
      for (const w of clean) {
        if (!w.audioFileId) continue;
        const f = ctx.db.get("SELECT id FROM files WHERE id = ? AND school_id = ? AND purpose = 'spelling_audio'", w.audioFileId, u.school_id);
        if (!f) fail(400, 'bad_file');
      }
    }
    const date = (v, old) => (v === undefined ? old ?? null : v && DATE.test(v) ? v : null);
    const vals = [c.id, title, lang, date(b.weekOf, existing?.week_of), date(b.testDate, existing?.test_date), b.caseSensitive === undefined ? existing?.case_sensitive ?? 0 : b.caseSensitive ? 1 : 0];
    let id = existing?.id;
    let dropped = [];
    ctx.db.tx(() => {
      if (existing) ctx.db.run('UPDATE spelling_lists SET class_id = ?, title = ?, lang = ?, week_of = ?, test_date = ?, case_sensitive = ? WHERE id = ?', ...vals, id);
      else id = ctx.db.insert('INSERT INTO spelling_lists(class_id, title, lang, week_of, test_date, case_sensitive, school_id, author_id) VALUES (?,?,?,?,?,?,?,?)', ...vals, u.school_id, u.id);
      if (clean) {
        const before = words(ctx.db, id).map((w) => w.audio_file).filter(Boolean);
        ctx.db.run('DELETE FROM spelling_words WHERE list_id = ?', id);
        clean.forEach((w, i) => ctx.db.run('INSERT INTO spelling_words(list_id, position, word, sentence, audio_file) VALUES (?,?,?,?,?)', id, i, w.word, w.sentence, w.audioFileId));
        const kept = new Set(clean.map((w) => w.audioFileId));
        dropped = before.filter((f) => !kept.has(f));
      }
      if (Array.isArray(b.pupilIds)) {
        ctx.db.run('DELETE FROM spelling_pupils WHERE list_id = ?', id);
        for (const pid of b.pupilIds) if (ctx.db.get('SELECT 1 AS x FROM class_pupils WHERE class_id = ? AND pupil_id = ?', c.id, Number(pid))) ctx.db.run('INSERT INTO spelling_pupils(list_id, pupil_id) VALUES (?,?)', id, Number(pid));
      }
    });
    removeFiles(ctx, dropped);
    return { list: listOut(ctx.db, ctx.db.get('SELECT * FROM spelling_lists WHERE id = ?', id), { withWords: true }) };
  }

  // Deletes teacher recordings that are no longer used by any list.
  function removeFiles(ctx, ids) {
    const gone = ids.filter((f) => !ctx.db.get('SELECT 1 AS x FROM spelling_words WHERE audio_file = ?', f));
    if (!gone.length) return;
    const rows = ctx.db.all(`SELECT id, path FROM files WHERE id IN ${inList(gone)}`, ...gone);
    app.files.removePaths(rows.map((x) => x.path));
    for (const x of rows) ctx.db.run('DELETE FROM files WHERE id = ?', x.id);
  }

  r.post('/api/spelling', (ctx) => save(ctx, null));
  r.put('/api/spelling/:id', (ctx) => { const l = requireList(ctx, ctx.params.id, { write: true }); if (l.words_of) fail(400, 'list_from_books'); return save(ctx, l); });
  r.del('/api/spelling/:id', (ctx) => {
    const l = requireList(ctx, ctx.params.id, { write: true });
    const audio = words(ctx.db, l.id).map((w) => w.audio_file).filter(Boolean);
    ctx.db.run('DELETE FROM spelling_lists WHERE id = ?', l.id);
    removeFiles(ctx, audio);
    return { ok: true };
  });

  // Pupils: record a game, or take the test (marked here, so answers can't be faked).
  r.post('/api/spelling/:id/attempt', async (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const l = requireList(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    if (!app.limiter.hit('spell:' + u.id, 120, 10 * 60000)) fail(429, 'too_many_attempts');
    const list = words(ctx.db, l.id);
    if (b.mode === 'test') {
      const given = new Map((Array.isArray(b.answers) ? b.answers : []).map((a) => [Number(a?.wordId), String(a?.typed ?? '').slice(0, 60)]));
      const results = list.map((w) => ({ wordId: w.id, word: w.word, typed: given.get(w.id) ?? '', correct: spellingMatch(given.get(w.id), w.word, !!l.case_sensitive) }));
      const score = results.filter((x) => x.correct).length;
      ctx.db.insert('INSERT INTO spelling_attempts(list_id, pupil_id, mode, score, max, answers) VALUES (?,?,?,?,?,?)', l.id, u.id, 'test', score, list.length,
        JSON.stringify(results.map(({ wordId, typed, correct }) => ({ wordId, typed, correct }))));
      return { score, max: list.length, results };
    }
    if (!GAMES.includes(b.mode)) fail(400, 'bad_mode');
    const max = Math.max(0, Math.min(list.length, Math.round(Number(b.max) || list.length)));
    const score = Math.max(0, Math.min(max, Math.round(Number(b.score) || 0)));
    ctx.db.insert('INSERT INTO spelling_attempts(list_id, pupil_id, mode, score, max) VALUES (?,?,?,?,?)', l.id, u.id, b.mode, score, max);
    return { ok: true };
  });

  // Teachers: who has practised and tested, and which words were hardest.
  r.get('/api/spelling/:id/results', (ctx) => {
    requireStaff(ctx);
    const l = requireList(ctx, ctx.params.id, { write: true });
    const t = targets(ctx.db, l.id);
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", l.class_id)
      .filter((p) => !t.length || t.includes(p.id));
    const list = words(ctx.db, l.id);
    const missed = new Map(list.map((w) => [w.id, 0]));
    const rows = pupils.map((p) => {
      const tests = ctx.db.all("SELECT * FROM spelling_attempts WHERE list_id = ? AND pupil_id = ? AND mode = 'test' ORDER BY id", l.id, p.id);
      const latest = tests[tests.length - 1];
      if (latest) for (const a of JSON.parse(latest.answers || '[]')) if (!a.correct && missed.has(a.wordId)) missed.set(a.wordId, missed.get(a.wordId) + 1);
      const best = tests.reduce((m, x) => (!m || x.score / Math.max(x.max, 1) > m.score / Math.max(m.max, 1) ? x : m), null);
      return {
        id: p.id, name: pupilName(p), avatar: p.avatar,
        games: ctx.db.get("SELECT COUNT(*) AS n FROM spelling_attempts WHERE list_id = ? AND pupil_id = ? AND mode != 'test'", l.id, p.id).n,
        tests: tests.length,
        best: best ? { score: best.score, max: best.max } : null,
        latest: latest ? { score: latest.score, max: latest.max, at: latest.created_at, answers: JSON.parse(latest.answers || '[]') } : null,
      };
    });
    return {
      list: listOut(ctx.db, l, { withWords: true }),
      pupils: rows,
      hardest: list.map((w) => ({ word: w.word, missed: missed.get(w.id) })).filter((x) => x.missed > 0).sort((a, b) => b.missed - a.missed),
    };
  });
}
