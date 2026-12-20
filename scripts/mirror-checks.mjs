#!/usr/bin/env node
// Before a release (1.46.0): did the security checks that only run on the GitHub mirror pass on this commit?
// scripts/tag-release.sh runs this after Codeberg's own checks, as docs/security/policies.md asks.
//
//   node scripts/mirror-checks.mjs <commit> [owner/repo]     # default: ndovu09/dyson-nestbox
//
// Must pass:      the container and Dockerfile scan (Trivy: HIGH and CRITICAL vulnerabilities and
//                 misconfigurations) and the leaked-secret scan (Gitleaks).
// Must not fail:  the code scans (Semgrep, CodeQL). Their findings are triaged on GitHub (Security → Code
//                 scanning) within the times in docs/security/policies.md; new ones are already blocked on
//                 Codeberg's pull requests.
// Exit status: 0 = fine, 1 = a check failed, 2 = not finished or not there yet (the mirror syncs on push and the
// scans take a few minutes: try again), 3 = GitHub could not be asked.
// No token: a plain GET of GitHub's public API (60 requests an hour per address is plenty).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REQUIRED = ['Container and Dockerfile (Trivy)', 'Leaked secrets (Gitleaks)'];
export const MUST_NOT_FAIL = [/^Code scan \(Semgrep\)$/, /^CodeQL \(/];
const BAD = new Set(['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure']);

/** Judges GitHub's check runs for one commit. */
export function judge(runs) {
  const latest = new Map(); // a re-run replaces the earlier result of the same name
  for (const r of runs) {
    const prev = latest.get(r.name);
    if (!prev || String(r.started_at || '') > String(prev.started_at || '')) latest.set(r.name, r);
  }
  const lines = [], failed = [], waiting = [];
  for (const name of REQUIRED) {
    const r = latest.get(name);
    if (!r) { waiting.push(name); lines.push(`… ${name}: not run yet`); continue; }
    if (r.status !== 'completed') { waiting.push(name); lines.push(`… ${name}: ${r.status}`); continue; }
    if (r.conclusion === 'success') lines.push(`✓ ${name}`);
    else { failed.push(name); lines.push(`✗ ${name}: ${r.conclusion}`); }
  }
  for (const [name, r] of latest) {
    if (!MUST_NOT_FAIL.some((re) => re.test(name))) continue;
    if (r.status !== 'completed') { waiting.push(name); lines.push(`… ${name}: ${r.status}`); }
    else if (BAD.has(r.conclusion)) { failed.push(name); lines.push(`✗ ${name}: ${r.conclusion}`); }
    else lines.push(`✓ ${name}`);
  }
  return { code: failed.length ? 1 : waiting.length ? 2 : 0, lines };
}

export async function run(sha, repo = 'ndovu09/dyson-nestbox', { fetchImpl = fetch, log = console.log } = {}) {
  if (!/^[0-9a-f]{40}$/.test(sha || '') || !/^[\w.-]+\/[\w.-]+$/.test(repo)) { log('Usage: node scripts/mirror-checks.mjs <full commit hash> [owner/repo]'); return 3; }
  const runs = [];
  try {
    for (let page = 1; page <= 3; page++) {
      const res = await fetchImpl(`https://api.github.com/repos/${repo}/commits/${sha}/check-runs?per_page=100&page=${page}`,
        { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'dyson-nestbox-release' }, signal: AbortSignal.timeout(15000) });
      if (res.status === 422 || res.status === 404) { log(`GitHub does not have commit ${sha.slice(0, 7)} yet (the mirror syncs on push): try again in a few minutes.`); return 2; }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const d = await res.json();
      runs.push(...(d.check_runs || []));
      if ((d.check_runs || []).length < 100) break;
    }
  } catch (e) { log(`Could not ask GitHub (${e.message}).`); return 3; }
  const { code, lines } = judge(runs);
  for (const l of lines) log('  ' + l);
  if (code === 2) log(`The mirror's security checks have not finished on ${sha.slice(0, 7)}: try again in a few minutes (https://github.com/${repo}/actions).`);
  if (code === 1) log(`A security check failed on the mirror: https://github.com/${repo}/commit/${sha}/checks – fix it in a new release first (docs/security/policies.md).`);
  return code;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(process.argv[2], process.argv[3]).then((c) => { process.exitCode = c; });
}
