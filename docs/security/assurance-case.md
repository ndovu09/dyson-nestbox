# Security assurance case

**Claim:** when installed as the guides describe, Dyson-Nestbox keeps pupils' and families' data confidential, unchanged and available against the threats in the [threat model](threat-model.md), within the limits listed under *Remaining risks*.

The argument rests on four parts: the threat model, the trust boundaries and what guards each one, secure design principles applied throughout, and countermeasures against the common kinds of weakness. Each part points to the code, tests or documents that show it. This document is kept up to date with every release that changes a boundary or a control (1.32.0).

## 1. Threat model

[threat-model.md](threat-model.md) lists the assets (pupils' work and photos, family contacts, notes and concerns, sign-in secrets, the release keys), the actors (pupils, families, staff, admins, outsiders, a compromised school device, a dishonest operator), each threat with its controls, and what is out of scope.

## 2. Trust boundaries

Everything that crosses a boundary below is treated as untrusted until checked.

| # | Boundary | What crosses it | What guards it |
|---|---|---|---|
| B1 | Internet → reverse proxy | Every request | HTTPS only (Caddy, TLS 1.2 and 1.3 with forward secrecy), HSTS with secure cookies, firewall with ports 22, 80 and 443 only ([complete guide](../install/complete-guide.md)) |
| B2 | Reverse proxy → Node.js server | Requests and the client's address | The server listens on 127.0.0.1; the client address is the right-most `X-Forwarded-For` entry for the configured number of proxies (`TRUSTED_PROXY_HOPS`) |
| B3 | Browser or app → API | Sessions, JSON, form data | One request pipeline for every route ([`server/app.js`](../../server/app.js)): security headers, session lookup, CSRF header, two-step sign-in, family consent, the sample-family guard, switched-off features, then the route's own role and class checks ([`server/perms.js`](../../server/perms.js)); body size limits; rate limits |
| B4 | Uploaded files and imports → server | Photos, video, audio, CSV class lists, MARC catalogues, Markdown, Hatch packs | File type from content, not name; size limits; photo metadata removed (EXIF, XMP, GPS, comments); parsers built never to throw; all of them fuzzed weekly ([fuzzing](fuzzing.md)); files served back with `Content-Security-Policy: sandbox` |
| B5 | Server → data on disk | Database and files | A dedicated `nestbox` user that can write only its data folder; code owned by root; files and backups encrypted with AES-256-GCM; sensitive fields sealed with per-purpose keys; secrets in `/etc/dyson-nestbox.env` (mode 600), outside the data folder |
| B6 | Server → outside services | Mail, Google and Microsoft sign-in, iSAMS and Microsoft 365, book catalogues, Web Push, TURN, the project's OpenSSF, REUSE and Dyson-Roost results (`PROJECT_BADGES`); the server's own address to Dyson-Roost, once an admin turns the server badge on (1.37.0) | Outgoing only, HTTPS with certificate checks; requests go only to named hosts (answers are checked field by field before use, e.g. [`server/badges.js`](../../server/badges.js)), each redirect checked before it is followed, answers size-limited ([`server/fetchout.js`](../../server/fetchout.js)); only an ISBN is sent to catalogues; every external service is optional and off by default |
| B7 | Practice apps → the rest of the site | Pages in `web/apps/` | Their own files only; they may talk only to this server and be framed only by it. See *Remaining risks*: they share the site's origin |
| B8 | Maintainers → schools' servers | New versions | Changes reach `main` only through reviewed pull requests with passing tests; releases are SSH-signed tags; `deploy/update.sh` installs a tag only after `git verify-tag` against the keys the server trusts, backs up first and rolls back if the new version does not start ([updating](../install/updating.md)) |
| B9 | Phone apps → school server | The school's pages | HTTPS only with the system's certificate authorities; the app bridge answers only pages of the school's own address |

## 3. Secure design principles

The principles of Saltzer and Schroeder, and how the code follows them:

| Principle | In Dyson-Nestbox |
|---|---|
| Economy of mechanism | No runtime dependencies: the server is plain Node.js and SQLite, with one router and one request pipeline, so there is little code to review. |
| Fail-safe defaults | Access is denied unless a check allows it ("when in doubt, deny", CONTRIBUTING.md); what someone may not see answers 404; outside services are off until an admin turns them on; a pupil can save work only once the family has agreed. |
| Complete mediation | Every request passes the same pipeline; two-step sign-in is enforced once in that pipeline for every route, not route by route; each route then checks role and class. Tests cover access for each role. |
| Open design | The code, threat model and this document are public. Security depends on keys and passwords, never on secret code. |
| Separation of privilege | Admins and staff with wide access must use two-step sign-in; a change needs a second maintainer's approval and a signed tag; web updates are split between the website (asks) and a root-only helper (checks the request and the signature). |
| Least privilege | Roles see only their classes and families; IT admins see technical pages only; the service runs without capabilities, with a read-only system (systemd `ProtectSystem=strict`, Docker `read_only`, `cap_drop: ALL`, `no-new-privileges`). |
| Least common mechanism | Separate keys per purpose (HKDF); the demo runs in its own in-memory database; each school's data is separated by school. |
| Psychological acceptability | Pupils sign in by scanning the class QR code and tapping their name and three pictures, so nobody writes passwords on the board; safe settings are the defaults. |

## 4. Countermeasures to common weaknesses

Mapped to the [OWASP Top 10 (2021)](https://owasp.org/Top10/):

| Weakness | Countermeasures |
|---|---|
| A01 Broken access control | Role and class checks on every route ([`server/perms.js`](../../server/perms.js)); hidden items answer 404; access tests in [`tests/api.test.js`](../../tests/api.test.js) for each role |
| A02 Cryptographic failures | HTTPS only; AES-256-GCM with a fixed 16-byte tag; scrypt password hashes; keys from `crypto.randomBytes`; no MD5, DES, RC4 or plain SHA-1 ([architecture](../developers/architecture.md)) |
| A03 Injection | SQL only with `?` parameters, never built from input; HTML escaped, the main site's Content-Security-Policy allows scripts only from the site itself; no `eval()` or `new Function()` (checked by `npm run lint`); regular expressions checked against catastrophic backtracking ([`tests/regex-safety.test.js`](../../tests/regex-safety.test.js)) |
| A04 Insecure design | Threat model, data minimisation (no dates of birth, addresses or profile photos), a deletion date for every item, consent before pupils' work is shared |
| A05 Security misconfiguration | Hardened defaults in the service unit and container; security headers on every answer; a one-time setup code; the [hardening checklist](hardening.md) |
| A06 Vulnerable and outdated components | No runtime dependencies; Trivy scans the image and Dockerfile; Dependabot reports updates to the build actions, the base image and the Android libraries |
| A07 Identification and authentication failures | Passwords of at least 10 characters, scrypt; rate limits and temporary lock-out; the same answer for unknown, wrong and locked accounts; TOTP two-step sign-in, each code used once; idle sign-out |
| A08 Software and data integrity failures | Signed release tags checked before install; GitHub Actions pinned to commits; Gradle wrapper checked; every contribution signed off (DCO) |
| A09 Security logging and monitoring failures | An audit log of administrative changes; Admin → Health; problem reports to IT admins; the breach procedure in [docs/legal](../legal/breach-procedure.md) |
| A10 Server-side request forgery | Outgoing requests only over HTTPS to named hosts, redirects checked hop by hop ([`server/fetchout.js`](../../server/fetchout.js)) |

## 5. Evidence

- 146 automated tests (about 93 % of the server's lines), run on every pull request (`npm test`).
- Coverage-guided fuzzing of the parsers and the encryption every week ([fuzzing](fuzzing.md)), with its findings log.
- Static analysis on every push: Semgrep, CodeQL (JavaScript, workflows and, since 1.34.1, the Android app's Kotlin), Gitleaks and Trivy; findings triaged in the [threat model](threat-model.md).
- An OWASP ZAP baseline scan of a demo server every week, and OpenSSF Scorecard.
- A review pack for independent reviewers: [docs/review](../review/README.md).

## 6. Remaining risks

Besides the out-of-scope items in the [threat model](threat-model.md):

- **Practice apps share the site's origin.** Their pages allow inline scripts, so a flaw in one of them could act with the signed-in user's rights. They are project code, reviewed like the rest; serving them from their own origin or a sandboxed frame is on the [roadmap](../../ROADMAP.md).
- **Android app ≤ 1.3.x:** the app bridge also reaches the video players' frames; fixed in app 1.4.0 ([threat model](threat-model.md)).
- **A dishonest or careless operator** can read the data on their own server. The project limits this with encryption at rest and audit logs, but schools must choose their host with care (a processing agreement under GDPR Art. 28).
