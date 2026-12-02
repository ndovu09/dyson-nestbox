# Review pack: translators (native speakers)

All screens are in English, French, German and Luxembourgish, and families can also choose Portuguese. The translations were written with an AI assistant and checked only by non-native speakers so far. **Luxembourgish needs a review first.**

## For the reviewer: a spreadsheet
A developer (or the admin with access to the server) runs, in the Dyson Nestbox folder:

```
npm run translations -- export lb
```

This makes `translations-lb.csv`. Open it in Excel, LibreOffice or Google Sheets. Each row is one text:

| Where | Key | English | Current translation | Better translation | Comment |
|---|---|---|---|---|---|
| screen / email | (do not change) | the original | what is shown now | **write a better one here, or leave it empty** | optional note |

Rules for the reviewer:
- Leave **Better translation** empty when the current one is fine.
- Keep everything in curly brackets exactly as it is: `{name}`, `{n}`, `{date}`. They are filled in by the program.
- Pupils are 4–12 years old: short words, friendly, "du" for pupils (German, Luxembourgish), "tu" in French; "Sie"/"Dir"/"vous" for parents and staff.
- Luxembourgish: follow the current official spelling (ZLS, 2019 reform), including the n-rule (Eifeler Regel).
- Keep the names **Dyson Nestbox**, **Hatch pack** and **Pip** as they are.

Save the file as CSV (UTF-8) and send it back.

## Taking the review in
```
npm run translations -- import lb translations-lb.csv
npm run i18n
```
Screen texts are updated in `web/i18n/lb.json`. Email texts are listed in `translations-lb-email.md` for a developer to copy into `server/mail.js`. Then make a new version as usual.

## Not in the spreadsheet
- Parents' guides: `docs/guides/parent.<language>.md` – review as normal documents.
- Pip's videos (`web/guides/`): voice and subtitles. Tell us what to change; the videos are made again.
- The letter to parents: `web/js/letter-text.js`.
