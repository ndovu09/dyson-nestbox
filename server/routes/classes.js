// Teacher routes for a class: pupils, sign-in cards, class QR code and settings.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireClass, pupilName, cleanAccess } from '../perms.js';
import { randomToken } from '../security.js';
import { pupilSecrets, resetPupilSecrets } from './admin.js';
import { PICTURES } from './auth.js';
import { consentState } from '../consent.js';

export function register(r, app) {
  const cfg = app.cfg;

  r.get('/api/classes/:id', (ctx) => {
    const c = requireClass(ctx, ctx.params.id);
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' ORDER BY u.first_name", c.id);
    const staff = ctx.db.all('SELECT u.id, u.first_name, u.last_name, u.role FROM users u JOIN class_staff s ON s.user_id = u.id WHERE s.class_id = ?', c.id);
    return {
      class: {
        id: c.id, name: c.name, yearGroup: c.year_group, signInMode: c.sign_in_mode, approvalRequired: !!c.approval_required,
        qrUrl: `${cfg.baseUrl}/#/c/${c.qr_token}`, qrToken: c.qr_token,
      },
      pupils: pupils.map((p) => ({
        id: p.id, name: pupilName(p), firstName: p.first_name, avatar: p.avatar, sample: !!p.is_sample, consent: (({ state, allowed }) => ({ state, allowed }))(consentState(ctx.db, ctx.school, p.id)), access: cleanAccess(p.access),
        locked: !!(p.locked_until && Date.parse(p.locked_until) > Date.now()),
        pending: ctx.db.get("SELECT COUNT(*) AS n FROM posts WHERE pupil_id = ? AND status = 'pending'", p.id).n,
        posts: ctx.db.get('SELECT COUNT(*) AS n FROM posts WHERE pupil_id = ?', p.id).n,
      })),
      staff: staff.map((s) => ({ id: s.id, name: `${s.first_name} ${s.last_name}`.trim(), role: s.role })),
      pending: ctx.db.get("SELECT COUNT(*) AS n FROM posts WHERE class_id = ? AND status = 'pending'", c.id).n
        + ctx.db.get("SELECT COUNT(*) AS n FROM post_comments pc JOIN posts p ON p.id = pc.post_id WHERE p.class_id = ? AND pc.status = 'pending'", c.id).n, // 1.8.0: family comments
    };
  });

  r.patch('/api/classes/:id', async (ctx) => {
    const c = requireClass(ctx, ctx.params.id);
    if (ctx.user.role === 'support') fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    if (['picture', 'pin', 'none'].includes(b.signInMode)) {
      ctx.db.run('UPDATE classes SET sign_in_mode = ? WHERE id = ?', b.signInMode, c.id);
      if (b.signInMode === 'pin') {
        for (const p of ctx.db.all("SELECT u.id FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.pin_hash IS NULL", c.id)) resetPupilSecrets(cfg, ctx.db, p.id, 'pin');
      }
    }
    if (b.approvalRequired !== undefined) ctx.db.run('UPDATE classes SET approval_required = ? WHERE id = ?', !!b.approvalRequired, c.id);
    app.audit(ctx, 'class_settings', c.id);
    return { ok: true };
  });

  // Reading and accessibility settings for one pupil (1.0.0). Applied whenever the pupil signs in.
  r.put('/api/classes/:id/pupils/:pid/access', async (ctx) => {
    const c = requireClass(ctx, ctx.params.id);
    const p = ctx.db.get("SELECT u.id FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.id = ? AND u.role = 'pupil'", c.id, Number(ctx.params.pid));
    if (!p) fail(404, 'pupil_not_found');
    const b = await readJson(ctx.req);
    const access = cleanAccess(b.access);
    ctx.db.run('UPDATE users SET access = ? WHERE id = ?', JSON.stringify(access), p.id);
    return { access };
  });

  r.post('/api/classes/:id/qr-reset', (ctx) => {
    const c = requireClass(ctx, ctx.params.id);
    const token = randomToken(16);
    ctx.db.run('UPDATE classes SET qr_token = ? WHERE id = ?', token, c.id);
    app.audit(ctx, 'class_code_reset', c.id);
    return { qrUrl: `${cfg.baseUrl}/#/c/${token}`, qrToken: token };
  });

  // Printable sign-in cards: picture password (or PIN) and personal home code.
  r.get('/api/classes/:id/cards', (ctx) => {
    const c = requireClass(ctx, ctx.params.id);
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name", c.id);
    app.audit(ctx, 'sign_in_cards_viewed', c.id);
    return {
      className: c.name, mode: c.sign_in_mode, pictures: PICTURES,
      cards: pupils.map((p) => {
        let s = pupilSecrets(cfg, p);
        if (c.sign_in_mode === 'pin' && !s.pin) { resetPupilSecrets(cfg, ctx.db, p.id, 'pin'); s = pupilSecrets(cfg, ctx.db.get('SELECT * FROM users WHERE id = ?', p.id)); }
        return { id: p.id, name: pupilName(p), avatar: p.avatar, pictures: s.pictures, pin: s.pin, homeUrl: `${cfg.baseUrl}/#/h/${s.homeCode}` };
      }),
    };
  });

  r.post('/api/classes/:id/pupils/:pid/reset-secret', async (ctx) => {
    const c = requireClass(ctx, ctx.params.id);
    const p = ctx.db.get('SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.id = ?', c.id, Number(ctx.params.pid));
    if (!p) fail(404, 'pupil_not_found');
    const b = await readJson(ctx.req);
    const out = resetPupilSecrets(cfg, ctx.db, p.id, b.mode === 'pin' || c.sign_in_mode === 'pin' ? 'pin' : 'picture');
    if (b.newHomeCode) ctx.db.run('UPDATE users SET home_code = ? WHERE id = ?', randomToken(12), p.id);
    ctx.db.run('DELETE FROM sessions WHERE user_id = ?', p.id);
    app.limiter.map.delete(`pupil-fail:${ctx.demo ? 'demo:' : ''}${p.id}`);
    app.audit(ctx, 'pupil_sign_in_reset', p.id);
    return out;
  });

  r.post('/api/classes/:id/pupils/:pid/unlock', (ctx) => {
    const c = requireClass(ctx, ctx.params.id);
    const r = ctx.db.run('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ? AND id IN (SELECT pupil_id FROM class_pupils WHERE class_id = ?)', Number(ctx.params.pid), c.id);
    if (r.changes) app.limiter.map.delete(`pupil-fail:${ctx.demo ? 'demo:' : ''}${Number(ctx.params.pid)}`);
    return { ok: true };
  });
}
