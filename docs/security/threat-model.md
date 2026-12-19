# Threat model

The argument that these controls are enough – trust boundaries, design principles and countermeasures – is in the [assurance case](assurance-case.md) (1.32.0).

This describes what Dyson-Nestbox protects, from whom, and how. It helps operators make good decisions and reviewers know where to look.

## Assets

1. **Pupils’ work and images** — the most sensitive; could reveal identity, appearance, home life.
2. **Links between children and adults** — who is whose parent.
3. **Contact details** — staff and parent emails.
4. **Credentials** — passwords, pupil picture passwords/PINs, TOTP secrets, sessions, integration keys (iSAMS, OneRoster), the server secret key.
5. **Safeguarding concerns and messages.** Concerns, learning plans and meeting notes are encrypted at rest (1.28.2); opening them is logged.
6. **Availability** — teachers relying on it during lessons.

## Actors

| Actor | Can | Threats |
|---|---|---|
| Anonymous internet user | Reach public pages and the API | Credential stuffing, guessing class codes/pack links, exploiting bugs, uploading malicious files via a stolen session |
| Pupil | Own nest, class tasks | Signing in as a classmate (observed pictures), posting inappropriate content, trying other pupils’ IDs in URLs |
| Parent | Own children | Seeing other children (ID guessing), harassment through messages |
| Staff | Their classes | Over-reach into other classes; a compromised staff account |
| School admin | Whole school | Compromised admin = whole-school breach |
| Platform owner (multi-school) | Create/delete schools | Should not read schools’ data |
| Server operator / hosting provider | Disk, memory, logs | Insider access; lost or stolen disks/backups |
| Third parties | Email provider, Google/Microsoft | Metadata about notifications and staff sign-ins |

## Main threats and controls

| Threat | Controls |
|---|---|
| **Broken access control** (IDOR) | Every route checks role and relation (`server/perms.js`): staff → class membership; parents → `parent_links`; pupils → self. File downloads check the owning post’s visibility. Tests cover cross-parent and cross-class access. |
| **Account takeover** | scrypt password hashes; minimum 10 characters; rate limiting per IP and per account with temporary lock-out; the same answer (and time) for unknown, wrong and locked accounts (1.28.2); TOTP required for admins, safeguarding leads, plan leads and all-classes staff – and all staff if the school chooses – enforced once, in the request pipeline, for every route (1.28.2); a session counts only if it proved the second step (`sessions.two_step`); each TOTP code works once; setting up or replacing TOTP needs the password and a current code, and the new key only replaces the old after its first code; anyone who uses TOTP types their code after Google/Microsoft sign-in too; staff without TOTP may count the school identity provider's own second step (`amr: mfa`), admins never; password change and TOTP set-up sign out other sessions; admin sessions end after 2 hours idle. |
| **Weak pupil secrets** (3 of 9 pictures ≈ 729 combinations, 4-digit PIN = 10,000) | Only usable together with a valid class code or personal home code; per-pupil lock-out (5 minutes after 5 wrong tries) and at most 20 wrong tries per pupil per day, after which a teacher unlocks or gives new pictures; class codes can be limited to school IP ranges and renewed instantly; pupil sessions short and idle-limited. |
| **Session theft** | Random 256-bit session IDs stored hashed; `HttpOnly`, `SameSite=Lax`, `Secure` cookies; idle and absolute timeouts per role. |
| **CSRF** | All state-changing requests require the custom `X-Nestbox: 1` header (cannot be sent cross-site without CORS, which is not enabled) or a Bearer token. |
| **XSS** | No `innerHTML` with user data — DOM built with `textContent`; strict CSP (`script-src 'self'`, no inline scripts, `object-src 'none'`, `frame-ancestors 'none'`); uploaded files served with `Content-Disposition` and a sandbox CSP; SVG uploads not accepted. |
| **Malicious uploads** | Type detected from content (magic bytes), allow-list per purpose; size limits; images re-written without metadata; audio/video re-encoded by ffmpeg; optional ClamAV. |
| **Location leaks** | EXIF/XMP/PNG text chunks removed; video/audio metadata dropped; browser camera captures re-encoded in the browser too. |
| **Guessing links** | Pack, invitation, sign-in and class tokens are 128–256-bit random values, stored hashed, expiring, limited use. |
| **A book fetched from the internet is not what was checked** (1.43.0) | African Storybook books come only from the addresses in `server/books/african-storybook.json`: one host (`raw.githubusercontent.com`), two fixed commits (not branches), file names checked against a pattern. Every file's SHA-256 is in that list; a file that does not match is refused and nothing of the book is kept. The list is built by `tools/books/african_storybook_list.py` and changes only through a release. Staff look through every book before pupils read it, as with all imported books. The request reveals only the school server's address to GitHub; pupils' devices never contact it. |
| **Pages kept on a device for reading offline are read by somebody else** (1.42.0) | Off unless a person switches it on for their own device; the school can switch it off for everyone (**Admin → Features**). Never offered to admins, to pupils, after a class code (shared tablets), in the demo or in a preview. Only a fixed list of pages people read is kept (news, calendar, the class or the child's nest, practice): never messages, forms, learning plans, health, the mark book, reports, risk assessments or admin pages, and never pictures or recordings. A kept page never outlives the session it came from: 7 days for parents, 12 hours for staff. Signing out, a refused session, another person signing in, or switching the choice off removes everything. What remains: the copies are in the browser's storage without encryption of their own, so an unlocked, lost phone shows them – as it would show the live pages while the session lasts. |
| **A book kept on a device shows children** (1.42.0) | Kept books can be read without signing in, so only books from public collections can be kept (the server marks them: `canKeep`); a book the school wrote itself cannot. At most 12 books, for 30 days. |
| **A result waiting on a device is sent by, or for, the wrong person** (1.42.0) | Results of practice wait in the browser tagged with the user's number and are sent only when that person is signed in again on that device, to three fixed addresses (times tables, spelling, phonics); the server checks them exactly as if they had arrived at once. A result sent twice (the answer was lost on the way) is counted twice: it changes no mark. Dropped after 14 days. |
| **A QR code gives away more than intended** (1.41.0) | The QR code maker runs in the browser only: what staff type is never sent to the server or to any outside service, and nothing is stored. Printed codes can be scanned by anyone, so the page says to put nothing private in them, warns that a Wi-Fi code lets anyone join that network, and fills lists from a class with first names and initials only. A logo is redrawn on the device, which drops the original file's metadata. |
| **A risk assessment is changed or approved by the wrong person** (1.40.0) | Only the author, the safety officers and admins change one; only the people named for the waiting step approve it, and not the author when a colleague can. The approved text is kept apart from the working copy, so readers never see a text that has not been round the chain. Every step is in the history and the activity log. Reading without signing in is off unless the admin switches it on, and then gives the approved text only: no drafts, history, readers or author. |
| **A sign-in letter falls into the wrong hands** (1.39.0) | A parent without email gets a printed letter with a 16-character code (31 unambiguous characters, 79 bits) that lets them choose their password. The code is stored hashed, works once, expires after 14 days (first sign-in) or 7 days (new password), is replaced when a new letter is made, and is shown to the admin once and never kept in the browser. The pages that take a code count attempts per address. Residual risk: paper can be read by someone else before the parent uses it; the admin guide asks for a closed envelope, and choosing a new password signs out every other device. |
| **Data left behind** | Automatic deletion; `PRAGMA secure_delete`; files unlinked; backups rotate. |
| **Lost disk or backup** | Backups encrypted (AES-256-GCM, key derived from the server secret); integration secrets encrypted; uploaded files and Hatch packs encrypted at rest since 1.9.0 (AES-256-GCM, 64 KiB chunks); file backups stay encrypted; keep `SECRET_KEY` in the settings file, not the data folder, and use disk encryption as well. |
| **Someone joins a video call they should not** (1.14.0–1.16.0) | Only the teacher, the child's parents and colleagues the teacher invited can open the call, and only from 5 minutes before to the booked end; the server writes the name and role on every set-up message (a browser cannot pretend to be someone else); at most 4 people; a reloaded page replaces the person's old session; set-up messages are kept in memory only. |
| **Eavesdropping on a video call, or abuse of the TURN relay** | Calls are WebRTC (DTLS-SRTP, encrypted end to end between the devices); coturn only relays encrypted packets and refuses private network addresses; TURN passwords are short-lived (3 hours) and derived from `MEETING_TURN_SECRET` – keep it out of chats and tickets, and replace it if it leaks. Nothing is recorded. |
| **A lost phone with photos taken offline** (1.15.0) | Captures wait in the app's private storage (not the gallery, not backups), tagged only with the school's address and a user number; they are uploaded only to that same signed-in person and then deleted; nothing is uploaded to anyone else's account. |
| **Supply-chain attack** | No npm dependencies, no CDNs, no third-party scripts or fonts. |
| **Dangerous content for children** | No open web: no embeds, no recommendations, links only to allow-listed domains, teacher approval, concern reporting, no pupil-to-pupil messaging. |
| **Insider (admin) misuse** | Activity log of exports, deletions, admin reading of messages (and a banner telling the admin it is logged); safeguarding concerns visible only to admins and designated leads. |
| **Denial of service** | Request size limits, timeouts, rate limits; demo sessions capped and in memory only. Large-scale DoS must be handled at the network level. Rate limits are kept in memory: they reset when the service restarts and are per process, which is fine for the single-process server Dyson-Nestbox is designed as; per-account lock-outs are stored in the database and survive restarts. |

## Out of scope / residual risks

- A fully compromised server or operator can read everything. Mitigate with trustworthy hosting, disk encryption and access control.
- A compromised parent’s email account can be used to reset that parent’s access through sign-in links.
- Someone physically watching a pupil enter their pictures. Teach pupils to keep them secret; renew when needed.
- Google/Microsoft availability and metadata when those sign-ins are enabled.
- Browser and device security (shared tablets should use device management and the idle sign-out).
- **Android app ≤ 1.3.x: the JavaScript bridge reaches embedded video frames.** The app gives the school's pages a bridge (`window.NestboxApp`); every call checks that the page open is the school's own address. Android also puts the bridge into frames inside that page, and the only outside frames the website allows are the YouTube (no-cookie) and Vimeo players of teacher-checked class videos. A script in such a frame (an advert, or a compromised player) could therefore call it: open an https page in the browser, start the QR scanner, read aloud, offer a calendar entry or print, or turn off phone notifications and read their key. Fix planned for app 1.4.0: Android's web message channel (`WebViewCompat.addWebMessageListener`), given only to frames from the school's address.

## Automated checks (1.28.4, 1.31.0)

- **Fuzz and property tests** (`tests/fuzz.test.js`, part of `npm test`; no dependencies): random and malformed input for file-type detection, the JPEG, PNG and WebP metadata strippers, CSV import, the Markdown renderer, sealed secrets and encrypted files. A location planted in the metadata must never survive; changed or cut-short encrypted data must always be noticed. `FUZZ_RUNS` sets the number of cases, `FUZZ_SEED` repeats a run.
- **GitHub mirror, `.github/workflows/security.yml`:** on every push and pull request, Semgrep (pull requests fail only on new findings), Gitleaks over the whole history, a short fuzz run and Trivy on the image and Dockerfile; every Monday and on demand, a long fuzz run, an OWASP ZAP baseline scan of a throw-away demo server. **CodeQL** (`codeql.yml`, 1.34.0) scans the JavaScript, the workflows and – since 1.34.1, replacing mobsfscan – the Android app's Kotlin, on every push and on Wednesdays. Findings appear under Security → Code scanning. Keep GitHub's CodeQL *Default setup* off, or it refuses the results from `codeql.yml`. Tools run in CI only: the app keeps its rule of no dependencies.

- **Coverage-guided fuzzing (1.31.0), `.github/workflows/fuzz.yml`:** every Sunday, Jazzer.js runs each target in `fuzz/targets` for 5 minutes – the photo cleaners, CSV import, Markdown, MARC import, sealed values and encrypted files – keeping the inputs that reach new code for the next week. `tests/fuzz-targets.test.js` runs the same targets in `npm test` without Jazzer.js. See [fuzzing](fuzzing.md).
- **OpenSSF Scorecard (1.31.0), `.github/workflows/scorecard.yml`:** on every push to the mirror and on Tuesdays, scores how the project is built and maintained; what to improve appears under Security → Code scanning, and the score on [scorecard.dev](https://scorecard.dev/viewer/?uri=github.com/ndovu09/dyson-nestbox) and the README badge.
- **Hardened workflows (1.31.0):** every GitHub Action is pinned to a full commit (a moved or hijacked tag cannot change what runs), every checkout drops its token after use (`persist-credentials: false`), and every workflow starts read-only. **Dependabot** (`.github/dependabot.yml`) opens a pull request on the mirror when a pinned action, the Node.js base image or Jazzer.js has an update; it is a reminder only – see [working together](../developers/working-together.md#dependabot-reminders-1310).

### OpenSSF Scorecard (1.31.0)

Scorecard looks at the GitHub mirror. Most of the project's process lives on Codeberg, so some checks score the mirror lower than the project deserves. What each one means here:

| Check | Here |
|---|---|
| Binary-Artifacts, Dangerous-Workflow, License, Security-Policy, Vulnerabilities | Should pass. No binaries are committed except the Gradle wrapper (`android/gradle/wrapper/gradle-wrapper.jar`), checked against Gradle's published checksums on every push by `gradle-wrapper.yml` (1.34.0; before, only by the Android workflow when `android/` changed, so Scorecard did not count it). 1.34.2: Scorecard reads only the first workflow, by file name, that calls `gradle/actions/wrapper-validation`, so `android.yml` and `codeql.yml` run the check through `.github/actions/gradle-wrapper` and only `gradle-wrapper.yml` calls it directly; `tests/supply-chain.test.js` keeps it that way. The workflows that use secrets (Android, iOS) never run for pull requests. |
| Token-Permissions | Every workflow is read-only at the top; write access is given per job, only where a job uploads results or makes a release. |
| Pinned-Dependencies | Every GitHub Action is pinned to a commit, except the OpenSSF SLSA generator, which must be called by its release tag. Since 1.34.0 the `Dockerfile` base image is pinned by digest (`scripts/pin-images.sh`; Dependabot proposes new digests weekly), the fuzzing tools install with `npm ci` from `fuzz/package-lock.json`. 1.34.1: no Python tools any more (mobsfscan, whose fixed Semgrep version required packages with known vulnerabilities, was replaced by CodeQL). `tests/supply-chain.test.js` fails if any of these loosens. So 9 out of 10 is the most this check can give while releases carry SLSA provenance; pinning the generator by commit would stop it from running. Still on version tags: the scanner containers in `security.yml` (Semgrep, Gitleaks, Trivy, ZAP), which Scorecard does not count. |
| Dependency-Update-Tool | Dependabot (1.31.0). |
| SAST | CodeQL (`codeql.yml`, 1.34.0) for the JavaScript and the workflows, besides Semgrep (`security.yml`). Scorecard counts CodeQL only. |
| Fuzzing | fast-check property tests (`fuzz/properties`, 1.34.0) besides the weekly Jazzer.js fuzzing, which Scorecard does not recognise. See [fuzzing](fuzzing.md). |
| Signed-Releases | Since 1.34.0, each `v…` tag also gets a GitHub release with the source archive and SLSA provenance (`release.yml`). The release of record stays the SSH-signed tag on Codeberg, checked by `deploy/update.sh` before any server installs it. |
| Code-Review, Branch-Protection, CI-Tests | **Low on the mirror by design.** Reviews, branch rules and pull-request tests happen on Codeberg (`main` accepts changes only through pull requests with passing tests; see [working together](../developers/working-together.md)). The mirror receives the result by push. Scorecard does read the `Reviewed-on:` and `Reviewed-by:` lines Codeberg writes into each merge, so Code-Review rises as merges are approved by a second maintainer. Requiring pull requests or status checks on GitHub would stop the mirror; GitHub's protection for `main` blocks only force pushes and deletion. GitHub rules that the mirror skips would raise Branch-Protection, but would claim reviews that do not happen while one maintainer merges alone, so they wait: once Codeberg requires one approval (a second maintainer), add a GitHub ruleset for `main` with the same rules (pull request, one approval, the CI check) and the mirror as the only bypass. Rulesets are public, so Scorecard can then read every setting. |
| Maintained | 0 until the GitHub repository is 90 days old (its history starts on 1 December 2026); then it follows regular commits. |
| CII-Best-Practices | [bestpractices.dev project 18089](https://www.bestpractices.dev/en/projects/18089): 7 at silver, 10 at gold. |
| Contributors | Counts the *Company* field on the GitHub profiles of recent commit authors (three organisations for full marks). Filled in only where true. |
| Packaging | Not applicable: the project publishes no package; servers install signed tags. |

### Triage of the scanners' findings (1.30.2)

| Finding | Decision |
|---|---|
| Semgrep `gcm-no-tag-length`, `server/security.js` and `server/filecrypt.js` | **Fixed – a real weakness.** Without a fixed tag length, Node accepts an AES-GCM tag shorter than 16 bytes, so a value or file chunk cut short could pass a much weaker check. Every encryption and decryption now fixes the tag at 16 bytes, and anything too short to hold it is refused first (new test in `tests/fuzz.test.js`). |
| Semgrep `node_insecure_random_generator` (`Math.random`) | No security use (quiz order, avatars, seating, which backups to spot-check), but every use now takes the secure generator (`crypto.randomInt`, `crypto.getRandomValues`), and the two biased "sort by random" shuffles are now fair. |
| Semgrep `regex_injection_dos`, the page router and the server router | Not exploitable – route patterns come from the code – but both routers now match an address part by part, with no regular expression (checked: the same result as before for all 132 page routes and 399 server routes). `scripts/find-error.mjs` escapes the code it is given. The other regular expressions built at runtime use text from the code or escape it first. |
| Semgrep `regex_dos` | Flags every regular expression that sees any input. Replaced by `tests/regex-safety.test.js`, which fails on nested repetition – the shape that really can take exponential time – across all ~1,100 regular expressions; the three with that shape are reviewed there (each repeat starts with a character the part before cannot match). The rule is excluded in `.github/workflows/security.yml`. |
| Semgrep `node_secret`, `server/webpush.js`, `server/files.js`, `server/cli.js` | False positive: the "secret" is the label of a key derived from `SECRET_KEY` (which is only in the server's settings). The labels are now named in one place, `PURPOSE` in `server/security.js`; the keys are unchanged. The other `encrypt…(secret, 'label', …)` calls are the same pattern and are not renamed, because a changed label would change a key. |
| Semgrep `node_sha1`, `server/http.js` | Not a security use (a cache tag, ETag, for the size and date of a static file); now SHA-256 anyway. |
| Semgrep `node_username`, `server/fetchout.js` | False positive: the HTTP User-Agent the server sends to book catalogues. Renamed `CLIENT_NAME`. |
| mobsfscan (until 1.34.1) task hijacking (StrandHogg 1.0 and 2.0), `AndroidManifest.xml` | Fixed for the next app build: `taskAffinity=""` on the app and its main screen. The app targets Android 16; the scanner reports the *minimum* version (26). Devices on Android 8–9 were exposed. |
| mobsfscan `android_kotlin_webview` (`addJavascriptInterface`) | Real, limited: see the residual risk above. Fixed in app 1.4.0. |
| mobsfscan `android_kotlin_logging` (emulator test), cleartext domains (`src/debug`) | Test and debug code only, never in a published APK. Skipped in `android/.mobsf`. |
| mobsfscan `android_safetynet` | Not applicable: it needs Google Play services, which the app deliberately does not use (F-Droid), and the server never trusts the app anyway. Switched off in `android/.mobsf`. |
| mobsfscan `android_ssl_pinning` | Not applicable: the app connects to whichever school server the user enters, and certificates renew every 90 days. Release builds use HTTPS only and the system's certificate authorities only. Switched off in `android/.mobsf`. |

## Reviewing the code

Start with `server/app.js` (request pipeline, sessions, CSRF), `server/perms.js`, `server/routes/work.js` (`canReadFile`, posts), `server/routes/auth.js` (all sign-in paths), `server/files.js` and `server/lifecycle.js` (deletion). Report findings per [SECURITY.md](../../SECURITY.md).
