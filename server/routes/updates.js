// Updates from the admin page. The web app never runs as root and cannot change its own
// code. It only checks the project's releases and, when an admin presses "Install", writes
// the chosen release name (for example v0.6.0) to DATA_DIR/update-request. A small systemd
// unit running as root (deploy/nestbox-update.path) notices the file and runs
// deploy/web-update.sh, which only accepts a newer release tag from the project's own
// repository and then runs deploy/update.sh (backup → install → restart → check → roll back
// on failure). 1.45.0: when the project's host cannot be reached, its mirror (UPDATE_FALLBACK_REPO) is asked
// instead; deploy/fetch-releases.sh does the same for the git copy. Progress is written to /var/lib/dyson-nestbox-update/update-status.json (1.16.1: a folder
// only root can change; before 1.16.1 it was DATA_DIR) and releases must be signed (see deploy/update.sh).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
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

/** 1.37.1: why the code host could not be asked for the releases, in a few fixed words the page can explain.
 *  rate_limited (429, with the time to try again when the host gives one), host_error (5xx), not_found (404),
 *  refused (other answers), timeout (no answer in 8 seconds), unreachable (no connection), bad_answer (not a list). */
export function whyFailed(e, now = Date.now()) {
  if (e?.http) {
    const code = Number(e.http);
    const out = { code, reason: code === 429 ? 'rate_limited' : code >= 500 ? 'host_error' : code === 404 ? 'not_found' : 'refused' };
    const ra = String(e.retryAfter ?? '').trim();
    const secs = /^\d{1,6}$/.test(ra) ? Number(ra) : ra && !Number.isNaN(Date.parse(ra)) ? Math.round((Date.parse(ra) - now) / 1000) : 0;
    if (code === 429 && secs > 0 && secs <= 86400) out.retryAt = new Date(now + secs * 1000).toISOString();
    return out;
  }
  if (e?.reason) return { reason: e.reason };
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError') return { reason: 'timeout' };
  if (e instanceof SyntaxError) return { reason: 'bad_answer' };
  return { reason: 'unreachable' };
}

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
  let lastGood = null; // 1.37.1: the releases seen the last time the code host answered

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

  // Asks one code host (a Forgejo/Gitea project such as Codeberg, or GitHub) for its release tags and, when there is
  // a newer one, what is new in it. Throws with the fields whyFailed() reads.
  async function ask(repoUrl) {
    const u = new URL(repoUrl);
    const [, owner, repo] = u.pathname.split('/');
    const api = u.hostname === 'github.com' ? `https://api.github.com/repos/${owner}/${repo}/tags?per_page=50` : `${u.origin}/api/v1/repos/${owner}/${repo}/tags?limit=50`;
    const raw = (tag) => (u.hostname === 'github.com' ? `https://raw.githubusercontent.com/${owner}/${repo}/${tag}/CHANGELOG.md` : `${u.origin}/${owner}/${repo}/raw/tag/${tag}/CHANGELOG.md`);
    const res = await fetch(api, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json', 'User-Agent': 'dyson-nestbox' } });
    if (!res.ok) throw Object.assign(new Error('http ' + res.status), { http: res.status, retryAfter: res.headers.get('retry-after') });
    const list = await res.json();
    if (!Array.isArray(list)) throw Object.assign(new Error('not a list'), { reason: 'bad_answer' });
    const tags = list.map((x) => x?.name).filter((n) => TAG.test(n)).sort((a, b) => cmpVersion(b, a));
    let changes = '';
    if (tags[0] && cmpVersion(tags[0], cfg.version) > 0) {
      const c = await fetch(raw(tags[0]), { signal: AbortSignal.timeout(8000) }).catch(() => null);
      if (c?.ok) changes = changesSince(await c.text(), cfg.version);
    }
    return { tags, changes, host: u.hostname };
  }
  const apiHost = (repoUrl) => (new URL(repoUrl).hostname === 'github.com' ? 'api.github.com' : new URL(repoUrl).hostname);

  async function releases() {
    if (cache && Date.now() - cache.at < 10 * 60000) return cache;
    if (!cfg.updateRepo) return { at: Date.now(), tags: [], error: 'no_update_repo' };
    try {
      cache = { at: Date.now(), ...(await ask(cfg.updateRepo)) };
      lastGood = cache.tags.length ? { tags: cache.tags, at: cache.at } : null;
    } catch (e) {
      // 1.37.1: say why, so "try again later" is not the only thing an admin has to go on. The releases last seen
      // stay on the page (marked as such); nothing is installed from them unless the code host confirms the tag.
      const primary = { ...whyFailed(e), host: apiHost(cfg.updateRepo) };
      // 1.45.0: then ask the mirror, if there is one. Its list is only a list: the server installs a tag only after
      // deploy/update.sh has checked its signature, and refuses a tag that differs from one it already has.
      if (cfg.updateFallbackRepo) {
        try {
          cache = { at: Date.now(), ...(await ask(cfg.updateFallbackRepo)), mirror: true, primary };
          lastGood = cache.tags.length ? { tags: cache.tags, at: cache.at } : lastGood;
          return cache;
        } catch (e2) {
          cache = { at: Date.now(), tags: [], error: 'check_failed', ...primary, lastGood, mirrorFailed: { ...whyFailed(e2), host: new URL(cfg.updateFallbackRepo).hostname } };
          return cache;
        }
      }
      cache = { at: Date.now(), tags: [], error: 'check_failed', ...primary, lastGood };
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
      // 1.37.1: why the check failed, and what was known the last time it worked
      reason: rel.reason || null, code: rel.code || null, host: rel.host || null, retryAt: rel.retryAt || null,
      lastSeen: rel.lastGood ? { latest: rel.lastGood.tags[0], newer: cmpVersion(rel.lastGood.tags[0], cfg.version) > 0, at: new Date(rel.lastGood.at).toISOString() } : null,
      // 1.45.0: the mirror asked when the project's own host could not be (UPDATE_FALLBACK_REPO), and whether it was used
      fallbackRepo: cfg.updateFallbackRepo || null, source: rel.host || null, mirror: !!rel.mirror, primary: rel.primary || null, mirrorFailed: rel.mirrorFailed || null,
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
