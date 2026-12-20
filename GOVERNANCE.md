# Governance

## Who decides

Dyson-Nestbox is maintained by its **maintainers**, listed in [`MAINTAINERS.md`](MAINTAINERS.md). Since 1.30.1 the maintainers have **equal access and equal say**: each can review and approve the others' work, change the repository's settings and sign releases with their own key. New maintainers are invited, by all the current maintainers together, after a sustained record of helpful contributions (code, translations, documentation, testing or support).

**Before anyone gets more access (1.46.0).** Write access to the repository or its mirror, the release key list, the app-store accounts, the server or any project secret is given only after the current maintainers have together reviewed the person: their contributions so far, that they have met at least one maintainer (in person or by video), that they have two-factor sign-in on the accounts concerned, and, for release signing, that their key's fingerprint is published on their own forge profile. The decision is recorded in the pull request that adds them to [`MAINTAINERS.md`](MAINTAINERS.md). Access is given one step at a time – the least that the work needs – and taken away the same day someone leaves, with the secrets they could reach replaced ([policies](docs/security/policies.md)).

Decisions are made in the open, in issues and pull requests. Every change to `main` is approved by a maintainer other than its author ([working together](docs/developers/working-together.md)).

**How it is today (December 2026).** James is the only maintainer with access so far; Alek and Kevin are joining ([`MAINTAINERS.md`](MAINTAINERS.md)). Until one of them can approve, James merges his own pull requests once Codeberg's tests pass, and every merge stays visible on Codeberg; there is no second reviewer yet. On the day a second maintainer has access, Codeberg's rule for `main` is set to **1 required approval** and the sentence above applies in full. The OpenSSF Best Practices answers say the same. We look for consensus; with two maintainers, a decision needs both. When we cannot agree, nothing changes until we do – we may ask someone we both trust for advice. With three or more maintainers, a simple majority decides when consensus fails.

## Roles and responsibilities

| Role | Who | Responsibilities |
|---|---|---|
| **Maintainer** | Listed in [`MAINTAINERS.md`](MAINTAINERS.md) | Reviews and merges pull requests (never their own without another maintainer's approval, once there is a second maintainer – see *How it is today*), keeps the repository settings and branch rules, answers issues, takes part in every decision below. |
| **Release signer** | Each maintainer, with their own key | Tags releases with their own SSH key (fingerprints in [`SECURITY.md`](SECURITY.md)); keeps the key offline-backed-up and never shares it ([how](docs/developers/working-together.md)). |
| **Security contact** | The maintainers | Receives private reports ([`SECURITY.md`](SECURITY.md)), confirms within 3 working days, fixes, publishes the release and advisory, credits the reporter. |
| **Reviewer** | A maintainer who is not the author | Checks a pull request for correctness, privacy, accessibility and translations before it is merged. |
| **Contributor** | Anyone | Proposes changes and translations through pull requests, signed off under the [Developer Certificate of Origin](CONTRIBUTING.md#sign-off-the-developer-certificate-of-origin), and reports bugs in issues. |
| **School operator** | Each school or host running a server | Runs and updates their own installation and is the data controller for it ([`SECURITY.md`](SECURITY.md), [hardening](docs/security/hardening.md)). Not a project role: operators have no access to the repository through running a server. |

## Accounts and two-factor sign-in

Everyone with write access to the project – maintainers, and anyone given access to the repository, its mirror or its release and app-store accounts – must use **two-factor sign-in** on every account that can change the code or a release: Codeberg, GitHub, the domain and server host, Google Play, F-Droid and App Store Connect. Use an authenticator app (TOTP) or a security key (FIDO2/WebAuthn, passkeys); **never SMS**, which can be redirected to another SIM. Keep the recovery codes offline, next to the release key's backup. Access is removed on the day someone stops taking part.

Reviews follow [reviewing a pull request](docs/developers/code-review.md); security reviews are recorded in [security reviews](docs/security/reviews.md).

## If a maintainer is not available

The project must be able to carry on within a week if any one person can no longer take part. Every account the project needs is therefore held by at least two maintainers, each with their own login – never a shared password.

| What | Needed for | Today (13 December 2026) | Goal |
|---|---|---|---|
| Codeberg repository | Code, reviews, releases | James (owner) | A Codeberg organisation with both maintainers as owners |
| GitHub mirror | CI, security scans, iPhone builds | James (owner) | A GitHub organisation with both maintainers as owners |
| Release signing | Installing updates on schools' servers | James's key | Both keys in `deploy/allowed_signers` (either can release) |
| Security reports | [`SECURITY.md`](SECURITY.md) | James's e-mail address | A project address that reaches both maintainers |
| Domain and demo server (dyson-nestbox.fr) | The demo and the project's own school | James | Both maintainers with access; renewal details written down |
| Android signing key, Google Play and F-Droid | App updates | James | Keystore in the repository's Actions secrets (both maintainers can build); both maintainers on the Play Console |
| Apple developer account | iPhone app | James | Both maintainers on App Store Connect |

When a maintainer joins or leaves, this table is updated in the same pull request as `MAINTAINERS.md`.

## Principles that cannot be changed by a simple majority

Changes to these need agreement from all maintainers and a public discussion of at least 30 days:

1. Free and open source under the EUPL-1.2.
2. Self-hosting stays fully featured; no feature is reserved for a paid or hosted version.
3. No advertising, tracking, profiling or sale of data — ever.
4. Data minimisation: no new personal data without a documented need and deletion date.
5. Every pupil’s data has an end: export to families, then deletion.

## Money

The software is free. If a hosted service or support is ever offered for a fee, it is run separately, under a contract with each school (GDPR Art. 28), and it gets no access to installations it does not host.

## Releases

Version numbers follow [Semantic Versioning](https://semver.org/). Every release has a [CHANGELOG](CHANGELOG.md) entry, notes any database changes (which run automatically) and names the data-protection impact, if any.

## Contact

Open an issue for anything public. For conduct or security matters, see [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md).
