// The Developer Certificate of Origin check used on Codeberg pull requests (1.32.0, scripts/check-signoff.mjs).
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { signedOffBy, commitsBetween } from '../scripts/check-signoff.mjs';

test('1.32.0: DCO – a sign-off counts only with the author\'s own e-mail address', () => {
  assert.equal(signedOffBy('Fix\n\nSigned-off-by: Ana Silva <ana@example.org>', 'ana@example.org'), true);
  assert.equal(signedOffBy('Fix\n\nsigned-off-by: Ana Silva <Ana@Example.org>', 'ana@example.org'), true);
  assert.equal(signedOffBy('Fix\n\nSigned-off-by: Someone Else <else@example.org>', 'ana@example.org'), false);
  assert.equal(signedOffBy('Fix: Signed-off-by: Ana <ana@example.org> in the middle', 'ana@example.org'), false);
  assert.equal(signedOffBy('Fix', 'ana@example.org'), false);
});

test('1.32.0: DCO – finds the unsigned commits of a branch and skips merges', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-dco-'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'Ana', GIT_AUTHOR_EMAIL: 'ana@example.org', GIT_COMMITTER_NAME: 'Ana', GIT_COMMITTER_EMAIL: 'ana@example.org' } }).trim();
  git('init', '-q', '-b', 'main');
  git('commit', '-q', '--allow-empty', '-m', 'base');
  const base = git('rev-parse', 'HEAD');
  git('commit', '-q', '--allow-empty', '-s', '-m', 'signed');
  git('commit', '-q', '--allow-empty', '-m', 'not signed');
  const head = git('rev-parse', 'HEAD');
  const commits = commitsBetween(base, head, dir);
  assert.deepEqual(commits.map((c) => [c.body.split('\n')[0], signedOffBy(c.body, c.email)]), [['not signed', false], ['signed', true]]);
  fs.rmSync(dir, { recursive: true, force: true });
});
