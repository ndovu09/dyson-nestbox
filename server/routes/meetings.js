// Parent meetings and parents' evenings (1.8.0, much extended in 1.14.0).
//
//  - A teacher offers times for a class; or an admin plans a whole-school parents' evening: the day, the times,
//    the length of each meeting, a break for walking between rooms, in person / by video / the family chooses,
//    and when booking opens and closes. Specialists (SENCo, head teacher…) can take part for the whole school.
//  - Families book one time per teacher and child, or let Dyson-Nestbox find the shortest set of times with all their
//    child's teachers ("book them all"). They can say which language they would like to speak and what they would
//    like to talk about. If every time is taken, they can join a waiting list and are told when a time frees up.
//  - Teachers see their schedule with the families' notes and can print it; admins see every teacher, can move a
//    booking to another time and hand a teacher's meetings to a colleague (substitution).
//  - Video meetings run in the browser (WebRTC) directly between the devices (1.16.0: up to 4 people – the teacher,
//    the child's parents and colleagues the teacher invites): the school's server only passes on the short set-up
//    messages, kept in memory and never stored. Calls open 5 minutes before the start and end
//    at the booked end time. Nothing is recorded. A STUN/TURN server is needed across the internet
//    (MEETING_STUN, MEETING_TURN, MEETING_TURN_SECRET – see deploy/setup-turn.sh); without one, video is hidden.
//
// Families only ever see "free" or "yours", never who booked the other times.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import crypto from 'node:crypto';
import { sealText, openText } from '../security.js';
import { fail, readJson } from '../http.js';
import {
  requireUser, requireStaff, requireAdmin, requireClass, isStaff, staffClassIds, childIds, pupilClassIds, pupilName, fullName, STAFF,
} from '../perms.js';
import { queue } from '../notify.js';
import { featureOn } from '../features.js';
import { localToUtc, zoneDay, addMinutes, icsCalendar, icsHost, meetingEvent } from './calendar.js';

const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const isHm = (s) => /^\d{2}:\d{2}$/.test(String(s || ''));
const when = (s) => String(s || '').replace('T', ' ');
const MODES = ['in_person', 'video', 'both'];
const LANGS = ['en', 'fr', 'de', 'lb', 'pt', 'it'];
const OPEN_EARLY_MS = 5 * 60000; // calls open 5 minutes before the start
const MAX_PEOPLE = 4; // 1.16.0: the teacher, the child's parents and up to two invited colleagues, at most 4 at once
const guestsOf = (s) => String(s.call_guests || '').split(',').filter(Boolean).map(Number);

export function register(r, app) {
  const ice = app.cfg.meetingIce || { stun: [], turn: [], turnSecret: '' };
  // 1.16.2: also off when the school's admin switched video calls off
  const videoAvailable = (school = null) => (ice.stun.length > 0 || (ice.turn.length > 0 && !!ice.turnSecret)) && (!school || featureOn(school, 'video'));

  // ---- Who may see and book which times ---------------------------------------------------------------
  const parentClassIds = (db, u) => [...new Set(childIds(db, u.id).flatMap((k) => pupilClassIds(db, k)))];
  const teachersOf = (db, classIds) => db.all(`SELECT DISTINCT user_id AS id FROM class_staff WHERE class_id IN ${inList(classIds)}`, ...classIds).map((x) => x.id);
  /** Slots a family may see: their children's classes, teachers of those classes taking part for all their classes, and whole-school staff. */
  const familyWhere = (db, u) => {
    const ids = parentClassIds(db, u), teachers = teachersOf(db, ids);
    return { sql: `school_id = ? AND (class_id IN ${inList(ids)} OR (scope = 'staff' AND staff_id IN ${inList(teachers)}) OR scope = 'school')`, args: [u.school_id, ...ids, ...teachers] };
  };
  const slotForPupil = (db, s, pupilId) => {
    const classes = pupilClassIds(db, pupilId);
    if (s.scope === 'school') return !!db.get('SELECT 1 FROM users WHERE id = ? AND school_id = ?', pupilId, s.school_id);
    if (s.scope === 'staff') return classes.includes(s.class_id) || teachersOf(db, classes).includes(s.staff_id);
    return classes.includes(s.class_id);
  };
  const eveningOf = (db, s) => (s.evening_id ? db.get('SELECT * FROM meeting_evenings WHERE id = ?', s.evening_id) : null);
  const bookingOpen = (ev, today = zoneDay()) => !ev || ((!ev.opens_on || ev.opens_on <= today) && (!ev.closes_on || ev.closes_on >= today));

  // ---- Video call window and STUN/TURN ----------------------------------------------------------------
  const callTimes = (s) => {
    const start = localToUtc(s.starts_at).getTime();
    return { opens: start - OPEN_EARLY_MS, start, ends: start + s.minutes * 60000 };
  };
  const iceServers = (u) => {
    const out = [];
    if (ice.stun.length) out.push({ urls: ice.stun });
    if (ice.turn.length && ice.turnSecret) {
      // Time-limited TURN credentials (coturn "use-auth-secret"): valid for 3 hours, tied to nothing personal.
      const username = `${Math.floor(Date.now() / 1000) + 3 * 3600}:${crypto.randomBytes(9).toString('base64url')}` // 1.34.1: random, not the account number;
      const credential = crypto.createHmac('sha1', ice.turnSecret).update(username).digest('base64');
      out.push({ urls: ice.turn, username, credential });
    }
    return out;
  };

  // 1.22.0: separated parents. A parent marked "keep apart" (Admin → the pupil → parents) books their own meetings:
  // they and the other parent do not see, change or get told about each other's bookings and summaries.
  const apartOf = (db, parentId, pupilId) => !!db.get('SELECT apart FROM parent_links WHERE parent_id = ? AND pupil_id = ?', parentId, pupilId)?.apart;
  const familyShares = (db, a, b, pupilId) => !a || !b || a === b || (!apartOf(db, a, pupilId) && !apartOf(db, b, pupilId));
  const familyOf = (db, u, s) => u.role === 'parent' && (s.booked_by === u.id || (!!s.pupil_id && childIds(db, u.id).includes(s.pupil_id) && familyShares(db, u.id, s.booked_by, s.pupil_id)));
  const slotOut = (db, s, u, names = {}) => {
    const staff = isStaff(u);
    const teacher = names.teacher || db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.staff_id);
    const mine = familyOf(db, u, s);
    const see = staff || mine;
    const pupil = see && s.pupil_id ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.pupil_id) : null;
    const parent = see && s.booked_by ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.booked_by) : null;
    const t = callTimes(s);
    const video = s.booked_by && (s.booked_mode || s.mode) === 'video';
    return {
      id: s.id, start: s.starts_at, minutes: s.minutes, startUtc: localToUtc(s.starts_at).toISOString(), place: s.place, classId: s.class_id,
      teacher: fullName(teacher), staffId: s.staff_id, eveningId: s.evening_id || null, scope: s.scope || 'class', mode: s.mode || 'in_person',
      free: !s.booked_by, mine: !!mine, pupilId: mine ? s.pupil_id : undefined,
      canManage: staff && (s.staff_id === u.id || u.role === 'admin'),
      bookedBy: see ? (parent ? fullName(parent) : null) : undefined,
      pupil: see ? (pupil ? pupilName(pupil) : null) : undefined,
      bookedMode: see ? s.booked_mode || null : undefined,
      lang: see ? s.lang || null : undefined,
      note: see ? s.note || null : undefined,
      hasNotes: staff && s.booked_by ? !!db.get("SELECT 1 AS x FROM meeting_notes WHERE slot_id = ? AND (private_text != '' OR shared_text != '')", s.id) : undefined,
      call: see && video ? { opensUtc: new Date(t.opens).toISOString(), endsUtc: new Date(t.ends).toISOString(), canJoin: s.staff_id === u.id || !!mine || guestsOf(s).includes(u.id), invited: s.staff_id !== u.id && guestsOf(s).includes(u.id) } : null,
    };
  };
  const eveningOut = (ev, today = zoneDay()) => ({
    id: ev.id, title: ev.title, day: ev.day, from: ev.from_hm, to: ev.to_hm, minutes: ev.minutes, gap: ev.gap, mode: ev.mode, place: ev.place,
    opensOn: ev.opens_on, closesOn: ev.closes_on, open: bookingOpen(ev, today), notYet: !!(ev.opens_on && ev.opens_on > today),
  });

  r.get('/api/meetings', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const db = ctx.db, today = zoneDay();
    let rows;
    if (u.role === 'parent') {
      const w = familyWhere(db, u);
      rows = db.all(`SELECT * FROM meeting_slots WHERE ${w.sql} AND starts_at >= ? ORDER BY starts_at LIMIT 800`, ...w.args, today);
    } else if (u.role === 'admin') {
      rows = db.all('SELECT * FROM meeting_slots WHERE school_id = ? AND starts_at >= ? ORDER BY starts_at LIMIT 800', u.school_id, today);
    } else {
      const ids = staffClassIds(db, u);
      rows = db.all(`SELECT * FROM meeting_slots WHERE school_id = ? AND (staff_id = ? OR class_id IN ${inList(ids)} OR call_guests LIKE ?) AND starts_at >= ? ORDER BY starts_at LIMIT 800`, u.school_id, u.id, ...ids, `%,${u.id},%`, today);
    }
    const evenings = db.all('SELECT * FROM meeting_evenings WHERE school_id = ? AND day >= ? ORDER BY day', u.school_id, today);
    const evById = new Map(evenings.map((e) => [e.id, e]));
    // Families do not see an evening's times before booking opens.
    if (u.role === 'parent') rows = rows.filter((s) => !s.evening_id || (evById.has(s.evening_id) && !(evById.get(s.evening_id).opens_on > today)) || s.booked_by === u.id);
    const classes = Object.fromEntries(db.all('SELECT id, name FROM classes WHERE school_id = ?', u.school_id).map((c) => [c.id, c.name]));
    const teachers = new Map();
    const tname = (id) => { if (!teachers.has(id)) teachers.set(id, db.get('SELECT first_name, last_name FROM users WHERE id = ?', id)); return teachers.get(id); };
    const kids = u.role === 'parent' ? childIds(db, u.id).map((id) => ({ id, classIds: pupilClassIds(db, id), name: pupilName(db.get('SELECT first_name, last_name FROM users WHERE id = ?', id)) })) : [];
    // Which children each time is for (families): so the page can group times by child.
    const slots = rows.map((s) => {
      const o = { ...slotOut(db, s, u, { teacher: tname(s.staff_id) }), className: s.scope === 'school' ? '' : classes[s.class_id] || '' };
      if (u.role === 'parent') o.forPupils = kids.filter((k) => slotForPupil(db, s, k.id)).map((k) => k.id);
      return o;
    });
    const waitlist = u.role === 'parent'
      ? db.all('SELECT w.*, s.first_name, s.last_name FROM meeting_waitlist w JOIN users s ON s.id = w.staff_id WHERE w.parent_id = ?', u.id).map((w) => ({ id: w.id, staffId: w.staff_id, pupilId: w.pupil_id, teacher: fullName(w), told: !!w.told_at }))
      : db.all(`SELECT w.*, p.first_name, p.last_name, f.first_name AS pf, f.last_name AS pl FROM meeting_waitlist w JOIN users p ON p.id = w.pupil_id JOIN users f ON f.id = w.parent_id
          WHERE w.school_id = ? ${u.role === 'admin' ? '' : 'AND w.staff_id = ?'} ORDER BY w.created_at`, u.school_id, ...(u.role === 'admin' ? [] : [u.id]))
        .map((w) => ({ id: w.id, staffId: w.staff_id, pupil: pupilName(w), parent: fullName({ first_name: w.pf, last_name: w.pl }), since: w.created_at, told: !!w.told_at }));
    const staffList = u.role === 'admin' ? db.all("SELECT id, first_name, last_name, role FROM users WHERE school_id = ? AND role IN ('admin','teacher','support','specialist') AND status = 'active' ORDER BY first_name, last_name", u.school_id)
      .map((x) => ({ id: x.id, name: fullName(x), role: x.role, classes: db.all('SELECT c.name FROM classes c JOIN class_staff s ON s.class_id = c.id WHERE s.user_id = ? AND c.archived = 0', x.id).map((c) => c.name) })) : undefined;
    return { slots, children: kids, evenings: evenings.map((e) => eveningOut(e, today)), waitlist, video: { available: videoAvailable(ctx.school) }, canPlanEvenings: u.role === 'admin', staff: staffList };
  });

  // ---- Offering times (a teacher, for one class) ----------------------------------------------------------
  const timesBetween = (day, from, to, minutes, gap) => {
    const out = [];
    for (let at = `${day}T${from}`; addMinutes(at, minutes) <= `${day}T${to}` && out.length < 60; at = addMinutes(at, minutes + gap)) out.push(at);
    return out;
  };
  const cleanMode = (m, school = null) => {
    const mode = MODES.includes(m) ? m : 'in_person';
    if (mode !== 'in_person' && !videoAvailable(school)) fail(400, 'video_not_available');
    return mode;
  };
  const familiesOfSchool = (db, schoolId) => db.all("SELECT DISTINCT u.id FROM users u JOIN parent_links l ON l.parent_id = u.id WHERE u.school_id = ? AND u.status = 'active'", schoolId);
  const familiesOfClass = (db, classId) => db.all('SELECT DISTINCT l.parent_id AS id FROM parent_links l JOIN class_pupils cp ON cp.pupil_id = l.pupil_id WHERE cp.class_id = ?', classId);

  r.post('/api/meetings/slots', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId);
    if (!isDay(String(b.date || '').slice(0, 10)) || !isHm(b.from) || !isHm(b.to)) fail(400, 'missing_fields');
    const minutes = Math.max(5, Math.min(60, Math.round(Number(b.minutes) || 10)));
    const gap = Math.max(0, Math.min(30, Math.round(Number(b.gap) || 0)));
    const mode = cleanMode(b.mode, ctx.school);
    const out = timesBetween(b.date.slice(0, 10), b.from, b.to, minutes, gap);
    if (!out.length) fail(400, 'bad_dates');
    const place = String(b.place || '').slice(0, 200);
    ctx.db.tx(() => { for (const at of out) ctx.db.run('INSERT INTO meeting_slots(school_id, staff_id, class_id, starts_at, minutes, place, mode) VALUES (?,?,?,?,?,?,?)', u.school_id, u.id, c.id, at, minutes, place, mode); });
    if (b.notify !== false) for (const p of familiesOfClass(ctx.db, c.id)) queue(ctx.db, u.school_id, p.id, 'meetings_open', { from: fullName(u), date: b.date.slice(0, 10) });
    app.audit(ctx, 'meeting_slots_added', `${out.length} in ${c.id}`);
    return { created: out.length };
  });

  const requireSlot = (ctx, id = ctx.params.id) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const db = ctx.db;
    const s = db.get('SELECT * FROM meeting_slots WHERE id = ? AND school_id = ?', Number(id), u.school_id);
    if (!s) fail(404, 'not_found');
    let ok;
    if (u.role === 'admin' || s.staff_id === u.id) ok = true;
    else if (u.role === 'parent') ok = childIds(db, u.id).some((k) => slotForPupil(db, s, k));
    else ok = staffClassIds(db, u).includes(s.class_id);
    if (!ok) fail(404, 'not_found');
    return { u, s };
  };
  const canManage = (u, s) => isStaff(u) && (s.staff_id === u.id || u.role === 'admin');

  r.del('/api/meetings/slots/:id', (ctx) => {
    const { u, s } = requireSlot(ctx);
    if (!canManage(u, s)) fail(403, 'forbidden');
    ctx.db.run('DELETE FROM meeting_slots WHERE id = ?', s.id);
    if (s.booked_by) queue(ctx.db, u.school_id, s.booked_by, 'meeting_cancelled', { date: when(s.starts_at), from: fullName(u) });
    return { ok: true };
  });

  // ---- Booking ---------------------------------------------------------------------------------------------
  const cleanBooking = (b, s, school = null) => {
    let mode = s.mode === 'both' ? (b.mode === 'video' ? 'video' : 'in_person') : s.mode || 'in_person';
    if (mode === 'video' && !videoAvailable(school)) mode = 'in_person';
    return { mode, lang: LANGS.includes(b.lang) ? b.lang : null, note: String(b.note || '').trim().slice(0, 300) || null };
  };
  // 1.16.0: nobody is in two meetings at once – the same parent, or the same child, with another teacher.
  const minsOf = (at) => Date.parse(String(at).slice(0, 16) + ':00Z') / 60000;
  const clashFor = (db, s, parentId, pupilId, ignoreId = 0) => {
    const day = s.starts_at.slice(0, 10), a = minsOf(s.starts_at), b = a + s.minutes;
    return db.all('SELECT * FROM meeting_slots WHERE school_id = ? AND id != ? AND id != ? AND booked_by IS NOT NULL AND starts_at >= ? AND starts_at < ? AND (booked_by = ? OR pupil_id = ?)',
      s.school_id, s.id, ignoreId, day, `${day}T99`, parentId, pupilId).find((o) => minsOf(o.starts_at) < b && minsOf(o.starts_at) + o.minutes > a) || null;
  };
  const clashFail = (db, c) => fail(409, 'clash', { at: c.starts_at.slice(11, 16), teacher: fullName(db.get('SELECT first_name, last_name FROM users WHERE id = ?', c.staff_id)) });
  /** 1.16.0: both parents are told the meeting is booked; the e-mail carries a calendar file (see notify.js). */
  const confirmBooking = (db, slotId) => {
    const s = db.get('SELECT * FROM meeting_slots WHERE id = ?', slotId);
    if (!s?.booked_by) return;
    const teacher = db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.staff_id);
    const pupil = db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.pupil_id);
    const video = (s.booked_mode || s.mode) === 'video';
    const parents = new Set([s.booked_by, ...db.all('SELECT parent_id FROM parent_links WHERE pupil_id = ? AND responsible = 1', s.pupil_id).map((x) => x.parent_id).filter((id) => familyShares(db, id, s.booked_by, s.pupil_id))]);
    for (const id of parents) queue(db, s.school_id, id, video ? 'meeting_confirmed_video' : 'meeting_confirmed', { from: fullName(teacher), pupil: pupil ? pupilName(pupil) : '', date: when(s.starts_at), where: !video && s.place ? `, ${s.place}` : '', slotId: s.id });
  };
  /** Books one time inside a transaction; throws 409s the page understands. */
  const bookOne = (db, u, s, pupilId, opts) => {
    // One meeting per teacher and child: per parents' evening, and once among the teacher's own times.
    // (1.22.0: for separated parents, once per parent – a booking by the other parent does not count.)
    const others = s.evening_id
      ? db.all('SELECT id, booked_by FROM meeting_slots WHERE evening_id = ? AND staff_id = ? AND pupil_id = ? AND id != ?', s.evening_id, s.staff_id, pupilId, s.id)
      : db.all('SELECT id, booked_by FROM meeting_slots WHERE evening_id IS NULL AND staff_id = ? AND pupil_id = ? AND starts_at >= ? AND id != ?', s.staff_id, pupilId, zoneDay(), s.id);
    if (others.some((o) => familyShares(db, u.id, o.booked_by, pupilId))) fail(409, 'already_booked');
    const clash = clashFor(db, s, u.id, apartOf(db, u.id, pupilId) ? 0 : pupilId);
    if (clash) clashFail(db, clash);
    const r2 = db.run('UPDATE meeting_slots SET booked_by = ?, pupil_id = ?, booked_at = ?, booked_mode = ?, lang = ?, note = ? WHERE id = ? AND booked_by IS NULL',
      u.id, pupilId, new Date().toISOString(), opts.mode, opts.lang, opts.note, s.id);
    if (!r2.changes) fail(409, 'slot_taken');
    db.run('DELETE FROM meeting_waitlist WHERE staff_id = ? AND pupil_id = ?', s.staff_id, pupilId);
  };
  const checkBookable = (db, u, s, pupilId) => {
    if (!childIds(db, u.id).includes(pupilId) || !slotForPupil(db, s, pupilId)) fail(400, 'bad_pupil');
    if (s.starts_at < zoneDay()) fail(400, 'too_late');
    if (!bookingOpen(eveningOf(db, s))) fail(400, 'booking_closed');
  };
  r.post('/api/meetings/slots/:id/book', async (ctx) => {
    const { u, s } = requireSlot(ctx);
    if (u.role !== 'parent') fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const pupilId = Number(b.pupilId);
    checkBookable(ctx.db, u, s, pupilId);
    ctx.db.tx(() => bookOne(ctx.db, u, s, pupilId, cleanBooking(b, s, ctx.school)));
    const pupil = ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', pupilId);
    queue(ctx.db, u.school_id, s.staff_id, 'meeting_booked', { from: fullName(u), pupil: pupilName(pupil), date: when(s.starts_at) });
    confirmBooking(ctx.db, s.id);
    return { slot: slotOut(ctx.db, ctx.db.get('SELECT * FROM meeting_slots WHERE id = ?', s.id), u) };
  });

  /** A time has become free: the first family on that teacher's waiting list is told (once). */
  const tellWaitlist = (db, s) => {
    const w = db.get('SELECT * FROM meeting_waitlist WHERE staff_id = ? AND told_at IS NULL ORDER BY created_at LIMIT 1', s.staff_id);
    if (!w) return;
    const teacher = db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.staff_id);
    queue(db, s.school_id, w.parent_id, 'meeting_waitlist_free', { from: fullName(teacher), date: when(s.starts_at) });
    db.run("UPDATE meeting_waitlist SET told_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?", w.id);
  };
  r.post('/api/meetings/slots/:id/cancel', (ctx) => {
    const { u, s } = requireSlot(ctx);
    const staffSide = canManage(u, s);
    const familySide = familyOf(ctx.db, u, s);
    if (!staffSide && !familySide) fail(403, 'forbidden');
    if (!s.booked_by) return { ok: true };
    ctx.db.run('UPDATE meeting_slots SET booked_by = NULL, pupil_id = NULL, booked_at = NULL, booked_mode = NULL, lang = NULL, note = NULL WHERE id = ?', s.id);
    if (staffSide && !familySide) queue(ctx.db, u.school_id, s.booked_by, 'meeting_cancelled', { date: when(s.starts_at), from: fullName(u) });
    else queue(ctx.db, u.school_id, s.staff_id, 'meeting_cancelled', { date: when(s.starts_at), from: fullName(u) });
    if (s.starts_at >= zoneDay()) tellWaitlist(ctx.db, s);
    hangUp(s.id);
    return { ok: true };
  });

  // Staff: move a booking to another free time (same teacher, or another teacher in the same evening).
  r.post('/api/meetings/slots/:id/move', async (ctx) => {
    const { u, s } = requireSlot(ctx);
    if (!canManage(u, s)) fail(403, 'forbidden');
    if (!s.booked_by) fail(400, 'not_booked');
    const b = await readJson(ctx.req);
    const { s: to } = requireSlot(ctx, b.to);
    if (to.id === s.id || to.booked_by) fail(409, 'slot_taken');
    if (to.staff_id !== s.staff_id && !(u.role === 'admin' && to.evening_id && to.evening_id === s.evening_id)) fail(403, 'forbidden');
    if (!slotForPupil(ctx.db, to, s.pupil_id)) fail(400, 'bad_pupil');
    const clash = clashFor(ctx.db, to, s.booked_by, s.pupil_id, s.id);
    if (clash) clashFail(ctx.db, clash);
    ctx.db.tx(() => {
      const moved = ctx.db.run('UPDATE meeting_slots SET booked_by = ?, pupil_id = ?, booked_at = ?, booked_mode = ?, lang = ?, note = ? WHERE id = ? AND booked_by IS NULL',
        s.booked_by, s.pupil_id, s.booked_at, to.mode === 'both' ? s.booked_mode : to.mode, s.lang, s.note, to.id);
      if (!moved.changes) fail(409, 'slot_taken');
      ctx.db.run('UPDATE meeting_slots SET booked_by = NULL, pupil_id = NULL, booked_at = NULL, booked_mode = NULL, lang = NULL, note = NULL WHERE id = ?', s.id);
    });
    const teacher = ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', to.staff_id);
    queue(ctx.db, u.school_id, s.booked_by, 'meeting_moved', { from: fullName(teacher), date: when(to.starts_at), was: when(s.starts_at) });
    hangUp(s.id);
    // (1.16.0) the moved meeting's new calendar file goes with the next e-mail
    ctx.db.run('UPDATE outbox SET payload = json_set(payload, \'$.slotId\', ?) WHERE user_id = ? AND sent_at IS NULL AND kind LIKE \'meeting_confirmed%\' AND json_extract(payload, \'$.slotId\') = ?', to.id, s.booked_by, s.id);
    app.audit(ctx, 'meeting_moved', `${s.id} -> ${to.id}`);
    return { ok: true };
  });

  // ---- 1.16.0: colleagues in a video call, and the calendar file of one meeting -----------------------------
  r.get('/api/meetings/colleagues', (ctx) => {
    const u = requireStaff(ctx);
    return { staff: ctx.db.all("SELECT id, first_name, last_name FROM users WHERE school_id = ? AND role IN ('admin','teacher','support','specialist') AND status = 'active' AND id != ? ORDER BY first_name, last_name", u.school_id, u.id).map((x) => ({ id: x.id, name: fullName(x) })) };
  });
  r.put('/api/meetings/slots/:id/guests', async (ctx) => {
    const { u, s } = requireSlot(ctx);
    if (!canManage(u, s)) fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const ids = [...new Set((Array.isArray(b.staffIds) ? b.staffIds : []).map(Number))].filter((id) => id !== s.staff_id);
    if (ids.length > MAX_PEOPLE - 2) fail(400, 'too_many');
    for (const id of ids) if (!ctx.db.get("SELECT 1 FROM users WHERE id = ? AND school_id = ? AND role IN ('admin','teacher','support','specialist') AND status = 'active'", id, u.school_id)) fail(400, 'bad_user');
    const before = guestsOf(s);
    ctx.db.run('UPDATE meeting_slots SET call_guests = ? WHERE id = ?', ids.length ? `,${ids.join(',')},` : '', s.id);
    const teacher = ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.staff_id);
    const pupil = s.pupil_id ? ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.pupil_id) : null;
    for (const id of ids.filter((x) => !before.includes(x))) queue(ctx.db, u.school_id, id, 'meeting_invite', { from: fullName(teacher), pupil: pupil ? pupilName(pupil) : '', date: when(s.starts_at) });
    app.audit(ctx, 'meeting_guests', `${s.id}: ${ids.join(',')}`);
    return { guests: ids.map((id) => ({ id, name: fullName(ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', id)) })) };
  });
  r.get('/api/meetings/slots/:id/ics', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const s = ctx.db.get('SELECT * FROM meeting_slots WHERE id = ? AND school_id = ? AND booked_by IS NOT NULL', Number(ctx.params.id), u.school_id);
    const mine = s && (s.booked_by === u.id || s.staff_id === u.id || guestsOf(s).includes(u.id) || familyOf(ctx.db, u, s));
    if (!mine) fail(404, 'not_found');
    const school = ctx.db.get('SELECT name FROM schools WHERE id = ?', u.school_id);
    ctx.res.writeHead(200, { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="meeting-${s.id}.ics"`, 'Cache-Control': 'no-store' });
    ctx.res.end(icsCalendar(school?.name || 'Dyson-Nestbox', [meetingEvent(ctx.db, s, app.cfg.baseUrl)], icsHost(app.cfg.baseUrl)));
  });

  // ---- Notes after a meeting (1.15.0) ----------------------------------------------------------------------
  // Meetings are never recorded. Instead the teacher writes notes during or after the meeting: private notes for
  // staff, and if they wish a short summary that the family receives (for example what was agreed).
  const notesOf = (db, slotId) => db.get('SELECT * FROM meeting_notes WHERE slot_id = ?', slotId);
  // 1.28.2: notes are stored sealed (AES-256-GCM, like learning plans); older plain notes are read as they are.
  const seal = (x) => sealText(app.cfg.secret, 'meeting-note', x);
  const open = (x) => openText(app.cfg.secret, 'meeting-note', x);
  r.get('/api/meetings/slots/:id/notes', (ctx) => {
    const { u, s } = requireSlot(ctx);
    if (!canManage(u, s)) fail(403, 'forbidden');
    const n = notesOf(ctx.db, s.id);
    return { private: open(n?.private_text), shared: open(n?.shared_text), sharedAt: n?.shared_at || null };
  });
  r.put('/api/meetings/slots/:id/notes', async (ctx) => {
    const { u, s } = requireSlot(ctx);
    if (!canManage(u, s)) fail(403, 'forbidden');
    if (!s.pupil_id) fail(400, 'not_booked');
    const b = await readJson(ctx.req);
    const priv = String(b.private ?? '').slice(0, 5000), shared = String(b.shared ?? '').slice(0, 2000);
    ctx.db.run(`INSERT INTO meeting_notes(school_id, slot_id, staff_id, pupil_id, met_at, private_text, shared_text) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(slot_id) DO UPDATE SET private_text = excluded.private_text, shared_text = excluded.shared_text, staff_id = excluded.staff_id, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      u.school_id, s.id, s.staff_id, s.pupil_id, s.starts_at, seal(priv), seal(shared));
    let sent = false;
    if (b.send === true && shared.trim()) {
      ctx.db.run("UPDATE meeting_notes SET shared_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE slot_id = ?", s.id);
      const teacher = ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.staff_id);
      const parents = new Set([s.booked_by, ...ctx.db.all('SELECT parent_id FROM parent_links WHERE pupil_id = ? AND responsible = 1', s.pupil_id).map((x) => x.parent_id).filter((id) => familyShares(ctx.db, id, s.booked_by, s.pupil_id))].filter(Boolean));
      for (const id of parents) queue(ctx.db, u.school_id, id, 'meeting_summary', { from: fullName(teacher), date: when(s.starts_at) });
      sent = true;
      app.audit(ctx, 'meeting_summary_sent', String(s.id));
    }
    return { ok: true, sent };
  });
  // Families: the summaries teachers sent them. Staff: every note about one pupil they teach.
  r.get('/api/meetings/notes', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const db = ctx.db;
    if (u.role === 'parent') {
      const kids = childIds(db, u.id);
      return { notes: db.all(`SELECT n.*, s.first_name, s.last_name, p.first_name AS pf, p.last_name AS pl, m.booked_by FROM meeting_notes n LEFT JOIN users s ON s.id = n.staff_id JOIN users p ON p.id = n.pupil_id
          LEFT JOIN meeting_slots m ON m.id = n.slot_id
          WHERE n.pupil_id IN ${inList(kids)} AND n.shared_at IS NOT NULL ORDER BY n.met_at DESC LIMIT 50`, ...kids)
        .filter((n) => familyShares(db, u.id, n.booked_by, n.pupil_id)).map((n) => ({ id: n.id, met: n.met_at, teacher: fullName(n), pupil: pupilName({ first_name: n.pf, last_name: n.pl }), shared: open(n.shared_text) })) };
    }
    const pupilId = Number(ctx.query.pupilId);
    const classes = pupilClassIds(db, pupilId);
    if (!(u.role === 'admin' || classes.some((c) => staffClassIds(db, u).includes(c)))) fail(404, 'not_found');
    return { notes: db.all('SELECT n.*, s.first_name, s.last_name FROM meeting_notes n LEFT JOIN users s ON s.id = n.staff_id WHERE n.pupil_id = ? AND n.school_id = ? ORDER BY n.met_at DESC LIMIT 50', pupilId, u.school_id)
      .map((n) => ({ id: n.id, met: n.met_at, teacher: fullName(n), private: open(n.private_text), shared: open(n.shared_text), sharedAt: n.shared_at })) };
  });

  // ---- Waiting list ----------------------------------------------------------------------------------------
  r.post('/api/meetings/waitlist', async (ctx) => {
    const u = requireUser(ctx, ['parent']);
    const b = await readJson(ctx.req);
    const pupilId = Number(b.pupilId), staffId = Number(b.staffId);
    if (!childIds(ctx.db, u.id).includes(pupilId)) fail(400, 'bad_pupil');
    const w = familyWhere(ctx.db, u);
    const some = ctx.db.all(`SELECT * FROM meeting_slots WHERE ${w.sql} AND staff_id = ? AND starts_at >= ?`, ...w.args, staffId, zoneDay()).find((s) => slotForPupil(ctx.db, s, pupilId));
    if (!some) fail(404, 'not_found');
    ctx.db.run('INSERT OR IGNORE INTO meeting_waitlist(school_id, staff_id, pupil_id, parent_id, evening_id) VALUES (?,?,?,?,?)', u.school_id, staffId, pupilId, u.id, some.evening_id || null);
    return { ok: true };
  });
  r.del('/api/meetings/waitlist/:id', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const w = ctx.db.get('SELECT * FROM meeting_waitlist WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!w || !(w.parent_id === u.id || w.staff_id === u.id || u.role === 'admin')) fail(404, 'not_found');
    ctx.db.run('DELETE FROM meeting_waitlist WHERE id = ?', w.id);
    return { ok: true };
  });

  // ---- Parents' evenings (admin) -------------------------------------------------------------------------
  r.post('/api/meetings/evenings', async (ctx) => {
    const u = requireAdmin(ctx);
    const db = ctx.db;
    const b = await readJson(ctx.req);
    const title = String(b.title || '').trim().slice(0, 120);
    if (!title || !isDay(b.day) || !isHm(b.from) || !isHm(b.to)) fail(400, 'missing_fields');
    if (b.day < zoneDay()) fail(400, 'bad_dates');
    const minutes = Math.max(5, Math.min(60, Math.round(Number(b.minutes) || 10)));
    const gap = Math.max(0, Math.min(30, Math.round(Number(b.gap) || 0)));
    const mode = cleanMode(b.mode, ctx.school);
    const opensOn = isDay(b.opensOn) ? b.opensOn : zoneDay();
    const closesOn = isDay(b.closesOn) ? b.closesOn : null;
    const staffIds = [...new Set((Array.isArray(b.staff) ? b.staff : []).map(Number))].slice(0, 80);
    const staff = staffIds.map((id) => db.get(`SELECT * FROM users WHERE id = ? AND school_id = ? AND role IN ('admin','teacher','support','specialist') AND status = 'active'`, id, u.school_id)).filter(Boolean);
    if (!staff.length) fail(400, 'missing_fields');
    const times = timesBetween(b.day, b.from, b.to, minutes, gap);
    if (!times.length) fail(400, 'bad_dates');
    const firstClass = db.get('SELECT id FROM classes WHERE school_id = ? AND archived = 0 ORDER BY id LIMIT 1', u.school_id);
    if (!firstClass) fail(400, 'no_classes');
    const place = String(b.place || '').slice(0, 200);
    let id, created = 0;
    db.tx(() => {
      id = db.run('INSERT INTO meeting_evenings(school_id, title, day, from_hm, to_hm, minutes, gap, mode, place, opens_on, closes_on, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
        u.school_id, title, b.day, b.from, b.to, minutes, gap, mode, place, opensOn, closesOn, u.id).lastInsertRowid;
      for (const st of staff) {
        // Class teachers take part for their own classes; staff for every class (head, SENCo…) for the whole school.
        const own = st.role === 'admin' || st.all_classes ? [] : db.all('SELECT c.id FROM classes c JOIN class_staff s ON s.class_id = c.id WHERE s.user_id = ? AND c.archived = 0 ORDER BY c.id', st.id).map((x) => x.id);
        const scope = own.length === 0 ? 'school' : own.length === 1 ? 'class' : 'staff';
        const classId = own[0] || firstClass.id;
        const room = String(b.places?.[st.id] || place).slice(0, 200);
        for (const at of times) { db.run('INSERT INTO meeting_slots(school_id, staff_id, class_id, starts_at, minutes, place, mode, scope, evening_id) VALUES (?,?,?,?,?,?,?,?,?)', u.school_id, st.id, classId, at, minutes, room, mode, scope, id); created++; }
      }
    });
    if (b.notify !== false) for (const p of familiesOfSchool(db, u.school_id)) queue(db, u.school_id, p.id, 'evening_open', { title, date: b.day, opens: opensOn });
    app.audit(ctx, 'evening_planned', `${id}: ${created} times`);
    return { id: Number(id), created };
  });

  const requireEvening = (ctx) => {
    const u = requireStaff(ctx);
    const ev = ctx.db.get('SELECT * FROM meeting_evenings WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!ev) fail(404, 'not_found');
    return { u, ev };
  };
  // Overview for staff: every teacher's times and bookings (admins), or one's own.
  r.get('/api/meetings/evenings/:id', (ctx) => {
    const { u, ev } = requireEvening(ctx);
    const rows = ctx.db.all(`SELECT * FROM meeting_slots WHERE evening_id = ? ${u.role === 'admin' ? '' : 'AND staff_id = ?'} ORDER BY staff_id, starts_at`, ev.id, ...(u.role === 'admin' ? [] : [u.id]));
    const byStaff = new Map();
    for (const s of rows) { if (!byStaff.has(s.staff_id)) byStaff.set(s.staff_id, []); byStaff.get(s.staff_id).push(slotOut(ctx.db, s, u)); }
    const teachers = [...byStaff.entries()].map(([id, slots]) => ({ staffId: id, teacher: slots[0].teacher, booked: slots.filter((s) => !s.free).length, total: slots.length, slots }));
    const staffList = u.role === 'admin' ? ctx.db.all("SELECT id, first_name, last_name FROM users WHERE school_id = ? AND role IN ('admin','teacher','support','specialist') AND status = 'active' ORDER BY first_name", u.school_id).map((x) => ({ id: x.id, name: fullName(x) })) : [];
    return { evening: eveningOut(ev), teachers, staff: staffList, canManage: u.role === 'admin' };
  });
  r.del('/api/meetings/evenings/:id', (ctx) => {
    const { u, ev } = requireEvening(ctx);
    if (u.role !== 'admin') fail(403, 'forbidden');
    for (const s of ctx.db.all('SELECT * FROM meeting_slots WHERE evening_id = ? AND booked_by IS NOT NULL', ev.id)) queue(ctx.db, u.school_id, s.booked_by, 'meeting_cancelled', { date: when(s.starts_at), from: fullName(u) });
    ctx.db.tx(() => { ctx.db.run('DELETE FROM meeting_slots WHERE evening_id = ?', ev.id); ctx.db.run('DELETE FROM meeting_evenings WHERE id = ?', ev.id); });
    app.audit(ctx, 'evening_deleted', String(ev.id));
    return { ok: true };
  });
  // Substitution: a colleague takes over all of one teacher's times in this evening. Families are told.
  r.post('/api/meetings/evenings/:id/substitute', async (ctx) => {
    const { u, ev } = requireEvening(ctx);
    if (u.role !== 'admin') fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const to = ctx.db.get(`SELECT * FROM users WHERE id = ? AND school_id = ? AND role IN ('admin','teacher','support','specialist') AND status = 'active'`, Number(b.to), u.school_id);
    if (!to) fail(400, 'missing_fields');
    const rows = ctx.db.all('SELECT * FROM meeting_slots WHERE evening_id = ? AND staff_id = ?', ev.id, Number(b.from));
    const clash = ctx.db.get(`SELECT 1 FROM meeting_slots WHERE evening_id = ? AND staff_id = ? AND starts_at IN ${inList(rows.map((s) => s.starts_at))}`, ev.id, to.id, ...rows.map((s) => s.starts_at));
    if (clash) fail(409, 'clash');
    ctx.db.run('UPDATE meeting_slots SET staff_id = ? WHERE evening_id = ? AND staff_id = ?', to.id, ev.id, Number(b.from));
    for (const s of rows.filter((x) => x.booked_by)) queue(ctx.db, u.school_id, s.booked_by, 'meeting_teacher_changed', { from: fullName(to), date: when(s.starts_at) });
    app.audit(ctx, 'evening_substitute', `${ev.id}: ${b.from} -> ${to.id}`);
    return { moved: rows.length };
  });

  // "Book them all": the shortest run of times with every chosen teacher, with the evening's break between them.
  r.post('/api/meetings/evenings/:id/autobook', async (ctx) => {
    const u = requireUser(ctx, ['parent']);
    const db = ctx.db;
    const ev = db.get('SELECT * FROM meeting_evenings WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!ev) fail(404, 'not_found');
    if (!bookingOpen(ev)) fail(400, 'booking_closed');
    const b = await readJson(ctx.req);
    const pupilId = Number(b.pupilId);
    if (!childIds(db, u.id).includes(pupilId)) fail(400, 'bad_pupil');
    const staffIds = [...new Set((Array.isArray(b.staffIds) ? b.staffIds : []).map(Number))].slice(0, 8);
    if (!staffIds.length) fail(400, 'missing_fields');
    // Times that overlap one of the family's other meetings are left out (1.16.0).
    const free = (id) => db.all('SELECT * FROM meeting_slots WHERE evening_id = ? AND staff_id = ? AND booked_by IS NULL ORDER BY starts_at', ev.id, id).filter((s) => slotForPupil(db, s, pupilId) && !clashFor(db, s, u.id, pupilId));
    const lists = staffIds.map((id) => ({ id, slots: free(id) }));
    // Teachers already booked for this child are left out; teachers with nothing free are reported.
    const already = lists.filter((l) => db.get('SELECT 1 FROM meeting_slots WHERE evening_id = ? AND staff_id = ? AND pupil_id = ?', ev.id, l.id, pupilId));
    const todo = lists.filter((l) => !already.includes(l));
    const full = todo.filter((l) => !l.slots.length).map((l) => l.id);
    const plan = shortestPlan(todo.filter((l) => l.slots.length), ev.gap);
    if (!plan.length && todo.length && !full.length) fail(409, 'no_plan');
    const opts = cleanBooking(b, { mode: ev.mode }, ctx.school);
    db.tx(() => { for (const s of plan) bookOne(db, u, s, pupilId, ev.mode === 'both' ? opts : { ...opts, mode: ev.mode }); });
    const pupil = db.get('SELECT first_name, last_name FROM users WHERE id = ?', pupilId);
    for (const s of plan) { queue(db, u.school_id, s.staff_id, 'meeting_booked', { from: fullName(u), pupil: pupilName(pupil), date: when(s.starts_at) }); confirmBooking(db, s.id); }
    return { booked: plan.map((s) => slotOut(db, db.get('SELECT * FROM meeting_slots WHERE id = ?', s.id), u)), full, already: already.map((l) => l.id) };
  });

  // ---- Video calls: set-up messages between the browsers, in memory only ---------------------------------------
  // 1.16.0: a small group call. Each browser visit has a session id (sid). Everyone says "hello" when they join; of
  // two people, the one with the smaller sid makes the offer, so each pair connects exactly once (a mesh: every
  // device sends its picture to each of the others, which is why calls are limited to 4 people).
  const rooms = new Map(); // slotId -> { seq, msgs: [{ n, to, from, kind, data }], waiters: Set<fn>, until, peers: Map<sid, { uid, name, role, seen }> }
  const room = (id, until) => { let r0 = rooms.get(id); if (!r0) { r0 = { seq: 0, msgs: [], waiters: new Set(), until, peers: new Map() }; rooms.set(id, r0); } return r0; };
  const push = (r0, m) => {
    r0.msgs.push({ n: ++r0.seq, ...m });
    if (r0.msgs.length > 600) r0.msgs.splice(0, r0.msgs.length - 600);
    for (const w of r0.waiters) w();
  };
  const leave = (r0, sid) => { const p = r0.peers.get(sid); if (!p) return; r0.peers.delete(sid); push(r0, { to: 'all', from: sid, kind: 'bye', data: { sid, name: p.name, role: p.role } }); };
  const dropStale = (r0) => { const now = Date.now(); for (const [sid, p] of r0.peers) if (now - p.seen > 45000) leave(r0, sid); };
  function hangUp(id) {
    const r0 = rooms.get(id);
    if (!r0) return;
    push(r0, { to: 'all', from: '', kind: 'end', data: null });
    setTimeout(() => rooms.delete(id), 30000).unref?.();
  }
  /** For the server status page (server/monitor.js): video calls with someone in them, and how many people. */
  app.meetingStats = () => ({ calls: [...rooms.values()].filter((r0) => r0.peers.size).length, people: [...rooms.values()].reduce((n, r0) => n + r0.peers.size, 0) });
  const sweep = setInterval(() => { const now = Date.now(); for (const [id, r0] of rooms) { if (r0.until < now) { for (const w of r0.waiters) w(); rooms.delete(id); } else dropStale(r0); } }, 15000);
  sweep.unref?.();

  const requireCall = (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const s = ctx.db.get('SELECT * FROM meeting_slots WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!s || !s.booked_by || (s.booked_mode || s.mode) !== 'video') fail(404, 'not_found');
    let role = null;
    if (s.staff_id === u.id) role = 'host';
    else if (familyOf(ctx.db, u, s)) role = 'family';
    else if (isStaff(u) && guestsOf(s).includes(u.id)) role = 'staff';
    if (!role) fail(404, 'not_found');
    return { u, s, role, times: callTimes(s) };
  };
  const nameOf = (db, id) => fullName(db.get('SELECT first_name, last_name FROM users WHERE id = ?', id));
  r.get('/api/meetings/slots/:id/call', (ctx) => {
    const { u, s, role, times } = requireCall(ctx);
    const teacher = nameOf(ctx.db, s.staff_id), family = nameOf(ctx.db, s.booked_by);
    const pupil = ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.pupil_id);
    return {
      role, other: role === 'host' ? family : role === 'family' ? teacher : `${teacher} · ${family}`, pupil: pupil ? pupilName(pupil) : '', start: s.starts_at, minutes: s.minutes,
      opensUtc: new Date(times.opens).toISOString(), startUtc: new Date(times.start).toISOString(), endsUtc: new Date(times.ends).toISOString(), now: new Date().toISOString(),
      iceServers: iceServers(u), video: videoAvailable(ctx.school),
      // 1.16.1: relay-only calls hide each person's IP address from the others (the school's own TURN server)
      iceTransportPolicy: ice.turn.length && ice.turnSecret && (ice.relayOnly === 'all' || (ice.relayOnly === 'families' && role === 'family')) ? 'relay' : 'all', lang: s.lang || null, note: role === 'host' ? s.note || null : undefined,
      guests: guestsOf(s).map((id) => ({ id, name: nameOf(ctx.db, id) })), maxPeople: MAX_PEOPLE,
    };
  });
  const isSid = (x) => /^[a-z0-9]{6,16}$/.test(String(x || ''));
  r.post('/api/meetings/slots/:id/signal', async (ctx) => {
    const { u, s, role, times } = requireCall(ctx);
    const now = Date.now();
    if (now < times.opens || now > times.ends) fail(403, 'call_closed');
    if (!app.limiter.hit('signal:' + u.id, 1200, 10 * 60000)) fail(429, 'too_many_requests');
    const b = await readJson(ctx.req);
    const kind = String(b.kind || ''), sid = String(b.sid || '');
    if (!['hello', 'offer', 'answer', 'ice', 'bye'].includes(kind) || !isSid(sid)) fail(400, 'bad_request');
    const data = b.data && typeof b.data === 'object' ? b.data : {};
    if (JSON.stringify(data).length > 30000) fail(413, 'too_large');
    const r0 = room(s.id, times.ends + 60000);
    const me = { sid, name: fullName(u), role }; // who is speaking comes from the server, never from the browser
    if (kind === 'bye') { leave(r0, sid); return { ok: true, n: r0.seq }; }
    if (kind === 'hello') {
      dropStale(r0);
      if (!r0.peers.has(sid)) {
        for (const [x, p] of r0.peers) if (p.uid === u.id) leave(r0, x); // the same person again (a reloaded page)
        if (r0.peers.size >= MAX_PEOPLE) fail(409, 'call_full');
      }
      r0.peers.set(sid, { uid: u.id, name: me.name, role, seen: now });
      const to = isSid(data.to) && r0.peers.has(data.to) ? data.to : 'all';
      push(r0, { to, from: sid, kind, data: { reply: !!data.reply, ...me } });
      return { ok: true, n: r0.seq };
    }
    if (!r0.peers.has(sid)) fail(409, 'not_joined');
    r0.peers.get(sid).seen = now;
    if (!isSid(data.to) || !r0.peers.has(data.to)) return { ok: true, n: r0.seq }; // that person has left
    push(r0, { to: data.to, from: sid, kind, data: { sdp: data.sdp, c: data.c, ...me } });
    return { ok: true, n: r0.seq };
  });
  // Long poll: waits up to 20 seconds for messages for this session. since=-1: only what comes from now on.
  r.get('/api/meetings/slots/:id/signal', async (ctx) => {
    const { s, times } = requireCall(ctx);
    if (Date.now() > times.ends + 60000) return { msgs: [{ n: 0, kind: 'end', data: null }], n: 0, ended: true };
    const sid = String(ctx.query.sid || '');
    const r0 = room(s.id, times.ends + 60000);
    const since = Number(ctx.query.since);
    if (!(since >= 0)) return { msgs: [], n: r0.seq };
    if (r0.peers.has(sid)) r0.peers.get(sid).seen = Date.now();
    const pick = () => r0.msgs.filter((m) => m.n > since && m.from !== sid && (m.to === 'all' || m.to === sid));
    let out = pick();
    if (!out.length) {
      await new Promise((resolve) => {
        const done = () => { clearTimeout(timer); r0.waiters.delete(done); resolve(); };
        const timer = setTimeout(done, 20000);
        r0.waiters.add(done);
        ctx.res.on('close', done);
      });
      out = pick();
    }
    return { msgs: out, n: r0.seq };
  });
}

/** For each order of teachers, take the earliest time after the previous one (plus the break), and keep the shortest. */
export function shortestPlan(lists, gap = 0) {
  if (!lists.length) return [];
  const mins = (s) => { const [d, t] = s.starts_at.split('T'); const [h, m] = t.split(':').map(Number); return Date.parse(d + 'T00:00:00Z') / 60000 + h * 60 + m; };
  const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  let best = null;
  for (const order of perms(lists).slice(0, 5040)) {
    for (const first of order[0].slots) {
      const plan = [first];
      let end = mins(first) + first.minutes;
      for (const l of order.slice(1)) {
        const next = l.slots.find((s) => mins(s) >= end + gap);
        if (!next) { plan.length = 0; break; }
        plan.push(next); end = mins(next) + next.minutes;
      }
      if (!plan.length) continue;
      const span = end - mins(plan[0]);
      if (!best || span < best.span || (span === best.span && mins(plan[0]) < mins(best.plan[0]))) best = { span, plan: [...plan] };
    }
  }
  return best ? best.plan : [];
}
