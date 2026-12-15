// Checks the code style rules in CONTRIBUTING.md ("Code style") that a program can check (1.32.0).
// Runs in `npm test` (tests/style.test.js), so every pull request on Codeberg and every push to GitHub enforces them;
// `npm run lint` runs it on its own and lists every problem with its file and line.
//
// It needs no outside tools, like the rest of the project. The rules are the ones the code already follows:
//   every file    UTF-8 without a byte-order mark, LF line ends, a final newline, no trailing spaces,
//                 indentation with spaces (never tabs), no leftover merge-conflict markers
//   shell         a #! line and `set -u` (most also -e and pipefail; web-update.sh handles each error itself)
//   JavaScript    parses (node --check), no `debugger`, no eval() or new Function() (they run text as code)
// REUSE-IgnoreStart (these lines mention the SPDX tags, they are not this file's own)
//   source files  (1.33.0) a copyright line and a licence line, REUSE-style: "SPDX-FileCopyrightText: <year> <holder>"
//                 and "SPDX-License-Identifier: EUPL-1.2" (JavaScript, shell, Kotlin, Swift, CSS, HTML, Python, YAML)
// REUSE-IgnoreEnd
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['.git', 'node_modules', 'data', 'corpus', 'findings', 'out', 'build', '.gradle', '__pycache__']);
// 1.33.0: generated or third-party folders are skipped by their path, not their name – skipping every folder called
// "pdf" also skipped the server's own PDF code (server/pdf), which the badge criteria test found.
const SKIP_PATHS = new Set(['docs/pdf', 'web/fonts', 'fuzz/seeds']);
const TEXT = /\.(m?js|ya?ml|sh|css|kts?|swift)$/;
const JS = /\.m?js$/;
// 1.33.0: every source file names its copyright holder and its licence (OpenSSF Best Practices, gold level).
const SOURCE = /\.(m?js|cjs|sh|kts?|swift|css|html|py|ya?ml)$/;
// Built from a string so this file does not match its own rule.
const DEBUGGER = new RegExp('(^|[^.\\w$])' + 'debug' + 'ger\\b');

export function listFiles(root = ROOT) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        const relDir = path.relative(root, path.join(dir, e.name)).split(path.sep).join('/');
        if (!SKIP_DIRS.has(e.name) && !SKIP_PATHS.has(relDir)) walk(path.join(dir, e.name));
        continue;
      }
      const rel = path.relative(root, path.join(dir, e.name)).split(path.sep).join('/');
      if (TEXT.test(rel) || SOURCE.test(rel)) out.push(rel);
    }
  };
  walk(root);
  for (const dir of ['.github', '.forgejo']) if (fs.existsSync(path.join(root, dir))) walk(path.join(root, dir));
  return [...new Set(out)].sort();
}

/** Line ends, spacing and merge markers – for code and configuration (not HTML pages, whose layout may need them). */
function textRules(text, lines, add) {
  if (text.charCodeAt(0) === 0xfeff) add(1, 'byte-order mark at the start');
  if (text.includes('\r')) add(0, 'Windows (CRLF) line ends – use LF');
  if (text.length && !text.endsWith('\n')) add(0, 'no newline at the end of the file');
  lines.forEach((l, i) => {
    if (/[ \t]+$/.test(l)) add(i + 1, 'trailing spaces');
    if (/^\t/.test(l)) add(i + 1, 'indented with a tab – use spaces');
    if (/^(<{7}|>{7}|={7})( |$)/.test(l)) add(i + 1, 'merge-conflict marker');
  });
}

/** The text rules for one file. Returns a list of { line, rule } (line 0 = the whole file). */
export function checkText(rel, text) {
  const problems = [];
  const add = (line, rule) => problems.push({ line, rule });
  const lines = text.split('\n');
  if (TEXT.test(rel)) textRules(text, lines, add);
  if (/\.sh$/.test(rel)) {
    if (!text.startsWith('#!')) add(1, 'shell script without a #! line');
    if (!/^set -[a-z]*u/m.test(text)) add(0, 'shell script without "set -u" (or set -eu / set -euo pipefail)');
  }
  if (JS.test(rel)) {
    lines.forEach((l, i) => {
      const code = l.replace(/\/\/.*$/, '').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''");
      if (DEBUGGER.test(code)) add(i + 1, 'debugger statement');
      if (/(^|[^.\w$])eval\s*\(/.test(code)) add(i + 1, 'eval() runs text as code');
      if (/\bnew\s+Function\s*\(/.test(code)) add(i + 1, 'new Function() runs text as code');
    });
  }
  if (SOURCE.test(rel)) {
    // REUSE-IgnoreStart (these lines mention the SPDX tags, they are not this file's own)
    if (!/SPDX-FileCopyrightText: \d{4}(-\d{4})? \S/.test(text)) add(0, 'missing the copyright line "SPDX-FileCopyrightText: <year> <holder>"');
    if (!text.includes('SPDX-License-Identifier: EUPL-1.2')) add(0, 'missing the licence line "SPDX-License-Identifier: EUPL-1.2"');
    // REUSE-IgnoreEnd
  }
  return problems;
}

/** node --check every JavaScript file (a few at a time). Returns [{ file, message }]. */
export async function checkSyntax(files, root = ROOT) {
  const js = files.filter((f) => JS.test(f));
  const failures = [];
  const one = (f) => new Promise((resolve) => {
    execFile(process.execPath, ['--check', path.join(root, f)], { timeout: 20000 }, (err, _out, stderr) => {
      if (err) failures.push({ file: f, message: String(stderr || err.message).split('\n').filter(Boolean).slice(0, 4).join(' | ') });
      resolve();
    });
  });
  for (let i = 0; i < js.length; i += 8) await Promise.all(js.slice(i, i + 8).map(one));
  return failures;
}

export async function checkAll(root = ROOT) {
  const files = listFiles(root);
  const problems = [];
  for (const f of files) for (const p of checkText(f, fs.readFileSync(path.join(root, f), 'utf8'))) problems.push({ file: f, ...p });
  for (const s of await checkSyntax(files, root)) problems.push({ file: s.file, line: 0, rule: `does not parse: ${s.message}` });
  return { files: files.length, problems };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { files, problems } = await checkAll();
  for (const p of problems) console.log(`${p.file}${p.line ? ':' + p.line : ''}  ${p.rule}`);
  console.log(problems.length ? `\n${problems.length} problem(s) in ${files} files. See CONTRIBUTING.md (Code style).` : `Style: ${files} files checked, all fine.`);
  process.exitCode = problems.length ? 1 : 0;
}
