# Security policy

Dyson-Nestbox holds children’s work and family contact details, so we treat security reports as a priority.

## Reporting a vulnerability

**Please do not open a public issue.** Instead:

Email the maintainer, James Dyson, at **j.dyson@orange.fr** with “Security” in the subject. Encrypt your message if you can; ask for a key in a first, short email.

Schools that run their own server name their own contact in `/.well-known/security.txt` (setting `SECURITY_CONTACT`); for problems in the software itself, write to the address above.

Please include the version (`/api/health`), steps to reproduce and the impact you expect. **Use the demo or a test install — never real pupil data.** If you accidentally obtained personal data, tell us, do not keep it, and do not share it.

## Release signing key (1.16.1)

Server releases from 1.16.1 on are tags signed with a maintainer's SSH key, listed in [`deploy/allowed_signers`](deploy/allowed_signers). Since 1.30.1 each maintainer signs with their own key (never a shared one):

| Maintainer | Release key fingerprint |
|---|---|
| James Dyson | `SHA256:croTeZdqPXD4BZXp3QPnVWmMwqOVg1Zrv4HNWqZvHLM` (ED25519) |

A new maintainer's key is added here, in `deploy/allowed_signers` and in `RELEASE_KEY_FPS` in `deploy/update.sh` in one pull request approved by another maintainer; it is also published on their Codeberg profile, so a fingerprint can be checked in two places. Servers can refuse anything not signed with a key they trust – see [docs/install/updating.md](docs/install/updating.md#signed-releases-1161).

## What happens next

| When | What we do |
|---|---|
| Within 3 working days | Confirm we received your report |
| Within 10 working days | Give a first assessment and a planned fix date |
| When fixed | Publish a release and a security advisory, crediting you if you wish |

We aim to fix critical issues within 14 days. Please give us up to 90 days before publishing details. If a flaw could already be harming pupils, tell us and we will move faster.

## Safe harbour

We will not take legal action against good-faith research that:

- stays within the demo, your own installation or one you have written permission to test;
- does not access, change or keep other people’s data beyond what is needed to show the problem;
- does not degrade service for schools (no load or denial-of-service testing on servers you do not own);
- is reported to us privately first.

This policy covers the open-source project. Schools and hosting providers running their own installations are responsible for those servers and may publish their own contact in `SECURITY_CONTACT`.

## Supported versions

Security fixes are made for the latest minor release. Operators should update promptly — see [docs/install/updating.md](docs/install/updating.md).

**When a version stops getting security fixes (1.46.0):** as soon as the next minor release is published (for example, 1.45.x gets none once 1.46.0 is out). Fixes are never back-ported to older releases; the update to the latest one keeps the data and settings. The Android and iPhone apps follow the same rule: only the latest app version is fixed. There is no planned end date for the project as a whole; if that ever changes, it is announced here and in the changelog at least six months ahead.

How the project handles its own secrets, its dependencies and the findings of its security scanners, with deadlines: [docs/security/policies.md](docs/security/policies.md).

## For operators: if something goes wrong

A personal-data breach must normally be reported to the supervisory authority within 72 hours (GDPR Art. 33). In Luxembourg that is the **CNPD** (cnpd.public.lu). See [docs/legal/breach-procedure.md](docs/legal/breach-procedure.md).

More: [threat model](docs/security/threat-model.md) · [hardening guide](docs/security/hardening.md).
