// Cover teachers and moving classes up (1.24.0).
//
// Cover: an admin, or a class's own teacher, gives another member of staff the class for some days (a supply
// teacher for a week, a colleague for a day). On the first day the cover teacher gets a place in the class, after
// the last day the place goes by itself. If the admin asked for it, the account is then paused until the next cover.
// Everything is checked each minute (jobs) and, at the latest, when someone signs in – nobody has to remember.
//
// Moving up: once a year, the admin moves every class on in one step – Class 2 becomes Class 3 with its new teacher;
// children who stay down a year, go to another class or leave can be picked one by one first. Last year's classes are
// kept (archived, with the year in their name), so nothing of last year is shown to the new teacher by mistake.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireStaff, requireAdmin, STAFF, fullName, pupilName } from '../perms.js';
import { randomToken } from '../security.js';
import { startLeaving } from '../lifecycle.js';
import { zoneDay } from './calendar.js';
import { queue } from '../notify.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 120;
const dayPlus = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);

/** Pauses a cover teacher's account if nothing else needs it: no class of their own, no other cover now or later. */
function maybePause(db, userId, today) {
  const u = db.get('SELECT * FROM users WHERE id = ?', userId);
  if (!u || !['teacher', 'support', 'specialist'].includes(u.role) || u.all_classes || u.is_librarian) return false;
  if (db.get('SELECT 1 AS x FROM class_staff WHERE user_id = ? AND cover_id IS NULL', userId)) return false;
  if (db.get('SELECT 1 AS x FROM class_cover WHERE user_id = ? AND ended_at IS NULL AND ends_on >= ?', userId, today)) return false;
  if (db.get('SELECT 1 AS x FROM parent_links WHERE parent_id = ?', userId)) return false; // also a parent here
  db.run('UPDATE users SET paused = 1 WHERE id = ?', userId);
  db.run('DELETE FROM sessions WHERE user_id = ?', userId);
  return true;
}

/** Puts cover teachers into their classes on the first day and takes them out after the last. Safe to run often. */
export function syncCover(db, today = zoneDay()) {
  let changed = 0;
  db.tx(() => {
    for (const c of db.all("SELECT c.* FROM class_cover c JOIN users u ON u.id = c.user_id WHERE c.ended_at IS NULL AND c.starts_on <= ? AND c.ends_on >= ? AND u.status IN ('active','invited') AND u.paused = 0", today, today)) {
      changed += Number(db.run('INSERT OR IGNORE INTO class_staff(class_id, user_id, cover_id) VALUES (?,?,?)', c.class_id, c.user_id, c.id).changes);
    }
    changed += Number(db.run(`DELETE FROM class_staff WHERE cover_id IS NOT NULL AND cover_id NOT IN
      (SELECT id FROM class_cover WHERE ended_at IS NULL AND starts_on <= ? AND ends_on >= ?)`, today, today).changes);
    for (const c of db.all('SELECT * FROM class_cover WHERE ended_at IS NULL AND ends_on < ?', today)) {
      db.run('UPDATE class_cover SET ended_at = ? WHERE id = ?', new Date().toISOString(), c.id);
      if (c.pause_after) maybePause(db, c.user_id, today);
      changed++;
    }
    // Ended covers are forgotten after 90 days.
    db.run('DELETE FROM class_cover WHERE ended_at IS NOT NULL AND ends_on < ?', dayPlus(today, -90));
  });
  return changed;
}

/** "Class 2" → "Class 3", "P2a" → "P3a", "Year 6" → "Year 7"; null if there is no number. */
export function nextName(name) {
  const m = String(name || '').match(/^(.*?)(\d+)(?!.*\d)(.*)$/);
  return m ? `${m[1]}${Number(m[2]) + 1}${m[3]}` : null;
}

export function register(r, app) {
  let lastSync = 0;
  app.syncCover = (force = false) => {
    if (!force && Date.now() - lastSync < 30000) return;
    lastSync = Date.now();
    try { syncCover(app.db); } catch (e) { console.error('cover', e); }
  };

  /** Classes this person may give cover for: all for an admin; a teacher's own classes (not ones they cover). */
  const grantable = (db, u) => (u.role === 'admin'
    ? db.all('SELECT id, name FROM classes WHERE school_id = ? AND archived = 0 ORDER BY name', u.school_id)
    : u.role === 'teacher'
      ? db.all('SELECT c.id, c.name FROM classes c JOIN class_staff s ON s.class_id = c.id WHERE s.user_id = ? AND s.cover_id IS NULL AND c.archived = 0 ORDER BY c.name', u.id)
      : []);
  const coverOut = (db, c, u, today, mine) => {
    const cls = db.get('SELECT id, name FROM classes WHERE id = ?', c.class_id);
    const who = db.get('SELECT id, first_name, last_name, role, status, paused FROM users WHERE id = ?', c.user_id);
    const by = c.granted_by ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', c.granted_by) : null;
    return {
      id: c.id, class: cls, user: who && { id: who.id, name: fullName(who), role: who.role, invited: who.status === 'invited', paused: !!who.paused },
      startsOn: c.starts_on, endsOn: c.ends_on, note: c.note, pauseAfter: !!c.pause_after, grantedBy: by ? fullName(by) : '',
      state: c.ended_at ? 'ended' : c.starts_on > today ? 'upcoming' : 'active', canEdit: mine.has(c.class_id) && !c.ended_at,
    };
  };

  r.get('/api/cover', (ctx) => {
    const u = requireStaff(ctx);
    app.syncCover(true);
    const today = zoneDay();
    const mine = new Set(grantable(ctx.db, u).map((c) => c.id));
    const rows = ctx.db.all('SELECT * FROM class_cover WHERE school_id = ? AND (ended_at IS NULL OR ends_on >= ?) ORDER BY starts_on, id', u.school_id, dayPlus(today, -30))
      .filter((c) => mine.has(c.class_id) || c.user_id === u.id);
    return {
      today, classes: grantable(ctx.db, u), canPause: u.role === 'admin', maxDays: MAX_DAYS,
      covers: rows.map((c) => coverOut(ctx.db, c, u, today, mine)),
      mine: rows.filter((c) => c.user_id === u.id && !c.ended_at).map((c) => coverOut(ctx.db, c, u, today, mine)),
    };
  });
  /** Staff who could cover (names only), for the list to choose from. */
  r.get('/api/cover/staff', (ctx) => {
    const u = requireStaff(ctx);
    if (!grantable(ctx.db, u).length) fail(403, 'forbidden');
    return {
      staff: ctx.db.all(`SELECT id, first_name, last_name, role, status, paused FROM users WHERE school_id = ? AND role IN ('teacher','support','specialist')
        AND status IN ('active','invited') AND is_sample = 0 ORDER BY first_name, last_name`, u.school_id)
        .map((s) => ({ id: s.id, name: fullName(s), role: s.role, invited: s.status === 'invited', paused: !!s.paused })),
    };
  });
  const clean = (b, old) => {
    const startsOn = String(b.startsOn ?? old?.starts_on ?? '');
    const endsOn = String(b.endsOn ?? old?.ends_on ?? '');
    if (!DAY.test(startsOn) || !DAY.test(endsOn)) fail(400, 'bad_date');
    if (endsOn < startsOn) fail(400, 'ends_before_start');
    if (daysBetween(startsOn, endsOn) > MAX_DAYS) fail(400, 'cover_too_long', { max: MAX_DAYS });
    if (endsOn < zoneDay()) fail(400, 'in_the_past');
    return { startsOn, endsOn, note: String(b.note ?? old?.note ?? '').trim().slice(0, 300) };
  };
  r.post('/api/cover', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const mine = new Set(grantable(ctx.db, u).map((c) => c.id));
    const classIds = [...new Set((Array.isArray(b.classIds) ? b.classIds : [b.classId]).map(Number))].filter(Boolean);
    if (!classIds.length || classIds.some((id) => !mine.has(id))) fail(404, 'class_not_found');
    const who = ctx.db.get("SELECT * FROM users WHERE id = ? AND school_id = ? AND role IN ('teacher','support','specialist') AND status IN ('active','invited') AND is_sample = 0", Number(b.userId), u.school_id);
    if (!who) fail(404, 'user_not_found');
    const d = clean(b);
    const pause = u.role === 'admin' && !!b.pauseAfter;
    const ids = [];
    ctx.db.tx(() => {
      for (const cid of classIds) {
        if (ctx.db.get('SELECT 1 AS x FROM class_staff WHERE class_id = ? AND user_id = ? AND cover_id IS NULL', cid, who.id)) continue; // already in the class
        ids.push(ctx.db.insert('INSERT INTO class_cover(school_id, class_id, user_id, starts_on, ends_on, note, pause_after, granted_by) VALUES (?,?,?,?,?,?,?,?)',
          u.school_id, cid, who.id, d.startsOn, d.endsOn, d.note, pause ? 1 : 0, u.id));
      }
      if (who.paused) ctx.db.run('UPDATE users SET paused = 0 WHERE id = ?', who.id); // a new cover opens the account again
    });
    app.syncCover(true);
    app.audit(ctx, 'cover_given', `${who.id} ${classIds.join(',')} ${d.startsOn}..${d.endsOn}`);
    // 1.25.0: when a class teacher (not an admin) gives cover, the school's admins are told by e-mail
    if (u.role !== 'admin' && ids.length && !ctx.demo) {
      const names = ctx.db.all(`SELECT name FROM classes WHERE id IN (${classIds.map(() => '?').join(',')})`, ...classIds).map((c) => c.name).join(', ');
      for (const a of ctx.db.all("SELECT id FROM users WHERE school_id = ? AND role = 'admin' AND status = 'active' AND is_sample = 0", u.school_id)) {
        queue(ctx.db, u.school_id, a.id, 'cover_given', { teacher: fullName(u), who: fullName(who), class: names, from: d.startsOn, to: d.endsOn });
      }
    }
    return { ok: true, ids, invited: who.status === 'invited' };
  });
  const own = (ctx) => {
    const u = requireStaff(ctx);
    const c = ctx.db.get('SELECT * FROM class_cover WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!c || !grantable(ctx.db, u).some((x) => x.id === c.class_id)) fail(404, 'not_found');
    if (c.ended_at) fail(400, 'cover_ended');
    return { u, c };
  };
  r.put('/api/cover/:id', async (ctx) => {
    const { u, c } = own(ctx);
    const b = await readJson(ctx.req);
    const d = clean(b, c);
    ctx.db.run('UPDATE class_cover SET starts_on = ?, ends_on = ?, note = ?, pause_after = ? WHERE id = ?', d.startsOn, d.endsOn, d.note,
      u.role === 'admin' && b.pauseAfter !== undefined ? (b.pauseAfter ? 1 : 0) : c.pause_after, c.id);
    app.syncCover(true);
    app.audit(ctx, 'cover_changed', `${c.id} ${d.startsOn}..${d.endsOn}`);
    return { ok: true };
  });
  /** End a cover now (or call off one that has not started). */
  r.post('/api/cover/:id/end', (ctx) => {
    const { c } = own(ctx);
    const today = zoneDay();
    if (c.starts_on > today) ctx.db.run('DELETE FROM class_cover WHERE id = ?', c.id);
    else ctx.db.run('UPDATE class_cover SET ends_on = ?, ended_at = ? WHERE id = ?', dayPlus(today, -1), new Date().toISOString(), c.id);
    ctx.db.run('DELETE FROM class_staff WHERE cover_id = ?', c.id);
    if (c.pause_after) maybePause(ctx.db, c.user_id, today);
    app.audit(ctx, 'cover_ended', c.id);
    return { ok: true };
  });
  /** Open a paused account again without a new cover (admin). */
  r.post('/api/cover/resume/:userId', (ctx) => {
    const u = requireAdmin(ctx);
    const r2 = ctx.db.run('UPDATE users SET paused = 0 WHERE id = ? AND school_id = ?', Number(ctx.params.userId), u.school_id);
    if (!Number(r2.changes)) fail(404, 'user_not_found');
    app.audit(ctx, 'account_resumed', ctx.params.userId);
    return { ok: true };
  });

  // ---- Moving classes up ----------------------------------------------------------------------------------------------
  r.get('/api/admin/move-up', (ctx) => {
    const u = requireAdmin(ctx);
    const y = new Date().getFullYear();
    const label = `${y - 1}–${String(y).slice(2)}`; // the school year being closed (the admin can change it)
    return {
      label,
      classes: ctx.db.all('SELECT * FROM classes WHERE school_id = ? AND archived = 0 ORDER BY year_group, name', u.school_id).map((c) => ({
        id: c.id, name: c.name, yearGroup: c.year_group, fromRoster: !!c.ext_id,
        suggestName: nextName(c.name) || c.name, suggestYear: nextName(c.year_group) || c.year_group,
        staff: ctx.db.all('SELECT u.id, u.first_name, u.last_name FROM class_staff s JOIN users u ON u.id = s.user_id WHERE s.class_id = ? AND s.cover_id IS NULL', c.id).map((s) => ({ id: s.id, name: fullName(s) })),
        pupils: ctx.db.all("SELECT u.id, u.first_name, u.last_name FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", c.id)
          .map((p) => ({ id: p.id, name: pupilName(p) })),
      })),
      staff: ctx.db.all(`SELECT id, first_name, last_name FROM users WHERE school_id = ? AND role IN (${STAFF.map(() => '?').join(',')}) AND status IN ('active','invited') AND is_sample = 0 ORDER BY first_name`, u.school_id, ...STAFF)
        .map((s) => ({ id: s.id, name: fullName(s) })),
    };
  });

  /**
   * plan: [{ classId, how: 'new' | 'rename' | 'leave' | 'none', name, yearGroup, staffIds, pupils: { [id]: 'go' | 'stay' | 'leave' | 'with:<classId>' } }]
   *   new    – the children go to a new class (name, year group, teachers); last year's class is archived
   *   rename – the same class goes on under a new name (its posts, lists and settings stay with it)
   *   leave  – the children leave the school (year end packs for their families); the class is archived
   *   none   – nothing changes
   * A child marked "with:<classId>" goes wherever the children of that class go (for example, staying down a year).
   */
  r.post('/api/admin/move-up', async (ctx) => {
    const u = requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const label = String(b.label || '').trim().slice(0, 20);
    const plan = Array.isArray(b.plan) ? b.plan : [];
    const classes = new Map(ctx.db.all('SELECT * FROM classes WHERE school_id = ? AND archived = 0', u.school_id).map((c) => [c.id, c]));
    const steps = [];
    for (const p of plan) {
      const c = classes.get(Number(p.classId));
      if (!c) fail(400, 'class_not_found', { classId: p.classId });
      const how = ['new', 'rename', 'leave', 'none'].includes(p.how) ? p.how : 'none';
      const name = String(p.name || '').trim().slice(0, 80);
      if ((how === 'new' || how === 'rename') && !name) fail(400, 'name_needed', { classId: c.id });
      const staffIds = [...new Set((Array.isArray(p.staffIds) ? p.staffIds : []).map(Number))]
        .filter((id) => ctx.db.get(`SELECT 1 AS x FROM users WHERE id = ? AND school_id = ? AND role IN (${STAFF.map(() => '?').join(',')})`, id, u.school_id, ...STAFF));
      steps.push({ c, how, name, yearGroup: String(p.yearGroup ?? c.year_group ?? '').slice(0, 20), staffIds, keepStaff: !Array.isArray(p.staffIds), pupils: p.pupils && typeof p.pupils === 'object' ? p.pupils : {} });
    }
    if (new Set(steps.map((s) => s.c.id)).size !== steps.length) fail(400, 'class_twice');
    const byClass = new Map(steps.map((s) => [s.c.id, s]));

    // Where each child goes.
    const moves = []; // { pupil, from, to: step | 'stay' | 'leave' }
    for (const s of steps) {
      for (const pr of ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0", s.c.id)) {
        const d = String(s.pupils[pr.id] || 'go');
        let to = d === 'stay' || d === 'leave' ? d : (d.startsWith('with:') && byClass.get(Number(d.slice(5)))) || s;
        if (typeof to === 'object') {
          if (to.how === 'leave') to = 'leave';
          else if (to === s && (to.how === 'none' || to.how === 'rename')) to = 'stay';
        }
        moves.push({ pupil: pr, from: s, to });
      }
    }
    const summary = {
      newClasses: steps.filter((s) => s.how === 'new').map((s) => ({ from: s.c.name, to: s.name, pupils: moves.filter((m) => m.to === s).length })),
      renamed: steps.filter((s) => s.how === 'rename').map((s) => ({ from: s.c.name, to: s.name, pupils: moves.filter((m) => m.to === s || (m.from === s && m.to === 'stay')).length })),
      archived: steps.filter((s) => (s.how === 'new' || s.how === 'leave') && !moves.some((m) => m.from === s && m.to === 'stay')).map((s) => s.c.name),
      leaving: moves.filter((m) => m.to === 'leave').length,
      staying: moves.filter((m) => m.to === 'stay' && (m.from.how === 'new' || m.from.how === 'leave')).map((m) => pupilName(m.pupil)),
      moved: moves.filter((m) => typeof m.to === 'object').length,
    };
    if (b.dryRun) return { dryRun: true, summary };

    const newIds = new Map();
    const leavers = [];
    ctx.db.tx(() => {
      // 1. New classes (and renamed ones), with their teachers and last year's phonics sets.
      for (const s of steps) {
        if (s.how === 'new') {
          const id = ctx.db.insert('INSERT INTO classes(school_id, name, year_group, qr_token, sign_in_mode, approval_required) VALUES (?,?,?,?,?,?)',
            u.school_id, s.name, s.yearGroup, randomToken(16), s.c.sign_in_mode, s.c.approval_required);
          newIds.set(s, id);
          const staff = s.keepStaff ? ctx.db.all('SELECT user_id AS id FROM class_staff WHERE class_id = ? AND cover_id IS NULL', s.c.id).map((x) => x.id) : s.staffIds;
          for (const sid of staff) ctx.db.run('INSERT OR IGNORE INTO class_staff(class_id, user_id) VALUES (?,?)', id, sid);
          for (const ph of ctx.db.all('SELECT lang, set_index FROM phon_classes WHERE class_id = ?', s.c.id)) ctx.db.run('INSERT OR IGNORE INTO phon_classes(class_id, lang, set_index) VALUES (?,?,?)', id, ph.lang, ph.set_index);
        } else if (s.how === 'rename') {
          newIds.set(s, s.c.id);
          ctx.db.run('UPDATE classes SET name = ?, year_group = ?, qr_token = ? WHERE id = ?', s.name, s.yearGroup, randomToken(16), s.c.id); // last year's QR posters stop working
          if (!s.keepStaff) {
            ctx.db.run('DELETE FROM class_staff WHERE class_id = ? AND cover_id IS NULL', s.c.id);
            for (const sid of s.staffIds) ctx.db.run('INSERT OR IGNORE INTO class_staff(class_id, user_id) VALUES (?,?)', s.c.id, sid);
          }
          ctx.db.run('DELETE FROM class_cover WHERE class_id = ? AND ended_at IS NULL', s.c.id); // covers were for last year's class
          ctx.db.run('DELETE FROM class_staff WHERE class_id = ? AND cover_id IS NOT NULL', s.c.id);
        } else if (s.how === 'none') newIds.set(s, s.c.id);
      }
      // 2. The children.
      for (const m of moves) {
        if (m.to === 'stay') continue;
        if (m.to === 'leave') { leavers.push(m.pupil); continue; }
        const to = newIds.get(m.to);
        if (to === m.from.c.id) continue;
        ctx.db.run('DELETE FROM class_pupils WHERE class_id = ? AND pupil_id = ?', m.from.c.id, m.pupil.id);
        ctx.db.run('INSERT OR IGNORE INTO class_pupils(class_id, pupil_id) VALUES (?,?)', to, m.pupil.id);
      }
      // 3. Last year's classes: archived with the year in their name, unless children stay in them.
      for (const s of steps) {
        if (s.how !== 'new' && s.how !== 'leave') continue;
        if (moves.some((m) => m.from === s && m.to === 'stay')) continue;
        ctx.db.run('UPDATE classes SET archived = 1, name = ? WHERE id = ?', label ? `${s.c.name} (${label})` : s.c.name, s.c.id);
        ctx.db.run('DELETE FROM class_cover WHERE class_id = ? AND ended_at IS NULL', s.c.id);
        ctx.db.run('DELETE FROM class_staff WHERE class_id = ? AND cover_id IS NOT NULL', s.c.id);
      }
    });
    // 4. Leavers: the usual leaving steps (a Hatch pack for the family, then deletion).
    for (const p of leavers) {
      if (ctx.demo) continue;
      try { await startLeaving(app, ctx.db, p, {}); } catch (e) { console.error('move-up leaving', p.id, e); }
    }
    app.audit(ctx, 'classes_moved_up', JSON.stringify({ new: summary.newClasses.length, renamed: summary.renamed.length, leaving: summary.leaving }));
    return { ok: true, summary };
  });
}
