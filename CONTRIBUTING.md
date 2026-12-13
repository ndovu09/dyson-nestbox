# Contributing to Dyson Nestbox

Thank you for helping! Teachers, parents, translators, designers, testers and developers are all welcome.

## Three rules that keep children safe

1. **Never share pupil data** — no real names, photos, work, emails or screenshots from a real school, in issues, pull requests, chats or test files. Use the built-in demo.
2. **No new personal data without a reason.** If a change stores something new about a person, explain in the pull request why it is necessary, how long it is kept and when it is deleted, and update `STORES` in `server/db.js` (this feeds the public “What Dyson Nestbox stores” page) and [docs/legal/record-of-processing.md](docs/legal/record-of-processing.md).
3. **No outside code at runtime.** No npm dependencies, CDNs, web fonts, analytics or calls to third-party services. If something truly needs an external service (like Google sign-in), it must be optional, off by default and documented.

## Ways to help without code

- **Translate or review translations** — especially Luxembourgish. See [docs/developers/translating.md](docs/developers/translating.md).
- **Try it with a class** on a test server and tell us what was confusing.
- **Improve the guides** in `docs/guides/` and the legal templates in `docs/legal/` (lawyers and data protection officers very welcome).
- **Report bugs** using the issue template.

## Development

Requirements: Node.js 24 (22.13 or newer also works until Node.js 22 ends on 30 April 2027). ffmpeg is optional (needed for video uploads).

```bash
git clone https://codeberg.org/ndovu09/dyson-nestbox.git
cd dyson-nestbox
npm run dev          # restarts on changes; open http://localhost:8080
npm test             # API, unit and fuzz tests (node:test)
FUZZ_RUNS=20000 node --test tests/fuzz.test.js   # a long fuzz run; FUZZ_SEED=<seed> repeats a failure
npm run i18n         # checks translations
npm run coverage     # how much of server/ the tests run (about 93 % of lines in 1.31.2)
```

The first start prints a setup code. Set `SETUP_TOKEN=anything` to choose it yourself during development. Emails are written to `data/outbox/` as `.eml` files when no SMTP server is set.

Read [docs/developers/architecture.md](docs/developers/architecture.md) before larger changes, and [docs/developers/releasing.md](docs/developers/releasing.md) for how changes are released.

## Code style

- Plain modern JavaScript (ES modules), 2-space indent, semicolons, single quotes.
- Small functions, clear names, comments that explain *why*.
- Every user-visible string goes through `t('English text')` in the browser, or the `T` table in `server/mail.js` for emails.
- Every server route checks permissions with the helpers in `server/perms.js`. When in doubt, deny.
- Use the database helpers with `?` parameters. Never build SQL from user input.
- Add a test in `tests/` for new behaviour, especially anything about access control or deletion.
- Interface: large tap targets, readable at arm’s length on a classroom tablet, keyboard accessible, works without colour alone.

## Pull requests

Every change goes in through a pull request – nobody pushes to `main`. How the branch, the review and the release fit together: [docs/developers/working-together.md](docs/developers/working-together.md).

- One topic per pull request, small enough to review in one sitting. Describe what and why.
- Start from the latest `main` and keep your branch up to date with it (`git fetch origin && git rebase origin/main`).
- `npm test` and `npm run i18n -- --strict` must pass; Codeberg runs both on every pull request and a red result blocks the merge. Every interface text must be in all the languages (English, French, German, Luxembourgish, Portuguese and Italian); `npm run i18n -- --write` adds new texts in English for you to translate.
- Add your changelog lines under `## [Unreleased]` in `CHANGELOG.md`. Only release pull requests change the version.
- Someone other than the author approves the pull request before it is merged.
- By contributing you agree that your work is licensed under the EUPL-1.2. Add a `Signed-off-by:` line ([Developer Certificate of Origin](https://developercertificate.org/)) to your commits (`git commit -s`).

## Security issues

Please follow [SECURITY.md](SECURITY.md) and do not open a public issue.
