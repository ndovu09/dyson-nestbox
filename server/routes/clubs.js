// Clubs (1.27.0): after-school and lunchtime clubs with places, a waiting list, a register for each session and
// clubs that repeat every week or fortnight. Families ask for a place for their child; when a place comes free, the
// first child on the waiting list gets it and the family is told. No payments.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, isStaff, childIds, fullName, pupilName } from '../perms.js';
import { queue } from '../notify.js';
import { buildCsv } from '../xlsx.js';
import { zoneDay } from './calendar.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const MARKS = ['present', 'absent', 'late', 'excused'];
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const dayPlus = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const parse = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
const parentsOf = (db, pupilId) => db.all('SELECT parent_id AS id FROM parent_links WHERE pupil_id = ?', pupilId).map((x) => x.id);

/** The days a club meets: once, or every week or fortnight from the first to the last day, without whole-school closures. */
export function clubDays(db, schoolId, c) {
  const step = c.repeat === 'fortnightly' ? 14 : c.repeat === 'once' ? 0 : 7;
  const out = [];
  for (let d = c.first_day; d <= c.last_day && out.length < 120; d = dayPlus(d, step || 1)) {
    if (!db.get('SELECT 1 AS x FROM room_closures WHERE school_id = ? AND room_id IS NULL AND starts_on <= ? AND ends_on >= ?', schoolId, d, d)) out.push(d);
    if (!step) break;
  }
  return out;
}

/** Sessions from today on follow the club's days; past sessions and sessions with a register are kept. */
function syncSessions(db, c, created = false) {
  const want = new Set(clubDays(db, c.school_id, c));
  const today = zoneDay();
  for (const s of db.all('SELECT * FROM club_sessions WHERE club_id = ? AND day >= ?', c.id, today)) {
    if (!want.has(s.day) && !db.get('SELECT 1 AS x FROM club_register WHERE session_id = ?', s.id)) db.run('DELETE FROM club_sessions WHERE id = ?', s.id);
  }
  for (const d of want) if (d >= today || created) db.run('INSERT OR IGNORE INTO club_sessions(club_id, day) VALUES (?,?)', c.id, d);
}

/** A place came free: the first child waiting gets it, and their family is told. */
function fillPlaces(db, c) {
  const taken = () => db.get("SELECT COUNT(*) AS n FROM club_members WHERE club_id = ? AND status = 'member'", c.id).n;
  const moved = [];
  while (c.places && taken() < c.places) {
    const next = db.get("SELECT * FROM club_members WHERE club_id = ? AND status = 'waiting' ORDER BY asked_at, id LIMIT 1", c.id);
    if (!next) break;
    db.run("UPDATE club_members SET status = 'member' WHERE id = ?", next.id);
    moved.push(next.pupil_id);
  }
  return moved;
}

export function sweepClubs(db) {
  return Number(db.run('DELETE FROM clubs WHERE last_day < ?', dayPlus(zoneDay(), -366)).changes);
}

export function register(r, app) {
  const canEdit = (u, c) => u.role === 'admin' || c.created_by === u.id || c.leader_id === u.id;
  const getClub = (ctx, id = ctx.params.id) => {
    const c = ctx.db.get('SELECT * FROM clubs WHERE id = ? AND school_id = ?', Number(id), ctx.user.school_id);
    if (!c) fail(404, 'not_found');
    return c;
  };
  const counts = (db, c) => ({
    members: db.get("SELECT COUNT(*) AS n FROM club_members WHERE club_id = ? AND status = 'member'", c.id).n,
    waiting: db.get("SELECT COUNT(*) AS n FROM club_members WHERE club_id = ? AND status = 'waiting'", c.id).n,
  });
  const clubOut = (db, c, u) => {
    const leader = c.leader_id ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', c.leader_id) : null;
    const n = counts(db, c);
    const next = db.get('SELECT day FROM club_sessions WHERE club_id = ? AND day >= ? AND cancelled = 0 ORDER BY day LIMIT 1', c.id, zoneDay());
    return {
      id: c.id, name: c.name, description: c.description, place: c.place, leaderId: c.leader_id, leader: leader ? fullName(leader) : c.leader_name,
      starts: c.starts, ends: c.ends, firstDay: c.first_day, lastDay: c.last_day, repeat: c.repeat, places: c.places, yearGroups: parse(c.year_groups, []),
      open: !!c.open, bring: c.bring, nextDay: next?.day || null, placesLeft: c.places ? Math.max(0, c.places - n.members) : null,
      ...(isStaff(u) ? { members: n.members, waiting: n.waiting, canEdit: canEdit(u, c) } : {}),
    };
  };
  const forPupil = (db, c, pupil) => {
    const years = parse(c.year_groups, []);
    return !years.length || years.includes(String(pupil.year_group || ''));
  };
  const readClub = (b, old = {}) => {
    const v = {
      name: clip(b.name ?? old.name, 120), description: clip(b.description ?? old.description, 2000), place: clip(b.place ?? old.place, 120),
      leader_name: clip(b.leaderName ?? old.leader_name, 120), starts: String(b.starts ?? old.starts ?? ''), ends: String(b.ends ?? old.ends ?? ''),
      first_day: String(b.firstDay ?? old.first_day ?? ''), last_day: String(b.lastDay ?? b.firstDay ?? old.last_day ?? ''),
      repeat: ['once', 'weekly', 'fortnightly'].includes(b.repeat) ? b.repeat : old.repeat || 'weekly',
      places: Math.max(0, Math.min(500, Math.round(Number(b.places ?? old.places ?? 0)) || 0)),
      year_groups: JSON.stringify((Array.isArray(b.yearGroups) ? b.yearGroups : parse(old.year_groups, [])).map((x) => clip(x, 10)).filter(Boolean).slice(0, 20)),
      open: b.open === undefined ? (old.open ?? 1) : b.open ? 1 : 0, bring: clip(b.bring ?? old.bring, 300),
    };
    if (!v.name) fail(400, 'title_needed');
    if (!HM.test(v.starts) || !HM.test(v.ends) || v.ends <= v.starts) fail(400, 'bad_time');
    if (!DAY.test(v.first_day) || !DAY.test(v.last_day) || v.last_day < v.first_day || v.last_day > dayPlus(v.first_day, 400)) fail(400, 'bad_date');
    return v;
  };
  const leaderOf = (ctx, b, old) => {
    if (b.leaderId === undefined) return old?.leader_id ?? null;
    if (!b.leaderId) return null;
    const l = ctx.db.get("SELECT id FROM users WHERE id = ? AND school_id = ? AND role IN ('admin','teacher','support','specialist')", Number(b.leaderId), ctx.user.school_id);
    if (!l) fail(400, 'user_not_found');
    return l.id;
  };

  // ---- Lists ------------------------------------------------------------------------------------------------------------
  r.get('/api/clubs', (ctx) => {
    const u = requireUser(ctx, ['admin', 'teacher', 'support', 'specialist', 'parent']);
    if (isStaff(u)) return { clubs: ctx.db.all('SELECT * FROM clubs WHERE school_id = ? AND last_day >= ? ORDER BY name', u.school_id, dayPlus(zoneDay(), ctx.query.old ? -366 : 0)).map((c) => clubOut(ctx.db, c, u)) };
    // A family: the clubs open to their child, and the child's place
    const pid = Number(ctx.query.pupilId);
    if (!childIds(ctx.db, u.id).includes(pid)) fail(404, 'not_found');
    const pupil = ctx.db.get('SELECT * FROM users WHERE id = ?', pid);
    return { clubs: ctx.db.all('SELECT * FROM clubs WHERE school_id = ? AND last_day >= ? ORDER BY name', u.school_id, zoneDay())
      .map((c) => ({ c, m: ctx.db.get('SELECT status FROM club_members WHERE club_id = ? AND pupil_id = ?', c.id, pid) }))
      .filter(({ c, m }) => m || (c.open && forPupil(ctx.db, c, pupil)))
      .map(({ c, m }) => ({ ...clubOut(ctx.db, c, u), status: m?.status || null, position: m?.status === 'waiting' ? ctx.db.get("SELECT COUNT(*) AS n FROM club_members WHERE club_id = ? AND status = 'waiting' AND (asked_at, id) <= (SELECT asked_at, id FROM club_members WHERE club_id = ? AND pupil_id = ?)", c.id, c.id, pid).n : null })) };
  });
  /** A child's own clubs, with the next sessions (pupils see this on their home screen). */
  r.get('/api/clubs/mine', (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    return { clubs: ctx.db.all("SELECT c.* FROM clubs c JOIN club_members m ON m.club_id = c.id WHERE m.pupil_id = ? AND m.status = 'member' AND c.last_day >= ? ORDER BY c.name", u.id, zoneDay())
      .map((c) => ({ id: c.id, name: c.name, place: c.place, starts: c.starts, ends: c.ends, bring: c.bring, nextDay: ctx.db.get('SELECT day FROM club_sessions WHERE club_id = ? AND day >= ? AND cancelled = 0 ORDER BY day LIMIT 1', c.id, zoneDay())?.day || null })) };
  });
  r.get('/api/clubs/:id', (ctx) => {
    const u = requireStaff(ctx);
    const c = getClub(ctx);
    const members = ctx.db.all(`SELECT m.*, u.first_name, u.last_name, u.avatar, u.year_group, (SELECT GROUP_CONCAT(k.name, ', ') FROM class_pupils cp JOIN classes k ON k.id = cp.class_id WHERE cp.pupil_id = u.id) AS classes
      FROM club_members m JOIN users u ON u.id = m.pupil_id WHERE m.club_id = ? ORDER BY m.status = 'waiting', m.asked_at, m.id`, c.id)
      .map((m) => ({ pupilId: m.pupil_id, name: pupilName(m), avatar: m.avatar, yearGroup: m.year_group, classes: m.classes || '', status: m.status, askedAt: m.asked_at }));
    const sessions = ctx.db.all('SELECT s.*, (SELECT COUNT(*) FROM club_register r WHERE r.session_id = s.id) AS marked FROM club_sessions s WHERE s.club_id = ? ORDER BY s.day', c.id)
      .map((s) => ({ id: s.id, day: s.day, cancelled: !!s.cancelled, note: s.note, marked: s.marked }));
    return { club: clubOut(ctx.db, c, u), members, sessions, today: zoneDay() };
  });

  // ---- Making and changing clubs ------------------------------------------------------------------------------------------
  r.post('/api/clubs', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const v = readClub(b);
    const leader = leaderOf(ctx, b);
    const id = ctx.db.insert(`INSERT INTO clubs(school_id, name, description, place, leader_id, leader_name, starts, ends, first_day, last_day, repeat, places, year_groups, open, bring, created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, u.school_id, v.name, v.description, v.place, leader, v.leader_name, v.starts, v.ends, v.first_day, v.last_day, v.repeat, v.places, v.year_groups, v.open, v.bring, u.id);
    syncSessions(ctx.db, ctx.db.get('SELECT * FROM clubs WHERE id = ?', id), true);
    app.audit(ctx, 'club_created', id);
    return { id };
  });
  r.put('/api/clubs/:id', async (ctx) => {
    const u = requireStaff(ctx);
    const old = getClub(ctx);
    if (!canEdit(u, old)) fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const v = readClub(b, old);
    ctx.db.run(`UPDATE clubs SET name = ?, description = ?, place = ?, leader_id = ?, leader_name = ?, starts = ?, ends = ?, first_day = ?, last_day = ?, repeat = ?, places = ?, year_groups = ?, open = ?, bring = ? WHERE id = ?`,
      v.name, v.description, v.place, leaderOf(ctx, b, old), v.leader_name, v.starts, v.ends, v.first_day, v.last_day, v.repeat, v.places, v.year_groups, v.open, v.bring, old.id);
    const c = ctx.db.get('SELECT * FROM clubs WHERE id = ?', old.id);
    syncSessions(ctx.db, c);
    const moved = ctx.db.tx(() => fillPlaces(ctx.db, c));
    tellPlaces(ctx, c, moved);
    return { ok: true, moved: moved.length };
  });
  r.del('/api/clubs/:id', (ctx) => {
    const u = requireStaff(ctx);
    const c = getClub(ctx);
    if (!canEdit(u, c)) fail(403, 'forbidden');
    ctx.db.run('DELETE FROM clubs WHERE id = ?', c.id);
    app.audit(ctx, 'club_deleted', c.id);
    return { ok: true };
  });
  const tellPlaces = (ctx, c, pupils) => {
    if (ctx.demo) return;
    for (const pid of pupils) {
      const p = ctx.db.get('SELECT first_name FROM users WHERE id = ?', pid);
      for (const par of parentsOf(ctx.db, pid)) queue(ctx.db, c.school_id, par, 'club_place', { club: c.name, child: p?.first_name || '' });
    }
  };

  // ---- Places and the waiting list ------------------------------------------------------------------------------------------
  /** A family asks for a place (or staff add a child). Full → the waiting list. */
  r.post('/api/clubs/:id/join', async (ctx) => {
    const u = requireUser(ctx, ['admin', 'teacher', 'support', 'specialist', 'parent']);
    const c = getClub(ctx);
    const b = await readJson(ctx.req);
    const pid = Number(b.pupilId);
    const pupil = ctx.db.get("SELECT * FROM users WHERE id = ? AND school_id = ? AND role = 'pupil'", pid, u.school_id);
    if (!pupil) fail(404, 'not_found');
    if (u.role === 'parent') {
      if (!childIds(ctx.db, u.id).includes(pid)) fail(404, 'not_found');
      if (!c.open || c.last_day < zoneDay()) fail(400, 'club_closed');
      if (!forPupil(ctx.db, c, pupil)) fail(400, 'club_not_for_year');
    }
    const status = ctx.db.tx(() => {
      const had = ctx.db.get('SELECT status FROM club_members WHERE club_id = ? AND pupil_id = ?', c.id, pid);
      if (had) return had.status;
      const full = c.places && counts(ctx.db, c).members >= c.places;
      const st = full && !(isStaff(u) && b.force) ? 'waiting' : 'member';
      ctx.db.run('INSERT INTO club_members(club_id, pupil_id, status, asked_by) VALUES (?,?,?,?)', c.id, pid, st, u.id);
      return st;
    });
    app.audit(ctx, 'club_join', `${c.id} ${pid} ${status}`);
    return { status };
  });
  r.post('/api/clubs/:id/leave', async (ctx) => {
    const u = requireUser(ctx, ['admin', 'teacher', 'support', 'specialist', 'parent']);
    const c = getClub(ctx);
    const pid = Number((await readJson(ctx.req)).pupilId);
    if (u.role === 'parent' && !childIds(ctx.db, u.id).includes(pid)) fail(404, 'not_found');
    const moved = ctx.db.tx(() => { ctx.db.run('DELETE FROM club_members WHERE club_id = ? AND pupil_id = ?', c.id, pid); return fillPlaces(ctx.db, c); });
    tellPlaces(ctx, c, moved);
    app.audit(ctx, 'club_leave', `${c.id} ${pid}`);
    return { ok: true, moved: moved.length };
  });
  /** Staff: give a child on the waiting list a place now (even if the club is full). */
  r.post('/api/clubs/:id/promote', async (ctx) => {
    requireStaff(ctx);
    const c = getClub(ctx);
    const pid = Number((await readJson(ctx.req)).pupilId);
    const n = ctx.db.run("UPDATE club_members SET status = 'member' WHERE club_id = ? AND pupil_id = ? AND status = 'waiting'", c.id, pid).changes;
    if (n) tellPlaces(ctx, c, [pid]);
    return { ok: !!n };
  });

  // ---- Sessions and the register ------------------------------------------------------------------------------------------
  r.put('/api/clubs/:id/sessions/:sid', async (ctx) => {
    requireStaff(ctx);
    const c = getClub(ctx);
    const s = ctx.db.get('SELECT * FROM club_sessions WHERE id = ? AND club_id = ?', Number(ctx.params.sid), c.id);
    if (!s) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    const cancelled = b.cancelled === undefined ? s.cancelled : b.cancelled ? 1 : 0;
    ctx.db.run('UPDATE club_sessions SET cancelled = ?, note = ? WHERE id = ?', cancelled, clip(b.note ?? s.note, 300), s.id);
    if (cancelled && !s.cancelled && !ctx.demo && s.day >= zoneDay()) {
      for (const m of ctx.db.all("SELECT m.pupil_id, u.first_name FROM club_members m JOIN users u ON u.id = m.pupil_id WHERE m.club_id = ? AND m.status = 'member'", c.id)) {
        for (const par of parentsOf(ctx.db, m.pupil_id)) queue(ctx.db, c.school_id, par, 'club_cancelled', { club: c.name, child: m.first_name, date: s.day, note: b.note ? ` “${clip(b.note, 300)}”` : '' });
      }
    }
    return { ok: true };
  });
  r.get('/api/clubs/:id/register/:sid', (ctx) => {
    requireStaff(ctx);
    const c = getClub(ctx);
    const s = ctx.db.get('SELECT * FROM club_sessions WHERE id = ? AND club_id = ?', Number(ctx.params.sid), c.id);
    if (!s) fail(404, 'not_found');
    const marks = Object.fromEntries(ctx.db.all('SELECT pupil_id, mark FROM club_register WHERE session_id = ?', s.id).map((x) => [x.pupil_id, x.mark]));
    const kids = ctx.db.all("SELECT u.id, u.first_name, u.last_name, u.avatar FROM club_members m JOIN users u ON u.id = m.pupil_id WHERE m.club_id = ? AND m.status = 'member' ORDER BY u.first_name", c.id);
    // Children marked on this day who have since left the club stay on its register
    const gone = ctx.db.all('SELECT u.id, u.first_name, u.last_name, u.avatar FROM club_register r JOIN users u ON u.id = r.pupil_id WHERE r.session_id = ?', s.id).filter((x) => !kids.some((k) => k.id === x.id));
    return { session: { id: s.id, day: s.day, cancelled: !!s.cancelled }, pupils: [...kids, ...gone].map((k) => ({ id: k.id, name: pupilName(k), avatar: k.avatar, mark: marks[k.id] || null })) };
  });
  r.put('/api/clubs/:id/register/:sid', async (ctx) => {
    const u = requireStaff(ctx);
    const c = getClub(ctx);
    const s = ctx.db.get('SELECT * FROM club_sessions WHERE id = ? AND club_id = ?', Number(ctx.params.sid), c.id);
    if (!s) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    const allowed = new Set(ctx.db.all('SELECT pupil_id FROM club_members WHERE club_id = ?', c.id).map((x) => x.pupil_id));
    const newlyAbsent = [];
    ctx.db.tx(() => {
      for (const [k, mark] of Object.entries(b.marks || {})) {
        const pid = Number(k);
        if (!allowed.has(pid) && !ctx.db.get('SELECT 1 AS x FROM club_register WHERE session_id = ? AND pupil_id = ?', s.id, pid)) continue;
        if (mark === null || mark === '') { ctx.db.run('DELETE FROM club_register WHERE session_id = ? AND pupil_id = ?', s.id, pid); continue; }
        if (!MARKS.includes(mark)) fail(400, 'bad_mark');
        const was = ctx.db.get('SELECT mark FROM club_register WHERE session_id = ? AND pupil_id = ?', s.id, pid);
        ctx.db.run('INSERT INTO club_register(session_id, pupil_id, mark, marked_by) VALUES (?,?,?,?) ON CONFLICT(session_id, pupil_id) DO UPDATE SET mark = excluded.mark, marked_by = excluded.marked_by, marked_at = excluded.marked_at', s.id, pid, mark, u.id);
        if (mark === 'absent' && was?.mark !== 'absent') newlyAbsent.push(pid);
      }
    });
    // Families are told the same day if their child did not come (so a child is never missing without anyone knowing)
    if (b.tellFamilies !== false && s.day === zoneDay() && !ctx.demo) {
      for (const pid of newlyAbsent) {
        const p = ctx.db.get('SELECT first_name FROM users WHERE id = ?', pid);
        for (const par of parentsOf(ctx.db, pid)) queue(ctx.db, c.school_id, par, 'club_absent', { club: c.name, child: p?.first_name || '', date: s.day });
      }
    }
    return { ok: true, told: s.day === zoneDay() && b.tellFamilies !== false ? newlyAbsent.length : 0 };
  });
  r.get('/api/clubs/:id/register.csv', (ctx) => {
    requireStaff(ctx);
    const c = getClub(ctx);
    const sessions = ctx.db.all('SELECT * FROM club_sessions WHERE club_id = ? AND cancelled = 0 ORDER BY day', c.id);
    const kids = ctx.db.all("SELECT DISTINCT u.id, u.first_name, u.last_name FROM users u WHERE u.id IN (SELECT pupil_id FROM club_members WHERE club_id = ? AND status = 'member' UNION SELECT r.pupil_id FROM club_register r JOIN club_sessions s ON s.id = r.session_id WHERE s.club_id = ?) ORDER BY u.first_name", c.id, c.id);
    const marks = new Map(ctx.db.all('SELECT r.* FROM club_register r JOIN club_sessions s ON s.id = r.session_id WHERE s.club_id = ?', c.id).map((x) => [`${x.session_id}:${x.pupil_id}`, x.mark]));
    const rows = [['Pupil', ...sessions.map((s) => s.day), 'Present']];
    for (const k of kids) {
      const row = sessions.map((s) => marks.get(`${s.id}:${k.id}`) || '');
      rows.push([pupilName(k), ...row, row.filter((m) => m === 'present' || m === 'late').length]);
    }
    ctx.res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="club-${c.id}-register.csv"`, 'Cache-Control': 'no-store' });
    ctx.res.end(buildCsv(rows));
  });
}
