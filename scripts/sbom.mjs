#!/usr/bin/env node
// Software bill of materials (SBOM) for each release, in CycloneDX 1.5 JSON (1.46.0).
//
//   node scripts/sbom.mjs server <version>                      > dyson-nestbox-<version>.cdx.json
//   node scripts/sbom.mjs android <version> <gradle-deps.txt>   > dyson-nestbox-app-<version>.cdx.json
//
// server:  the server has no dependencies (package.json), so its SBOM lists what is bundled from others: the fonts
//          and other third-party files named in REUSE.toml, each with its licence and copyright. Made by
//          .github/workflows/release.yml and attached to the GitHub release; scripts/tag-release.sh attaches it to
//          the Codeberg release.
// android: every library in the app, read from the output of
//          ./gradlew -q :app:dependencies --configuration releaseRuntimeClasspath
//          (Gradle's own report: nothing is added to the app's build). Made by android/release.sh next to the APK.
//
// With SOURCE_DATE_EPOCH set, the same inputs always give the same file: the time is that one, and the serial
// number is derived from the content.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OWN = /The Dyson-Nestbox contributors|James Dyson/;
const REPO = 'https://codeberg.org/ndovu09/dyson-nestbox';

/** The [[annotations]] of a REUSE.toml (only what this file uses: strings and lists of strings). */
export function reuseAnnotations(toml) {
  const out = [];
  let cur = null, comment = [];
  const value = (v) => { v = v.trim(); return v.startsWith('[') ? [...v.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]) : v.replace(/^"|"$/g, ''); };
  for (const line of toml.split('\n')) {
    const t = line.trim();
    if (t.startsWith('#')) { comment.push(t.replace(/^#\s?/, '')); continue; }
    if (t === '[[annotations]]') { cur = { note: comment.join(' ') }; out.push(cur); comment = []; continue; }
    if (!t) { comment = []; continue; }
    const m = t.match(/^([\w-]+)\s*=\s*(.+)$/);
    if (m && cur) cur[m[1]] = value(m[2]);
  }
  return out;
}

/** Libraries from Gradle's dependency report: group, name and the version Gradle chose. */
export function gradleComponents(report) {
  const seen = new Map();
  for (const line of report.split('\n')) {
    const t = line.replace(/^[\s|+\\-]*/, '');
    if (!/^[\w.-]+:[\w.-]+/.test(t) || /\((c|n)\)\s*$/.test(t)) continue; // constraints and unresolved ones are not in the app
    const m = t.match(/^([\w.-]+):([\w.-]+)(?::([\w.+-]+))?(?:\s*->\s*([\w.+-]+))?/);
    if (!m) continue;
    const version = m[4] || m[3];
    if (!version) continue;
    const key = `${m[1]}:${m[2]}@${version}`;
    if (!seen.has(key)) seen.set(key, { group: m[1], name: m[2], version });
  }
  const key = (c) => `${c.group}:${c.name}@${c.version}`;
  return [...seen.values()].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0)); // the same order everywhere
}

function bom(component, components, when) {
  const body = { metadata: { component, tools: { components: [{ type: 'application', name: 'scripts/sbom.mjs', group: 'dyson-nestbox' }] } }, components };
  const hash = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');
  const uuid = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-${((parseInt(hash[16], 16) & 3) | 8).toString(16)}${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
  return {
    bomFormat: 'CycloneDX', specVersion: '1.5', serialNumber: `urn:uuid:${uuid}`, version: 1,
    metadata: { timestamp: when, ...body.metadata },
    components,
  };
}

// SOURCE_DATE_EPOCH (the release commit's time, as the release workflows set it) makes the file reproducible.
const when = () => (process.env.SOURCE_DATE_EPOCH ? new Date(Number(process.env.SOURCE_DATE_EPOCH) * 1000) : new Date()).toISOString().replace(/\.\d+Z$/, 'Z');

export function serverBom(version, { root = ROOT, time = when() } = {}) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const deps = Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies });
  const components = deps.map((name) => ({ type: 'library', name, version: pkg.dependencies?.[name] || pkg.optionalDependencies?.[name], purl: `pkg:npm/${name}` }));
  for (const a of reuseAnnotations(fs.readFileSync(path.join(root, 'REUSE.toml'), 'utf8'))) {
    const copyright = [].concat(a['SPDX-FileCopyrightText'] || []);
    if (!copyright.length || copyright.every((c) => OWN.test(c))) continue;
    const paths = [].concat(a.path || []);
    components.push({
      type: 'file', name: path.basename(paths[0]).replace(/[-_]?\*.*$/, '') || paths[0], description: a.note.slice(0, 300) || undefined,
      copyright: copyright.join('; '), licenses: [{ license: { id: a['SPDX-License-Identifier'] } }],
      properties: paths.map((p) => ({ name: 'dyson-nestbox:path', value: p })),
    });
  }
  return bom({ type: 'application', name: 'dyson-nestbox', version, licenses: [{ license: { id: 'EUPL-1.2' } }],
    purl: `pkg:generic/dyson-nestbox@${version}`, externalReferences: [{ type: 'vcs', url: REPO }],
    description: 'Dyson-Nestbox server and web app. Needs Node.js 22 or later; no npm dependencies.' }, components, time);
}

export function androidBom(version, report, { time = when() } = {}) {
  const components = gradleComponents(report).map((c) => ({ type: 'library', group: c.group, name: c.name, version: c.version, purl: `pkg:maven/${c.group}/${c.name}@${c.version}` }));
  return bom({ type: 'application', name: 'dyson-nestbox-app', version, licenses: [{ license: { id: 'EUPL-1.2' } }],
    purl: `pkg:generic/dyson-nestbox-app@${version}`, externalReferences: [{ type: 'vcs', url: REPO }],
    description: 'Dyson-Nestbox Android app (fr.dysonnestbox.app).' }, components, time);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [kind, version, file] = process.argv.slice(2);
  const ok = /^\d+\.\d+\.\d+$/.test(version || '');
  if (!ok || !['server', 'android'].includes(kind) || (kind === 'android' && !file)) {
    console.error('Usage: node scripts/sbom.mjs server <version>  |  node scripts/sbom.mjs android <version> <gradle-deps.txt>');
    process.exit(1);
  }
  const doc = kind === 'server' ? serverBom(version) : androidBom(version, fs.readFileSync(file, 'utf8'));
  if (kind === 'android' && !doc.components.length) { console.error('No libraries found in ' + file + ' – is it the output of :app:dependencies?'); process.exit(1); }
  process.stdout.write(JSON.stringify(doc, null, 2) + '\n');
}
