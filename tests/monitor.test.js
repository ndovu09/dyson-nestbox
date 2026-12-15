// The server page's "Response" card can be traced (1.35.0): a request slower than a second, and any second-long
// pause, are written to the log with the route pattern – never the address itself, which can hold ids or tokens.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Monitor } from '../server/monitor.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-monitor-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const fakeApp = { cfg: { dataDir: dir }, db: { get: () => ({ n: 1 }) } };

function captureWarnings(fn) {
  const real = console.warn;
  const lines = [];
  console.warn = (...a) => lines.push(a.join(' '));
  try { fn(); } finally { console.warn = real; }
  return lines;
}

test('1.35.0: monitor – slow requests are logged by route, quick ones and long polls are not', () => {
  const m = new Monitor(fakeApp);
  const lines = captureWarnings(() => {
    m.request(200, 40, false, 'GET /api/me');
    m.request(200, 30000, true, 'GET /api/live/:id/signal');
    m.request(200, 1500, false, 'POST /api/login');
  });
  m.loop.disable();
  assert.equal(lines.length, 1);
  assert.match(lines[0], /slow request: POST \/api\/login took 1500 ms$/);
  assert.equal(m.reqs.slow, 1500);
  assert.equal(m.reqs.slowRoute, 'POST /api/login');
});

test('1.35.0: monitor – a second-long pause is logged with the slowest request of those seconds', () => {
  const m = new Monitor(fakeApp);
  m.loop.disable();
  m.loop = { percentile: () => 3276e6, reset() {}, disable() {} }; // a 3.3 s pause, as on the demo server
  captureWarnings(() => m.request(200, 3300, false, 'GET /api/admin/health'));
  const lines = captureWarnings(() => m.sample());
  assert.equal(lines.length, 1);
  assert.match(lines[0], /busy: answers were up to 3276 ms late .*slowest request: GET \/api\/admin\/health \(3300 ms\)/);
  assert.equal(m.reqs.slowRoute, '', 'the next 10 seconds start afresh');
  const quiet = captureWarnings(() => { m.loop.percentile = () => 20e6; m.sample(); });
  assert.deepEqual(quiet, []);
});
