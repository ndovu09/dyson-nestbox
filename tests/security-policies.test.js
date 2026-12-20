// 1.46.0: the security policies (docs/security/policies.md) and the scripts that enforce them –
// scripts/check-dependencies.mjs, scripts/sbom.mjs, scripts/mirror-checks.mjs – and the VEX document.
// OSV and GitHub are never asked here: their answers are made up.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as deps from '../scripts/check-dependencies.mjs';
import { reuseAnnotations, gradleComponents, serverBom, androidBom } from '../scripts/sbom.mjs';
import { judge, run as mirrorRun } from '../scripts/mirror-checks.mjs';

const ROOT = path.join(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const json = (d, status = 200) => new Response(JSON.stringify(d), { status });

test('1.46.0: licences, sources and hashes of the dependencies', () => {
  for (const ok of ['MIT', 'Apache-2.0', '(BSD-2-Clause OR MIT OR Apache-2.0)', 'MIT AND ISC', 'CC-BY-4.0']) assert.ok(deps.licenceAllowed(ok), ok);
  for (const bad of ['GPL-3.0-only', 'MIT AND GPL-3.0-only', '', undefined, 'SEE LICENSE IN LICENSE', 'AGPL-3.0-or-later OR SSPL-1.0']) assert.ok(!deps.licenceAllowed(bad), String(bad));
  const lock = { packages: {
    '': { name: 'fuzz' },
    'node_modules/good': { version: '1.0.0', resolved: 'https://registry.npmjs.org/good/-/good-1.0.0.tgz', integrity: 'sha512-AAA', license: 'MIT' },
    'node_modules/@scope/gpl': { version: '2.0.0', resolved: 'https://registry.npmjs.org/@scope/gpl/-/gpl-2.0.0.tgz', integrity: 'sha512-BBB', license: 'GPL-3.0-only' },
    'node_modules/elsewhere': { version: '0.1.0', resolved: 'https://evil.example/elsewhere.tgz', integrity: 'sha1-CCC', license: 'MIT' },
  } };
  const r = deps.npmPackages(lock);
  assert.deepEqual(r.packages.map((p) => p.name), ['good', '@scope/gpl', 'elsewhere']);
  assert.equal(r.problems.length, 3);
  assert.match(r.problems.join('\n'), /@scope\/gpl@2\.0\.0: licence "GPL-3\.0-only"/);
  assert.match(r.problems.join('\n'), /elsewhere@0\.1\.0: not from registry\.npmjs\.org/);
  assert.match(r.problems.join('\n'), /elsewhere@0\.1\.0: no sha512 hash/);

  const g = deps.mavenPackages([
    'plugins {\n  id("com.android.application") version "9.5.3" apply false\n  id("com.evil.plugin") version "1.0" apply false\n}',
    'dependencies {\n  val bom = platform("androidx.compose:compose-bom:2024.12.01")\n  implementation("androidx.core:core-ktx:1.15.0")\n  implementation("androidx.compose.ui:ui")\n  // implementation("com.commented.out:lib:1.0")\n  implementation("org.unknown:lib:2.0")\n}',
  ]);
  assert.deepEqual(g.packages.map((p) => `${p.name}@${p.version}`), ['com.android.tools.build:gradle@9.5.3', 'androidx.compose:compose-bom@2024.12.01', 'androidx.core:core-ktx@1.15.0', 'androidx.compose.ui:ui@null', 'org.unknown:lib@2.0']);
  assert.match(g.problems.join('\n'), /plugin com\.evil\.plugin: unknown/);
  assert.match(g.problems.join('\n'), /org\.unknown:lib: its group has no reviewed licence/);
  assert.equal(g.problems.length, 2);
});

test('1.46.0: OSV findings – malicious and HIGH block, MEDIUM is listed, VEX accounts for a finding', async () => {
  assert.equal(deps.severityOf({ id: 'MAL-2026-1' }), 'MALICIOUS');
  assert.equal(deps.severityOf({ id: 'GHSA-x', database_specific: { severity: 'MODERATE' } }), 'MEDIUM');
  assert.equal(deps.severityOf({ id: 'GHSA-y', severity: [{ type: 'CVSS_V3', score: '9.8' }] }), 'CRITICAL');
  assert.equal(deps.severityOf({ id: 'CVE-unknown' }), 'HIGH', 'no severity: treated as serious');

  const pkgs = [{ ecosystem: 'npm', name: 'good', version: '1.0.0' }, { ecosystem: 'npm', name: '@scope/bad', version: '2.0.0' }, { ecosystem: 'Maven', name: 'androidx.core:core-ktx', version: '1.15.0' }, { ecosystem: 'Maven', name: 'androidx.compose.ui:ui', version: null }];
  const vulns = {
    'MAL-2026-1': { id: 'MAL-2026-1', summary: 'Malicious code in @scope/bad' },
    'GHSA-hhhh': { id: 'GHSA-hhhh', aliases: ['CVE-2026-1'], database_specific: { severity: 'HIGH' }, summary: 'Prototype pollution' },
    'GHSA-mmmm': { id: 'GHSA-mmmm', database_specific: { severity: 'MODERATE' } },
  };
  const asked = [];
  const fetchImpl = async (url, o) => {
    if (url.endsWith('/querybatch')) {
      const q = JSON.parse(o.body).queries;
      asked.push(...q.map((x) => `${x.package.ecosystem}:${x.package.name}@${x.version}`));
      return json({ results: q.map((x) => ({ vulns: x.package.name === '@scope/bad' ? [{ id: 'MAL-2026-1' }, { id: 'GHSA-hhhh' }] : x.package.name === 'androidx.core:core-ktx' ? [{ id: 'GHSA-mmmm' }] : [] })) });
    }
    const id = decodeURIComponent(url.split('/vulns/')[1]);
    return json(vulns[id]);
  };
  const f = await deps.osvFindings(pkgs, { statements: [] }, fetchImpl);
  assert.deepEqual(asked, ['npm:good@1.0.0', 'npm:@scope/bad@2.0.0', 'Maven:androidx.core:core-ktx@1.15.0'], 'a library without its own version is not asked about');
  assert.deepEqual(f.map((x) => `${x.pkg.name}:${x.id}:${x.severity}:${!!x.vex}`), ['@scope/bad:MAL-2026-1:MALICIOUS:false', '@scope/bad:GHSA-hhhh:HIGH:false', 'androidx.core:core-ktx:GHSA-mmmm:MEDIUM:false']);

  // A VEX statement for the HIGH one (named by its CVE alias): accounted for. Never for another package.
  const vex = { statements: [{ vulnerability: { name: 'CVE-2026-1' }, products: [{ '@id': 'pkg:npm/%40scope/bad@2.0.0' }], status: 'not_affected', justification: 'vulnerable_code_not_in_execute_path' }] };
  const f2 = await deps.osvFindings(pkgs, vex, fetchImpl);
  assert.equal(f2.find((x) => x.id === 'GHSA-hhhh').vex.status, 'not_affected');
  assert.equal(f2.find((x) => x.id === 'MAL-2026-1').vex, null);
  assert.equal(deps.vexAccounts(vex, ['CVE-2026-1'], { ecosystem: 'npm', name: 'other' }), undefined);
  await assert.rejects(deps.osvFindings(pkgs, vex, async () => new Response('', { status: 503 })), /OSV answered 503/);
});

test('1.46.0: the dependency check on this repository, and on a copy with problems', async () => {
  const lines = [];
  assert.equal(await deps.run({ offline: true, log: (l) => lines.push(l) }), 0, lines.join('\n'));
  assert.match(lines.join('\n'), /Server: no dependencies/);
  // With OSV: one HIGH finding blocks, OSV down gives 2.
  const fake = async (url, o) => url.endsWith('/querybatch')
    ? json({ results: JSON.parse(o.body).queries.map((q) => ({ vulns: q.package.name === 'fast-check' ? [{ id: 'GHSA-test' }] : [] })) })
    : json({ id: 'GHSA-test', database_specific: { severity: 'HIGH' } });
  lines.length = 0;
  assert.equal(await deps.run({ fetchImpl: fake, log: (l) => lines.push(l) }), 1);
  assert.match(lines.join('\n'), /✗ fast-check@[\d.]+: GHSA-test – HIGH – update it, or say in docs\/security\/vex\.json/);
  assert.equal(await deps.run({ fetchImpl: async () => { throw new TypeError('fetch failed'); }, log: () => {} }), 2);
  const none = async (url, o) => json({ results: JSON.parse(o.body).queries.map(() => ({})) });
  assert.equal(await deps.run({ fetchImpl: none, log: () => {} }), 0);

  // A server dependency is not allowed.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-deps-'));
  try {
    for (const f of ['fuzz/package-lock.json', 'android/build.gradle.kts', 'android/app/build.gradle.kts', 'docs/security/vex.json']) {
      fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(tmp, f));
    }
    fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ name: 'x', dependencies: { express: '5.0.0' } }));
    lines.length = 0;
    assert.equal(await deps.run({ offline: true, root: tmp, log: (l) => lines.push(l) }), 1);
    assert.match(lines.join('\n'), /package\.json: the server must have no dependencies/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('1.46.0: the VEX document is valid OpenVEX', () => {
  const vex = JSON.parse(read('docs/security/vex.json'));
  assert.equal(vex['@context'], 'https://openvex.dev/ns/v0.2.0');
  for (const k of ['@id', 'author', 'timestamp', 'version']) assert.ok(vex[k], k);
  assert.ok(Array.isArray(vex.statements));
  for (const s of vex.statements) {
    assert.ok(s.vulnerability?.name, 'each statement names a vulnerability');
    assert.ok(s.products?.length, 'and the products');
    assert.ok(['not_affected', 'affected', 'fixed', 'under_investigation'].includes(s.status));
    if (s.status === 'not_affected') assert.ok(s.justification && s.impact_statement, 'not_affected needs a justification and an impact statement');
  }
});

test('1.46.0: SBOMs for the server and the Android app (CycloneDX 1.5)', () => {
  const ann = reuseAnnotations(read('REUSE.toml'));
  assert.ok(ann.length >= 10);
  assert.deepEqual(ann.find((a) => a['SPDX-License-Identifier'] === 'CC0-1.0').path, 'docs/badges/standard-for-public-code-commitment.svg');

  const env0 = process.env.SOURCE_DATE_EPOCH;
  process.env.SOURCE_DATE_EPOCH = '1766188800';
  try {
    const a = serverBom('1.46.0'), b = serverBom('1.46.0');
    assert.deepEqual(a, b, 'the same file every time');
    assert.equal(a.bomFormat, 'CycloneDX'); assert.equal(a.specVersion, '1.5');
    assert.match(a.serialNumber, /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.equal(a.metadata.timestamp, '2025-12-20T00:00:00Z');
    assert.deepEqual([a.metadata.component.name, a.metadata.component.version, a.metadata.component.licenses[0].license.id], ['dyson-nestbox', '1.46.0', 'EUPL-1.2']);
    const names = a.components.map((c) => c.name);
    for (const n of ['OpenDyslexic', 'inter', 'atkinson-hyperlegible']) assert.ok(names.includes(n), n);
    assert.ok(a.components.every((c) => c.licenses?.[0]?.license?.id && c.copyright), 'licence and copyright for each');
    assert.ok(!a.components.some((c) => /Dyson-Nestbox contributors/.test(c.copyright)), 'the project\'s own files are not listed as others\'');
    assert.notEqual(serverBom('1.46.1').serialNumber, a.serialNumber);
  } finally { if (env0 === undefined) delete process.env.SOURCE_DATE_EPOCH; else process.env.SOURCE_DATE_EPOCH = env0; }

  const report = `
releaseRuntimeClasspath - Runtime classpath of '/release'.
+--- androidx.compose:compose-bom:2024.12.01
|    +--- androidx.compose.ui:ui:1.7.6 (c)
|    \\--- androidx.compose.material3:material3:1.3.1 (c)
+--- androidx.compose.ui:ui -> 1.7.6
|    +--- androidx.annotation:annotation:1.8.1 -> 1.9.1
|    |    \\--- org.jetbrains.kotlin:kotlin-stdlib:1.9.24 -> 2.2.10 (*)
|    \\--- androidx.compose.ui:ui-graphics:1.7.6
+--- io.coil-kt:coil-compose:2.7.0
+--- com.example:not-resolved:1.0 (n)
\\--- project :shared
`;
  assert.deepEqual(gradleComponents(report).map((c) => `${c.group}:${c.name}@${c.version}`), [
    'androidx.annotation:annotation@1.9.1', 'androidx.compose.ui:ui-graphics@1.7.6', 'androidx.compose.ui:ui@1.7.6',
    'androidx.compose:compose-bom@2024.12.01', 'io.coil-kt:coil-compose@2.7.0', 'org.jetbrains.kotlin:kotlin-stdlib@2.2.10']);
  const ab = androidBom('1.3.1', report, { time: '2026-12-20T00:00:00Z' });
  assert.equal(ab.metadata.component.name, 'dyson-nestbox-app');
  assert.ok(ab.components.some((c) => c.purl === 'pkg:maven/io.coil-kt/coil-compose@2.7.0'));

  // The command line, as the release workflow and android/release.sh call it.
  const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts/sbom.mjs'), 'server', '1.46.0'], { encoding: 'utf8', env: { ...process.env, SOURCE_DATE_EPOCH: '1766188800' } });
  assert.equal(JSON.parse(out).metadata.component.version, '1.46.0');
  assert.throws(() => execFileSync(process.execPath, [path.join(ROOT, 'scripts/sbom.mjs'), 'server', 'v1.46.0; rm -rf /'], { stdio: 'pipe' }));
});

test('1.46.0: the mirror\'s security checks before a release', async () => {
  const done = (name, conclusion, started = '2026-12-20T10:00:00Z') => ({ name, status: 'completed', conclusion, started_at: started });
  const all = [done('Container and Dockerfile (Trivy)', 'success'), done('Leaked secrets (Gitleaks)', 'success'), done('Code scan (Semgrep)', 'success'),
    done('CodeQL (javascript-typescript)', 'success'), done('Android app', 'failure')];
  assert.equal(judge(all).code, 0, 'an unrelated failure (the Android build) does not count');
  assert.equal(judge([...all, done('Container and Dockerfile (Trivy)', 'failure', '2026-12-20T11:00:00Z')]).code, 1, 'the newest run counts');
  assert.equal(judge([done('Container and Dockerfile (Trivy)', 'failure'), done('Container and Dockerfile (Trivy)', 'success', '2026-12-20T11:00:00Z'), done('Leaked secrets (Gitleaks)', 'success')]).code, 0, 'a successful re-run counts');
  assert.equal(judge(all.slice(1)).code, 2, 'Trivy not run yet: wait');
  assert.equal(judge([...all.slice(0, 3), { name: 'CodeQL (actions)', status: 'in_progress' }]).code, 2);
  assert.equal(judge([...all, done('CodeQL (java-kotlin)', 'failure')]).code, 1);

  const sha = 'a'.repeat(40);
  const lines = [];
  assert.equal(await mirrorRun(sha, 'ndovu09/dyson-nestbox', { fetchImpl: async (url) => { assert.match(url, /^https:\/\/api\.github\.com\/repos\/ndovu09\/dyson-nestbox\/commits\/a{40}\/check-runs/); return json({ check_runs: all }); }, log: (l) => lines.push(l) }), 0);
  assert.equal(await mirrorRun(sha, undefined, { fetchImpl: async () => json({ message: 'No commit found' }, 422), log: () => {} }), 2);
  assert.equal(await mirrorRun(sha, undefined, { fetchImpl: async () => { throw new TypeError('fetch failed'); }, log: () => {} }), 3);
  assert.equal(await mirrorRun('main', undefined, { log: () => {} }), 3, 'only a full commit hash');
  assert.equal(await mirrorRun(sha, 'a/b/../c', { log: () => {} }), 3);
});

test('1.46.0: the policies, the workflows and the release script agree', () => {
  const policy = read('docs/security/policies.md');
  for (const h of ['## Secrets and credentials', '## Dependencies', '## Findings of the code scanners', '## Vulnerabilities that do not affect us (VEX)', '## Software bill of materials']) assert.ok(policy.includes(h), h);
  for (const l of deps.ALLOWED_LICENCES) assert.ok(policy.includes(l), `${l} is named in the policy`);
  const wf = read('.forgejo/workflows/security.yml');
  assert.match(wf, /node scripts\/check-dependencies\.mjs/);
  assert.match(wf, /semgrep\/semgrep:[\d.]+@sha256:[0-9a-f]{64}/, 'Semgrep pinned by digest');
  assert.match(wf, /--severity ERROR --severity WARNING/);
  assert.match(wf, /--baseline-commit "\$BASE" --error/);
  for (const m of wf.matchAll(/uses: ([^\s]+)/g)) assert.match(m[1], /@[0-9a-f]{40}$/, `${m[1]} pinned by commit`);
  const tag = read('scripts/tag-release.sh');
  assert.match(tag, /node scripts\/check-dependencies\.mjs/);
  assert.match(tag, /node scripts\/mirror-checks\.mjs "\$sha"/);
  assert.match(tag, /node scripts\/sbom\.mjs server/);
  assert.match(read('.github/workflows/release.yml'), /node scripts\/sbom\.mjs server "\$v"/);
  assert.match(read('android/release.sh'), /node \.\.\/scripts\/sbom\.mjs android/);
  assert.match(read('SECURITY.md'), /When a version stops getting security fixes/);
  assert.match(read('GOVERNANCE.md'), /Before anyone gets more access/);
  for (const k of ['*.jks', '*.p8']) assert.ok(read('.gitignore').split('\n').includes(k), k);
});
