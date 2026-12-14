// Home learning: live lessons (1.29.0) – a class taught online, for example during a lockdown or on a snow day.
//
// HOW IT WORKS
//  - A teacher of the class starts a lesson now, or plans one for later (families are told, if the teacher wants).
//    The teacher who starts it is the HOST; another teacher of the class can take over (for example after a
//    lost connection on a different device).
//  - Pupils join from their own Dyson-Nestbox at home (their home sign-in card). Other staff of the class can join too.
//  - The picture and sound go in a STAR around the host's browser, never through this server:
//      pupil ──camera/mic──▶ host        (the host sees every pupil, small)
//      host ──presenter/sound──▶ pupil   (each pupil sees only whoever is presenting: the host, or one pupil
//                                         the host chooses – never the other pupils' homes)
//    So each pupil has exactly ONE connection (to the host) and the host has one per pupil. When a pupil presents,
//    the host's browser passes that pupil's picture on to the others. That is why everything is in the host's
//    hands: what the pupils see and hear is what the host's browser sends them.
//  - THIS SERVER only passes on the short set-up messages (in memory, never stored) and keeps the lesson's state:
//    who presents, who may speak, raised hands, locked or not, who was removed. Only the host may change it.
//  - Nothing is recorded. Kept on the server: the lesson (title, times, who ran it) and who joined when
//    (first join, last seen) – a register for the school – deleted 90 days after the lesson (lifecycle.js).
//
// DEBUGGING
//  - Set NESTBOX_DEBUG=live to log every set-up message and state change (server/debug.js).
//  - A pupil who "cannot connect": check MEETING_STUN/MEETING_TURN (the same servers as video meetings). Behind
//    strict home routers only TURN works; MEETING_RELAY_ONLY=families also hides pupils' IP addresses.
//  - "lesson_locked" / "removed" / "lesson_full" (409/403) are deliberate refusals, decided in `join()` below.
//  - Rooms live in memory: a server restart empties them; browsers say hello again and reconnect by themselves.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import crypto from 'node:crypto';
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, accessibleClass, pupilClassIds, childIds, fullName, pupilName, isStaff, STAFF } from '../perms.js';
import { queue } from '../notify.js';
import { localToUtc, zoneDay } from './calendar.js';
import { debug } from '../debug.js';

const MAX_PEOPLE = 40; // pupils and staff together; each costs the host one upload of the presenter's picture
const OPEN_EARLY_MS = 10 * 60000; // a planned lesson can be started (and families see it) 10 minutes early
const isLocal = (s) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(s || ''));
const isSid = (x) => /^[a-z0-9]{6,16}$/.test(String(x || ''));
const now = () => new Date().toISOString();
const log = (...a) => debug('live', ...a);

export function register(r, app) {
  const ice = app.cfg.meetingIce || { stun: [], turn: [], turnSecret: '' };
  // Live lessons need the same STUN/TURN servers as video meetings (deploy/setup-turn.sh).
  // 1.34.1: live lessons need a TURN relay, not only STUN. Without it each pupil's device connects straight to the
  // teacher's browser, which then sees the family's home internet address (weekly review, 14 December 2026).
  const networkReady = () => ice.turn.length > 0 && !!ice.turnSecret;
  const iceServers = (u) => {
    const out = [];
    if (ice.stun.length) out.push({ urls: ice.stun });
    if (ice.turn.length && ice.turnSecret) {
      // Time-limited TURN credentials (coturn "use-auth-secret"), valid for 3 hours, tied to nothing personal.
      const username = `${Math.floor(Date.now() / 1000) + 3 * 3600}:${crypto.randomBytes(9).toString('base64url')}` // 1.34.1: random, not the account number;
      out.push({ urls: ice.turn, username, credential: crypto.createHmac('sha1', ice.turnSecret).update(username).digest('base64') });
    }
    return out;
  };
  // Pupils count as "families" for MEETING_RELAY_ONLY: relaying hides their home IP address from the teacher's browser.
  const relayFor = (role) => !!(ice.turn.length && ice.turnSecret && (ice.relayOnly === 'all' || (ice.relayOnly === 'families' && role === 'pupil')));

  // ---- Who may do what ---------------------------------------------------------------------------------------
  const lessonOf = (db, id, schoolId) => db.get('SELECT * FROM live_lessons WHERE id = ? AND school_id = ?', Number(id), schoolId);
  const classOf = (db, l) => db.get('SELECT id, name FROM classes WHERE id = ?', l.class_id);
  /** 'host' (runs it), 'staff' (a teacher or helper of the class), 'pupil' (in the class), or null. */
  function roleIn(db, u, l) {
    if (u.role === 'pupil') return !u.is_sample && pupilClassIds(db, u.id).includes(l.class_id) ? 'pupil' : null;
    if (isStaff(u) && accessibleClass(db, u, l.class_id)) return l.teacher_id === u.id ? 'host' : 'staff';
    return null;
  }
  const opensAt = (l) => (l.starts_at ? localToUtc(l.starts_at).getTime() - OPEN_EARLY_MS : 0);
  const endsAt = (l) => (l.starts_at ? localToUtc(l.starts_at).getTime() : Date.parse(l.started_at || l.created_at)) + l.minutes * 60000;

  function lessonOut(db, l, u) {
    const t = db.get('SELECT first_name, last_name FROM users WHERE id = ?', l.teacher_id);
    const c = classOf(db, l);
    const out = {
      id: l.id, classId: l.class_id, className: c?.name || '', title: l.title, startsAt: l.starts_at, minutes: l.minutes,
      status: l.status, startedAt: l.started_at, endedAt: l.ended_at, teacher: t ? fullName(t) : '', mine: l.teacher_id === u.id,
      live: l.status === 'live', people: rooms.get(l.id)?.peers.size || 0,
    };
    if (isStaff(u)) out.joined = db.get('SELECT COUNT(*) AS n FROM live_attendance a JOIN users p ON p.id = a.user_id WHERE a.lesson_id = ? AND p.role = ?', l.id, 'pupil').n;
    return out;
  }

  // ---- Planning and running lessons (staff of the class) ----------------------------------------------------
  r.get('/api/live/class/:classId', (ctx) => {
    const u = requireStaff(ctx);
    const c = accessibleClass(ctx.db, u, ctx.params.classId);
    if (!c) fail(404, 'class_not_found');
    const since = new Date(Date.now() - 14 * 86400000).toISOString();
    const lessons = ctx.db.all("SELECT * FROM live_lessons WHERE class_id = ? AND (status IN ('planned','live') OR ended_at >= ?) ORDER BY CASE status WHEN 'live' THEN 0 WHEN 'planned' THEN 1 ELSE 2 END, COALESCE(starts_at, started_at) DESC LIMIT 60", c.id, since);
    return { className: c.name, network: networkReady(), maxPeople: MAX_PEOPLE, lessons: lessons.map((l) => lessonOut(ctx.db, l, u)) };
  });

  r.post('/api/live/class/:classId', async (ctx) => {
    const u = requireStaff(ctx);
    const c = accessibleClass(ctx.db, u, ctx.params.classId);
    if (!c) fail(404, 'class_not_found');
    if (!networkReady()) fail(409, 'live_network_missing');
    const b = await readJson(ctx.req);
    const title = String(b.title || '').trim().slice(0, 120);
    if (!title) fail(400, 'missing_fields');
    const minutes = Math.min(240, Math.max(10, Number(b.minutes) || 45));
    const startNow = !!b.now;
    if (!startNow && !isLocal(b.startsAt)) fail(400, 'bad_date');
    if (!startNow && localToUtc(b.startsAt).getTime() < Date.now() - 60000) fail(400, 'date_in_past');
    // One lesson running per class at a time, so pupils are never unsure which one to join.
    if (startNow && ctx.db.get("SELECT 1 AS x FROM live_lessons WHERE class_id = ? AND status = 'live'", c.id)) fail(409, 'live_already_running');
    const id = ctx.db.insert('INSERT INTO live_lessons(school_id, class_id, teacher_id, title, starts_at, minutes, status, started_at) VALUES (?,?,?,?,?,?,?,?)',
      u.school_id, c.id, u.id, title, startNow ? null : b.startsAt, minutes, startNow ? 'live' : 'planned', startNow ? now() : null);
    app.audit(ctx, startNow ? 'live_started' : 'live_planned', id);
    if (b.tellFamilies !== false) tellFamilies(ctx.db, u, c, startNow ? 'live_lesson' : 'live_planned', { title, date: startNow ? '' : String(b.startsAt).replace('T', ' ') });
    return { lesson: lessonOut(ctx.db, lessonOf(ctx.db, id, u.school_id), u) };
  });
  function tellFamilies(db, u, c, kind, extra) {
    const parents = db.all("SELECT DISTINCT l.parent_id FROM parent_links l JOIN class_pupils cp ON cp.pupil_id = l.pupil_id JOIN users p ON p.id = l.pupil_id WHERE cp.class_id = ? AND p.status = 'active' AND p.is_sample = 0", c.id);
    for (const p of parents) queue(db, u.school_id, p.parent_id, kind, { from: fullName(u), class: c.name, ...extra });
  }

  /** Staff of the class: start a planned lesson, take over as host, end it, or cancel a planned one. */
  const staffLesson = (ctx) => {
    const u = requireStaff(ctx);
    const l = lessonOf(ctx.db, ctx.params.id, u.school_id);
    if (!l || !accessibleClass(ctx.db, u, l.class_id)) fail(404, 'not_found');
    return { u, l };
  };
  r.post('/api/live/:id/start', (ctx) => {
    const { u, l } = staffLesson(ctx);
    if (l.status !== 'planned') fail(409, 'live_not_planned');
    if (Date.now() < opensAt(l)) fail(409, 'live_too_early');
    if (ctx.db.get("SELECT 1 AS x FROM live_lessons WHERE class_id = ? AND status = 'live'", l.class_id)) fail(409, 'live_already_running');
    ctx.db.run("UPDATE live_lessons SET status = 'live', started_at = ?, teacher_id = ? WHERE id = ?", now(), u.id, l.id);
    app.audit(ctx, 'live_started', l.id);
    return { ok: true };
  });
  r.post('/api/live/:id/take-over', (ctx) => {
    const { u, l } = staffLesson(ctx);
    if (l.status !== 'live') fail(409, 'live_not_running');
    if (l.teacher_id === u.id) return { ok: true };
    ctx.db.run('UPDATE live_lessons SET teacher_id = ? WHERE id = ?', u.id, l.id);
    const r0 = rooms.get(l.id);
    if (r0) {
      // The old host's browser is told it is no longer the host; everyone reconnects to the new host.
      for (const [sid, p] of r0.peers) if (p.role === 'host') { p.role = 'staff'; push(r0, { to: sid, kind: 'cmd', data: { cmd: 'not_host' } }); }
      r0.hostUid = u.id; r0.hostSid = null; r0.presenter = null; r0.speakers.clear();
      pushState(r0);
    }
    app.audit(ctx, 'live_taken_over', l.id);
    return { ok: true };
  });
  r.post('/api/live/:id/end', (ctx) => {
    const { l } = staffLesson(ctx);
    if (l.status === 'ended' || l.status === 'cancelled') return { ok: true };
    ctx.db.run("UPDATE live_lessons SET status = ?, ended_at = ? WHERE id = ?", l.status === 'live' ? 'ended' : 'cancelled', now(), l.id);
    endRoom(l.id);
    app.audit(ctx, l.status === 'live' ? 'live_ended' : 'live_cancelled', l.id);
    return { ok: true };
  });
  // Who joined (the register): pupils of the class, joined or not, with their first and last time in the lesson.
  r.get('/api/live/:id/register', (ctx) => {
    const { l } = staffLesson(ctx);
    const pupils = ctx.db.all("SELECT u.id, u.first_name, u.last_name FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name", l.class_id);
    const att = new Map(ctx.db.all('SELECT * FROM live_attendance WHERE lesson_id = ?', l.id).map((a) => [a.user_id, a]));
    return {
      title: l.title, startedAt: l.started_at, endedAt: l.ended_at,
      pupils: pupils.map((p) => ({ id: p.id, name: pupilName(p), joined: att.get(p.id)?.first_joined || null, lastSeen: att.get(p.id)?.last_seen || null })),
    };
  });

  // ---- Lessons for pupils and families ------------------------------------------------------------------------
  // Pupils: running lessons of their classes, and today's planned ones. Parents: the same for each child.
  r.get('/api/live/mine', (ctx) => {
    const u = requireUser(ctx, ['pupil', 'parent', ...STAFF]);
    let classIds;
    if (u.role === 'pupil') classIds = u.is_sample ? [] : pupilClassIds(ctx.db, u.id);
    else if (u.role === 'parent') classIds = [...new Set(childIds(ctx.db, u.id).flatMap((k) => pupilClassIds(ctx.db, k)))];
    else return { lessons: [] };
    if (!classIds.length) return { lessons: [] };
    const today = zoneDay();
    const rows = ctx.db.all(`SELECT * FROM live_lessons WHERE class_id IN (${classIds.map(() => '?').join(',')}) AND (status = 'live' OR (status = 'planned' AND starts_at >= ? AND starts_at < ?)) ORDER BY status DESC, starts_at`, ...classIds, today, today + 'T99');
    return { lessons: rows.filter((l) => l.status === 'live' || Date.now() < endsAt(l)).map((l) => lessonOut(ctx.db, l, u)) };
  });

  // ---- The lesson itself: joining and the set-up messages, in memory only -------------------------------------
  // Each browser visit has a session id (sid). Pupils and staff only ever talk to the host's sid; the host talks to
  // everyone. The server adds who is speaking (name, role) – never taken from the browser.
  const rooms = new Map(); // lessonId -> room
  function room(l) {
    let r0 = rooms.get(l.id);
    if (!r0) {
      r0 = {
        id: l.id, seq: 0, msgs: [], waiters: new Set(), peers: new Map(), // sid -> { uid, name, role, seen, hand }
        hostUid: l.teacher_id, hostSid: null, presenter: null, speakers: new Set(), locked: false, removed: new Set(), // removed: user ids
      };
      rooms.set(l.id, r0);
    }
    return r0;
  }
  function push(r0, m) {
    r0.msgs.push({ n: ++r0.seq, from: '', ...m });
    if (r0.msgs.length > 2000) r0.msgs.splice(0, r0.msgs.length - 2000);
    for (const w of r0.waiters) w();
  }
  /** What everyone may know (no names of other pupils), and the full list for the host. */
  function pushState(r0) {
    const pr = r0.presenter && r0.peers.get(r0.presenter);
    push(r0, { to: 'all', kind: 'state', data: {
      host: r0.hostSid, presenter: pr ? { sid: r0.presenter, name: pr.name, role: pr.role } : null,
      speakers: [...r0.speakers], hands: [...r0.peers].filter(([, p]) => p.hand).map(([sid]) => sid), locked: r0.locked, people: r0.peers.size,
    } });
    if (r0.hostSid) push(r0, { to: r0.hostSid, kind: 'roster', data: { people: [...r0.peers].filter(([sid]) => sid !== r0.hostSid).map(([sid, p]) => ({ sid, uid: p.uid, name: p.name, role: p.role, hand: !!p.hand, since: p.since })), removed: [...r0.removed] } });
    log('state', r0.id, { presenter: r0.presenter, speakers: r0.speakers.size, people: r0.peers.size, locked: r0.locked });
  }
  function leave(r0, sid) {
    const p = r0.peers.get(sid);
    if (!p) return;
    r0.peers.delete(sid);
    r0.speakers.delete(sid);
    if (r0.presenter === sid) r0.presenter = null;
    if (r0.hostSid === sid) r0.hostSid = null;
    push(r0, { to: 'all', from: sid, kind: 'bye', data: { sid } });
    pushState(r0);
  }
  function endRoom(id) {
    const r0 = rooms.get(id);
    if (!r0) return;
    push(r0, { to: 'all', kind: 'end', data: null });
    setTimeout(() => rooms.delete(id), 30000).unref?.();
  }
  const sweep = setInterval(() => {
    const t = Date.now();
    for (const r0 of rooms.values()) for (const [sid, p] of r0.peers) if (t - p.seen > 45000) leave(r0, sid);
  }, 15000);
  sweep.unref?.();
  /** For the server status page (server/monitor.js). */
  app.liveStats = () => ({ lessons: [...rooms.values()].filter((r0) => r0.peers.size).length, people: [...rooms.values()].reduce((n, r0) => n + r0.peers.size, 0) });

  const requireLesson = (ctx) => {
    const u = requireUser(ctx, ['pupil', ...STAFF]);
    const l = lessonOf(ctx.db, ctx.params.id, u.school_id);
    const role = l && roleIn(ctx.db, u, l);
    if (!role) fail(404, 'not_found');
    return { u, l, role };
  };

  r.get('/api/live/:id', (ctx) => {
    const { u, l, role } = requireLesson(ctx);
    const out = { ...lessonOut(ctx.db, l, u), role, me: fullName(u), iceServers: iceServers(u), iceTransportPolicy: relayFor(role === 'host' ? 'staff' : role) ? 'relay' : 'all', maxPeople: MAX_PEOPLE, network: networkReady() };
    if (role !== 'pupil') out.pupilsInClass = ctx.db.get("SELECT COUNT(*) AS n FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0", l.class_id).n;
    return out;
  });

  function join(ctx, r0, u, role, sid) {
    // Refusals, in order: removed by the host, the lesson is locked (only for pupils who have not been in it yet), full.
    if (role === 'pupil' && r0.removed.has(u.id)) fail(403, 'live_removed');
    const been = ctx.db.get('SELECT 1 AS x FROM live_attendance WHERE lesson_id = ? AND user_id = ?', r0.id, u.id);
    if (role === 'pupil' && r0.locked && !been) fail(403, 'live_locked');
    for (const [x, p] of r0.peers) if (p.uid === u.id && x !== sid) leave(r0, x); // the same person again (a reloaded page)
    if (r0.peers.size >= MAX_PEOPLE) fail(409, 'live_full');
    const t = now();
    r0.peers.set(sid, { uid: u.id, name: role === 'pupil' ? pupilName(u) : fullName(u), role, seen: Date.now(), since: t, hand: false });
    if (role === 'host') r0.hostSid = sid;
    if (role === 'pupil') ctx.db.run('INSERT INTO live_attendance(lesson_id, user_id, first_joined, last_seen) VALUES (?,?,?,?) ON CONFLICT(lesson_id, user_id) DO UPDATE SET last_seen = excluded.last_seen', r0.id, u.id, t, t);
    log('join', r0.id, role, sid);
  }

  r.post('/api/live/:id/signal', async (ctx) => {
    const { u, l, role } = requireLesson(ctx);
    if (l.status !== 'live') fail(409, 'live_not_running');
    if (!app.limiter.hit('live:' + u.id, 3000, 10 * 60000)) fail(429, 'too_many_requests');
    const b = await readJson(ctx.req);
    const kind = String(b.kind || ''), sid = String(b.sid || '');
    if (!['hello', 'offer', 'answer', 'ice', 'bye'].includes(kind) || !isSid(sid)) fail(400, 'bad_request');
    const data = b.data && typeof b.data === 'object' ? b.data : {};
    if (JSON.stringify(data).length > 30000) fail(413, 'too_large');
    const r0 = room(l);
    if (kind === 'bye') { leave(r0, sid); return { ok: true }; }
    if (kind === 'hello') {
      if (!r0.peers.has(sid)) { join(ctx, r0, u, role, sid); pushState(r0); }
      r0.peers.get(sid).seen = Date.now();
      // The host greets everyone (they answer, and the host makes an offer to each); everyone else greets the host.
      if (role === 'host') push(r0, { to: 'all', from: sid, kind: 'hello', data: { sid, role } });
      else if (r0.hostSid) push(r0, { to: r0.hostSid, from: sid, kind: 'hello', data: { sid, role, name: r0.peers.get(sid).name } });
      return { ok: true };
    }
    const me = r0.peers.get(sid);
    if (!me || me.uid !== u.id) fail(409, 'not_joined');
    me.seen = Date.now();
    // A star: only the host may address someone else; everyone else may only address the host.
    const to = String(data.to || '');
    if (!r0.peers.has(to)) return { ok: true }; // that person has left
    if (me.role !== 'host' && to !== r0.hostSid) fail(403, 'forbidden');
    push(r0, { to, from: sid, kind, data: { sid, sdp: data.sdp, c: data.c, role: me.role, name: me.role === 'host' ? undefined : me.name } });
    return { ok: true };
  });

  // Long poll: waits up to 20 seconds for messages for this browser. since=-1: only what comes from now on.
  r.get('/api/live/:id/signal', async (ctx) => {
    const { u, l } = requireLesson(ctx);
    if (l.status === 'ended' || l.status === 'cancelled') return { msgs: [{ n: 0, kind: 'end', data: null }], n: 0, ended: true };
    const sid = String(ctx.query.sid || '');
    const r0 = room(l);
    const since = Number(ctx.query.since);
    if (!(since >= 0)) return { msgs: [], n: r0.seq };
    const me = r0.peers.get(sid);
    if (me && me.uid === u.id) {
      me.seen = Date.now();
      if (me.role === 'pupil' && Date.now() - (me.lastWrite || 0) > 60000) { me.lastWrite = Date.now(); ctx.db.run('UPDATE live_attendance SET last_seen = ? WHERE lesson_id = ? AND user_id = ?', now(), l.id, u.id); }
    }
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

  // ---- The host's controls: all control is with the teacher ---------------------------------------------------
  r.post('/api/live/:id/control', async (ctx) => {
    const { u, l, role } = requireLesson(ctx);
    if (role !== 'host') fail(403, 'live_not_host');
    if (l.status !== 'live') fail(409, 'live_not_running');
    const b = await readJson(ctx.req);
    const r0 = room(l);
    const action = String(b.action || ''), sid = String(b.sid || '');
    const target = r0.peers.get(sid);
    const needTarget = () => { if (!target || sid === r0.hostSid) fail(400, 'bad_request'); };
    switch (action) {
      case 'present': // sid = a pupil or colleague; no sid = the host presents
        if (sid) needTarget();
        r0.presenter = sid || null;
        if (sid) r0.speakers.add(sid); // whoever presents may speak
        break;
      case 'speak': needTarget(); if (b.on) r0.speakers.add(sid); else { r0.speakers.delete(sid); push(r0, { to: sid, kind: 'cmd', data: { cmd: 'mute' } }); } break;
      case 'mute_all': for (const x of r0.speakers) if (x !== r0.presenter) push(r0, { to: x, kind: 'cmd', data: { cmd: 'mute' } }); r0.speakers = new Set(r0.presenter ? [r0.presenter] : []); break;
      case 'camera_off': needTarget(); push(r0, { to: sid, kind: 'cmd', data: { cmd: 'camera_off' } }); break;
      case 'ask_camera': needTarget(); push(r0, { to: sid, kind: 'cmd', data: { cmd: 'ask_camera' } }); break;
      case 'lower_hand': needTarget(); target.hand = false; break;
      case 'lower_all': for (const p of r0.peers.values()) p.hand = false; break;
      case 'lock': r0.locked = !!b.on; break;
      case 'remove': // out of this lesson; they cannot come back unless the host lets them
        needTarget();
        if (target.role === 'pupil') r0.removed.add(target.uid);
        push(r0, { to: sid, kind: 'cmd', data: { cmd: 'removed' } });
        leave(r0, sid);
        app.audit(ctx, 'live_removed', `${l.id}:${target.uid}`);
        break;
      case 'let_back': r0.removed.delete(Number(b.uid)); break;
      default: fail(400, 'bad_request');
    }
    pushState(r0);
    return { ok: true };
  });
  // Pupils (and colleagues) raise or lower their hand.
  r.post('/api/live/:id/hand', async (ctx) => {
    const { l } = requireLesson(ctx);
    const b = await readJson(ctx.req);
    const r0 = rooms.get(l.id);
    const me = r0?.peers.get(String(b.sid || ''));
    if (!me || me.uid !== ctx.user.id) fail(409, 'not_joined');
    me.hand = !!b.up;
    pushState(r0);
    return { ok: true };
  });

  // Planned lessons that were never started are closed a day later; lessons left running end after their time + 1 hour.
  app.liveHousekeeping = (db) => {
    const t = Date.now();
    for (const l of db.all("SELECT * FROM live_lessons WHERE status IN ('planned','live')")) {
      if (l.status === 'planned' && t > endsAt(l) + 24 * 3600000) db.run("UPDATE live_lessons SET status = 'cancelled', ended_at = ? WHERE id = ?", now(), l.id);
      if (l.status === 'live' && t > endsAt(l) + 3600000 && !rooms.get(l.id)?.peers.size) { db.run("UPDATE live_lessons SET status = 'ended', ended_at = ? WHERE id = ?", now(), l.id); endRoom(l.id); }
    }
  };
}

