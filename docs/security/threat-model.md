# Threat model

This describes what Dyson Nestbox protects, from whom, and how. It helps operators make good decisions and reviewers know where to look.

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
| **Data left behind** | Automatic deletion; `PRAGMA secure_delete`; files unlinked; backups rotate. |
| **Lost disk or backup** | Backups encrypted (AES-256-GCM, key derived from the server secret); integration secrets encrypted; uploaded files and Hatch packs encrypted at rest since 1.9.0 (AES-256-GCM, 64 KiB chunks); file backups stay encrypted; keep `SECRET_KEY` in the settings file, not the data folder, and use disk encryption as well. |
| **Someone joins a video call they should not** (1.14.0–1.16.0) | Only the teacher, the child's parents and colleagues the teacher invited can open the call, and only from 5 minutes before to the booked end; the server writes the name and role on every set-up message (a browser cannot pretend to be someone else); at most 4 people; a reloaded page replaces the person's old session; set-up messages are kept in memory only. |
| **Eavesdropping on a video call, or abuse of the TURN relay** | Calls are WebRTC (DTLS-SRTP, encrypted end to end between the devices); coturn only relays encrypted packets and refuses private network addresses; TURN passwords are short-lived (3 hours) and derived from `MEETING_TURN_SECRET` – keep it out of chats and tickets, and replace it if it leaks. Nothing is recorded. |
| **A lost phone with photos taken offline** (1.15.0) | Captures wait in the app's private storage (not the gallery, not backups), tagged only with the school's address and a user number; they are uploaded only to that same signed-in person and then deleted; nothing is uploaded to anyone else's account. |
| **Supply-chain attack** | No npm dependencies, no CDNs, no third-party scripts or fonts. |
| **Dangerous content for children** | No open web: no embeds, no recommendations, links only to allow-listed domains, teacher approval, concern reporting, no pupil-to-pupil messaging. |
| **Insider (admin) misuse** | Activity log of exports, deletions, admin reading of messages (and a banner telling the admin it is logged); safeguarding concerns visible only to admins and designated leads. |
| **Denial of service** | Request size limits, timeouts, rate limits; demo sessions capped and in memory only. Large-scale DoS must be handled at the network level. Rate limits are kept in memory: they reset when the service restarts and are per process, which is fine for the single-process server Dyson Nestbox is designed as; per-account lock-outs are stored in the database and survive restarts. |

## Out of scope / residual risks

- A fully compromised server or operator can read everything. Mitigate with trustworthy hosting, disk encryption and access control.
- A compromised parent’s email account can be used to reset that parent’s access through sign-in links.
- Someone physically watching a pupil enter their pictures. Teach pupils to keep them secret; renew when needed.
- Google/Microsoft availability and metadata when those sign-ins are enabled.
- Browser and device security (shared tablets should use device management and the idle sign-out).

## Automated checks (1.28.4)

- **Fuzz and property tests** (`tests/fuzz.test.js`, part of `npm test`; no dependencies): random and malformed input for file-type detection, the JPEG, PNG and WebP metadata strippers, CSV import, the Markdown renderer, sealed secrets and encrypted files. A location planted in the metadata must never survive; changed or cut-short encrypted data must always be noticed. `FUZZ_RUNS` sets the number of cases, `FUZZ_SEED` repeats a run.
- **GitHub mirror, `.github/workflows/security.yml`:** on every push and pull request, Semgrep (pull requests fail only on new findings), Gitleaks over the whole history, a short fuzz run and Trivy on the image and Dockerfile; every Monday and on demand, a long fuzz run, an OWASP ZAP baseline scan of a throw-away demo server and mobsfscan on the Android app. Findings appear under Security → Code scanning. CodeQL uses GitHub's *Default setup* (no file). Tools run in CI only: the app keeps its rule of no dependencies.

## Reviewing the code

Start with `server/app.js` (request pipeline, sessions, CSRF), `server/perms.js`, `server/routes/work.js` (`canReadFile`, posts), `server/routes/auth.js` (all sign-in paths), `server/files.js` and `server/lifecycle.js` (deletion). Report findings per [SECURITY.md](../../SECURITY.md).
