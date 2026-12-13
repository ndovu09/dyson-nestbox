// Built-in documentation (1.0.0): every installation shows the documentation for the exact
// version it runs, at /docs/, without sign-in and without contacting any other site.
// Markdown files come from the docs/ folder and a few files in the project root.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderMarkdown, esc } from './markdown.js';
import { guidePdf, GUIDE_RE } from './guides.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(here, '..');
export const DOCS_DIR = path.join(REPO_ROOT, 'docs');
export const ROOT_FILES = ['README.md', 'README.fr.md', 'README.de.md', 'README.lb.md', 'CHANGELOG.md', 'SECURITY.md', 'CONTRIBUTING.md', 'GOVERNANCE.md', 'ROADMAP.md', 'CODE_OF_CONDUCT.md', 'NOTICE', 'LICENSE'];
const IMAGES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const inside = (dir, file) => file === dir || file.startsWith(dir + path.sep);

/** Turns a /docs/… path into a file on disk, or null. */
export function resolveDoc(urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath.replace(/^\/docs\/?/, '')); } catch { return null; }
  if (rel.includes('\0') || rel.split('/').some((s) => s === '..')) return null;
  rel = rel.replace(/\/+$/, '');
  if (!rel) rel = 'index.md';
  const inDocs = path.normalize(path.join(DOCS_DIR, rel));
  if (inside(DOCS_DIR, inDocs) && fs.existsSync(inDocs) && fs.statSync(inDocs).isFile()) return inDocs;
  if (inside(DOCS_DIR, inDocs) && fs.existsSync(path.join(inDocs, 'README.md'))) return path.join(inDocs, 'README.md');
  if (inside(DOCS_DIR, inDocs) && fs.existsSync(inDocs) && fs.statSync(inDocs).isDirectory()) return inDocs + path.sep; // a folder: list its documents
  if (!rel.includes('/') && ROOT_FILES.includes(rel)) {
    const f = path.join(REPO_ROOT, rel);
    if (fs.existsSync(f)) return f;
  }
  return null;
}

/** The /docs URL for a file on disk, or null when it is not part of the built-in docs. */
export function docUrl(file) {
  if (inside(DOCS_DIR, file)) return '/docs/' + path.relative(DOCS_DIR, file).split(path.sep).join('/');
  if (path.dirname(file) === REPO_ROOT && ROOT_FILES.includes(path.basename(file))) return '/docs/' + path.basename(file);
  return null;
}

function linkMapper(file, repoUrl) {
  return (url) => {
    if (/^(https?:|mailto:)/i.test(url) || url.startsWith('#') || url.startsWith('/')) return url;
    if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return null; // no javascript:, data: and so on (1.31.1: any scheme name)
    const [p, hash = ''] = url.split('#');
    const abs = path.resolve(path.dirname(file), p);
    const local = docUrl(abs);
    if (local && fs.existsSync(abs)) return local + (hash ? '#' + hash : '');
    if (repoUrl && inside(REPO_ROOT, abs)) {
      const rel = path.relative(REPO_ROOT, abs).split(path.sep).join('/');
      return `${repoUrl}${/github\.com/.test(repoUrl) ? '/blob/main/' : '/src/branch/main/'}${rel}${hash ? '#' + hash : ''}`;
    }
    return null;
  };
}

// 1.33.0: the other languages a document exists in (guide.md, guide.fr.md, guide.de.md …), shown above it.
const LANG_NAMES = { en: 'English', fr: 'Français', de: 'Deutsch', lb: 'Lëtzebuergesch', pt: 'Português', it: 'Italiano' };
export function languageVersions(file) {
  const m = /^(.*?)(?:\.(fr|de|lb|pt|it|en))?\.md$/.exec(path.basename(file || ''));
  if (!m || !file || !inside(DOCS_DIR, file)) return [];
  const dir = path.dirname(file);
  const found = [];
  for (const lang of Object.keys(LANG_NAMES)) {
    const name = lang === 'en' ? (fs.existsSync(path.join(dir, `${m[1]}.md`)) ? `${m[1]}.md` : `${m[1]}.en.md`) : `${m[1]}.${lang}.md`;
    if (fs.existsSync(path.join(dir, name))) found.push({ lang, name: LANG_NAMES[lang], url: docUrl(path.join(dir, name)), current: path.join(dir, name) === file });
  }
  return found.length > 1 ? found : [];
}

function page({ title, body, lang, version, repoUrl, file, toc }) {
  const langs = file && !file.endsWith(path.sep) ? languageVersions(file) : [];
  const langBar = langs.length ? `<nav class="doc-langs" aria-label="Languages">${langs.map((l) => (l.current ? `<strong lang="${l.lang}">${esc(l.name)}</strong>` : `<a href="${esc(l.url)}" lang="${l.lang}" hreflang="${l.lang}">${esc(l.name)}</a>`)).join(' · ')}</nav>` : '';
  const src = repoUrl && file ? `${repoUrl}${/github\.com/.test(repoUrl) ? '/blob/main/' : '/src/branch/main/'}${path.relative(REPO_ROOT, file).split(path.sep).join('/')}` : null;
  const contents = toc.length > 3 ? `<nav class="toc" aria-label="Contents"><strong>Contents</strong><ul>${toc.map((h) => `<li><a href="#${esc(h.id)}">${esc(h.text)}</a></li>`).join('')}</ul></nav>` : '';
  return `<!doctype html>
<html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Dyson-Nestbox documentation</title>
<link rel="stylesheet" href="/css/docs.css"><link rel="icon" href="/icons/logo.svg">
</head><body>
<header class="docs-top"><a class="docs-brand" href="/docs/"><img src="/icons/logo.svg" alt="" width="32" height="32"> Dyson-Nestbox · Documentation</a>
<nav><a href="/docs/">All documents</a><a href="/#/privacy">What Dyson-Nestbox stores</a><a href="/">Back to the app</a></nav></header>
<main class="docs-main">${contents}<article>${langBar}${body}</article></main>
<footer class="docs-foot">This is the documentation for <strong>Dyson-Nestbox ${esc(version)}</strong>, the version running on this server.
${src ? `<a href="${esc(src)}" rel="noopener noreferrer">This page in the source code</a> · ` : ''}${repoUrl ? `<a href="${esc(repoUrl)}" rel="noopener noreferrer">Source code</a> · ` : ''}<a href="/docs/CHANGELOG.md">What changed</a> · Licence EUPL-1.2</footer>
</body></html>`;
}

/** Handles GET/HEAD /docs and /docs/… Returns true when it answered. */
export function serveDocs(app, req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  if (pathname === '/docs') { res.writeHead(301, { Location: '/docs/' }); res.end(); return true; }
  // 1.20.1: the printable guides, made by this server for the version it runs
  const pdf = /^\/docs\/pdf\/([\w.-]+)$/.exec(pathname);
  if (pdf && GUIDE_RE.test(pdf[1])) {
    const [, role, lang] = GUIDE_RE.exec(pdf[1]);
    const buf = guidePdf(role, lang);
    res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${pdf[1]}"`, 'Cache-Control': 'no-cache', 'Content-Length': buf.length });
    res.end(req.method === 'HEAD' ? undefined : buf);
    return true;
  }
  const repoUrl = app.cfg.updateRepo || app.cfg.docsUrl || '';
  const file = resolveDoc(pathname);
  const send = (status, type, body) => {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'Content-Length': Buffer.byteLength(body) });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  if (!file) {
    const body = renderMarkdown(`# Page not found\n\nThis document is not part of the documentation on this server.\n\n[See all documents](/docs/)`).html;
    send(404, 'text/html; charset=utf-8', page({ title: 'Not found', body, lang: 'en', version: app.cfg.version, repoUrl, file: null, toc: [] }));
    return true;
  }
  if (file.endsWith(path.sep)) {
    const dir = file.slice(0, -1);
    const name = path.relative(DOCS_DIR, dir).split(path.sep).join('/');
    const items = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
    const md = `# ${name}\n\n${items.map((f) => `- [${f.replace(/\.md$/, '')}](${f})`).join('\n') || 'No documents.'}`;
    const r = renderMarkdown(md, linkMapper(path.join(dir, 'index.md'), repoUrl));
    send(200, 'text/html; charset=utf-8', page({ title: name, body: r.html, lang: 'en', version: app.cfg.version, repoUrl, file: null, toc: [] }));
    return true;
  }
  const ext = path.extname(file).toLowerCase();
  if (IMAGES[ext]) {
    const buf = fs.readFileSync(file);
    res.writeHead(200, { 'Content-Type': IMAGES[ext], 'Cache-Control': 'public, max-age=3600', 'Content-Length': buf.length, ...(ext === '.svg' ? { 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" } : {}) });
    res.end(req.method === 'HEAD' ? undefined : buf);
    return true;
  }
  const text = fs.readFileSync(file, 'utf8');
  const lang = (/\.(fr|de|lb|pt|it)\.md$/.exec(file) || [])[1] || 'en';
  if (ext !== '.md') {
    const body = `<h1>${esc(path.basename(file))}</h1><pre class="plain">${esc(text)}</pre>`;
    send(200, 'text/html; charset=utf-8', page({ title: path.basename(file), body, lang, version: app.cfg.version, repoUrl, file, toc: [] }));
    return true;
  }
  const r = renderMarkdown(text, linkMapper(file, repoUrl));
  send(200, 'text/html; charset=utf-8', page({ title: r.title || path.basename(file), body: r.html, lang, version: app.cfg.version, repoUrl, file, toc: r.headings.filter((h) => h.level === 2) }));
  return true;
}
