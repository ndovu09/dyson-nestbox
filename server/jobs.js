// Background jobs, checked once a minute: notification emails, hourly clean-up,
// pack reminders, nightly backups, year end, roster sync and (1.32.0, if switched on) the project's OpenSSF results.
//
// DEBUGGING: each job runs at most once per key – its marker is in the meta table (key 'job:<name>:<day>'). To run
// today's backup again, delete that marker or use deploy/nestbox-cli.sh backup. NESTBOX_DEBUG=jobs logs each round.
// Errors in a job are logged as "jobs …" and never stop the others.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { sendQueued } from './notify.js';
import { debug } from './debug.js';
import { pushPending } from './webpush.js';
import { sweep, sendReminders, backup, runYearEnd } from './lifecycle.js';
import { loadRoster } from './routes/admin.js';
import { computePlan, applyPlan } from './roster/sync.js';
import { calendarReminders } from './routes/calendar.js';
import { roomReminders } from './routes/rooms.js';
import { planReminders } from './routes/plans.js';
import { trainingReminders } from './routes/training.js';
import { riskReminders } from './routes/risks.js';
import { formReminders } from './routes/forms.js';
import { sendWeeklySummaries } from './summary.js';
import { refreshBadges } from './badges.js';
import { refreshSite, readState as roostState } from './roostsite.js';

const DIGEST_TIME = process.env.DIGEST_TIME || '16:30';

export function startJobs(app) {
  const { db } = app;
  let running = false;
  const once = (key, fn) => { // run at most once per key (for example once per day)
    if (db.meta('job:' + key)) return null;
    db.meta('job:' + key, new Date().toISOString());
    return fn();
  };
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const d = new Date();
      const day = d.toISOString().slice(0, 10);
      debug('jobs', 'tick', d.toISOString());
      const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      app.syncCover?.(true); // 1.24.0: cover teachers in and out of their classes
      app.liveHousekeeping?.(db); // 1.29.0: close planned live lessons nobody started, and forgotten running ones
      app.monitor?.checkAlerts(); // 1.29.0: tell admins when the server is short of space or very busy
      await sendQueued(app, 'instant', d);
      await pushPending(app, d); // 1.13.0: Web Push
      if (hm >= DIGEST_TIME) {
        await once('daily:' + day, () => sendQueued(app, 'daily', d));
        if (d.getDay() === 5) await once('weekly:' + day, () => sendQueued(app, 'weekly', d));
        if (d.getDay() === 5) await once('summary:' + day, () => sendWeeklySummaries(app, d)); // 1.9.0
      }
      if (app.cfg?.projectBadges) await once('badges:' + day, () => refreshBadges(app)); // 1.32.0: OpenSSF results, once a day (1.36.0: and Dyson-Roost)
      // 1.37.0: this server's own Dyson-Roost level, once a day; 1.37.1: with the project's, which is shown beside it
      if (roostState(db).on) await once('roost-site:' + day, async () => { await refreshSite(app); if (!app.cfg?.projectBadges) await refreshBadges(app, ['roost']); });
      await once('sweep:' + day + 'T' + d.getHours(), async () => { sweep(app); await sendReminders(app); app.files.sealOld(db, 300); /* 1.9.0: encrypt older files */ });
      if (d.getHours() >= 1) await once('backup:' + day, () => backup(app));
      if (d.getHours() >= 8) await once('calendar:' + day, () => { calendarReminders(db); formReminders(db, day); roomReminders(db); planReminders(db); trainingReminders(db); riskReminders(db); /* 1.40.0 */ }); // 1.27.0: plan reviews, training; 1.8.0: day-before reminders; 1.24.0: form deadlines; 1.26.0: room bookings
      if (d.getHours() >= 2) {
        await once('yearend:' + day, async () => {
          for (const s of db.all("SELECT * FROM schools WHERE year_end IS NOT NULL AND year_end <= ? AND year_state = 'open'", day)) {
            try { await runYearEnd(app, db, s); } catch (e) { console.error('year end failed', s.id, e); }
          }
        });
      }
      if (d.getHours() >= 3) {
        await once('roster:' + day, async () => {
          for (const r of db.all('SELECT * FROM roster_sources WHERE auto_sync = 1')) {
            const school = db.get('SELECT * FROM schools WHERE id = ?', r.school_id);
            try {
              const { roster, source } = await loadRoster(app, db, r.school_id, {});
              const plan = computePlan(app, db, school, roster, source);
              // Safety check: never remove more than a quarter of pupils automatically.
              const pupils = db.get("SELECT COUNT(*) AS n FROM users WHERE school_id = ? AND role = 'pupil' AND status = 'active' AND is_sample = 0", school.id).n;
              if (plan.pupils.leave.length > Math.max(5, pupils * 0.25)) {
                db.run('UPDATE roster_sources SET last_run = ?, last_result = ? WHERE school_id = ?', new Date().toISOString(), JSON.stringify({ error: 'too_many_leavers_needs_manual_review', leavers: plan.pupils.leave.length }), school.id);
                continue;
              }
              const result = await applyPlan(app, db, school, plan, {});
              db.run('UPDATE roster_sources SET last_run = ?, last_result = ? WHERE school_id = ?', new Date().toISOString(), JSON.stringify(result), school.id);
            } catch (e) {
              db.run('UPDATE roster_sources SET last_run = ?, last_result = ? WHERE school_id = ?', new Date().toISOString(), JSON.stringify({ error: e.message }), r.school_id);
            }
          }
        });
      }
      // Forget job markers after a week.
      db.run("DELETE FROM meta WHERE key LIKE 'job:%' AND value <= ?", new Date(Date.now() - 7 * 86400000).toISOString());
    } catch (e) {
      console.error('jobs', e);
      debug('jobs', 'failed', e.stack || e);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(tick, 60000);
  timer.unref();
  setTimeout(tick, 5000).unref();
  return () => clearInterval(timer);
}
