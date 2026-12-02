// Phone notifications for the Android app (1.4.0), without Google or any push service: the app asks the school's
// own server about every 30 minutes "how many new things are there for me?" using a key that can do nothing else.
// The answer is only numbers; the phone shows "3 new things at <school>", never names or content.
// SPDX-License-Identifier: EUPL-1.2
import crypto from 'node:crypto';
import { fail, sendJson, readJson } from '../http.js';
import { requireUser } from '../perms.js';
import { inQuietHours } from '../notify.js';

const hash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const MAX_KEYS = 5; // phones per person

export function register(r, app) {
  // Turn on notifications on this phone: returns a new key (shown once, kept by the app).
  r.post('/api/app/news-token', (ctx) => {
    const u = requireUser(ctx, ['parent', 'teacher', 'admin', 'support', 'specialist']);
    if (ctx.demo) fail(403, 'not_available_in_demo');
    const token = crypto.randomBytes(32).toString('base64url');
    ctx.db.run('INSERT INTO app_news_tokens(user_id, token_hash) VALUES (?,?)', u.id, hash(token));
    // Keep only the newest few keys per person.
    ctx.db.run(`DELETE FROM app_news_tokens WHERE user_id = ? AND id NOT IN (SELECT id FROM app_news_tokens WHERE user_id = ? ORDER BY id DESC LIMIT ${MAX_KEYS})`, u.id, u.id);
    app.audit(ctx, 'app_notifications_on', '');
    return { token, since: new Date().toISOString() };
  });

  // Turn off: the key sent in the body, or all of this person's phones.
  r.post('/api/app/news-token/delete', async (ctx) => {
    const u = requireUser(ctx);
    const b = await readJson(ctx.req).catch(() => ({}));
    if (b?.token) ctx.db.run('DELETE FROM app_news_tokens WHERE user_id = ? AND token_hash = ?', u.id, hash(b.token));
    else ctx.db.run('DELETE FROM app_news_tokens WHERE user_id = ?', u.id);
    app.audit(ctx, 'app_notifications_off', '');
    return { ok: true };
  });

  // The phone's question. Authorised by the key alone (no session), and answers with counts only.
  r.get('/api/app/news', (ctx) => {
    const auth = String(ctx.req.headers.authorization || '');
    if (!auth.startsWith('NewsKey ')) fail(401, 'unauthorised');
    if (!app.limiter.hit('news:' + (ctx.ip || ''), 120, 60 * 60000)) fail(429, 'too_many_requests');
    const row = ctx.db.get('SELECT t.id, t.user_id, u.role, u.school_id, u.status FROM app_news_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?', hash(auth.slice(8).trim()));
    if (!row || !['active', 'leaving'].includes(row.status)) fail(401, 'unauthorised');
    ctx.db.run("UPDATE app_news_tokens SET last_used = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?", row.id);
    const since = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(ctx.query.since || '') ? ctx.query.since : new Date(Date.now() - 3600000).toISOString();
    const count = ctx.db.get('SELECT COUNT(*) AS n FROM outbox WHERE user_id = ? AND created_at > ?', row.user_id, since).n;
    const school = ctx.db.get('SELECT * FROM schools WHERE id = ?', row.school_id);
    // Staff: hold notifications during the school's quiet hours (evenings, weekends); they arrive afterwards.
    const quiet = row.role !== 'parent' && school ? inQuietHours(school) : false;
    sendJson(ctx.res, 200, { count, quiet, now: new Date().toISOString() });
    return undefined;
  });
}
