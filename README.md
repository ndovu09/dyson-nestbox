<p align="center"><img src="web/icons/logo.svg" width="120" alt="Dyson Nestbox logo: a hen on a nest"></p>

<h1 align="center">Dyson Nestbox</h1>

<p align="center"><b>A safe, private nest for pupils’ learning.</b><br>
Assignments, pupil portfolios, quizzes, safe videos and parent communication — self-hosted, free and open source.</p>

<p align="center">
<a href="README.md">English</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.lb.md">Lëtzebuergesch</a>
</p>

---

Dyson Nestbox is a free alternative to commercial class-portfolio apps, built for primary schools in Luxembourg and the rest of the EU. A school can run it on its own server, a Raspberry Pi or a small EU-hosted VPS. Pupil data stays with the school.

- **No outside libraries.** The whole app is plain Node.js 22 and browser JavaScript, so there is no supply chain to audit and nothing to `npm install`.
- **No tracking.** No adverts, analytics, third-party fonts, scripts or CDNs. One cookie, to keep you signed in.
- **Data minimisation by design.** No dates of birth, addresses, phone numbers, gender, nationality or profile photos. Every item has a deletion date.
- **Four languages.** English, Français, Deutsch and Lëtzebuergesch everywhere, including emails and the end-of-year download.
- **Licence:** [EUPL-1.2](LICENSE), the European Union Public Licence.

## Contents

- [What it does](#what-it-does)
- [Try the demo](#try-the-demo)
- [Install](#install)
- [First steps after installing](#first-steps-after-installing)
- [How the data lifecycle works](#how-the-data-lifecycle-works)
- [Security](#security)
- [Documentation](#documentation)
- [Status and known limitations](#status-and-known-limitations)
- [Contributing](#contributing)

## What it does

| For | Features |
|---|---|
| **Pupils** | Sign in by scanning the class QR code, tapping their name and three pictures (or a 4-number PIN). Add work as a photo, drawing, voice recording, video, writing or file. See tasks with spoken instructions and “read it to me”. Take quizzes. Watch teacher-chosen videos that stop at the end — no suggestions, no autoplay. Work saved offline is sent when the connection returns. **Weekly spelling** with four games and a test, **times tables** with seven games, a personal rank and a map of the facts they know, **touch-typing** practice (Dyson-Fereday Typing) and **Luxembourgish** games (*Moien, Hong!*), French words (*Bonjour, Pip !*), charts and branching databases (*Dyson-Mills Data*) and **maths you can touch** (*Number Nest*: base-ten blocks, ten frames, number lines, bar models, fractions, euro coins, a clock and one-minute number-fact challenges), with progress saved to their account. |
| **Teachers** | Set tasks with instructions in up to four languages, a voice note, a picture and an allowed link. Approve work before families see it, give feedback with comments, voice notes and stickers, or send work back to improve. Build quizzes (one answer, several answers, true/false, typed answer, put in order, match pairs, spoken answer) with server-side marking. Set **weekly spelling lists** with their own voice recordings and see results and the hardest words. Set **times tables** to practise and see a class heat map of tricky facts (no leaderboards). Link tasks to **curriculum standards** (Luxembourg *plan d'études*, National Curriculum in England, CSTA; import ISTE or your own), mark pupils on a 4-step scale, and use the **mark book** and **report notes** — with typing, Luxembourgish, times tables, spelling and quiz results — when writing reports. **Export** assessment for iSAMS (Excel, one row per pupil with School ID) with filters for classes, subjects, tasks and pupils, keep tasks and quizzes in a shared **library** for next year, and install **updates** from the admin page. Follow pupils' progress in the practice apps. Print class QR posters and sign-in cards. Message parents, post class news. |
| **Parents** | See only their own child’s approved work and feedback. Add learning from home (the teacher sees it first). Message their child’s teachers. Get emails in their own language — straight away, once a day or once a week — that never contain pupil work, only a link. Download the end-of-year **Hatch pack**. Book **parent meetings and parents' evenings** (all teachers in one go, in person or by **video call in the browser**, with a waiting list). |
| **School admins** | Add staff (class teacher, specialist teacher, support staff, admin) with access to chosen classes or all classes, pupils and parents. Import from CSV, **iSAMS** or **OneRoster**. Set the year-end date, download window, quiet hours, approval rules, retention periods and allowed websites. Activity log, deletion log, concern reports for the safeguarding lead, access-request export, encrypted backups. Two-step sign-in is required for admins. |
| **Server operators** | One school per server, or many schools on one server (`MULTI_SCHOOL=true`). Docker, systemd, Raspberry Pi, Synology, YunoHost guides. |

Also included: your school’s own **logo and colours** (with automatic readable text), a **Help** link to the guides, an installable **PWA** (works on Chromebooks, iPads, Android and desktop), Google Workspace and Microsoft 365 sign-in for staff (restricted to the school’s domain or tenant), email sign-in links, accessibility options (easier-to-read font, higher contrast), and a public **“What Dyson Nestbox stores”** page generated from the code itself.

**Android app:** families and staff can install the official app from the **📱 Android app** page of any installation – with automatic updates through [Obtainium](https://github.com/ImranR98/Obtainium) or as an APK from the [Codeberg releases](https://codeberg.org/ndovu09/dyson-nestbox/releases?q=Android+app). No Google services; see [the Android app docs](docs/developers/android-app.md).

**iPhone and iPad:** add Dyson Nestbox to the Home Screen from Safari and turn on notifications in Settings (Web Push, iOS 16.4+). A native iOS app is in `ios/` and builds on GitHub without a Mac – see [the iPhone app docs](docs/developers/ios-app.md).

## Try the demo

Every installation includes a demo, unless `DEMO_ENABLED=false`. On the sign-in page, choose **Teacher**, **Parent**, **Pupil** or **Admin**. Each visitor gets their own demo school in memory. Nothing is written to the database or disk, and it disappears after 30 minutes of inactivity.

In the demo, the pupil pictures are 🐔 🐮 🐶.

## Install

You need a computer that stays on (a school server, an old PC, a Raspberry Pi 4/5, a NAS or a VPS) and, for use outside school, a domain name.

### Quickest: Docker with automatic HTTPS

```bash
git clone https://codeberg.org/ndovu09/dyson-nestbox.git
cd dyson-nestbox
cp .env.example .env        # set BASE_URL and NESTBOX_DOMAIN
docker compose up -d
docker compose logs nestbox # shows the one-time setup code
```

Open `https://your-domain/#/setup`, enter the setup code and create the school and the first admin account.

### Without Docker

```bash
# Node.js 22.13 or newer, and ffmpeg for videos
sudo apt install ffmpeg
git clone https://codeberg.org/ndovu09/dyson-nestbox.git /opt/dyson-nestbox
cd /opt/dyson-nestbox
npm test                    # optional: runs the test suite
BASE_URL=http://localhost:8080 npm start
```

For a permanent install, see [docs/install/systemd.md](docs/install/systemd.md).

Full guides:

- [Docker and Docker Compose](docs/install/docker.md)
- [Linux server with systemd](docs/install/systemd.md)
- [Raspberry Pi](docs/install/raspberry-pi.md)
- [Synology NAS](docs/install/synology.md)
- [YunoHost](docs/install/yunohost.md)
- [EU-hosted VPS (Luxembourg and France)](docs/install/vps.md)
- [HTTPS on a school network with no public domain](docs/install/https-on-a-school-network.md)
- [Backups and restore](docs/install/backups.md)
- [Updating](docs/install/updating.md)
- [All settings](docs/install/configuration.md)

## First steps after installing

1. **Turn on two-step sign-in** for the admin account (Settings). Admin pages stay locked until you do.
2. **School settings:** last day of the school year, default language, privacy notice link, contact email, quiet hours.
3. **Add people:** import a CSV, connect iSAMS/OneRoster, or add them one by one in *People*.
4. **Teachers** open their class, choose *Class QR and sign-in cards*, print them and send the home cards in sealed envelopes.
5. Adapt the [legal templates](docs/legal/) (privacy notice, record of processing, DPIA) and publish your privacy notice.

## How the data lifecycle works

```
 pupil joins ──► work, feedback, quiz results build up in their nest
                         │
   year end (or leaving) ▼
            Hatch pack: a ZIP that opens offline in any browser, in 4 languages
                         │
                         ▼
   each parent gets a private link by email (default 30 days, up to 10 downloads,
   reminders 7 days and 1 day before)
                         │
                         ▼
   link expires ──► pupil account, work, files, quiz results and the pack are deleted
                    (a count-only entry goes in the deletion log; backups age out after BACKUP_DAYS)
```

Schools can choose to keep nests into the next school year (*carry-over*), so the pack is only made when a pupil leaves.

## Security

- Passwords and pupil pictures/PINs hashed with scrypt; admin accounts need TOTP two-step sign-in.
- Strict Content Security Policy, no inline scripts, CSRF protection, `SameSite=Lax` HttpOnly cookies.
- Rate limiting and temporary lock-outs on all sign-in methods.
- Photos have EXIF/location removed; videos and audio are re-encoded without metadata; file types are checked by content, not name; optional ClamAV scanning.
- Class QR codes contain no names and can be limited to the school network; they can be renewed at any time.
- Integration secrets (iSAMS keys etc.) and backups are encrypted with AES-256-GCM.
- Admin reading of message threads is logged; parents are told who runs the service.

See [SECURITY.md](SECURITY.md) to report a vulnerability, and [docs/security/](docs/security/) for the threat model and hardening guide.

## Documentation

| | |
|---|---|
| **Using it** | [Admin guide](docs/guides/admin.md) · [Teacher guide](docs/guides/teacher.md) · [Parent guide](docs/guides/parent.md) ([FR](docs/guides/parent.fr.md), [DE](docs/guides/parent.de.md), [LB](docs/guides/parent.lb.md)) · [Pupil quick card](docs/guides/pupil.md) |
| **Integrations** | [iSAMS](docs/admin/isams.md) · [OneRoster and CSV](docs/admin/import.md) · [Google and Microsoft sign-in](docs/admin/staff-sign-in.md) |
| **Legal (EU / Luxembourg)** | [Overview](docs/legal/README.md) · [Privacy notice](docs/legal/privacy-notice.md) ([FR](docs/legal/privacy-notice.fr.md), [DE](docs/legal/privacy-notice.de.md), [LB](docs/legal/privacy-notice.lb.md)) · [Record of processing](docs/legal/record-of-processing.md) · [DPIA](docs/legal/dpia.md) · [Article 28 agreement](docs/legal/processor-agreement.md) · [Retention](docs/legal/retention.md) · [Breach procedure](docs/legal/breach-procedure.md) · [Image consent](docs/legal/image-consent.md) |
| **Security** | [Threat model](docs/security/threat-model.md) · [Hardening](docs/security/hardening.md) |
| **Developers** | [Architecture](docs/developers/architecture.md) · [Practice apps](docs/developers/practice-apps.md) · [API](docs/developers/api.md) · [Making changes and releases](docs/developers/releasing.md) · [Translating](docs/developers/translating.md) · [Android app](docs/developers/android-app.md) · [iPhone app](docs/developers/ios-app.md) · [Google Play](docs/developers/google-play.md) |

## Status and known limitations

Version 0.3.0 is an early release. It is tested by an automated suite (`npm test`) and by browser walk-throughs, but has not yet been used in a real school. Before going live, please note:

- **Luxembourgish, French and German texts** were written carefully but need review by native speakers, especially Luxembourgish (including the numbers in words in Number Nest).
- **The iOS app** (`ios/`) has not yet been compiled or tried on an iPhone; the first GitHub build will show any mistakes.
- **iSAMS, OneRoster, Google and Microsoft sign-in** follow the published specifications and pass tests with sample data, but have not been tried against live school systems yet.
- **Uploaded files are not encrypted at rest** by the app. Use full-disk encryption (LUKS, BitLocker, encrypted NAS volume) on the server.
- **Built-in backups cover the database only.** Back up the `files` folder too, for example with restic — see [backups](docs/install/backups.md).
- **No independent security audit yet.** One is welcome.

See [CHANGELOG.md](CHANGELOG.md) and [ROADMAP.md](ROADMAP.md).

## Contributing

Ideas, translations, bug reports and code are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Project decisions are explained in [GOVERNANCE.md](GOVERNANCE.md).

**Never put pupil data in an issue, screenshot or pull request.** Use the demo.

## Thanks

Version 1.12.0 takes design and accessibility ideas – the teacher's **Today** page, the phone bottom bar, dark mode, the built-in accessibility check, picture descriptions and transcripts, and our writing style – from **[Trellis](https://github.com/Pen-Tester-ORG/SafeTrellis) by Aleksandar Gjorgjiev**, rewritten for Dyson Nestbox. See [all credits](docs/credits.md).

## Licence

Copyright © 2026 the Dyson Nestbox contributors.

Licensed under the [European Union Public Licence v. 1.2](LICENSE) (EUPL-1.2). You may use, change and share it, including for a hosted service; if you distribute a changed version, or offer it to others as a service, you must share your changes under the EUPL or a compatible licence.

“Dyson Nestbox” is used here as the project name; see [NOTICE](NOTICE).
