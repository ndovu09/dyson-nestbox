#!/usr/bin/env node
// Writes the printable guides to docs/pdf/ (1.20.1). Runs before `npm test`, so every release commit carries
// PDFs that match its version; the same PDFs are made by the server at /docs/pdf/….
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDE_ROLES, GUIDE_LANGS, guideFile, buildGuide, releaseInfo } from '../server/guides.js';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'pdf');
fs.mkdirSync(out, { recursive: true });
const info = releaseInfo();
let changed = 0; let problems = 0;
for (const role of GUIDE_ROLES) for (const lang of GUIDE_LANGS) {
  const { pdf, missing } = buildGuide(role, lang, info);
  if (missing.length) { problems++; console.error(`${role}.${lang}.md: these characters cannot be printed: ${missing.join(' ')}`); }
  const file = path.join(out, guideFile(role, lang));
  const old = fs.existsSync(file) ? fs.readFileSync(file) : null;
  if (!old || !old.equals(pdf)) { fs.writeFileSync(file, pdf); changed++; }
}
if (!info.date) console.error(`CHANGELOG.md has no entry for ${info.version} yet – the guides show no date.`);
console.log(`Guides for Dyson-Nestbox ${info.version}: ${GUIDE_ROLES.length * GUIDE_LANGS.length} PDFs in docs/pdf, ${changed} changed.`);
if (problems) process.exit(1);
