# Contributing to Dyson-Nestbox

Thank you for helping! Teachers, parents, translators, designers, testers and developers are all welcome.

**First time?** Look for issues with the label **good first issue** on [Codeberg](https://codeberg.org/ndovu09/dyson-nestbox/issues) (choose it under *Labels*). Each one is small, says which files to look at and how to check the result, and a maintainer will help you through your first pull request. Write on the issue that you are taking it, so two people do not do the same work.

## Three rules that keep children safe

1. **Never share pupil data** — no real names, photos, work, emails or screenshots from a real school, in issues, pull requests, chats or test files. Use the built-in demo.
2. **No new personal data without a reason.** If a change stores something new about a person, explain in the pull request why it is necessary, how long it is kept and when it is deleted, and update `STORES` in `server/db.js` (this feeds the public “What Dyson-Nestbox stores” page) and [docs/legal/record-of-processing.md](docs/legal/record-of-processing.md).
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
npm run lint         # code style (also part of npm test)
npm run coverage     # how much of server/ the tests run; fails below 80 % of branches or 90 % of lines
                     # (1.33.0: about 82 % of branches and 97 % of lines)
```

The first start prints a setup code. Set `SETUP_TOKEN=anything` to choose it yourself during development. Emails are written to `data/outbox/` as `.eml` files when no SMTP server is set.

Read [docs/developers/architecture.md](docs/developers/architecture.md) before larger changes, and [docs/developers/releasing.md](docs/developers/releasing.md) for how changes are released.

## Code style

Style guides by language (1.32.0):

| Language | Style guide | Checked automatically |
|---|---|---|
| JavaScript (server, web, scripts, tests) | The rules below | `npm run lint` (part of `npm test`, so every pull request): LF line ends, no trailing spaces or tab indentation, every file parses, no `eval()`, `new Function()` or `debugger`, and the SPDX licence line in our own files |
| Kotlin (Android app) | [Kotlin coding conventions](https://kotlinlang.org/docs/coding-conventions.html) and the [Android Kotlin style guide](https://developer.android.com/kotlin/style-guide) | Kotlin compiler warnings and Android Lint in the Android workflow |
| Swift (iPhone app) | [Swift API Design Guidelines](https://www.swift.org/documentation/api-design-guidelines/) | Xcode's compiler warnings in the iOS workflow |
| Shell (deploy/, scripts/) | A `#!` line; stop on errors (`set -eu`, in bash `set -euo pipefail`); quote every variable | `npm run lint`: the `#!` line, `set -u`, line ends and spaces |

Every source file (code, styles, pages, workflows) starts with two lines in its own comment style (1.33.0, checked by `npm run lint`): who holds the copyright, and the licence.

```js
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
```

A change that breaks a checked rule fails the tests; the other rules are part of the review.

**Tests.** New behaviour comes with a test, and a fixed bug with a test that failed before the fix. Pull requests that lower the coverage below the limits above are not merged. What the reviewer checks: [reviewing a pull request](docs/developers/code-review.md).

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
- 1.46.0: Codeberg also runs the security checks on every pull request (`.forgejo/workflows/security.yml`): the dependency check (`node scripts/check-dependencies.mjs`; `--offline` skips the online part) and Semgrep. A dependency with a licence not on the list, a new Semgrep finding of severity ERROR or WARNING, or a known malicious package or HIGH or CRITICAL vulnerability blocks the merge; the rules and deadlines are in [docs/security/policies.md](docs/security/policies.md).
- Add your changelog lines under `## [Unreleased]` in `CHANGELOG.md`. Only release pull requests change the version.
- Someone other than the author approves the pull request before it is merged.
- By contributing you agree that your work is licensed under the EUPL-1.2. Sign off every commit (`git commit -s`) – see below.

## Sign-off: the Developer Certificate of Origin

Every commit ends with a line like

```
Signed-off-by: Ana Silva <ana@example.org>
```

with your real name and the e-mail address the commit is made with. `git commit -s` adds it for you. By adding it you certify the [Developer Certificate of Origin 1.1](https://developercertificate.org/): in short, that you wrote the change yourself or otherwise have the right to submit it under the project's licence (EUPL-1.2), and that you understand the contribution and your sign-off are public and kept permanently. If code comes from somewhere else (another project, a colleague, a tool), say where in the commit message and make sure its licence allows this.

Codeberg checks every commit of a pull request (1.32.0, `scripts/check-signoff.mjs`) and refuses the merge if one is missing. To add sign-offs to commits you already made: `git rebase --signoff origin/main`, then `git push --force-with-lease`.

## Security issues

Please follow [SECURITY.md](SECURITY.md) and do not open a public issue.
