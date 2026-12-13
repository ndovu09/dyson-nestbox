// Bundled practice apps (for example typing and Luxembourgish). Each app is a folder of
// static files in APPS_DIR (default web/apps) with an app.json describing it. Apps run
// from this server, never from outside, and save progress through /js/nestbox-bridge.js.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { featureOn } from '../features.js';
import fs from 'node:fs';
import path from 'node:path';
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, requireClass, pupilName } from '../perms.js';

const MAX_STATE = 64 * 1024;
const ID = /^[a-z0-9][a-z0-9-]{0,40}$/;

/** Reads app.json from each folder in the apps directory. */
export function loadApps(appsDir) {
  const apps = new Map();
  let dirs = [];
  try { dirs = fs.readdirSync(appsDir, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { return apps; }
  for (const d of dirs) {
    if (!ID.test(d.name)) continue;
    try {
      const m = JSON.parse(fs.readFileSync(path.join(appsDir, d.name, 'app.json'), 'utf8'));
      const entry = String(m.entry || 'index.html').replace(/^\/+/, '');
      if (entry.includes('..') || !fs.existsSync(path.join(appsDir, d.name, entry))) continue;
      const name = typeof m.name === 'string' ? { en: m.name } : m.name || { en: d.name };
      const description = typeof m.description === 'string' ? { en: m.description } : m.description || {};
      apps.set(d.name, {
        id: d.name, name, description, icon: String(m.icon || '🎮').slice(0, 8), entry,
        // Keys this app keeps in the browser; cleared when a pupil taps "I'm finished".
        storageKeys: Array.isArray(m.storageKeys) ? m.storageKeys.map(String).slice(0, 20) : [],
        // Summary fields teachers see, e.g. { "wpm": "Speed (WPM)" }.
        summaryLabels: m.summaryLabels && typeof m.summaryLabels === 'object' ? m.summaryLabels : {},
        // 1.10.0: which summary fields the class mark book shows (default: the first three).
        markbook: Array.isArray(m.markbook) ? m.markbook.map(String).slice(0, 8) : null,
        // 1.14.0: apps that keep pictures in their progress (Dyson-Mills Data) may ask for more room, up to 512 KB.
        maxState: Math.max(MAX_STATE, Math.min(512, Number(m.maxStateKb) || 0) * 1024),
        // Optional picture for the pupil's tile (a file inside the app folder).
        iconImage: typeof m.iconImage === 'string' && !m.iconImage.includes('..') && fs.existsSync(path.join(appsDir, d.name, m.iconImage)) ? m.iconImage.replace(/^\/+/, '') : null,
        // Other sites the app may play sound or video from (https origins only), e.g. lod.lu
        // for native-speaker recordings. Pupils' devices contact these sites directly.
        allowMedia: (Array.isArray(m.allowMedia) ? m.allowMedia : []).map(String).filter((o) => /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(o)).slice(0, 5),
      });
    } catch { /* not an app folder */ }
  }
  return apps;
}

function cleanSummary(s) {
  const out = {};
  if (!s || typeof s !== 'object') return out;
  for (const [k, v] of Object.entries(s).slice(0, 20)) {
    const key = String(k).slice(0, 40);
    if (typeof v === 'number' && Number.isFinite(v)) out[key] = Math.round(v * 100) / 100;
    else if (typeof v === 'boolean') out[key] = v;
    else if (typeof v === 'string') out[key] = v.slice(0, 80);
  }
  return out;
}

export function register(r, app) {
  app.practiceApps = loadApps(app.cfg.appsDir);
  const appOut = (a) => ({ id: a.id, name: a.name, description: a.description, icon: a.icon, iconUrl: a.iconImage ? `/apps/${a.id}/${a.iconImage}` : null, url: `/apps/${a.id}/${a.entry}`, storageKeys: a.storageKeys, summaryLabels: a.summaryLabels, externalMedia: a.allowMedia });
  const requireApp = (id) => {
    const a = app.practiceApps.get(String(id));
    if (!a) fail(404, 'app_not_found');
    return a;
  };

  r.get('/api/practice/apps', (ctx) => {
    requireUser(ctx);
    // 1.16.2: the school's admin can switch off all practice apps, or single ones
    if (ctx.school && !featureOn(ctx.school, 'practice')) return { apps: [] };
    return { apps: [...app.practiceApps.values()].filter((a) => !ctx.school || featureOn(ctx.school, 'app:' + a.id)).map(appOut) };
  });

  r.get('/api/practice/:app/progress', (ctx) => {
    const u = requireUser(ctx);
    const a = requireApp(ctx.params.app);
    if (u.role !== 'pupil') return { pupil: false, state: null };
    const row = ctx.db.get('SELECT state, updated_at FROM practice_progress WHERE pupil_id = ? AND app = ?', u.id, a.id);
    return { pupil: true, pupilId: u.id, name: u.first_name, lang: u.lang, state: row ? JSON.parse(row.state) : null, updatedAt: row?.updated_at || null };
  });

  r.put('/api/practice/:app/progress', async (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const a = requireApp(ctx.params.app);
    if (!app.limiter.hit('practice:' + u.id, 240, 10 * 60000)) fail(429, 'too_many_attempts');
    const b = await readJson(ctx.req);
    const state = JSON.stringify(b.state ?? null);
    if (state.length > (a.maxState || MAX_STATE)) fail(413, 'too_large');
    const summary = JSON.stringify(cleanSummary(b.summary));
    ctx.db.run(`INSERT INTO practice_progress(pupil_id, app, state, summary, updated_at) VALUES (?,?,?,?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      ON CONFLICT(pupil_id, app) DO UPDATE SET state = excluded.state, summary = excluded.summary, updated_at = excluded.updated_at`, u.id, a.id, state, summary);
    return { ok: true };
  });

  // Teachers: one row per pupil in the class with the app's summary.
  r.get('/api/practice/:app/class/:classId', (ctx) => {
    requireStaff(ctx);
    const a = requireApp(ctx.params.app);
    const c = requireClass(ctx, ctx.params.classId);
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", c.id);
    return {
      app: appOut(a),
      pupils: pupils.map((p) => {
        const row = ctx.db.get('SELECT summary, updated_at FROM practice_progress WHERE pupil_id = ? AND app = ?', p.id, a.id);
        return { id: p.id, name: pupilName(p), avatar: p.avatar, summary: row ? JSON.parse(row.summary) : null, updatedAt: row?.updated_at || null };
      }),
    };
  });
}
