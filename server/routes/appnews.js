// Phone notifications for the Android app (1.4.0), without Google or any push service: the app asks the school's
// own server about every 30 minutes "how many new things are there for me?" using a key that can do nothing else.
// The answer is only numbers; the phone shows "3 new things at <school>", never names or content.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import crypto from 'node:crypto';
import { fail, sendJson, readJson } from '../http.js';
import { requireUser } from '../perms.js';
import { inQuietHours } from '../notify.js';
import { allowedEndpoint, vapidKeys, MAX_SUBS } from '../webpush.js';
import { tr } from '../mail.js';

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

  // ---- Web Push (1.13.0): the same idea for browsers and iPhone/iPad Home Screen apps -------------------------
  const pushAvailable = (ctx, u) => app.cfg.webPush && !ctx.demo && u.role !== 'pupil';
  r.get('/api/push/key', (ctx) => {
    const u = requireUser(ctx);
    if (!pushAvailable(ctx, u)) return { available: false };
    app.vapid ||= vapidKeys(app.cfg.secret);
    return { available: true, publicKey: app.vapid.publicKey };
  });

  r.post('/api/push/subscribe', async (ctx) => {
    const u = requireUser(ctx, ['parent', 'teacher', 'admin', 'support', 'specialist']);
    if (!pushAvailable(ctx, u)) fail(403, 'not_available_in_demo');
    const b = await readJson(ctx.req);
    const endpoint = String(b?.endpoint || '');
    if (!allowedEndpoint(endpoint, app.cfg.pushHosts)) fail(400, 'push_service_not_allowed');
    // One browser belongs to whoever signed in last on it.
    ctx.db.run('DELETE FROM push_subs WHERE endpoint = ?', endpoint);
    ctx.db.run('INSERT INTO push_subs(user_id, endpoint) VALUES (?,?)', u.id, endpoint);
    ctx.db.run(`DELETE FROM push_subs WHERE user_id = ? AND id NOT IN (SELECT id FROM push_subs WHERE user_id = ? ORDER BY id DESC LIMIT ${MAX_SUBS})`, u.id, u.id);
    app.audit(ctx, 'push_notifications_on', '');
    return { ok: true };
  });

  r.post('/api/push/unsubscribe', async (ctx) => {
    const u = requireUser(ctx);
    const b = await readJson(ctx.req).catch(() => ({}));
    if (b?.endpoint) ctx.db.run('DELETE FROM push_subs WHERE user_id = ? AND endpoint = ?', u.id, String(b.endpoint));
    else ctx.db.run('DELETE FROM push_subs WHERE user_id = ?', u.id);
    app.audit(ctx, 'push_notifications_off', '');
    return { ok: true };
  });

  // The service worker's question after an (empty) push: what should the notification say? Authorised by the
  // browser's own push address, which only that browser and the push service know. Answers with a count only.
  r.post('/api/push/news', async (ctx) => {
    if (!app.limiter.hit('pushnews:' + (ctx.ip || ''), 120, 60 * 60000)) fail(429, 'too_many_requests');
    const b = await readJson(ctx.req).catch(() => ({}));
    const row = ctx.db.get(`SELECT s.id, s.pending, u.lang, u.school_id, u.status FROM push_subs s JOIN users u ON u.id = s.user_id WHERE s.endpoint = ?`, String(b?.endpoint || ''));
    if (!row || !['active', 'leaving'].includes(row.status)) fail(404, 'not_found');
    const school = ctx.db.get('SELECT name FROM schools WHERE id = ?', row.school_id);
    const n = row.pending | 0;
    return {
      count: n,
      title: school?.name || 'Dyson-Nestbox',
      body: n > 1 ? tr(row.lang, 'push_body', { n }) : n === 1 ? tr(row.lang, 'push_body_one') : tr(row.lang, 'push_body_none'),
      url: '/',
    };
  });
}
