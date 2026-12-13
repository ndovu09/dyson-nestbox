#!/usr/bin/env node
// Publishes a release on Codeberg with the printable guides attached (1.20.1), and keeps the repository's
// topics up to date. Run it on the maintainer's laptop after pushing a signed tag:
//
//   node scripts/codeberg-release.mjs                  # the version in package.json (tag v1.20.1)
//   node scripts/codeberg-release.mjs v1.20.1 --attach tools/books/out/nestbox-starter-books-2026-12.zip
//   node scripts/codeberg-release.mjs starter-books-2026-12 --attach tools/books/out/nestbox-starter-books-2026-12.zip --attach tools/books/out/nestbox-starter-books-2026-12.zip.sha256
//
// The access token comes from CODEBERG_TOKEN, or from the token git already keeps for codeberg.org in
// ~/.git-credentials. It is never printed. A v… release is only made for a tag that is already on Codeberg,
// so release tags stay the signed ones you pushed (Codeberg would otherwise make an unsigned tag).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const attach = [];
for (let i = 0; i < args.length; i++) if (args[i] === '--attach') { attach.push(path.resolve(args[i + 1])); args.splice(i, 2); i--; }
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const tag = args[0] || `v${version}`;
const die = (msg) => { console.error(`Stop: ${msg}`); process.exit(1); };

// Which repository (from the git remote), and the token
let remote = '';
try { remote = execFileSync('git', ['-C', root, 'remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim(); } catch {}
const m = remote.match(/codeberg\.org[/:]([^/]+)\/([^/.]+)(\.git)?$/);
const [owner, repo] = m ? [m[1], m[2]] : ['ndovu09', 'dyson-nestbox'];
let token = process.env.CODEBERG_TOKEN || '';
if (!token) {
  try {
    const line = fs.readFileSync(path.join(os.homedir(), '.git-credentials'), 'utf8').split('\n').find((l) => /@codeberg\.org/.test(l));
    if (line) token = decodeURIComponent(new URL(line.trim()).password);
  } catch {}
}
if (!token) die('no access token. Set CODEBERG_TOKEN (a token with repository read and write), or push once with git so it is saved.');
const API = `https://codeberg.org/api/v1/repos/${owner}/${repo}`;
const call = async (method, url, body, isForm = false) => {
  const res = await fetch(url.startsWith('http') ? url : API + url, { method, headers: { Authorization: `token ${token}`, Accept: 'application/json', ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}) }, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
};

// Release notes: the CHANGELOG section for this version
function notes() {
  const v = tag.replace(/^v/, '');
  const log = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  const start = log.indexOf(`## [${v}]`);
  if (start < 0) return '';
  const next = log.indexOf('\n## [', start + 5);
  return log.slice(start, next < 0 ? undefined : next).split('\n').slice(1).join('\n').trim();
}

const isVersion = /^v\d+\.\d+\.\d+$/.test(tag);
if (isVersion) {
  const remoteTags = execFileSync('git', ['-C', root, 'ls-remote', '--tags', 'origin', tag], { encoding: 'utf8' });
  if (!remoteTags.trim()) die(`the tag ${tag} is not on Codeberg yet. Sign and push it first: git tag -s ${tag} -m "Dyson-Nestbox ${tag.slice(1)}" && git push origin ${tag}`);
}
const files = [...(isVersion ? fs.readdirSync(path.join(root, 'docs', 'pdf')).filter((f) => f.endsWith('.pdf')).sort().map((f) => path.join(root, 'docs', 'pdf', f)) : []), ...attach];
for (const f of files) if (!fs.existsSync(f)) die(`${f} does not exist.`);
if (isVersion) {
  const pdfVersion = fs.readFileSync(files[0]).toString('latin1').includes(`/DysonNestboxVersion (${tag.slice(1)})`);
  if (!pdfVersion) die(`docs/pdf does not hold the guides for ${tag}. Run npm run guides (or npm test), commit and push first.`);
}

let rel = await call('GET', `/releases/tags/${encodeURIComponent(tag)}`);
if (rel.status === 404) {
  const body = isVersion
    ? { tag_name: tag, name: `Dyson-Nestbox ${tag.slice(1)}`, body: `${notes()}\n\n**Printable guides** for pupils, teachers and admins (English, French, German, Luxembourgish) are attached. Install or update: see docs/install/updating.md. Releases are signed (SECURITY.md).`, draft: false, prerelease: false }
    : { tag_name: tag, target_commitish: 'main', name: tag.startsWith('starter-books-') ? `Starter books ${tag.slice('starter-books-'.length)}` : tag, body: tag.startsWith('starter-books-') ? 'The 80 public-domain books of the reading starter list, from Project Gutenberg, in one file. Schools download it from Books → Starter list → Download the starter books. See docs/guides/reading-books.md.' : '', draft: false, prerelease: false };
  rel = await call('POST', '/releases', body);
  if (rel.status >= 300) die(`Codeberg did not make the release (${rel.status}): ${JSON.stringify(rel.data)}`);
  console.log(`Made the release “${rel.data.name}”.`);
} else if (rel.status >= 300) die(`Codeberg answered ${rel.status}: ${JSON.stringify(rel.data)}`);
else console.log(`The release for ${tag} is already there – updating its files.`);

for (const f of files) {
  const name = path.basename(f);
  const old = (rel.data.assets || []).find((a) => a.name === name);
  if (old) await call('DELETE', `/releases/${rel.data.id}/assets/${old.id}`);
  const form = new FormData();
  form.append('attachment', new Blob([fs.readFileSync(f)]), name);
  const up = await call('POST', `/releases/${rel.data.id}/assets?name=${encodeURIComponent(name)}`, form, true);
  if (up.status >= 300) die(`${name} was not uploaded (${up.status}): ${JSON.stringify(up.data)}`);
  console.log(`  attached ${name} (${(fs.statSync(f).size / 1024).toFixed(0)} KB)`);
}

// Topics, so people looking for these things on Codeberg find the project
const topics = ['school', 'education', 'portfolio', 'privacy', 'gdpr', 'luxembourg', 'self-hosted', 'pwa', 'eupl', 'school-library', 'seesaw-alternative', 'multilingual'];
const t = await call('PUT', '/topics', { topics });
console.log(t.status < 300 ? `Topics: ${topics.join(', ')}` : `Topics not changed (${t.status}).`);
console.log(`Done: https://codeberg.org/${owner}/${repo}/releases/tag/${encodeURIComponent(tag)}`);
