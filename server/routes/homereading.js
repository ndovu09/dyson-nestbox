// Home reading (1.24.0).
// - The reading record: a family notes "we read together tonight" – which book, about how long, how they read and a
//   word for the teacher. Children can note their own reading too; the teacher sees the class, answers with a word
//   and ticks entries as seen. Kept one year, deleted with the pupil.
// - Reading challenges: a class reads a number of books between two dates. Books finished in the reading record and
//   school library books brought back both count (the teacher chooses). The class works together: children see the
//   class total and their own books, never a ranking of classmates.
// - "Books you might like": school library books a child has not read yet – by the same author or in the same series
//   as books they read, about the same things, liked by their class – available ones first.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, requireClass, canSeePupil, isStaff, pupilClassIds, pupilName, fullName, STAFF } from '../perms.js';
import { titleOut } from './lending.js';
import { zoneDay } from './calendar.js';
import { featureOn } from '../features.js';

const HOW = ['together', 'to_me', 'alone', 'listened'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
const dayPlus = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Books a pupil finished between two days: from the reading record and (if counted) library books brought back. */
export function booksRead(db, pupilId, from, to, counts = 'both') {
  const seen = new Map();
  if (counts !== 'library') {
    for (const e of db.all('SELECT title, title_id, day FROM home_reading WHERE pupil_id = ? AND finished = 1 AND day BETWEEN ? AND ?', pupilId, from, to)) {
      const key = e.title_id ? `t${e.title_id}` : `x${norm(e.title)}`;
      if (!seen.has(key)) seen.set(key, { title: e.title, day: e.day, from: 'record' });
    }
  }
  if (counts !== 'log') {
    for (const l of db.all(`SELECT l.title_id, substr(l.returned_at, 1, 10) AS day, t.title FROM lib_loans l JOIN lib_titles t ON t.id = l.title_id
        WHERE l.borrower_id = ? AND l.returned_at IS NOT NULL AND l.lost = 0 AND substr(l.returned_at, 1, 10) BETWEEN ? AND ?`, pupilId, from, to)) {
      const key = `t${l.title_id}`;
      if (!seen.has(key) && ![...seen.values()].some((x) => norm(x.title) === norm(l.title))) seen.set(key, { title: l.title, day: l.day, from: 'library' });
    }
  }
  return [...seen.values()];
}

/** Sweep: reading record entries older than a year. */
export function sweepHomeReading(db) {
  return Number(db.run('DELETE FROM home_reading WHERE day < ?', dayPlus(zoneDay(), -366)).changes);
}

/** Library titles this pupil might like, best first. */
export function suggestions(db, pupil, limit = 12) {
  const sid = pupil.school_id;
  const readIds = new Set([
    ...db.all('SELECT DISTINCT title_id FROM lib_loans WHERE borrower_id = ? AND title_id IS NOT NULL', pupil.id).map((x) => x.title_id),
    ...db.all('SELECT DISTINCT title_id FROM home_reading WHERE pupil_id = ? AND title_id IS NOT NULL', pupil.id).map((x) => x.title_id),
    ...db.all("SELECT title_id FROM lib_reservations WHERE user_id = ? AND status IN ('waiting','ready')", pupil.id).map((x) => x.title_id),
  ]);
  const readTitles = readIds.size ? db.all(`SELECT * FROM lib_titles WHERE id IN ${inList([...readIds])}`, ...readIds) : [];
  const liked = new Set(db.all('SELECT title_id FROM lib_reviews WHERE user_id = ? AND stars >= 4', pupil.id).map((x) => x.title_id));
  const authors = new Map(), series = new Map(), subjects = new Map(), ages = new Map(), langs = new Map();
  const add = (m, k, w) => { if (k) m.set(k, (m.get(k) || 0) + w); };
  for (const t of readTitles) {
    const w = liked.has(t.id) ? 2 : 1;
    for (const a of String(t.author).split(/[;&]|\band\b|\bet\b|\bund\b/).map(norm).filter(Boolean)) add(authors, a, w);
    add(series, norm(t.series), w);
    for (const s of String(t.subjects).split(/[;,|]/).map(norm).filter((x) => x.length > 2)) add(subjects, s, w);
    add(ages, t.age, 1); add(langs, t.lang, 1);
  }
  // Classmates' books this year
  const cls = pupilClassIds(db, pupil.id);
  const mates = db.all(`SELECT DISTINCT pupil_id FROM class_pupils WHERE class_id IN ${inList(cls)} AND pupil_id != ?`, ...cls, pupil.id).map((x) => x.pupil_id);
  const popular = new Map(db.all(`SELECT title_id, COUNT(DISTINCT borrower_id) AS n FROM lib_loans WHERE borrower_id IN ${inList(mates)} AND issued_at >= ? GROUP BY title_id`, ...mates, dayPlus(zoneDay(), -365)).map((x) => [x.title_id, x.n]));
  const schoolPop = new Map(db.all('SELECT title_id, COUNT(*) AS n FROM lib_loans WHERE school_id = ? AND issued_at >= ? GROUP BY title_id', sid, dayPlus(zoneDay(), -365)).map((x) => [x.title_id, x.n]));
  const topAge = [...ages.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  const scored = [];
  for (const t of db.all("SELECT t.* FROM lib_titles t WHERE t.school_id = ? AND EXISTS (SELECT 1 FROM lib_copies c WHERE c.title_id = t.id AND c.status IN ('available','loaned','held'))", sid)) {
    if (readIds.has(t.id)) continue;
    let score = 0; const why = [];
    const a = String(t.author).split(/[;&]|\band\b|\bet\b|\bund\b/).map(norm).filter(Boolean).reduce((m, x) => Math.max(m, authors.get(x) || 0), 0);
    if (a) { score += 4 + a; why.push('author'); }
    const s = series.get(norm(t.series)) || 0;
    if (s && norm(t.series)) { score += 5 + s; why.push('series'); }
    const sub = String(t.subjects).split(/[;,|]/).map(norm).filter((x) => subjects.has(x)).length;
    if (sub) { score += Math.min(3, sub); why.push('subjects'); }
    const pop = popular.get(t.id) || 0;
    if (pop) { score += Math.min(3, pop / 2); if (pop >= 2) why.push('classmates'); }
    if (topAge && t.age === topAge) score += 1.5;
    if (langs.size && langs.has(t.lang)) score += 1;
    score += Math.min(1, (schoolPop.get(t.id) || 0) / 10);
    if (!readTitles.length && !pop) why.push('popular');
    scored.push({ t, score, why });
  }
  scored.sort((x, y) => y.score - x.score || x.t.title.localeCompare(y.t.title));
  const out = scored.slice(0, limit * 3).map((x) => ({ ...titleOut(db, x.t), why: x.why, score: Math.round(x.score * 10) / 10 }));
  out.sort((x, y) => (y.available > 0) - (x.available > 0) || y.score - x.score);
  return out.slice(0, limit);
}

export function register(r, app) {
  const entryOut = (db, e, viewer) => {
    const by = e.by_user ? db.get('SELECT first_name, last_name, role FROM users WHERE id = ?', e.by_user) : null;
    return {
      id: e.id, day: e.day, title: e.title, titleId: e.title_id, minutes: e.minutes, how: e.how, finished: !!e.finished, comment: e.comment,
      teacherNote: e.teacher_note, seen: !!e.seen_at, byRole: e.by_role, by: by ? (by.role === 'pupil' ? by.first_name : fullName(by)) : '',
      mine: e.by_user === viewer.id, canChange: e.by_user === viewer.id && e.day >= dayPlus(zoneDay(), -14),
    };
  };
  const challengeOut = (db, c, pupilIds, { perPupil = false } = {}) => {
    const per = pupilIds.map((id) => ({ id, books: booksRead(db, id, c.starts_on, c.ends_on, c.counts).length }));
    const total = per.reduce((s, x) => s + x.books, 0);
    return {
      id: c.id, classId: c.class_id, title: c.title, goalBooks: c.goal_books, eachBooks: c.each_books, startsOn: c.starts_on, endsOn: c.ends_on, counts: c.counts,
      total, pupils: pupilIds.length, reachedEach: c.each_books ? per.filter((x) => x.books >= c.each_books).length : null,
      ...(perPupil ? { perPupil: Object.fromEntries(per.map((x) => [x.id, x.books])) } : {}),
    };
  };
  const classPupils = (db, classId) => db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", classId);
  const pupilFor = (ctx, id) => {
    const u = requireUser(ctx, [...STAFF, 'parent', 'pupil']);
    const p = canSeePupil(ctx.db, u, id === 'me' ? u.id : id);
    if (!p) fail(404, 'pupil_not_found');
    return { u, p };
  };

  // ---- One child's reading record ---------------------------------------------------------------------------------------
  r.get('/api/home-reading/:pupilId', (ctx) => {
    const { u, p } = pupilFor(ctx, ctx.params.pupilId);
    const today = zoneDay();
    const entries = ctx.db.all('SELECT * FROM home_reading WHERE pupil_id = ? ORDER BY day DESC, id DESC LIMIT 120', p.id);
    const week = ctx.db.get('SELECT COUNT(DISTINCT day) AS days, COALESCE(SUM(minutes), 0) AS minutes FROM home_reading WHERE pupil_id = ? AND day > ?', p.id, dayPlus(today, -7));
    const cls = pupilClassIds(ctx.db, p.id);
    const challenges = ctx.db.all(`SELECT * FROM reading_challenges WHERE class_id IN ${inList(cls)} AND ends_on >= ? ORDER BY ends_on`, ...cls, dayPlus(today, -14))
      .map((c) => ({ ...challengeOut(ctx.db, c, classPupils(ctx.db, c.class_id).map((x) => x.id)), mine: booksRead(ctx.db, p.id, c.starts_on, c.ends_on, c.counts) }));
    // a run of days in a row with reading, up to today or yesterday
    const days = new Set(ctx.db.all('SELECT DISTINCT day FROM home_reading WHERE pupil_id = ? AND day > ?', p.id, dayPlus(today, -100)).map((x) => x.day));
    let streak = 0; let d = days.has(today) ? today : dayPlus(today, -1);
    while (days.has(d)) { streak++; d = dayPlus(d, -1); }
    return {
      pupil: { id: p.id, name: pupilName(p), firstName: p.first_name }, today, entries: entries.map((e) => entryOut(ctx.db, e, u)),
      week: { days: week.days, minutes: week.minutes }, streak, challenges,
      library: featureOn(ctx.school, 'lending'),
    };
  });
  const readEntry = (b, old) => {
    const today = zoneDay();
    const day = String(b.day ?? old?.day ?? today);
    if (!DAY.test(day) || day > today || day < dayPlus(today, -60)) fail(400, 'bad_date');
    const title = clip(b.title ?? old?.title, 200);
    const minutes = b.minutes === null || b.minutes === '' ? null : b.minutes === undefined ? old?.minutes ?? null : Math.max(1, Math.min(600, Math.round(Number(b.minutes)) || 0)) || null;
    return {
      day, title, minutes, how: HOW.includes(b.how) ? b.how : old?.how || 'together', finished: b.finished === undefined ? old?.finished || 0 : b.finished ? 1 : 0,
      comment: clip(b.comment ?? old?.comment, 1000),
    };
  };
  r.post('/api/home-reading', async (ctx) => {
    const b = await readJson(ctx.req);
    const { u, p } = pupilFor(ctx, b.pupilId ?? 'me');
    const e = readEntry(b);
    let titleId = null;
    if (b.titleId) {
      const t = ctx.db.get('SELECT id, title FROM lib_titles WHERE id = ? AND school_id = ?', Number(b.titleId), u.school_id);
      if (t) { titleId = t.id; if (!e.title) e.title = t.title; }
    }
    if (!e.title && !e.comment && !e.minutes) fail(400, 'missing_fields');
    if (!app.limiter.hit('homereading:' + u.id, 60, 3600000)) fail(429, 'too_many_requests');
    const role = u.role === 'parent' ? 'parent' : u.role === 'pupil' ? 'pupil' : 'staff';
    const id = ctx.db.insert('INSERT INTO home_reading(school_id, pupil_id, by_user, by_role, day, title, title_id, minutes, how, finished, comment) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      p.school_id, p.id, u.id, role, e.day, e.title, titleId, e.minutes, e.how, e.finished, e.comment);
    return { entry: entryOut(ctx.db, ctx.db.get('SELECT * FROM home_reading WHERE id = ?', id), u) };
  });
  const ownEntry = (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'parent', 'pupil']);
    const e = ctx.db.get('SELECT * FROM home_reading WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!e || !canSeePupil(ctx.db, u, e.pupil_id)) fail(404, 'not_found');
    return { u, e };
  };
  r.put('/api/home-reading/entry/:id', async (ctx) => {
    const { u, e } = ownEntry(ctx);
    if (e.by_user !== u.id || e.day < dayPlus(zoneDay(), -14)) fail(403, 'forbidden');
    const v = readEntry(await readJson(ctx.req), e);
    ctx.db.run('UPDATE home_reading SET day = ?, title = ?, minutes = ?, how = ?, finished = ?, comment = ? WHERE id = ?', v.day, v.title || e.title, v.minutes, v.how, v.finished, v.comment, e.id);
    return { entry: entryOut(ctx.db, ctx.db.get('SELECT * FROM home_reading WHERE id = ?', e.id), u) };
  });
  r.del('/api/home-reading/entry/:id', (ctx) => {
    const { u, e } = ownEntry(ctx);
    if (e.by_user !== u.id && !isStaff(u)) fail(403, 'forbidden');
    ctx.db.run('DELETE FROM home_reading WHERE id = ?', e.id);
    return { ok: true };
  });
  /** The teacher's word back, and "seen". */
  r.post('/api/home-reading/entry/:id/note', async (ctx) => {
    const { e } = ownEntry(ctx);
    requireStaff(ctx);
    const b = await readJson(ctx.req);
    ctx.db.run('UPDATE home_reading SET teacher_note = ?, seen_at = COALESCE(seen_at, ?) WHERE id = ?', clip(b.note, 500), new Date().toISOString(), e.id);
    return { ok: true };
  });

  // ---- The class --------------------------------------------------------------------------------------------------------
  r.get('/api/home-reading/class/:classId', (ctx) => {
    const c = requireClass(ctx, ctx.params.classId);
    const today = zoneDay();
    const from = DAY.test(ctx.query.from || '') ? ctx.query.from : dayPlus(today, -13);
    const to = DAY.test(ctx.query.to || '') ? ctx.query.to : today;
    const pupils = classPupils(ctx.db, c.id);
    const challenges = ctx.db.all('SELECT * FROM reading_challenges WHERE class_id = ? ORDER BY ends_on DESC', c.id).map((x) => challengeOut(ctx.db, x, pupils.map((p) => p.id), { perPupil: true }));
    return {
      class: { id: c.id, name: c.name }, from, to, today, challenges,
      pupils: pupils.map((p) => {
        const rows = ctx.db.all('SELECT * FROM home_reading WHERE pupil_id = ? AND day BETWEEN ? AND ? ORDER BY day DESC, id DESC', p.id, from, to);
        return {
          id: p.id, name: pupilName(p), firstName: p.first_name, avatar: p.avatar,
          days: new Set(rows.map((x) => x.day)).size, minutes: rows.reduce((s, x) => s + (x.minutes || 0), 0), finished: rows.filter((x) => x.finished).length,
          unseen: rows.filter((x) => !x.seen_at && x.by_role !== 'staff').length, last: ctx.db.get('SELECT MAX(day) AS d FROM home_reading WHERE pupil_id = ?', p.id).d,
          entries: rows.slice(0, 20).map((e) => entryOut(ctx.db, e, ctx.user)),
        };
      }),
    };
  });
  r.post('/api/home-reading/class/:classId/seen', (ctx) => {
    const c = requireClass(ctx, ctx.params.classId);
    const ids = classPupils(ctx.db, c.id).map((p) => p.id);
    ctx.db.run(`UPDATE home_reading SET seen_at = ? WHERE seen_at IS NULL AND pupil_id IN ${inList(ids)}`, new Date().toISOString(), ...ids);
    return { ok: true };
  });

  // ---- Challenges -------------------------------------------------------------------------------------------------------
  const readChallenge = (b, old) => {
    const title = clip(b.title ?? old?.title, 120);
    if (!title) fail(400, 'title_needed');
    const startsOn = String(b.startsOn ?? old?.starts_on ?? ''), endsOn = String(b.endsOn ?? old?.ends_on ?? '');
    if (!DAY.test(startsOn) || !DAY.test(endsOn) || endsOn < startsOn) fail(400, 'bad_date');
    const n = (v, o) => Math.max(0, Math.min(10000, Math.round(Number(v ?? o ?? 0)) || 0));
    const goal = n(b.goalBooks, old?.goal_books), each = n(b.eachBooks, old?.each_books);
    if (!goal && !each) fail(400, 'goal_needed');
    return { title, startsOn, endsOn, goal, each, counts: ['both', 'log', 'library'].includes(b.counts) ? b.counts : old?.counts || 'both' };
  };
  r.post('/api/reading-challenges', async (ctx) => {
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId);
    const v = readChallenge(b);
    const id = ctx.db.insert('INSERT INTO reading_challenges(school_id, class_id, title, goal_books, each_books, starts_on, ends_on, counts, created_by) VALUES (?,?,?,?,?,?,?,?,?)',
      c.school_id, c.id, v.title, v.goal, v.each, v.startsOn, v.endsOn, v.counts, ctx.user.id);
    app.audit(ctx, 'reading_challenge_created', id);
    return { id };
  });
  const ownChallenge = (ctx) => {
    const u = requireStaff(ctx);
    const x = ctx.db.get('SELECT * FROM reading_challenges WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!x) fail(404, 'not_found');
    requireClass(ctx, x.class_id);
    return x;
  };
  r.put('/api/reading-challenges/:id', async (ctx) => {
    const x = ownChallenge(ctx);
    const v = readChallenge(await readJson(ctx.req), x);
    ctx.db.run('UPDATE reading_challenges SET title = ?, goal_books = ?, each_books = ?, starts_on = ?, ends_on = ?, counts = ? WHERE id = ?', v.title, v.goal, v.each, v.startsOn, v.endsOn, v.counts, x.id);
    return { ok: true };
  });
  r.del('/api/reading-challenges/:id', (ctx) => {
    const x = ownChallenge(ctx);
    ctx.db.run('DELETE FROM reading_challenges WHERE id = ?', x.id);
    return { ok: true };
  });

  // ---- Books you might like ------------------------------------------------------------------------------------------------
  r.get('/api/lending/suggest/:pupilId', (ctx) => {
    const { p } = pupilFor(ctx, ctx.params.pupilId);
    if (!featureOn(ctx.school, 'lending')) fail(403, 'feature_off', { feature: 'lending' });
    return { books: suggestions(ctx.db, p, Math.max(3, Math.min(24, Number(ctx.query.n) || 12))) };
  });
}
