# Security policy

Dyson Nestbox holds children’s work and family contact details, so we treat security reports as a priority.

## Reporting a vulnerability

**Please do not open a public issue.** Instead:

Email the maintainers at **security@YOUR-DOMAIN** (replace with the project's real security address before publishing). Encrypt your message if you can; ask for a key in a first, short email.

Please include the version (`/api/health`), steps to reproduce and the impact you expect. **Use the demo or a test install — never real pupil data.** If you accidentally obtained personal data, tell us, do not keep it, and do not share it.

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

## For operators: if something goes wrong

A personal-data breach must normally be reported to the supervisory authority within 72 hours (GDPR Art. 33). In Luxembourg that is the **CNPD** (cnpd.public.lu). See [docs/legal/breach-procedure.md](docs/legal/breach-procedure.md).

More: [threat model](docs/security/threat-model.md) · [hardening guide](docs/security/hardening.md).
