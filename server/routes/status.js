// Server status page for admins (1.29.0): the numbers measured by server/monitor.js, plus what is happening in
// this school right now. Admins only, with two-step sign-in; numbers only, never names.
//   GET /api/admin/status           – everything, with the last 24 hours (one point a minute)
//   GET /api/admin/status?since=<t> – only the minutes after t (ms), for the page's refresh every 15 seconds
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail } from '../http.js';
import { requireUser } from '../perms.js';

export function register(r, app) {
  r.get('/api/admin/status', (ctx) => {
    const u = requireUser(ctx, ['admin', 'platform', 'it']); // 1.30.0: IT admins too
    if (!ctx.demo && !u.totp_enabled) fail(403, 'two_factor_required');
    const rep = app.monitor.report();
    const since = Number(ctx.query.since);
    if (since > 0) rep.minutes = rep.minutes.filter((m) => m.t > since);
    // This school only: who is signed in now (by role), and live lessons running (numbers only).
    const recent = new Date(Date.now() - 5 * 60000).toISOString();
    const roles = u.school_id ? ctx.db.all("SELECT u.role, COUNT(DISTINCT u.id) AS n FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.last_seen >= ? AND u.school_id = ? GROUP BY u.role", recent, u.school_id) : [];
    const live = u.school_id ? ctx.db.all("SELECT l.id, c.name AS class FROM live_lessons l JOIN classes c ON c.id = l.class_id WHERE l.school_id = ? AND l.status = 'live'", u.school_id) : [];
    rep.school = { signedIn: Object.fromEntries(roles.map((x) => [x.role, x.n])), liveLessons: live.map((l) => l.class) };
    rep.version = app.cfg.version || null;
    return rep;
  });
}
