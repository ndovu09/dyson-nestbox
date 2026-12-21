// 1.47.0: deploy/check-release.sh – update.sh installs only a Dyson-Nestbox release, never an older one by accident.
// The weekly review of 21 December 2026 found a signed Dyson-Roost tag (v0.4.1) on a Dyson-Nestbox commit.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(import.meta.dirname, '../deploy/check-release.sh');

test('1.47.0: a tag of another project, an older or the same version are refused; --downgrade allows going back', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-check-'));
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.org', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.org' };
  const git = (...a) => execFileSync('git', a, { cwd: dir, env, encoding: 'utf8' }).trim();
  const release = (version, tag = 'v' + version, message = 'Dyson-Nestbox ' + version) => {
    fs.writeFileSync(path.join(dir, 'package.json'), `{\n  "name": "dyson-nestbox",\n  "version": "${version}",\n  "type": "module"\n}\n`);
    git('add', '-A'); git('commit', '-q', '--allow-empty', '-m', 'Release ' + version);
    if (tag) git('tag', '-a', tag, '-m', message);
    return git('rev-parse', 'HEAD');
  };
  const check = (tag, old, down = '0') => {
    const r = spawnSync('sh', [SCRIPT, tag, old, down], { cwd: dir, env, encoding: 'utf8' });
    return { rc: r.status, out: r.stdout + r.stderr };
  };
  try {
    git('init', '-q', '-b', 'main');
    const v145 = release('1.45.0');
    release('1.45.0', 'v0.4.1', 'Dyson-Roost 0.4.1'); // the slip: another project's tag on a Dyson-Nestbox commit
    const v146 = release('1.46.0');
    release('1.47.0');

    let r = check('v1.47.0', v146);
    assert.equal(r.rc, 0, r.out);
    r = check('v0.4.1', v145);
    assert.equal(r.rc, 1);
    assert.match(r.out, /v0\.4\.1 is not a Dyson-Nestbox release \(its package\.json says 1\.45\.0\)/);
    r = check('v0.4.1', v145, '1');
    assert.equal(r.rc, 1, '--downgrade does not make another project\'s tag a release');
    r = check('v1.45.0', v146);
    assert.equal(r.rc, 1);
    assert.match(r.out, /not newer than the version running now \(1\.46\.0\)/);
    assert.match(r.out, /--downgrade/);
    r = check('v1.45.0', v146, '1');
    assert.equal(r.rc, 0, r.out);
    assert.match(r.out, /Going back on purpose: 1\.46\.0 → 1\.45\.0/);
    // Same version, other code (a tag that would move a running release) – refused too.
    git('checkout', '-q', '-b', 'other', v145);
    release('1.46.0', null); // the same version number, other code, no tag of its own
    const other146 = git('rev-parse', 'HEAD');
    r = check('v1.46.0', other146);
    assert.equal(r.rc, 1);
    // Version numbers are compared as numbers: 1.100.0 is newer than 1.99.0.
    git('checkout', '-q', 'main');
    const v199 = release('1.99.0');
    release('1.100.0');
    assert.equal(check('v1.100.0', v199).rc, 0);
    assert.equal(check('v1.99.0', git('rev-parse', 'HEAD')).rc, 1);
    // Not a release name, or a missing tag.
    assert.equal(check('main', v199).rc, 1);
    assert.match(check('v9.9.9', v199).out, /package\.json says no version/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
