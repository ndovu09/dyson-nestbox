# Security policies

*Since 1.46.0.* The rules the project follows for its secrets, its dependencies and the findings of its security
scanners, with the deadlines for fixing them. They answer the OpenSSF Baseline Level 3 criteria (see
[baseline.md](baseline.md)); the checks that enforce them are named in each section. A change to a rule is made by
pull request, like any other change, and noted in the [changelog](../../CHANGELOG.md).

## Secrets and credentials

**What the project holds.** The release signing keys (one SSH key per maintainer), the Android signing key, the
App Store Connect key, the Codeberg and GitHub access tokens (push mirror, releases), the GitHub Actions secrets
(Android keystore and its passwords), and, for the project's own demo server, its settings file
(`/etc/dyson-nestbox.env`: `SECRET_KEY`, SMTP password, TURN secret) and the hosting provider's API key. A school's
own server holds its own secrets; [hardening](hardening.md) says how to keep them.

**Storing.**
- Never in the repository, an issue, a pull request, a chat or an e-mail. `.gitignore` keeps `.env` files, the data
  folder (with `secret.key`) and key files (`*.jks`, `*.keystore`, `*.p8`, `*.p12`, `*.pem`) out, and Gitleaks scans
  the whole history on every push (`.github/workflows/security.yml`).
- One key, one purpose (1.47.0): the Dyson-Nestbox release key signs only Dyson-Nestbox release tags and commits.
  Other projects (Dyson-Roost) have their own key, which is never added to `deploy/allowed_signers`.
- Signing keys stay on the maintainer's own computer, protected by a passphrase, with an offline backup; they are
  never copied to a server or shared between maintainers. The Android keystore may also be kept as an encrypted GitHub
  Actions secret, so that either maintainer can build ([GOVERNANCE.md](../../GOVERNANCE.md)).
- Server settings live in `/etc/dyson-nestbox.env`, readable only by root (`chmod 600`); CI secrets live in the
  forge's encrypted secrets store.

**Accessing.**
- Only maintainers ([MAINTAINERS.md](../../MAINTAINERS.md)), each with their own account and two-factor sign-in
  ([GOVERNANCE.md](../../GOVERNANCE.md)); never a shared password.
- Tokens have the smallest scope that works (one repository, only the permissions needed) and an expiry date.
- CI jobs get secrets only where they need them, never in workflows that run code from pull requests.

**Rotating.**

| Secret | When it is replaced |
|---|---|
| Access tokens (Codeberg, GitHub, hosting API) | At least once a year (they are created with an expiry of a year or less), and when they are no longer needed |
| Push-mirror SSH key | When the mirror is set up again, or at least every two years |
| Release signing key | Only if it may be exposed, or when a maintainer leaves; a new key is added to `deploy/allowed_signers` and `SECURITY.md` in a reviewed pull request, and the old one removed |
| Android signing key | Not rotated in normal use (phones only accept updates signed with the same key); if it may be exposed, Google Play's key upgrade is used and users are told |
| Server `SECRET_KEY` | Not rotated in normal use: it encrypts uploaded files and backups ([configuration](../install/configuration.md)), and there is no re-encryption tool yet. If it may be exposed, the server's operator follows the [breach procedure](../legal/breach-procedure.md) |

**When a secret may be exposed** – it was pasted somewhere, a device was lost, a scanner found it, or someone with
access leaves: revoke or replace it **the same day**, check the forge's and host's logs for its use, and record what
happened in [security reviews](reviews.md). A secret found in the repository's history counts as exposed even after
it is deleted.

## Dependencies

Dyson-Nestbox keeps its dependencies few on purpose: the server and web app have **none** (`package.json` lists
none, and nothing is loaded from other sites). The rest are tools and libraries that never run on a school's
server: the fuzzer's packages (`fuzz/package-lock.json`, CI only), the Android app's libraries
(`android/app/build.gradle.kts`), the container base image (`Dockerfile`, pinned by digest) and the CI actions
(pinned by commit).

**Choosing one.** A new dependency needs a reason in its pull request, an active upstream, and a licence from the
allowed list below. Versions are exact and locked (lockfile hashes, commit hashes, image digests); Dependabot
proposes updates, and a maintainer reviews each one like any other change.

**Allowed licences:** MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, BlueOak-1.0.0, CC0-1.0, CC-BY-4.0
(data only), Unlicense, Zlib, Python-2.0 – all compatible with distributing Dyson-Nestbox under the EUPL-1.2. Bundled
fonts are under the OFL-1.1 ([REUSE.toml](../../REUSE.toml)). Any other licence is a violation until the list is
changed by a reviewed pull request.

**Thresholds** (OSV severity; GitHub's "moderate" counts as MEDIUM; a finding with no severity counts as HIGH):

| Finding | Pull request | Release | Fixed within |
|---|---|---|---|
| Known **malicious** package (OpenSSF malicious-packages, in OSV) | Blocked | Blocked | Removed at once |
| **CRITICAL** or **HIGH** vulnerability | Blocked | Blocked | 14 days (critical: as fast as possible) |
| **MEDIUM** vulnerability | Listed, not blocked | Allowed | 30 days |
| **LOW** vulnerability | Listed, not blocked | Allowed | 90 days, or with the next update of that package |
| Licence not on the list, package not from the official registry, or no hash in the lockfile | Blocked | Blocked | Before merging |

"Fixed" means updated to a version without the problem, removed, or shown not to affect Dyson-Nestbox in a VEX
statement (below). The times count from the day the finding is first reported to us, by a tool or a person.

**How it is enforced.**
- **Every pull request** on Codeberg runs `scripts/check-dependencies.mjs` (`.forgejo/workflows/security.yml`, job
  *dependencies*): it applies the licence, source and hash rules, and asks [OSV](https://osv.dev) – which includes
  the GitHub advisories and the OpenSSF malicious-packages list – about every package and version. A blocked
  finding fails the check, and the rule for `main` does not allow merging. The same job runs every week, so a new
  advisory about an unchanged package is seen too.
- **Before every release**, `scripts/tag-release.sh` runs the same check, and checks that the container scan
  (Trivy: HIGH and CRITICAL vulnerabilities in the image and misconfigurations in the Dockerfile) passed on the GitHub
  mirror for that exact commit (`scripts/mirror-checks.mjs`). It does not tag the release otherwise.
- Only package names and versions are sent to OSV.

## Findings of the code scanners

Semgrep scans every pull request (on Codeberg) and every push (on the GitHub mirror); CodeQL scans the JavaScript,
the workflows and the Android app on the mirror; Gitleaks scans the history; OWASP ZAP scans a running test server
every week.

**Thresholds:**

| Finding | Pull request | Fixed within |
|---|---|---|
| A leaked secret (Gitleaks) | The release is blocked (`scripts/mirror-checks.mjs`) | Same day: see *When a secret may be exposed* |
| New Semgrep finding of severity **ERROR** or **WARNING** | Blocked (Codeberg, job *code-scan*) | Before merging |
| CodeQL **error** / security severity **high** or **critical** | Triaged at the weekly review | 14 days |
| CodeQL **warning**, or a Semgrep finding that was already on `main` | Triaged at the weekly review | 30 days |
| Notes and INFO-level findings, ZAP informational alerts | Looked at when convenient | – |

**Fixing or dismissing.** A finding is fixed in the code, or dismissed with a reason a reviewer can check: a
`nosemgrep: <rule>` comment with the reason on the line above, or a dismissal on GitHub (Security → Code scanning)
with its reason. Dismissals are reviewed in the pull request like code, and recurring false alarms are recorded in
the [threat model](threat-model.md) ("Triage of the scanners' findings"). A finding is never dismissed only to make
a check pass.

## Vulnerabilities that do not affect us (VEX)

When a scanner reports a vulnerability in a component that Dyson-Nestbox does not actually expose – the vulnerable
function is never called, or the component is only used in CI – it is recorded in
[`docs/security/vex.json`](vex.json), an [OpenVEX](https://openvex.dev) document. Each statement names the
vulnerability (its OSV, GHSA or CVE id), the product (a package URL, `pkg:npm/…` or `pkg:maven/group/artifact`),
the status (`not_affected` or `fixed`) and, for `not_affected`, the justification and an impact statement saying
why. `scripts/check-dependencies.mjs` then lists the finding as accounted for instead of blocking. A statement is
added in a pull request, reviewed like code, and removed when the component is updated. Today the document has no
statements: no such findings are open.

## Software bill of materials

Every release comes with an SBOM in [CycloneDX](https://cyclonedx.org) 1.5 JSON, made by `scripts/sbom.mjs`:

- **Server:** `dyson-nestbox-X.Y.Z.cdx.json` on the Codeberg release (`scripts/tag-release.sh`) and the GitHub
  release (`.github/workflows/release.yml`, also in `SHA256SUMS` and the SLSA provenance). The server has no
  dependencies, so it lists the third-party files the release bundles (fonts and others), with their licences.
- **Android app:** `dyson-nestbox-app-X.Y.Z.cdx.json` next to the APK on the Codeberg release for `app-vX.Y.Z`
  (`android/release.sh`), listing every library in the release build as Gradle resolved it. The Android CI build
  makes the same file.
