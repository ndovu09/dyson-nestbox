#!/usr/bin/env node
// Dependency check (1.46.0): the rules of docs/security/policies.md, "Dependencies", applied to every pull request
// on Codeberg (.forgejo/workflows/security.yml) and before every release (scripts/tag-release.sh).
//
//   1. The server has no dependencies at all (package.json lists none).
//   2. Every npm package the CI-only fuzzer installs comes from registry.npmjs.org with a sha512 hash in
//      fuzz/package-lock.json, and has a licence from the allowed list.
//   3. Every library and build plugin the Android app declares comes from a group whose licence has been reviewed.
//   4. No package is known to be malicious, and none has a known HIGH or CRITICAL vulnerability, according to OSV
//      (osv.dev, which includes the GitHub advisories and the OpenSSF malicious-packages list) – unless
//      docs/security/vex.json says why it does not affect Dyson-Nestbox. MEDIUM and LOW are listed, not blocked.
//
// Exit status: 0 = fine, 1 = a rule is broken (the output says which and what to do), 2 = OSV could not be asked
// (nothing is assumed: run it again later). Only package names and versions are sent to OSV.
//
//   node scripts/check-dependencies.mjs            # all checks
//   node scripts/check-dependencies.mjs --offline  # rules 1–3 only (no network)
//
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OSV = 'https://api.osv.dev/v1';

// Licences allowed for dependencies (SPDX). All are compatible with distributing Dyson-Nestbox under EUPL-1.2.
// CC-BY-4.0 is allowed for data only (the browser list in the fuzzer's tool chain). A new licence needs a pull
// request that changes this list and docs/security/policies.md together.
export const ALLOWED_LICENCES = new Set(['MIT', 'ISC', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'BlueOak-1.0.0',
  'CC0-1.0', 'CC-BY-4.0', 'Unlicense', 'Zlib', 'Python-2.0']);

// Groups of Android libraries and build plugins whose licence has been reviewed (all Apache-2.0).
export const MAVEN_GROUPS = [
  [/^androidx\./, 'Apache-2.0'], [/^com\.android\.tools\.build$/, 'Apache-2.0'],
  [/^org\.jetbrains\.kotlinx?$/, 'Apache-2.0'], [/^io\.coil-kt$/, 'Apache-2.0'],
  [/^com\.journeyapps$/, 'Apache-2.0'], [/^com\.google\.zxing$/, 'Apache-2.0'],
];
// Gradle plugin ids → the Maven artefact OSV knows them by.
const PLUGINS = {
  'com.android.application': 'com.android.tools.build:gradle',
  'org.jetbrains.kotlin.android': 'org.jetbrains.kotlin:kotlin-gradle-plugin',
  'org.jetbrains.kotlin.plugin.compose': 'org.jetbrains.kotlin:compose-compiler-gradle-plugin',
};

/** Is an SPDX expression allowed? OR: one side allowed is enough; AND: both sides must be. */
export function licenceAllowed(expr) {
  const e = String(expr || '').trim().replace(/^\((.*)\)$/, '$1');
  if (!e) return false;
  if (/\sOR\s/.test(e)) return e.split(/\s+OR\s+/).some(licenceAllowed);
  if (/\sAND\s/.test(e)) return e.split(/\s+AND\s+/).every(licenceAllowed);
  return ALLOWED_LICENCES.has(e);
}

/** npm packages from a lockfile (v2/v3), with the problems found in it. */
export function npmPackages(lock) {
  const out = [], problems = [];
  for (const [key, p] of Object.entries(lock.packages || {})) {
    if (!key) continue; // the project itself
    const name = p.name || key.replace(/^.*node_modules\//, '');
    if (p.link) continue;
    out.push({ ecosystem: 'npm', name, version: p.version, licence: p.license });
    if (!String(p.resolved || '').startsWith('https://registry.npmjs.org/')) problems.push(`${name}@${p.version}: not from registry.npmjs.org (${p.resolved || 'no source'})`);
    if (!/^sha512-/.test(p.integrity || '')) problems.push(`${name}@${p.version}: no sha512 hash in the lockfile`);
    if (!licenceAllowed(p.license)) problems.push(`${name}@${p.version}: licence "${p.license || 'none'}" is not on the allowed list`);
  }
  return { packages: out, problems };
}

/** Libraries and plugins declared in the Android build files (direct ones; the SBOM of each app release lists all). */
export function mavenPackages(gradleTexts) {
  const out = [], problems = [], seen = new Set();
  const add = (group, artifact, version, via) => {
    const key = `${group}:${artifact}:${version || ''}`;
    if (seen.has(key)) return; seen.add(key);
    const rule = MAVEN_GROUPS.find(([re]) => re.test(group));
    if (!rule) problems.push(`${group}:${artifact}: its group has no reviewed licence (add it to MAVEN_GROUPS in scripts/check-dependencies.mjs after checking)`);
    out.push({ ecosystem: 'Maven', name: `${group}:${artifact}`, version, licence: rule ? rule[1] : null, via });
  };
  for (const text of gradleTexts) {
    const code = text.replace(/\/\/.*$/gm, '');
    for (const m of code.matchAll(/(?:implementation|api|platform|ksp|kapt|debugImplementation|androidTestImplementation|testImplementation)\(\s*"([\w.-]+):([\w.-]+)(?::([\w.+-]+))?"\s*\)/g)) add(m[1], m[2], m[3] || null, 'declared');
    for (const m of code.matchAll(/id\(\s*"([\w.-]+)"\s*\)\s*version\s*"([\w.+-]+)"/g)) {
      const coords = PLUGINS[m[1]];
      if (!coords) { problems.push(`plugin ${m[1]}: unknown – add it to PLUGINS in scripts/check-dependencies.mjs after checking`); continue; }
      const [g, a] = coords.split(':'); add(g, a, m[2], 'plugin');
    }
  }
  return { packages: out, problems };
}

/** VEX statements (OpenVEX) that say a vulnerability does not affect a package. */
export function vexAccounts(vex, vulnIds, pkg) {
  const purl = pkg.ecosystem === 'npm' ? `pkg:npm/${pkg.name.replace('@', '%40')}` : `pkg:maven/${pkg.name.replace(':', '/')}`;
  return (vex.statements || []).find((s) => ['not_affected', 'fixed'].includes(s.status)
    && vulnIds.includes(s.vulnerability?.name)
    && (s.products || []).some((p) => { const id = String(p['@id'] || p).split('@')[0]; return id === purl; }));
}

/** CRITICAL, HIGH, MEDIUM or LOW for an OSV record; MALICIOUS for malicious-package reports; HIGH when unknown. */
export function severityOf(v) {
  if (/^MAL-/.test(v.id) || (v.aliases || []).some((a) => /^MAL-/.test(a))) return 'MALICIOUS';
  const s = String(v.database_specific?.severity || '').toUpperCase();
  if (s === 'MODERATE') return 'MEDIUM';
  if (['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(s)) return s;
  // A CVSS score, if that is all there is (OSV gives the vector; its score is not always there).
  for (const x of v.severity || []) {
    const n = Number(x.score);
    if (Number.isFinite(n)) return n >= 9 ? 'CRITICAL' : n >= 7 ? 'HIGH' : n >= 4 ? 'MEDIUM' : 'LOW';
  }
  return 'HIGH'; // not known: treated as serious until someone looks (policies.md)
}
export const BLOCKING = new Set(['MALICIOUS', 'CRITICAL', 'HIGH']);

/** Asks OSV about every package; returns the findings. Throws if OSV cannot be asked. */
export async function osvFindings(packages, vex, fetchImpl = fetch) {
  const queried = packages.filter((p) => p.version);
  const findings = [];
  for (let i = 0; i < queried.length; i += 500) {
    const batch = queried.slice(i, i + 500);
    const res = await fetchImpl(`${OSV}/querybatch`, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(30000),
      body: JSON.stringify({ queries: batch.map((p) => ({ package: { name: p.name, ecosystem: p.ecosystem }, version: p.version })) }) });
    if (!res.ok) throw new Error(`OSV answered ${res.status}`);
    const { results = [] } = await res.json();
    for (const [j, r] of results.entries()) {
      for (const { id } of r.vulns || []) {
        const d = await fetchImpl(`${OSV}/vulns/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(30000) });
        if (!d.ok) throw new Error(`OSV answered ${d.status} for ${id}`);
        const v = await d.json();
        const ids = [v.id, ...(v.aliases || [])];
        const pkg = batch[j];
        findings.push({ pkg, id: v.id, aliases: v.aliases || [], severity: severityOf(v), summary: String(v.summary || '').slice(0, 120), vex: vexAccounts(vex, ids, pkg) || null });
      }
    }
  }
  return findings;
}

export function readInputs(root = ROOT) {
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('fuzz/package-lock.json'));
  const gradle = ['android/build.gradle.kts', 'android/app/build.gradle.kts'].filter((f) => fs.existsSync(path.join(root, f))).map(read);
  const vex = JSON.parse(read('docs/security/vex.json'));
  return { pkg, lock, gradle, vex };
}

export async function run({ offline = false, root = ROOT, fetchImpl = fetch, log = console.log } = {}) {
  const { pkg, lock, gradle, vex } = readInputs(root);
  const problems = [];
  for (const k of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    if (pkg[k] && Object.keys(pkg[k]).length) problems.push(`package.json: the server must have no ${k} (docs/security/policies.md)`);
  }
  const npm = npmPackages(lock), maven = mavenPackages(gradle);
  problems.push(...npm.problems, ...maven.problems);
  const all = [...npm.packages, ...maven.packages];
  log(`Server: no dependencies. Fuzzer (CI only): ${npm.packages.length} npm packages. Android app: ${maven.packages.length} declared libraries and plugins.`);
  let findings = [];
  if (!offline) {
    try { findings = await osvFindings(all, vex, fetchImpl); } catch (e) {
      log(`Could not ask OSV (${e.message}). Nothing was assumed – run the check again later.`);
      for (const p of problems) log('✗ ' + p);
      return 2;
    }
  }
  for (const f of findings) {
    const name = `${f.pkg.name}@${f.pkg.version}: ${f.id}${f.aliases.length ? ' (' + f.aliases.join(', ') + ')' : ''} – ${f.severity}${f.summary ? ': ' + f.summary : ''}`;
    if (f.vex) log(`  accounted for in docs/security/vex.json (${f.vex.status}${f.vex.justification ? ', ' + f.vex.justification : ''}): ${name}`);
    else if (BLOCKING.has(f.severity)) problems.push(name + ' – update it, or say in docs/security/vex.json why it does not affect us');
    else log(`  to fix within ${f.severity === 'MEDIUM' ? '30' : '90'} days (not blocking): ${name}`);
  }
  if (problems.length) {
    for (const p of problems) log('✗ ' + p);
    log(`${problems.length} problem(s). See docs/security/policies.md, "Dependencies".`);
    return 1;
  }
  log(offline ? 'Rules 1–3 fine (OSV not asked: --offline).' : `Fine: ${all.filter((p) => p.version).length} packages checked with OSV, nothing blocking.`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run({ offline: process.argv.includes('--offline') }).then((code) => { process.exitCode = code; });
}
