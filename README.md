<p align="center"><img src="web/icons/logo.svg" width="120" alt="Dyson-Nestbox logo: a hen on a nest"></p>

<h1 align="center">Dyson-Nestbox</h1>

<p align="center"><b>A safe, private nest for pupils’ learning.</b><br>
Pupil portfolios, tasks, practice apps, quizzes, safe videos, parent messages, a calendar and parents' evenings with video calls — self-hosted, free and open source.</p>

<p align="center">
<a href="README.md">English</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.lb.md">Lëtzebuergesch</a>
</p>

<p align="center"><a href="https://scorecard.dev/viewer/?uri=github.com/ndovu09/dyson-nestbox"><img src="https://api.scorecard.dev/projects/github.com/ndovu09/dyson-nestbox/badge" alt="OpenSSF Scorecard"></a> <a href="https://www.bestpractices.dev/projects/18089"><img src="https://www.bestpractices.dev/projects/18089/badge" alt="OpenSSF Best Practices"></a> <a href="https://www.bestpractices.dev/projects/18089/baseline-1"><img src="https://www.bestpractices.dev/projects/18089/baseline" alt="OpenSSF Baseline"></a> <a href="https://api.reuse.software/info/github.com/ndovu09/dyson-nestbox"><img src="https://api.reuse.software/badge/github.com/ndovu09/dyson-nestbox" alt="REUSE compliant (copyright and licence of every file)"></a> <a href="docs/standard-for-public-code.md"><img src="docs/badges/standard-for-public-code-commitment.svg" alt="Standard for Public Code: commitment (our own assessment)"></a> <a href="https://roost.dyson-nestbox.fr/r/codeberg.org/ndovu09/dyson-nestbox"><img src="https://roost.dyson-nestbox.fr/badge/codeberg.org/ndovu09/dyson-nestbox.svg" alt="Dyson-Roost badge (the project’s own checker; open it to verify the result)"></a></p>

---

Dyson-Nestbox is a free alternative to commercial class-portfolio apps, built for primary schools in Luxembourg and the rest of the EU. A school can run it on its own server, a Raspberry Pi or a small EU-hosted VPS. Pupil data stays with the school.

- **No outside libraries.** The whole app is plain Node.js (24; 22.13 and newer also works) and browser JavaScript, so there is no supply chain to audit and nothing to `npm install`.
- **No tracking.** No adverts, analytics, third-party fonts, scripts or CDNs. Only the cookie that keeps you signed in (and one for the demo, if you try it).
- **Data minimisation by design.** No dates of birth, addresses, phone numbers, gender, nationality or profile photos. Every item has a deletion date.
- **Six languages.** English, Français, Deutsch and Lëtzebuergesch everywhere – tasks, practice apps, curriculum and guides. Português and Italiano too for the interface, emails, parent guides, the letter to parents and the Hatch pack, because many families in Luxembourg speak them at home.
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
| **Pupils** | Sign in by scanning the class QR code, tapping their name and three pictures (or a 4-number PIN). Add work as a photo, drawing, voice recording, video, writing or file. See tasks with spoken instructions and “read it to me”. Take quizzes. Watch teacher-chosen videos that stop at the end — no suggestions, no autoplay. Work saved offline is sent when the connection returns. Look back at their own **proud eggs**, say what they can do (**“I can…”**) and see their **next steps**. **Weekly spelling** with four games and a test, **times tables** with seven games, a personal rank and a map of the facts they know, **touch-typing** practice (Dyson-Fereday Typing) and **Luxembourgish** games (*Moien, Hong!*), French words (*Bonjour, Pip !*), charts and branching databases (*Dyson-Mills Data*) and **maths you can touch** (*Number Nest*: base-ten blocks, ten frames, number lines, bar models, fractions, euro coins, a clock and one-minute number-fact challenges) and **vocabulary** games with their teacher's word lists, with progress saved to their account. |
| **Teachers** | Set tasks with instructions in up to four languages, a voice note, a picture and an allowed link. Approve work before families see it, give feedback with comments, voice notes and stickers, or send work back to improve. Build quizzes (one answer, several answers, true/false, typed answer, put in order, match pairs, spoken answer) with server-side marking. Set **weekly spelling lists** with their own voice recordings and see results and the hardest words. Set **times tables** to practise and see a class heat map of tricky facts (no leaderboards). Link tasks to **curriculum standards** (Luxembourg *plan d'études*, National Curriculum in England, CSTA; import ISTE or your own), mark pupils on a 4-step scale, and use the **mark book** and **report notes** — with typing, Luxembourgish, times tables, spelling and quiz results — when writing reports. **Export** assessment for iSAMS (Excel, one row per pupil with School ID) with filters for classes, subjects, tasks and pupils, keep tasks and quizzes in a shared **library** for next year, and install **updates** from the admin page. Follow pupils' progress in the practice apps. Print class QR posters and sign-in cards. A **Today** page with what needs attention, a **comment bank** and one-tap stickers, **worksheets**, a **class story** and **class wall**, a **printable journal** of a child's work, and a **classroom toolkit** (timers, groups, maths and data tools for the board). Message parents (with **urgent** messages), post class news, add **calendar** events with replies and volunteer sign-ups, offer **parent meeting** times – in person or by **video call** with up to 4 people (both parents and invited colleagues) – and write **private notes** and an optional **summary for the family** (meetings are never recorded). |
| **Parents** | See only their own child’s approved work and feedback. Add learning from home (the teacher sees it first). Message their child’s teachers. Get emails in their own language — straight away, once a day or once a week — that never contain pupil work, only a link. Download the end-of-year **Hatch pack**. Book **parent meetings and parents' evenings** (all teachers in one go, never two at the same time, in person or by **video call in the browser**, with a waiting list and a confirmation email with a calendar file), and read the teacher's **summary** afterwards. Reply to **calendar** events and subscribe to them on their phone. Send **hearts** and comments on their child's work (approved by the teacher). Get **notifications** on their phone or in the browser (empty pushes: the content never passes through Apple or Google). |
| **School admins** | Add staff (class teacher, specialist teacher, support staff, admin) with access to chosen classes or all classes, pupils and parents. Import from CSV, **iSAMS** or **OneRoster**. Set the year-end date, download window, quiet hours, approval rules, retention periods and allowed websites. Record **parents' choices** (online or from paper forms). Plan a **parents' evening** for the whole school. Activity log, deletion log, concern reports for the safeguarding lead, **🐞 problem reports**, access-request export, a **Health** page, encrypted files and nightly encrypted backups with a **restore test**, and a built-in **accessibility check**. Two-step sign-in is required for admins. |
| **School library** | Librarians lend and take back printed books at a library desk with a USB barcode scanner or the camera. Scanning the ISBN fills in the title, author and cover; books that are in no catalogue are typed in. Library cards and barcode labels to print. Pupils see their books and write reviews, which the librarian approves first; families see which books each child has at home and has read before. Import and export of the whole library as CSV, Excel, MARC 21 or MARCXML (for example from Reading Cloud). |
| **Rooms and equipment** | Staff book rooms and equipment (with a photo, a description or just a name) by period, once or every week; clashes suggest a free room of the same type; approvals, limits and closed days. A **usage map** shows room managers the busiest rooms, days and periods and how often staff were turned away. Children and families never see it. |
| **Safe videos** | YouTube and Vimeo links checked by the server, shown to children as a picture until they press play, then only the chosen part in the privacy-enhanced player, with the teacher's questions at the end – and only after a member of staff has ticked that they watched it all. Files on the school's server work the same way, with nothing from outside. |
| **Clubs, plans, praise, training** | Clubs with places, a waiting list and registers (families told at once if their child is absent). Encrypted individual learning plans shared with families on purpose. Praise in the school's own words – no points or league tables – and seating plans. Fault reports that take broken rooms and equipment out of booking. A record of staff training and policies with reminders. |
| **Server operators** | One school per server, or many schools on one server (`MULTI_SCHOOL=true`). Docker, systemd, Raspberry Pi, Synology, YunoHost guides. |

Also included: your school’s own **logo and colours** (with automatic readable text), **styles** the school can offer (Calm, Compact, Playful, Notebook, Clear and Night, besides Classic), a **Help** link to the guides, an installable **PWA** (works on Chromebooks, iPads, Android and desktop), Google Workspace and Microsoft 365 sign-in for staff (restricted to the school’s domain or tenant), email sign-in links, accessibility options (easier-to-read and dyslexia fonts, larger text, higher contrast, less movement, read-aloud), **dark mode** for staff and families, and a public **“What Dyson-Nestbox stores”** page generated from the code itself.

**Android app:** families and staff can install the official app from the **📱 Android app** page of any installation – with automatic updates through [Obtainium](https://github.com/ImranR98/Obtainium) or as an APK from the [Codeberg releases](https://codeberg.org/ndovu09/dyson-nestbox/releases?q=Android+app). Phone notifications, the phone's calendar, printing, and (app 1.3.0) **📷 Capture now, add later**: photos and sound recorded with no connection, sent to the school when back online. No Google services; see [the Android app docs](docs/developers/android-app.md).

**iPhone and iPad:** add Dyson-Nestbox to the Home Screen from Safari and turn on notifications in Settings (Web Push, iOS 16.4+). A native iOS app (six languages, with the same capture screen) is in `ios/` and builds on GitHub without a Mac – see [the iPhone app docs](docs/developers/ios-app.md).

## Try the demo

Every installation includes a demo, unless `DEMO_ENABLED=false`. On the sign-in page, choose **Teacher**, **Parent**, **Pupil** or **Admin**. Each visitor gets their own demo school in memory. Nothing is written to the database or disk, and it disappears after 30 minutes of inactivity.

In the demo, the pupil pictures are 🐔 🐮 🐶.

## Install

You need a computer that stays on (a school server, an old PC, a Raspberry Pi 4/5, a NAS or a VPS) and, for use outside school, a domain name.

**New server? Follow the [complete installation guide](docs/install/complete-guide.md)** – one page from an empty Debian/Ubuntu server to a school ready for its first class: system, signed release, settings, HTTPS, email (with SPF/DKIM/DMARC), video meetings, legal notice, updates, off-site backups, the school's own set-up and a final checklist. The short versions below are for people who know their way around.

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
# Node.js 24 (or 22.13 and newer), and ffmpeg and a font for videos and their titles
sudo apt install ffmpeg fonts-dejavu-core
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
- [Uninstalling](docs/install/uninstall.md) – removing everything, after giving families their children's work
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
            Hatch pack: a ZIP that opens offline in any browser, in 6 languages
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
- Uploaded files and Hatch packs are **encrypted at rest** (AES-256-GCM); nightly encrypted backups of the database **and** files, with a one-click restore test.
- Video calls go straight between the devices (WebRTC, encrypted); the server only passes on set-up messages, kept in memory. Nothing is recorded.
- Photos have EXIF/location removed; videos and audio are re-encoded without metadata; file types are checked by content, not name; optional ClamAV scanning.
- Class QR codes contain no names and can be limited to the school network; they can be renewed at any time.
- Integration secrets (iSAMS keys etc.) and backups are encrypted with AES-256-GCM.
- Admin reading of message threads is logged; parents are told who runs the service.

See [SECURITY.md](SECURITY.md) to report a vulnerability, and [docs/security/](docs/security/) for the threat model and hardening guide.

## Documentation

| | |
|---|---|
| **Using it** | [Printable guides (PDF)](docs/guides/printable.md) · [Admin guide](docs/guides/admin.md) · [Teacher guide](docs/guides/teacher.md) · [School library](docs/guides/library.md) · [Parent guide](docs/guides/parent.md) ([FR](docs/guides/parent.fr.md), [DE](docs/guides/parent.de.md), [LB](docs/guides/parent.lb.md), [PT](docs/guides/parent.pt.md), [IT](docs/guides/parent.it.md)) · [Pupil quick card](docs/guides/pupil.md) |
| **Integrations** | [iSAMS](docs/admin/isams.md) · [OneRoster and CSV](docs/admin/import.md) · [Google and Microsoft sign-in](docs/admin/staff-sign-in.md) |
| **Legal (EU / Luxembourg)** | [Overview](docs/legal/README.md) · [Privacy notice](docs/legal/privacy-notice.md) ([FR](docs/legal/privacy-notice.fr.md), [DE](docs/legal/privacy-notice.de.md), [LB](docs/legal/privacy-notice.lb.md)) · [Record of processing](docs/legal/record-of-processing.md) · [DPIA](docs/legal/dpia.md) · [Article 28 agreement](docs/legal/processor-agreement.md) · [Retention](docs/legal/retention.md) · [Breach procedure](docs/legal/breach-procedure.md) · [Image consent](docs/legal/image-consent.md) |
| **Security** | [Threat model](docs/security/threat-model.md) · [Hardening](docs/security/hardening.md) · [Assurance case](docs/security/assurance-case.md) · [Fuzzing](docs/security/fuzzing.md) · [Security reviews](docs/security/reviews.md) |
| **Developers** | [Architecture](docs/developers/architecture.md) · [Practice apps](docs/developers/practice-apps.md) · [API](docs/developers/api.md) · [Making changes and releases](docs/developers/releasing.md) · [Working together](docs/developers/working-together.md) · [Reviewing a pull request](docs/developers/code-review.md) · [Debugging](docs/developers/debugging.md) · [Translating](docs/developers/translating.md) · [Android app](docs/developers/android-app.md) · [iPhone app](docs/developers/ios-app.md) · [Google Play](docs/developers/google-play.md) |

## Status and known limitations

The current version (see the [changelog](CHANGELOG.md)) is tested by an automated suite of end-to-end tests (`npm test`, run on every change) and by browser walk-throughs, and runs on a live test server, but has not yet been used with real pupils. Before going live, please note:

- **Translations** were written carefully but need review by native speakers – Luxembourgish above all (including the numbers in words in Number Nest), and French, German, Portuguese and Italian.
- **The phone apps:** Android app 1.3.0 and the iPhone app (`ios/`) have not been compiled yet, so their first builds may need small fixes; earlier Android versions were tried on one phone only.
- **Video calls** need your own STUN/TURN server (`deploy/setup-turn.sh`) and have so far been tested in browsers on one network. Calls are limited to 4 people, because each device sends its picture to each of the others.
- **iSAMS, OneRoster, Google and Microsoft sign-in** follow the published specifications and pass tests with sample data, but have not been tried against live school systems yet. Since 1.25.0 the iSAMS Batch API connection uses the key's client secret, which iSAMS requires since 2 November 2026; it has not been tried with a live iSAMS yet – CSV import still works ([iSAMS guide](docs/admin/isams.md)).
- **The school library** imports from other library systems by CSV, Excel and MARC; exports from Reading Cloud and similar systems differ, so check the column guess before importing.
- **No independent security audit yet**, and keyboard and screen-reader testing by people who use them is still to do. Review packs for a DPO, translators, accessibility and security are in [docs/review](docs/review/).

See [CHANGELOG.md](CHANGELOG.md) and [ROADMAP.md](ROADMAP.md).

## Contributing

Ideas, translations, bug reports and code are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Project decisions are explained in [GOVERNANCE.md](GOVERNANCE.md). Questions, ideas and bug reports go to the [issue tracker on Codeberg](https://codeberg.org/ndovu09/dyson-nestbox/issues); changes that are proposed or merged are in the [pull requests](https://codeberg.org/ndovu09/dyson-nestbox/pulls). Security problems are reported privately: see [SECURITY.md](SECURITY.md).

**Never put pupil data in an issue, screenshot or pull request.** Use the demo.

## Thanks

**Number Nest** takes ideas from **MathsBot** (Jonathan Hall) and **White Rose Maths**, and the parents' evening booking from commercial parents' evening systems – written from scratch, nothing copied. Version 1.12.0 takes design and accessibility ideas – the teacher's **Today** page, the phone bottom bar, dark mode, the built-in accessibility check, picture descriptions and transcripts, and our writing style – from **Trellis by Aleksandar Gjorgjiev**, rewritten for Dyson-Nestbox. See [all credits](docs/credits.md).

## Licence

Copyright © 2026 the Dyson-Nestbox contributors.

Licensed under the [European Union Public Licence v. 1.2](LICENSE) (EUPL-1.2). You may use, change and share it, including for a hosted service; if you distribute a changed version, or offer it to others as a service, you must share your changes under the EUPL or a compatible licence.

One exception: the built-in book *Captain Sharko's Motley Flock* (`web/books/captain-sharko/`) is © James Dyson, all rights reserved – its pictures since 1.48.0 and its text since 1.49.0. The pictures are made from the drawings of Henry Dyson-Fereday. The book may be distributed unchanged with Dyson-Nestbox and read in it, nothing more ([licence text](LICENSES/LicenseRef-CaptainSharko.txt), [credits](docs/credits.md)). The versions of the text in 1.19.0 to 1.48.0 were published under the EUPL-1.2 and stay under it.

“Dyson-Nestbox” is used here as the project name; see [NOTICE](NOTICE).
