// School logo and colours. Admins upload a logo and choose colours in School settings.
// The logo is public (it is shown on the sign-in page), so it must never contain
// personal data; it is re-drawn as a PNG in the browser and its metadata is stripped here.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import { fail, readBody, readJson } from '../http.js';
import { requireAdmin } from '../perms.js';
import { sniff, stripPng } from '../files.js';
import { checkTheme, isDefault } from '../../web/js/theme.js';
import { cleanStyles } from '../../web/js/styles.js';
import { cleanLegal, cleanAccessibility } from '../legal.js';

const MAX_LOGO_BYTES = 1024 * 1024;

export function parseTheme(raw) {
  if (!raw) return null;
  try { return checkTheme(JSON.parse(raw)).theme || null; } catch { return null; }
}

export function logoUrl(school) {
  return school?.logo ? `/branding/${school.id}/logo.png?v=${encodeURIComponent(school.logo)}` : null;
}

export function logoPath(cfg, schoolId) {
  return path.join(cfg.dataDir, 'branding', `${Number(schoolId)}.png`);
}

/** Deletes a school's logo file (used when a school is deleted). */
export function removeLogo(cfg, schoolId) {
  try { fs.unlinkSync(logoPath(cfg, schoolId)); } catch {}
}

export function register(r, app) {
  const { cfg } = app;
  const admin = (ctx) => {
    const u = requireAdmin(ctx);
    if (!ctx.demo && !u.totp_enabled) fail(403, 'two_factor_required');
    return u;
  };

  r.put('/api/admin/branding/theme', async (ctx) => {
    const u = admin(ctx);
    const b = await readJson(ctx.req);
    let value = '';
    if (b.theme) {
      const { theme, error } = checkTheme(b.theme);
      if (error) fail(400, error);
      value = isDefault(theme) ? '' : JSON.stringify(theme);
    }
    ctx.db.run('UPDATE schools SET theme = ? WHERE id = ?', value, u.school_id);
    app.audit(ctx, 'theme_changed', '');
    return { ok: true, theme: parseTheme(value) };
  });

  /** 1.28.0: the styles people may choose, and the school's default for adults and for pupils. */
  r.put('/api/admin/branding/styles', async (ctx) => {
    const u = admin(ctx);
    const v = cleanStyles(await readJson(ctx.req));
    const empty = !v.offer.length && v.adults === 'classic' && v.pupils === 'classic';
    ctx.db.run('UPDATE schools SET styles = ? WHERE id = ?', empty ? '' : JSON.stringify(v), u.school_id);
    app.audit(ctx, 'styles_changed', JSON.stringify(v));
    return { ok: true, styles: v };
  });

  /** 1.28.1: the school's own host and/or publisher for the legal notice (the server's LEGAL_* settings otherwise). */
  r.put('/api/admin/legal', async (ctx) => {
    const u = admin(ctx);
    const b = await readJson(ctx.req);
    const v = cleanLegal(b);
    if (b.email && !v.email) fail(400, 'bad_email');
    if (v.ownHost && !v.hostName) fail(400, 'legal_host_needed');
    if (v.ownPublisher && (!v.publisher || !v.address)) fail(400, 'legal_publisher_needed');
    const empty = !v.ownHost && !v.ownPublisher;
    ctx.db.run('UPDATE schools SET legal = ? WHERE id = ?', empty ? '' : JSON.stringify(v), u.school_id);
    app.audit(ctx, 'legal_notice_changed', `${v.ownHost ? 'host' : '-'} ${v.ownPublisher ? 'publisher' : '-'}`);
    return { ok: true, legal: v };
  });

  // 1.28.2: the accessibility statement (Admin → School settings → Accessibility statement)
  r.put('/api/admin/accessibility', async (ctx) => {
    const u = admin(ctx);
    const b = await readJson(ctx.req, 100_000);
    const v = cleanAccessibility(b);
    if (b.contact && !v.contact) fail(400, 'bad_email');
    if (v.enabled && (!v.contact || !v.prepared)) fail(400, 'accessibility_details_needed');
    ctx.db.run('UPDATE schools SET accessibility = ? WHERE id = ?', JSON.stringify(v), u.school_id);
    app.audit(ctx, 'accessibility_statement_changed', v.enabled ? v.status : 'off');
    return { ok: true, accessibility: v };
  });

  r.post('/api/admin/branding/logo', async (ctx) => {
    const u = admin(ctx);
    const buf = await readBody(ctx.req, MAX_LOGO_BYTES);
    if (sniff(buf) !== 'image/png') fail(415, 'logo_bad_type');
    const clean = stripPng(buf);
    const stamp = Date.now().toString(36);
    if (ctx.demo) {
      ctx.demo.logo = clean;
    } else {
      const file = logoPath(cfg, u.school_id);
      fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
      fs.writeFileSync(file + '.tmp', clean, { mode: 0o600 });
      fs.renameSync(file + '.tmp', file);
    }
    ctx.db.run('UPDATE schools SET logo = ? WHERE id = ?', stamp, u.school_id);
    app.audit(ctx, 'logo_changed', '');
    return { ok: true, logoUrl: logoUrl({ id: u.school_id, logo: stamp }) };
  });

  r.del('/api/admin/branding/logo', (ctx) => {
    const u = admin(ctx);
    if (ctx.demo) ctx.demo.logo = null; else removeLogo(cfg, u.school_id);
    ctx.db.run("UPDATE schools SET logo = '' WHERE id = ?", u.school_id);
    app.audit(ctx, 'logo_removed', '');
    return { ok: true };
  });

  // Public: shown on the sign-in page before anyone signs in.
  r.get('/branding/:id/logo.png', (ctx) => {
    const id = Number(ctx.params.id);
    let data = null;
    if (ctx.demo) {
      if (ctx.school?.id === id) data = ctx.demo.logo || null;
    } else {
      const s = app.db.get('SELECT logo FROM schools WHERE id = ?', id);
      if (s?.logo) { try { data = fs.readFileSync(logoPath(cfg, id)); } catch {} }
    }
    if (!data) fail(404, 'not_found');
    ctx.res.writeHead(200, {
      'Content-Type': 'image/png',
      'Content-Length': data.length,
      // The URL changes whenever the logo changes, so it can be cached for long.
      'Cache-Control': ctx.demo ? 'private, no-store' : 'public, max-age=31536000, immutable',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    });
    ctx.res.end(ctx.req.method === 'HEAD' ? undefined : data);
  });
}
