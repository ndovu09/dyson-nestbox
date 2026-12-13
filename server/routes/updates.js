// Updates from the admin page. The web app never runs as root and cannot change its own
// code. It only checks the project's releases and, when an admin presses "Install", writes
// the chosen release name (for example v0.6.0) to DATA_DIR/update-request. A small systemd
// unit running as root (deploy/nestbox-update.path) notices the file and runs
// deploy/web-update.sh, which only accepts a newer release tag from the project's own
// repository and then runs deploy/update.sh (backup → install → restart → check → roll back
// on failure). Progress is written to /var/lib/dyson-nestbox-update/update-status.json (1.16.1: a folder
// only root can change; before 1.16.1 it was DATA_DIR) and releases must be signed (see deploy/update.sh).
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import { fail, readJson } from '../http.js';
import { requireUser } from '../perms.js';

const TAG = /^v\d+\.\d+\.\d+$/;
export const cmpVersion = (a, b) => {
  const pa = String(a).replace(/^v/, '').split('.').map(Number), pb = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
};

/** Sections of CHANGELOG.md for versions newer than `current`. */
export function changesSince(md, current) {
  const out = [];
  let keep = false;
  for (const line of String(md).split('\n')) {
    const m = line.match(/^## \[(\d+\.\d+\.\d+)\]/);
    if (m) keep = cmpVersion(m[1], current) > 0;
    if (keep) out.push(line);
  }
  return out.join('\n').trim().slice(0, 20000);
}

export function register(r, app) {
  const cfg = app.cfg;
  const reqFile = path.join(cfg.dataDir, 'update-request');
  const updateDir = process.env.UPDATE_DIR || '/var/lib/dyson-nestbox-update';
  const pick = (name) => { const a = path.join(updateDir, name); return fs.existsSync(a) ? a : path.join(cfg.dataDir, name); };
  const statusFile = { toString: () => pick('update-status.json') };
  const logFile = { toString: () => pick('update.log') };
  let cache = null;

  // Single school: its admins (with two-step sign-in). Several schools: the platform owner only.
  const requireUpdater = (ctx) => {
    const u = requireUser(ctx, cfg.multiSchool ? ['platform'] : ['admin', 'platform']);
    if (!ctx.demo && u.role === 'admin' && !u.totp_enabled) fail(403, 'two_factor_required');
    return u;
  };
  const readStatus = () => {
    let status = null;
    try { status = JSON.parse(fs.readFileSync(String(statusFile), 'utf8')); } catch {}
    if (fs.existsSync(reqFile)) status = { ...(status || {}), state: 'queued' };
    let log = '';
    try { log = fs.readFileSync(String(logFile), 'utf8').split('\n').slice(-40).join('\n'); } catch {}
    return status ? { ...status, log } : null;
  };

  async function releases() {
    if (cache && Date.now() - cache.at < 10 * 60000) return cache;
    if (!cfg.updateRepo) return { at: Date.now(), tags: [], error: 'no_update_repo' };
    const u = new URL(cfg.updateRepo);
    const [, owner, repo] = u.pathname.split('/');
    const api = u.hostname === 'github.com' ? `https://api.github.com/repos/${owner}/${repo}/tags?per_page=50` : `${u.origin}/api/v1/repos/${owner}/${repo}/tags?limit=50`;
    const raw = (tag) => (u.hostname === 'github.com' ? `https://raw.githubusercontent.com/${owner}/${repo}/${tag}/CHANGELOG.md` : `${u.origin}/${owner}/${repo}/raw/tag/${tag}/CHANGELOG.md`);
    try {
      const res = await fetch(api, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json', 'User-Agent': 'dyson-nestbox' } });
      if (!res.ok) throw new Error('http ' + res.status);
      const tags = (await res.json()).map((x) => x.name).filter((n) => TAG.test(n)).sort((a, b) => cmpVersion(b, a));
      let changes = '';
      if (tags[0] && cmpVersion(tags[0], cfg.version) > 0) {
        const c = await fetch(raw(tags[0]), { signal: AbortSignal.timeout(8000) }).catch(() => null);
        if (c?.ok) changes = changesSince(await c.text(), cfg.version);
      }
      cache = { at: Date.now(), tags, changes };
    } catch (e) {
      cache = { at: Date.now(), tags: [], error: 'check_failed' };
    }
    return cache;
  }

  r.get('/api/admin/updates', async (ctx) => {
    requireUpdater(ctx);
    if (ctx.query.refresh) cache = null;
    const rel = await releases();
    const newer = rel.tags.filter((tag) => cmpVersion(tag, cfg.version) > 0);
    return {
      current: cfg.version, mode: cfg.webUpdates ? 'web' : 'manual', repo: cfg.updateRepo, latest: rel.tags[0] || null,
      newer, changes: rel.changes || '', checkedAt: new Date(rel.at).toISOString(), error: rel.error || null, status: readStatus(),
    };
  });

  r.post('/api/admin/updates/install', async (ctx) => {
    requireUpdater(ctx);
    if (ctx.demo) fail(403, 'not_available_in_demo');
    if (!cfg.webUpdates) fail(400, 'web_updates_off');
    const b = await readJson(ctx.req);
    const tag = String(b.tag || '');
    const rel = await releases();
    if (!TAG.test(tag) || !rel.tags.includes(tag) || cmpVersion(tag, cfg.version) <= 0) fail(400, 'bad_release');
    const st = readStatus();
    if (st && ['queued', 'running'].includes(st.state)) fail(409, 'update_running');
    fs.writeFileSync(reqFile, tag + '\n', { mode: 0o644 });
    app.audit(ctx, 'update_requested', `${cfg.version} → ${tag}`);
    return { ok: true, status: readStatus() };
  });
}
