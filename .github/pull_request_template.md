**What and why:**

- [ ] Branch is up to date with `main`
- [ ] `npm test` passes, and new behaviour or a fixed bug has a test
- [ ] New interface text uses `t('…')` and is translated – `npm run i18n -- --strict` passes
- [ ] Changelog lines added under `## [Unreleased]`
- [ ] No new personal data is stored — or `STORES` in server/db.js and docs/legal/record-of-processing.md are updated
- [ ] No new outside libraries, fonts, scripts or network calls
- [ ] Anything people will see has been tried on a phone or tablet (demo data only, never real pupils)
- [ ] Android app changed? `versionCode` raised, `versionName` changed, change notes in four languages (`fastlane/metadata/android/*/changelogs/<versionCode>.txt`)

Reviewers: [what to check](https://codeberg.org/ndovu09/dyson-nestbox/src/branch/main/docs/developers/code-review.md).
