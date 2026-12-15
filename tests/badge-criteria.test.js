// The OpenSSF Best Practices criteria, checked on every build (1.33.0). The badge itself is self-certified on
// bestpractices.dev (project 18089); this test checks that the evidence our answers point to is still true, so a
// change that would quietly break an answer – a coverage limit lowered, the review rules deleted, TLS 1.0 allowed,
// a security header dropped – fails the pull request, named by its criterion. Criteria that depend on people
// (a second maintainer, two-factor sign-in actually turned on) cannot be checked here: the weekly Badge workflow
// (scripts/badge-status.mjs) compares the live badge with the level recorded in .bestpractices.json.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { securityHeaders } from '../server/http.js';
import { fetchOut } from '../server/fetchout.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(rel, out); else out.push(rel);
  }
  return out;
};
const serverCode = () => walk('server').filter((f) => f.endsWith('.js')).map((f) => [f, read(f)]);

/** One check per criterion: [level, criterion, what must be true, function that throws when it is not]. */
const CHECKS = [
  ['passing', 'floss_license', 'LICENSE is the EUPL-1.2', () => assert.match(read('LICENSE'), /EUROPEAN UNION PUBLIC LICEN[CS]E v\. ?1\.2/i)],
  ['passing', 'contribution', 'CONTRIBUTING.md explains how to contribute', () => assert.ok(read('CONTRIBUTING.md').length > 2000)],
  ['passing', 'report_process', 'SECURITY.md says how to report a vulnerability privately', () => assert.match(read('SECURITY.md'), /## Reporting a vulnerability/)],
  ['passing', 'test', 'npm test runs the test suite', () => assert.match(JSON.parse(read('package.json')).scripts.test, /node .*--test tests\//)],
  ['passing', 'test_policy', 'CONTRIBUTING.md requires tests for new behaviour', () => assert.match(read('CONTRIBUTING.md'), /New behaviour comes with a test/)],
  ['passing', 'static_analysis', 'Semgrep runs on the GitHub mirror', () => assert.match(read('.github/workflows/security.yml'), /semgrep/i)],
  ['passing', 'dynamic_analysis', 'fuzz tests and the route sweep are part of npm test', () => { assert.ok(exists('tests/fuzz.test.js')); assert.ok(exists('tests/route-sweep.test.js')); }],
  ['silver', 'dco', 'Codeberg checks the sign-off of every pull request', () => assert.match(read('.forgejo/workflows/test.yml'), /check-signoff\.mjs/)],
  ['silver', 'governance', 'GOVERNANCE.md describes how decisions are made and the roles', () => { const g = read('GOVERNANCE.md'); assert.match(g, /## Who decides/); assert.match(g, /## Roles and responsibilities/); }],
  ['silver', 'access_continuity', 'GOVERNANCE.md says how the project carries on without one person', () => assert.match(read('GOVERNANCE.md'), /## If a maintainer is not available/)],
  ['silver', 'documentation_roadmap', 'ROADMAP.md exists', () => assert.ok(exists('ROADMAP.md'))],
  ['silver', 'assurance_case', 'the security assurance case exists', () => assert.ok(exists('docs/security/assurance-case.md'))],
  ['silver', 'coding_standards_enforced', 'the style check is part of npm test', () => assert.ok(exists('tests/style.test.js'))],
  ['silver', 'installation_common', 'the install and uninstall guides exist', () => { assert.ok(exists('docs/install/docker.md')); assert.ok(exists('docs/install/uninstall.md')); }],
  ['silver', 'dependency_monitoring', 'Dependabot watches the actions, the image and the Android libraries', () => { const d = read('.github/dependabot.yml'); for (const e of ['github-actions', 'docker', 'gradle']) assert.match(d, new RegExp(`package-ecosystem: ${e}`)); }],
  ['gold', 'copyright_per_file / license_per_file', 'every server file starts with its SPDX copyright and licence lines (npm run lint checks every source file)', () => {
    for (const [f, text] of serverCode()) {
      const head = text.split('\n').slice(0, 40).join('\n'); // after the file's opening comment
      // REUSE-IgnoreStart (these lines mention the SPDX tags, they are not this file's own)
      assert.match(head, /SPDX-FileCopyrightText: \d{4}/, f);
      assert.match(head, /SPDX-License-Identifier: EUPL-1\.2/, f);
      // REUSE-IgnoreEnd
    }
  }],
  ['gold', 'small_tasks', 'CONTRIBUTING.md points newcomers to good first issues', () => assert.match(read('CONTRIBUTING.md'), /good first issue/)],
  ['gold', 'require_2FA / secure_2FA', 'GOVERNANCE.md requires two-factor sign-in, never by SMS', () => { const g = read('GOVERNANCE.md'); assert.match(g, /two-factor sign-in/); assert.match(g, /never SMS/); }],
  ['gold', 'code_review_standards', 'the review checklist exists and is linked from CONTRIBUTING.md', () => { assert.ok(exists('docs/developers/code-review.md')); assert.match(read('CONTRIBUTING.md'), /code-review\.md/); }],
  ['gold', 'two_person_review', 'GOVERNANCE.md says every change is approved by someone other than its author', () => assert.match(read('GOVERNANCE.md'), /approved by a maintainer other than its author/)],
  ['gold', 'test_continuous_integration', 'Codeberg runs npm test on every pull request', () => { const w = read('.forgejo/workflows/test.yml'); assert.match(w, /pull_request:/); assert.match(w, /run: npm test/); }],
  ['gold', 'test_statement_coverage90 / test_branch_coverage80', 'npm run coverage fails below 90 % of lines and 80 % of branches, and CI runs it', () => {
    const s = JSON.parse(read('package.json')).scripts.coverage;
    assert.ok(Number(/--test-coverage-lines=(\d+)/.exec(s)?.[1]) >= 90, 'lines limit');
    assert.ok(Number(/--test-coverage-branches=(\d+)/.exec(s)?.[1]) >= 80, 'branches limit');
    assert.match(read('.github/workflows/ci.yml'), /npm run coverage/);
  }],
  ['gold', 'crypto_tls12', 'nothing lowers TLS below 1.2 or turns certificate checks off', () => {
    assert.doesNotMatch(read('deploy/Caddyfile'), /protocols\s+tls1\.[01]\b/);
    for (const [f, text] of serverCode()) {
      assert.doesNotMatch(text, /minVersion:\s*['"]TLSv1(\.1)?['"]|rejectUnauthorized:\s*false|NODE_TLS_REJECT_UNAUTHORIZED/, f);
    }
  }],
  ['gold', 'crypto_used_network', 'the server only fetches https addresses', async () => {
    await assert.rejects(fetchOut('http://openlibrary.org/x', { hosts: ['openlibrary.org'] }), { code: 'host_not_allowed' });
  }],
  ['gold', 'crypto_weaknesses', 'no MD5 or SHA-1 for anything that protects data', () => {
    for (const [f, text] of serverCode()) assert.doesNotMatch(text, /createHash\(\s*['"](md5|sha1)['"]/, f);
  }],
  ['gold', 'hardened_site / hardening', 'every page gets a strict CSP, nosniff, frame and referrer rules, and HSTS behind HTTPS', () => {
    const h = {};
    securityHeaders({ setHeader: (k, v) => { h[k.toLowerCase()] = String(v); } }, { secureCookies: true });
    assert.match(h['content-security-policy'], /default-src 'self'/);
    assert.match(h['content-security-policy'], /frame-ancestors 'none'|frame-ancestors 'self'/);
    assert.doesNotMatch(h['content-security-policy'], /script-src[^;]*'unsafe-inline'/);
    assert.equal(h['x-content-type-options'], 'nosniff');
    assert.match(h['strict-transport-security'], /max-age=\d{7,}/);
    assert.ok(h['referrer-policy'], 'Referrer-Policy');
  }],
  ['gold', 'security_review', 'the newest security review is less than 5 years old', (t) => {
    const months = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };
    const m = /^## (?:\d+–)?(\d+) (\w+) (\d{4})/m.exec(read('docs/security/reviews.md'));
    assert.ok(m, 'docs/security/reviews.md starts with a dated review');
    const days = (Date.now() - Date.UTC(Number(m[3]), months[m[2].toLowerCase()], Number(m[1]))) / 86400000;
    assert.ok(days < 5 * 365, `last review ${Math.round(days)} days ago`);
    if (days > 365) t.diagnostic(`the last security review was ${Math.round(days)} days ago – the project aims for one a year`);
  }],
  ['gold', 'dynamic_analysis (before every release)', 'the release steps require the dynamic analysis', () => assert.match(read('docs/developers/releasing.md'), /dynamic analysis/i)],
  ['gold', 'dynamic_analysis_enable_assertions', 'the fuzz targets check their rules with assertions', () => assert.match(read('fuzz/check.js'), /export function must\b/)],
  ['gold', 'build_reproducible (Android)', 'the Android release build leaves out what differs between machines', () => assert.match(read('android/app/build.gradle.kts'), /vcsInfo\.include = false/)],
];

for (const [level, criterion, what, check] of CHECKS) {
  test(`${level} · ${criterion}: ${what}`, (t) => check(t));
}

test('people criteria: shown, not failed (they are checked on bestpractices.dev every week)', (t) => {
  const maintainers = [...read('MAINTAINERS.md').matchAll(/^\| (?!Maintainer|---)([^|]+)\|/gm)].map((m) => m[1].trim());
  t.diagnostic(`bus_factor: ${maintainers.length} maintainer(s) listed in MAINTAINERS.md (${maintainers.join(', ')}); gold needs 2 active`);
  const recorded = JSON.parse(read('.bestpractices.json'));
  assert.equal(recorded.project, 18089);
  assert.ok(['passing', 'silver', 'gold'].includes(recorded.level), '.bestpractices.json records the level reached');
});

test('the weekly badge check: a lower live badge fails, and open gold criteria are listed', async () => {
  const { summarise, dropped, GOLD } = await import('../scripts/badge-status.mjs');
  assert.equal(GOLD.length, 23, 'all 23 gold criteria');
  const s = summarise({ badge_level: 'silver', badge_percentage_2: 35, copyright_per_file_status: 'Met', bus_factor_status: 'Unmet', build_reproducible_status: 'N/A' });
  assert.equal(s.level, 'silver');
  assert.equal(s.percent.gold, 35);
  assert.ok(s.open.some((c) => c.criterion === 'bus_factor' && c.status === 'Unmet'));
  assert.ok(!s.open.some((c) => c.criterion === 'copyright_per_file' || c.criterion === 'build_reproducible'), 'Met and N/A are not open');
  assert.equal(dropped('silver', 'passing'), true);
  assert.equal(dropped('silver', 'gold'), false);
  assert.match(read('.github/workflows/badge.yml'), /node scripts\/badge-status\.mjs/);
});
