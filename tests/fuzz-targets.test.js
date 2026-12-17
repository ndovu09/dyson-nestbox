// The coverage-guided fuzz targets in fuzz/targets (1.31.0) – run here without Jazzer.js, on their seeds and a few
// hundred random changes of them, so every pull request checks that each target still loads, its rules hold for
// good input (no false alarms), and the parsers it covers still pass. The deep runs are .github/workflows/fuzz.yml.
// To repeat a failure: FUZZ_SEED=<seed> node --test tests/fuzz-targets.test.js
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SEED = Number(process.env.FUZZ_SEED) || Math.floor(Math.random() * 2 ** 31);
const RUNS = Number(process.env.FUZZ_RUNS) || 150;

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** One random change, like a fuzzer's: flip a bit, set a byte, cut, insert, repeat a slice or splice two seeds. */
function mutate(buf, other, r) {
  const b = Buffer.from(buf), at = () => Math.floor(r() * (b.length + 1)), byte = () => Math.floor(r() * 256);
  switch (Math.floor(r() * 6)) {
    case 0: if (b.length) b[Math.min(at(), b.length - 1)] ^= 1 << Math.floor(r() * 8); return b;
    case 1: if (b.length) b[Math.min(at(), b.length - 1)] = [0, 0xff, 0x7f, 0x80, byte()][Math.floor(r() * 5)]; return b;
    case 2: return b.subarray(0, at());
    case 3: { const i = at(); return Buffer.concat([b.subarray(0, i), Buffer.from(Array.from({ length: 1 + Math.floor(r() * 8) }, byte)), b.subarray(i)]); }
    case 4: { const i = at(), j = Math.min(b.length, i + Math.floor(r() * 32)); return Buffer.concat([b.subarray(0, j), b.subarray(i, j), b.subarray(j)]); }
    default: return Buffer.concat([b.subarray(0, at()), other.subarray(Math.floor(r() * other.length))]);
  }
}

const targets = fs.readdirSync(path.join(root, 'fuzz/targets')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort();
// FUZZ_ONLY=<target> (set by .github/workflows/fuzz.yml) checks one target, so each fuzz job reports only its own.
const only = process.env.FUZZ_ONLY;

test('every fuzz target has seeds', () => {
  assert.ok(targets.length >= 8, targets.join(', '));
  for (const t of targets) assert.ok(fs.readdirSync(path.join(root, 'fuzz/seeds', t)).length, `fuzz/seeds/${t} is empty – run node fuzz/make-seeds.mjs`);
});

for (const t of targets.filter((x) => !only || x === only)) {
  test(`fuzz target ${t}: seeds and ${RUNS} random changes keep every rule (FUZZ_SEED=${SEED})`, async () => {
    const { fuzz } = await import(path.join(root, 'fuzz/targets', `${t}.js`));
    assert.equal(typeof fuzz, 'function');
    const dir = path.join(root, 'fuzz/seeds', t);
    const seeds = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f)));
    for (const s of seeds) fuzz(s);
    fuzz(Buffer.alloc(0));
    const r = rng(SEED + t.length);
    for (let n = 0; n < RUNS; n++) {
      let input = seeds[n % seeds.length];
      for (let k = 1 + Math.floor(r() * 4); k > 0; k--) input = mutate(input, seeds[Math.floor(r() * seeds.length)], r);
      try { fuzz(input); } catch (e) {
        throw new Error(`${t}: ${e.message} (FUZZ_SEED=${SEED}, change ${n}; input starts ${input.subarray(0, 64).toString('hex')})`);
      }
    }
  });
}

test('the Markdown rule reads an address as a browser does (1.35.2, a false alarm met by a random seed)', async () => {
  const { fuzz, browserReads } = await import(path.join(root, 'fuzz/targets/markdown.js'));
  // A "&" typed by the author stays a "&": a relative address, which no browser runs.
  assert.equal(browserReads('jav&amp;ascript:alert(0)'), 'jav&ascript:alert(0)');
  fuzz(Buffer.from('Read the [guide](/docs/guide.md) or [write to us](jav&ascript:alert(0)).'));
  // What a browser would run is still seen for what it is.
  assert.equal(browserReads('java&#x09;script:alert(1)'), 'javascript:alert(1)');
  assert.equal(browserReads('java&#10;script:alert(1)'), 'javascript:alert(1)');
  assert.equal(browserReads('javascript&colon;alert(1)'), 'javascript:alert(1)');
  assert.equal(browserReads('&#106;avascript:alert(1)'), 'javascript:alert(1)');
  assert.equal(browserReads(' \tjava\nscript:alert(1)'), 'javascript:alert(1)');
});
