// The project's OpenSSF results on the sign-in page (1.32.0, server/badges.js): off by default, only the checked
// fields of the two services' answers are kept, a failed check keeps the last good answer, and only these two hosts.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { loadConfig } from '../server/config.js';
import { createApp } from '../server/app.js';
import { parseBestPractices, parseScorecard, refreshBadges, publicBadges, BEST_PRACTICES_ID, SCORECARD_REPO } from '../server/badges.js';

const dirs = [];
function makeApp(overrides = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-badges-'));
  dirs.push(dir);
  return createApp(loadConfig({ dataDir: dir, baseUrl: 'http://localhost', jobsEnabled: false, demoEnabled: false, starterBooksSha256: '', ...overrides }));
}
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

const BP = { id: BEST_PRACTICES_ID, name: 'dyson-nestbox', badge_level: 'passing', badge_percentage_0: 100, badge_percentage_1: 15, badge_percentage_2: 13, updated_at: '2026-12-13T09:24:45.322Z' };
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
  assert.deepEqual(parseBestPractices(BP), { level: 'passing', passing: 100, silver: 15, gold: 13, updated: '2026-12-13T09:24:45.322Z' });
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
  const stub = stubFetch({ 'www.bestpractices.dev': BP, 'api.scorecard.dev': SC });
  try {
    await refreshBadges(off);
    assert.equal(publicBadges(off.cfg, off.db), null, 'switched off: nothing on the page, even with stored results');
    const on = makeApp({ projectBadges: true });
    assert.equal(publicBadges(on.cfg, on.db), null, 'nothing known yet');
    stub.asked.length = 0;
    await refreshBadges(on);
    assert.deepEqual(stub.asked.map((u) => new URL(u).hostname).sort(), ['api.scorecard.dev', 'www.bestpractices.dev'], 'only the two OpenSSF hosts');
    assert.ok(stub.asked.every((u) => u.startsWith('https://')));
    const b = publicBadges(on.cfg, on.db);
    assert.equal(b.bestPractices.level, 'passing');
    assert.equal(b.bestPractices.url, `https://www.bestpractices.dev/projects/${BEST_PRACTICES_ID}`);
    assert.equal(b.scorecard.score, 6);
    assert.equal(b.scorecard.url, `https://scorecard.dev/viewer/?uri=${SCORECARD_REPO}`);

    // A failed or odd answer keeps yesterday's result
    stub.restore();
    const bad = stubFetch({ 'www.bestpractices.dev': new Error('offline'), 'api.scorecard.dev': '{"score":"broken"' });
    await refreshBadges(on);
    bad.restore();
    assert.equal(publicBadges(on.cfg, on.db).bestPractices.level, 'passing');
    assert.equal(publicBadges(on.cfg, on.db).scorecard.score, 6);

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
