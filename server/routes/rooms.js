// Room and equipment booking (1.26.0) – for staff only; children and families never see it.
//
// - Rooms and equipment: a name (and if wanted a type, building, capacity, description and photo). Equipment can have
//   several units (a trolley of 30 laptops: two classes can each book 15).
// - The school day: periods set once by an admin (or a room manager). Staff book by period or by any start and end.
// - Bookings: once or repeating (every day, week or fortnight until a date), skipping closures (holidays, a room being
//   painted). A booking that clashes is not made; Dyson Nestbox lists it and suggests a free room of the same type.
// - Rules per room: needs approval (the hall), only some staff (the maths trolley), how far ahead, hours a week.
// - The usage map: for each room and item, how often each weekday and period is booked, and how often someone wanted
//   it and could not have it ("demand"). Only managers and admins see it.
// Bookings and demand are deleted a year after the day.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireStaff, isStaff, accessibleClass, fullName, STAFF } from '../perms.js';
import { queue } from '../notify.js';
import { buildCsv } from '../xlsx.js';
import { zoneDay } from './calendar.js';

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
const HOLD = ['confirmed', 'pending']; // statuses that keep a room
const MAX_REPEAT = 80;
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
const parse = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
const dayPlus = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const weekday = (day) => { const w = new Date(day + 'T12:00:00Z').getUTCDay(); return w === 0 ? 7 : w; }; // 1 = Monday
const minutes = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const mins = (local) => minutes(local.slice(11, 16));
const quoted = (x) => (x ? ` “${x}”` : '');
const plus = (date, n) => (n > 1 ? `${date} (+${n - 1})` : date);
const isoWeek = (day) => { const d = new Date(day + 'T12:00:00Z'); const w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10); };

/** Is this person a room manager (admins always are)? */
export const isRoomManager = (u) => u.role === 'admin' || (!!u.room_manager && isStaff(u));

/** The most units in use at once by holding bookings between start and end (a sweep over the overlaps). */
export function unitsInUse(db, roomId, start, end, exceptId = 0) {
  const rows = db.all(`SELECT starts_at, ends_at, units FROM room_bookings WHERE room_id = ? AND status IN ('confirmed','pending') AND id != ? AND starts_at < ? AND ends_at > ?`, roomId, exceptId, end, start);
  const points = [];
  for (const r of rows) { points.push([r.starts_at < start ? start : r.starts_at, r.units]); points.push([r.ends_at > end ? end : r.ends_at, -r.units]); }
  points.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])); // ends before starts at the same moment
  let now = 0, most = 0;
  for (const [, d] of points) { now += d; most = Math.max(most, now); }
  return most;
}

/** Items out of use because of an open fault report (1.27.0). */
export const unitsOut = (db, roomId) => db.get("SELECT COALESCE(SUM(units_out), 0) AS n FROM room_faults WHERE room_id = ? AND status IN ('open','in_progress')", roomId).n;
const capacity = (db, x) => Math.max(0, x.units - unitsOut(db, x.id));

/** Closed on that day (the whole school, or this room)? */
const closedOn = (db, schoolId, roomId, day) => db.get('SELECT label FROM room_closures WHERE school_id = ? AND (room_id IS NULL OR room_id = ?) AND starts_on <= ? AND ends_on >= ?', schoolId, roomId, day, day);

/** Sweep: bookings and demand a year after the day. */
export function sweepRooms(db) {
  const cut = dayPlus(zoneDay(), -366);
  return Number(db.run('DELETE FROM room_bookings WHERE ends_at < ?', cut).changes) + Number(db.run('DELETE FROM room_demand WHERE ends_at < ?', cut).changes)
    + Number(db.run("DELETE FROM room_faults WHERE status IN ('done','wont_fix') AND done_at < ?", cut).changes); // 1.27.0: fault reports a year after they were closed
}

/** Reminders the day before, for bookings that asked for one (called with the calendar reminders). */
export function roomReminders(db, day = zoneDay(1)) {
  let n = 0;
  for (const b of db.all("SELECT b.*, r.name FROM room_bookings b JOIN rooms r ON r.id = b.room_id WHERE b.remind = 1 AND b.status = 'confirmed' AND substr(b.starts_at, 1, 10) = ?", day)) {
    queue(db, b.school_id, b.user_id, 'room_reminder', { room: b.name, date: b.starts_at.replace('T', ' '), until: b.ends_at.slice(11, 16) });
    n++;
  }
  return n;
}

export function register(r, app) {
  const roomOut = (db, x, u) => {
    const only = parse(x.only_users, []);
    return {
      id: x.id, kind: x.kind, name: x.name, type: x.type, building: x.building, capacity: x.capacity, units: x.units, description: x.description,
      photo: x.photo_file_id ? `/files/${x.photo_file_id}` : null, photoFileId: x.photo_file_id, needsApproval: !!x.needs_approval,
      maxWeeksAhead: x.max_weeks_ahead, maxHoursWeek: x.max_hours_week, onlyUsers: only, active: !!x.active,
      mayBook: isRoomManager(u) || !only.length || only.includes(u.id),
      out: unitsOut(db, x.id), faults: db.get("SELECT COUNT(*) AS n FROM room_faults WHERE room_id = ? AND status IN ('open','in_progress')", x.id).n,
    };
  };
  const bookingOut = (db, b, u) => {
    const who = b.user_id ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', b.user_id) : null;
    const cls = b.class_id ? db.get('SELECT name FROM classes WHERE id = ?', b.class_id) : null;
    return {
      id: b.id, roomId: b.room_id, startsAt: b.starts_at, endsAt: b.ends_at, units: b.units, title: b.title, classId: b.class_id, className: cls?.name || '',
      note: b.note, status: b.status, series: b.series, remind: !!b.remind, by: who ? fullName(who) : '', mine: b.user_id === u.id,
      canChange: (b.user_id === u.id || isRoomManager(u)) && b.status !== 'cancelled' && b.status !== 'refused',
    };
  };
  const getRoom = (ctx, id) => {
    const x = ctx.db.get('SELECT * FROM rooms WHERE id = ? AND school_id = ?', Number(id), ctx.user.school_id);
    if (!x) fail(404, 'not_found');
    return x;
  };
  const managers = (db, schoolId) => db.all(`SELECT id FROM users WHERE school_id = ? AND status = 'active' AND is_sample = 0 AND (role = 'admin' OR (room_manager = 1 AND role IN (${STAFF.map(() => '?').join(',')})))`, schoolId, ...STAFF).map((x) => x.id);
  const periods = (db, schoolId) => db.all('SELECT * FROM room_periods WHERE school_id = ? ORDER BY starts, ends', schoolId).map((p) => ({ id: p.id, label: p.label, starts: p.starts, ends: p.ends, days: p.days }));
  const noteDemand = (db, x, start, end, reason) => db.run('INSERT INTO room_demand(school_id, room_id, kind, type, starts_at, ends_at, reason) VALUES (?,?,?,?,?,?,?)', x.school_id, x.id, x.kind, x.type, start, end, reason);

  /** Free rooms of the same kind and type (and building, if it has one) for a time – suggestions after a clash. */
  const alternatives = (db, x, start, end, units) => db.all("SELECT * FROM rooms WHERE school_id = ? AND id != ? AND active = 1 AND kind = ? AND type = ? ORDER BY building = ? DESC, name", x.school_id, x.id, x.kind, x.type, x.building)
    .filter((o) => capacity(db, o) - unitsInUse(db, o.id, start, end) >= units && !closedOn(db, x.school_id, o.id, start.slice(0, 10))).slice(0, 3).map((o) => ({ id: o.id, name: o.name }));

  // ---- What there is ---------------------------------------------------------------------------------------------------
  r.get('/api/rooms', (ctx) => {
    const u = requireStaff(ctx);
    const all = isRoomManager(u) && ctx.query.all === '1';
    return {
      rooms: ctx.db.all(`SELECT * FROM rooms WHERE school_id = ? ${all ? '' : 'AND active = 1'} ORDER BY kind, type, building, name`, u.school_id).map((x) => roomOut(ctx.db, x, u)),
      periods: periods(ctx.db, u.school_id), manager: isRoomManager(u), today: zoneDay(),
      pending: isRoomManager(u) ? ctx.db.get("SELECT COUNT(*) AS n FROM room_bookings WHERE school_id = ? AND status = 'pending' AND ends_at >= ?", u.school_id, zoneDay()).n : 0,
    };
  });
  /** One day: every booking of every room (or one room for a week with ?roomId&days=7). */
  r.get('/api/rooms/day', (ctx) => {
    const u = requireStaff(ctx);
    const day = DAY.test(ctx.query.day || '') ? ctx.query.day : zoneDay();
    const days = Math.max(1, Math.min(7, Number(ctx.query.days) || 1));
    const roomId = Number(ctx.query.roomId) || null;
    const rows = ctx.db.all(`SELECT * FROM room_bookings WHERE school_id = ? AND status IN ('confirmed','pending') AND starts_at < ? AND ends_at > ? ${roomId ? 'AND room_id = ?' : ''} ORDER BY starts_at`,
      u.school_id, dayPlus(day, days) + 'T00:00', day + 'T00:00', ...(roomId ? [roomId] : []));
    const closures = ctx.db.all('SELECT * FROM room_closures WHERE school_id = ? AND starts_on < ? AND ends_on >= ?', u.school_id, dayPlus(day, days), day)
      .map((c) => ({ roomId: c.room_id, startsOn: c.starts_on, endsOn: c.ends_on, label: c.label }));
    return { day, days, bookings: rows.map((b) => bookingOut(ctx.db, b, u)), closures };
  });
  r.get('/api/rooms/mine', (ctx) => {
    const u = requireStaff(ctx);
    return { bookings: ctx.db.all("SELECT * FROM room_bookings WHERE user_id = ? AND ends_at >= ? AND status != 'cancelled' ORDER BY starts_at LIMIT 300", u.id, zoneDay() + 'T00:00').map((b) => ({ ...bookingOut(ctx.db, b, u), room: ctx.db.get('SELECT name FROM rooms WHERE id = ?', b.room_id)?.name || '' })) };
  });

  // ---- Booking ---------------------------------------------------------------------------------------------------------
  /** The days a booking falls on: once, or repeating until a date (closed days left out and reported). */
  const occurrences = (b, first) => {
    const repeat = ['daily', 'weekly', 'fortnightly'].includes(b.repeat) ? b.repeat : 'none';
    if (repeat === 'none') return [first];
    const until = String(b.until || '');
    if (!DAY.test(until) || until < first) fail(400, 'bad_date');
    const step = repeat === 'daily' ? 1 : repeat === 'weekly' ? 7 : 14;
    const out = [];
    for (let d = first; d <= until && out.length < MAX_REPEAT; d = dayPlus(d, step)) if (repeat !== 'daily' || weekday(d) <= 5) out.push(d);
    return out;
  };
  r.post('/api/rooms/book', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const x = getRoom(ctx, b.roomId);
    if (!x.active) fail(400, 'room_not_active');
    const mgr = isRoomManager(u);
    const only = parse(x.only_users, []);
    if (!mgr && only.length && !only.includes(u.id)) fail(403, 'room_not_for_you');
    const start = String(b.startsAt || ''), end = String(b.endsAt || '');
    if (!LOCAL.test(start) || !LOCAL.test(end) || end.slice(0, 10) !== start.slice(0, 10) || end <= start) fail(400, 'bad_time');
    const cap = capacity(ctx.db, x);
    if (cap <= 0) fail(409, 'room_out_of_use');
    const units = Math.max(1, Math.min(cap, Math.round(Number(b.units) || 1)));
    let classId = null;
    if (b.classId) { const c = accessibleClass(ctx.db, u, b.classId); if (!c) fail(404, 'class_not_found'); classId = c.id; }
    const days = occurrences(b, start.slice(0, 10));
    const today = zoneDay();
    if (days[0] < today) fail(400, 'in_the_past');
    if (!mgr && x.max_weeks_ahead && days[days.length - 1] > dayPlus(today, x.max_weeks_ahead * 7)) fail(400, 'too_far_ahead', { weeks: x.max_weeks_ahead });
    const len = mins(end) - mins(start);
    if (!app.limiter.hit('roombook:' + u.id, 60, 3600000)) fail(429, 'too_many_requests');
    const made = [], clashes = [], closed = [];
    const status = x.needs_approval && !mgr ? 'pending' : 'confirmed';
    ctx.db.tx(() => {
      let series = null;
      for (const d of days) {
        const s = `${d}T${start.slice(11)}`, e = `${d}T${end.slice(11)}`;
        const shut = closedOn(ctx.db, x.school_id, x.id, d);
        if (shut) { closed.push({ day: d, label: shut.label }); continue; }
        if (!mgr && x.max_hours_week) {
          const wk = isoWeek(d);
          const used = ctx.db.all("SELECT starts_at, ends_at FROM room_bookings WHERE room_id = ? AND user_id = ? AND status IN ('confirmed','pending') AND starts_at >= ? AND starts_at < ?", x.id, u.id, wk + 'T00:00', dayPlus(wk, 7) + 'T00:00')
            .reduce((m, o) => m + mins(o.ends_at) - mins(o.starts_at), 0);
          if (used + len > x.max_hours_week * 60) { clashes.push({ day: d, reason: 'hours_week', max: x.max_hours_week }); continue; }
        }
        if (cap - unitsInUse(ctx.db, x.id, s, e) < units) {
          noteDemand(ctx.db, x, s, e, 'clash');
          clashes.push({ day: d, reason: 'taken', free: alternatives(ctx.db, x, s, e, units) });
          continue;
        }
        const id = ctx.db.insert('INSERT INTO room_bookings(school_id, room_id, user_id, starts_at, ends_at, units, title, class_id, note, status, series, remind) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
          x.school_id, x.id, u.id, s, e, units, clip(b.title, 120), classId, clip(b.note, 500), status, series, b.remind ? 1 : 0);
        if (days.length > 1) { if (series === null) series = id; ctx.db.run('UPDATE room_bookings SET series = ? WHERE id = ?', series, id); }
        made.push(id);
      }
    });
    if (made.length && status === 'pending' && !ctx.demo) {
      for (const m of managers(ctx.db, u.school_id)) if (m !== u.id) queue(ctx.db, u.school_id, m, 'room_request', { teacher: fullName(u), room: x.name, date: plus(`${days[0]} ${start.slice(11)}–${end.slice(11)}`, made.length) });
    }
    app.audit(ctx, 'room_booked', `${x.id} ${made.length}/${days.length}${status === 'pending' ? ' pending' : ''}`);
    return { made: made.length, ids: made, status, clashes, closed };
  });
  /** A booking's own changes: title, note, reminder; cancel (one, or the rest of its series). */
  const ownBooking = (ctx) => {
    const u = requireStaff(ctx);
    const b = ctx.db.get('SELECT * FROM room_bookings WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!b || (b.user_id !== u.id && !isRoomManager(u))) fail(404, 'not_found');
    return { u, b };
  };
  r.put('/api/rooms/bookings/:id', async (ctx) => {
    const { u, b } = ownBooking(ctx);
    const body = await readJson(ctx.req);
    let classId = b.class_id;
    if (body.classId !== undefined) { classId = null; if (body.classId) { const c = accessibleClass(ctx.db, u, body.classId); if (!c) fail(404, 'class_not_found'); classId = c.id; } }
    ctx.db.run('UPDATE room_bookings SET title = ?, note = ?, remind = ?, class_id = ? WHERE id = ?', clip(body.title ?? b.title, 120), clip(body.note ?? b.note, 500),
      body.remind === undefined ? b.remind : body.remind ? 1 : 0, classId, b.id);
    return { ok: true };
  });
  r.post('/api/rooms/bookings/:id/cancel', async (ctx) => {
    const { u, b } = ownBooking(ctx);
    const body = await readJson(ctx.req);
    const rows = body.series && b.series
      ? ctx.db.all("SELECT * FROM room_bookings WHERE series = ? AND starts_at >= ? AND status IN ('confirmed','pending')", b.series, b.starts_at)
      : [b];
    ctx.db.tx(() => { for (const x of rows) ctx.db.run("UPDATE room_bookings SET status = 'cancelled', decided_by = ?, decided_at = ? WHERE id = ?", u.id, new Date().toISOString(), x.id); });
    if (b.user_id && b.user_id !== u.id && !ctx.demo) {
      const room = ctx.db.get('SELECT name FROM rooms WHERE id = ?', b.room_id);
      queue(ctx.db, b.school_id, b.user_id, 'room_cancelled', { room: room?.name || '', date: plus(b.starts_at.replace('T', ' '), rows.length), by: fullName(u), reason: quoted(clip(body.reason, 300)) });
    }
    app.audit(ctx, 'room_cancelled', `${b.id} ${rows.length}`);
    return { ok: true, cancelled: rows.length };
  });

  // ---- Approvals -------------------------------------------------------------------------------------------------------
  r.get('/api/rooms/requests', (ctx) => {
    const u = requireStaff(ctx);
    if (!isRoomManager(u)) fail(403, 'forbidden');
    return { requests: ctx.db.all("SELECT * FROM room_bookings WHERE school_id = ? AND status = 'pending' AND ends_at >= ? ORDER BY starts_at", u.school_id, zoneDay())
      .map((b) => ({ ...bookingOut(ctx.db, b, u), room: ctx.db.get('SELECT name FROM rooms WHERE id = ?', b.room_id)?.name || '', inSeries: b.series ? ctx.db.get("SELECT COUNT(*) AS n FROM room_bookings WHERE series = ? AND status = 'pending'", b.series).n : 1 })) };
  });
  r.post('/api/rooms/bookings/:id/decide', async (ctx) => {
    const u = requireStaff(ctx);
    if (!isRoomManager(u)) fail(403, 'forbidden');
    const b = ctx.db.get("SELECT * FROM room_bookings WHERE id = ? AND school_id = ? AND status = 'pending'", Number(ctx.params.id), u.school_id);
    if (!b) fail(404, 'not_found');
    const body = await readJson(ctx.req);
    const yes = !!body.approve;
    const rows = body.series && b.series ? ctx.db.all("SELECT * FROM room_bookings WHERE series = ? AND status = 'pending'", b.series) : [b];
    const x = ctx.db.get('SELECT * FROM rooms WHERE id = ?', b.room_id);
    ctx.db.tx(() => {
      for (const o of rows) {
        ctx.db.run('UPDATE room_bookings SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?', yes ? 'confirmed' : 'refused', u.id, new Date().toISOString(), o.id);
        if (!yes) noteDemand(ctx.db, x, o.starts_at, o.ends_at, 'refused');
      }
    });
    if (b.user_id && !ctx.demo) queue(ctx.db, b.school_id, b.user_id, yes ? 'room_approved' : 'room_refused', { room: x.name, date: plus(b.starts_at.replace('T', ' '), rows.length), by: fullName(u), reason: quoted(clip(body.reason, 300)) });
    app.audit(ctx, yes ? 'room_approved' : 'room_refused', `${b.id} ${rows.length}`);
    return { ok: true, decided: rows.length };
  });

  /** "Find me a free room": what is free for a time, of a kind and type – and if nothing is, that is demand too. */
  r.get('/api/rooms/free', (ctx) => {
    const u = requireStaff(ctx);
    const start = String(ctx.query.startsAt || ''), end = String(ctx.query.endsAt || '');
    if (!LOCAL.test(start) || !LOCAL.test(end) || end <= start) fail(400, 'bad_time');
    const kind = ctx.query.kind === 'equipment' ? 'equipment' : 'room';
    const type = clip(ctx.query.type, 60);
    const units = Math.max(1, Number(ctx.query.units) || 1);
    const list = ctx.db.all(`SELECT * FROM rooms WHERE school_id = ? AND active = 1 AND kind = ? ${type ? 'AND type = ?' : ''} ORDER BY name`, u.school_id, kind, ...(type ? [type] : []));
    const free = list.filter((o) => capacity(ctx.db, o) - unitsInUse(ctx.db, o.id, start, end) >= units && !closedOn(ctx.db, u.school_id, o.id, start.slice(0, 10)));
    if (list.length && !free.length) ctx.db.run('INSERT INTO room_demand(school_id, room_id, kind, type, starts_at, ends_at, reason) VALUES (?,?,?,?,?,?,?)', u.school_id, null, kind, type, start, end, 'none_free');
    return { free: free.map((o) => roomOut(ctx.db, o, u)) };
  });

  // ---- Managing rooms, periods and closures ----------------------------------------------------------------------------------
  const requireManager = (ctx) => { const u = requireStaff(ctx); if (!isRoomManager(u)) fail(403, 'forbidden'); return u; };
  const readRoom = (ctx, b, old) => {
    const name = clip(b.name ?? old?.name, 120);
    if (!name) fail(400, 'title_needed');
    let photo = old?.photo_file_id ?? null;
    if (b.photoFileId !== undefined) {
      photo = null;
      if (b.photoFileId) {
        const f = ctx.db.get("SELECT id FROM files WHERE id = ? AND school_id = ? AND purpose = 'room_photo'", String(b.photoFileId), ctx.user.school_id);
        if (!f) fail(400, 'bad_file');
        photo = f.id;
      }
    }
    const int = (v, o, lo, hi) => (v === undefined ? o : v === null || v === '' ? null : Math.max(lo, Math.min(hi, Math.round(Number(v)) || lo)));
    const staffIds = new Set(ctx.db.all(`SELECT id FROM users WHERE school_id = ? AND role IN (${STAFF.map(() => '?').join(',')})`, ctx.user.school_id, ...STAFF).map((x) => x.id));
    return {
      kind: b.kind === 'equipment' ? 'equipment' : b.kind === 'room' ? 'room' : old?.kind || 'room', name,
      type: clip(b.type ?? old?.type, 60), building: clip(b.building ?? old?.building, 60), capacity: int(b.capacity, old?.capacity ?? null, 0, 5000),
      units: int(b.units, old?.units ?? 1, 1, 500) || 1, description: clip(b.description ?? old?.description, 2000), photo,
      needs_approval: b.needsApproval === undefined ? old?.needs_approval || 0 : b.needsApproval ? 1 : 0,
      max_weeks_ahead: int(b.maxWeeksAhead, old?.max_weeks_ahead ?? 0, 0, 104) || 0, max_hours_week: int(b.maxHoursWeek, old?.max_hours_week ?? 0, 0, 100) || 0,
      only_users: JSON.stringify(b.onlyUsers === undefined ? parse(old?.only_users, []) : (Array.isArray(b.onlyUsers) ? b.onlyUsers : []).map(Number).filter((id) => staffIds.has(id))),
      active: b.active === undefined ? old?.active ?? 1 : b.active ? 1 : 0,
    };
  };
  r.post('/api/rooms', async (ctx) => {
    const u = requireManager(ctx);
    const v = readRoom(ctx, await readJson(ctx.req));
    const id = ctx.db.insert(`INSERT INTO rooms(school_id, kind, name, type, building, capacity, units, description, photo_file_id, needs_approval, max_weeks_ahead, max_hours_week, only_users, active)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, u.school_id, v.kind, v.name, v.type, v.building, v.capacity, v.units, v.description, v.photo, v.needs_approval, v.max_weeks_ahead, v.max_hours_week, v.only_users, v.active);
    app.audit(ctx, 'room_created', id);
    return { id };
  });
  r.put('/api/rooms/:id', async (ctx) => {
    requireManager(ctx);
    const old = getRoom(ctx, ctx.params.id);
    const v = readRoom(ctx, await readJson(ctx.req), old);
    ctx.db.run(`UPDATE rooms SET kind = ?, name = ?, type = ?, building = ?, capacity = ?, units = ?, description = ?, photo_file_id = ?, needs_approval = ?, max_weeks_ahead = ?,
      max_hours_week = ?, only_users = ?, active = ? WHERE id = ?`, v.kind, v.name, v.type, v.building, v.capacity, v.units, v.description, v.photo, v.needs_approval, v.max_weeks_ahead, v.max_hours_week, v.only_users, v.active, old.id);
    if (old.photo_file_id && old.photo_file_id !== v.photo) {
      const f = ctx.db.get('SELECT path FROM files WHERE id = ?', old.photo_file_id);
      ctx.db.run('DELETE FROM files WHERE id = ?', old.photo_file_id);
      app.files.removePaths([f?.path]);
    }
    app.audit(ctx, 'room_changed', old.id);
    return { ok: true };
  });
  r.del('/api/rooms/:id', (ctx) => {
    requireManager(ctx);
    const old = getRoom(ctx, ctx.params.id);
    if (ctx.db.get("SELECT 1 AS x FROM room_bookings WHERE room_id = ? AND status IN ('confirmed','pending') AND ends_at >= ?", old.id, zoneDay())) fail(409, 'room_has_bookings');
    const f = old.photo_file_id ? ctx.db.get('SELECT path FROM files WHERE id = ?', old.photo_file_id) : null;
    ctx.db.run('DELETE FROM rooms WHERE id = ?', old.id);
    if (old.photo_file_id) { ctx.db.run('DELETE FROM files WHERE id = ?', old.photo_file_id); app.files.removePaths([f?.path]); }
    app.audit(ctx, 'room_deleted', old.id);
    return { ok: true };
  });
  r.put('/api/rooms-settings/periods', async (ctx) => {
    const u = requireManager(ctx);
    const b = await readJson(ctx.req);
    const list = (Array.isArray(b.periods) ? b.periods : []).slice(0, 20).map((p) => ({
      label: clip(p.label, 40), starts: String(p.starts || ''), ends: String(p.ends || ''), days: String(p.days || '12345').replace(/[^1-7]/g, '').split('').filter((d, i, a) => a.indexOf(d) === i).sort().join('') || '12345',
    }));
    for (const p of list) if (!p.label || !HM.test(p.starts) || !HM.test(p.ends) || p.ends <= p.starts) fail(400, 'bad_time');
    ctx.db.tx(() => {
      ctx.db.run('DELETE FROM room_periods WHERE school_id = ?', u.school_id);
      for (const p of list) ctx.db.run('INSERT INTO room_periods(school_id, label, starts, ends, days) VALUES (?,?,?,?,?)', u.school_id, p.label, p.starts, p.ends, p.days);
    });
    return { periods: periods(ctx.db, u.school_id) };
  });
  r.get('/api/rooms-settings', (ctx) => {
    const u = requireManager(ctx);
    return {
      periods: periods(ctx.db, u.school_id),
      closures: ctx.db.all('SELECT * FROM room_closures WHERE school_id = ? AND ends_on >= ? ORDER BY starts_on', u.school_id, dayPlus(zoneDay(), -30))
        .map((c) => ({ id: c.id, roomId: c.room_id, startsOn: c.starts_on, endsOn: c.ends_on, label: c.label })),
      staff: ctx.db.all(`SELECT id, first_name, last_name, role, room_manager, caretaker FROM users WHERE school_id = ? AND role IN (${STAFF.map(() => '?').join(',')}) AND status IN ('active','invited') AND is_sample = 0 ORDER BY first_name, last_name`, u.school_id, ...STAFF)
        .map((s) => ({ id: s.id, name: fullName(s), role: s.role, manager: s.role === 'admin' || !!s.room_manager, caretaker: !!s.caretaker })),
      canSetManagers: u.role === 'admin',
    };
  });
  r.post('/api/rooms-settings/closures', async (ctx) => {
    const u = requireManager(ctx);
    const b = await readJson(ctx.req);
    if (!DAY.test(b.startsOn || '') || !DAY.test(b.endsOn || '') || b.endsOn < b.startsOn) fail(400, 'bad_date');
    let roomId = null;
    if (b.roomId) roomId = getRoom(ctx, b.roomId).id;
    const id = ctx.db.insert('INSERT INTO room_closures(school_id, room_id, starts_on, ends_on, label) VALUES (?,?,?,?,?)', u.school_id, roomId, b.startsOn, b.endsOn, clip(b.label, 80));
    // Bookings already made in a closure stay, but the people who made them are told.
    const hit = ctx.db.all(`SELECT b.*, r.name FROM room_bookings b JOIN rooms r ON r.id = b.room_id WHERE b.school_id = ? AND b.status IN ('confirmed','pending') AND substr(b.starts_at, 1, 10) BETWEEN ? AND ? ${roomId ? 'AND b.room_id = ?' : ''}`,
      u.school_id, b.startsOn, b.endsOn, ...(roomId ? [roomId] : []));
    if (!ctx.demo) for (const x of hit) if (x.user_id) queue(ctx.db, u.school_id, x.user_id, 'room_closed', { room: x.name, date: x.starts_at.replace('T', ' '), reason: quoted(clip(b.label, 80)) });
    return { id, affected: hit.length };
  });
  r.del('/api/rooms-settings/closures/:id', (ctx) => {
    const u = requireManager(ctx);
    ctx.db.run('DELETE FROM room_closures WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    return { ok: true };
  });
  r.put('/api/rooms-settings/managers', async (ctx) => {
    const u = requireStaff(ctx);
    if (u.role !== 'admin') fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const ids = new Set((Array.isArray(b.userIds) ? b.userIds : []).map(Number));
    const care = Array.isArray(b.caretakerIds) ? new Set(b.caretakerIds.map(Number)) : null;
    ctx.db.tx(() => {
      if (care) {
        ctx.db.run(`UPDATE users SET caretaker = 0 WHERE school_id = ? AND role IN (${STAFF.map(() => '?').join(',')})`, u.school_id, ...STAFF);
        for (const id of care) ctx.db.run(`UPDATE users SET caretaker = 1 WHERE id = ? AND school_id = ? AND role IN (${STAFF.map(() => '?').join(',')})`, id, u.school_id, ...STAFF);
      }
      ctx.db.run(`UPDATE users SET room_manager = 0 WHERE school_id = ? AND role IN (${STAFF.map(() => '?').join(',')})`, u.school_id, ...STAFF);
      for (const id of ids) ctx.db.run(`UPDATE users SET room_manager = 1 WHERE id = ? AND school_id = ? AND role IN (${STAFF.map(() => '?').join(',')})`, id, u.school_id, ...STAFF);
    });
    app.audit(ctx, 'room_managers', [...ids].join(','));
    return { ok: true };
  });

  // ---- Usage: the "heat map" ---------------------------------------------------------------------------------------------
  /**
   * For each room or item between two days: hours booked, how full it was in school time, demand; and a grid of
   * weekday × period (or hour, without periods) – the share of those slots that were booked, and the demand there.
   */
  function usage(db, schoolId, from, to, kind) {
    const per = periods(db, schoolId);
    const slots = per.length ? per.map((p) => ({ key: p.id, label: p.label, starts: p.starts, ends: p.ends, days: p.days }))
      : Array.from({ length: 9 }, (_, i) => { const h = String(8 + i).padStart(2, '0'); return { key: h, label: `${h}:00`, starts: `${h}:00`, ends: `${String(9 + i).padStart(2, '0')}:00`, days: '12345' }; });
    const dayStart = slots.reduce((m, s) => (s.starts < m ? s.starts : m), '23:59'), dayEnd = slots.reduce((m, s) => (s.ends > m ? s.ends : m), '00:00');
    // School days in the range (Mon–Fri, not closed for the whole school), per weekday
    const schoolDays = [];
    for (let d = from; d <= to; d = dayPlus(d, 1)) if (weekday(d) <= 5 && !db.get('SELECT 1 AS x FROM room_closures WHERE school_id = ? AND room_id IS NULL AND starts_on <= ? AND ends_on >= ?', schoolId, d, d)) schoolDays.push(d);
    const perWeekday = [1, 2, 3, 4, 5].map((w) => schoolDays.filter((d) => weekday(d) === w).length);
    const rooms = db.all(`SELECT * FROM rooms WHERE school_id = ? ${kind ? 'AND kind = ?' : ''} ORDER BY kind, type, name`, schoolId, ...(kind ? [kind] : []));
    const overlap = (a1, a2, b1, b2) => Math.max(0, Math.min(minutes(a2), minutes(b2)) - Math.max(minutes(a1), minutes(b1)));
    const out = rooms.map((x) => {
      const bks = db.all("SELECT * FROM room_bookings WHERE room_id = ? AND status = 'confirmed' AND starts_at >= ? AND starts_at < ?", x.id, from + 'T00:00', dayPlus(to, 1) + 'T00:00');
      const dem = db.all('SELECT * FROM room_demand WHERE room_id = ? AND starts_at >= ? AND starts_at < ?', x.id, from + 'T00:00', dayPlus(to, 1) + 'T00:00');
      // grid[weekday-1][slot] = booked unit-minutes / available unit-minutes; demand counts
      const grid = [0, 1, 2, 3, 4].map(() => slots.map(() => ({ used: 0, demand: 0 })));
      let bookedMin = 0, plainMin = 0;
      for (const b of bks) {
        const w = weekday(b.starts_at.slice(0, 10));
        bookedMin += (mins(b.ends_at) - mins(b.starts_at)) * b.units;
        plainMin += mins(b.ends_at) - mins(b.starts_at);
        if (w > 5) continue;
        slots.forEach((s, i) => { const o = overlap(b.starts_at.slice(11, 16), b.ends_at.slice(11, 16), s.starts, s.ends); if (o) grid[w - 1][i].used += o * b.units; });
      }
      for (const d of dem) {
        const w = weekday(d.starts_at.slice(0, 10));
        if (w > 5) continue;
        slots.forEach((s, i) => { if (overlap(d.starts_at.slice(11, 16), d.ends_at.slice(11, 16), s.starts, s.ends)) grid[w - 1][i].demand++; });
      }
      const cells = grid.map((row, wi) => row.map((c, i) => {
        const avail = perWeekday[wi] * (minutes(slots[i].ends) - minutes(slots[i].starts)) * x.units * (slots[i].days.includes(String(wi + 1)) ? 1 : 0);
        return { share: avail ? Math.min(1, c.used / avail) : null, demand: c.demand };
      }));
      const availMin = schoolDays.length * (minutes(dayEnd) - minutes(dayStart)) * x.units;
      return {
        id: x.id, kind: x.kind, name: x.name, type: x.type, building: x.building, units: x.units, photo: x.photo_file_id ? `/files/${x.photo_file_id}` : null,
        hours: Math.round(plainMin / 6) / 10, share: availMin ? Math.min(1, bookedMin / availMin) : 0, bookings: bks.length,
        demand: { clash: dem.filter((d) => d.reason === 'clash').length, refused: dem.filter((d) => d.reason === 'refused').length }, cells,
      };
    });
    const noneFree = db.all(`SELECT kind, type, COUNT(*) AS n FROM room_demand WHERE school_id = ? AND room_id IS NULL AND reason = 'none_free' AND starts_at >= ? AND starts_at < ? GROUP BY kind, type ORDER BY n DESC`, schoolId, from + 'T00:00', dayPlus(to, 1) + 'T00:00');
    return { from, to, schoolDays: schoolDays.length, slots: slots.map((s) => ({ label: s.label, starts: s.starts, ends: s.ends })), rooms: out, noneFree };
  }
  r.get('/api/rooms/usage', (ctx) => {
    const u = requireManager(ctx);
    const to = DAY.test(ctx.query.to || '') ? ctx.query.to : zoneDay();
    const from = DAY.test(ctx.query.from || '') ? ctx.query.from : dayPlus(to, -83);
    if (from > to || to > dayPlus(from, 400)) fail(400, 'bad_date');
    const kind = ['room', 'equipment'].includes(ctx.query.kind) ? ctx.query.kind : '';
    const out = usage(ctx.db, u.school_id, from, to, kind);
    if (ctx.query.format === 'csv') {
      const rows = [['Kind', 'Name', 'Type', 'Building', 'Units', 'Bookings', 'Hours booked', 'Share of school time (%)', 'Turned away (taken)', 'Refused']];
      for (const x of out.rooms) rows.push([x.kind, x.name, x.type, x.building, x.units, x.bookings, x.hours, Math.round(x.share * 100), x.demand.clash, x.demand.refused]);
      ctx.res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="room-usage-${from}-${to}.csv"`, 'Cache-Control': 'no-store' });
      ctx.res.end(buildCsv(rows));
      return;
    }
    return out;
  });

  // ---- Faults (1.27.0) ----------------------------------------------------------------------------------------------------
  // Any member of staff reports a fault on a room or item (with a photo if they like); caretakers and room managers get
  // an e-mail and work through them. "Out of use" takes the room, or some of the items, out of booking until it is fixed.
  const isCaretaker = (u) => isRoomManager(u) || (!!u.caretaker && isStaff(u));
  const faultOut = (db, f, u) => {
    const who = (id) => { const x = id ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', id) : null; return x ? fullName(x) : ''; };
    const room = db.get('SELECT name, kind, units FROM rooms WHERE id = ?', f.room_id);
    return { id: f.id, roomId: f.room_id, room: room?.name || '', kind: room?.kind, units: room?.units || 1, description: f.description, photo: f.photo_file_id ? `/files/${f.photo_file_id}` : null,
      unitsOut: f.units_out, status: f.status, assignedTo: f.assigned_to, assigned: who(f.assigned_to), notes: f.notes, by: who(f.reported_by), mine: f.reported_by === u.id, createdAt: f.created_at, doneAt: f.done_at };
  };
  const caretakers = (db, schoolId) => db.all(`SELECT id FROM users WHERE school_id = ? AND status = 'active' AND is_sample = 0 AND (role = 'admin' OR ((room_manager = 1 OR caretaker = 1) AND role IN (${STAFF.map(() => '?').join(',')})))`, schoolId, ...STAFF).map((x) => x.id);
  r.post('/api/rooms/:id/faults', async (ctx) => {
    const u = requireStaff(ctx);
    const x = getRoom(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    const description = clip(b.description, 1000);
    if (!description) fail(400, 'missing_fields');
    let photo = null;
    if (b.photoFileId) {
      const f = ctx.db.get("SELECT id FROM files WHERE id = ? AND owner_id = ? AND purpose = 'fault_photo'", String(b.photoFileId), u.id);
      if (!f) fail(400, 'bad_file');
      photo = f.id;
    }
    const out = b.outOfUse ? Math.max(1, Math.min(x.units, Math.round(Number(b.unitsOut) || x.units))) : 0;
    const id = ctx.db.insert('INSERT INTO room_faults(school_id, room_id, reported_by, description, photo_file_id, units_out) VALUES (?,?,?,?,?,?)', x.school_id, x.id, u.id, description, photo, out);
    if (!ctx.demo) for (const m of caretakers(ctx.db, u.school_id)) if (m !== u.id) queue(ctx.db, u.school_id, m, 'fault_reported', { teacher: fullName(u), room: x.name, text: description.slice(0, 200), out: out ? ' 🚫' : '' });
    app.audit(ctx, 'fault_reported', `${id} ${x.id}`);
    return { id };
  });
  r.get('/api/faults', (ctx) => {
    const u = requireStaff(ctx);
    const done = ctx.query.status === 'done';
    const rows = ctx.db.all(`SELECT * FROM room_faults WHERE school_id = ? AND status ${done ? "IN ('done','wont_fix') AND done_at >= ?" : "IN ('open','in_progress') AND ? IS NOT NULL"} ORDER BY units_out > 0 DESC, created_at`, u.school_id, done ? dayPlus(zoneDay(), -90) : 1);
    return { faults: rows.map((f) => faultOut(ctx.db, f, u)), caretaker: isCaretaker(u),
      staff: isCaretaker(u) ? ctx.db.all(`SELECT id, first_name, last_name FROM users WHERE school_id = ? AND status = 'active' AND (caretaker = 1 OR room_manager = 1 OR role = 'admin') AND is_sample = 0 ORDER BY first_name`, u.school_id).map((s) => ({ id: s.id, name: fullName(s) })) : [] };
  });
  r.put('/api/faults/:id', async (ctx) => {
    const u = requireStaff(ctx);
    const f = ctx.db.get('SELECT * FROM room_faults WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!f) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    if (!isCaretaker(u)) {
      // The person who reported it may add to it, or say it is fixed after all
      if (f.reported_by !== u.id) fail(403, 'forbidden');
      if (b.status && b.status !== 'done') fail(403, 'forbidden');
    }
    const status = ['open', 'in_progress', 'done', 'wont_fix'].includes(b.status) ? b.status : f.status;
    const room = ctx.db.get('SELECT * FROM rooms WHERE id = ?', f.room_id);
    const unitsOutNow = b.unitsOut === undefined ? f.units_out : Math.max(0, Math.min(room.units, Math.round(Number(b.unitsOut)) || 0));
    let assigned = f.assigned_to;
    if (b.assignedTo !== undefined && isCaretaker(u)) assigned = b.assignedTo ? (ctx.db.get('SELECT id FROM users WHERE id = ? AND school_id = ?', Number(b.assignedTo), u.school_id)?.id ?? null) : null;
    const closed = ['done', 'wont_fix'].includes(status);
    ctx.db.run('UPDATE room_faults SET status = ?, units_out = ?, assigned_to = ?, notes = ?, done_at = ? WHERE id = ?', status, closed ? 0 : unitsOutNow, assigned, clip(b.notes ?? f.notes, 2000), closed ? (f.done_at || new Date().toISOString()) : null, f.id);
    if (closed && !['done', 'wont_fix'].includes(f.status) && f.reported_by && f.reported_by !== u.id && !ctx.demo) {
      queue(ctx.db, f.school_id, f.reported_by, status === 'done' ? 'fault_fixed' : 'fault_wont_fix', { room: room.name, text: f.description.slice(0, 120), by: fullName(u), reason: b.notes ? ` “${clip(b.notes, 300)}”` : '' });
    }
    if (assigned && assigned !== f.assigned_to && assigned !== u.id && !ctx.demo) queue(ctx.db, f.school_id, assigned, 'fault_assigned', { room: room.name, text: f.description.slice(0, 200), by: fullName(u) });
    app.audit(ctx, 'fault_changed', `${f.id} ${status}`);
    return { ok: true };
  });

  // ---- In the staff member's calendar feed ---------------------------------------------------------------------------------
  app.roomEventsFor = (db, u) => (isStaff(u) ? db.all("SELECT b.*, r.name AS room FROM room_bookings b JOIN rooms r ON r.id = b.room_id WHERE b.user_id = ? AND b.status IN ('confirmed','pending') AND b.ends_at >= ?", u.id, dayPlus(zoneDay(), -30))
    .map((b) => ({ uid: `room-${b.id}`, title: `${b.status === 'pending' ? '(?) ' : ''}${b.room}${b.title ? ` – ${b.title}` : ''}`, body: b.note, place: b.room, start: b.starts_at, end: b.ends_at, allDay: false })) : []);
}
