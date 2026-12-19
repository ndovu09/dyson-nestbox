// The Dyson-Roost badge for this server (1.37.0, server/roostsite.js): the consent file Dyson-Roost reads, the two
// public pages it reads (and anyone without JavaScript can read), and the switch on Admin → Updates.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson, sendJson } from '../http.js';
import { requireUser } from '../perms.js';
import { consentFile, setSwitch, renewKey, register as tellRoost, refreshSite, recheck, adminView, siteHost } from '../roostsite.js';
import { privacyPage, legalPage, noLegalPage, pageLang } from '../publicpages.js';
import { refreshBadges, publicBadges } from '../badges.js';

export function register(r, app) {
  const { cfg } = app;

  // Public: the consent file. No file (404) means "do not check this server", and Dyson-Roost then forgets it.
  r.get('/.well-known/dyson-roost.json', (ctx) => {
    const file = consentFile(app);
    if (!file) return sendJson(ctx.res, 404, { error: 'not_found' });
    sendJson(ctx.res, 200, file);
  });

  // Public: the privacy notice and the legal notice as plain pages. Which school: the one named in the address,
  // else the only school; on a server with several schools and no name, the first (the pages of the server).
  const schoolFor = (ctx) => (ctx.query.school && app.db.get('SELECT * FROM schools WHERE slug = ?', String(ctx.query.school)))
    || app.db.get('SELECT * FROM schools ORDER BY id LIMIT 1') || null;
  const html = (ctx, status, body) => {
    ctx.res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'Content-Length': Buffer.byteLength(body) });
    ctx.res.end(body);
  };
  const extra = (ctx) => (ctx.query.school && /^[a-z0-9-]{1,60}$/.test(String(ctx.query.school)) ? `&school=${ctx.query.school}` : '');
  r.get('/privacy', (ctx) => {
    const s = schoolFor(ctx);
    html(ctx, 200, privacyPage(cfg, s, pageLang(ctx.query.lang, s), extra(ctx)));
  });
  r.get('/legal', (ctx) => {
    const s = schoolFor(ctx);
    const lang = pageLang(ctx.query.lang, s);
    const page = legalPage(cfg, s, lang, extra(ctx));
    html(ctx, page ? 200 : 404, page || noLegalPage(lang, extra(ctx)));
  });

  // The switch. One school: its admins, with two-step sign-in. Several schools: the platform owner only.
  const owner = (ctx) => {
    const u = requireUser(ctx, cfg.multiSchool ? ['platform'] : ['admin', 'platform']);
    if (!ctx.demo && u.role === 'admin' && !u.totp_enabled) fail(403, 'two_factor_required');
    return u;
  };
  // 1.37.1: with the project's own Dyson-Roost result, which the sign-in page shows beside the server's
  const view = (ctx) => (ctx.demo ? { available: false, demo: true, host: siteHost(cfg) } : { ...adminView(app), project: readProject() });
  const readProject = () => publicBadges({ ...cfg, projectBadges: true }, app.db)?.roost || null;

  r.get('/api/admin/roost', async (ctx) => {
    owner(ctx);
    // Opening the page asks Dyson-Roost for the newest level, at most every ten minutes.
    const v = view(ctx);
    if (v.on && ctx.query.refresh === '1' && (!v.result?.fetched || Date.now() - Date.parse(v.result.fetched) > 10 * 60000 || !v.known)) await refreshSite(app);
    return view(ctx);
  });
  r.post('/api/admin/roost', async (ctx) => {
    const u = owner(ctx);
    const b = await readJson(ctx.req);
    if (b.on && !siteHost(cfg)) fail(400, 'roost_needs_public_address');
    setSwitch(app, { on: !!b.on, listed: b.listed === undefined ? undefined : b.listed === true });
    app.audit(ctx, b.on ? 'roost_site_on' : 'roost_site_off', `user:${u.id}`);
    const outcome = b.on ? await tellRoost(app) : 'off';
    if (b.on && ['queued', 'known'].includes(outcome)) await refreshSite(app);
    if (b.on) await refreshBadges(app, ['roost']);
    return { ...view(ctx), outcome };
  }, { noDemo: true });
  r.post('/api/admin/roost/key', (ctx) => {
    const u = owner(ctx);
    if (!renewKey(app)) fail(400, 'roost_is_off');
    app.audit(ctx, 'roost_site_new_key', `user:${u.id}`);
    return view(ctx);
  }, { noDemo: true });
  r.post('/api/admin/roost/check', async (ctx) => {
    owner(ctx);
    let outcome = await tellRoost(app); // also covers a server Dyson-Roost has forgotten
    if (outcome === 'known') outcome = await recheck(app);
    await refreshSite(app);
    await refreshBadges(app, ['roost']);
    return { ...view(ctx), outcome };
  }, { noDemo: true });
}
