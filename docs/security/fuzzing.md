# Fuzzing

Fuzzing feeds a parser huge numbers of made-up inputs and watches for one that breaks a rule. Dyson-Nestbox reads
several kinds of file it did not make – photos, class lists, library catalogues, Markdown – and every one is
untrusted. Fuzzing is how we look for the input nobody thought to write a test for.

There are three layers. They test the same rules.

| | Plain fuzz tests | Property tests (1.34.0) | Coverage-guided fuzzing |
|---|---|---|---|
| Where | `tests/fuzz.test.js`, `tests/fuzz-targets.test.js` | `fuzz/properties/*.test.js` | `fuzz/targets/*.js` |
| When | Every `npm test`: every pull request on Codeberg, every push to the GitHub mirror | Every push to the mirror that changes `server/` or `fuzz/`, and Sundays (`.github/workflows/fuzz.yml`, job *property tests*) | Sundays on the GitHub mirror, or by hand (Actions → Fuzz → Run workflow) |
| How | Random input and random changes to the seeds; no dependencies | [fast-check](https://fast-check.dev/) builds inputs from the pieces that go wrong (quotes, line breaks, `javascript:`, a flipped bit) and, on a failure, shrinks it to the smallest input that still fails | [Jazzer.js](https://github.com/CodeIntelligenceTesting/jazzer.js) with libFuzzer: it watches which code each input reaches and builds on the inputs that reach new code |
| Runs | A few thousand inputs, in seconds | 300–1,000 inputs per rule, in seconds | Millions of inputs, 5 minutes per target, and the useful ones are kept for next week |

The property tests check three rules: a class list written as CSV is read back exactly
(`roster-csv.test.js`), rendered Markdown never carries scripts, embeds, event handlers or script links
(`markdown.test.js`), and encrypted data opens unchanged but is refused after any changed bit, when cut short or
under another purpose (`sealed.test.js`). Run them on your laptop with
`cd fuzz && npm ci --ignore-scripts && npm run properties`.

Jazzer.js and fast-check are installed only inside the fuzzing jobs, from `fuzz/package-lock.json` (exact versions
and their hashes, `npm ci`, 1.34.0). Nothing in `fuzz/` is installed on a server or built into the app, so the app
keeps its rule of no dependencies. 1.34.1: `fuzz/package.json` forces `tar` 8.1.8 (`overrides`) for Jazzer.js's build helper, because every `tar` 7 release has published advisories; `npm audit` on the lockfile reports none.

## The targets and their rules

| Target | Code | Rules |
|---|---|---|
| `jpeg` | `stripJpeg` in `server/files.js` | Never throws; returns a picture or refuses it (`null`); never adds bytes; no EXIF/XMP (APP1), APP12–15 or comment left in the header; cleaning a cleaned picture changes nothing (so nothing a second pass would remove – such as data after the end of the image – got through) |
| `png` | `stripPng` | The same, and no `tEXt`, `iTXt`, `zTXt`, `eXIf` or `tIME` chunk is left |
| `webp` | `stripWebp` | The same, and no `EXIF` or `XMP ` chunk is left and their flags in `VP8X` are off |
| `csv` | `parseCsv` in `server/roster/sources.js` (class list import) | Never throws; returns rows |
| `markdown` | `renderMarkdown` in `server/markdown.js` | Never throws; the HTML has no script, frame, image, form or other active element, no `on…=` handler and no `javascript:`, `data:` or `vbscript:` link, however it is spelled |
| `marc` | `parseIso2709`, `parseMarcXml`, `recordToTitle` in `server/library/marc.js` | Never throws on MARC 21 or MARCXML from another library system |
| `sealed` | `encrypt`/`decrypt` in `server/security.js` (notes, concerns, two-step secrets, settings) | Opens unchanged; one changed byte, a value cut short, another purpose's key, or bytes that were never sealed are always refused |
| `files` | `encryptBuffer`/`openStored` in `server/filecrypt.js` (uploads, photos, videos) | Reads back unchanged; a changed byte or a file cut short is always noticed, in any chunk |

"Refused" is not a finding: a parser may say no. A finding is a crash, a hang (more than 5 seconds for one input) or
a broken rule.

## The route sweep (1.33.0)

`tests/route-sweep.test.js` does the same for the server's API as a whole. It calls every route (about 490) as a
visitor, a pupil, a parent, a teacher and an admin, with an empty body, a plausible one, one where every field has
the wrong type, one that is not an object, broken JSON, and ids that do not exist – over 10,000 calls in about
15 seconds, in every `npm test`. The rule: the server answers below 500 (a mistake by the caller is a 4xx) and still
works afterwards. Its first run found two routes and the cookie reader that answered a server error
([security reviews](reviews.md)).

## When the Fuzz workflow fails

1. Open the failed run on GitHub (Actions → Fuzz). The log names the target and the rule.
2. Download the artifact `fuzz-findings-<target>`. It holds the input, e.g. `crash-3f2a…`. Treat it as untrusted.
3. Repeat it locally without Jazzer.js:
   ```sh
   node -e "import('./fuzz/targets/png.js').then(t => t.fuzz(require('fs').readFileSync(process.argv[1])))" crash-3f2a…
   ```
4. Fix the code (or the rule, if the rule was wrong). Copy the input into `fuzz/seeds/<target>/` with a short name
   saying what it is, so `npm test` checks it from now on.
5. Open the pull request on Codeberg as usual. For a security problem, follow `SECURITY.md`: fix first, explain after.

## Findings

| Date | Target | What it found | Fixed in |
|---|---|---|---|
| 2026-12-13 | markdown | A link target with NUL bytes inside `javascript:` passed the link check. Not exploitable (docs pages rewrite such links; browsers read NUL as `�`), now refused. | 1.31.1 |
| 2026-12-13 | webp | False alarm in the target: a `VP8X` chunk with no flags byte. The cleaner was right. | 1.31.1 (target) |

## Adding a target

1. Write `fuzz/targets/<name>.js` exporting `function fuzz(data)` (`data` is a Buffer). Use `must()` and
   `mustRefuse()` from `fuzz/check.js` for the rules. Keep each input fast: no network, no database.
2. Add seeds to `fuzz/make-seeds.mjs` (made-up data only – never real pupils, photos or catalogues) and run
   `node fuzz/make-seeds.mjs`.
3. Add the name to the matrix in `.github/workflows/fuzz.yml`.
4. `npm test` runs it at once through `tests/fuzz-targets.test.js`.

## Why not OSS-Fuzz or ClusterFuzzLite

Google's [OSS-Fuzz](https://google.github.io/oss-fuzz/) runs fuzzers for free for projects with a significant
user base or a critical role in global IT infrastructure, which a school platform does not have yet.
[ClusterFuzzLite](https://google.github.io/clusterfuzzlite/), its CI version, does not support JavaScript. Jazzer.js
uses the same engine (libFuzzer) as OSS-Fuzz's JavaScript projects, so the targets here can move to OSS-Fuzz later
without being rewritten.

Scorecard's *Fuzzing* check does not recognise Jazzer.js; for JavaScript it looks for OSS-Fuzz, ClusterFuzzLite or
fast-check. The fast-check property tests (1.34.0) are what it finds. They earn their place on their own: fast-check
shrinks a failure to its smallest case, which Jazzer.js does not. See
[the threat model](threat-model.md#openssf-scorecard-1310).
