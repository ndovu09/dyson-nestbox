# Security reviews

A record of every security review of Dyson-Nestbox: when, of which version, by whom, how, what was found and what was done. A new review is added at the top. The project's aim is a full review at least once a year and before any change to sign-in, encryption, file handling or who-sees-what. Smaller checks (scanner triage, fuzzing finds) are listed too, so the whole history is in one place.

The assurance case – why we believe the security requirements are met – is in [assurance-case.md](assurance-case.md); the threats and decisions in [threat-model.md](threat-model.md).

**How reviews are done.** The reviews below were carried out by a maintainer working with an AI assistant (Claude, by Anthropic): the assistant read the code, the tests and the documentation against the threat model and the security requirements, and proposed findings and fixes; a maintainer checked each finding, decided, and merged every fix through a reviewed pull request with tests. This is said openly because it matters for how much weight to give them. They are not a replacement for an independent review by a security professional, which we would welcome ([SECURITY.md](../../SECURITY.md)).

## 13 December 2026 – route sweep and coverage (1.33.0)

- **Scope:** every one of the server's API routes (490), called as a visitor, pupil, parent, teacher and admin with empty, plausible, wrongly-typed and malformed bodies and with ids that do not exist – over 10,000 calls, now part of `npm test` ([`tests/route-sweep.test.js`](../../tests/route-sweep.test.js)). New unit tests for the book and library importers, the roster sources, the HTTP helpers and configuration.
- **Found and fixed in 1.33.0:**
  - two admin routes (`PUT /api/training-leads`, `PUT /api/plan-leads`) answered a body whose `userIds` was not a list with a server error instead of a 400 – no data was changed;
  - a cookie with a broken `%`-escape (for example set by another site on the same domain) made every request from that browser fail with a server error, because the cookie reader did not catch the decoding error;
  - not security, found by the same work: a library spreadsheet date such as "7 Dec 2026" was read as the day before on a server in Luxembourg time.

## 13 December 2026 – first fuzzing finding (1.31.1)

- **Scope:** the weekly fuzzing workflow ([fuzzing.md](fuzzing.md)), first run.
- **Found:** a Markdown link written as `j`, NUL bytes, then `avascript:…` passed the renderer's link check. Not exploitable (browsers do not run it; the documentation pages also block scripts with their Content Security Policy).
- **Fixed in 1.31.1:** control characters are removed before the check; the finding is kept as a regression test.

## 12 December 2026 – scanner triage (1.30.2)

- **Scope:** every open alert from Semgrep, Trivy, Gitleaks, OWASP ZAP and mobsfscan on the GitHub mirror.
- **Fixed in 1.30.2:** AES-GCM authentication tags fixed at 16 bytes; routes matched part by part instead of with regular expressions built from each route; every random number from the secure generator; Android screens given an empty task affinity (task hijacking).
- **Decided not to change, with reasons** in [threat-model.md](threat-model.md): false alarms (key labels, the catalogue User-Agent, SHA-1 cache tags replaced anyway), and two mobsfscan rules that cannot apply (SafetyNet needs Google services; certificate pinning cannot work with every school's own server).
- **Known and planned:** the Android app's video players can reach its JavaScript bridge; every call checks the school's address; to be removed in app 1.4.0.

## 10–11 December 2026 – photo metadata (1.28.4)

- **Scope:** the JPEG, PNG and WebP metadata strippers, after new fuzz tests.
- **Found:** a JPEG with fill bytes before a metadata block, or any damaged JPEG, was stored with its EXIF data; data after the end of the image (motion-photo video, depth and gain maps, a second picture) could carry a location; an encrypted file cut down to an empty-looking one was read as empty.
- **Fixed in 1.28.4:** an allow-list of JPEG segments, a walk through every scan, a cut at the end-of-image marker, and the empty-file check. Checked on seven kinds of real GPS-tagged photo. Schools were told that photos stored earlier might still hold a location.

## 10 December 2026 – full security and GDPR review of 1.28.1

- **Scope:** the whole server, web app and deployment files of 1.28.1, against the threat model; the GDPR documents.
- **Verdict:** a strong base; no flaw found that lets an outsider read pupil data.
- **High:**
  - S1 – two-step sign-in for admins was enforced only on some routes. **Fixed in 1.28.2:** enforced once, for every route, in the request pipeline.
  - S2 – safeguarding leads, plan leads and staff with access to all classes could read special-category data without two-step sign-in. **Fixed in 1.28.2:** required for those roles (and optionally for all staff).
- **Medium, all fixed in 1.28.2:**
  - S3 – two-step sign-in could be turned off without the password or a current code;
  - S4 – WebP photos kept their EXIF data;
  - S5 – a video or audio file whose processing failed kept the original;
  - S6 – concerns and meeting notes were stored as plain text; opening a concern was not recorded; the 90-day deletion counted from the report instead of the closing.
- **Low, all fixed in 1.28.2 (S7–S13):** admin sessions end after 2 hours idle; the same answer for every failed sign-in; `crypto.randomInt` everywhere; authenticator codes cannot be reused; a warning for class QR codes on open networks; bad addresses answer 400 and concern posts are checked; in-memory rate limits documented.
- **Left to each school and host:** processor agreements, an EU e-mail provider, disk and backup encryption at the host, the demo turned off on school servers, the data-protection officer's sign-off.
