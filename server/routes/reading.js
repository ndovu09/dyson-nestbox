// Reading aloud log (1.0.0). The teacher adds a passage; pupils record themselves reading it;
// the teacher listens, taps the words that were read wrongly and checks the time. Dyson
// Dyson-Nestbox then works out words read correctly per minute. Nothing is scored automatically:
// no speech recognition, no AI – a person always listens (see docs/guides/reading.md).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, requireClass, accessibleClass, pupilClassIds, requirePupilAccess, pupilName, isStaff, fullName } from '../perms.js';
import { isContentLang } from '../../web/js/contentlangs.js';

const LANGS = ['en', 'fr', 'de', 'lb', 'pt', 'it', 'other'];
const MAX_ATTEMPTS = 10;
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
export const wordsOf = (text) => String(text || '').split(/\s+/).filter(Boolean);
const parseErrors = (s) => { try { const v = JSON.parse(s || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
export const wcpm = (words, errors, seconds) => (seconds > 0 ? Math.round((Math.max(0, words - errors) / (seconds / 60)) * 10) / 10 : null);

/** Reviewed readings for one pupil, oldest first (for the progress graph). */
export function readingSeries(db, pupilId) {
  return db.all(`SELECT a.*, p.title, p.lang FROM reading_attempts a JOIN reading_passages p ON p.id = a.passage_id
    WHERE a.pupil_id = ? AND a.reviewed_at IS NOT NULL ORDER BY a.created_at`, pupilId)
    .map((a) => ({ id: a.id, title: a.title, lang: a.lang, at: a.created_at, words: a.words, errors: parseErrors(a.errors).length, seconds: a.seconds, wcpm: a.wcpm, note: a.note }));
}

export function register(r, app) {
  const passageOut = (db, p) => ({ id: p.id, classId: p.class_id, title: p.title, body: p.body, lang: p.lang, words: wordsOf(p.body).length, createdAt: p.created_at });
  const attemptOut = (db, a, { staff }) => {
    const base = { id: a.id, passageId: a.passage_id, at: a.created_at, audio: a.audio_file ? `/files/${a.audio_file}` : null, reviewed: !!a.reviewed_at, note: a.note };
    if (!staff) return base;
    const pupil = db.get('SELECT first_name, last_name, avatar FROM users WHERE id = ?', a.pupil_id);
    const reviewer = a.reviewed_by ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', a.reviewed_by) : null;
    return { ...base, pupilId: a.pupil_id, pupil: pupilName(pupil), avatar: pupil?.avatar, seconds: a.seconds, words: a.words, errors: parseErrors(a.errors), wcpm: a.wcpm, reviewedBy: reviewer ? fullName(reviewer) : null, reviewedAt: a.reviewed_at };
  };
  const requirePassage = (ctx) => {
    const u = requireUser(ctx, ['pupil', 'admin', 'teacher', 'support', 'specialist']);
    const p = ctx.db.get('SELECT * FROM reading_passages WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!p) fail(404, 'not_found');
    if (u.role === 'pupil' ? !pupilClassIds(ctx.db, u.id).includes(p.class_id) : !accessibleClass(ctx.db, u, p.class_id)) fail(404, 'not_found');
    return p;
  };
  const cleanPassage = (b, existing) => {
    const title = String(b.title ?? existing?.title ?? '').trim().slice(0, 200);
    const body = String(b.body ?? existing?.body ?? '').trim().slice(0, 4000);
    const lang = LANGS.includes(b.lang) || isContentLang(b.lang) ? b.lang : existing?.lang || 'en'; // 1.44.0: and every content language
    if (!title || !wordsOf(body).length) fail(400, 'missing_fields');
    return { title, body, lang };
  };

  r.get('/api/reading', (ctx) => {
    const u = requireUser(ctx, ['pupil', 'admin', 'teacher', 'support', 'specialist']);
    if (u.role === 'pupil') {
      const ids = pupilClassIds(ctx.db, u.id);
      const rows = ctx.db.all(`SELECT * FROM reading_passages WHERE class_id IN ${inList(ids)} ORDER BY id DESC LIMIT 100`, ...ids);
      return {
        passages: rows.map((p) => ({ ...passageOut(ctx.db, p),
          attempts: ctx.db.all('SELECT * FROM reading_attempts WHERE passage_id = ? AND pupil_id = ? ORDER BY id', p.id, u.id).map((a) => attemptOut(ctx.db, a, { staff: false })) })),
      };
    }
    const c = requireClass(ctx, ctx.query.classId);
    const rows = ctx.db.all('SELECT * FROM reading_passages WHERE class_id = ? ORDER BY id DESC', c.id);
    return {
      passages: rows.map((p) => ({ ...passageOut(ctx.db, p),
        attempts: ctx.db.get('SELECT COUNT(*) AS n FROM reading_attempts WHERE passage_id = ?', p.id).n,
        toReview: ctx.db.get('SELECT COUNT(*) AS n FROM reading_attempts WHERE passage_id = ? AND reviewed_at IS NULL', p.id).n })),
    };
  });

  r.post('/api/reading', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId);
    const v = cleanPassage(b);
    const id = ctx.db.insert('INSERT INTO reading_passages(school_id, class_id, author_id, title, body, lang) VALUES (?,?,?,?,?,?)', u.school_id, c.id, u.id, v.title, v.body, v.lang);
    return { id };
  });
  r.put('/api/reading/:id', async (ctx) => {
    requireStaff(ctx);
    const p = requirePassage(ctx);
    const b = await readJson(ctx.req);
    const v = cleanPassage(b, p);
    if (v.body !== p.body && ctx.db.get('SELECT 1 AS x FROM reading_attempts WHERE passage_id = ?', p.id)) fail(400, 'passage_in_use');
    ctx.db.run('UPDATE reading_passages SET title = ?, body = ?, lang = ? WHERE id = ?', v.title, v.body, v.lang, p.id);
    return { ok: true };
  });
  r.del('/api/reading/:id', (ctx) => {
    requireStaff(ctx);
    const p = requirePassage(ctx);
    const files = ctx.db.all('SELECT f.id, f.path FROM reading_attempts a JOIN files f ON f.id = a.audio_file WHERE a.passage_id = ?', p.id);
    ctx.db.tx(() => {
      for (const f of files) ctx.db.run('DELETE FROM files WHERE id = ?', f.id);
      ctx.db.run('DELETE FROM reading_passages WHERE id = ?', p.id);
    });
    app.files.removePaths(files.map((f) => f.path));
    return { ok: true };
  });

  r.get('/api/reading/:id', (ctx) => {
    const p = requirePassage(ctx);
    const staff = isStaff(ctx.user);
    const rows = staff
      ? ctx.db.all("SELECT a.* FROM reading_attempts a JOIN users u ON u.id = a.pupil_id WHERE a.passage_id = ? AND u.status = 'active' ORDER BY a.reviewed_at IS NOT NULL, a.id DESC", p.id)
      : ctx.db.all('SELECT * FROM reading_attempts WHERE passage_id = ? AND pupil_id = ? ORDER BY id', p.id, ctx.user.id);
    return { passage: passageOut(ctx.db, p), attempts: rows.map((a) => attemptOut(ctx.db, a, { staff })), maxAttempts: MAX_ATTEMPTS };
  });

  // A pupil sends a recording. The length is measured in the browser while recording.
  r.post('/api/reading/:id/attempts', async (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const p = requirePassage(ctx);
    const b = await readJson(ctx.req);
    const f = ctx.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose = 'reading_audio'", String(b.audioFileId || ''), u.id);
    if (!f || ctx.db.get('SELECT 1 AS x FROM reading_attempts WHERE audio_file = ?', f.id)) fail(400, 'bad_file');
    const used = ctx.db.get('SELECT COUNT(*) AS n FROM reading_attempts WHERE passage_id = ? AND pupil_id = ?', p.id, u.id).n;
    if (used >= MAX_ATTEMPTS) fail(400, 'no_attempts_left');
    const seconds = Math.max(0, Math.min(1800, Number(b.seconds) || 0)) || null;
    const id = ctx.db.insert('INSERT INTO reading_attempts(passage_id, pupil_id, audio_file, seconds, words) VALUES (?,?,?,?,?)', p.id, u.id, f.id, seconds, wordsOf(p.body).length);
    return { id };
  });

  // The teacher's review: which words (by position) were read wrongly, the reading time, a note.
  r.put('/api/reading/attempts/:aid', async (ctx) => {
    const u = requireStaff(ctx);
    const a = ctx.db.get('SELECT a.*, p.class_id, p.school_id FROM reading_attempts a JOIN reading_passages p ON p.id = a.passage_id WHERE a.id = ?', Number(ctx.params.aid));
    if (!a || a.school_id !== u.school_id || !accessibleClass(ctx.db, u, a.class_id)) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    const errors = [...new Set((Array.isArray(b.errors) ? b.errors : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < a.words))].sort((x, y) => x - y);
    const seconds = b.seconds === undefined ? a.seconds : Math.max(1, Math.min(1800, Number(b.seconds) || 0));
    const note = String(b.note ?? a.note ?? '').slice(0, 500);
    ctx.db.run('UPDATE reading_attempts SET errors = ?, seconds = ?, wcpm = ?, note = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?',
      JSON.stringify(errors), seconds, wcpm(a.words, errors.length, seconds), note, u.id, new Date().toISOString(), a.id);
    return { wcpm: wcpm(a.words, errors.length, seconds) };
  });
  r.del('/api/reading/attempts/:aid', (ctx) => {
    const u = requireUser(ctx, ['pupil', 'admin', 'teacher', 'support', 'specialist']);
    const a = ctx.db.get('SELECT a.*, p.class_id, p.school_id FROM reading_attempts a JOIN reading_passages p ON p.id = a.passage_id WHERE a.id = ?', Number(ctx.params.aid));
    if (!a || a.school_id !== u.school_id) fail(404, 'not_found');
    if (u.role === 'pupil' ? a.pupil_id !== u.id || a.reviewed_at : !accessibleClass(ctx.db, u, a.class_id)) fail(403, 'forbidden');
    const f = a.audio_file ? ctx.db.get('SELECT path FROM files WHERE id = ?', a.audio_file) : null;
    ctx.db.tx(() => {
      ctx.db.run('DELETE FROM reading_attempts WHERE id = ?', a.id);
      if (a.audio_file) ctx.db.run('DELETE FROM files WHERE id = ?', a.audio_file);
    });
    app.files.removePaths([f?.path]);
    return { ok: true };
  });

  r.get('/api/reading/pupil/:pupilId', (ctx) => {
    requireStaff(ctx);
    const p = requirePupilAccess(ctx, ctx.params.pupilId);
    return { pupil: { id: p.id, name: pupilName(p), avatar: p.avatar }, series: readingSeries(ctx.db, p.id) };
  });
}
