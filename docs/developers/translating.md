# Translating Dyson Nestbox

Everything people see must be available in **English, French, German and Luxembourgish** – the school's languages, used for tasks, practice apps, the curriculum and guides. The interface, emails, parent guides, the letter to parents and the Hatch pack are also in **Portuguese and Italian** (since 1.9.0 and 1.10.0), because many families in Luxembourg speak them at home; teachers' own content stays in the four school languages. The Android app's own screens are in the four school languages; the iPhone app's in all six. Native-speaker reviews are especially welcome for **Luxembourgish** — it was written carefully but not yet reviewed by a native speaker.

## Where the texts are

| What | File |
|---|---|
| The app’s interface | `web/i18n/fr.json`, `de.json`, `lb.json`, `pt.json`, `it.json` (English is the key, so there is no `en.json`) |
| The phone apps' own screens | Android: `android/app/src/main/res/values-*/strings.xml`; iPhone: `ios/Nestbox/*.lproj/Localizable.strings` |
| Emails | `T` table at the top of `server/mail.js` |
| Hatch pack viewer and the “link expired” page | `VIEWER_TEXT` in `server/lifecycle.js`, and the 410 page in `server/routes/data.js` |
| Transparency page explanations | `STORE_TEXT` in `web/js/views/public.js` |
| Documentation | `README.*.md`, `docs/guides/parent.*.md` (six languages), `fastlane/metadata/android/*` (store texts), `docs/legal/privacy-notice.*.md`, `docs/legal/image-consent.md`, `docs/guides/pupil.md` |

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

## Adding a language

Portuguese is the most requested (a large community in Luxembourg). To add one: create `web/i18n/pt.json`, add `'pt'` to `LANGS` in `web/js/core.js` and in the server (`LANGS` in `server/routes/auth.js` and `server/routes/admin.js`, the `T` table in `server/mail.js`, `VIEWER_TEXT`), and the language name to the language picker. Open an issue first so we can coordinate.
