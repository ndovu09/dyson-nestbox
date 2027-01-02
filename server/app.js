// The Dyson-Nestbox application: request pipeline, sessions and route registration.
//
// HOW A REQUEST IS HANDLED (app.handle, at the end of this file). The order matters when you debug a refusal:
//   1. security headers (http.js)               2. the route is found (http.js Router; /api/… only)
//   3. the session: cookie nb_session or "Authorization: Bearer" → table sessions → ctx.user and ctx.school
//      (the demo uses cookie nb_demo and its own in-memory database: ctx.demo)
//   4. CSRF: every POST, PUT and DELETE needs the header "X-Nestbox: 1"           → 403 csrf_check_failed
//   5. two-step sign-in for accounts that need it                                    → 403 two_factor_required
//   6. pupils whose parents have not agreed cannot save anything                    → 403 consent_needed
//   7. the sample family may not write to real staff                                 → 403 sample_view_only
//   8. features the school switched off (features.js)                                → 403 feature_off
//   9. the route's own handler – it checks roles and classes (perms.js) and throws fail(status, 'code')
// A route answers JSON; a thrown fail() becomes { error: 'code' }; anything else is logged with its stack trace as
// "… error GET /api/…" and answered 500 server_error. To find where a code is raised: npm run errors -- <code>.
// More output: LOG_REQUESTS=1 logs every request (status and time); NESTBOX_DEBUG=<areas> adds debug lines
// (server/debug.js). See docs/developers/debugging.md.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { blockedFeature } from './features.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  Router, HttpError, fail, sendJson, serveStatic, securityHeaders, parseCookies, setCookie, clientIp, shortIp,
} from './http.js';
import { openDb, now, addMinutes } from './db.js';
import { sha256, randomToken, RateLimiter, sealText, isSealed } from './security.js';
import { Mailer } from './mail.js';
import { FileStore } from './files.js';
import { DemoManager } from './demo.js';
import * as authRoutes from './routes/auth.js';
import * as adminRoutes from './routes/admin.js';
import * as classRoutes from './routes/classes.js';
import * as workRoutes from './routes/work.js';
import * as commsRoutes from './routes/comms.js';
import * as dataRoutes from './routes/data.js';
import * as brandingRoutes from './routes/branding.js';
import * as spellingRoutes from './routes/spelling.js';
import * as practiceRoutes from './routes/practice.js';
import * as timesRoutes from './routes/times.js';
import * as standardsRoutes from './routes/standards.js';
import * as libraryRoutes from './routes/library.js';
import * as exportRoutes from './routes/export.js';
import * as updateRoutes from './routes/updates.js';
import * as roostRoutes from './routes/roost.js'; // 1.37.0: the Dyson-Roost badge for this server
import * as readingRoutes from './routes/reading.js';
import { serveDocs } from './docs.js';
import * as consentRoutes from './routes/consent.js';
import * as appNewsRoutes from './routes/appnews.js';
import * as meetingRoutes from './routes/meetings.js';
import * as bookRoutes from './routes/book.js';
import * as calendarRoutes from './routes/calendar.js';
import * as healthRoutes from './routes/health.js';
import * as teachingRoutes from './routes/teaching.js';
import * as vocabRoutes from './routes/vocab.js';
import * as yearbookRoutes from './routes/yearbook.js';
import * as booksRoutes from './routes/books.js';
import * as lendingRoutes from './routes/lending.js';
import * as kioskRoutes from './routes/kiosk.js';
import * as phonicsRoutes from './routes/phonics.js';
import * as coverRoutes from './routes/cover.js';
import * as formsRoutes from './routes/forms.js';
import * as homeReadingRoutes from './routes/homereading.js';
import * as translateRoutes from './routes/translate.js';
import * as roomRoutes from './routes/rooms.js';
import * as videoRoutes from './routes/videos.js';
import * as clubRoutes from './routes/clubs.js';
import * as planRoutes from './routes/plans.js';
import * as seatingRoutes from './routes/seating.js';
import * as trainingRoutes from './routes/training.js';
import * as riskRoutes from './routes/risks.js';
import * as liveRoutes from './routes/live.js';
import * as statusRoutes from './routes/status.js';
import { consentState } from './consent.js';
import { Monitor } from './monitor.js';
import { accessibleClass, twoStepRequired, sessionIsTwoStep } from './perms.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const WEB_ROOT = path.resolve(here, '..', 'web');

// Session lengths: [minutes idle before sign-out, absolute minutes]
const SESSION_RULES = {
  pupil: (school) => [school?.pupil_idle_minutes ?? 20, 8 * 60],
  parent: () => [30 * 24 * 60, 90 * 24 * 60],
  platform: () => [120, 12 * 60],
  admin: () => [120, 12 * 60], // 1.28.2: admins can see everything, so their sessions are short: 2 hours idle, 12 hours at most
  staff: () => [12 * 60, 7 * 24 * 60],
};

// 1.28.2: what someone who must use two-step sign-in, but has not proved it in this session, may still reach:
// their own account basics, setting up two-step sign-in, and signing out. Everything else answers two_factor_required.
// 1.30.0: what IT admins may call – their own account, the technical pages and problem reports. Everything else is
// refused here (403 it_admin_not_allowed), so a route that only checks "signed in" can never show them school data.
const IT_OPEN = /^\/api\/(me(\/|$)|logout$|push\/|public\/|problems$|ideas$|files$|admin\/(health|status|problems)(\/|$)|login|magic-link|password-reset|invite|app\/news-token)/;
const TWO_STEP_OPEN = [
  ['GET', '/api/me'], ['PUT', '/api/me'], ['POST', '/api/me/totp/setup'], ['POST', '/api/me/totp/enable'],
  ['POST', '/api/me/password'], ['POST', '/api/logout'],
];
const twoStepOpen = (method, p) => p.startsWith('/api/public/') || p === '/api/health' || p.startsWith('/.well-known/') || p === '/privacy' || p === '/legal'
  || TWO_STEP_OPEN.some(([m, x]) => (m === method || (m === 'GET' && method === 'HEAD')) && p === x);

/**
 * 1.28.2: safeguarding concerns and meeting notes written before 1.28.2 are sealed (AES-256-GCM) once, at start-up.
 * PRAGMA secure_delete (set when the database opens) overwrites the plain text that was replaced.
 */
function sealOldText(app) {
  const db = app.db;
  if (db.meta('sealed_text_1_28_2')) return;
  db.tx(() => {
    for (const c of db.all("SELECT id, body FROM concerns WHERE body != ''")) if (!isSealed(c.body)) db.run('UPDATE concerns SET body = ? WHERE id = ?', sealText(secretOf(app), 'concern', c.body), c.id);
    for (const n of db.all("SELECT id, private_text, shared_text FROM meeting_notes")) {
      const p = isSealed(n.private_text) ? n.private_text : sealText(secretOf(app), 'meeting-note', n.private_text);
      const s = isSealed(n.shared_text) ? n.shared_text : sealText(secretOf(app), 'meeting-note', n.shared_text);
      if (p !== n.private_text || s !== n.shared_text) db.run('UPDATE meeting_notes SET private_text = ?, shared_text = ? WHERE id = ?', p, s, n.id);
    }
    db.meta('sealed_text_1_28_2', '1');
  });
}
const secretOf = (app) => app.cfg.secret;

export function createApp(cfg, deps = {}) {
  const app = { cfg };
  app.db = deps.db ?? openDb(cfg);
  app.mailer = deps.mailer ?? new Mailer(cfg);
  app.limiter = new RateLimiter();
  app.files = new FileStore(app);
  app.demos = cfg.demoEnabled ? new DemoManager(app) : null;
  app.router = new Router();
  app.monitor = new Monitor(app); // 1.29.0: server status; sampling starts in index.js (not in tests)
  sealOldText(app);

  app.audit = (ctx, action, target = '') => {
    ctx.db.run('INSERT INTO audit(school_id, actor_id, action, target) VALUES (?,?,?,?)', ctx.user?.school_id ?? null, ctx.realUser?.id ?? ctx.user?.id ?? null, action, String(target));
  };

  /** twoStep (1.28.2): 1 = the person typed an authenticator code now; 2 = the school's sign-in service used a second step. */
  app.createSession = (ctx, user, { kind = 'full', returnToken = false, twoStep = 0 } = {}) => {
    const school = user.school_id ? ctx.db.get('SELECT * FROM schools WHERE id = ?', user.school_id) : null;
    const ruleKey = ['pupil', 'parent', 'platform', 'admin'].includes(user.role) ? user.role : 'staff';
    const [idle, absolute] = SESSION_RULES[ruleKey](school);
    const token = randomToken(32);
    ctx.db.run('INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,?,?,?,?)', sha256(token), user.id, kind, addMinutes(now(), absolute), idle, twoStep);
    ctx.db.run('UPDATE users SET last_login = ?, failed_logins = 0, locked_until = NULL WHERE id = ?', now(), user.id);
    if (!returnToken) setCookie(ctx.res, 'nb_session', token, { secure: cfg.secureCookies, maxAge: absolute * 60 });
    return token;
  };

  app.endSession = (ctx) => {
    if (ctx.sessionId) ctx.db.run('DELETE FROM sessions WHERE id = ?', ctx.sessionId);
    setCookie(ctx.res, 'nb_session', '', { secure: cfg.secureCookies, maxAge: 0 });
    setCookie(ctx.res, 'nb_demo', '', { secure: cfg.secureCookies, maxAge: 0 });
  };

  function loadSession(req, ctx) {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies.nb_demo && app.demos) {
      const d = app.demos.get(cookies.nb_demo);
      if (d) {
        ctx.demo = d; ctx.db = d.db;
        ctx.user = d.db.get('SELECT * FROM users WHERE id = ?', d.userId);
        ctx.school = ctx.user ? d.db.get('SELECT * FROM schools WHERE id = ?', ctx.user.school_id) : null;
        ctx.partnerIds = ctx.user?.role === 'pupil' ? partnerIds(d.db, ctx.user, d.partners) : [];
        return;
      }
    }
    let token = cookies.nb_session;
    const auth = req.headers.authorization;
    if (auth && auth.startsWith('Bearer ')) { token = auth.slice(7).trim(); ctx.bearer = true; }
    if (!token) return;
    const id = sha256(token);
    const s = app.db.get('SELECT * FROM sessions WHERE id = ?', id);
    if (!s) return;
    const t = Date.now();
    if (Date.parse(s.expires_at) < t || Date.parse(s.last_seen) + s.idle_minutes * 60000 < t) {
      app.db.run('DELETE FROM sessions WHERE id = ?', id);
      return;
    }
    if (app.syncCover) app.syncCover(); // 1.24.0: cover teachers in or out of their classes (at most every 30 s)
    const user = app.db.get("SELECT * FROM users WHERE id = ? AND status IN ('active','leaving') AND paused = 0", s.user_id);
    if (!user || (user.role === 'pupil' && user.status !== 'active')) return;
    if (t - Date.parse(s.last_seen) > 30000) app.db.run('UPDATE sessions SET last_seen = ? WHERE id = ?', now(), id);
    ctx.user = user;
    ctx.account = user; // 1.28.2: the signed-in account itself, whichever view (parent, pupil, family) it is using
    ctx.twoStep = s.two_step || 0;
    // Staff who are also parents at the school (1.7.0) can use the parent view in the same session:
    // then they are a parent, with none of their staff powers, until they switch back.
    if (s.acting_role === 'parent' && ['admin', 'teacher', 'support', 'specialist'].includes(user.role)
      && app.db.get('SELECT 1 AS x FROM parent_links WHERE parent_id = ?', user.id)) {
      ctx.user = { ...user, role: 'parent' };
      ctx.realRole = user.role;
    }
    // 1.16.5: staff can see a class as a pupil does, through that class's sample pupil. Meanwhile
    // they are that pupil, with none of their staff powers, until they switch back.
    // 1.18.0: the same for families, through the sample pupil's sample parent ("Family view").
    if ((s.acting_role === 'pupil' || s.acting_role === 'family') && s.acting_pupil && ['admin', 'teacher', 'support', 'specialist'].includes(user.role)) {
      const role = s.acting_role === 'family' ? 'parent' : 'pupil';
      const sample = app.db.get('SELECT * FROM users WHERE id = ? AND role = ? AND is_sample = 1 AND status = \'active\' AND school_id = ?', s.acting_pupil, role, user.school_id);
      const childId = sample && (role === 'pupil' ? sample.id : app.db.get('SELECT l.pupil_id AS id FROM parent_links l JOIN users u ON u.id = l.pupil_id WHERE l.parent_id = ? AND u.is_sample = 1', sample.id)?.id);
      const cls = childId && app.db.get('SELECT c.id, c.name FROM classes c JOIN class_pupils cp ON cp.class_id = c.id WHERE cp.pupil_id = ? AND c.archived = 0', childId);
      if (cls && accessibleClass(app.db, user, cls.id)) {
        ctx.user = sample;
        ctx.realRole = user.role;
        ctx.realUser = user;
        ctx.pupilPreview = { as: s.acting_role, classId: cls.id, className: cls.name };
      }
    }
    ctx.sessionId = id;
    ctx.sessionKind = s.kind;
    ctx.school = user.school_id ? app.db.get('SELECT * FROM schools WHERE id = ?', user.school_id) : null;
    if (user.role === 'pupil' && s.partners && s.partners !== '[]') {
      let list = [];
      try { list = JSON.parse(s.partners); } catch {}
      ctx.partnerIds = partnerIds(app.db, user, list);
    } else ctx.partnerIds = [];
  }
  // Classmates signed in together on one tablet: only active pupils who share a class.
  function partnerIds(db, user, list) {
    return (Array.isArray(list) ? list : []).map(Number).filter((id) => id !== user.id && db.get(
      "SELECT 1 AS x FROM users u JOIN class_pupils a ON a.pupil_id = u.id JOIN class_pupils b ON b.class_id = a.class_id AND b.pupil_id = ? WHERE u.id = ? AND u.status = 'active' AND u.role = 'pupil'", user.id, id));
  }

  for (const mod of [authRoutes, adminRoutes, classRoutes, workRoutes, commsRoutes, dataRoutes, brandingRoutes, spellingRoutes, practiceRoutes, timesRoutes, standardsRoutes, libraryRoutes, exportRoutes, updateRoutes, roostRoutes, readingRoutes, consentRoutes, appNewsRoutes, bookRoutes, calendarRoutes, healthRoutes, teachingRoutes, vocabRoutes, meetingRoutes, yearbookRoutes, booksRoutes, lendingRoutes, kioskRoutes, phonicsRoutes, coverRoutes, formsRoutes, homeReadingRoutes, translateRoutes, roomRoutes, videoRoutes, clubRoutes, planRoutes, seatingRoutes, trainingRoutes, riskRoutes, liveRoutes, statusRoutes]) mod.register(app.router, app);

  const PUPIL_ALWAYS = ['/api/logout', '/api/class-code', '/api/home-code', '/api/demo', '/api/me'];
  const logRequests = /^(1|true)$/i.test(process.env.LOG_REQUESTS || '');

  app.handle = async (req, res) => {
    // The accessibility check opens the app in a frame of its own page (1.12.0); 1.30.2: an exact comparison, no regex.
    securityHeaders(res, cfg, { sameOriginFrame: req.url === '/?a11ycheck=1' || req.url === '/index.html?a11ycheck=1' });
    let url;
    try { url = new URL(req.url, 'http://localhost'); } catch { res.writeHead(400); return res.end(); }
    const p = url.pathname;
    const ctx = { app, cfg, db: app.db, req, res, query: Object.fromEntries(url.searchParams), ip: clientIp(req, cfg), params: {} };
    const started = Date.now();
    try {
      const route = app.router.match(req.method, p);
      if (route) {
        ctx.routePattern = route.pattern; // 1.35.0: named in the "slow request" log line, never the address itself
        loadSession(req, ctx);
        const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
        if (unsafe && !ctx.bearer && req.headers['x-nestbox'] !== '1') fail(403, 'csrf_check_failed');
        if (ctx.demo && route.opts.noDemo) fail(403, 'not_available_in_demo');
        // 1.28.2: two-step sign-in is enforced here, once, for every page and app: an account that needs it and has
        // not proved it in this session can only set it up (or sign out) – whatever the role, view or route.
        if (ctx.account && !ctx.demo && twoStepRequired(ctx.account, ctx.school) && !sessionIsTwoStep(ctx.account, ctx.twoStep)
          && !twoStepOpen(req.method, p)) fail(403, 'two_factor_required');
        // 1.30.0: IT admins – only the routes in IT_OPEN (the files route checks the file itself: problem screenshots)
        if (ctx.user?.role === 'it' && p.startsWith('/api/') && !IT_OPEN.test(p)) fail(403, 'it_admin_not_allowed');
        // Parents' choices (1.2.0): until a parent has agreed, a pupil can look around but nothing
        // they do is saved – no work, answers, recordings or scores.
        if (unsafe && ctx.user?.role === 'pupil' && !PUPIL_ALWAYS.some((x) => p === x || p.startsWith(x + '/'))
          && !consentState(ctx.db, ctx.school, ctx.user.id).allowed.account) fail(403, 'consent_needed');
        // 1.18.0: the sample family can look at everything but not write to real staff or take real meeting times.
        if (unsafe && ctx.pupilPreview?.as === 'family' && /^\/api\/(threads|meetings)(\/|$)/.test(p)) fail(403, 'sample_view_only');
        // 1.16.2: features the school's admin switched off are refused here, whatever page or app asks.
        const off = ctx.school && blockedFeature(ctx.school, req.method, p);
        if (off) fail(403, 'feature_off', { feature: off });
        ctx.params = route.params;
        const out = await route.handler(ctx);
        if (out !== undefined && !res.headersSent) sendJson(res, 200, out);
      } else if (p.startsWith('/api/')) {
        fail(404, 'not_found');
      } else if (p.startsWith('/apps/') && (req.method === 'GET' || req.method === 'HEAD')) {
        // Bundled practice apps: their own files from this server only. Inline scripts and
        // styles are allowed (many small apps use them), but they can still only talk to
        // this server, and only Dyson-Nestbox itself may show them in a frame.
        const appInfo = app.practiceApps?.get(p.split('/')[2]);
        const media = ["'self'", 'data:', 'blob:', ...(appInfo?.allowMedia || [])].join(' ');
        res.setHeader('Content-Security-Policy', `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src ${media}; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'`);
        res.setHeader('X-Frame-Options', 'SAMEORIGIN');
        if (!serveStatic(req, res, cfg.appsDir, p.slice('/apps'.length))) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); }
      } else if ((p === '/docs' || p.startsWith('/docs/')) && serveDocs(app, req, res, p)) {
        // built-in documentation for this version (server/docs.js)
      } else if ((req.method === 'GET' || req.method === 'HEAD') && serveStatic(req, res, WEB_ROOT, p)) {
        // served
      } else if (req.method === 'GET' && !path.extname(p) && !/(^|\/)\./.test(p)) {
        // Any other address without a file ending is a page of the app. 1.35.2: not names that start with a dot
        // (/.env, /.git/config …) – no such file is ever served, and scanners that look for them now get a plain
        // 404 instead of the app's page with "200 OK", which their reports list as a file that was found.
        serveStatic(req, res, WEB_ROOT, '/index.html');
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
      }
    } catch (e) {
      if (e instanceof HttpError) {
        if (!res.headersSent) sendJson(res, e.status, { error: e.code, ...e.extra });
      } else {
        console.error(new Date().toISOString(), 'error', req.method, p, e);
        if (!res.headersSent) sendJson(res, 500, { error: 'server_error' });
      }
    }
    app.monitor.request(res.statusCode, Date.now() - started, /\/signal$/.test(p), `${req.method} ${ctx.routePattern || (p.startsWith('/api/') ? '/api/…' : 'page or file')}`); // 1.29.0: requests per minute, errors, slowest; 1.35.0: and which route
    if (logRequests) console.log(`${new Date().toISOString()} ${shortIp(ctx.ip)} ${req.method} ${p.replace(/\/(pack|c|h)\/[^/]+/, '/$1/…')} ${res.statusCode} ${Date.now() - started}ms`);
  };

  return app;
}
