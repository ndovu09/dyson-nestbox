# Reviewing a pull request

Every change to `main` is reviewed and approved by a maintainer who is not its author ([GOVERNANCE.md](../../GOVERNANCE.md)). This page says what the reviewer checks. The pull request template repeats the short version as a checklist.

A review is not a formality. Approve only when you would be happy to be the author. If something is unclear, ask on the pull request rather than guessing; if you did not check something (for example you could not try the Android build), say so in your approval.

## Before reading the code

- **The tests are green** on Codeberg (`Tests / *`), including the strict translation check and the sign-off check. Never approve a red pull request "because it is only the docs".
- **Every commit is signed off** (`Signed-off-by:`, [the Developer Certificate of Origin](../../CONTRIBUTING.md#sign-off-the-developer-certificate-of-origin)).
- **The description** says what changed and why, and links the issue if there is one.
- **The size is reviewable.** A pull request that does several unrelated things is split before it is reviewed.

## What to check

1. **It does what it says, and nothing else.** Read every changed line. Unexpected changes – a new dependency, a changed workflow, a new outgoing connection, a file deleted – need a reason in the description.
2. **Privacy.** No new personal data without a documented need and an end date ([principles](../../GOVERNANCE.md#principles-that-cannot-be-changed-by-a-simple-majority)). New data appears in the privacy notices and in *What Dyson-Nestbox stores*, and is included in exports and deletions.
3. **Who sees what.** Every new route checks the signed-in role and that the person may see this pupil, class or file (`server/perms.js`), on the server, not only in the interface. Families never see other families' children; pupils never see staff-only notes.
4. **Security.**
   - Input from requests, uploads and imports is checked for type, length and range; a mistake by the caller answers 4xx, never 500 (`tests/route-sweep.test.js` checks this for every route).
   - No `eval`, no SQL built from strings with user input (always `?` parameters), no HTML built from user text without escaping.
   - Uploaded files go through `server/files.js` (type sniffing and metadata stripping).
   - Nothing new is loaded from another site by the web app ([threat model](../security/threat-model.md)); outgoing requests from the server use `fetchOut` with a list of allowed hosts.
   - Secrets come from the environment or the database, never from the repository.
5. **Tests.** New behaviour has a test, a fixed bug has a test that failed before the fix. Branch coverage of the server stays at 80 % or more (`npm run coverage`).
6. **Languages.** Every new interface text is in all the languages of the interface (EN, FR, DE, LB, PT, IT), with *Sie/vous* for staff and families and *du/tu* for pupils ([translating](translating.md)). Guides that changed are changed in French, German and Luxembourgish too – `npm test` fails until they are and the translations are stamped ([translating](translating.md#keeping-the-guides-translated-1330)); legal pages in every language they exist in.
7. **Accessibility.** Keyboard use, labels for screen readers, enough contrast, nothing that only works by colour ([accessibility review](../review/accessibility.md)).
8. **Documentation.** The CHANGELOG has a line under `[Unreleased]`; guides, the API reference and the install guide say what changed for the people who use it.
9. **Licences.** New files carry the two SPDX lines (`npm run lint` checks); anything copied from elsewhere is compatible with the EUPL-1.2 and credited in `NOTICE`.

## Trying it

For anything visible, fetch the branch and try it on your laptop or the demo:

```bash
git fetch origin && git switch the-branch-name
npm test && npm run dev
```

For changes to sign-in, encryption, files or who-sees-what, also try it the wrong way: a pupil's account, another family's child, an expired link.

## Approving

Approve on Codeberg with a short note of what you checked. New commits after an approval dismiss it; review again. Security fixes may be reviewed in private first ([SECURITY.md](../../SECURITY.md)), but still go through a pull request before release.
