// Printable guides (1.20.1): one PDF for pupils, teachers and admins in English, French, German and
// Luxembourgish, made from docs/guides/pdf/<role>.<lang>.md. The server makes them itself, stamped with the version
// it runs, so the PDFs on a school's server always match it. `npm run guides` writes the same files to docs/pdf/
// (also run before the tests), so the copies on Codeberg match each release too.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderGuide } from './pdf/guide-pdf.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
export const GUIDE_ROLES = ['pupil', 'teacher', 'admin'];
export const GUIDE_LANGS = ['en', 'fr', 'de', 'lb'];
export const guideFile = (role, lang) => `dyson-nestbox-${role}-guide-${lang}.pdf`;
export const GUIDE_RE = /^dyson-nestbox-(pupil|teacher|admin)-guide-(en|fr|de|lb)\.pdf$/;

const LABEL = {
  en: { pupil: 'Guide for pupils', teacher: 'Guide for teachers', admin: 'Guide for school admins', page: (n, m) => `Page ${n} of ${m}` },
  fr: { pupil: 'Guide pour les élèves', teacher: 'Guide pour les enseignants', admin: 'Guide pour les administrateurs', page: (n, m) => `Page ${n} sur ${m}` },
  de: { pupil: 'Anleitung für Kinder', teacher: 'Anleitung für Lehrkräfte', admin: 'Anleitung für Schul-Admins', page: (n, m) => `Seite ${n} von ${m}` },
  lb: { pupil: 'Guide fir Kanner', teacher: 'Guide fir Enseignanten', admin: 'Guide fir Administrateuren', page: (n, m) => `Säit ${n} vu ${m}` },
};

/** The version and the date of the newest entry in CHANGELOG.md (so the PDFs do not change between runs). */
export function releaseInfo() {
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  let date = '';
  try { date = (fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8').match(new RegExp(`## \\[${version.replace(/\./g, '\\.')}\\] – (\\d{4}-\\d{2}-\\d{2})`)) || [])[1] || ''; } catch {}
  return { version, date };
}

/** One guide as a PDF: { pdf, missing }. */
export function buildGuide(role, lang, info = releaseInfo()) {
  const markdown = fs.readFileSync(path.join(ROOT, 'docs', 'guides', 'pdf', `${role}.${lang}.md`), 'utf8');
  const subtitle = (markdown.match(/<!--\s*subtitle:\s*([\s\S]*?)\s*-->/) || [])[1] || '';
  const L = LABEL[lang];
  return renderGuide({ markdown, lang, version: info.version, date: info.date, docLabel: L[role], pageLabel: L.page, large: role === 'pupil', subtitle });
}

const cache = new Map();
/** For the server: the PDF bytes, made once per process. */
export function guidePdf(role, lang) {
  const key = `${role}.${lang}`;
  if (!cache.has(key)) cache.set(key, buildGuide(role, lang).pdf);
  return cache.get(key);
}
