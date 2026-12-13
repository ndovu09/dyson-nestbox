// A change to the Android app always comes with a higher versionCode, a new versionName and store change notes in
// four languages (1.34.0, scripts/check-android-version.mjs), so Google Play never refuses the upload.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAndroidVersion, goesIntoApp, readVersion, GRADLE, STORE_LANGS } from '../scripts/check-android-version.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const v = (code, name) => ({ code, name });
const notesFor = (codes) => (lang, code) => (codes.includes(code) ? `Fixes (${lang}).` : null);

test('which files go into the app', () => {
  for (const f of ['android/app/src/main/java/fr/dysonnestbox/app/SchoolLookup.kt', 'android/app/src/main/res/values-de/strings.xml',
    GRADLE, 'android/gradle/libs.versions.toml', 'android/gradle/wrapper/gradle-wrapper.properties', 'android/build.gradle.kts']) {
    assert.ok(goesIntoApp(f), f);
  }
  for (const f of ['android/app/src/test/java/X.kt', 'android/app/src/debug/res/values/strings.xml', 'android/README.md',
    'android/release.sh', 'android/fdroid/fr.dysonnestbox.app.yml', 'server/http.js', 'fastlane/metadata/android/lb/title.txt']) {
    assert.ok(!goesIntoApp(f), f);
  }
});

test('an app change without a new version is refused, with what to do', () => {
  const p = checkAndroidVersion({ changed: ['android/app/src/main/res/values/strings.xml'], before: v(6, '1.3.0'), after: v(6, '1.3.0'), notes: notesFor([]) });
  assert.equal(p.length, 2);
  assert.match(p[0], /raise it to 7/);
  assert.match(p[1], /versionName/);
});

test('a raised version needs change notes in all four languages, within Google Play\'s limit', () => {
  const changed = ['android/app/src/main/java/fr/dysonnestbox/app/MainActivity.kt', GRADLE];
  assert.deepEqual(checkAndroidVersion({ changed, before: v(6, '1.3.0'), after: v(7, '1.3.1'), notes: notesFor([7]) }), []);
  const missing = checkAndroidVersion({ changed, before: v(6, '1.3.0'), after: v(7, '1.3.1'), notes: notesFor([]) });
  assert.equal(missing.length, STORE_LANGS.length);
  const long = checkAndroidVersion({ changed, before: v(6, '1.3.0'), after: v(7, '1.3.1'), notes: () => 'é'.repeat(501) });
  assert.match(long[0], /501 characters/);
  assert.match(checkAndroidVersion({ changed, before: v(6, '1.3.0'), after: v(5, '1.3.1'), notes: notesFor([5]) })[0], /raise it to 7/, 'never down');
});

test('changes outside the app need nothing', () => {
  assert.deepEqual(checkAndroidVersion({ changed: ['server/http.js', 'android/README.md'], before: v(6, '1.3.0'), after: v(6, '1.3.0'), notes: notesFor([]) }), []);
});

test('the app as it stands has change notes for its version', () => {
  const { code, name } = readVersion(fs.readFileSync(path.join(ROOT, GRADLE), 'utf8'));
  assert.ok(Number.isInteger(code) && code > 0 && name, 'versionCode and versionName are readable');
  for (const lang of STORE_LANGS) {
    const file = path.join(ROOT, `fastlane/metadata/android/${lang}/changelogs/${code}.txt`);
    assert.ok(fs.existsSync(file), `fastlane/metadata/android/${lang}/changelogs/${code}.txt`);
    assert.ok([...fs.readFileSync(file, 'utf8').trim()].length <= 500, `${lang}: at most 500 characters`);
  }
  const fdroid = fs.readFileSync(path.join(ROOT, 'android/fdroid/fr.dysonnestbox.app.yml'), 'utf8');
  assert.match(fdroid, new RegExp(`CurrentVersionCode: ${code}\\b`), 'the F-Droid recipe names the current version');
});
