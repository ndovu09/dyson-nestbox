// What the build pulls in from outside stays pinned (1.34.0): every GitHub Action by commit, the container base
// image by digest, and the CI-only tools (Jazzer.js and fast-check for fuzzing, mobsfscan for the Android scan) by
// version and hash. A change that loosens one of these fails here, before OpenSSF Scorecard's Pinned-Dependencies
// check would notice. See docs/security/threat-model.md ("OpenSSF Scorecard").
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const workflows = fs.readdirSync(path.join(ROOT, '.github/workflows')).filter((f) => /\.ya?ml$/.test(f))
  .map((f) => [`.github/workflows/${f}`, read(`.github/workflows/${f}`)]);

// The OpenSSF SLSA generator must be called by its release tag (it refuses to run from a commit).
const TAG_ALLOWED = /^slsa-framework\/slsa-github-generator\/\.github\/workflows\/[\w.-]+@v\d+\.\d+\.\d+$/;

test('every GitHub Action is pinned to a full commit', () => {
  for (const [file, text] of workflows) {
    for (const [, ref] of text.matchAll(/^\s*(?:-\s*)?uses:\s*([^\s#]+)/gm)) {
      if (ref.startsWith('./') || TAG_ALLOWED.test(ref)) continue;
      assert.match(ref, /@[0-9a-f]{40}$/, `${file}: ${ref} is not pinned to a commit`);
    }
  }
});

test('CI installs only from lockfiles and hashes', () => {
  for (const [file, text] of workflows) {
    const runs = text.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
    assert.doesNotMatch(runs, /\bnpm (install|i)\b|\bnpx (?!--no-install)/, `${file}: use npm ci with a lockfile`);
    for (const [line] of runs.matchAll(/^.*\bpip3? install\b.*$/gm)) {
      assert.match(line, /--require-hashes/, `${file}: pip install without --require-hashes`);
    }
  }
  const pkg = JSON.parse(read('fuzz/package.json'));
  const lock = JSON.parse(read('fuzz/package-lock.json'));
  for (const [name, version] of Object.entries(pkg.devDependencies)) {
    assert.equal(lock.packages[`node_modules/${name}`]?.version, version, `fuzz/package-lock.json has ${name} ${version}`);
  }
  for (const [where, p] of Object.entries(lock.packages)) {
    if (where && !p.link) assert.ok(p.integrity, `fuzz/package-lock.json: ${where} has a hash`);
  }
  const req = read('.github/requirements/mobsfscan-requirements.txt');
  const pins = req.split('\n').filter((l) => /^[A-Za-z0-9]/.test(l));
  assert.ok(pins.some((l) => l.startsWith('mobsfscan==')), 'mobsfscan is listed');
  for (const l of pins) assert.match(l, /^[\w.-]+(\[[\w,]+\])?==[\w.]+ \\$/, `pinned by version: ${l}`);
  assert.equal(req.match(/--hash=sha256:[0-9a-f]{64}/g)?.length >= pins.length, true, 'every package has a hash');
});

test('the container base image is pinned by digest', () => {
  try {
    execFileSync('bash', ['scripts/pin-images.sh', '--check'], { cwd: ROOT, encoding: 'utf8' });
  } catch (e) {
    assert.fail(`${e.stdout || e.message}\nRun scripts/pin-images.sh (needs the internet) and commit the Dockerfile.`);
  }
});
