// Times tables: teachers assign tables to practise; pupils play quick games. Answers are
// checked here. For each question only the fact, whether it was right and the time taken
// are kept – enough for a heat map of known facts and personal bests. No leaderboards.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import {
  requireUser, requireStaff, requireClass, accessibleClass, pupilClassIds, childIds, staffClassIds, pupilName, isStaff,
} from '../perms.js';

export const TIMES_GAMES = ['sprint', 'nest', 'pairs', 'missing', 'race', 'truefalse', 'check'];
const OPS = { x: 0, d: 1, m: 2, tf: 3, p: 4 };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// Personal speed ranks (right answers per minute in Sprint or Hen race).
export const RANKS = [['egg', 0], ['chick', 8], ['chicken', 15], ['hen', 25], ['rooster', 35], ['golden', 50]];
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');

export const rankFor = (rate) => RANKS.reduce((r, [id, min]) => (rate >= min ? id : r), 'egg');
export function parseTables(v) {
  const list = (Array.isArray(v) ? v : []).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 12);
  return [...new Set(list)].sort((a, b) => a - b);
}
const factKey = (a, b) => (a <= b ? `${a}x${b}` : `${b}x${a}`);

/** Checks one answered question. Returns [table, factor, opcode, correct, ms] or null if invalid. */
export function checkItem(it, tables, maxF) {
  const t = Number(it?.t), f = Number(it?.f), op = String(it?.op || '');
  if (!tables.includes(t) || !Number.isInteger(f) || f < 1 || f > maxF || !(op in OPS)) return null;
  let ok;
  if (op === 'x') ok = Number(it.given) === t * f;
  else if (op === 'd' || op === 'm') ok = Number(it.given) === f;
  else if (op === 'tf') { const shown = Number(it.shown); if (!Number.isFinite(shown)) return null; ok = (shown === t * f) === (it.given === true); }
  else ok = it.ok === true; // pairs: matched at the first try
  const ms = Math.max(200, Math.min(60000, Math.round(Number(it.ms) || 0)));
  return [t, f, OPS[op], ok ? 1 : 0, ms];
}

/** Mastery of each fact from a list of stored items: -1 tricky, 1 practising, 2 secure, 3 secure and quick. */
export function masteryLevels(items) {
  const agg = new Map();
  for (const [t, f, , c, ms] of items) {
    const k = factKey(t, f);
    const a = agg.get(k) || { r: 0, w: 0, ms: 0 };
    if (c) { a.r++; a.ms += ms; } else a.w++;
    agg.set(k, a);
  }
  const out = {};
  for (const [k, a] of agg) {
    const n = a.r + a.w, acc = a.r / n, avg = a.r ? a.ms / a.r : Infinity;
    out[k] = a.w >= 2 && acc < 0.6 ? -1 : a.r >= 3 && acc >= 0.8 ? (avg <= 3000 ? 3 : 2) : 1;
  }
  return out;
}

export function register(r, app) {
  const targets = (db, id) => db.all('SELECT pupil_id FROM times_pupils WHERE set_id = ?', id).map((x) => x.pupil_id);
  const forPupil = (db, s, pid) => { const t = targets(db, s.id); return !t.length || t.includes(pid); };
  const setOut = (db, s) => ({
    id: s.id, classId: s.class_id, title: s.title, tables: JSON.parse(s.tables), division: !!s.division, maxFactor: s.max_factor,
    weekOf: s.week_of, dueDate: s.due_date, pupilIds: targets(db, s.id), className: db.get('SELECT name FROM classes WHERE id = ?', s.class_id)?.name,
  });
  const recentItems = (db, pupilId, setId = null, limit = 80) => db.all(
    `SELECT items FROM times_attempts WHERE pupil_id = ? ${setId ? 'AND set_id = ?' : ''} ORDER BY id DESC LIMIT ?`, ...(setId ? [pupilId, setId] : [pupilId]), limit,
  ).flatMap((a) => JSON.parse(a.items || '[]'));
  const bestRate = (db, pupilId, setId = null) => db.get(`SELECT MAX(rate) AS r FROM times_attempts WHERE pupil_id = ? ${setId ? 'AND set_id = ?' : ''}`, ...(setId ? [pupilId, setId] : [pupilId])).r || 0;
  const pupilStats = (db, pid) => {
    const best = bestRate(db, pid);
    return { bestRate: best, rank: rankFor(best), games: db.get('SELECT COUNT(*) AS n FROM times_attempts WHERE pupil_id = ?', pid).n };
  };

  function currentSets(db, classIds, pupilId) {
    const since = new Date(Date.now() - 21 * 86400000).toISOString().slice(0, 10);
    return db.all(`SELECT * FROM times_sets WHERE class_id IN ${inList(classIds)} AND (due_date IS NULL OR due_date >= ?) ORDER BY COALESCE(week_of, created_at) DESC LIMIT 20`, ...classIds, since)
      .filter((s) => !pupilId || forPupil(db, s, pupilId));
  }
  function requireSet(ctx, id, { write = false } = {}) {
    const u = requireUser(ctx);
    const s = ctx.db.get('SELECT * FROM times_sets WHERE id = ? AND school_id = ?', Number(id), u.school_id);
    if (!s) fail(404, 'not_found');
    if (isStaff(u)) { if (!accessibleClass(ctx.db, u, s.class_id)) fail(404, 'not_found'); return s; }
    if (write) fail(403, 'forbidden');
    if (u.role === 'pupil' && pupilClassIds(ctx.db, u.id).includes(s.class_id) && forPupil(ctx.db, s, u.id)) return s;
    if (u.role === 'parent' && childIds(ctx.db, u.id).some((c) => pupilClassIds(ctx.db, c).includes(s.class_id) && forPupil(ctx.db, s, c))) return s;
    fail(404, 'not_found');
  }

  r.get('/api/times', (ctx) => {
    const u = requireUser(ctx);
    if (u.role === 'pupil') {
      return { sets: currentSets(ctx.db, pupilClassIds(ctx.db, u.id), u.id).map((s) => ({ ...setOut(ctx.db, s), played: ctx.db.get('SELECT COUNT(*) AS n FROM times_attempts WHERE set_id = ? AND pupil_id = ?', s.id, u.id).n })), me: pupilStats(ctx.db, u.id) };
    }
    if (u.role === 'parent') {
      const kid = Number(ctx.query.pupilId);
      if (!childIds(ctx.db, u.id).includes(kid)) fail(404, 'pupil_not_found');
      return { sets: currentSets(ctx.db, pupilClassIds(ctx.db, kid), kid).map((s) => setOut(ctx.db, s)), child: pupilStats(ctx.db, kid) };
    }
    requireStaff(ctx);
    const ids = ctx.query.classId ? [requireClass(ctx, ctx.query.classId).id] : staffClassIds(ctx.db, u);
    const rows = ctx.db.all(`SELECT * FROM times_sets WHERE class_id IN ${inList(ids)} ORDER BY COALESCE(week_of, created_at) DESC LIMIT 100`, ...ids);
    return { sets: rows.map((s) => ({ ...setOut(ctx.db, s), players: ctx.db.get('SELECT COUNT(DISTINCT pupil_id) AS n FROM times_attempts WHERE set_id = ?', s.id).n })) };
  });

  // Pupils: their own heat map and personal bests.
  r.get('/api/times/me', (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const recent = ctx.db.all('SELECT game, correct, total, rate, created_at FROM times_attempts WHERE pupil_id = ? ORDER BY id DESC LIMIT 8', u.id);
    return { ...pupilStats(ctx.db, u.id), levels: masteryLevels(recentItems(ctx.db, u.id, null, 120)), recent };
  });

  r.get('/api/times/:id', (ctx) => {
    const s = requireSet(ctx, ctx.params.id);
    const out = setOut(ctx.db, s);
    if (ctx.user.role === 'pupil') out.bestRate = bestRate(ctx.db, ctx.user.id, s.id);
    return { set: out };
  });

  async function save(ctx, existing) {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId ?? existing?.class_id);
    const title = String(b.title ?? existing?.title ?? '').trim().slice(0, 120);
    if (!title) fail(400, 'missing_fields');
    const tables = b.tables === undefined && existing ? JSON.parse(existing.tables) : parseTables(b.tables);
    if (!tables.length) fail(400, 'no_tables');
    const date = (v, old) => (v === undefined ? old ?? null : v && DATE.test(v) ? v : null);
    const vals = [c.id, title, JSON.stringify(tables), b.division === undefined ? existing?.division ?? 0 : b.division ? 1 : 0,
      [10, 12].includes(Number(b.maxFactor)) ? Number(b.maxFactor) : existing?.max_factor ?? 10, date(b.weekOf, existing?.week_of), date(b.dueDate, existing?.due_date)];
    let id = existing?.id;
    ctx.db.tx(() => {
      if (existing) ctx.db.run('UPDATE times_sets SET class_id = ?, title = ?, tables = ?, division = ?, max_factor = ?, week_of = ?, due_date = ? WHERE id = ?', ...vals, id);
      else id = ctx.db.insert('INSERT INTO times_sets(class_id, title, tables, division, max_factor, week_of, due_date, school_id, author_id) VALUES (?,?,?,?,?,?,?,?,?)', ...vals, u.school_id, u.id);
      if (Array.isArray(b.pupilIds)) {
        ctx.db.run('DELETE FROM times_pupils WHERE set_id = ?', id);
        for (const pid of b.pupilIds) if (ctx.db.get('SELECT 1 AS x FROM class_pupils WHERE class_id = ? AND pupil_id = ?', c.id, Number(pid))) ctx.db.run('INSERT INTO times_pupils(set_id, pupil_id) VALUES (?,?)', id, Number(pid));
      }
    });
    return { set: setOut(ctx.db, ctx.db.get('SELECT * FROM times_sets WHERE id = ?', id)) };
  }
  r.post('/api/times', (ctx) => save(ctx, null));
  r.put('/api/times/:id', (ctx) => save(ctx, requireSet(ctx, ctx.params.id, { write: true })));
  r.del('/api/times/:id', (ctx) => {
    const s = requireSet(ctx, ctx.params.id, { write: true });
    ctx.db.run('DELETE FROM times_sets WHERE id = ?', s.id);
    return { ok: true };
  });

  // Pupils: record a game. Free practice (no set) may use any tables up to 12 × 12.
  r.post('/api/times/attempt', async (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    if (!app.limiter.hit('times:' + u.id, 120, 10 * 60000)) fail(429, 'too_many_attempts');
    const b = await readJson(ctx.req);
    if (!TIMES_GAMES.includes(b.game)) fail(400, 'bad_game');
    let setId = null, tables, maxF = 12;
    if (b.setId) {
      const s = requireSet(ctx, b.setId);
      setId = s.id; tables = JSON.parse(s.tables); maxF = s.max_factor;
    } else {
      tables = parseTables(b.tables);
      if (!tables.length) fail(400, 'no_tables');
    }
    const raw = Array.isArray(b.items) ? b.items.slice(0, 200) : [];
    const items = raw.map((it) => checkItem(it, tables, maxF)).filter(Boolean);
    if (!items.length) fail(400, 'no_answers');
    let streak = 0, best = 0;
    for (const it of items) { streak = it[3] ? streak + 1 : 0; best = Math.max(best, streak); }
    const correct = items.reduce((n, it) => n + it[3], 0);
    // Speed (right answers per minute) only for the timed racing games.
    let rate = null;
    if (b.game === 'sprint') { // a sprint lasts one minute: count right answers inside it
      let ms = 0; rate = 0;
      for (const it of items) { ms += it[4]; if (ms <= 62000) rate += it[3]; }
      rate = Math.min(120, rate);
    }
    if (b.game === 'race') { const ms = items.reduce((n, it) => n + it[4], 0); rate = Math.min(120, Math.round((correct * 60000 / Math.max(ms, 10000)) * 10) / 10); }
    const before = bestRate(ctx.db, u.id);
    ctx.db.insert('INSERT INTO times_attempts(pupil_id, set_id, game, correct, total, best_streak, rate, items) VALUES (?,?,?,?,?,?,?,?)',
      u.id, setId, b.game, correct, items.length, best, rate, JSON.stringify(items));
    return { correct, total: items.length, bestStreak: best, rate, personalBest: rate !== null && rate > before, previousBest: before, rank: rankFor(Math.max(before, rate || 0)), rankBefore: rankFor(before) };
  });

  // Teachers: one set – who practised, accuracy, speed, and a class heat map of the set's tables.
  r.get('/api/times/:id/results', (ctx) => {
    requireStaff(ctx);
    const s = requireSet(ctx, ctx.params.id, { write: true });
    const t = targets(ctx.db, s.id);
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", s.class_id)
      .filter((p) => !t.length || t.includes(p.id));
    const cells = {};
    const rows = pupils.map((p) => {
      const a = ctx.db.get('SELECT COUNT(*) AS games, COALESCE(SUM(total),0) AS q, COALESCE(SUM(correct),0) AS c, MAX(created_at) AS last FROM times_attempts WHERE set_id = ? AND pupil_id = ?', s.id, p.id);
      const items = recentItems(ctx.db, p.id, s.id, 60);
      for (const [x, y, , c] of items) { const k = factKey(x, y); const cell = cells[k] || (cells[k] = { r: 0, w: 0 }); if (c) cell.r++; else cell.w++; }
      return { id: p.id, name: pupilName(p), avatar: p.avatar, games: a.games, questions: a.q, accuracy: a.q ? Math.round((a.c / a.q) * 100) : null, bestRate: bestRate(ctx.db, p.id, s.id), last: a.last, levels: masteryLevels(items) };
    });
    return { set: setOut(ctx.db, s), pupils: rows, cells };
  });

  // Teachers: the whole class over the last 30 days, any tables.
  r.get('/api/times/class/:classId', (ctx) => {
    requireStaff(ctx);
    const c = requireClass(ctx, ctx.params.classId);
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", c.id);
    const cells = {};
    const rows = pupils.map((p) => {
      const a = ctx.db.get('SELECT COUNT(*) AS games, COALESCE(SUM(total),0) AS q, COALESCE(SUM(correct),0) AS c, MAX(created_at) AS last FROM times_attempts WHERE pupil_id = ? AND created_at >= ?', p.id, since);
      for (const [x, y, , ok] of ctx.db.all('SELECT items FROM times_attempts WHERE pupil_id = ? AND created_at >= ? ORDER BY id DESC LIMIT 60', p.id, since).flatMap((r2) => JSON.parse(r2.items || '[]'))) {
        const k = factKey(x, y); const cell = cells[k] || (cells[k] = { r: 0, w: 0 }); if (ok) cell.r++; else cell.w++;
      }
      const best = bestRate(ctx.db, p.id);
      return { id: p.id, name: pupilName(p), avatar: p.avatar, games: a.games, questions: a.q, accuracy: a.q ? Math.round((a.c / a.q) * 100) : null, bestRate: best, rank: rankFor(best), last: a.last };
    });
    return { pupils: rows, cells };
  });
}
