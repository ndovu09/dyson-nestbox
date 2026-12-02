// Calendar (1.8.0): school and class events with replies and volunteer sign-ups, parent
// meetings that families book themselves, and a private calendar link for phones.
// Times are school-local ("2026-12-14T15:30") in the school's time zone (SCHOOL_TIMEZONE,
// default Europe/Luxembourg); calendar files give them in UTC.
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import {
  requireUser, requireStaff, requireClass, isStaff, staffClassIds, childIds, pupilClassIds, accessibleClass, pupilName, fullName, STAFF,
} from '../perms.js';
import { queue } from '../notify.js';
import { randomToken, sha256 } from '../security.js';

const TZ = process.env.SCHOOL_TIMEZONE || 'Europe/Luxembourg';
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
const isLocal = (s) => /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(String(s || ''));
const when = (s) => String(s || '').replace('T', ' ');
const isHm = (s) => /^\d{2}:\d{2}$/.test(String(s || ''));

/** Offset of the zone from UTC at an instant, in ms. */
function tzOffset(ms, tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second) - Math.floor(ms / 1000) * 1000;
}
/** "2026-12-14T15:30" in the school's zone → Date (UTC instant). */
export function localToUtc(local, tz = TZ) {
  const [d, tm = '00:00'] = String(local).split('T');
  const [y, m, da] = d.split('-').map(Number), [hh, mi] = tm.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, da, hh, mi);
  let t = wall - tzOffset(wall, tz);
  t = wall - tzOffset(t, tz);
  return new Date(t);
}
/** Today's date in the school's zone, plus n days. */
export function zoneDay(n = 0, tz = TZ) {
  return new Intl.DateTimeFormat('sv', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + n * 86400000));
}
const addMinutes = (local, mins) => {
  const d = new Date(local.slice(0, 16) + ':00Z'); d.setUTCMinutes(d.getUTCMinutes() + mins);
  return d.toISOString().slice(0, 16);
};

// ---- iCalendar -----------------------------------------------------------------------
const icsText = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsUtc = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsFold = (line) => { // lines longer than 75 octets are folded
  const out = []; let cur = '';
  for (const ch of line) { if (Buffer.byteLength(cur + ch) > 74) { out.push(cur); cur = ' ' + ch; } else cur += ch; }
  return [...out, cur].join('\r\n');
};
function icsEvent(e, host) {
  const lines = ['BEGIN:VEVENT', `UID:${e.uid}@${host}`, `DTSTAMP:${icsUtc(new Date())}`];
  if (e.allDay) {
    const start = e.start.slice(0, 10).replace(/-/g, '');
    const endDay = new Date((e.end || e.start).slice(0, 10) + 'T12:00:00Z'); endDay.setUTCDate(endDay.getUTCDate() + 1);
    lines.push(`DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${endDay.toISOString().slice(0, 10).replace(/-/g, '')}`);
  } else {
    lines.push(`DTSTART:${icsUtc(localToUtc(e.start))}`, `DTEND:${icsUtc(localToUtc(e.end || addMinutes(e.start, 60)))}`);
  }
  lines.push(`SUMMARY:${icsText(e.title)}`);
  if (e.place) lines.push(`LOCATION:${icsText(e.place)}`);
  if (e.body) lines.push(`DESCRIPTION:${icsText(e.body)}`);
  lines.push('END:VEVENT');
  return lines.map(icsFold).join('\r\n');
}
const icsCalendar = (name, events, host) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dyson Nestbox//Calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
  icsFold(`X-WR-CALNAME:${icsText(name)}`), ...events.map((e) => icsEvent(e, host)), 'END:VCALENDAR'].join('\r\n') + '\r\n';

export function register(r, app) {
  const host = () => { try { return new URL(app.cfg.baseUrl).host; } catch { return 'dyson-nestbox'; } };

  // Which classes' events can this person see?
  const classIdsFor = (db, u) => (u.role === 'parent' ? [...new Set(childIds(db, u.id).flatMap((k) => pupilClassIds(db, k)))] : isStaff(u) ? staffClassIds(db, u) : pupilClassIds(db, u.id));
  const eventsFor = (db, u, from, to) => {
    const ids = classIdsFor(db, u);
    return db.all(`SELECT e.*, c.name AS class_name FROM events e LEFT JOIN classes c ON c.id = e.class_id WHERE e.school_id = ? AND (e.class_id IS NULL OR e.class_id IN ${inList(ids)})
      AND COALESCE(e.ends_at, e.starts_at) >= ? AND e.starts_at <= ? ORDER BY e.starts_at LIMIT 300`, u.school_id, ...ids, from, to + 'T23:59');
  };
  const canEdit = (u, e) => isStaff(u) && (u.role === 'admin' || e.author_id === u.id);
  const parseSlots = (e) => { try { return JSON.parse(e.slots || '[]'); } catch { return []; } };
  function eventOut(db, e, u) {
    const staff = isStaff(u);
    const replies = db.all('SELECT r.*, x.first_name, x.last_name FROM event_replies r JOIN users x ON x.id = r.user_id WHERE r.event_id = ?', e.id);
    const signups = db.all('SELECT s.slot, s.user_id, x.first_name, x.last_name FROM event_signups s JOIN users x ON x.id = s.user_id WHERE s.event_id = ?', e.id);
    const count = (a) => replies.filter((x) => x.answer === a).reduce((n, x) => n + (a === 'yes' ? x.people : 1), 0);
    const mine = replies.find((x) => x.user_id === u.id);
    return {
      id: e.id, title: e.title, body: e.body, place: e.place, start: e.starts_at, end: e.ends_at, allDay: !!e.all_day,
      // For "Add to my calendar" in the app: instants in UTC (all-day: midnight UTC, as Android expects)
      startUtc: e.all_day ? `${e.starts_at.slice(0, 10)}T00:00:00.000Z` : localToUtc(e.starts_at).toISOString(),
      endUtc: e.all_day ? new Date(Date.parse(`${(e.ends_at || e.starts_at).slice(0, 10)}T00:00:00Z`) + 86400000).toISOString() : localToUtc(e.ends_at || addMinutes(e.starts_at, 60)).toISOString(),
      classId: e.class_id, className: e.class_name || null, rsvp: !!e.rsvp, canEdit: canEdit(u, e),
      myReply: mine ? { answer: mine.answer, people: mine.people } : null,
      replies: e.rsvp ? { yes: count('yes'), no: count('no'), maybe: count('maybe'), list: staff ? replies.map((x) => ({ name: fullName(x), answer: x.answer, people: x.people })) : undefined } : null,
      slots: parseSlots(e).map((s, i) => {
        const taken = signups.filter((x) => x.slot === i);
        return { i, label: s.label, need: s.need, taken: taken.length, mine: taken.some((x) => x.user_id === u.id), names: staff ? taken.map(fullName) : undefined };
      }),
    };
  }
  const requireEvent = (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const e = ctx.db.get('SELECT e.*, c.name AS class_name FROM events e LEFT JOIN classes c ON c.id = e.class_id WHERE e.id = ? AND e.school_id = ?', Number(ctx.params.id), u.school_id);
    if (!e || (e.class_id !== null && !classIdsFor(ctx.db, u).includes(e.class_id) && u.role !== 'admin')) fail(404, 'not_found');
    return { u, e };
  };
  // Who hears about an event: the families (and staff) of that class, or of the whole school.
  const audience = (db, schoolId, classId) => (classId
    ? db.all(`SELECT DISTINCT l.parent_id AS id FROM parent_links l JOIN class_pupils cp ON cp.pupil_id = l.pupil_id WHERE cp.class_id = ?`, classId)
    : db.all("SELECT DISTINCT u.id FROM users u JOIN parent_links l ON l.parent_id = u.id WHERE u.school_id = ? AND u.status = 'active'", schoolId));

  r.get('/api/events', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const from = isLocal(ctx.query.from) ? ctx.query.from.slice(0, 10) : zoneDay(-1);
    const to = isLocal(ctx.query.to) ? ctx.query.to.slice(0, 10) : zoneDay(180);
    return { events: eventsFor(ctx.db, u, from, to).map((e) => eventOut(ctx.db, e, u)), today: zoneDay() };
  });
  r.get('/api/events/:id', (ctx) => { const { u, e } = requireEvent(ctx); return { event: eventOut(ctx.db, e, u) }; });

  async function saveEvent(ctx, existing) {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    if (!String(b.title || existing?.title || '').trim() || !isLocal(b.start ?? existing?.starts_at)) fail(400, 'missing_fields');
    let classId = existing ? existing.class_id : null;
    if (!existing) {
      if (b.classId) classId = requireClass(ctx, b.classId).id;
      else if (u.role !== 'admin') fail(403, 'school_wide_admin_only');
    }
    const allDay = b.allDay === undefined ? !!existing?.all_day : !!b.allDay;
    const start = String(b.start ?? existing.starts_at).slice(0, allDay ? 10 : 16);
    let end = b.end === undefined ? existing?.ends_at ?? null : isLocal(b.end) ? String(b.end).slice(0, allDay ? 10 : 16) : null;
    if (end && end < start) fail(400, 'bad_dates');
    const slots = Array.isArray(b.slots) ? b.slots.slice(0, 20).map((s) => ({ label: String(s.label || '').trim().slice(0, 120), need: Math.max(1, Math.min(200, Math.round(Number(s.need) || 1))) })).filter((s) => s.label) : null;
    const vals = [String(b.title ?? existing.title).trim().slice(0, 200), String(b.body ?? existing?.body ?? '').slice(0, 5000), String(b.place ?? existing?.place ?? '').slice(0, 200), start, end, allDay ? 1 : 0,
      (b.rsvp === undefined ? existing?.rsvp : b.rsvp) ? 1 : 0, JSON.stringify(slots ?? (existing ? parseSlots(existing) : []))];
    let id;
    if (existing) {
      // Fewer helper slots than before: sign-ups for removed slots go.
      if (slots) ctx.db.run('DELETE FROM event_signups WHERE event_id = ? AND slot >= ?', existing.id, slots.length);
      ctx.db.run('UPDATE events SET title = ?, body = ?, place = ?, starts_at = ?, ends_at = ?, all_day = ?, rsvp = ?, slots = ? WHERE id = ?', ...vals, existing.id);
      id = existing.id;
    } else {
      id = ctx.db.insert('INSERT INTO events(title, body, place, starts_at, ends_at, all_day, rsvp, slots, school_id, class_id, author_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)', ...vals, u.school_id, classId, u.id);
    }
    if (b.notify !== false) {
      const kind = existing ? 'event_changed' : 'event';
      for (const p of audience(ctx.db, u.school_id, classId)) queue(ctx.db, u.school_id, p.id, kind, { title: vals[0], date: when(start) });
    }
    app.audit(ctx, existing ? 'event_changed' : 'event_created', id);
    const e = ctx.db.get('SELECT e.*, c.name AS class_name FROM events e LEFT JOIN classes c ON c.id = e.class_id WHERE e.id = ?', id);
    return { event: eventOut(ctx.db, e, u) };
  }
  r.post('/api/events', (ctx) => saveEvent(ctx, null));
  r.put('/api/events/:id', (ctx) => {
    const { u, e } = requireEvent(ctx);
    if (!canEdit(u, e)) fail(403, 'forbidden');
    return saveEvent(ctx, e);
  });
  r.del('/api/events/:id', (ctx) => {
    const { u, e } = requireEvent(ctx);
    if (!canEdit(u, e)) fail(403, 'forbidden');
    // Tell the people who said yes or signed up to help.
    const told = new Set([...ctx.db.all("SELECT user_id FROM event_replies WHERE event_id = ? AND answer != 'no'", e.id), ...ctx.db.all('SELECT user_id FROM event_signups WHERE event_id = ?', e.id)].map((x) => x.user_id));
    ctx.db.run('DELETE FROM events WHERE id = ?', e.id);
    if (e.starts_at >= zoneDay()) for (const id of told) if (id !== u.id) queue(ctx.db, u.school_id, id, 'event_cancelled', { title: e.title, date: when(e.starts_at) });
    app.audit(ctx, 'event_deleted', e.id);
    return { ok: true };
  });
  r.post('/api/events/:id/reply', async (ctx) => {
    const { u, e } = requireEvent(ctx);
    if (!e.rsvp) fail(400, 'no_replies');
    const b = await readJson(ctx.req);
    if (!['yes', 'no', 'maybe'].includes(b.answer)) fail(400, 'missing_fields');
    const people = b.answer === 'yes' ? Math.max(1, Math.min(20, Math.round(Number(b.people) || 1))) : 1;
    ctx.db.run(`INSERT INTO event_replies(event_id, user_id, answer, people, updated_at) VALUES (?,?,?,?,?)
      ON CONFLICT(event_id, user_id) DO UPDATE SET answer = excluded.answer, people = excluded.people, updated_at = excluded.updated_at`, e.id, u.id, b.answer, people, new Date().toISOString());
    return { event: eventOut(ctx.db, e, u) };
  });
  r.post('/api/events/:id/signup', async (ctx) => {
    const { u, e } = requireEvent(ctx);
    const b = await readJson(ctx.req);
    const slots = parseSlots(e);
    const i = Number(b.slot);
    if (!Number.isInteger(i) || !slots[i]) fail(400, 'bad_slot');
    if (b.on === false) ctx.db.run('DELETE FROM event_signups WHERE event_id = ? AND slot = ? AND user_id = ?', e.id, i, u.id);
    else {
      ctx.db.tx(() => {
        const n = ctx.db.get('SELECT COUNT(*) AS n FROM event_signups WHERE event_id = ? AND slot = ?', e.id, i).n;
        if (n >= slots[i].need && !ctx.db.get('SELECT 1 AS x FROM event_signups WHERE event_id = ? AND slot = ? AND user_id = ?', e.id, i, u.id)) fail(409, 'slot_full');
        ctx.db.run('INSERT OR IGNORE INTO event_signups(event_id, slot, user_id) VALUES (?,?,?)', e.id, i, u.id);
      });
    }
    return { event: eventOut(ctx.db, e, u) };
  });
  r.get('/api/events/:id/ics', (ctx) => {
    const { e } = requireEvent(ctx);
    const body = icsCalendar(ctx.school?.name || 'Dyson Nestbox', [{ uid: `event-${e.id}`, title: e.title, body: e.body, place: e.place, start: e.starts_at, end: e.ends_at, allDay: !!e.all_day }], host());
    ctx.res.writeHead(200, { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="event-${e.id}.ics"`, 'Cache-Control': 'no-store' });
    ctx.res.end(body);
  });

  // ---- Parent meetings ---------------------------------------------------------------------
  // A teacher offers times for one class; each family books one time per teacher and child.
  // Families see only "free" or "yours", never who booked the other times.
  const slotOut = (db, s, u) => {
    const staff = isStaff(u);
    const teacher = db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.staff_id);
    const pupil = s.pupil_id ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.pupil_id) : null;
    const parent = s.booked_by ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.booked_by) : null;
    return {
      id: s.id, start: s.starts_at, minutes: s.minutes, startUtc: localToUtc(s.starts_at).toISOString(), place: s.place, classId: s.class_id, teacher: fullName(teacher), staffId: s.staff_id,
      free: !s.booked_by, mine: s.booked_by === u.id, pupilId: s.booked_by === u.id ? s.pupil_id : undefined, canManage: staff && (s.staff_id === u.id || u.role === 'admin'),
      bookedBy: staff || s.booked_by === u.id ? (parent ? fullName(parent) : null) : undefined,
      pupil: staff || s.booked_by === u.id ? (pupil ? pupilName(pupil) : null) : undefined,
    };
  };
  r.get('/api/meetings', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const ids = classIdsFor(ctx.db, u);
    const today = zoneDay();
    const rows = isStaff(u) && u.role !== 'admin'
      ? ctx.db.all(`SELECT * FROM meeting_slots WHERE school_id = ? AND (staff_id = ? OR class_id IN ${inList(ids)}) AND starts_at >= ? ORDER BY starts_at LIMIT 500`, u.school_id, u.id, ...ids, today)
      : ctx.db.all(`SELECT * FROM meeting_slots WHERE school_id = ? AND class_id IN ${inList(ids)} AND starts_at >= ? ORDER BY starts_at LIMIT 500`, u.school_id, ...ids, today);
    const classes = Object.fromEntries(ctx.db.all(`SELECT id, name FROM classes WHERE id IN ${inList(ids)}`, ...ids).map((c) => [c.id, c.name]));
    const kids = u.role === 'parent' ? childIds(ctx.db, u.id).map((id) => ({ id, classIds: pupilClassIds(ctx.db, id), name: pupilName(ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', id)) })) : [];
    return { slots: rows.map((s) => ({ ...slotOut(ctx.db, s, u), className: classes[s.class_id] || '' })), children: kids };
  });
  r.post('/api/meetings/slots', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId);
    if (!isLocal(b.date) || !isHm(b.from) || !isHm(b.to)) fail(400, 'missing_fields');
    const minutes = Math.max(5, Math.min(60, Math.round(Number(b.minutes) || 10)));
    const gap = Math.max(0, Math.min(30, Math.round(Number(b.gap) || 0)));
    const out = [];
    for (let at = `${b.date.slice(0, 10)}T${b.from}`; addMinutes(at, minutes) <= `${b.date.slice(0, 10)}T${b.to}` && out.length < 60; at = addMinutes(at, minutes + gap)) out.push(at);
    if (!out.length) fail(400, 'bad_dates');
    const place = String(b.place || '').slice(0, 200);
    ctx.db.tx(() => { for (const at of out) ctx.db.run('INSERT INTO meeting_slots(school_id, staff_id, class_id, starts_at, minutes, place) VALUES (?,?,?,?,?,?)', u.school_id, u.id, c.id, at, minutes, place); });
    if (b.notify !== false) for (const p of audience(ctx.db, u.school_id, c.id)) queue(ctx.db, u.school_id, p.id, 'meetings_open', { from: fullName(u), date: b.date.slice(0, 10) });
    app.audit(ctx, 'meeting_slots_added', `${out.length} in ${c.id}`);
    return { created: out.length };
  });
  const requireSlot = (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const s = ctx.db.get('SELECT * FROM meeting_slots WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!s || !(classIdsFor(ctx.db, u).includes(s.class_id) || s.staff_id === u.id || u.role === 'admin')) fail(404, 'not_found');
    return { u, s };
  };
  r.del('/api/meetings/slots/:id', (ctx) => {
    const { u, s } = requireSlot(ctx);
    if (!isStaff(u) || (s.staff_id !== u.id && u.role !== 'admin')) fail(403, 'forbidden');
    ctx.db.run('DELETE FROM meeting_slots WHERE id = ?', s.id);
    if (s.booked_by) queue(ctx.db, u.school_id, s.booked_by, 'meeting_cancelled', { date: when(s.starts_at), from: fullName(u) });
    return { ok: true };
  });
  r.post('/api/meetings/slots/:id/book', async (ctx) => {
    const { u, s } = requireSlot(ctx);
    if (u.role !== 'parent') fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const pupilId = Number(b.pupilId);
    if (!childIds(ctx.db, u.id).includes(pupilId) || !pupilClassIds(ctx.db, pupilId).includes(s.class_id)) fail(400, 'bad_pupil');
    if (s.starts_at < zoneDay()) fail(400, 'too_late');
    ctx.db.tx(() => {
      const again = ctx.db.get('SELECT id FROM meeting_slots WHERE staff_id = ? AND class_id = ? AND pupil_id = ? AND starts_at >= ? AND id != ?', s.staff_id, s.class_id, pupilId, zoneDay(), s.id);
      if (again) fail(409, 'already_booked');
      const r2 = ctx.db.run('UPDATE meeting_slots SET booked_by = ?, pupil_id = ?, booked_at = ? WHERE id = ? AND booked_by IS NULL', u.id, pupilId, new Date().toISOString(), s.id);
      if (!r2.changes) fail(409, 'slot_taken');
    });
    const pupil = ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', pupilId);
    queue(ctx.db, u.school_id, s.staff_id, 'meeting_booked', { from: fullName(u), pupil: pupilName(pupil), date: when(s.starts_at) });
    return { slot: slotOut(ctx.db, ctx.db.get('SELECT * FROM meeting_slots WHERE id = ?', s.id), u) };
  });
  r.post('/api/meetings/slots/:id/cancel', (ctx) => {
    const { u, s } = requireSlot(ctx);
    const staffSide = isStaff(u) && (s.staff_id === u.id || u.role === 'admin');
    if (s.booked_by !== u.id && !staffSide) fail(403, 'forbidden');
    if (!s.booked_by) return { ok: true };
    ctx.db.run('UPDATE meeting_slots SET booked_by = NULL, pupil_id = NULL, booked_at = NULL WHERE id = ?', s.id);
    if (staffSide && s.booked_by !== u.id) queue(ctx.db, u.school_id, s.booked_by, 'meeting_cancelled', { date: when(s.starts_at), from: fullName(u) });
    else queue(ctx.db, u.school_id, s.staff_id, 'meeting_cancelled', { date: when(s.starts_at), from: fullName(u) });
    return { ok: true };
  });

  // ---- Private calendar link -----------------------------------------------------------------
  // A secret address a phone's calendar app can subscribe to. Only a hash is stored; making a
  // new link stops the old one. It shows the events and booked meetings this person can see.
  r.get('/api/calendar/feed', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    const f = ctx.db.get('SELECT created_at, last_used FROM calendar_feeds WHERE user_id = ?', u.id);
    return { active: !!f, createdAt: f?.created_at || null, lastUsed: f?.last_used || null };
  });
  r.post('/api/calendar/feed', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    if (ctx.demo) fail(403, 'not_available_in_demo');
    const token = randomToken(24);
    ctx.db.tx(() => {
      ctx.db.run('DELETE FROM calendar_feeds WHERE user_id = ?', u.id);
      ctx.db.run('INSERT INTO calendar_feeds(user_id, token_hash) VALUES (?,?)', u.id, sha256(token));
    });
    app.audit(ctx, 'calendar_link_made', u.id);
    const base = String(app.cfg.baseUrl || '').replace(/\/$/, '');
    return { url: `${base}/cal/${token}.ics`, webcal: `${base.replace(/^https?:/, 'webcal:')}/cal/${token}.ics` };
  });
  r.del('/api/calendar/feed', (ctx) => {
    const u = requireUser(ctx, ['parent', ...STAFF]);
    ctx.db.run('DELETE FROM calendar_feeds WHERE user_id = ?', u.id);
    return { ok: true };
  });
  r.get('/cal/:file', (ctx) => {
    const token = String(ctx.params.file || '').replace(/\.ics$/, '');
    const f = /^[\w-]{20,}$/.test(token) ? ctx.db.get('SELECT * FROM calendar_feeds WHERE token_hash = ?', sha256(token)) : null;
    const u = f ? ctx.db.get("SELECT * FROM users WHERE id = ? AND status IN ('active','leaving')", f.user_id) : null;
    if (!u) { ctx.res.writeHead(404, { 'Content-Type': 'text/plain' }); ctx.res.end('Not found'); return; }
    ctx.db.run('UPDATE calendar_feeds SET last_used = ? WHERE id = ?', new Date().toISOString(), f.id);
    const school = ctx.db.get('SELECT name FROM schools WHERE id = ?', u.school_id);
    const events = eventsFor(ctx.db, u, zoneDay(-60), zoneDay(400)).map((e) => ({ uid: `event-${e.id}`, title: e.class_name ? `${e.title} (${e.class_name})` : e.title, body: e.body, place: e.place, start: e.starts_at, end: e.ends_at, allDay: !!e.all_day }));
    const meetings = ctx.db.all('SELECT * FROM meeting_slots WHERE (booked_by = ? OR (staff_id = ? AND booked_by IS NOT NULL)) AND starts_at >= ?', u.id, u.id, zoneDay(-30))
      .map((s) => {
        const teacher = ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.staff_id);
        const pupil = s.pupil_id ? ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.pupil_id) : null;
        return { uid: `meeting-${s.id}`, title: `🤝 ${fullName(teacher)}${pupil ? ' – ' + pupilName(pupil) : ''}`, place: s.place, start: s.starts_at, end: addMinutes(s.starts_at, s.minutes) };
      });
    ctx.res.writeHead(200, { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
    ctx.res.end(icsCalendar(school?.name || 'Dyson Nestbox', [...events, ...meetings], host()));
  });
}

/** Reminders the day before (run once a day from the job runner). */
export function calendarReminders(db) {
  const tomorrow = zoneDay(1);
  for (const e of db.all("SELECT * FROM events WHERE substr(starts_at, 1, 10) = ?", tomorrow)) {
    const ids = new Set([...db.all("SELECT user_id FROM event_replies WHERE event_id = ? AND answer IN ('yes','maybe')", e.id), ...db.all('SELECT user_id FROM event_signups WHERE event_id = ?', e.id)].map((x) => x.user_id));
    for (const id of ids) queue(db, e.school_id, id, 'event_reminder', { title: e.title, date: when(e.starts_at) });
  }
  for (const s of db.all('SELECT * FROM meeting_slots WHERE booked_by IS NOT NULL AND substr(starts_at, 1, 10) = ?', tomorrow)) {
    const teacher = db.get('SELECT first_name, last_name FROM users WHERE id = ?', s.staff_id);
    queue(db, s.school_id, s.booked_by, 'meeting_reminder', { date: when(s.starts_at), from: fullName(teacher) });
  }
}
