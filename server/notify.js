// Notifications: queue events, then email them instantly or as a daily/weekly digest,
// respecting the school's quiet hours for staff.
//
// DEBUGGING: what waits to be sent is in the outbox table – SELECT kind, user_id, sent_at FROM outbox ORDER BY id DESC
// LIMIT 20. Each kind needs a text n_<kind> in mail.js, in every language. Quiet hours and digests delay sending.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { compose, tr } from './mail.js';
import { childIds } from './perms.js';
import { icsCalendar, icsHost, meetingEvent } from './routes/calendar.js';

export function queue(db, schoolId, userId, kind, payload) {
  db.run('INSERT INTO outbox(school_id, user_id, kind, payload) VALUES (?,?,?,?)', schoolId, userId, kind, JSON.stringify(payload));
}

export function notifyParentsOfPupil(db, pupil, kind, payload) {
  const parents = db.all('SELECT parent_id FROM parent_links WHERE pupil_id = ?', pupil.id);
  for (const p of parents) queue(db, pupil.school_id, p.parent_id, kind, payload);
}

export function inQuietHours(school, date = new Date()) {
  const day = date.getDay();
  if (school.quiet_weekends && (day === 0 || day === 6)) return true;
  const mins = date.getHours() * 60 + date.getMinutes();
  const toMin = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
  const a = toMin(school.quiet_start), b = toMin(school.quiet_end);
  return a > b ? mins >= a || mins < b : mins >= a && mins < b;
}

// Called every minute by the job runner. `mode` is 'instant', 'daily' or 'weekly'.
export async function sendQueued(app, mode, date = new Date()) {
  const { db, mailer, cfg } = app;
  const users = db.all(`SELECT DISTINCT u.* FROM outbox o JOIN users u ON u.id = o.user_id
    WHERE o.sent_at IS NULL AND u.digest = ? AND u.email IS NOT NULL AND u.status IN ('active','leaving')`, mode);
  let sent = 0;
  for (const u of users) {
    const school = db.get('SELECT * FROM schools WHERE id = ?', u.school_id);
    if (!school) continue;
    if (u.role !== 'parent' && u.role !== 'pupil' && inQuietHours(school, date)) continue;
    const items = db.all('SELECT * FROM outbox WHERE user_id = ? AND sent_at IS NULL ORDER BY id', u.id);
    if (!items.length) continue;
    const lines = items.map((i) => {
      const p = JSON.parse(i.payload);
      return tr(u.lang, 'n_' + i.kind, p);
    });
    const unique = [...new Set(lines)].slice(0, 30);
    // 1.16.0: a booked meeting comes with a calendar file (only meetings that are still booked)
    const booked = [...new Set(items.filter((i) => i.kind.startsWith('meeting_confirmed')).map((i) => JSON.parse(i.payload).slotId).filter(Boolean))]
      .map((id) => db.get('SELECT * FROM meeting_slots WHERE id = ? AND booked_by IS NOT NULL', id)).filter(Boolean);
    const attachments = booked.length ? [{ filename: 'meeting.ics', mime: 'text/calendar; charset=utf-8; method=PUBLISH', data: icsCalendar(school.name, booked.map((s) => meetingEvent(db, s, cfg.baseUrl)), icsHost(cfg.baseUrl)) }] : [];
    const mail = compose({
      lang: u.lang, school: school.name, name: u.first_name,
      subject: tr(u.lang, 'notify_subject', { school: school.name }),
      lines: [tr(u.lang, 'notify_intro'), ...unique, ...(attachments.length ? [tr(u.lang, 'ics_attached')] : [])],
      button: { label: tr(u.lang, 'notify_button'), url: cfg.baseUrl + '/' },
    });
    try {
      await mailer.send({ to: u.email, ...mail, attachments, schoolId: u.school_id });
      db.run("UPDATE outbox SET sent_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id = ? AND sent_at IS NULL", u.id);
      sent++;
      db.meta('mail:last_sent', new Date().toISOString()); // for the admin health page (1.9.0)
    } catch (e) {
      console.error('mail failed', e.message);
      db.meta('mail:last_error', JSON.stringify({ at: new Date().toISOString(), message: String(e.message).slice(0, 200) }));
    }
  }
  // Users who chose no emails: mark their items as handled so they do not pile up.
  db.run("UPDATE outbox SET sent_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE sent_at IS NULL AND user_id IN (SELECT id FROM users WHERE digest = 'none' OR email IS NULL)");
  return sent;
}

export { childIds };
