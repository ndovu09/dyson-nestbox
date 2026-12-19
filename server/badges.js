// The project's OpenSSF results on the sign-in page (1.32.0), when PROJECT_BADGES=true (off by default).
// 1.35.0: also the OpenSSF Baseline level (from the same Best Practices answer) and REUSE compliance (FSFE).
//
// Visitors' browsers never contact another website for this: once a day the server itself asks the services
// for this project's current results (only over HTTPS, only their hosts – server/fetchout.js), keeps the
// last good answer in the meta table, and the sign-in page draws the badges from it. A link opens the full results.
// Nothing about the school, its users or its pupils is sent: the requests name only the project.
//
// 1.36.0: also Dyson-Roost, the project's own weekly check of the repository and the website. It is made by the same
// maintainer, so the page shows it apart from the independent results and says so. Its answer carries the date after
// which the result no longer counts; past that date the page stops showing it.
//
// DEBUGGING: the last answer is in the meta table under 'project_badges'; NESTBOX_DEBUG=jobs shows the daily run.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fetchOut } from './fetchout.js';
import { debug } from './debug.js';
import { publicSite } from './roostsite.js';

// This software's own entries. A fork that registers its own would change these.
export const BEST_PRACTICES_ID = 18089;
export const SCORECARD_REPO = 'github.com/ndovu09/dyson-nestbox';
export const ROOST_KEY = 'codeberg.org/ndovu09/dyson-nestbox'; // Dyson-Roost checks the repository on Codeberg
export const LINKS = Object.freeze({
  bestPractices: `https://www.bestpractices.dev/projects/${BEST_PRACTICES_ID}`,
  scorecard: `https://scorecard.dev/viewer/?uri=${SCORECARD_REPO}`,
  baseline: `https://www.bestpractices.dev/projects/${BEST_PRACTICES_ID}/baseline-1`,
  reuse: `https://api.reuse.software/info/${SCORECARD_REPO}`,
  roost: `https://roost.dyson-nestbox.fr/r/${ROOST_KEY}`,
});
const SOURCES = Object.freeze({
  bestPractices: { url: `https://www.bestpractices.dev/projects/${BEST_PRACTICES_ID}.json`, hosts: ['www.bestpractices.dev'] },
  scorecard: { url: `https://api.scorecard.dev/projects/${SCORECARD_REPO}`, hosts: ['api.scorecard.dev'] },
  // 1.35.0: REUSE is registered for the GitHub mirror, which holds the same commits as Codeberg.
  reuse: { url: `https://api.reuse.software/status/${SCORECARD_REPO}.json`, hosts: ['api.reuse.software'] },
  roost: { url: `https://roost.dyson-nestbox.fr/api/projects/${ROOST_KEY}`, hosts: ['roost.dyson-nestbox.fr'] }, // 1.36.0
});
const LEVELS = ['in_progress', 'passing', 'silver', 'gold'];
const ROOST_TIERS = ['working', 'bronze', 'silver', 'gold', 'platinum'];
const KEY = 'project_badges';

const pct = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : null);
const isoOrNull = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);

/** Only the fields the page shows, checked: anything unexpected gives null, never odd text on the sign-in page. */
export function parseBestPractices(json) {
  if (!json || typeof json !== 'object' || json.id !== BEST_PRACTICES_ID || !LEVELS.includes(json.badge_level)) return null;
  return {
    level: json.badge_level,
    passing: pct(json.badge_percentage_0), silver: pct(json.badge_percentage_1), gold: pct(json.badge_percentage_2),
    updated: isoOrNull(json.updated_at),
    baseline: parseBaseline(json),
  };
}

/** 1.35.0: the OpenSSF Baseline level reached (0–3) and how far into the next one, or null if the answer has none.
 *  `baseline_tiered_percentage` counts like the metal series: 88 = 88 % of level 1, 100 = level 1, 250 = level 2 and
 *  half of level 3. */
export function parseBaseline(json) {
  const t = Number(json?.baseline_tiered_percentage);
  if (!Number.isFinite(t) || t < 0 || t > 300) return null;
  const level = Math.min(3, Math.floor(t / 100));
  return { level, next: level === 3 ? null : Math.round(t - level * 100) };
}

/** 1.35.0: REUSE compliance of this project's latest commit, or null for anything else (still checking, unregistered). */
export function parseReuse(json) {
  if (!json || typeof json !== 'object' || !['compliant', 'non-compliant'].includes(json.status)) return null;
  return { compliant: json.status === 'compliant', commit: /^[0-9a-f]{40}$/.test(json.hash || '') ? json.hash : null };
}

/** 1.36.0: Dyson-Roost's result for this project: the level, the score out of 100 and the day the result runs out.
 *  null for another project, for a result that has run out ('expired') and for anything else unexpected. */
export function parseRoost(json) {
  const p = json?.project;
  if (!p || typeof p !== 'object' || p.key !== ROOST_KEY || !ROOST_TIERS.includes(p.tier)) return null;
  const score = typeof p.score === 'number' ? p.score : NaN;
  const expires = isoOrNull(p.expires);
  if (!Number.isFinite(score) || score < 0 || score > 100 || !expires) return null;
  return { tier: p.tier, score: Math.round(score), date: isoOrNull(p.checkedAt), expires };
}

export function parseScorecard(json) {
  if (!json || typeof json !== 'object' || json.repo?.name !== SCORECARD_REPO) return null;
  const score = Number(json.score);
  if (!Number.isFinite(score) || score < 0 || score > 10) return null;
  return { score: Math.round(score * 10) / 10, date: isoOrNull(json.date) };
}

/** Asks the four services; keeps the previous answer for any that fails. Returns what is stored now. */
export async function refreshBadges(app, only = null) {
  const stored = readBadges(app.db) || {};
  const next = { ...stored };
  for (const [name, parse] of [['bestPractices', parseBestPractices], ['scorecard', parseScorecard], ['reuse', parseReuse], ['roost', parseRoost]]) {
    if (only && !only.includes(name)) continue; // 1.37.1: a server with its own Dyson-Roost badge asks for the project's result too
    try {
      const buf = await fetchOut(SOURCES[name].url, { hosts: SOURCES[name].hosts, maxBytes: 512 * 1024, timeoutMs: 20000, accept: 'application/json' });
      const parsed = parse(JSON.parse(buf.toString('utf8')));
      if (parsed) next[name] = { ...parsed, checked: new Date().toISOString() };
      else debug('jobs', 'badges: unexpected answer from', name);
    } catch (e) {
      debug('jobs', 'badges:', name, e.code || e.message);
    }
  }
  app.db.meta(KEY, JSON.stringify(next));
  return next;
}

export function readBadges(db) {
  try { return JSON.parse(db.meta(KEY) || 'null'); } catch { return null; }
}

/** What /api/public/school adds for the sign-in page, or null when switched off or nothing is known yet. */
export function publicBadges(cfg, db) {
  const site = publicSite(cfg, db); // 1.37.0: this server's own Dyson-Roost level, when its admin switched that on
  const b = readBadges(db);
  const roost = b?.roost && Date.parse(b.roost.expires) > Date.now() ? b.roost : null; // 1.36.0: a result that ran out is not shown
  // 1.37.1: a server with its own badge shows both Dyson-Roost results, the project's and its own, also when the
  // other project results are switched off.
  if (!cfg.projectBadges) return site ? { bestPractices: null, baseline: null, scorecard: null, reuse: null, roost: roost ? { tier: roost.tier, score: roost.score, checked: roost.checked, url: LINKS.roost } : null, site } : null;
  if (!b?.bestPractices && !b?.scorecard && !b?.reuse && !roost && !site) return null;
  const base = b?.bestPractices?.baseline;
  return {
    bestPractices: b?.bestPractices ? { level: b.bestPractices.level, passing: b.bestPractices.passing, checked: b.bestPractices.checked, url: LINKS.bestPractices } : null,
    baseline: base ? { level: base.level, next: base.next, checked: b.bestPractices.checked, url: LINKS.baseline } : null,
    scorecard: b?.scorecard ? { score: b.scorecard.score, checked: b.scorecard.checked, url: LINKS.scorecard } : null,
    reuse: b?.reuse ? { compliant: b.reuse.compliant, checked: b.reuse.checked, url: LINKS.reuse } : null,
    roost: roost ? { tier: roost.tier, score: roost.score, checked: roost.checked, url: LINKS.roost } : null,
    site,
  };
}
