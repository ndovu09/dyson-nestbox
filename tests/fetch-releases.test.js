// 1.45.0: deploy/fetch-releases.sh – release tags from the project's repository, and from its mirror only when the
// project cannot be reached. Real git repositories in a temporary folder; the official https addresses are pointed
// at them with git's url.<base>.insteadOf, so the script runs exactly as on a server.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(import.meta.dirname, '../deploy/fetch-releases.sh');
const OFFICIAL = 'https://codeberg.org/ndovu09/dyson-nestbox';
const MIRROR = 'https://github.com/ndovu09/dyson-nestbox';

test('1.45.0: release tags come from the project, or from its mirror when the project cannot be reached', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-fetch-'));
  const base = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.org', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.org' };
  const git = (cwd, ...a) => execFileSync('git', a, { cwd, env: base, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  try {
    const project = path.join(tmp, 'project.git'), mirror = path.join(tmp, 'mirror.git'), work = path.join(tmp, 'work'), server = path.join(tmp, 'server');
    git(tmp, 'init', '-q', '--bare', '-b', 'main', project);
    git(tmp, 'init', '-q', '--bare', '-b', 'main', mirror);
    git(tmp, 'init', '-q', '-b', 'main', work);
    const release = (v, text = v) => { fs.writeFileSync(path.join(work, 'VERSION'), text); git(work, 'add', '-A'); git(work, 'commit', '-q', '-m', text); git(work, 'tag', '-a', v, '-m', 'Release ' + v); };
    release('v1.0.0'); release('v1.1.0');
    git(work, 'push', '-q', project, 'main', 'v1.0.0', 'v1.1.0');
    git(work, 'push', '-q', mirror, 'main', 'v1.0.0', 'v1.1.0');
    git(tmp, 'clone', '-q', '--no-tags', project, server);
    git(server, 'remote', 'set-url', 'origin', OFFICIAL);
    const envFile = path.join(tmp, 'nestbox.env');

    // up: is Codeberg reachable? mirrorUp: is GitHub? env: the settings file (null = none)
    const run = ({ up = true, mirrorUp = true, env = null, extra = [] } = {}) => {
      if (env === null) fs.rmSync(envFile, { force: true }); else fs.writeFileSync(envFile, env);
      const map = [[up ? 'file://' + project : 'file://' + path.join(tmp, 'gone.git'), OFFICIAL], [mirrorUp ? 'file://' + mirror : 'file://' + path.join(tmp, 'gone.git'), MIRROR], ...extra];
      const cfg = { GIT_CONFIG_COUNT: String(map.length) };
      map.forEach(([to, from], i) => { cfg[`GIT_CONFIG_KEY_${i}`] = `url.${to}.insteadOf`; cfg[`GIT_CONFIG_VALUE_${i}`] = from; });
      const r = spawnSync('sh', [SCRIPT], { env: { ...base, ...cfg, APP_DIR: server, ENV_FILE: envFile }, encoding: 'utf8' });
      return { rc: r.status, out: r.stdout + r.stderr };
    };
    const tags = () => git(server, 'tag', '-l').split('\n').filter(Boolean);
    const tagId = (t) => git(server, 'rev-parse', `refs/tags/${t}`);
    const leftovers = () => git(server, 'for-each-ref', 'refs/nestbox-mirror/');

    // 1. Codeberg answers: everything from there, the mirror is not asked.
    let r = run();
    assert.equal(r.rc, 0, r.out);
    assert.match(r.out, /Releases from: codeberg\.org$/m);
    assert.deepEqual(tags(), ['v1.0.0', 'v1.1.0']);

    // 2. Codeberg down, the mirror has a new release: it is added, and the page says where it came from.
    release('v1.2.0');
    git(work, 'push', '-q', mirror, 'main', 'v1.2.0');
    r = run({ up: false });
    assert.equal(r.rc, 0, r.out);
    assert.match(r.out, /codeberg\.org could not be reached/);
    assert.match(r.out, /New from the mirror: v1\.2\.0/);
    assert.match(r.out, /Releases from: github\.com \(mirror, because codeberg\.org could not be reached\)/);
    assert.deepEqual(tags(), ['v1.0.0', 'v1.1.0', 'v1.2.0']);
    assert.equal(tagId('v1.2.0'), git(work, 'rev-parse', 'refs/tags/v1.2.0'), 'the same tag object, signature and all');
    assert.equal(leftovers(), '', 'nothing but release tags is kept');

    // 3. Names that are not releases are ignored.
    git(work, 'tag', '-a', 'v1.4.0-evil', '-m', 'x'); git(work, 'tag', 'latest');
    git(work, 'push', '-q', mirror, 'v1.4.0-evil', 'latest');
    r = run({ up: false });
    assert.equal(r.rc, 0, r.out);
    assert.doesNotMatch(r.out, /New from the mirror/, 'nothing new');
    assert.deepEqual(tags(), ['v1.0.0', 'v1.1.0', 'v1.2.0']);

    // 4. The mirror has a moved release tag (and a new one): it stops, and takes nothing – not even the new one.
    const before = tagId('v1.1.0');
    git(work, 'tag', '-f', '-a', 'v1.1.0', '-m', 'moved', 'HEAD');
    release('v1.3.0');
    git(work, 'push', '-q', '--force', mirror, 'v1.1.0', 'v1.3.0');
    r = run({ up: false });
    assert.equal(r.rc, 2, r.out);
    assert.match(r.out, /Stop: the mirror github\.com has release tags that differ .*: v1\.1\.0/);
    assert.equal(tagId('v1.1.0'), before);
    assert.ok(!tags().includes('v1.3.0'));
    assert.equal(leftovers(), '');

    // 5. A moved tag on the project itself stops too (as before 1.45.0).
    git(work, 'push', '-q', '--force', project, 'v1.1.0');
    r = run();
    assert.equal(r.rc, 2, r.out);
    assert.match(r.out, /a release tag was changed on the code host/);
    assert.equal(tagId('v1.1.0'), before);

    // 6. The mirror turned off, not an https address, or unreachable as well: no change, status 1.
    r = run({ up: false, env: 'PORT=8080\nUPDATE_FALLBACK_REPO=\n' });
    assert.equal(r.rc, 1, r.out);
    assert.match(r.out, /No mirror is set/);
    r = run({ up: false, env: 'UPDATE_FALLBACK_REPO=http://mirror.example/school/nestbox\n' });
    assert.equal(r.rc, 1, r.out);
    assert.match(r.out, /not an https:\/\/ project address/);
    r = run({ up: false, env: 'UPDATE_FALLBACK_REPO="ext::sh -c touch% /tmp/x"\n' });
    assert.equal(r.rc, 1, r.out);
    r = run({ up: false, mirrorUp: false });
    assert.equal(r.rc, 1, r.out);
    assert.match(r.out, /The mirror github\.com could not be reached either/);
    assert.ok(!tags().includes('v1.3.0'));

    // 7. A mirror of your own (UPDATE_FALLBACK_REPO) – and none by default for a fork.
    const own = path.join(tmp, 'own.git');
    git(tmp, 'init', '-q', '--bare', '-b', 'main', own);
    git(work, 'push', '-q', own, 'v1.0.0', 'v1.2.0');
    fs.writeFileSync(path.join(work, 'VERSION'), '1.5'); git(work, 'commit', '-q', '-am', '1.5'); git(work, 'tag', '-a', 'v1.5.0', '-m', '1.5');
    git(work, 'push', '-q', own, 'v1.5.0');
    r = run({ up: false, env: 'UPDATE_FALLBACK_REPO=https://mirror.example/school/nestbox/\n', extra: [['file://' + own, 'https://mirror.example/school/nestbox']] });
    assert.equal(r.rc, 0, r.out);
    assert.match(r.out, /Releases from: mirror\.example \(mirror/);
    assert.ok(tags().includes('v1.5.0'));
    git(server, 'remote', 'set-url', 'origin', 'https://forge.example/school/nestbox');
    r = run({ up: false, extra: [['file://' + path.join(tmp, 'gone.git'), 'https://forge.example/school/nestbox']] });
    assert.equal(r.rc, 1, r.out);
    assert.match(r.out, /forge\.example could not be reached/);
    assert.match(r.out, /No mirror is set/, 'a fork gets no mirror unless it names one');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
