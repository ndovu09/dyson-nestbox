// Every guide in English, French, German and Luxembourgish, and every translation made from the current English
// (1.33.0, scripts/check-guides.mjs). When this fails after a change to an English guide: update the translations,
// then `node scripts/check-guides.mjs --stamp <name>.<lang>.md`. `--changes <name>.<lang>.md` shows what changed.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkGuides, hashOf, linkedAnchors, translationPath } from '../scripts/check-guides.mjs';
import { renderMarkdown } from '../server/markdown.js';
import { languageVersions } from '../server/docs.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('every guide exists in fr, de and lb, made from the current English, with the anchors the app links to', () => {
  const { problems, sources, translations } = checkGuides();
  assert.ok(sources >= 20, `${sources} English guides`);
  assert.ok(translations >= sources * 3, `${translations} translations`);
  assert.deepEqual(problems.map((p) => `${p.kind} ${p.file}: ${p.detail}`), []);
});

test('the check notices a changed English text and finds the app\'s anchors', () => {
  assert.notEqual(hashOf('Hello\n'), hashOf('Hello!\n'));
  assert.equal(hashOf('a\r\nb'), hashOf('a\nb'), 'line ends do not count');
  const anchors = linkedAnchors();
  assert.ok(anchors['teacher.md']?.has('the-word-check'), 'web/js links to teacher.md#the-word-check');
});

test('translations keep the app\'s anchors and hide their source line', () => {
  const r = renderMarkdown('<!-- translated from x.md, sha256 000000000000 -->\n# Titre\n\n## La vérification des mots {#the-word-check}\n\n## Bad {#X"><b>}', () => null);
  assert.ok(!r.html.includes('translated from'), 'the source line is not shown');
  assert.deepEqual(r.headings.map((h) => h.id), ['titre', 'the-word-check', 'bad-x']);
  assert.ok(!/<b>|"><|onerror/.test(r.html), 'only simple anchors are taken; anything else stays escaped text');
});

test('a guide page links to its other languages', () => {
  const langs = languageVersions(path.join(ROOT, 'docs/guides/teacher.fr.md'));
  assert.deepEqual(langs.map((l) => l.lang), ['en', 'fr', 'de', 'lb']);
  assert.equal(langs.find((l) => l.current).lang, 'fr');
  assert.equal(langs[0].url, '/docs/guides/teacher.md');
  assert.deepEqual(languageVersions(path.join(ROOT, 'docs/security/threat-model.md')), [], 'one language: no bar');
});

test('--stamp with a folder stamps exactly that file (1.33.1)', () => {
  // admin.fr.md exists both as a guide and as a printable guide: a path with a folder must pick the one named.
  assert.equal(translationPath('docs/guides/pdf/admin.fr.md'), 'docs/guides/pdf/admin.fr.md');
  assert.equal(translationPath('docs/guides/admin.fr.md'), 'docs/guides/admin.fr.md');
  assert.equal(translationPath('parent.de.md'), 'docs/guides/parent.de.md', 'a bare name still finds the guide');
});
