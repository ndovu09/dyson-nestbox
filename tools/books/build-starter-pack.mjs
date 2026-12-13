#!/usr/bin/env node
// Builds the starter-books file (1.20.0) – run once by the maintainer on a laptop, not by schools' servers.
//
//   node tools/books/build-starter-pack.mjs [--version 2026-12] [--out dir] [--mirror https://gutenberg.pglaf.org] [--write]
//
// For each book of the starter list it downloads Project Gutenberg's "HTML (zip)" file from a Project Gutenberg
// MIRROR – never from the www.gutenberg.org web pages, which Project Gutenberg's robot policy reserves for people
// (https://www.gutenberg.org/policy/robot_access.html: automated access only through the harvest address, mirrors
// or the catalogue files). The default mirror is Project Gutenberg's own gutenberg.pglaf.org (listed in
// https://www.gutenberg.org/MIRRORS.ALL); one request per book, 2.5 seconds apart. It checks that each file is the
// right book, and puts its HTML and pictures in one ZIP with a manifest. Publish the result as a release asset
// on Codeberg (tag starter-books-<version>); schools' servers then download it from Codeberg, once.
// --write puts the file's address and SHA-256 into server/books/starter-pack.json (commit that before the next
// release, so servers check the file they download).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as G from '../../server/books/gutenberg.js';
import { ZipWriter } from '../../server/zip.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name, d) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : d; };
const version = arg('--version', new Date().toISOString().slice(0, 7));
const outDir = path.resolve(arg('--out', path.join(root, 'tools', 'books', 'out')));
const write = process.argv.includes('--write');
const PAUSE_MS = 2500;
const MIRROR = arg('--mirror', 'https://gutenberg.pglaf.org').replace(/\/+$/, '');
if (/(^|\.)www\.gutenberg\.org$/i.test(new URL(MIRROR).hostname)) { console.error('Use a mirror, not www.gutenberg.org (Project Gutenberg robot policy).'); process.exit(1); }
/** Where a book lives in Project Gutenberg's main collection: #12345 → 1/2/3/4/12345, #7 → 0/7. */
const dirOf = (n) => { const s = String(n); return s.length === 1 ? `0/${s}` : `${s.slice(0, -1).split('').join('/')}/${s}`; };
const UA = 'DysonNestbox starter-books builder (maintainer, run by hand; https://codeberg.org/ndovu09/dyson-nestbox)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const { books } = JSON.parse(fs.readFileSync(path.join(root, 'server', 'books', 'catalogue.json'), 'utf8'));
fs.mkdirSync(outDir, { recursive: true });
const cacheDir = path.join(outDir, 'cache');
fs.mkdirSync(cacheDir, { recursive: true });

async function download(n) {
  const cached = path.join(cacheDir, `${n}.zip`);
  if (fs.existsSync(cached)) return fs.readFileSync(cached); // a second run asks Project Gutenberg for nothing it already gave
  // The generated "HTML (zip)" (cache/epub, also served as cache/generated), else the main collection's own HTML zip.
  for (const url of [`${MIRROR}/cache/epub/${n}/pg${n}-h.zip`, `${MIRROR}/cache/generated/${n}/pg${n}-h.zip`, `${MIRROR}/${dirOf(n)}/${n}-h.zip`]) {
    await sleep(PAUSE_MS);
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!res.ok) { console.log(`  ${res.status} ${url}`); continue; }
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(cached, buf);
    return buf;
  }
  return null;
}

const name = `nestbox-starter-books-${version}.zip`;
const file = path.join(outDir, name);
const zip = new ZipWriter(file);
const manifest = { format: 1, version, built: new Date().toISOString().slice(0, 10), source: `Project Gutenberg (www.gutenberg.org), downloaded from the mirror ${MIRROR} – public-domain books; see each book’s credits`, books: [] };
const problems = [];
for (const e of books) {
  process.stdout.write(`#${e.ebook} ${e.title} … `);
  const buf = await download(e.ebook);
  if (!buf) { problems.push(`${e.ebook}: no HTML zip`); console.log('not found'); continue; }
  let files;
  try { files = G.readZip(buf); } catch (err) { problems.push(`${e.ebook}: ${err.message}`); console.log('bad zip'); continue; }
  const html = G.htmlInZip(files);
  if (!html) { problems.push(`${e.ebook}: no HTML inside`); console.log('no html'); continue; }
  const meta = G.readMeta(G.decodeHtml(files.get(html.name)));
  if (!G.sameTitle(meta.title, e.title)) { problems.push(`${e.ebook}: title is “${meta.title}”`); console.log('wrong title'); continue; }
  let bytes = 0; let count = 0;
  for (const [n, data] of files) {
    if (!n.startsWith(html.dir) || /(^|\/)(__MACOSX|\.)/.test(n)) continue;
    const rel = n === html.name ? `pg${e.ebook}-images.html` : n.slice(html.dir.length);
    if (n !== html.name && !/\.(jpe?g|png|gif)$/i.test(rel)) continue; // the story and its pictures only
    zip.add(`books/${e.ebook}/${rel}`, data, { compress: /\.html?$/i.test(rel) });
    bytes += data.length; count++;
  }
  manifest.books.push({ ebook: e.ebook, title: e.title, files: count, bytes });
  console.log(`${count} files, ${(bytes / 1e6).toFixed(1)} MB`);
}
zip.add('manifest.json', JSON.stringify(manifest, null, 2));
zip.close();

const sha256 = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
fs.writeFileSync(`${file}.sha256`, `${sha256}  ${name}\n`);
console.log(`\n${manifest.books.length} of ${books.length} books → ${file}`);
console.log(`SHA-256 ${sha256}`);
if (problems.length) console.log(`\nLeft out:\n  ${problems.join('\n  ')}`);
const url = `https://codeberg.org/ndovu09/dyson-nestbox/releases/download/starter-books-${version}/${name}`;
console.log(`\nPublish: create the tag starter-books-${version} on Codeberg, make a release for it and attach\n  ${name}\n  ${name}.sha256\nThe address will be\n  ${url}`);
if (write) {
  const p = path.join(root, 'server', 'books', 'starter-pack.json');
  fs.writeFileSync(p, JSON.stringify({ version, url, hosts: ['codeberg.org'], sha256 }, null, 2) + '\n');
  console.log(`\nWritten to ${path.relative(root, p)} – commit it with the next release.`);
}
