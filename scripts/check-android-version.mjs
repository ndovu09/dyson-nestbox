#!/usr/bin/env node
// Every change to the Android app gets a new version number (1.34.0). Google Play refuses an upload whose
// versionCode it has seen before, and F-Droid and phones only offer an update when versionCode goes up. So when a
// pull request changes anything that goes into the app, android/app/build.gradle.kts must raise versionCode,
// change versionName, and come with the change notes for the stores in all four languages.
//
//   node scripts/check-android-version.mjs <base> <head>   # a pull request (Codeberg's Tests workflow)
//   node scripts/check-android-version.mjs                 # this branch against origin/main
//   node scripts/check-android-version.mjs --tag            # versionCode against the last app-v… tag (android/release.sh)
//
// Fix a failure: in android/app/build.gradle.kts raise versionCode by 1 and versionName (1.3.0 → 1.3.1 for fixes,
// 1.4.0 for something new), then write fastlane/metadata/android/{en-US,fr-FR,de-DE,lb}/changelogs/<versionCode>.txt
// (at most 500 characters each, Google Play's limit). See docs/developers/android-app.md ("Publishing").
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GRADLE = 'android/app/build.gradle.kts';
export const STORE_LANGS = ['en-US', 'fr-FR', 'de-DE', 'lb'];
export const NOTES_LIMIT = 500; // characters, Google Play's limit for "What's new"

/** Files that end up in the app (or decide how it is built). Tests, debug-only code, docs and scripts do not. */
export function goesIntoApp(file) {
  if (!file.startsWith('android/')) return false;
  if (/^android\/app\/src\/(test|androidTest|debug)\//.test(file)) return false;
  if (/^android\/(fdroid\/|\.mobsf|[^/]+\.(md|sh)$)/.test(file)) return false;
  return /^android\/(app\/|gradle\/|build\.gradle\.kts$|settings\.gradle\.kts$|gradle\.properties$)/.test(file);
}

/** versionCode and versionName from the text of build.gradle.kts. */
export function readVersion(gradle) {
  const code = gradle.match(/^\s*versionCode\s*=\s*(\d+)/m);
  const name = gradle.match(/^\s*versionName\s*=\s*"([^"]+)"/m);
  return { code: code ? Number(code[1]) : null, name: name ? name[1] : null };
}

/**
 * The rules, without git: changed = file names; before/after = versions; notes(lang, code) = that change-notes
 * file's text or null. Returns the problems, empty when all is well.
 */
export function checkAndroidVersion({ changed, before, after, notes }) {
  const problems = [];
  const appFiles = changed.filter(goesIntoApp);
  const bumped = after.code !== before.code || after.name !== before.name;
  if (!appFiles.length && !bumped) return problems;
  if (!(after.code > before.code)) {
    problems.push(`The app changed (${appFiles.slice(0, 3).join(', ')}${appFiles.length > 3 ? ', …' : ''}) but versionCode is still ${before.code}: raise it to ${before.code + 1} in ${GRADLE}. Google Play refuses a versionCode it has already seen.`);
  }
  if (after.name === before.name) {
    problems.push(`versionName is still "${before.name}": give the new app version its own name in ${GRADLE}.`);
  }
  if (after.code > before.code) {
    for (const lang of STORE_LANGS) {
      const file = `fastlane/metadata/android/${lang}/changelogs/${after.code}.txt`;
      const text = notes(lang, after.code);
      if (text == null || !text.trim()) problems.push(`Missing change notes: ${file}`);
      else if ([...text.trim()].length > NOTES_LIMIT) problems.push(`${file} has ${[...text.trim()].length} characters; Google Play allows ${NOTES_LIMIT}.`);
    }
  }
  return problems;
}

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const at = (rev, file) => { try { return git('show', `${rev}:${file}`); } catch { return null; } };

function main(argv) {
  let base, head = 'HEAD', changed;
  if (argv[0] === '--tag') {
    const tags = git('tag', '--list', 'app-v*', '--sort=-creatordate').split('\n').filter(Boolean)
      .filter((t) => git('rev-list', '-n', '1', t) !== git('rev-parse', 'HEAD'));
    if (!tags.length) { console.log('No earlier app-v… tag: nothing to compare.'); return 0; }
    base = tags[0];
    changed = git('diff', '--name-only', `${base}..HEAD`).split('\n').filter(Boolean);
  } else {
    base = argv[0] || git('merge-base', 'origin/main', 'HEAD');
    head = argv[1] || 'HEAD';
    changed = git('diff', '--name-only', `${base}...${head}`).split('\n').filter(Boolean);
  }
  const beforeText = at(base, GRADLE), afterText = at(head, GRADLE);
  if (!beforeText || !afterText) { console.log(`No ${GRADLE} on one side: nothing to compare.`); return 0; }
  const before = readVersion(beforeText), after = readVersion(afterText);
  const problems = checkAndroidVersion({
    changed, before, after,
    notes: (lang, code) => at(head, `fastlane/metadata/android/${lang}/changelogs/${code}.txt`),
  });
  if (!problems.length) {
    const same = before.code === after.code;
    console.log(same ? `Android app unchanged (versionCode ${after.code}).` : `Android app ${before.name} (${before.code}) → ${after.name} (${after.code}): version and change notes in order.`);
    return 0;
  }
  console.error(`Android app version (compared with ${base}):`);
  for (const p of problems) console.error(`  - ${p}`);
  console.error('See docs/developers/android-app.md ("Publishing").');
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
