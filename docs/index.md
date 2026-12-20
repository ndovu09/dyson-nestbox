# Dyson-Nestbox documentation

Everything about how Dyson-Nestbox works, for the version running on this server. These pages are built into the app, so they always match what you are using, and reading them sends nothing to any other website.

## Guides

| For | Guide |
|---|---|
| Printable guides (PDF) | [Pupils, teachers and admins, in EN, FR, DE and LB](guides/printable.md) |
| Teachers | [Guide for teachers](guides/teacher.md) · [Starter list of reading books](guides/reading-books.md) · [School library](guides/library.md) · [Phonics](guides/phonics.md) · [Home reading](guides/home-reading.md) · [Trip and activity forms](guides/forms.md) · [Cover](guides/cover.md) · [Rooms and equipment](guides/rooms.md) · [Clubs](guides/clubs.md) · [Learning plans](guides/plans.md) · [Seating and praise](guides/seating-praise.md) · [Training and policies](guides/training.md) · [Styles](guides/styles.md) |
| School admins | [Guide for school admins](guides/admin.md) · [Moving classes up](guides/move-up.md) · [Translation with LibreTranslate](install/translation.md) |
| Parents and guardians | [English](guides/parent.md) · [Français](guides/parent.fr.md) · [Deutsch](guides/parent.de.md) · [Lëtzebuergesch](guides/parent.lb.md) · [Português](guides/parent.pt.md) · [Italiano](guides/parent.it.md) |
| Pupils | [Pupil quick card (four languages)](guides/pupil.md) |
| Everyone | [Reading and seeing settings](guides/accessibility.md) |
| Teachers and admins | [Curriculum standards, mark book and report notes](guides/curriculum.md) |

## Transparency and data protection

- [How to check what Dyson-Nestbox does](transparency.md): the source code, the data it keeps, and how to verify it yourself.
- [Outside reviews before real pupils use it](review/README.md): packs for the data protection officer, translators, accessibility and security reviewers.
- The page **What Dyson-Nestbox stores** (link at the bottom of every page) is generated from the code and lists every kind of data, why it is kept and when it is deleted.
- **[GDPR compliance](legal/compliance.md)** ([FR](legal/compliance.fr.md), [DE](legal/compliance.de.md), [LB](legal/compliance.lb.md)): how Dyson-Nestbox meets the GDPR and Luxembourg law, and what each school and host must do.
- **[Content and safeguarding policy](legal/content-policy.md)** (EN, FR, DE, LB): what must never be on a server, and what the school, the host and the project do when something worrying appears.
- Templates for the school: [privacy notice](legal/privacy-notice.md) ([FR](legal/privacy-notice.fr.md), [DE](legal/privacy-notice.de.md), [LB](legal/privacy-notice.lb.md), [PT](legal/privacy-notice.pt.md)), [record of processing](legal/record-of-processing.md), [impact assessment (DPIA)](legal/dpia.md), [retention schedule](legal/retention.md), [processor agreement](legal/processor-agreement.md), [breach procedure](legal/breach-procedure.md), [parents’ choices form](legal/image-consent.md); how [parents’ choices](admin/consent.md) work, and [separated parents](admin/separated-parents.md). See the [legal overview](legal/README.md).
- Security: [threat model](security/threat-model.md), [assurance case](security/assurance-case.md), [fuzzing](security/fuzzing.md), [security reviews](security/reviews.md), [hardening and outside checks](security/hardening.md), [OpenSSF Baseline answers](security/baseline.md), [security policies: secrets, dependencies, scanner findings](security/policies.md), [security policy and reporting](../SECURITY.md).

## Running a server

- **[Complete installation guide](install/complete-guide.md)** – a new server from start to finish, with a final checklist
- Install: [VPS](install/vps.md) · [systemd](install/systemd.md) · [Docker](install/docker.md) · [Raspberry Pi](install/raspberry-pi.md) · [Synology](install/synology.md) · [YunoHost](install/yunohost.md) · [HTTPS on a school network](install/https-on-a-school-network.md)
- [Configuration (including email)](install/configuration.md) · [Updating](install/updating.md) · [Backups](install/backups.md) · [Uninstalling](install/uninstall.md)
- **[A Dyson-Roost badge for your server](admin/server-badge.md)** (1.37.0): one switch, and what it publishes.
- **[Parents without an email address](admin/parents-without-email.md)** (1.39.0): a sign-in name and a printed sign-in letter.
- **[The Gambia's Lower Basic targets](guides/curriculum.md#the-gambia-lower-basic-learning-achievement-targets)** and **content languages per school** (1.44.0): Jola, Mandinka, Manjak, Pulaar, Serer, Soninke and Wolof next to the six languages of the interface.
- **[African Storybook books](guides/african-storybook.md)** (1.43.0): 227 English picture books written and illustrated in Africa, for every school, with a picture on every page.
- **[Low data and offline](guides/low-data.md)** (1.42.0): low-data mode, the data counter, pages and books kept on a device for reading without a connection, results sent later.
- **[QR codes](guides/qr.md)** (1.41.0): links, Wi-Fi, contacts and e-mail as QR codes, many at once from a list, sticker sheets and thermal labels.
- **[Risk assessments](guides/risks.md)** (1.40.0): written by staff, approved through your own chain, read from a QR label, renewed before they run out.
- School data: [importing people](admin/import.md) · [iSAMS](admin/isams.md) · [staff sign-in with Google or Microsoft](admin/staff-sign-in.md)

## Thanks

- [Thanks and credits](credits.md) – including **Trellis by Aleksandar Gjorgjiev**, whose design and accessibility ideas shaped version 1.12.0.

## For developers

- [Architecture](developers/architecture.md) · [HTTP API](developers/api.md) · [Practice apps](developers/practice-apps.md) · [Translating](developers/translating.md) · [Making a release](developers/releasing.md) · [Working together](developers/working-together.md) · [Reviewing a pull request](developers/code-review.md) · [Debugging](developers/debugging.md) · [Android app](developers/android-app.md) · [iPhone and iPad app](developers/ios-app.md) · [Google Play](developers/google-play.md)

## About the project

[What changed in each version](../CHANGELOG.md) · [Roadmap](../ROADMAP.md) · [How the project is run](../GOVERNANCE.md) · [Contributing](../CONTRIBUTING.md) · [Code of conduct](../CODE_OF_CONDUCT.md) · [Licence (EUPL-1.2)](../LICENSE) · [Third-party notices](../NOTICE)
