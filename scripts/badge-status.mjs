#!/usr/bin/env node
// The project's live OpenSSF Best Practices badge, compared with the level recorded in .bestpractices.json (1.33.0).
// Run by the weekly Badge workflow on the GitHub mirror (and by hand before a release): it fails when the live
// badge is lower than the recorded level – an answer was changed, or bestpractices.dev now asks for something we
// no longer meet – and lists the criteria of the next level that are not yet Met. Needs internet access; the
// evidence in the repository is checked offline on every build by tests/badge-criteria.test.js.
//
//   node scripts/badge-status.mjs            report; exit 1 if the badge dropped
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEVELS = ['in_progress', 'passing', 'silver', 'gold'];
// The gold criteria (https://www.bestpractices.dev/en/criteria/2), in the order of the form.
export const GOLD = ['achieve_silver', 'bus_factor', 'contributors_unassociated', 'copyright_per_file', 'license_per_file',
  'repo_distributed', 'small_tasks', 'require_2FA', 'secure_2FA', 'code_review_standards', 'two_person_review',
  'build_reproducible', 'test_invocation', 'test_continuous_integration', 'test_statement_coverage90',
  'test_branch_coverage80', 'crypto_used_network', 'crypto_tls12', 'hardened_site', 'security_review', 'hardening',
  'dynamic_analysis', 'dynamic_analysis_enable_assertions'];

/** What the badge JSON says, in a form that is easy to test: { level, percent: {passing, silver, gold}, open: [...] } */
export function summarise(json) {
  const level = String(json.badge_level || 'in_progress');
  const percent = { passing: json.badge_percentage_0 ?? null, silver: json.badge_percentage_1 ?? null, gold: json.badge_percentage_2 ?? null };
  const open = GOLD.map((c) => ({ criterion: c, status: json[`${c}_status`] ?? '?', justification: json[`${c}_justification`] || '' }))
    .filter((c) => c.status !== 'Met' && c.status !== 'N/A');
  return { level, percent, open };
}

export const dropped = (recorded, live) => LEVELS.indexOf(live) < LEVELS.indexOf(recorded);

async function main() {
  const recorded = JSON.parse(fs.readFileSync(path.join(ROOT, '.bestpractices.json'), 'utf8'));
  const url = `https://www.bestpractices.dev/projects/${recorded.project}.json`;
  const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'dyson-nestbox-badge-check' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const s = summarise(await res.json());
  const lines = [
    `## OpenSSF Best Practices – project ${recorded.project}`,
    '',
    `Live badge: **${s.level}** (recorded in .bestpractices.json: ${recorded.level}). Passing ${s.percent.passing ?? '?'} %, silver ${s.percent.silver ?? '?'} %, gold ${s.percent.gold ?? '?'} %.`,
    '',
    s.open.length ? '| Gold criterion | Status |\n|---|---|\n' + s.open.map((c) => `| ${c.criterion} | ${c.status} |`).join('\n') : 'Every gold criterion is Met.',
    '',
    `Answers: https://www.bestpractices.dev/projects/${recorded.project}`,
  ];
  const text = lines.join('\n');
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n');
  if (dropped(recorded.level, s.level)) {
    console.error(`\nThe badge is ${s.level}, below the recorded ${recorded.level}. Check the answers on bestpractices.dev.`);
    process.exit(1);
  }
  if (LEVELS.indexOf(s.level) > LEVELS.indexOf(recorded.level)) console.log(`\nThe badge is now ${s.level}: raise "level" in .bestpractices.json in a pull request.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(2); });
}
