// Translation review with a spreadsheet (1.9.0): native speakers check the texts in Excel, LibreOffice
// or Google Sheets, without touching the code.
//
//   npm run translations -- export lb          → translations-lb.csv (every text: English, current, empty column for a better one)
//   npm run translations -- import lb FILE.csv → takes the "Better translation" column into web/i18n/lb.json;
//                                                 better email texts are listed in translations-lb-email.md for a developer
//
// Languages: fr, de, lb, pt. The CSV is UTF-8 with a BOM, so Excel shows accents correctly.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [cmd, lang, file] = process.argv.slice(2);
const LANGS = ['fr', 'de', 'lb', 'pt', 'it'];
if (!['export', 'import'].includes(cmd) || !LANGS.includes(lang)) {
  console.log('Usage: npm run translations -- export <fr|de|lb|pt|it>\n       npm run translations -- import <fr|de|lb|pt|it> <file.csv>');
  process.exit(1);
}
const uiFile = path.join(root, 'web/i18n', `${lang}.json`);
const ui = JSON.parse(fs.readFileSync(uiFile, 'utf8'));
const { T } = await import(path.join(root, 'server/mail.js'));

const csvCell = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  text = text.replace(/^\uFEFF/, '');
  // Excel in French or German saves with ";" – take the separator from the header line.
  const headLine = text.split('\n')[0].replace(/"[^"]*"/g, '');
  const sep = (headLine.match(/;/g) || []).length > (headLine.match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

if (cmd === 'export') {
  const head = ['Where', 'Key', 'English', 'Current translation', 'Better translation (leave empty if fine)', 'Comment'];
  const lines = [head.map(csvCell).join(',')];
  for (const [k, v] of Object.entries(ui)) lines.push(['screen', k, k, v, '', ''].map(csvCell).join(','));
  for (const [k, v] of Object.entries(T[lang] || {})) lines.push(['email', k, T.en[k] ?? '', v, '', ''].map(csvCell).join(','));
  const out = path.join(process.cwd(), `translations-${lang}.csv`);
  fs.writeFileSync(out, '\uFEFF' + lines.join('\r\n') + '\r\n');
  console.log(`Written ${out} (${lines.length - 1} texts). Placeholders like {name} must stay as they are.`);
} else {
  if (!file) { console.error('Which CSV file?'); process.exit(1); }
  const rows = parseCsv(fs.readFileSync(file, 'utf8'));
  const head = rows.shift() || [];
  const col = (re) => head.findIndex((h) => re.test(h));
  const iWhere = col(/where/i), iKey = col(/^key$/i), iBetter = col(/better/i), iComment = col(/comment/i);
  if (iKey < 0 || iBetter < 0) { console.error('Columns "Key" and "Better translation" not found.'); process.exit(1); }
  const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
  let changed = 0; const problems = []; const email = [];
  for (const r of rows) {
    const key = r[iKey], better = (r[iBetter] || '').trim();
    if (!key || !better) continue;
    if (r[iWhere] === 'email') { email.push(`- \`${key}\`: ${better}${r[iComment] ? `  \n  _${r[iComment]}_` : ''}`); continue; }
    if (!(key in ui)) { problems.push(`unknown text: ${key}`); continue; }
    if (ph(better) !== ph(key)) { problems.push(`placeholders differ, not taken: ${key}`); continue; }
    if (ui[key] !== better) { ui[key] = better; changed++; }
  }
  fs.writeFileSync(uiFile, JSON.stringify(ui, null, 2) + '\n');
  if (email.length) fs.writeFileSync(path.join(process.cwd(), `translations-${lang}-email.md`), `# Better email texts (${lang})\n\nApply these in server/mail.js (T.${lang}).\n\n${email.join('\n')}\n`);
  console.log(`${changed} screen texts updated in web/i18n/${lang}.json.${email.length ? ` ${email.length} email texts listed in translations-${lang}-email.md.` : ''}`);
  if (problems.length) console.log('Not taken:\n  ' + problems.join('\n  '));
}
