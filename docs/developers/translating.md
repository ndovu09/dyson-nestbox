# Translating Dyson-Nestbox

Everything people see must be available in **English, French, German and Luxembourgish** – the school's languages, used for tasks, practice apps, the curriculum and guides. The interface, emails, parent guides, the letter to parents and the Hatch pack are also in **Portuguese and Italian** (since 1.9.0 and 1.10.0), because many families in Luxembourg speak them at home; teachers' own content stays in the four school languages. The Android app's own screens are in the four school languages; the iPhone app's in all six. Native-speaker reviews are especially welcome for **Luxembourgish** — it was written carefully but not yet reviewed by a native speaker.

## Which language counts (1.35.3)

- **English is the authoritative language** for the source code and its comments, the documentation for developers, hosts and security reviewers (`docs/developers/`, `docs/install/`, `docs/admin/`, `docs/security/`), the changelog and the project files (README, CONTRIBUTING, GOVERNANCE, SECURITY). If a translation and the English text disagree, the English text counts and the translation is corrected.
- **English, French, German and Luxembourgish are kept up to date together** for everything a school reads: the interface, the guides, the GDPR compliance document, the privacy notice, the terms and the content and safeguarding policy. `npm run i18n -- --strict` and `node scripts/check-guides.mjs --strict` stop a change when one of the four falls behind.
- **Portuguese and Italian** are extra translations for families: the interface, e-mails, the parent guide, the letter to parents and the Hatch pack.

## Where the texts are

| What | File |
|---|---|
| The app’s interface | `web/i18n/fr.json`, `de.json`, `lb.json`, `pt.json`, `it.json` (English is the key, so there is no `en.json`) |
| The phone apps' own screens | Android: `android/app/src/main/res/values-*/strings.xml`; iPhone: `ios/Nestbox/*.lproj/Localizable.strings` |
| Emails | `T` table at the top of `server/mail.js` |
| Hatch pack viewer and the “link expired” page | `VIEWER_TEXT` in `server/lifecycle.js`, and the 410 page in `server/routes/data.js` |
| Transparency page explanations | `STORE_TEXT` in `web/js/views/public.js` |
| Guides | Every `docs/guides/<name>.md` has `<name>.fr.md`, `.de.md` and `.lb.md` (1.33.0; the parent guide also `.pt.md` and `.it.md`); the printable ones are `docs/guides/pdf/<name>.<lang>.md`. See *Keeping the guides translated* below. |
| Documentation | `README.*.md`, `fastlane/metadata/android/*` (store texts), `docs/legal/privacy-notice.*.md`, `docs/legal/compliance.*.md`, `docs/legal/image-consent.md`, `docs/guides/pupil.md` (all four languages on one card) |

## How to edit the interface texts

Each line in `web/i18n/<lang>.json` is `"English text": "translation"`.

```json
"Tap your 3 pictures": "Tipp op deng 3 Biller",
"Hello {name}!": "Moien {name}!"
```

- Keep `{placeholders}` exactly as they are; you may move them.
- Keep emoji and punctuation such as `…` where they make sense.
- **Pupil screens** speak to young children: informal (*tu / du / du*), short, friendly. **Adult screens** are polite (*vous / Sie / Dir*).
- Luxembourgish: follow the official spelling (ZLS, 2019) and the n-rule (*Eifeler Reegel*).

Check your work:

```bash
npm run i18n
```

It lists missing translations and wrong placeholders. After developers add new texts, `npm run i18n -- --write` adds them with the English text so translators can find them.

## Keeping the guides translated (1.33.0)

Every guide exists in English, French, German and Luxembourgish, and `npm test` checks that each translation was made from the **current** English text (`tests/guides.test.js`, `scripts/check-guides.mjs`). The first line of each translation records it:

```markdown
<!-- translated from teacher.md, sha256 3f2a9c1e5b7d -->
```

The line is not shown on the page. When someone changes `teacher.md`, its three translations no longer match and the tests fail with *stale … teacher.md changed since this translation*. Then:

```bash
node scripts/check-guides.mjs                          # what is missing or out of date
node scripts/check-guides.mjs --changes teacher.fr.md  # the English changes since that translation (from git)
# … update teacher.fr.md, teacher.de.md and teacher.lb.md …
node scripts/check-guides.mjs --stamp teacher.fr.md teacher.de.md teacher.lb.md
```

For the printable guides, give the folder: `--stamp docs/guides/pdf/teacher.fr.md` (a bare `teacher.fr.md` means the guide in `docs/guides/`). `--stamp` only records that the translation now matches; run it after updating the text (or after checking that the English change does not affect it, such as a fixed link). If you cannot translate a language yourself, say so on the pull request: a maintainer or translator does it before the release, because the release cannot be tagged with failing tests.

- **Words on buttons and menus** must be the ones in `web/i18n/<lang>.json`, so readers find what the guide names.
- **Staff guides** are polite (*vous / Sie / Dir*); the **pupil card** speaks to children (*tu / du / du*).
- **Anchors the app links to** (for example `guides/teacher.md#the-word-check` in `web/js`) must exist in every language: a translated heading keeps the English anchor with `{#…}`, for example `### La vérification des mots {#the-word-check}`. The check fails if one is missing.
- Each guide page shows links to its other languages at the top, and the app opens guides in the reader's language.
- A page that holds every language itself (the pupil card, the printable guides page) says so in its first lines: `<!-- languages: en fr de lb -->`.

## Adding a language

Portuguese is the most requested (a large community in Luxembourg). To add one: create `web/i18n/pt.json`, add `'pt'` to `LANGS` in `web/js/core.js` and in the server (`LANGS` in `server/routes/auth.js` and `server/routes/admin.js`, the `T` table in `server/mail.js`, `VIEWER_TEXT`), and the language name to the language picker. Open an issue first so we can coordinate.
