// The printable journal (1.8.0): a child's "book of the year" at any time, for a chosen
// period. It holds what the family can see (approved work that every family choice allows),
// so a teacher and a parent print the same book. Plain HTML, no scripts; print or save as PDF.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail } from '../http.js';
import { requireUser, childIds, canSeePupil, isStaff } from '../perms.js';
import { liveBookHtml } from '../lifecycle.js';

const LANG_OK = ['en', 'fr', 'de', 'lb', 'pt', 'it'];
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

export function register(r, app) {
  r.get('/api/pupils/:id/book', (ctx) => {
    const u = requireUser(ctx);
    const pupilId = Number(ctx.params.id);
    const ok = u.role === 'pupil' ? pupilId === u.id
      : u.role === 'parent' ? childIds(ctx.db, u.id).includes(pupilId)
        : isStaff(u) && !!canSeePupil(ctx.db, u, pupilId);
    if (!ok) fail(404, 'pupil_not_found');
    const pupil = ctx.db.get("SELECT * FROM users WHERE id = ? AND role = 'pupil' AND school_id = ?", pupilId, u.school_id);
    if (!pupil) fail(404, 'pupil_not_found');
    const lang = LANG_OK.includes(ctx.query.lang) ? ctx.query.lang : u.lang || 'en';
    const html = liveBookHtml(ctx.db, pupil, lang, { from: isDay(ctx.query.from) ? ctx.query.from : null, to: isDay(ctx.query.to) ? ctx.query.to : null });
    app.audit?.(ctx, 'book_printed', pupilId);
    const buf = Buffer.from(html, 'utf8');
    ctx.res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8', 'Content-Length': buf.length, 'Cache-Control': 'no-store',
      // This page only: inline styles for the print layout; pictures from this server; no scripts.
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    });
    ctx.res.end(buf);
  });
}
