// The project's OpenSSF results on the sign-in page (1.32.0, server/badges.js): off by default, only the checked
// fields of the two services' answers are kept, a failed check keeps the last good answer, and only these two hosts.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { loadConfig } from '../server/config.js';
import { createApp } from '../server/app.js';
import { parseBestPractices, parseScorecard, parseBaseline, parseReuse, parseRoost, refreshBadges, publicBadges, BEST_PRACTICES_ID, SCORECARD_REPO, ROOST_KEY } from '../server/badges.js';

const dirs = [];
function makeApp(overrides = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-badges-'));
  dirs.push(dir);
  return createApp(loadConfig({ dataDir: dir, baseUrl: 'http://localhost', jobsEnabled: false, demoEnabled: false, starterBooksSha256: '', ...overrides }));
}
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

const BP = { id: BEST_PRACTICES_ID, name: 'dyson-nestbox', badge_level: 'passing', badge_percentage_0: 100, badge_percentage_1: 15, badge_percentage_2: 13, updated_at: '2026-12-13T09:24:45.322Z' };
const BP_BASE = { ...BP, badge_level: 'silver', baseline_tiered_percentage: 88 };
const RE = { hash: '0bb105a6c87a628400e91f8ea8a45e637f0cdf2e', last_access: '2026-12-15T20:57:14.387874', lint_code: 0, status: 'compliant' };
const SC = { date: '2026-12-13T09:34:07Z', score: 6, repo: { name: SCORECARD_REPO, commit: 'abc' }, checks: [] };

/** Replaces fetch with fixed answers for the two hosts, and records every address asked. */
function stubFetch(answers) {
  const real = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    asked.push(u);
    const a = answers[new URL(u).hostname];
    if (a instanceof Error) throw a;
    return new Response(typeof a === 'string' ? a : JSON.stringify(a), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  return { asked, restore: () => { globalThis.fetch = real; } };
}

test('1.32.0: badges – only well-formed answers about this project are kept', () => {
  assert.deepEqual(parseBestPractices(BP), { level: 'passing', passing: 100, silver: 15, gold: 13, updated: '2026-12-13T09:24:45.322Z', baseline: null });
  assert.equal(parseBestPractices({ ...BP, id: 1 }), null, 'another project');
  assert.equal(parseBestPractices({ ...BP, badge_level: '<script>' }), null, 'unknown level');
  assert.equal(parseBestPractices('passing'), null);
  assert.equal(parseBestPractices({ ...BP, badge_percentage_0: 'x' }).passing, null);
  assert.equal(parseBestPractices({ ...BP, badge_percentage_0: 250 }).passing, 100);
  assert.deepEqual(parseScorecard(SC), { score: 6, date: '2026-12-13T09:34:07.000Z' });
  assert.equal(parseScorecard({ ...SC, score: 6.94 }).score, 6.9);
  assert.equal(parseScorecard({ ...SC, score: 11 }), null);
  assert.equal(parseScorecard({ ...SC, score: 'high' }), null);
  assert.equal(parseScorecard({ ...SC, repo: { name: 'github.com/someone/else' } }), null, 'another repository');
});

test('1.32.0: badges – off by default; when on, the sign-in page gets them without any outside request', async () => {
  const off = makeApp();
  assert.equal(off.cfg.projectBadges, false);
  const stub = stubFetch({ 'www.bestpractices.dev': BP, 'api.scorecard.dev': SC, 'api.reuse.software': RE });
  try {
    await refreshBadges(off);
    assert.equal(publicBadges(off.cfg, off.db), null, 'switched off: nothing on the page, even with stored results');
    const on = makeApp({ projectBadges: true });
    assert.equal(publicBadges(on.cfg, on.db), null, 'nothing known yet');
    stub.asked.length = 0;
    await refreshBadges(on);
    assert.deepEqual(stub.asked.map((u) => new URL(u).hostname).sort(), ['api.reuse.software', 'api.scorecard.dev', 'roost.dyson-nestbox.fr', 'www.bestpractices.dev'], 'only these four hosts (1.35.0: REUSE; 1.36.0: Dyson-Roost)');
    assert.ok(stub.asked.every((u) => u.startsWith('https://')));
    const b = publicBadges(on.cfg, on.db);
    assert.equal(b.bestPractices.level, 'passing');
    assert.equal(b.bestPractices.url, `https://www.bestpractices.dev/projects/${BEST_PRACTICES_ID}`);
    assert.equal(b.scorecard.score, 6);
    assert.equal(b.scorecard.url, `https://scorecard.dev/viewer/?uri=${SCORECARD_REPO}`);

    // A failed or odd answer keeps yesterday's result
    stub.restore();
    const bad = stubFetch({ 'www.bestpractices.dev': new Error('offline'), 'api.scorecard.dev': '{"score":"broken"', 'api.reuse.software': { status: 'checking' } });
    await refreshBadges(on);
    bad.restore();
    assert.equal(publicBadges(on.cfg, on.db).bestPractices.level, 'passing');
    assert.equal(publicBadges(on.cfg, on.db).scorecard.score, 6);
    assert.equal(publicBadges(on.cfg, on.db).reuse.compliant, true, 'a REUSE answer still being checked keeps the last one');

    // The sign-in page's public information carries them
    const server = http.createServer(on.handle);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/public/school`);
    const info = await res.json();
    server.close();
    assert.equal(info.badges.bestPractices.level, 'passing');
    assert.equal(info.badges.scorecard.score, 6);
  } finally {
    stub.restore();
  }
});

test('1.35.0: badges – the OpenSSF Baseline level and REUSE compliance', async () => {
  assert.deepEqual(parseBaseline({ baseline_tiered_percentage: 88 }), { level: 0, next: 88 });
  assert.deepEqual(parseBaseline({ baseline_tiered_percentage: 100 }), { level: 1, next: 0 });
  assert.deepEqual(parseBaseline({ baseline_tiered_percentage: 250 }), { level: 2, next: 50 });
  assert.deepEqual(parseBaseline({ baseline_tiered_percentage: 300 }), { level: 3, next: null });
  assert.equal(parseBaseline({}), null, 'an answer without Baseline fields');
  assert.equal(parseBaseline({ baseline_tiered_percentage: 301 }), null);
  assert.equal(parseBaseline({ baseline_tiered_percentage: '<b>' }), null);
  assert.deepEqual(parseReuse(RE), { compliant: true, commit: RE.hash });
  assert.deepEqual(parseReuse({ status: 'non-compliant', hash: 'x' }), { compliant: false, commit: null });
  assert.equal(parseReuse({ status: 'checking' }), null);
  assert.equal(parseReuse({ status: '<script>' }), null);
  assert.equal(parseReuse('compliant'), null);

  const on = makeApp({ projectBadges: true });
  const stub = stubFetch({ 'www.bestpractices.dev': BP_BASE, 'api.scorecard.dev': SC, 'api.reuse.software': RE });
  try {
    await refreshBadges(on);
  } finally {
    stub.restore();
  }
  assert.ok(stub.asked.some((u) => u === `https://api.reuse.software/status/${SCORECARD_REPO}.json`));
  const b = publicBadges(on.cfg, on.db);
  assert.equal(b.bestPractices.level, 'silver');
  assert.deepEqual({ level: b.baseline.level, next: b.baseline.next }, { level: 0, next: 88 });
  assert.equal(b.baseline.url, `https://www.bestpractices.dev/projects/${BEST_PRACTICES_ID}/baseline-1`);
  assert.equal(b.reuse.compliant, true);
  assert.equal(b.reuse.url, `https://api.reuse.software/info/${SCORECARD_REPO}`);
  assert.ok(!('commit' in b.reuse), 'the page gets only what it shows');
});

test('1.36.0: badges – Dyson-Roost, the project\u2019s own check, with a result that runs out', async () => {
  const soon = new Date(Date.now() + 30 * 86400000).toISOString();
  const RO = { project: { key: ROOST_KEY, url: `https://${ROOST_KEY}`, status: 'ok', tier: 'working', score: 92, checkedAt: '2026-12-18T17:05:00.000Z', expires: soon, provisional: true }, report: { checks: [] }, history: [] };
  assert.deepEqual(parseRoost(RO), { tier: 'working', score: 92, date: '2026-12-18T17:05:00.000Z', expires: soon });
  assert.equal(parseRoost({ project: { ...RO.project, tier: 'gold', score: 90.6 } }).score, 91);
  assert.equal(parseRoost({ project: { ...RO.project, key: 'codeberg.org/someone/else' } }), null, 'another project');
  assert.equal(parseRoost({ project: { ...RO.project, tier: 'expired' } }), null, 'a result that has run out');
  assert.equal(parseRoost({ project: { ...RO.project, tier: '<script>' } }), null);
  assert.equal(parseRoost({ project: { ...RO.project, score: '92' } }), null);
  assert.equal(parseRoost({ project: { ...RO.project, score: 101 } }), null);
  assert.equal(parseRoost({ project: { ...RO.project, expires: 'soon' } }), null);
  assert.equal(parseRoost({ project: { ...RO.project, tier: null, score: null } }), null, 'listed but not checked yet');
  assert.equal(parseRoost([]), null);

  const on = makeApp({ projectBadges: true });
  let stub = stubFetch({ 'roost.dyson-nestbox.fr': RO });
  try { await refreshBadges(on); } finally { stub.restore(); }
  assert.ok(stub.asked.includes(`https://roost.dyson-nestbox.fr/api/projects/${ROOST_KEY}`));
  let b = publicBadges(on.cfg, on.db);
  assert.deepEqual({ tier: b.roost.tier, score: b.roost.score, url: b.roost.url }, { tier: 'working', score: 92, url: `https://roost.dyson-nestbox.fr/r/${ROOST_KEY}` });
  assert.ok(b.roost.checked, 'when this server asked');
  assert.deepEqual(Object.keys(b.roost).sort(), ['checked', 'score', 'tier', 'url'], 'the page gets only what it shows');
  assert.equal(b.bestPractices, null, 'the card can show Dyson-Roost alone');

  // Dyson-Roost does not answer: the last result stays, until the day it runs out.
  stub = stubFetch({ 'roost.dyson-nestbox.fr': new Error('offline') });
  try { await refreshBadges(on); } finally { stub.restore(); }
  assert.equal(publicBadges(on.cfg, on.db).roost.score, 92);
  const kept = JSON.parse(on.db.meta('project_badges'));
  kept.roost.expires = new Date(Date.now() - 1000).toISOString();
  on.db.meta('project_badges', JSON.stringify(kept));
  assert.equal(publicBadges(on.cfg, on.db), null, 'run out, and nothing else known: no card');
  kept.scorecard = { score: 7.1, checked: new Date().toISOString() };
  on.db.meta('project_badges', JSON.stringify(kept));
  b = publicBadges(on.cfg, on.db);
  assert.equal(b.roost, null, 'run out: not shown');
  assert.equal(b.scorecard.score, 7.1);
});
