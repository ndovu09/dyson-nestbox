#!/usr/bin/env node
// Every guide in every language, and every translation up to date (1.33.0).
//
// The guides are written in English (docs/guides/<name>.md, and the printable ones in docs/guides/pdf/<name>.en.md)
// and translated into French, German and Luxembourgish (<name>.fr.md, .de.md, .lb.md). Each translation starts with a
// line saying which English text it was made from:
//
//   <!-- translated from teacher.md, sha256 3f2a9c1e5b7d -->
//
// (the first 12 characters of the SHA-256 of the English file). When the English file changes, its translations no
// longer match and this check lists them. It also checks that every anchor the app links to (guides/x.md#anchor in
// web/js) exists in the English guide and in each translation – translated headings keep it as "## Titre {#anchor}".
//
//   node scripts/check-guides.mjs                 report (exit 0)
//   node scripts/check-guides.mjs --strict        fail on anything missing or out of date (npm test does this)
//   node scripts/check-guides.mjs --changes teacher.fr.md
//                                                 what changed in the English since that translation was made (git)
//   node scripts/check-guides.mjs --stamp teacher.fr.md [more files]
//                                                 after updating a translation: record the English it now matches
//
// A page that already holds every language itself (the pupil quick card) says so in its first lines:
// <!-- languages: en fr de lb -->
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { renderMarkdown } from '../server/markdown.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REQUIRED = ['fr', 'de', 'lb'];
export const OPTIONAL = ['pt', 'it'];
const SETS = [
  { dir: 'docs/guides', source: (n) => `${n}.md`, isSource: (f) => /^[a-z-]+\.md$/.test(f) },
  { dir: 'docs/guides/pdf', source: (n) => `${n}.en.md`, isSource: (f) => /^[a-z-]+\.en\.md$/.test(f) },
];
const STAMP = /^<!-- translated from ([a-z.-]+\.md), sha256 ([0-9a-f]{12}) -->\s*$/;

export const hashOf = (text) => crypto.createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

/** The anchors the app links to, per guide: { 'teacher.md': Set(['the-word-check', …]) } */
export function linkedAnchors(root = ROOT) {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.js')) {
        for (const m of fs.readFileSync(p, 'utf8').matchAll(/guides\/([a-z-]+\.md)#([a-z0-9-]+)/g)) (out[m[1]] ||= new Set()).add(m[2]);
      }
    }
  };
  walk(path.join(root, 'web', 'js'));
  return out;
}

const anchorsIn = (text) => new Set(renderMarkdown(text, () => null).headings.map((h) => h.id));

/** Every problem found: [{ file, kind, detail }] – kind is missing, stale, unstamped, anchor. */
export function checkGuides() {
  const problems = [];
  const anchors = linkedAnchors();
  let sources = 0; let translations = 0;
  for (const set of SETS) {
    if (!exists(set.dir)) continue;
    for (const f of fs.readdirSync(path.join(ROOT, set.dir)).filter(set.isSource).sort()) {
      const rel = `${set.dir}/${f}`;
      const english = read(rel);
      if (/<!--\s*languages:\s*en fr de lb\b/.test(english.split('\n').slice(0, 5).join('\n'))) continue; // all languages on one page
      sources++;
      const name = f.replace(/(\.en)?\.md$/, '');
      const want = hashOf(english);
      const linked = set.dir === 'docs/guides' ? anchors[f] : null;
      if (linked) {
        const have = anchorsIn(english);
        for (const a of linked) if (!have.has(a)) problems.push({ file: rel, kind: 'anchor', detail: `the app links to #${a}, which is not a heading here` });
      }
      for (const lang of [...REQUIRED, ...OPTIONAL]) {
        const tRel = `${set.dir}/${name}.${lang}.md`;
        if (!exists(tRel)) { if (REQUIRED.includes(lang)) problems.push({ file: tRel, kind: 'missing', detail: `no ${lang} translation of ${f}` }); continue; }
        translations++;
        const text = read(tRel);
        const stamp = STAMP.exec(text.split('\n')[0]);
        if (!stamp || stamp[1] !== f) problems.push({ file: tRel, kind: 'unstamped', detail: `first line must be <!-- translated from ${f}, sha256 … --> (run --stamp after checking it matches)` });
        else if (stamp[2] !== want) problems.push({ file: tRel, kind: 'stale', detail: `${f} changed since this translation (see --changes ${tRel})` });
        if (linked) {
          const have = anchorsIn(text);
          for (const a of linked) if (!have.has(a)) problems.push({ file: tRel, kind: 'anchor', detail: `needs a heading with {#${a}} (the app links to it)` });
        }
      }
    }
  }
  return { problems, sources, translations };
}

export function translationPath(arg) {
  const base = path.basename(arg);
  // A path with a folder (docs/guides/pdf/admin.fr.md) means exactly that file (1.33.1: before, the plain
  // guide of the same name was stamped instead of the printable one).
  if (arg.includes('/') && exists(arg)) return path.relative(ROOT, path.resolve(arg)).split(path.sep).join('/');
  for (const set of SETS) if (exists(`${set.dir}/${base}`) && /\.(fr|de|lb|pt|it)\.md$/.test(base)) return `${set.dir}/${base}`;
  if (exists(arg)) return path.relative(ROOT, path.resolve(arg)).split(path.sep).join('/');
  throw new Error(`not found: ${arg}`);
}
const sourceOf = (tRel) => {
  const dir = path.dirname(tRel); const name = path.basename(tRel).replace(/\.[a-z]{2}\.md$/, '');
  return dir.endsWith('/pdf') ? `${dir}/${name}.en.md` : `${dir}/${name}.md`;
};

export function stamp(tRel) {
  const src = sourceOf(tRel);
  const line = `<!-- translated from ${path.basename(src)}, sha256 ${hashOf(read(src))} -->`;
  const text = read(tRel);
  const lines = text.split('\n');
  if (STAMP.test(lines[0])) lines[0] = line; else lines.unshift(line);
  fs.writeFileSync(path.join(ROOT, tRel), lines.join('\n'));
  return line;
}

function changes(tRel) {
  const src = sourceOf(tRel);
  const stampLine = STAMP.exec(read(tRel).split('\n')[0]);
  if (!stampLine) return `${tRel} has no stamp yet: compare it with ${src} by hand, then run --stamp.`;
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let commits;
  try { commits = git('log', '--format=%H', '--', src).trim().split('\n').filter(Boolean); } catch { return 'git is not available here.'; }
  for (const c of commits) {
    let old;
    try { old = git('show', `${c}:${src}`); } catch { continue; }
    if (hashOf(old) === stampLine[2]) {
      const diff = git('diff', '--no-color', c, '--', src);
      return diff.trim() ? `${src}: changes since ${c.slice(0, 7)}, when ${path.basename(tRel)} was made:\n\n${diff}` : `${src} has no committed changes since ${c.slice(0, 7)}; compare the working copy.`;
    }
  }
  return `The English text this translation was made from (sha256 ${stampLine[2]}) is not in the git history of ${src}: compare the two files by hand.`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args[0] === '--stamp') {
    for (const a of args.slice(1)) console.log(`${translationPath(a)}: ${stamp(translationPath(a))}`);
  } else if (args[0] === '--changes') {
    console.log(changes(translationPath(args[1] || '')));
  } else {
    const { problems, sources, translations } = checkGuides();
    for (const p of problems) console.log(`${p.kind.padEnd(9)} ${p.file}: ${p.detail}`);
    console.log(`Guides: ${sources} in English, ${translations} translations, ${problems.length} problem${problems.length === 1 ? '' : 's'}.`);
    if (problems.length && args.includes('--strict')) process.exit(1);
  }
}
