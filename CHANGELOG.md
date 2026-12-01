# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/) and versions follow [Semantic Versioning](https://semver.org/).

## [0.5.0] – 2026-12-01

### Added
- **Curriculum standards**: link standards to tasks from three built-in frameworks — Luxembourg *plan d'études* (Luxembourgish descriptors), National Curriculum in England (computing KS1–2, times-table facts Y2–4, languages KS2) and CSTA K–12 CS Standards levels 1A–1B — written as short summaries in EN/FR/DE/LB. Admins switch frameworks on or off and import others as CSV (for example ISTE under the school's own licence, the full plan d'études, or the school's own goals).
- **Marking grid** per task with a 4-step scale (Not yet, Working towards, Met, Exceeding), saved instantly, with "Empty → Met" for a whole column.
- **Mark book** tab: marks by task and standard, plus quizzes, spelling, times tables (rank, speed, tables known well), typing and Luxembourgish progress; download as CSV.
- **Report notes** per pupil: standards with latest level and evidence, all practice results, copy as text or print.
- Hatch pack includes the pupil's learning goals; transparency page lists the new data.
- Docs: [curriculum guide](docs/guides/curriculum.md). Demo: standards on two tasks, with marks and practice progress.

### Data protection
- New data: teachers' marks against curriculum standards (level, task, date). Not shown to pupils or parents in the app; included in the Hatch pack; kept and deleted like other pupil work.

## [0.4.0] – 2026-12-01

### Added
- **Times tables**: teachers choose tables 1–12 (optionally with division, up to × 10 or × 12) for the whole class or chosen pupils. Pupils practise with seven games — Speedy sprint, Hen race, Fill the nest, Matching pairs, Missing number, True or false?, Times check — on a big number pad or keyboard, and can practise any table on their own. Answers are checked on the server. Pupils earn a personal rank from their best speed (Egg to Golden hen) and see a times map of the facts they know. No class leaderboards. Teachers see results per pupil, a class heat map and the trickiest facts; parents see the tables and their child's rank. A summary goes into the Hatch pack. Optional sound, reduced-motion support.
- Demo: a “2, 5 and 10 times tables” set with a few games played.

### Data protection
- New data: times tables results — for each question only the fact, right or wrong, and time taken (typed answers are not kept). Kept and deleted like other pupil work.

## [0.3.0] – 2026-12-01

### Added
- **Weekly spelling**: teachers create lists (up to 30 words, optional example sentences, their own voice recording per word, language, capitals rule, whole class or chosen pupils). Pupils practise with four games — Look, cover, write, check; Listen and spell; Unscramble; Missing letters — and take a test marked on the server (accents always count; spell-check and autocorrect off). Teachers see games played, best and latest tests with answers, and the class's hardest words. Parents see the words to practise at home. Results go into the Hatch pack.
- **Practice apps** framework: static apps in `APPS_DIR` (default `web/apps`) described by `app.json`, opened inside Nestbox, saving progress to the pupil's account through `/js/nestbox-bridge.js`; teacher **🎮 Practice** tab; app storage cleared from shared tablets on “I’m finished”; per-app media allowance.
- Bundled apps: **Dyson-Fereday Typing** v6.1 and **Moien, Hong!** (Luxembourgish), connected with minimal changes (no Google Fonts or outside logo; lod.lu audio allowed for the Luxembourgish app only and shown on the transparency page).
- Demo: an English and a Luxembourgish spelling list.
- Docs: [practice apps](docs/developers/practice-apps.md); spelling in the teacher and parent guides; legal templates updated (spelling and practice data, lod.lu).

### Fixed
- Static file server: a path could reach a sibling folder whose name started with the same letters as the web folder; malformed URLs no longer cause an error.
- Unused teacher recordings and pictures (tasks, spelling) are now deleted after 2 days.

### Data protection
- New data: spelling attempts and practice-app progress, kept and deleted like other pupil work. Pupils' devices contact lod.lu when the Luxembourgish app plays audio (IP address only).

## [0.2.0] – 2026-12-01

### Added
- **Logo and colours** (School settings): upload a school logo (shown in the top bar and on the sign-in page) and choose a colour scheme — six presets or your own main, background and highlight colours, with a live preview. Text colours are chosen automatically for WCAG AA contrast; unreadable backgrounds are refused. Logos are redrawn as PNG in the browser and stripped of metadata on the server.
- **Help link** in the footer, opening the guide for the person’s role (parents in their language) in the project documentation. Set with `DOCS_URL` or `homepage` in package.json.
- **Automatic database migrations** for new columns, so updates never need manual SQL.
- `deploy/update.sh`: one-command updates that back up, install the newest release, restart, check, and roll back if the new version fails to start.
- Docs: [making changes and releases](docs/developers/releasing.md); updating via git from Codeberg.

### Changed
- Install commands and links now point to Codeberg.
- The version number shown at `/api/health` comes from package.json.

### Data protection
- No new personal data. The logo is public by design; admins are warned not to use photos of children.

## [0.1.0] – 2026-11-30

First complete release.

### Added
- **Pupils:** class QR code sign-in with name + 3 pictures or a 4-number PIN (or no password for school devices); personal home QR code; tasks with multilingual and spoken instructions and “read it to me”; add work as photo, drawing, voice, video, writing or file; offline drafts sent when back online; quizzes; safe video player with no suggestions and an end screen; personal-information warnings when typing phone numbers, emails or addresses.
- **Teachers:** classes, tasks (instructions in EN/FR/DE/LB, voice note, image, allowed link, due date, chosen pupils), approval queue, feedback with comments, voice and stickers, send back to improve, staff-only notes, quizzes with seven question types and server-side marking, results, class videos, class QR posters and sign-in cards, class news, messages with parents, concern reports.
- **Parents:** child feed of approved work, learning from home, messages to their child’s staff, email notifications in their language (instant/daily/weekly), Hatch pack downloads.
- **Admins:** people and classes, roles (admin, class teacher, specialist teacher, support staff, parent, pupil) with access to selected or all classes, invitations, CSV import with preview, iSAMS Batch API and OneRoster 1.1 connectors with preview and nightly sync (with a safety stop), school settings, activity log, deletion log, concerns, access-request export, year-end run, encrypted database backups, enforced two-step sign-in.
- **Platform:** optional multi-school mode with a platform owner account.
- **Sign-in:** passwords, email sign-in links, TOTP two-step sign-in, Google Workspace and Microsoft Entra ID (OpenID Connect with PKCE) for staff, restricted to the school’s domain or tenant.
- **Data lifecycle:** Hatch packs (offline HTML viewer in four languages + media + data.json), private expiring links with download limits and reminders, automatic deletion, retention rules for messages, audit and leavers, per-visitor in-memory demo that stores nothing.
- **Transparency:** “What Dyson Nestbox stores” page generated from the code, `/.well-known/dyson-nestbox.json`, `/.well-known/security.txt`.
- **Security:** CSP without inline scripts, CSRF header check, rate limiting and lock-outs (including a daily cap on wrong picture/PIN tries per pupil), EXIF/PNG metadata stripping, content-based file type checks, ffmpeg re-encoding, optional ClamAV, AES-256-GCM for stored secrets and backups, network restriction for class codes.
- **PWA:** installable app with an offline shell; API responses and files are never cached.
- Interface and emails in English, French, German and Luxembourgish.
- Docker, Compose with Caddy, systemd unit, documentation and legal templates.
- 23 automated tests (27 in 0.2.0) covering sign-in, access control, uploads, year end and deletion, imports, OIDC token checks, SMTP and backups.

### Known limitations
- French, German and especially Luxembourgish texts need review by native speakers.
- iSAMS, OneRoster, Google and Microsoft integrations are tested against sample data and the published specifications only.
- Uploaded files are not encrypted at rest by the app; use disk encryption.
- Built-in backups cover the database; back up the `files` folder separately.
- No independent security audit yet.
- The LICENSE file contains the EUPL notice; the full official text must be added before the first public release.
