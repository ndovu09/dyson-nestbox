# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/) and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.50.0] – 2027-01-02

**Ideas and feedback can be saved on the project's own server, and read by the weekly review.** Nothing changes for a school's own server. One new table, empty at first; no new app version.

### Added
- **💡 Ideas and feedback as a saved form – only on a server that asks for it.** Until now the form opened the person's own email program, and nothing was kept. On a server with the new setting `FEEDBACK_EXPORT_TOKEN` (meant for the project's own site, dyson-nestbox.fr; a school leaves it empty) the form has a **Send** button and the message is saved on that server.
- **What is saved:** the words, what they are about, the sender's role (for example *teacher*), the language, the page as a pattern without numbers, and the version. **No name, no email address, no school, no account** – so a message cannot be answered or found again. Never offered to pupils. Five a day for one person. Deleted after 12 months.
- **Said before anything is sent:** the form lists what is saved and who reads it, including that an AI assistant (Claude, by Anthropic) reads the new messages once a week and sorts them into a list for the developer, who decides what is done. The same is on **What Dyson-Nestbox stores** on such a server.
- **Reading them:** `GET /api/ideas/export` with the token in the header `X-Nestbox-Feedback-Token`. The token only reads; it is never accepted in the address or as a sign-in. On the server: `deploy/nestbox-cli.sh ideas` lists them and `ideas delete N` deletes one.
- **For the weekly review:** `deploy/github/nestbox-feedback.yml`, a job for a **private** GitHub repository that fetches the ideas with the token (held only as a GitHub secret) and prints them to its log. How to set it up: [Ideas and feedback](docs/developers/feedback.md).

### Changed
- Documents: transparency, configuration, retention (365 days), the impact assessment (risk 48: a message that names a person is read outside the school) and the API list.

## [1.49.1] – 2026-12-29

**A stored file cut short at one particular place was not noticed** – found by the nightly fuzz run of 28 December. No database change, no new app version; files already stored are read exactly as before.

### Security
- **Encrypted files (uploads, Hatch packs, backups' copies): a cut 1 to 16 bytes into a 64 KiB chunk went unnoticed.** Stored files are encrypted in chunks, each with its own check, and the last chunk is marked as the last so that a shortened file is refused. If a file was cut so that only 1 to 16 bytes of a chunk were left, those bytes were too few to hold that chunk's check, the length was worked out as ending in the chunk before, and reading the whole file returned the first part without an error. `openStored()` now refuses such a file (`damaged_file`), whatever part is asked for. Reach: someone, or a fault, that can write in the server's data folder could shorten a stored file at one of those places (16 in every 65,552 bytes) without the server noticing – a shortened photo, document or video, and a backup check that passed. Nothing could be read, changed or added that way: every byte that was returned was still checked. Severity: low.
- A new test cuts files of five sizes at every byte around each chunk's start and end; the fuzz test that found it (seed 1161578101) passes again.

## [1.49.0] – 2026-12-29

**Fixes from the weekly review of 28 December 2026.** A test that depended on the calendar, and the rights in the built-in book. No database change, no new app version.

### Fixed
- **A test failed from 26 December 2026 on** and would have stopped the next release from being tagged: "weekly spelling" made a list with a test on 4 December 2026, and pupils see a list only until three weeks after its test. The test now makes its dates from today. The whole suite was then run as if on 31 December 2026, 20 January, 29 March and 15 July 2027 and 29 February 2028: nothing else depends on the date (three backup tests fail under a shifted clock only because the files they write carry the real time).
- **Legal notice, a host without a phone number:** some hosting companies give no phone number in their own legal notice. `LEGAL_HOST_PHONE` (and a school's own host under Admin → School settings → Legal notice) may now hold what the host does give – for example its registration number and contact page – and the ☎ sign is shown only before something that reads as a phone number. See [Legal notice and contacts](docs/install/complete-guide.md).
- **Release guide:** a tag pushed by mistake is deleted from the laptop (not from the server's copy), and the guide now says how to check the GitHub mirror and what to do if the tag is still there.

### Changed
- **Captain Sharko's Motley Flock – the story's text is now all rights reserved, like its pictures** (book version 4). One licence text for the whole folder, `LICENSES/LicenseRef-CaptainSharko.txt`, replaces `LicenseRef-CaptainSharko-Pictures.txt`: the book may be distributed unchanged with Dyson-Nestbox and read, read aloud and used in lessons by a school that uses it; nothing more. **The versions of the text published in 1.19.0 to 1.48.0 were shared under the EUPL-1.2 and stay under it** – a licence that has been given is not withdrawn; the change applies to the text from this release on.
- **The drawings' author is named.** Henry Dyson-Fereday is named as the author of the drawings and sketches the pictures are made from (licence text, `REUSE.toml`, credits, the book's last page), and the notice claims rights "to the extent that the law protects them": parts of a picture made by a machine without a person's creative choices may not be protected in every country.
- **The book's last page** says that the story is also published as a printed book – as plain words, with no link and no shop name in the pupils' reader.
- **`publiccode.yml`:** the licence is now `EUPL-1.2 AND LicenseRef-CaptainSharko`, as the README and `REUSE.toml` already said.

## [1.48.0] – 2026-12-23

**Captain Sharko's Motley Flock, as in the printed book.** The built-in book gets the revised text and the new pictures. No database change (schools' copies of the book update themselves; classes and pupils' places are kept), no new app version.

### Changed
- **The built-in book** (`web/books/captain-sharko/`, version 3): the revised story (31 pages: a cover, 28 story pages, the real flock, and "About this book"), with the watercolour pictures of the printed book, cut from its pages without their text boxes and saved small (WebP, 2.3 MB together, none over 150 KB) for slow lines. Every picture has a description. The pictures were generated by AI (Claude and Gemini) from the drawings and sketches of Henry Dyson-Fereday, and the book says so.
- **Licence of those pictures:** © James Dyson, all rights reserved – they may be distributed unchanged with Dyson-Nestbox and read in it, and are **not** under the EUPL-1.2 (`LICENSES/LicenseRef-CaptainSharko-Pictures.txt`, `REUSE.toml`, README, credits). The story's text stays under the EUPL-1.2. The old pictures, drawn in code, and `tools/books/draw_sharko.py` are removed.
- **Admin → Updates:** asking for the version that is already installed (a second press of **Install**, or an update over SSH at the same moment) now shows "This version is already installed" instead of "The server refused this update".

### Fixed
- The "Set a new task" link in an empty list on the teacher's home page was 20 px high; links in such notes are now at least 24 px high to tap.

## [1.47.0] – 2026-12-21

**Fixes from the weekly review of 21 December 2026** – all of its findings were Low. No database change, no new app version.

### Security
- **The updater installs only a Dyson-Nestbox release, and never an older one by accident.** A signed Dyson-Roost tag (`v0.4.1`) had been pushed to this repository by mistake on 20 December; it pointed at the 1.45.0 code, and `update.sh v0.4.1` would have installed it. `deploy/update.sh` now refuses a tag whose `package.json` version is not the tag's name, and a tag that is not newer than the running version unless `--downgrade` is given (`deploy/check-release.sh`). `scripts/tag-release.sh` refuses to run outside a Dyson-Nestbox copy, and the GitHub release workflow fails on a tag that is not a Dyson-Nestbox release. The stray tag is deleted by hand (see `docs/developers/releasing.md`); it was never a release, so no published release moves.
- **A wrong password no longer locks an account for everyone.** Five wrong passwords from one network address make that address wait 15 minutes for that account; the account as a whole locks only after 20 wrong passwords in a row from anywhere. Before, anyone who knew a sign-in name could keep its owner locked out. An admin's **Unlock** and a new password end the waiting too.
- **Sign-in names for parents without e-mail end in three random characters** (`awa.jallow.k7m`), so they cannot be guessed from the parent's name. Names given before 1.47.0 stay as they are.
- Dependabot's updates applied: the Node.js 24 Alpine base image (new digest) and the CodeQL action 4.39.7.

### Changed
- **Risk assessments: "Responsible member of staff" is no longer filled in with the author's name.** The box is shown to anyone who scans the label when the school allows reading without signing in; it now starts empty, suggests a role ("e.g. Head of Science") and says that it can be public. Assessments already written keep what they say: check the ones on public labels.
- **The Gambia: no single emergency number.** "Report a concern" showed "call 117", which is the police. It now gives police 117, ambulance 116 and fire 118, and says that these numbers do not work everywhere and that the school can give the number of the nearest police station and health centre. Have a Gambian partner confirm the country profile before a pilot.
- The books of the starter pack are unpacked off the main thread when a book is imported, so other requests are not held up.
- ROADMAP: the Best Practices goal is now the gold badge and OpenSSF Baseline level 3 (silver was reached on 13 December, Baseline levels 1 and 2 on 20 December).
- **Note on tags:** 1.35.1, 1.35.3, 1.36.0, 1.37.1 and 1.39.0 have no tag of their own; they shipped inside the signed tags v1.35.2, v1.35.4, v1.37.0, v1.38.0 and v1.40.0. Published tags are not moved.

## [1.46.0] – 2026-12-20

**Security policies, a VEX document, SBOMs, and dependency and code-scan checks that block a pull request** – the OpenSSF Baseline Level 3 requirements, apart from a second reviewer (which needs a second maintainer). Nothing changes for schools: no database change, no new app version.

### Added
- **`docs/security/policies.md`**: how the project stores, accesses and rotates its secrets and what happens when one may be exposed; the allowed licences for dependencies; thresholds and deadlines for dependency findings (malicious and HIGH/CRITICAL block, MEDIUM within 30 days, LOW within 90) and for code-scan findings; how a finding may be dismissed.
- **`scripts/check-dependencies.mjs`**: no server dependencies; the fuzzer's npm packages only from the npm registry, with sha512 hashes and allowed licences; the Android libraries' licences reviewed; and every package and version asked about at OSV (osv.dev, which includes the OpenSSF malicious-packages list). Runs on every pull request on Codeberg, weekly, and before every release.
- **`.forgejo/workflows/security.yml`** on Codeberg: the dependency check, and Semgrep with the mirror's rules – a pull request fails on new findings of severity ERROR or WARNING. Require both in the rule for `main` once they have passed once (`docs/developers/working-together.md`).
- **`docs/security/vex.json`** (OpenVEX): where vulnerabilities that do not affect Dyson-Nestbox are recorded; the dependency check reads it. No statements yet.
- **SBOMs** (CycloneDX 1.5, `scripts/sbom.mjs`): `dyson-nestbox-X.Y.Z.cdx.json` with every server release (Codeberg and GitHub, in `SHA256SUMS` and the SLSA provenance), and `dyson-nestbox-app-X.Y.Z.cdx.json` with every Android app release (`android/release.sh`, from Gradle's dependency report; also in the CI build).
- **`scripts/tag-release.sh`** runs the dependency check and checks the GitHub mirror's Trivy and Gitleaks results (and that Semgrep and CodeQL did not fail) on the commit before it signs the tag (`scripts/mirror-checks.mjs`; `--skip-mirror-check` if GitHub is down), and attaches the SBOM.
- `SECURITY.md` says when a version stops getting security fixes; `GOVERNANCE.md` says how a person is reviewed before getting more access; `.gitignore` keeps key files out; `docs/security/baseline.md` has the Level 3 answers.

## [1.45.0] – 2026-12-20

**Updates from the GitHub mirror when Codeberg cannot be reached.** Codeberg stays the project's home. When it does not answer – it is down, or it answers "too many requests" to your server – the Updates page and `deploy/update.sh` take the release tags from the project's GitHub mirror instead. Only releases signed by a trusted key are installed, as before, and never a tag that differs from one the server already has.

### Added
- **`deploy/fetch-releases.sh`**, used by `update.sh` and `web-update.sh`: release tags from the project's repository (origin) and, only if it cannot be reached, from the mirror. A tag from the mirror is only added, never replaces one, and is checked for its signature like any other; if the mirror has a release tag that differs from the server's, it stops and takes nothing. Only `https://` addresses, no password prompts, only `vX.Y.Z` tags. The output says which host was used.
- **`UPDATE_FALLBACK_REPO`**: the mirror. Not set: the GitHub mirror for the official Codeberg project, none for a fork. Empty: Codeberg only.
- **Admin → Updates** asks the mirror when Codeberg cannot be asked, shows its releases with a note saying why and that the signature is checked as always, names the mirror under the list, and shows the mirror's reason too when both fail. The **Last update** card says which host the release came from. 6 new strings in French, German, Luxembourgish, Portuguese and Italian.
- Threat model: a changed or hijacked update mirror. Guide: *When Codeberg cannot be reached* in `docs/install/updating.md`, with the commands for servers still before 1.45.0.

### Fixed
- `update.sh` stopped at *Fetching updates…* when Codeberg could not be reached, because the fetch of `main` failed the script; it now goes on (with the mirror, or with the releases the server already has).
- A release tag moved on the code host was refused by git but not reported: with `--quiet`, git does not print *would clobber*, so the "a release tag was changed" stop never showed and the update went on with the tags already on the server. The tag fetch is no longer quiet, and the stop works (tested).

## [1.44.0] – 2026-12-19

**Content languages per school, and The Gambia's curriculum.** Each school chooses the languages of its own content, including the seven languages of The Gambia's Learning in Language Policy, and Gambian schools get the grades and core subjects of the Ministry of Basic and Secondary Education's Lower Basic Learning Achievement Targets.

### Added
- **Languages of the school's content** (Admin → Settings → School): English, French, German, Luxembourgish, Portuguese, Italian, and Jola, Mandinka, Manjak, Pulaar, Serer, Soninke and Wolof. Teachers write tasks, “I can” lines, spelling lists, reading passages and books in them. The interface stays in its six languages. A school that chooses nothing keeps English, French, German and Luxembourgish, as before.
- **Pupils choose the language of a task** when it has several (“Read in”), and see it in their own language first. A task with instructions only in Mandinka, for example, is no longer shown without its instructions.
- **The Gambia – Lower Basic Learning Achievement Targets (MoBSE)** under School admin → Curriculum: one item per grade and core subject (grades 1–4: English, Mathematics, Integrated Studies; grades 5–6: English, Mathematics, Science, Social and Environmental Studies), taken from the Ministry's LAT handbooks on edugambia.gm. On by default only for schools whose Country is The Gambia.
- **African Storybook books in French (72) and Portuguese (51)** for schools that use those languages: the same stories and pictures, every page with its picture, the translator in the credits.

### Fixed
- **Reading aloud picked a voice by the first two letters of the language**, so a Mandinka (`mnk`) text could have been read with a Mongolian voice, Serer (`srr`) with a Serbian one. The voice now has to be of the same language; otherwise the button says there is no voice.

### Changed
- A framework for one country is off by default elsewhere; an admin can still switch it on.
- The list builder `tools/books/african_storybook_list.py` adds translations whose pages match the English story.

### Not in this release
- **The wording of the LATs.** The handbooks state no licence, so their text is not copied; schools import the targets they use as CSV from their own copy (the guide shows how). Upper Basic and the new competence-based curriculum, which MoBSE has not yet published as final, are not included.
- **Interface in the Gambian languages:** menus and buttons need human translators; the content can already be in those languages.
- **Reading aloud** in the Gambian languages: devices have no voices for them, so teachers record words and instructions.
- **African Storybook books in African languages:** the source has no stories in the Gambian languages. Fulfulde stories are not offered as Pulaar.
- Arabic (for madrassas) is not offered yet: it needs right-to-left pages.

### Tests
- `tests/content-langs.test.js` (new, 4 tests): the list of languages and what is stored; The Gambia's framework; translations of the African Storybook list; and a school choosing its languages – tasks (a dropped language is kept on an existing task), spelling lists, reading passages, books, the framework on for a Gambian school, French stories only once the school uses French, and a French story brought in with the English pictures.

### Documentation
- Guides in four languages: curriculum (The Gambia), admin and teacher (content languages), African Storybook (French and Portuguese); `docs/developers/api.md`.

## [1.43.0] – 2026-12-19

**African Storybook books in English, for every school.** 227 picture books written and illustrated in Africa, from the African Storybook (an initiative of Saide), free to use in every country under CC BY 4.0. Guide: `docs/guides/african-storybook.md` (English, French, German, Luxembourgish).

### Added
- **📚 Books → 🌍 African Storybook**, for every school whatever its Country setting. Stories are grouped by the African Storybook's reading levels (1 First words, 2 First sentences, 3 First paragraphs, 4 Longer paragraphs), estimated from the words per page, with a search by title, writer or illustrator.
- **＋ Add to our books** fetches the story and its pictures and leaves the book **🔎 To check**, like books from the starter list. Then publish it and give it to a class.
- **A picture on every page.** Only stories whose pictures go on the right pages are listed: the image bank has the cover and one picture per page, and often a repeated back cover, which is dropped. 89 stories whose pictures could not be matched for certain are left out. If any picture cannot be fetched or stored, nothing is added.
- **Credits on the last page:** writer, illustrator, translator or adapter, the African Storybook and Saide, the licence with its address, the source and the change made (lines joined again).
- African Storybook books can be kept on a device for reading offline (1.42.0), like other books from public collections.
- `tools/books/african_storybook_list.py` builds the list from the Global African Storybook Project's two repositories at fixed commits, so it can be rebuilt and checked.

### Security
- **Every file is checked.** The list holds the SHA-256 of each story file and each picture; a file that does not match is refused and nothing of the book is kept (pictures already stored are removed again).
- Requests go to one host only (`raw.githubusercontent.com`), at two fixed commits, with file names checked against a pattern; a list entry that does not look right is dropped when the server starts.
- The pictures are stored on the school's server: pupils' devices never contact GitHub. The server sends GitHub nothing but the request for a story's files (added to the record of processing and the compliance tables in four languages).

### Tests
- `tests/african-books.test.js` (new, 4 tests): the list that ships (227 stories, all CC BY 4.0, one picture per page plus the cover, fixed commits, addresses), a list that does not look right, reading a story file and the credits, and bringing a book in for a Gambian school: a good book, a picture that does not match (nothing kept, stored pictures removed), no connection then a second try, a text file that does not match, who may do it, and books switched off.
- Outside the test suite: five stories were checked by eye, picture against text, page by page (0001, 0004, 0008, 0059, 0117).

### Documentation
- New guide in four languages; notes in the teacher and admin guides (four languages); the record of processing, the compliance tables (four languages), the threat model, `docs/developers/api.md` and NOTICE.

### Not in this release
- **Stories marked non-commercial (CC BY-NC, 48) and CC BY-NC-SA (3)** are left out, because Dyson-Nestbox may be run as a paid service.
- **Stories in other languages**, including French and African languages: with the content languages of a school (next release).
- **Schools without internet** cannot add these books; there is no file to upload yet.
- The reading level is an estimate from words per page, not the level the African Storybook gave each book.

## [1.42.0] – 2026-12-19

**Low data and offline.** For schools and families where the connection is slow, dear or often missing: Dyson-Nestbox can use less data, some pages and books can be read without a connection, and more work is sent later instead of being lost. Guide: `docs/guides/low-data.md` (English, French, German, Luxembourgish).

### Added
- **Low-data mode** (**Settings → 📶 Data and offline**). Pictures load when they are tapped (a button shows the size), videos fetch nothing before play, photos are sent at 1024 pixels instead of 1600 (about half the data), and the meeting times on the calendar page look for changes every 2½ minutes instead of every 30 seconds. Each person chooses for their own device; a device whose browser has its data saver on gets it by itself.
- **The school's default:** **Admin → Settings → School → Low-data mode on every device**.
- **A data counter** on the Settings page: about how much data Dyson-Nestbox used on this device today, in the last 7 days and in the last 30 days. The browser counts; the numbers stay on the device.
- **Reading without a connection, for parents and staff.** With **Keep the pages I open on this device** switched on, news, the calendar and meeting times, the class or the child's nest and what there is to practise can be read again offline: for 7 days (parents) or 12 hours (staff) after the page was last opened. A bar says when the copy was kept. Off unless a person switches it on.
- **Books on the device.** **📥 Keep this book on this device** under a book keeps its words and pictures for 30 days, up to 12 books. Kept books open without a connection and without signing in, from **My books** or from the sign-in page. Only books from public collections can be kept.
- **Practice results are sent later.** If the connection drops during times tables, spelling or phonics practice, the result waits on the device and is sent when the connection is back, like work in the outbox (1.4.0). The bar **📤 Work waiting to be sent** counts them too.
- **Admin → Features → 📴 Reading without a connection** switches keeping pages and books off for the whole school.
- **🗑 Remove everything kept on this device** on the Settings page.

### Fixed
- **The app could fail to open offline.** Three files the start page needs (`views/lessons.js`, `views/status.js`, `screenshot.js`) were missing from the service worker's list, so after an update the app opened offline only once it had been opened online again. A test now compares the list with what the start page loads.
- A phonics result that could not be sent was dropped without a word; it now waits and is sent later.
- A times tables result that could not be sent showed an error; it now says that it is saved and will be sent.

### Security
- **Private pages are never kept.** Only a fixed list of pages people read can be kept (`web/js/offline-rules.js`): never messages, forms, learning plans, health information, the mark book, reports, risk assessments or admin pages, and never pictures, videos or recordings.
- **Who may keep pages:** parents and staff on their own device. Not admins, not pupils, not after a class code (shared tablets), not in the demo or in a preview. The choice belongs to the person who made it: somebody else signing in on the same device has not chosen anything.
- **Kept pages never outlive the session:** 7 days for parents, 12 hours for staff. Signing out, a refused session, another person signing in, or switching the choice off removes them.
- **Kept books hold no personal data:** a book the school wrote itself may show the children of a class, so it cannot be kept.
- Results waiting to be sent are tagged with the person's number, sent only when that person is signed in again on that device, only to three fixed addresses, and dropped after 14 days.
- The service worker still never answers `/api` or `/files` from a cache. Nothing new is stored on the server apart from the school's default (one column). No outside resources.
- What remains: kept pages and books are in the browser's storage without encryption of their own. An unlocked, lost phone shows them. The threat model has three new rows.

### Tests
- `tests/offline.test.js` (new, 8 tests): the rules for low data, for who may keep pages and for how long, the list of pages that may and may not be kept (each kept page is also called as the person it is meant for), books, waiting results, the data counter, the service worker's list, and the server's part.
- In a browser at phone width: a parent, a teacher, an admin and a pupil went through the Settings card, low-data pictures, keeping pages, going offline (home, news, calendar, class; messages refused), signing out (everything removed), keeping a book and reading it offline after a reload, and a result kept while offline.

### Documentation
- New guide `docs/guides/low-data.md` in four languages; sections in the parent guide (six languages) and notes in the admin and teacher guides (four languages); the threat model; `docs/developers/api.md`.

### Not in this release
- **Pictures, videos and recordings are not kept for offline reading**, apart from the pictures of a kept book.
- **Writing offline is limited** to work (since 1.4.0) and practice results. Messages, forms and quizzes need a connection. Quiz answers are not kept yet: a quiz is marked by the server.
- **Smaller copies of pictures made by the server** (thumbnails). Pictures were already made smaller before sending; low-data mode avoids loading them until asked.
- Pupils who sign in with the class code keep books, not pages: their sessions end after 20 minutes.

## [1.41.0] – 2026-12-19

**A QR code maker for staff, with many codes from a list and A4 sticker sheets.** It brings the school's separate QR tool into Dyson-Nestbox, and its engine now makes every QR code in the app.

### Added
- **🔳 QR codes** (staff menu, and a link in the Classroom toolkit; **Admin → Features** switches it off). Four kinds of code: a link or text, Wi-Fi, a contact card and an e-mail. Every code is made on the device: nothing typed is sent anywhere, and no outside service is used.
- **Many codes at once.** Paste a list, one line for each code, as `label ; text`, or fill the list from a class (first names and initials) or from Rooms. A pattern such as `https://example.org/rooms/{n}` gives each line its own content. Up to 500 codes.
- **A4 sticker sheets.** Five common sheets (65, 24, 21, 14 and 8 per sheet), plain paper to cut out, or your own sheet in millimetres. Start part-way down a used sheet, print a test page of outlines first, and move the print by fractions of a millimetre if your printer is off. One code can also fill a sheet.
- **Thermal label printers:** a pure black-and-white picture at 203 or 300 dpi, each module a whole number of printer dots, with the printing size written into the file. A label too dense to scan is refused.
- **Downloads** as SVG (vector) and PNG; colours and a centre logo; error correction L, M, Q or H, set automatically to H with a logo.
- **Checks before you print:** a missing `https://` (with one press to add it), colours too pale or inverted, content too long. Where the browser can read codes, the finished code is read back on the device.

### Changed
- **One QR engine for the whole app.** The new engine handles versions 1 to 40 and all four correction levels (the old one stopped at version 10, level M, 213 bytes). Class codes, letters to parents, sign-in letters and risk-assessment labels are drawn exactly as before: the tests compare them module for module.
- The limit on risk-assessment labels with very long links is gone.

### Security
- No new server requests: the maker runs in the browser, and the site's rule against outside resources is unchanged. The page warns that anyone can scan a printed code and that a Wi-Fi code lets anyone join that network.
- A logo is redrawn on the device before use, which drops the metadata of the original file.

### Tests
- `tests/qr.test.js` (new): the codes the app already printed are unchanged; every version and level has the right size, capacity, finder patterns and format information; Wi-Fi, contact and e-mail texts; lists; colour checks; thermal labels; sticker sheets that fit A4 to within 0.05 mm.
- Outside the test suite, 46 codes covering all four levels and versions 1 to 40 were read back exactly with the zxing-cpp decoder, and a printed sheet of 25 codes was read back from its PDF.

### Documentation
- [QR codes](docs/guides/qr.md) (new guide, in English, French, German and Luxembourgish).
- NOTICE and `LICENSES/MIT.txt`: the encoder follows the structure of Project Nayuki's QR Code generator library (MIT).

### Not in this release
- The dot and rounded patterns of the earlier QR tool: square modules scan most reliably, so only those are offered.
- A file of many codes in one download (ZIP). Many codes are printed as sheets.

## [1.40.0] – 2026-12-19

**Risk assessments inside Dyson-Nestbox, with an approval chain each school sets itself.** They replace the separate risk assessment tool: same ratings, and its saved files can be imported. Contains 1.39.0, which has no tag of its own (note added in 1.47.0).

### Added
- **⚠️ Risk assessments** (staff menu; **Admin → Features** switches it off). Any member of staff writes an assessment for a piece of equipment or an activity: who may use it, each hazard with its control measures, Severity × Likelihood, emergency arrangements, and when it is reviewed. A rating of 16 or more shows **STOP – do not use**.
- **Approval chain** (**Risk assessments → Approval chain**, admins). An ordered list of steps, each with a name and the people who may approve. It starts as **Safety officer → Head teacher**; steps can be added, removed and reordered, or there can be none. At each step one of the named people approves or sends the assessment back with a comment. A step with nobody named is approved by an admin, and an author does not approve their own assessment when a colleague can.
- **The approved version stays in force while a change is checked.** A change after approval makes a working copy that goes round the chain again.
- **Told before it runs out.** The author and the safety officers get a notice 30 days before, 7 days before and on the day the review is due, and the list shows what is running out. **Nothing has changed: renew** gives the same text a new date and sends it round the chain.
- **Read and understood.** Pupils, parents and staff read approved assessments and confirm with their own account, for each version. The people who look after an assessment see who has read it and can download the list. No IP address is recorded.
- **QR label** for the equipment, made by Dyson-Nestbox's own QR code. Reading without signing in is the school's choice and is off at first.
- **Import** of the saved files of the earlier risk assessment tool, keeping each link, its dates and its ratings.
- Nine common workshop hazards with control measures to start from, in every language.

### Tests
- `tests/risks.test.js` (new): ratings and bands; the files of the earlier tool; who may write, change, approve, read and delete; the chain with nobody named, three steps, no steps, an author who is the only approver, and a person who has left; the three reminders and renewing; the import; reading without signing in.

### Documentation
- [Risk assessments](docs/guides/risks.md) (new guide, in English, French, German and Luxembourgish).
- The [threat model](docs/security/threat-model.md), the API notes and **What Dyson-Nestbox stores**.

### Not in this release
- Photos of the equipment, and the earlier tool's sign-off lists, are not imported.
- QR labels printed for the earlier tool still open the earlier tool. Print new labels here, or keep the old address until they are replaced.
- The full QR code maker (Wi-Fi, contact, label printers) comes as its own release.

## [1.39.0] – 2026-12-19

**Parents without an email address: a sign-in name and a printed sign-in letter.** The second release that makes Dyson-Nestbox fit schools where not every family has email. It is for every country.

### Added
- **A parent can have an account without an email address** (**Admin → Parents → Add parent**: leave Email empty). The parent gets a **sign-in name** made from their name, such as `awa.jallow`. Staff still need an address.
- **Sign-in letter.** The admin prints a letter, in any of the six languages, with the sign-in name, a QR code and the same code as 16 characters to type. With it the parent chooses their own password. The code works once, for 14 days.
- **I have a sign-in letter** on the sign-in page, for parents who type the code instead of scanning it. Capital or small letters and dashes do not matter, and the code leaves out the characters people mix up (0 and O, 1, I and L).
- **Forgotten password without email:** **✉️ Sign-in letter** on the parent's card prints a new letter with a new code (7 days). The old password works until a new one is chosen, and the code of an earlier letter stops working.
- An admin can remove a parent's address (the parent then gets a sign-in name) or add one later (the sign-in name keeps working).

### Changed
- The sign-in field is now **Email or sign-in name**.
- The pages that take an invitation or password code now count attempts per address, because a code can be typed.
- **What Dyson-Nestbox stores** lists the sign-in name. No phone number is stored and no text message is sent.

### Fixed
- The files the app keeps for starting without a connection now include the country sentences (1.38.0), the server-badge card (1.37.0) and the sign-in letter. Until now they were only kept after a first visit with a connection.

### Security
- A letter code has 79 bits, is stored only as a hash, works once, expires, and is replaced when a new letter is made. The admin sees it once: it is not kept in the browser.
- Five wrong passwords lock an account for 15 minutes, with a sign-in name as with an address.
- The [threat model](docs/security/threat-model.md) has a new line for a letter that falls into the wrong hands.

### Tests
- `tests/parentnoemail.test.js` (new): the code and how typed codes are tidied; a first sign-in with a letter; signing in with the name; a forgotten password; a second letter replaces the first; removing and adding an address.

### Documentation
- [Parents without an email address](docs/admin/parents-without-email.md) (new).
- Admin guides and parent guides in every language, the printable admin guides, the API notes and the [country page](docs/legal/countries.md).

### Not in this release
- Import and iSAMS still match parents by email address: add parents without email by hand.
- Parents without email get no emails. They see messages when they sign in.

## [1.38.0] – 2026-12-19

**A country setting: each school names its own country's data protection law, authority and emergency numbers.** The first of four releases that make Dyson-Nestbox fit schools in The Gambia as well as in Luxembourg. Contains 1.37.1, which had not been merged.

### Added
- **Country** (**Admin → School settings**): Luxembourg, France, Germany, United Kingdom, The Gambia, or "Another country". A school that changes nothing stays on Luxembourg, and its pages read as before.
- **The privacy pages name the school's own law and authority.** `/privacy` and **What Dyson-Nestbox stores** named the GDPR and the CNPD on every server. They now name the GDPR and the CNPD for Luxembourg, the CNIL for France, the authority of the federal state for Germany, the UK GDPR and the ICO for the United Kingdom, and the Personal Data Protection and Privacy Act and the Information Commission for The Gambia. "Another country" names no law and says "the authority of your country".
- **Report a concern shows the right number.** It said "call 112" everywhere. It now gives the country's number (117 in The Gambia, 999 in the United Kingdom) and the children's helpline (Child Helpline Gambia 199, Kanner-Jugendtelefon 116 111, Allô enfance en danger 119, Nummer gegen Kummer 116 111, Childline 0800 1111). "Another country" says "call the emergency services".
- **The letter to parents** names the authority of the school's country.
- `COUNTRY` in the server settings: the default for the schools of a server until a school chooses its own.

### Changed
- The two references to Luxembourg's Civil Code on the consent pages, and the Luxembourg law and enforcement procedure in the accessibility statement, are shown only to schools in Luxembourg.
- The Gambian law is named without section numbers: the numbering of the Act as published may differ from the bill.

### Tests
- `tests/countries.test.js` (new): every profile is complete; the privacy page in six languages for each country; a Gambian school is not told about EU law; Dyson-Roost finds what it looks for on the page for every country; the setting, the server default and an unknown code.

### Documentation
- [The country of your school](docs/legal/countries.md) (new, in English, French, German and Luxembourgish): what the setting changes, the source of every fact, a checklist for a school in The Gambia, and what the setting does not do.
- Admin guides, [configuration](docs/install/configuration.md), the [content and safeguarding policy](docs/legal/content-policy.md) and the GDPR compliance pages point to it.

### Not in this release
- The legal templates in `docs/legal/` are still written for the GDPR.
- Dyson-Roost still marks every server against EU law. Its country profiles come separately.
- Accounts for parents without e-mail, a low-data mode with offline saving, and content languages with the Gambian curriculum and African Storybook books follow in 1.39.0, 1.40.0 and 1.41.0. (Correction, 1.47.0: they came in 1.39.0, 1.42.0 and 1.44.0, with the African Storybook books in 1.43.0; 1.40.0 and 1.41.0 brought risk assessments and the QR code maker.)

## [1.37.1] – 2026-12-18

**Admin → Updates says why it could not check for releases, and the sign-in page shows both Dyson-Roost results.**

### Fixed
- **"Could not reach the project's releases. Try again later." gave no reason.** The page now says what happened when the server asked the code host for the list of releases: the host answered "too many requests" (error 429, with the time to try again when the host gives one), the host has a problem (a 5xx error), the project was not found (404), the host did not answer within 8 seconds, the server could not connect at all, or the answer was not a list. It names the host, for example codeberg.org.
- When a check fails, the page also says which release was the newest **the last time the host answered**, and that updating on the server itself still works. Nothing can be installed from that remembered list: the Install button still needs the code host to confirm the release.

### Changed
- **Both Dyson-Roost results on the sign-in page.** A server with its own badge now shows the two side by side on the **Security checks** card: **Dyson-Roost: the code** (the project's result, shared by every school, with its score) and **Dyson-Roost: this server** (the school's own level). Until now the project's result appeared only with `PROJECT_BADGES=true`; a server with its own badge asks for it as well, once a day and when the switch is turned on. The card on **Admin → Updates** shows both too.

### Tests
- `tests/api.test.js`: each reason, the time to try again, the remembered release, and that it cannot be installed while the host does not answer.
- `tests/roostsite.test.js`: with the switch on, the sign-in page gets both results, and the other project results stay off.

### Documentation
- [Updating](docs/install/updating.md): what each message on the Updates page means and what to do.

## [1.37.0] – 2026-12-18

**A Dyson-Roost badge for each school's own server, with one switch.** Contains 1.36.0, which had not been merged.

### Added
- **Dyson-Roost badge for this server** (**Admin → Updates**; on a server with several schools, the platform owner only). Dyson-Roost 0.3.0 can check a school's server from outside once a week: its HTTPS and security settings, DNS, the privacy and legal notices it shows, that nothing is loaded from other sites, and whether the installed version is the newest. The code part of the result comes from the one shared check of the project; the rest is the school's own. **Nothing is checked until an admin chooses Turn on.** The switch then does what had to be done by hand: it makes a private key, publishes the consent file `/.well-known/dyson-roost.json` (with the running version, so it is right after every update), and tells Dyson-Roost the server's address. The card shows the level, **your private link** (it opens every result and what to improve; everyone else sees the level only), the code for a badge on the school's website, **Check again**, **New private link** and **Turn off**. Turning it off takes the file away, and Dyson-Roost removes the server at its next check. See [a Dyson-Roost badge for your server](docs/admin/server-badge.md).
- **What leaves the server:** its public address, in one request to roost.dyson-nestbox.fr, and what the file says (project, version, where the notices are, the security contact already in `security.txt`, the SHA-256 of the key). No name and nothing from the school's data. The key is kept encrypted with the server's secret; Dyson-Roost never stores it. Turning the switch on and off, and a new key, are written to the activity log. Dyson-Roost is made by the same maintainer, and the card says that it is not an independent check.
- **`/privacy` and `/legal`: two pages that need no JavaScript,** in the six languages. The app's own pages are drawn by the browser, so a text browser, a screen reader with scripts off, a search engine or an outside checker saw nothing. `/privacy` is a short privacy notice from the school's settings: the controller and contact, where the legal basis is written down, how long things are kept, people's rights and the authority to complain to. `/legal` is the legal notice, and says so plainly, with 404, when none has been filled in.
- **This server's own level on the sign-in page:** when the switch is on, the **Security checks** card gets a line **This server** with the level (asked from Dyson-Roost once a day by the server; browsers still load nothing from outside). It is shown also when `PROJECT_BADGES` is off, and it replaces the sentence "It does not test this school's server".

### Documentation
- [A Dyson-Roost badge for your server](docs/admin/server-badge.md) (new), the admin guide (section 6l, in English, French, German and Luxembourgish), [transparency](docs/transparency.md), [hardening](docs/security/hardening.md), the [assurance case](docs/security/assurance-case.md) and the [API reference](docs/developers/api.md).

### Tests
- [`tests/roostsite.test.js`](tests/roostsite.test.js): nothing is published or sent before the switch; only the people who run the server can use it; the file is there before Dyson-Roost is told, and Dyson-Roost is told only the address; the key is stored encrypted and its SHA-256 matches the file; a server without a public HTTPS name is refused; the two pages contain no script and nothing from another site, escape what an admin typed, and say what Dyson-Roost 0.3.0 looks for in English, French and German; off takes the file and the sign-in line away.

## [1.36.0] – 2026-12-18

**The Dyson-Roost result on the sign-in page's Security checks card.**

### Added
- **Dyson-Roost on the Security checks card** (servers with `PROJECT_BADGES=true`). Under the independent results (OpenSSF, REUSE) the card now has its own line for Dyson-Roost, with the level and the score out of 100, for example "working towards · 92 / 100". The card says what it is: the project's own weekly check of the Dyson-Nestbox code and of the project's website, made by the same people, so **not an independent check**. On any server other than dyson-nestbox.fr it adds that the school's own server is not tested by it. A tap opens the verification page on roost.dyson-nestbox.fr.
- As for the other results, visitors' browsers load nothing from another site: **once a day** the server itself asks `roost.dyson-nestbox.fr` (HTTPS only, this one host, the request names only the project), keeps only the level, the score and the date the result runs out, and keeps the last good answer if Dyson-Roost does not reply. A result that has run out (35 days after Dyson-Roost's last successful check) is no longer shown. Three new words and two sentences in the six languages.

### Documentation
- [Configuration](docs/install/configuration.md) (`PROJECT_BADGES` now names four hosts), [transparency](docs/transparency.md), the [assurance case](docs/security/assurance-case.md) and [hardening](docs/security/hardening.md), which also says what the line means on a school's own server.

### Tests
- [`tests/badges.test.js`](tests/badges.test.js): only a well-formed answer about this project is kept; the page gets only what it shows; an unanswered request keeps the last result; a result that has run out is not shown.

## [1.35.4] – 2026-12-18

**The Dyson-Roost badge in the READMEs.** Contains 1.35.3, which had not been merged.

### Documentation
- **Dyson-Roost badge** in the four READMEs (in French, German and Luxembourgish in their own language). It opens the [verification page](https://roost.dyson-nestbox.fr/r/codeberg.org/ndovu09/dyson-nestbox), where every result can be checked. [Dyson-Roost](https://codeberg.org/ndovu09/dyson-roost) is a second project by the same maintainer, so the badge is the project's own check, not an outside one; the badge's description and [hardening](docs/security/hardening.md) say so. First result, 18 December 2026: score 92, level *working towards compliance*, because no project gets a level before its repository is 90 days old (1 March 2027 for this one).
- **`roost.json`** (new, at the top of the repository) tells Dyson-Roost what it cannot see from outside: the website, the mirror on GitHub, the OpenSSF Best Practices project (18089), that the software handles personal data and has screens, the Sustainable Development Goal it serves (4, quality education) and the number of the Digital Public Goods application.
- [Hardening](docs/security/hardening.md) gained a part on Dyson-Roost with the two steps that are the maintainer's to do: the push webhook on Codeberg and signed commits.
- Nothing changes on a Dyson-Nestbox server: the badge is shown in the READMEs on Codeberg and GitHub, and a server shows badges as links and loads nothing from another site.

## [1.35.3] – 2026-12-17

**A content and safeguarding policy in four languages, a way to pause any account without deleting it, and the project's own assessment against the Standard for Public Code.**

### Added
- **⏸ Pause this account.** An admin can now shut one person out at once and delete nothing: **Admin → Staff**, **Pupils** or **Parents**, open the person, **⏸ Pause this account**. The person is signed out on every device and cannot sign in until an admin chooses **▶️ Open the paused account again**. Until now a pause existed only at the end of a class cover, so the only way to stop an account was to delete it – and deleting an account erases the person's work and messages, which is the wrong thing to do while a school or the police look into a worry. An admin cannot pause their own account, so one admin who can sign in always remains. Both steps are written to the activity log (`account_paused`, `account_resumed`). In the lists of people, ⏸ now marks every paused account, not only staff. `POST /api/admin/users/:id/pause`. No new data is stored: the pause uses a field that already existed.

### Documentation
- **[Content and safeguarding policy](docs/legal/content-policy.md)** (new; English, French, German, Luxembourgish): what must never be on a Dyson-Nestbox server; what the software does before anyone sees something (teachers approve work and comments, pupils cannot send private messages, videos are watched first, photos of a child need every parent's agreement, files are checked); what to do when something worrying appears; and who does what – school, host and project. For content that may be against the law, above all a sexual picture of a child: do not look again, copy or forward it; tell the safeguarding lead; call the police; **pause the account and delete nothing until the police say so**. With the hotlines for illegal content on the internet (BEE SECURE Stopline, Point de Contact, jugendschutz.net, the Internet Watch Foundation, INHOPE) and the helplines in Luxembourg. Linked from the terms of use, the legal overview, the documentation index, the admin guide and the GDPR compliance document, whose checklists for schools and hosts each gained a line for it.
- **[Dyson-Nestbox and the Standard for Public Code](docs/standard-for-public-code.md)** (new): the project commits to the 16 criteria of the Foundation for Public Code's standard (version 0.8.0) and says where it stands on each requirement, with the evidence. It is the project's own assessment, not a certificate. Nine criteria are met, six partly and one not yet; the biggest gaps are named plainly: no second reviewer yet, no use by several schools yet, and the non-commercial licence of the CSTA summaries. The Standard's **commitment** badge is in the four READMEs and links to this page (the badge is the Foundation's, CC0-1.0; its licence text is in `LICENSES/` and `REUSE.toml` names it).
- What the assessment found missing and this release adds: **which language counts** ([translating](docs/developers/translating.md): English is authoritative; French, German and Luxembourgish are kept in step for everything a school reads); **which versions are ready to use** ([releasing](docs/developers/releasing.md): signed tags only, and the project is in beta); a **list of the open standards used**, with links, and of the optional connectors that are not open (in the assessment page); and links from the READMEs to the **issue tracker and the pull requests**.
- **[Hardening](docs/security/hardening.md):** the result of the second outside check (MDN HTTP Observatory A+, 135 points, 12 of 12; Caddy 2.11.9; `AAAA` and `CAA` records), and a new part on checking the organisation, not only the server: for hosts in Luxembourg, the free **Light Cybercheck** of the Luxembourg House of Cybersecurity. The host's checklist in the compliance document has it too, and a line on keeping what may be evidence.
- **Terms of use:** "switch accounts off" now reads "pause accounts", and the terms point to the content and safeguarding policy, in the four languages.

### Tests
- [`tests/pause.test.js`](tests/pause.test.js): an admin pauses a parent, a pupil and another admin; the person's sessions stop at once and a new one is not accepted; nothing is deleted; the account opens again; a teacher, a visitor and an admin on their own account are refused.

## [1.35.2] – 2026-12-17

**A full check of the code, every page as every kind of person, the guides and the walls between schools – and what it found, fixed.** About 1,900 page visits and 1,400 button presses as an admin, a teacher, support staff, a parent and a pupil gave no script error and no server error; the faults were in who-sees-what on a server with several schools, in words that mean two things, and in small accessibility details. The report is in the project's documents ("full check, 17 December 2026"). This version contains 1.35.1, which was built the day before and not released on its own. No database changes; no new app version.

### Security
- **A pupil's name could cross from one school to another** on a server with several schools: an admin or a learning-plan lead of school B who asked for the learning plans of a pupil number of school A (`GET /api/plans/pupil/:pupilId`) was answered with that pupil's first name, the first letter of the family name and the picture – no plan, no other data. The check now also asks that the pupil belongs to the same school. A server with one school was not affected.
- **The e-mail check page showed the whole server's list.** **Admin → School settings → E-mail** lists the last messages sent (address shortened to its first letter and domain, subject, time, result). The list was the server's, so on a server with several schools an admin also saw the other schools' entries. Each message is now recorded with its school, and an admin sees only their own school's.
- **"What Dyson-Nestbox stores", the letter to parents, the legal notice and the accessibility statement always spoke for the first school of the server.** On a server with several schools, people of the second school read the first school's name, contact and keeping times (and a demo visitor read the real school's). These pages now use the school of the person who is signed in, or the school named in the address.
- **Addresses that start with a dot are not pages of the app.** `/.env`, `/.git/config` and the like were answered "200 OK" with the app's empty page – nothing was ever disclosed, but outside scanners list that as a file that was found. They are answered 404 now; the real `/.well-known/` files are unchanged.
- **New test: the walls between schools and between families** ([`tests/school-walls.test.js`](tests/school-walls.test.js), part of `npm test`). One school fills itself through every route that adds or changes; then a visitor and the pupil, parent, teacher and admin of a second school call every one of the server's routes with the first school's ids – no answer may contain a word of the first school's, and none of its rows may be different afterwards. The same inside one school: a pupil and a parent against another class and family. The routes are read from the router, so new routes are swept without being added by hand. It finds the three faults above on 1.35.1.

### Fixed
- **Words that mean two things.** The English text is the key for every translation, so one English word used in two senses got one translation for both. Found by comparing every guide with the screens: **Open** (a button, and a state: French showed "Ouvert" on buttons, Portuguese and Italian "Abrir/Apri" for a state), **Left/Right** in the quiz editor's matching pairs (shown as "Parti" and "Bonne réponse", "Fortgaangen" and "Richteg"…), **Book** as a column heading in the library ("Réserver"), **Subject** of a video or library item ("Objet", "Betreff") and of a message in Portuguese and Italian ("Disciplina", "Materia"), **You** on a pupil's lane in the times-tables race ("Vous", "Sie"), **Time** of day ("Temps", "Tempo"), **To** at the end of a period ("À", "An"; now **Until**, as on the other forms), **Finished** for a video ("Fertig gelesen"), **Admin** as a person, and the heading **School admin** in French and Luxembourgish (a person; now "Administration de l'école", "Administratioun vun der Schoul", as in the guides). A key can now carry a hint for translators after ` ##` – `t('Open ##status')` – which is never shown.
- **"💡 Ideas and feedback" and "🐞 Report a problem"** at the foot of the page said "Page not found" when opened in a new tab or from a bookmark. They are real addresses now: the home page opens with the form on top.
- **Accessibility**, from running the app's own checker on every page instead of its usual list: the fields whose name was only the grey example text, or nothing – in two dozen places (quiz and task editors, learning plans, clubs, the live board, class videos, reading reviews, rooms, library reviews, praise words, the import page) – now have a name that stays; "ⓘ How this works", small text buttons and the right-answer marks in the quiz editor are 24 px to hit; the library's stars (2.95:1) and the "?" of an empty answer in the times-tables games (1.4:1) can be seen; the quiz a pupil takes, and the legal and accessibility pages when empty, have a heading; the practice apps' page has a heading for screen readers; one doubled id on **Admin → Import**.

### Tests
- **A false alarm in the Markdown fuzz rule.** The rule that looks for script links threw every HTML entity away before looking, so the harmless relative address `jav&amp;ascript:…` – a "&" typed by an author, which no browser takes for a script – was read as `javascript:…`. A random seed met it during this check (`FUZZ_SEED=770509152`); sooner or later it would have turned a test run red for no reason. The rule now reads an address as a browser does: entities decoded once, then tabs, newlines and control characters ignored. Ten further seeds of 3,000 changes on each of the eight targets found nothing.

### Documentation
- **Guides:** the paragraph on **🌙 Parents' evenings** (booking all of a child's teachers, the waiting list) was in the English parent guide only; it is now in the French, German, Luxembourgish, Portuguese and Italian ones. About twenty button names in the guides now read exactly as on the screen (for example "Faire l'appel d'aujourd'hui", "Heutige Anwesenheit erfassen", "E Kolleeg invitéieren", "Or download the app file"). The printable guides are made again.
- **Privacy notice for parents** (the template, in English, French, German, Luxembourgish and Portuguese): a row for **🐞 Report a problem**, which was in the retention schedule and the record of processing but not in the notice.
- **API:** password reset, `/.well-known/assetlinks.json` and the e-mail test were missing from [docs/developers/api.md](docs/developers/api.md). **Settings:** `UPDATE_REPO`, `WEB_UPDATES`, `UPDATE_DIR` and `ALLOWED_SIGNERS_FILE` are in [docs/install/configuration.md](docs/install/configuration.md).
- **[`security-insights.yml`](security-insights.yml)** (new): the OpenSSF Security Insights file – who to write to, how releases are signed, which scanners run – in the form that OpenSSF's tools read.
- The review is recorded in [docs/security/reviews.md](docs/security/reviews.md).

## [1.35.1] – 2026-12-16

**What the first outside test of the Android app found: one message that could not be read, and five suggestions – all changed.** The app shows the school's server pages, so these changes reach every installed app with this server update; there is no new app version. No database changes.

### Fixed
- **Messages hidden behind a pop-up** (the test's one failed check, *minor*): on **Calendar → New event**, pressing **Add to the calendar** without a title or a day showed "Please add a title and a day." *behind* the form, so nothing seemed to happen. A pop-up – and a part of the page shown full screen, such as the phonics board – is drawn above everything else on the page, and the red and dark message bars were left underneath. They are now shown inside whichever is on top, in every pop-up of the app, and screen readers hear them there too.
- **The words also appear at the field.** When a form finds one field missing, that field is outlined in red, the same words stand under it, and the cursor moves there – so a long form on a phone scrolls back to what is missing. Used by New event, parents' evenings and meeting times, tasks, spelling lists, rooms and faults, live lessons, library books, standards, captured photos and problem reports.
- **Message bars in dark mode** had white words on a light bar and could not be read; the words are now dark. On a phone the bars sit above the bottom bar instead of on top of it. A tap puts a message away, and the same message is not stacked twice.
- **Closing a question with ✕ or Esc** now answers *no*. Before, nothing was answered, and the button that had asked – **Approve all**, **Delete**, **Finish** – stayed greyed out until the page was loaded again.
- **Quiz:** going back to a spoken question no longer loses its recording, and a recording stops when the pupil leaves the question.
- Found by the app's own accessibility check while testing these changes: the green *✓ Allowed* under **Parents' choices** was too dark to read in dark mode (3.5 : 1, now 9.6 : 1), and the four links under the sign-in page were 23 px tall to tap (now 27).

### Changed
- **Forms speak in the app's own words** (suggestion 1). A badly formed email address on the sign-in page brought up the browser's own bubble ("Please include an '@'…") – in the language of the phone, not of the screen. Every form now says it in the red bar and under the field, in the six languages: *Please type the full email address, for example name@example.com.*, *Please fill in "Password".*, *"New password" needs at least 10 characters.* The browser still does the checking.
- **Show or hide the password** (suggestion 2): an eye button in every password field – sign in, new password, invitation, first set-up, Settings. The password goes back to dots when the form is sent.
- **One language choice on the sign-in page** (suggestion 3): the row with the six languages by name stays; the drop-down in the top bar is left out on that page only.
- **Quizzes ask before finishing with gaps** (suggestion 4). A pupil could tap **Next** through every question and finish with 0 out of 5. Now: *Questions without an answer yet: 1, 3, 5. Finish anyway?* – **Back to the questions** opens the first of them. Putting things in order always counts as answered; a matching question counts when every line has a partner; a spoken question is left out when recordings are switched off for the pupil.
- **Class page: the sections in five groups** (suggestion 5), on every screen size. The twenty links in a row took up most of a phone screen before any work showed. Now a first row has the groups, and a second row the sections of the group that is open:
  - **Work** – To approve, Class nest, Tasks, Mark book
  - **Class** – Pupils, Praise, Seating, Learning plans, Class settings
  - **Activities** – Spelling, Times tables, Vocabulary, Quizzes, Videos, Practice
  - **Reading** – Reading aloud, Books, Home reading
  - **Families** – Parents' choices, Forms

  A group's name opens its first section; the number waiting for approval shows on **Work** while another group is open. Every address (`#/class/1/tasks`) works as before. Teacher guide updated in English, French, German and Luxembourgish.

### For developers
- `web/js/checks.js` holds the decisions that need no browser (where a message goes, what is wrong with a field, which questions have no answer, the groups of the class page), with `tests/checks.test.js`. A new section of the class page must be added to `CLASS_GROUPS`; the test fails if it is forgotten.
- `fieldError(input, text)` and `passwordField(label, input, hint)` in `core.js` – see [architecture](docs/developers/architecture.md#browser).
- [Publishing on Google Play](docs/developers/google-play.md) records what the closed test found, for the questions Play asks before production access.

## [1.35.0] – 2026-12-15

**The Security checks card shows the OpenSSF Baseline level and REUSE compliance too, and slow moments are logged with their cause.** No database changes. Only servers with `PROJECT_BADGES=true` show the card; nothing changes for the others.

### Added
- **Security checks card** (sign-in page, `PROJECT_BADGES=true`): besides the Best Practices level and the Scorecard score, it now shows the **OpenSSF Baseline** level (level 1–3, or how far into level 1) and whether the project is **REUSE** compliant (Free Software Foundation Europe: the copyright and licence of every file are recorded). As before, the server fetches the results once a day – now from `www.bestpractices.dev`, `api.scorecard.dev` and `api.reuse.software`, naming only the project – checks every field before keeping it, keeps the last good answer if a service is down or still checking, and the page draws the badges itself, so visitors' browsers contact nobody else. In all six languages.

- **What made the server slow is now in the log.** A request that takes a second or more is logged as `slow request: <method> <route pattern> took … ms`, and a second-long pause as `busy: answers were up to … ms late …` with the slowest request of those seconds (or *a background job*). Route patterns only, never addresses with ids or tokens. So a red **Response** card on **Admin → Server** – as on the demo server on 15 December, a single 3.3-second pause with one person signed in – can be traced with `journalctl -u nestbox | grep -E 'slow request|busy:'` (developers' debugging guide). Tests in `tests/monitor.test.js`.

### Changed
- Configuration, transparency and assurance-case pages name the third host (`api.reuse.software`).

## [1.34.3] – 2026-12-15

**Every file's copyright and licence on record (REUSE), the OpenSSF Baseline answers, and what the outside checks of the demo found.** No changes to the app, the server or the database.

### Added
- **REUSE compliance** ([reuse.software](https://reuse.software/), FSFE). `LICENSES/` holds the text of every licence used: EUPL-1.2 (the project), OFL-1.1 (the bundled fonts), Apache-2.0 (Gradle's wrapper) and CC-BY-NC-SA-4.0 (the CSTA summaries). `REUSE.toml` gives the copyright holder and licence of every file that cannot carry its own SPDX lines – pictures, fonts, JSON, Markdown, store texts, test seeds: the project's own, Captain Sharko and Dyson-Mills Data (James Dyson), Dyson-Fereday Typing and "Moien, Hong!" (James Dyson / Dyson-Fereday Education), each font's authors, and Gradle. `reuse lint` reports every file covered. `tests/reuse.test.js` checks that the licence texts and the licences used stay in step.
- **Two badges** in the READMEs (all four languages): the OpenSSF Baseline badge (same Best Practices project, 18089) and the REUSE badge (api.reuse.software, registered for the GitHub mirror, which always holds the same commits as Codeberg).
- **`docs/security/baseline.md`**: an answer and its evidence for each of the 43 OpenSSF Baseline criteria of levels 1 and 2, with links that fill the form on bestpractices.dev (to check and save), and what level 3 still needs.
- **`docs/security/hardening.md` – Checking from outside**: Internet.nl, Webbkoll, the MDN HTTP Observatory and SSL Labs, and what the first check of the demo server found: no IPv6 address, no DNSSEC, an old Caddy that still accepts SHA-1 in the TLS 1.2 key exchange and has no quantum-safe key exchange, no CAA record. Webbkoll found 0 cookies and 0 third-party requests.

### Changed
- NOTICE: Dyson-Mills Data (`web/apps/data`) by James Dyson, included under the EUPL-1.2 (its page now names him); Dyson-Fereday Typing v6.2; and where the licence of files without SPDX lines is recorded.
- Three code files that *mention* the SPDX tags (the style checker and two tests) mark those lines with `REUSE-IgnoreStart`/`REUSE-IgnoreEnd`, so they are not read as their own licence.
- Releasing guide: add outside material to `REUSE.toml` and run `reuse lint`.

## [1.34.2] – 2026-12-14

**OpenSSF Scorecard counts the Gradle wrapper check again.** CI only: nothing changes on servers, in the database or in the apps.

### Fixed
- **Binary-Artifacts.** Scorecard accepts `android/gradle/wrapper/gradle-wrapper.jar` only if the first workflow file, by name, that calls `gradle/actions/wrapper-validation` has passed on the latest commit. That file was `android.yml`, which builds the app for several minutes, so on the 1.34.1 merge Scorecard finished first and counted the jar as an unchecked binary. `android.yml` and `codeql.yml` now run the same check through a local action, `.github/actions/gradle-wrapper`, so the only workflow that calls it directly is `gradle-wrapper.yml` – on every push, in seconds. The check still runs before every `./gradlew`.

### Changed
- Dependabot also watches the local action's pinned action (`directories` in `.github/dependabot.yml`).
- `tests/supply-chain.test.js`: local actions must be pinned by commit like the workflows; only `gradle-wrapper.yml` may call the wrapper check directly, and every workflow that runs `./gradlew` checks the wrapper first.

## [1.34.1] – 2026-12-14

**Fixes from the weekly review of 14 December 2026, Dyson-Fereday Typing 6.2, and CodeQL for the Android app.** No database changes. After updating, check **Admin → Health → Security contact**; if your server uses live lessons with STUN only, set up the TURN relay first (see below).

### Security and privacy
- **security.txt contact checked** (`server/securitytxt.js`). `SECURITY_CONTACT` is published only if it is `mailto:` with one address, or an `https:` link. Anything else – on the demo server another setting had been pasted onto its line, so the contact read `mailto:j.dyson@orang` followed by Android fingerprints – falls back to `security@<domain>` and shows as a problem in **Admin → Health → Security contact**, with what to change. `Expires` is now fixed by the release date (`releaseDate` in `publiccode.yml`, plus 180 days) instead of moving forward on every request, so a server that has not been updated for half a year shows an expired file, as RFC 9116 intends. Tests in `tests/securitytxt.test.js`.
- **A notice before YouTube or Vimeo plays.** Every child and adult now sees one line on the video picture: *“Pressing play connects to YouTube (Google). Adverts may appear.”* (or Vimeo), in all six languages, and screen readers read it with the play button (ePrivacy art. 5(3); GDPR art. 12–13).
- **School files only** – Admin → Features → **▶️ YouTube and Vimeo links in Videos** (on by default). Switched off: children see no YouTube or Vimeo videos, staff cannot check or add links (`403 feature_off`), and link videos already added are kept and shown to staff marked, without a player, until it is switched on again. The admin guide (four languages) recommends files for the youngest classes, and the privacy notice templates (five languages) mention both.
- **Live lessons need a TURN relay.** STUN alone is no longer enough to start one (`live_network_missing`): with a TURN relay, pupils connect through it (relaying is the default for pupils), so their home internet addresses never reach the teacher's browser. Admin and home-learning guides updated in four languages. **If you run live lessons with STUN only, set up TURN first** (`deploy/setup-turn.sh`).
- **Random TURN user names** for live lessons and video meetings: the time-limited user name no longer ends in the account number (`nb<id>`).
- **iSAMS: a key and secret are never sent to a new address.** Changing the iSAMS address (or a OneRoster token address) drops the saved key and secret; saving a new address without typing them again is refused (`secret_required_for_new_address`). `docs/admin/isams.md` adds the Integrator tab, cache expiry and “no Medical or SEN methods” steps.

### Changed
- **Dyson-Fereday Typing 6.2** (from `ndovu.org.uk/type`, 10 December 2026): the passage shows three or four lines and scrolls as you type, and the header shrinks while typing, so the passage, typing box and keyboard fit together on short laptop screens. The Dyson-Nestbox changes are kept (connector, `cemani.svg` instead of the site logo, copyright lines); cache `df-typing-v6.2-nestbox1`.
- **CodeQL now also scans the Android app** (`codeql.yml`, `java-kotlin`, built with Gradle), and **mobsfscan is removed**. mobsfscan 1.2.0 requires exactly Semgrep 1.172.0, which requires old versions of `pyjwt`, `mcp`, `opentelemetry-api` and `wcmatch` with 43 published advisories; OpenSSF Scorecard counted them once 1.34.0 made the list visible. CI now installs no Python packages at all. `android/.mobsf` and `.github/requirements/` are gone; the earlier mobsfscan triage stays in the threat model.
- **`tar` 8.1.8 for the fuzzing tools** (`overrides` in `fuzz/package.json`): every `tar` 7 release has advisories; `npm audit` on the lockfile now reports none.
- **Codeberg's test workflow pinned to commits** (`actions/checkout` and `actions/setup-node` v4.4.0), as on GitHub.
- **Governance as it is today.** `GOVERNANCE.md`, `MAINTAINERS.md` and `docs/developers/working-together.md` say plainly that James is the only maintainer with access so far and merges after the tests pass; Alek and Kevin are listed as joining, and the 1-approval rule starts the day a second maintainer has access.
- `docs/legal/compliance.md` (four languages): a Luxembourg example of the art. 9 basis for learning plans (art. 9(2)(g) with the laws on basic education and school inclusion), to be confirmed by the school's DPO.

### Fixed
- `docs/transparency.md` linked to `CHANGELOG.md` in its own folder; now `../CHANGELOG.md`.
- The comment in `security.yml` still said to use CodeQL's *Default setup*; it now says to keep it off (GitHub refuses `codeql.yml`'s results while it is on).
- ROADMAP: Android app 1.3.1 is out.
- **Note on tags:** 1.28.1 and 1.28.2 have no tag of their own; both shipped inside the signed tag v1.28.3 (the 1.25.0 entry said every version would get one). Published tags are not moved.

## [1.34.0] – 2026-12-13

**Build and supply-chain checks for OpenSSF Scorecard, and a new version number for every Android app change.** Nothing changes on the website for schools: no new features, no database changes, nothing to do on servers beyond the usual update. The Android app goes to 1.3.1.

### Added
- **CodeQL code scanning** (`.github/workflows/codeql.yml`): GitHub's static analysis of the JavaScript and of the workflow files, on every push to the mirror and on Wednesdays. Findings appear under Security → Code scanning next to Semgrep's.
- **Property-based tests with fast-check** (`fuzz/properties/`), next to the weekly Jazzer.js fuzzing: a class list written as CSV is read back exactly, rendered Markdown never carries scripts or script links, and encrypted data is refused after any changed bit. They run on every push to the mirror that changes `server/` or `fuzz/`. fast-check, like Jazzer.js, is installed in CI only; the app still has no dependencies.
- **GitHub releases with SLSA provenance** (`.github/workflows/release.yml`): each `v…` tag that reaches the mirror gets a GitHub release with the source archive, its SHA-256 and a signed provenance file made by the OpenSSF SLSA generator. The Codeberg release and the signed tag stay the ones servers use.
- **Gradle wrapper check on every push** (`.github/workflows/gradle-wrapper.yml`), so the one binary in the repository is checked against Gradle's published checksums on every commit, not only when `android/` changes.
- `scripts/pin-images.sh`: pins the `Dockerfile`'s base image to its digest (`--check` for the tests, `--update` for a new digest of the same tag).
- `tests/supply-chain.test.js`: every GitHub Action pinned to a commit, CI installs only from lockfiles and hashes, the base image pinned by digest.
- **A new Android version for every app change** (`scripts/check-android-version.mjs`): a pull request that changes anything that goes into the Android app must raise `versionCode`, change `versionName` and add the store change notes in English, French, German and Luxembourgish, or Codeberg's *Tests* check fails and it cannot be merged. Google Play refuses an upload with a versionCode it has seen before. `android/release.sh` checks the same against the last `app-v…` tag before it builds. Tests in `tests/android-version.test.js`.
- **Android app 1.3.1 (versionCode 7)**: the changes since app 1.3.0 – the name written Dyson-Nestbox (website 1.33.1), connecting to schools with either spelling, the newer Kotlin build settings (1.33.0) – get their own version, with change notes in four languages and a build entry in the F-Droid recipe. Publish it with the steps in `docs/developers/android-app.md` ("Publishing"): tag `app-v1.3.1`, `android/release.sh`, then Codeberg, F-Droid and Google Play.

### Changed
- **Pinned by hash:** the fuzzing tools install with `npm ci` from `fuzz/package-lock.json` (now committed), mobsfscan from `.github/requirements/mobsfscan-requirements.txt` with `--require-hashes`, and the `Dockerfile` base image by digest. Dependabot proposes updates for all three; base-image digests weekly.
- `docs/security/threat-model.md`: the Scorecard table explains each check as it now stands. `docs/security/fuzzing.md`: the three layers of fuzzing. `docs/developers/releasing.md`: the digest step and the GitHub release.

## [1.33.1] – 2026-12-13

**The name is now written Dyson-Nestbox everywhere**, with a hyphen, in all six languages. No database changes; nothing to do on servers beyond the usual update.

### Changed
- **Dyson-Nestbox, always with the hyphen.** Every place people read the name now says Dyson-Nestbox: the app's pages, the title bar, e-mails and their sender name (unless `MAIL_FROM` is set), notifications, letters, the printable guides and their PDF details, the documentation, the legal texts, the practice apps, the command-line tools and the copyright line in every source file. Where the short name "Nestbox" stood on its own ("the Nestbox server", "join from their own Nestbox", the colour scheme "Nestbox (default)", the chart line in Server status), it is now Dyson-Nestbox too.
- **Home-screen names.** The website added to a phone's home screen, the iPhone app (next build) and the Android app (next build) are labelled Dyson-Nestbox instead of Nestbox or Dyson Nestbox. On small phones the label may be shortened.
- **Logo and store graphic.** The wordmark (`web/icons/wordmark.svg`) shows Dyson-Nestbox on one line, and the store graphic for F-Droid and Google Play (`featureGraphic.png`) is redrawn with the hyphen.
- **Two-step sign-in apps** show Dyson-Nestbox for codes set up from now on. Codes already set up keep working and keep their old label until set up again.

### Unchanged on purpose
- **What programs recognise stays the same**, so nothing breaks: `/.well-known/dyson-nestbox.json` still says `"app": "Dyson Nestbox"` (the Android and iPhone apps already installed check this exact value; from their next builds they accept both spellings), the `X-Nestbox` request header, the apps' user agent `DysonNestboxApp`, the package and bundle ID `fr.dysonnestbox.app`, addresses, file names and folders (`dyson-nestbox`), and the iPhone project's internal name.
- Earlier entries in this changelog keep the name as it was written at the time.
- `NOTICE` keeps its example "Nestbox for <your organisation>": it is the kind of different name others should use for their own versions.

### Fixed
- `scripts/check-guides.mjs --stamp docs/guides/pdf/admin.fr.md` stamped the guide `docs/guides/admin.fr.md` instead of the printable one, because both have the same file name. A path with a folder now means exactly that file, and the "out of date" message shows the full path. Test in `tests/guides.test.js`.

## [1.33.0] – 2026-12-13

**Every guide in English, French, German and Luxembourgish**, kept up to date by the tests, and work towards the [OpenSSF Best Practices](https://www.bestpractices.dev/projects/18089) gold badge: copyright lines in every source file, a test that calls every route with odd input, branch coverage above 80 %, the badge criteria checked on every build, and written rules for reviews, two-factor sign-in and security reviews. No database changes.

### Added
- **The guides in four languages.** The 19 guides that were only in English – teachers, admins, the library, phonics, reading books, home learning, curriculum, rooms, clubs, cover, forms, home reading, learning plans, moving up, seating and praise, styles, training, and reading and seeing settings – now also exist in French, German and Luxembourgish (staff addressed with *vous / Sie / Dir*), using the same words as the app's buttons. The Luxembourgish texts would benefit from a native speaker's review.
- **Guides open in your language.** The help links in the app (ⓘ *How this works*, the guide for your role, the printable guides) open the guide in the language you use Dyson Nestbox in, at the same section. Every guide page shows its other languages at the top.
- **Translations kept up to date** (`scripts/check-guides.mjs`, run by `npm test`): every translation records which English text it was made from; when the English changes, the tests fail until the French, German and Luxembourgish are updated and stamped. `--changes` shows what changed in the English since a translation was made. It also checks that every section the app links to exists in every language. See *Keeping the guides translated* in the translating guide.
- **The badge criteria on every build** (`tests/badge-criteria.test.js`): one check for every OpenSSF Best Practices criterion whose evidence is in the repository – licence and copyright lines, the coverage limits, the review and two-factor rules, TLS settings, security headers, the date of the last security review and more. A change that would break an answer fails the pull request, named by its criterion.
- **Weekly badge check** (`.github/workflows/badge.yml`, `scripts/badge-status.mjs`): compares the live badge on bestpractices.dev with the level recorded in `.bestpractices.json` (silver) and lists the gold criteria not yet met.

### Fixed
- **Library imports: dates a day early.** A date written like "7 Dec 2026" in an imported library spreadsheet was saved as 6 December on a server running in Luxembourg time (it was read as midnight UTC). Dates are now read in the server's own time zone.
- **A broken cookie no longer stops a browser from using the site.** A cookie with a broken `%`-escape (for example one set by another site on the same domain) made every request from that browser fail with a server error; it is now kept as written and ignored.
- **Training leads and plan leads:** saving the list with anything other than a list of people answered a server error; it now answers "bad request" and changes nothing.

### Tests and checks
- **Route sweep** (`tests/route-sweep.test.js`, part of `npm test`): every one of the server's API routes is called as a visitor, pupil, parent, teacher and admin with empty, plausible, wrongly-typed and broken input and with ids that do not exist – over 10,000 calls – and must never answer with a server error. It found the last two fixes above.
- New unit tests for the book importers (Project Gutenberg, ZIP files), the library importers (ISBN look-up, MARC, spreadsheets, CSV), the class-list sources (CSV, iSAMS, OneRoster) and the HTTP helpers and configuration.
- **Coverage limits:** `npm run coverage` now fails below 80 % of the server's branches or 90 % of its lines (1.33.0: about 82 % and 97 %); the GitHub mirror runs it on every push.
- **Copyright lines:** every source file (code, styles, pages, workflows) starts with `SPDX-FileCopyrightText` and `SPDX-License-Identifier` lines, and `npm run lint` checks them.
- The style check skipped every folder named `pdf`, so the server's own PDF code (`server/pdf`) was never checked; it now skips generated folders by their path. Found by the badge criteria test.
- Documentation pages: a line that is only an HTML comment is hidden, and a heading can keep a fixed anchor (`## Titre {#anchor}`).
- GitHub Actions updated to their latest releases, still pinned to commits (checkout 7.0.1, setup-node 7.2.0, setup-java 6.3.0, setup-python 7.1.0, cache 6.1.0, upload-artifact 7.0.2); each commit was checked against its release tag. Dependabot no longer proposes a new major Node.js version for the container image.
- Android: the Kotlin JVM target uses the `compilerOptions` settings, which Kotlin 2.5 requires (the old `kotlinOptions` line stopped Dependabot's update build).

### Documentation
- [Reviewing a pull request](docs/developers/code-review.md): what a reviewer checks before approving.
- [Security reviews](docs/security/reviews.md): every review so far – what was looked at, what was found and fixed, and how (with an AI assistant, checked by a maintainer).
- GOVERNANCE.md: two-factor sign-in (an authenticator app or a security key, never SMS) is required on every account that can change the code or a release.
- Making a release: the dynamic analysis, the badge criteria and the translations to check before every release.
- Translating: how guide translations are stamped, checked and updated.
- CONTRIBUTING.md: the test rule, the coverage limits, and where to find **good first issue** tickets.
- NOTICE: the SPDX lines, and the practice apps included under the EUPL-1.2 like the rest of the project.

## [1.32.0] – 2026-12-13

Groundwork for the [OpenSSF Best Practices](https://www.bestpractices.dev/projects/18089) silver badge, and an optional Security checks card on the sign-in page. No database changes.

### Added
- **Code style checked on every pull request:** `npm run lint` (`scripts/check-style.mjs`, also part of `npm test`) checks every JavaScript, shell, YAML, CSS, Kotlin and Swift file: LF line ends, no trailing spaces or tab indentation, every JavaScript file parses, no `eval()`, `new Function()` or `debugger`, the SPDX licence line in the project's own code, and a `#!` line and `set -u` in shell scripts. CONTRIBUTING.md now names the style guide for each language.
- **Sign-off check on Codeberg:** every commit of a pull request must carry `Signed-off-by:` with its author's e-mail address (`scripts/check-signoff.mjs`). CONTRIBUTING.md explains what the sign-off certifies (the Developer Certificate of Origin).
- **Security assurance case** (`docs/security/assurance-case.md`): the trust boundaries and what guards each one, secure design principles, countermeasures to the OWASP Top 10, the evidence, and the remaining risks.
- **Uninstalling** (`docs/install/uninstall.md`) for systemd and Docker installs, starting with giving families their children's work; linked from the four READMEs.
- **Roles and continuity** in GOVERNANCE.md: who does what, and which accounts must be held by two maintainers so the project can carry on within a week without one of them (with what is still to do).
- **Security checks card on the sign-in page** (`PROJECT_BADGES=true`, off by default): the project's OpenSSF Best Practices level and Scorecard score, in all six languages, with links to the full results. The server fetches them once a day from the two OpenSSF services (only the project is named, never the school) and keeps the last good answer; the page draws the badges itself, so visitors' browsers contact no other website (`server/badges.js`).
- Dependabot also watches the Android app's libraries.

### Changed
- ROADMAP.md covers the next twelve months (to December 2027) and is reviewed with every minor release.

## [1.31.2] – 2026-12-13

For the [OpenSSF Best Practices](https://www.bestpractices.dev/projects/18089) badge. Nothing changes in the app or the database.

### Fixed
- **LICENSE now holds the full text of the EUPL v1.2** (it had only the licence notice and a placeholder). NOTICE lists the bundled fonts (SIL Open Font License) and links to the EUPL in all EU languages.

### Added
- **Issue templates on Codeberg** (`.forgejo/ISSUE_TEMPLATE/`): bug report and idea, both warning never to post pupil data. CONTRIBUTING already pointed to them.
- `npm run coverage` shows how much of the server the tests run (about 93 % of lines, 74 % of branches).
- README badge for the Best Practices entry, beside the Scorecard badge.

## [1.31.1] – 2026-12-13

### Security
- **Markdown links with control characters** (found by the first weekly fuzzing run): a link written as `j`, NUL bytes, then `avascript:…` got past the renderer's "no `javascript:`" check. It was not exploitable – the documentation pages turn such a link into a link to the source code, and browsers read NUL as `�` – but the renderer now turns NUL into `�` (as CommonMark does) and never makes a link from an address holding a control character. Its default link rule now allows only web, mail, in-page and same-site links, and any scheme name is checked, not only letters (`server/markdown.js`, `server/docs.js`). New regression test in `tests/fuzz.test.js`.

### Fixed
- The WebP fuzz target reported a false alarm for a `VP8X` chunk too short to hold its flags byte; the cleaner was right.
- Each job of the Fuzz workflow now runs the quick check for its own target only (2,000 changes), so a problem shows under the right name.
- Both findings are kept as seeds (`fuzz/seeds/markdown/finding-nul-in-link.md`, `fuzz/seeds/webp/finding-empty-vp8x.bin`), so `npm test` checks them on every pull request.

## [1.31.0] – 2026-12-13

### Added
- **Weekly coverage-guided fuzzing** (`.github/workflows/fuzz.yml`, on the GitHub mirror): [Jazzer.js](https://github.com/CodeIntelligenceTesting/jazzer.js) runs eight targets in `fuzz/targets` for five minutes each every Sunday – the JPEG, PNG and WebP cleaners, the CSV class-list import, Markdown, MARC library import, sealed values and encrypted files – and keeps the inputs that reach new code for the next week. Any input that crashes, hangs or breaks a rule (for example, a location surviving in a cleaned photo, a script link in rendered Markdown, or a changed encrypted file being accepted) is kept as a download. Jazzer.js is installed only in that job, at an exact version; the app still has no dependencies. New guide: `docs/security/fuzzing.md`.
- **`tests/fuzz-targets.test.js`**: runs the same targets on their seeds and random changes in every `npm test`, without Jazzer.js, so a pull request that breaks a target or one of its rules fails on Codeberg straight away.
- **OpenSSF Scorecard** (`.github/workflows/scorecard.yml`): scores how safely the project is built and maintained, on every push to the mirror and weekly. Suggestions appear under Security → Code scanning; the score is published for the new README badge. What each check means for a project whose reviews happen on Codeberg: `docs/security/threat-model.md`.
- **Dependabot** (`.github/dependabot.yml`) on the mirror, for the pinned GitHub Actions, the Docker base image and Jazzer.js. Its pull requests are reminders: copy the change into a Codeberg pull request and close the GitHub one (`docs/developers/working-together.md`).

### Security
- Every GitHub Action in the workflows is **pinned to a full commit** instead of a tag that can be moved, every checkout drops its token once the code is fetched (`persist-credentials: false`), and the Android workflow starts read-only like the others.
- The Android workflow now **checks Gradle's wrapper jar** (the only binary in the repository) against Gradle's published checksums before running it.

## [1.30.3] – 2026-12-12

### Fixed
- **The Android app's build on the GitHub mirror** (first run after 1.30.2 moved it there) stopped in `android-actions/setup-android`, which asks for the retired SDK package `tools`. The step is gone: GitHub's ubuntu runners already have the Android SDK with its licences accepted. The workflow's actions are updated to the current versions (`checkout@v5`, `setup-java@v5`, `setup-node@v5`), which removes GitHub's deprecation warnings. The website is unchanged.

## [1.30.2] – 2026-12-12

### Security
- **AES-GCM authentication tags are fixed at 16 bytes** (Semgrep `gcm-no-tag-length`). Before, Node would also have accepted a shorter tag, so a sealed value (notes, concerns, PINs, settings) or a stored file chunk that had been cut short could pass a much weaker integrity check. Every encryption and decryption now fixes the length, and anything too short is refused before decrypting. Existing data is unchanged and still opens.
- **Scanner findings from the GitHub mirror, triaged**, each decision recorded in *docs/security/threat-model.md*:
  - Both routers (pages and API) match an address part by part instead of building a regular expression from each route – the same result as before for all 132 page routes and 399 server routes.
  - Every random number comes from the secure generator (quizzes, avatars, seating plans, backup spot-checks, the practice apps); the seating and backup shuffles are now fair.
  - A new test, `tests/regex-safety.test.js`, fails on any regular expression with nested repetition (the shape that can freeze a server on unlucky input); it replaces Semgrep's very noisy `regex_dos` rule, now excluded.
  - False alarms made clear in the code: the labels of keys derived from `SECRET_KEY` are named in one place (`PURPOSE`, keys unchanged), the catalogue User-Agent is `CLIENT_NAME`, and static files' cache tags use SHA-256 instead of SHA-1.
  - `android/.mobsf`: mobsfscan skips test and debug code, and two rules that cannot apply (SafetyNet needs Google services; certificate pinning cannot work with any school's own server), each with its reason.
  - **Android app (next build):** its screens get an empty task affinity, so another app cannot slip its own screen into Dyson Nestbox's task and pretend to be it (task hijacking, StrandHogg 1.0/2.0). Android 10 and later block this anyway; this protects Android 8 and 9.
  - **Known, to be fixed in app 1.4.0:** in the Android app, the YouTube and Vimeo players of class videos can reach the app's JavaScript bridge (mobsfscan `android_kotlin_webview`). Every bridge call checks the school's address, but that check sees the page, not the frame inside it. App 1.4.0 will use Android's web message channel, which only frames from the school's address receive.

### Fixed
- **Tests on Node 24:** the 1.30.0 test for upgrading the users table expected the quick in-place change, which Node 24's SQLite does not allow; the table is then rebuilt, which works (the test now accepts both, and still checks the result). All tests pass on Node 22 and Node 24.
- `scripts/tag-release.sh` says plainly when the release pull request has not been merged yet, instead of naming the previous version's tag.

### Changed
- The Android app's build workflow moved from `.forgejo/workflows/` to `.github/workflows/`: Codeberg's shared runners do not offer the machine it needs (it showed a warning there and never ran), while the GitHub mirror does. Its artifact upload uses the current `upload-artifact@v4`.

## [1.30.1] – 2026-12-12

### Added
- **Working together safely.** With two or more people changing Dyson Nestbox, every change now goes in through a pull request on Codeberg, so one person's change cannot quietly break another's:
  - **Tests on every pull request** (`.forgejo/workflows/test.yml`): Codeberg runs `npm test` and the translation check on each pull request and each push to `main`, on its free shared runners (switch on *Actions* in the repository's settings once). A red result can block the merge.
  - **`npm run i18n -- --strict`** also fails when a sentence is still the English copy that `--write` puts in, so nothing reaches `main` untranslated.
  - **`scripts/apply-release.sh`** now puts a release zip on its own branch (`release/X.Y.Z`) instead of `main`, after the same check that it would not undo anything changed on Codeberg, and prints the commands and the link to open the pull request.
  - **`scripts/tag-release.sh`**, after the release pull request is merged: brings `main` up to date, checks the version and the changelog, checks that Codeberg's tests passed on exactly that commit, then signs and pushes the tag and makes the Codeberg release.
  - New guide *docs/developers/working-together.md*: setting up Codeberg (Actions, a collaborator, protecting `main` and the release tags), the everyday branch → pull request → review routine, what to do when `main` moved, the files that clash most and how to keep them easy to merge, and who can sign releases (servers trust only the keys in their own `allowed_signers`, never one added in a pull request).

- **Two equal maintainers, each with their own release key.** James and Alek can both review, approve, change settings and sign releases – never with a shared key. `deploy/update.sh` now knows a list of maintainer fingerprints (`RELEASE_KEY_FPS`): a new server trusts each published maintainer key after checking it on its own, and ignores any other line in `deploy/allowed_signers` (before, only the first key was checked and the whole file installed). New **`deploy/trust-signer.sh`** lets a server admin list, add (`SHA256:…`, taken only from the installed `deploy/allowed_signers`) or remove a maintainer's key; it refuses to remove the last one. `SECURITY.md` lists each maintainer's fingerprint, the new `MAINTAINERS.md` lists the maintainers, and `GOVERNANCE.md` gives them equal say (with two maintainers a decision needs both; the founder no longer breaks ties); the working-together guide explains how Alek's key is added and checked, and how to give both of you equal access on Codeberg (administrator now, or an organisation that owns the repository).

### Changed
- CONTRIBUTING, the pull request checklist and the release guide describe the pull-request routine; changelog lines now go under `## [Unreleased]` until a release.

## [1.30.0] – 2026-12-12

### Added
- **IT admin role.** A new role for whoever looks after Dyson Nestbox – a technician, the IT coordinator or an outside company. An IT admin sees only **Health**, **Server status** and **problem reports** (with their screenshots): no classes, pupils, families, messages, concerns, settings or activity log. The server refuses every other request for them, so no page can show them school data by mistake. Two-step sign-in is required. Add them in **Admin → Staff → Add staff → Role: IT admin**; the form hides the classes and staff rights that do not apply.
- **Problem reports and server alerts go only to the IT team:** IT admins, and any admin ticked as **Also gets problem reports and server alerts (IT team)**. With nobody in the IT team they go to all admins, as before. **Admin → Health** shows who receives them, and the **🐞 Report a problem** window now says the report goes only to the school's IT team (button: **Send to the IT team**).
- **Staff can be required to sign in with the school's Microsoft or Google account.** **Admin → School settings → 🏫 How staff sign in → Staff must use the school's account.** Then staff (including IT admins) cannot sign in with a password, emailed sign-in links and password resets are not sent to them, and their invitations show the Microsoft/Google buttons instead of *choose a password*; staff signed in with a password are signed out once. Someone invited can accept the invitation just by signing in with the school account. **Parents and pupils are not affected**, and admins who use two-step sign-in keep their password as a way in if Microsoft or Google is down. It can only be switched on once the school's Google domain or Microsoft tenant and the server's keys are set up, and it is recorded in the activity log. In the Android app 1.3.0 school sign-in does not work yet, so staff use the browser.

### Fixed
- **School settings** and the **task editor** stopped loading for people using Dyson Nestbox in Portuguese or Italian (the language tabs only exist for English, French, German and Luxembourgish); they now open on the English tab.
- The device check's upload test works for IT admins.

### Changed
- Existing databases are upgraded in place to accept the new role (with a full table rebuild as the fallback if SQLite refuses), and checked afterwards.
- Admin guide, staff sign-in guide, the printable admin and teacher guides (EN, FR, DE, LB), the parent guides (six languages), privacy notices (EN, FR, DE, LB, PT), the GDPR compliance document (EN, FR, DE, LB), the DPIA (risks 46 and 47, risk 11), record of processing, *Who sees what*, the API reference and the debugging guide describe IT admins and school sign-in.

## [1.29.1] – 2026-12-11

### Added
- **Screenshots in problem reports.** **🐞 Report a problem** can now carry a screenshot: **📸 Take a picture of this page** on a computer (the browser shares this tab once, takes one frame and stops), or **🖼 Add a screenshot** made with the device's own buttons (phones, tablets and the Android app). Then **⭕ Circle** or **✏️ Draw** on what is wrong, **⬛ Hide** names, photos or anything private, **↩ Undo**. The sender must tick that nothing private is visible. Only the finished picture is sent, as a new JPEG without metadata, stored encrypted; only the school's admins and the sender can open it; it is deleted with the report, and a picture that was never sent after a day. Admins see it in **Admin → Health → Problem reports** and click it to open it full size.

### Changed
- Parent guides (six languages), admin guide, *Who sees what*, retention schedule, DPIA (risk 45) and the debugging guide mention screenshots.

## [1.29.0] – 2026-12-11

### Added
- **Home learning: live lessons.** A teacher can teach a class online, for example on a snow day or during a lockdown: **📡 Live lessons** on the class page, to start now or plan for later (families are told). Pupils join from home with their home sign-in card, from a red **Live lesson now** tile; families see it on their feed. The teacher sees every pupil whose camera is on. Pupils see only whoever presents – the teacher (camera or shared screen) or one pupil the teacher chooses – never each other. **All control is with the teacher:** who speaks, who presents, muting everyone, lowering hands, asking for or turning off a camera, closing the lesson to newcomers, taking a pupil out (they cannot come back unless let back in), ending it. Another teacher of the class can take over. Each pupil connects only to the teacher's browser (a star), which passes on the presenter's picture and mixes the sound, so nothing is decided by the pupils' devices. The camera is the pupil's choice each time, microphones are off until the teacher allows, and **nothing is recorded**: the picture and sound never pass through or onto the server. The school keeps the lesson and a register (who joined, first and last seen) for 90 days. Uses the same STUN/TURN server as video meetings; feature key `live`. Up to 40 people; the page shows how much the teacher is sending.
- **Server status** (**Admin → Server status**): processor (the whole server and Nestbox), memory, free disk space with the size of the database, files and backups, network in and out, response delay, and people signed in, in live lessons and in video meetings – now, and as graphs for the last hour or 24 hours (one point a minute, kept across restarts), with a table view and advice. Numbers only, no personal data. Admins get an email when the disk is nearly full or the processor or memory stays very high for 10 minutes, at most once every 6 hours (platform admins on shared servers).
- **Debugging help for developers:** every main module now starts with how it works and a *DEBUGGING* note; `NESTBOX_DEBUG=live,monitor,mail,jobs` adds log lines (never personal data); `localStorage.nestboxDebug = 'api'` logs every API call in the browser; `npm run errors -- <code>` shows where an error code is raised and what the browser says; new guide *docs/developers/debugging.md*.
- **Safer releases:** `scripts/apply-release.sh <zip>` brings the copy up to date from Codeberg first and refuses to copy a release zip that would undo a change made on Codeberg after the zip was built (the zip says which commit it was built on, in `.nestbox-base`).

### Changed
- Privacy notices (EN, FR, DE, LB, PT), the GDPR compliance document (EN, FR, DE, LB), the DPIA (risks 42–44), record of processing, retention schedule, *Who sees what*, the parent guides (all six languages), the printable teacher, admin and pupil guides (EN, FR, DE, LB), the admin, teacher and pupil guides and a new *Home learning* guide describe live lessons and server status.

## [1.28.6] – 2026-12-11

### Changed
- **One "View as" menu for staff.** The separate *Parent view*, *Staff view* and *Pupil view* buttons at the top are now one menu, **View as ▾**, with 🏫 Staff, 👪 Parent (only for staff whose own children are at the school) and 🧒 Pupil (only for staff with classes). It goes straight from any view to another – for example from the parent view to a class's pupil view – and ticks the view you are in. In the pupil view's purple bar the same menu also offers 🏡 Family, the class's family view; **🏫 Back to staff view** stays there, and on the board it is still the only button. On small phones the button shows just the current view. Works with the keyboard (arrow keys, Escape) and screen readers.
- Admin and teacher guides and the API reference describe the menu.

## [1.28.5] – 2026-12-11

### Changed
- **Passing a conversation on keeps a copy.** A member of staff who passes a parent conversation on to a colleague now keeps a **read-only copy** of the messages up to the hand-over, marked *your copy* in their messages. They do not see later messages, cannot write in it, add colleagues or translate later messages, and can **🗑 Delete my copy** at any time (recorded in the activity log). The copy is not a second set of messages, only the right to read the earlier ones, so it is deleted with them under the school's message retention. Passing the conversation back makes that person a full member again. The parent still sees who it was passed to; nothing else changes for them.
- Privacy notices (EN, FR, DE, LB, PT), parent guides (all six languages), the teacher guide, *Who sees what* and the API reference say so; the confirmation when passing on explains it.

### Security checks
- **Gitleaks:** a `.gitleaks.toml` with the default rules and a short, commented list of public values that only look like secrets (the Android release certificate's fingerprint, migration and storage names); the workflow uses it.
- **Container image:** npm, npx, corepack and yarn are removed from the image (the server only needs node), so their bundled packages are no longer scanned or shipped; Alpine packages are upgraded at build time, and the security scan always builds on the newest `node:24-alpine`.

## [1.28.4] – 2026-12-11

### Security and privacy
- **A valid photo could keep its GPS location.** JPEG files may put fill bytes (0xFF) before a metadata block, which the format allows; the metadata stripper then gave up and stored the file with its EXIF data. It did the same with any damaged JPEG. It now skips fill bytes, and **refuses** a JPEG it cannot read cleanly instead of storing it (found by the new fuzz tests).
- **Nothing after the end of a JPEG is kept.** Phones append a "motion photo" video, a depth or gain map or a maker's trailer after the picture, and these can carry a location; they are now cut off at the end-of-image marker, with the index that points to them. Metadata between the scans of a progressive JPEG is removed too.
- An encrypted file cut down to an empty-looking one was read as empty without an error; it is now refused like any other damaged file.

### Tests and checks
- **Fuzz and property tests** (`tests/fuzz.test.js`, run by `npm test`, no dependencies): file-type detection, the JPEG/PNG/WebP metadata strippers, CSV import, the Markdown renderer, sealed secrets and encrypted files. `FUZZ_RUNS` and `FUZZ_SEED` for long or repeated runs.
- **Security workflow for the GitHub mirror** (`.github/workflows/security.yml`): Semgrep, Gitleaks, Trivy and a short fuzz run on every push; a long fuzz run, an OWASP ZAP baseline scan of a demo server and mobsfscan on the Android app every week.
- A test for uploads: JPEGs with fill bytes or a motion-photo trailer are stored without their location; an unreadable one is refused.

## [1.28.3] – 2026-12-10

### Added
- **GDPR compliance document** – `docs/legal/compliance.md`, in English, French, German and Luxembourgish: how Dyson Nestbox meets each GDPR duty article by article (principles, legal basis and consent, people's rights, privacy by design and security, processors and transfers, records, DPIA, breaches, DPO), the Luxembourg rules (CNPD law, Civil Code art. 372-1, ePrivacy, accessibility law of 28 May 2019, e-commerce law), and checklists of what each school and each host must do. Linked from the legal overview, the documentation index, the admin guide and the *What Dyson Nestbox stores* page (in the reader's language).

## [1.28.2] – 2026-12-10

Security and GDPR release, following the security and GDPR review of 1.28.1. **Install it soon**: after updating, every admin, safeguarding lead, learning-plan lead and all-classes member of staff who has not turned on two-step sign-in can only set it up, and admins are signed out after 2 hours without use.

### Security
- **Two-step sign-in is enforced once, for every page and app**, in the request pipeline. It is required for admins and platform owners, for **safeguarding leads, learning-plan leads and staff who see every class**, and for **all staff** if the school chooses (**Admin → School settings → 🔐 Two-step sign-in**, which also lists who has not turned it on). Until it is on, the account sees only the page to set it up; e-mailed sign-in links never replace it. Before, admins without it could still read message threads, learning plans and safeguarding concerns.
- A session counts only if it proved the second step. People who use two-step sign-in type their code after **Sign in with Google/Microsoft** too; staff without it may count the school's own sign-in service's second step (`amr: mfa`), admins never.
- Setting up, moving or turning off two-step sign-in needs the **password** (and a current code when it is on); the new key replaces the old one only after its first code. Turning it on signs out every other session. Each code works **once**.
- **Admin sessions** end after 2 hours idle (12 hours at most).
- Sign-in gives the same answer, in the same time, for unknown, wrong and locked accounts (a lock is shown only to someone who knows the password).
- **WebP photos** now lose their EXIF and XMP data (they could hold a location), like JPEG and PNG. A **video** is shown only after processing; a video or recording whose processing fails is **deleted** instead of being kept with its metadata, and uploads left unprocessed by a restart are processed (or deleted) at start-up.
- **Safeguarding concerns and parent-meeting notes are encrypted at rest** (AES-256-GCM), like learning plans; existing ones are encrypted at the first start. Opening the concerns list and downloading a concern are written to the activity log. A concern links only to work from the same school.
- Pupils' picture passwords and PINs use the operating system's secure random numbers.
- A broken %-escape in an address answers 400 instead of a server error.
- School settings warn while class QR codes work outside the school's network.

### GDPR and legal
- **Safeguarding concerns:** **⬇️ Download for the safeguarding record** gives the school a copy for its own child-protection file, and closing a concern reminds the lead to do that first. The 90 days before deletion now count from closing (before: from the report – a concern closed late could be deleted at once).
- **♿ Accessibility statement** (Admin → School settings), following the official Luxembourg template (law of 28 May 2019, EN 301 549): status, preparation, the school's list of problems in up to six languages, a contact and the enforcement procedure (SIP, Ombudsman). Published at **Accessibility statement** at the bottom of every page (`GET /api/public/accessibility`, `PUT /api/admin/accessibility`).
- **🔒 My privacy** for pupils: privacy explained in short, child-friendly sentences that can be read aloud (GDPR art. 12).
- Legal notice: a school's own notice always names the school (anonymous publication is only for a private person, in the server settings); texts now cite the Luxembourg law of 14 August 2000 as well as the French LCEN. The privacy page links to cnpd.public.lu.
- Legal templates: privacy notices updated in EN, FR, DE and LB, and a new **Portuguese** privacy notice; DPIA risks 3 and 5 updated and 39–41 added; retention schedule, record of processing, threat model and hardening checklist updated.

## [1.28.1] – 2026-12-09

### Added
- **⚖️ Legal notice in School settings.** Admins can now give their school's own host and/or publisher (name, address, phone, director of publication, contact e-mail – or anonymous publication by a private person) under **Admin → School settings → Legal notice**, without access to the server. The server's `LEGAL_…` settings stay the default for every school; on a server with several schools, each school's notice shows its own details. Changes are written to the activity log (`PUT /api/admin/legal`).

### Fixed
- The legal notice in a demo session showed the main school instead of the demo school.

## [1.28.0] – 2026-12-09

### Added
- **🖌️ Styles.** Besides its colours, a school can now offer styles that change shapes, type, spacing and the top bar: **Calm** (flat and quiet), **Compact** (dense, for desks; staff and families), **Playful** (chunky and round), **Notebook** (paper, ink and a serif), **Clear** (high contrast with Atkinson Hyperlegible, always light) and **Night** (always dark; staff and families). Admins tick which ones people may choose and set a default for staff and families and one for pupils (**Admin → School settings → Styles**, with *Try it here*). Each person can pick their own under **Settings → Style**, saved with their account. The reading settings (dyslexia font, larger text, contrast, less movement) work with every style.
- Fonts are served from the school's own server (SIL Open Font License), only downloaded when a style uses them.

### Unchanged
- **Classic – the look Dyson Nestbox has always had – stays the default** for everyone until an admin chooses otherwise.

## [1.27.0] – 2026-12-09

Ideas from the other Tes school apps (Clubs and Events, Learning Pathways, AssetWhere, Class Charts, Safeguarding Training), written fresh for Dyson Nestbox; there is no connection with Tes.

### Added
- **⚽ Clubs.** Clubs with places, a waiting list, repeating sessions (every week, every two weeks, or once; school closures skipped) and a register for each session (present, late, absent, excused). Families ask for a place for their child and see their number on the waiting list; when a place comes free the first child waiting gets it and the family gets an e-mail. **Families of a child marked absent today get an e-mail at once.** Cancelled sessions are e-mailed. CSV of the register. Children see *My clubs*. No payments.
- **🧩 Learning plans.** Individual plans for children who need extra support: strengths, what is hard, what helps, support, targets (with the child's own words, how staff will help, how they will know) and reviews. **Encrypted in the database**, opened only by the child's staff, plan leads (chosen by admins) and admins, **every opening logged**; shared with the family only on purpose (they can comment; staff-only notes stay hidden); the child can see their own targets. Reminder a week before the review date.
- **⭐ Praise** in the school's own words (or *Kindness, Effort, Teamwork…*) for one child or several. Children see theirs on the home screen; families see what is shared. **No totals, points, rankings or league tables.** Teachers privately see who has not been praised this week.
- **🪑 Seating plans** per class: desks on a grid, tap a child then a desk, mix up, print, and **praise mode** – tap a child at their desk.
- **🔧 Faults** on rooms and equipment, with a photo and "out of use" (for equipment, how many). Out-of-use rooms and items cannot be booked until fixed. **Caretakers** (chosen by admins) and room managers get an e-mail, assign, and close; the reporter is told.
- **🎓 Training and policies.** Policies to read and training to do, for chosen roles, renewed every so many months; staff press *I have read and understood it* or record training with an optional certificate; training leads record a session for several people, see everyone's status (CSV) and staff get one reminder e-mail a week when something is overdue or due soon.
- The demo school has clubs, a shared learning plan, praise, a seating plan, faults and training records.

### Privacy
- Privacy notices (EN, FR, DE, LB), record of processing, retention schedule and DPIA (risks 35–38) updated. **Learning plans can hold special-category data**: schools confirm the art. 9 legal basis with their DPO before using them (placeholder in the notices).
- Parent guides in six languages describe clubs, praise and learning plans.

## [1.26.0] – 2026-12-09

### Added
- **🚪 Rooms and equipment** (staff only, Admin → Features, on by default). Staff book the hall, the computer room, the iPad trolley or the Bee-Bots by period (or any times), once or every day, week or fortnight until a date – closed days are skipped. A clash books nothing for that day and suggests up to three free rooms of the same type. Equipment can have several items (12 of the 24 iPads). Rules per room: needs approval, only some staff, at most so many weeks ahead, hours a week for each person. Room managers (chosen by admins) add rooms and equipment with a **photo, a description or just a name**, set the school's periods and closed days, and approve requests. E-mails for requests, answers, cancellations, closures and an optional reminder the day before; bookings are in the private calendar link. The idea comes from school room-booking systems such as Tes Room Booking; there is no connection with Tes.
- **The usage map** (room managers and admins): for each room and item, how much of each weekday and period was booked (a heat map, with the percentage written in every square), the most used rooms and equipment, how often staff were turned away because something was taken, requests not accepted, and times nothing of a type was free. CSV export. Bookings and these records are deleted a year after the day.
- **Safe videos.** In a class's Videos, paste a **YouTube or Vimeo link** and press Check: the school's server asks YouTube or Vimeo (oEmbed) whether the video exists and may be shown elsewhere, and copies its title and picture. Children see only that picture until they press play; then the privacy-enhanced player (youtube-nocookie.com, or Vimeo's with do-not-track) plays **only the chosen part**, and Dyson Nestbox closes it when that part ends and shows the teacher's questions. Files on the school's server get the same start and stop. Every video can have a subject, notes for staff and questions for the end. Dyson Nestbox never covers or blocks anything inside the player (YouTube's terms forbid it), so adverts chosen by a video's owner may still appear – the guides say so and recommend files for the youngest children.

### Changed
- **Children see a video only after a member of staff has ticked** *I have watched all of this part of the video and it is suitable for this class* (who and when are kept and shown). A new start or stop time needs a new tick. Videos shared before this version count as ticked by the person who added them.
- The demo school has rooms, equipment and twelve weeks of bookings, so the usage map has something to show.

### Privacy
- Privacy notices (EN, FR, DE, LB), record of processing, retention schedule and DPIA (risks 33–34) updated: room bookings; and, for YouTube and Vimeo links, that a child's device contacts their player when play is pressed, and that adverts may be shown.

## [1.25.0] – 2026-12-09

Fixes from the weekly review of 9 December 2026.

### Security
- **Library cards can no longer be guessed.** Card numbers were "P" plus the person's number in the database (P00042), so anyone at the self-service station could type numbers, see a child's books and borrow in their name – and the family could be asked to pay for a lost book. New cards are **random**: "N", eight digits and a check digit. Cards made here before were given new numbers by the update: **print the cards and class barcode lists again**. Imported numbers (Reading Cloud…) are flagged on the card page with **🔀 Give these cards new numbers** (`POST /api/lending/cards/reissue`).
- **The station keeps the reader itself.** Who scanned their name a moment ago, and the book waiting for a name, are kept on the server for each station (30 seconds) – a reader or book sent by the browser is ignored. After ten unknown codes in a minute the station waits. *That's not me* and *Cancel* tell the server (`POST /api/kiosk/forget`).
- **Translation only of what you can read.** `POST /api/translate` now takes `{ kind: message | news | form, id, to }`; the server reads the text and checks the person may see it. Free text is refused, children cannot translate, the cache is kept per school, and the answer no longer says whether a text was translated before.

### Changed
- **Trip forms changed after families answered.** Each answer now keeps the version of the form and a copy of what the family agreed to (day, times, place, cost, text). When staff change any of these after answers, the form gets a new version, those answers stop counting (**↻ Changed – asked again**), and each family who answered gets an e-mail (six languages) asking them to read it again and confirm. Staff can now **✏️ Change** a form on its page; the questions stay locked once anyone has answered. The CSV shows which version each answer agreed to.
- **Google Books**: only the facts about a book (title, author, publisher, year, price) are taken – no longer its descriptions or cover pictures, which Google's API terms do not allow keeping. Descriptions or covers taken from Google before can be replaced by editing the book.
- **iSAMS**: the Batch API now authenticates with the key's **client secret** (an OAuth2 token from iSAMS, as iSAMS requires since 2 November 2026; new field under Admin → Import and iSAMS). Without it, a refusal says the secret is needed. The secret never goes in an address.
- **Cover**: when a class teacher gives cover, the school's admins get an e-mail.
- **Teachers' recorded voices**: the phonics page and the privacy notices (EN, FR, DE, LB) say that recording is voluntary, who hears it and how to delete it.
- Book ZIP files are unpacked in Node's worker pool, not on the main thread.
- The starter-books builder downloads from a Project Gutenberg **mirror** (default gutenberg.pglaf.org) instead of www.gutenberg.org web paths, as Project Gutenberg's robot policy asks; its comment said otherwise.

### Documentation
- Privacy notices (EN, FR, DE, LB): the self-service station's pass cookie is named next to the sign-in cookie; teachers' voice recordings. Library guide: random cards, and check the school's own rules before asking families to pay. Admin guide: AI literacy for staff using translation; cover e-mail. Translation guide: run LibreTranslate on the same machine or behind HTTPS; a hosted EU option with a processor agreement; what can be translated. Install guide: a separate TURN server on port 443 for networks that allow nothing else. Credits: trademarks of their owners, no affiliation. Releasing guide: the Gutenberg mirror. ROADMAP header.
- **Versions without their own tag.** 1.20.0 and 1.20.1 were released inside the signed tag v1.21.0, and 1.22.0 and 1.23.0 inside v1.23.1 (as were 1.13.0, 1.14.0, 1.16.1, 1.16.5, 1.18.0–1.18.2 and 1.19.1 inside the next tag). Published tags are never moved; from 1.25.0 every version gets its own signed tag.
- The Google Play button stays on: the testing listing is public so that testers can find the app.

## [1.24.0] – 2026-12-08

### Added
- **📖 Decodable stories** (Phonics → Stories): short books for every set in English, French, German and Luxembourgish (6–7 each), where every word uses only the sounds taught so far or a tricky word already taught – a test checks each one. Read them big on the board, a page at a time: tap a sound to hear it in the teacher's voice, tricky words are marked. Children find the stories of their set on their phonics page (a star for the ones they have read, counted as practice). Teachers **write their own**: as they type, words using sounds not taught yet, and words to check, are listed. Any story can be hidden from children and printed as a little book.
- **🖨️ Phonics printables** (Phonics → Print): a sound mat (every sound up to a set, with picture), sound cards (eight to a page), word cards with sound buttons, and tricky word cards – our own emoji pictures, A4, colour or black and white.
- German phonics: the sound **p** (set 3) with *Papa* and *Pirat* – it was missing.
- **🏡 Home reading** (feature `home_reading`): families tap **We read together tonight** to note the book, about how long, how they read and a word for the teacher; children note their own on **My reading**. The class tab **Home reading** shows each child's days, minutes and books finished, lets the teacher write a word back and mark entries seen. **Reading challenges**: books for the class together (and, if wished, for each child) between two dates, counting finished books from the record and/or library books brought back – children and families see the class total and their own books, never a ranking. **Books you might like**: school library books a child has not read – same author or series, same subjects, liked in the class, on the shelf first – worked out on the school's own server. Entries are kept one year.
- **📋 Trip and activity forms** (feature `forms`): staff ask families about a trip, activity or club – *may my child take part?*, *I have read this*, or only questions (yes/no, a choice, a written answer); one parent or every parent with parental responsibility answers. Families get an e-mail (six languages) and answer on their child's page, typing their name as signature; they can change their answer until the form closes. Staff see who has answered, send a reminder (and one goes automatically the day before the deadline), record paper slips, print the list and download a CSV. Staff are warned not to ask about health. Forms and answers are deleted 90 days after the day.
- **🧑‍🏫 Class cover**: a class teacher or an admin gives a class to a colleague or supply teacher **until a date** (at most 120 days). From the first day the cover teacher sees the class like its own teacher; after the last day the place goes by itself (checked every minute and at sign-in). Admins can **pause** a supply teacher's account after the last day; a new cover or **Open the paused account again** opens it. Cover teachers see *You are covering … until …*; editing a class's staff never turns a cover into a permanent place.
- **⬆️ Move classes up for the new year** (Admin → Classes): every class in one step – moves up to a new class (with new teachers; the phonics set carried on) or keeps going under a new name, leaves the school, or stays; children staying down a year, going with another class or leaving are picked one by one. A summary comes first; last year's classes are archived with the year in their name; new and renamed classes get new class QR codes.
- **Setup wizard: where class QR codes may be used** – only on the school's network (the network the computer is on is suggested) or *Anywhere – skip this for now*, so a photo of a class QR poster need not work from home.
- **🌐 Translate** (feature `translate`): under messages, news and trip forms, with a translation service the school runs itself – [LibreTranslate](docs/install/translation.md) (`LIBRETRANSLATE_URL`, `LIBRETRANSLATE_KEY`; `http://` only on the school's own network). Nothing is translated unless someone asks; each translation is marked as a machine translation; texts are kept 30 days so the same text is not sent twice. Luxembourgish readers choose French or German when the engine has no Luxembourgish.

### Changed
- The `hidden` attribute now always hides, also on elements laid out with flex or grid.
- Guides: phonics, home reading, forms, cover, moving classes up and translation (new); teacher, admin, parent (six languages) and pupil quick card; teacher, admin and pupil printable guides (four languages); configuration; API reference; privacy notices (EN, FR, DE, LB), record of processing (purposes 10–13), retention schedule, DPIA (risks 27–30); "What Dyson Nestbox stores".

## [1.23.1] – 2026-12-08

### Added
- **Please don't share other children's photos.** Under every class story with children in it, families now read: *These photos show other people's children: please don't share them outside Dyson Nestbox.* The parents' letter and the parent guides (six languages) ask the same – not on social media, not in chat groups. Dyson Nestbox cannot stop a screenshot, so families are asked plainly.

## [1.23.0] – 2026-12-07

### Added
- **🔤 Phonics** – learning to read by sounds, in **English, French, German and Luxembourgish** (feature `phonics`, on by default; guide [phonics](docs/guides/phonics.md)).
  - **Our own sequence**: sets of a few sounds each (English 7 sets, 67 sounds, 224 words; French 6/53/138; German 6/55/120; Luxembourgish 6/49/74), tricky words for each set, alien (made-up) words in English, syllables in French, German and Luxembourgish. Every word is written sound by sound and shown with **sound buttons** (dots, lines for letters that make one sound, pale silent letters, linked split sounds). A test checks that every word uses only sounds already taught.
  - **Teachers**: choose the language(s) and set of each class; **🧑‍🏫 On the board** – sound cards, words, tricky and alien words or syllables, with mix, speed round and full screen; **✅ Check a child** sound by sound and word by word (tap once for right, twice for not yet), then the next child; **👥 The class** – each child's set (move one on or back), sounds known, words read, practice this week, groups by set, and **put it in the mark book** as evidence for a curriculum standard; **🎙️ Our voices** – each teacher records the pure sounds and the words, and children hear their own teacher first; **📝 Words** – hide any word, add the school's own (`sh-i-p|🚢`; the set is worked out).
  - **Children**, in class or at home with their own sign-in: 👂 Find the sound, 📖 Read and find, 🧩 Build the word, ⭐ Tricky words, 🔡 Syllables – ten short rounds, the child's own set more often, no timers or rankings, a wrong answer shows the right one. Their voices are never recorded.
  - **Results**: a teacher's check counts over practice; otherwise 4 tries with 8 in 10 right is "practised well". In the mark book (🔤 Phonics view), the report notes, and – as a short summary with a tip for practising at home – on the family's page.
  - Ideas from Read Write Inc. (Ruth Miskin) and Reading Eggs, credited; none of their materials, words or order of sounds.
- Guides: phonics (new), teacher, admin, parent (six languages) and pupil quick card; teacher and pupil printable guides (four languages); API reference; privacy notices (EN, FR, DE, LB), record of processing (purpose 9), retention schedule, DPIA (risk 26), credits.

## [1.22.0] – 2026-12-07

### Added
- **Better book look-ups.** The **Library of Congress** is a new catalogue (many American and British children's books there have a short summary; older books are found under the 10-digit ISBN), and schools that kept the standard list ask it automatically. **Open Library** now also gives the book's description. **Google Books** gives its biggest covers, the whole description and – where it has one – the price in euros; an optional `GOOGLE_BOOKS_KEY` raises Google's daily limit and never leaves the server. The **description** is now the longest one in the book's own language (a full blurb beats a one-line note), and the **covers** are fetched and put biggest first, placeholders dropped; the choice shows where each comes from and its size. Prices in euros are read from French and German records (MARC 020 $c, UNIMARC 010 $d).
- **Lost and damaged library books: what families pay.** Each book has a **price** (typed, imported from a *Price* column or MARC, or looked up). In the library settings the school can **ask families to pay for a book lost while their child had it**, with an optional **admin fee** on top and a price for books without one. **📕 Lost** next to a loan shows the amount, which the librarian can change or leave out; damaged books are charged only when the librarian chooses; **＋ Ask a family to pay** adds an amount by hand. The parents who get the school's bills receive an e-mail in their language (amount written the way their language writes it) and see it on their child's page – **the child never does**. Dyson Nestbox takes no money: the new **💶 Lost books** tab lists what is still to pay, with **Paid**, **Waive**, **Undo** and a CSV export (also in the full library export). A lost book scanned back in cancels an unpaid amount, and the desk points out one that was already paid.
- **Separated parents.** On the pupil's page each linked parent now has, besides *holds parental responsibility*: **gets the school's bills** (only they are asked to pay; if nobody is ticked, every parent with parental responsibility) and **separated – keep meetings apart** (each parent books their own meeting with a teacher; neither sees, changes or is told about the other's bookings, calendar files or summaries). Both are kept when the links are saved again. New guide [separated parents](docs/admin/separated-parents.md); parent guides (six languages) explain what each parent sees.

### Changed
- Guides: school library (catalogues, prices, lost books), admin, teacher and parent guides, admin and teacher printable guides (four languages), configuration (`GOOGLE_BOOKS_KEY`), API reference, privacy notices (EN, FR, DE, LB), record of processing, retention schedule, DPIA (risk 16 updated, new risk 25).

### Not done (explained)
- **British Library:** its open catalogue (BNB linked data) is being moved and did not answer when tested; it can be added once it has a stable service. **Penguin Random House:** its API needs a key that their staff activate by hand, and its documentation does not say how descriptions are fetched – it can be added once a school has a key to test with. **Luxembourg (BnL, a-z.lu):** only Z39.50 and OAI-PMH, not a simple web look-up; to be asked.

## [1.21.0] – 2026-12-07

### Added
- **🖥️ Self-service station for the school library**, like Reading Cloud's library screen, so children run the library themselves. A librarian signs in on the library computer in the morning, opens **School library → 🖥️ Self-service**, chooses a PIN and starts the station:
  - To **bring a book back**, a child scans it. To **borrow**, they scan the book and then **their name on the class barcode list** (or their library card); the screen shows when to bring it back. Big text, sounds, English/Français/Deutsch/Lëtzebuergesch buttons, a camera button for tablets, and back to the start a few seconds after each scan.
  - **A reserved book is not lent**: the screen says *This book is reserved – please put it on the reserved pile*. A returned book someone is waiting for gets the same message, so it goes straight on the pile.
  - **The computer can do nothing else.** Starting the station ends the librarian's sign-in on that computer; what is left is a station pass (an HttpOnly cookie whose hash the server keeps) that reaches only the station's own routes – no other page, pupil, message, catalogue or setting. It closes with the PIN (5 tries in 10 minutes), can be stopped from any librarian's computer, and stops by itself at midnight (or after up to 14 days). **👀 Try it here first** previews it with the librarian's own sign-in; the demo uses the preview only.
- **Reservations.** Pupils and staff press **Reserve this book** on a book's page and see their place in the queue under *Books I reserved*. The next copy brought back – at the desk or the station – goes on the **reserved pile** for the first person waiting, and the family gets an e-mail (six languages). A copy on the shelf is put aside from **📥 Reservations**. Not collected within the days set (7), it goes to the next person or back on the shelf. At the desk a librarian can still lend a reserved book after a warning. Settings: books a pupil may reserve at once (3; 0 switches reservations off) and days on the pile. Families see reserved books on their child's page.
- **🧒 Readers**: each class with how many books every child has, has read and has reserved; click a name for **everything they have borrowed** (with dates), their reviews and reservations.
- **Class barcode list**: one printed sheet per class with each child's name and barcode, for the station (the same numbers as library cards).
- Guides: [school library guide](docs/guides/library.md) (station, reservations, readers), teacher and pupil printable guides (four languages), admin, teacher and parent guides (six languages), API reference, privacy notices (EN, FR, DE, LB), record of processing and retention schedule.

### Fixed
- When an account is deleted, a book on the reserved pile for that person goes to the next person waiting, or back on the shelf.
- The tests no longer fail once the starter-books file's SHA-256 is written into `server/books/starter-pack.json`. New setting `STARTER_BOOKS_SHA256` (empty: no check, for a copy of your own).

## [1.20.1] – 2026-12-07

### Added
- **Printable guides (PDF)** for pupils, teachers and school admins, in English, French, German and Luxembourgish: the order to do things in (with a step-by-step chart) and a table of common problems and what to do. Each school's server makes them itself for the version it runs, at **/docs/guides/printable.md** (linked as **📄 Printable guides** at the bottom of every staff page). The same PDFs are in `docs/pdf/` on Codeberg and attached to each release. They are tagged for screen readers (headings, lists, tables, title and language) and made without outside libraries. The texts are in `docs/guides/pdf/`; `npm run guides` remakes the PDFs and runs before every `npm test`, and a test fails if the copies in `docs/pdf/` do not match the version.
- `scripts/codeberg-release.mjs` publishes a release on Codeberg for a signed tag that is already pushed, with the changelog as release notes and the guides attached (and the starter-books file for a `starter-books-…` release), and sets the repository's topics. It uses the token git already keeps for Codeberg and never prints it.

### Changed
- The **Google Play button is shown again by default**, so testers can find the app (set `ANDROID_APP_PLAY_URL=` empty to hide it).

## [1.20.0] – 2026-12-07

### Added
- **🏫 School library** – lending the school's printed books (Admin → Features → School library, on by default). Admins, and staff marked **Librarian** in Admin → Staff, run it:
  - **Library desk**: scan a pupil's library card (or type a name, or pick from a class), then scan books – the copy's own label or the ISBN on the back. A USB barcode scanner works like a keyboard; **📷 Camera** reads barcodes on tablets and phones (the browser's reader where there is one, otherwise Dyson Nestbox's own reader for ISBNs and its Code 39 labels, so iPads work too). Warnings, with "do it anyway", for too many books, a copy still lent to someone else, or a copy marked lost. **Take books back** with one scan. Due dates skip weekends.
  - **Adding books**: scan or type the ISBN and the title, author, publisher, year, pages, language and cover are looked up – Open Library, the Bibliothèque nationale de France, the Deutsche Nationalbibliothek and Google Books, asked by the server with **only the ISBN**; covers are copied to the school's server. Books no catalogue knows are typed in, with an optional photo of the cover. Copies get barcode labels numbered by Dyson Nestbox, or keep the labels already on them.
  - **Printing**: barcode labels (Code 39, readable by any USB scanner) and library cards for a class.
  - **On loan**: late books, all loans and returns by class; renew, take back, and **✉️ Remind families** (an e-mail in each family's language, at most once a day per book).
  - **Reviews**: pupils and staff give stars and a few words; **nobody else sees a review until a librarian approves it** (with the word check and a note back). Approved reviews show the first name and year only when the family agreed to share the child's work.
  - **Import and export of the whole library**: CSV and Excel files with any column names (the column guess is shown and can be changed – for example exports from Reading Cloud), MARC 21 (.mrc) and MARCXML with holdings, also UNIMARC; books on loan and library card numbers too. Export as CSV, MARC 21, MARCXML, loans, reviews, cards, or everything in one ZIP.
  - **Pupils**: a 🏫 School library tile – the books they have and when they are due (renew if the school allows), books to review, books they have read, their reviews, their library card, and *Find a book*.
  - **Families**: **🏫 Library books** on each child's page – the books at home with due dates (late ones marked), *Read before*, and the child's reviews.
  - Loans and reviews go into the Hatch pack. When a pupil leaves, reviews are deleted and the name is removed from books not yet returned. Demo school with a small library. New [school library guide](docs/guides/library.md); admin, teacher, parent (six languages) and pupil guides, API reference, privacy notices (EN, FR, DE, LB), record of processing, DPIA and retention schedule updated.
- **Starter books from Codeberg instead of gutenberg.org.** Project Gutenberg's robot policy asks automated programs not to use its website, so schools' servers no longer fetch books there. The 80 starter books come as one file, built once by the maintainer with pauses between requests (`tools/books/build-starter-pack.mjs`) and published with the releases on Codeberg. The admin downloads it once (**Books → Starter list → Download the starter books**) or uploads it; adding a book then takes seconds and works on servers without internet access. Its entries are read one at a time from disk. `STARTER_BOOKS_URL` points to another copy. Uploading one book's ZIP still works.
- **Yearbook check before export**: staff confirm that only children whose families agreed can be recognised (a photo can show classmates), and can choose **neutral file names** (`class-0001.jpg`). A **printer clause** in the processor agreement template, and DPIA and record-of-processing lines for printers.
- **"Mort pour la France"**: a book whose author, illustrator or translator is marked `"mpf": true` in the starter list waits until 100 years after their death (French Intellectual Property Code art. L123-10). No book on the list is affected.
- **TURN over TLS**: `deploy/setup-turn.sh <name> --tls` adds `turns:` on port 5349 with Caddy's certificate (copied every week), for strict school networks.
- The letter to parents and the pupil quick card link the EDPB's **"Privacy for Kids"** games and videos.

### Changed
- `deploy/update.sh` **requires signed releases**: if `/etc/dyson-nestbox/allowed_signers` is missing, it installs the project's key after checking its fingerprint against the one published in `SECURITY.md` (`ALLOW_UNSIGNED=1` for forks without signed tags).
- Requests to other websites check each redirect before following it, and read answers up to a size limit. One book's ZIP upload is limited to 40 MB.
- The Google Play button was hidden by default (shown again in 1.20.1).
- **Node.js 24** in the Docker image and the install guides (Node.js 22 ends on 30 April 2027; 22.13 and newer still works).
- The menu says **Task library** for shared tasks and quizzes, next to **School library**.
- README status sections (four languages) without a version number or a test count, which went out of date; the school library in the feature tables. ROADMAP updated (iSAMS REST connector, network ranges in the setup wizard, CI pinning, books in more languages).

### Fixed
- Links from the documentation index to `SECURITY.md`, the changelog and other root documents, and the unreachable Trellis link (the credit stays).

## [1.19.2] – 2026-12-06

### Added
- **Words pupils don't know.** In the reader, pupils tap a word to see it highlighted and hear it, and **＋ Add to my words** keeps it with its sentence (📝 to type one on a keyboard). Words are kept **per language** – English and French words go into separate lists. **📝 My words** shows them; **✓ I know it now** takes one off.
- Each language becomes the pupil's own spelling list, **Words from my books** (newest 30 words with their sentences), practised and tested like teachers' lists, seen only by that pupil and kept off the teacher's Spelling page.
- Teachers see every pupil's words by language under **📝 Words to work on** in the class's Books tab and the mark book's Books view, in the spreadsheet download and the report notes. The words are in the pupil's Hatch pack and deleted with the pupil.
- ***Captain Sharko's Motley Flock*: a picture on every page** – 18 new pictures, 36 in all. Schools that already have the book get the new pages automatically; the classes it was given to and pupils' places are kept.
- Pupil quick card: My books, text size and tapping words, in four languages. Teacher guide, API reference, privacy notices (EN, FR, DE, LB) and record of processing updated.

## [1.19.1] – 2026-12-06

### Added
- **Admin → Health → Reading books** shows whether the server can reach Project Gutenberg (checked at most every 10 minutes), and what to do if not.
- The installation guides say how to check it: a `curl` line in step 7 of the complete guide (and in the Health and final checklists and the troubleshooting table), a check for Docker, and how schools without internet access upload books instead.

### Fixed
- **Admin → Features** showed the reading books switch without its name and description.

## [1.19.0] – 2026-12-06

### Added
- **📚 Reading books.** A bookshelf for each pupil with the books their teacher gives the class. The reader shows one page at a time with its picture (side by side on wide screens), **A− / A+** text size kept on each device (in the browser and in the Android and iPhone apps), **🔊 Listen**, swiping and arrow keys. Each pupil's place is saved, so they can stop and carry on later – also after reading offline for a moment (the page is sent when the connection is back).
- **Starter list of 80 public-domain children's books**: 20 in English for each of ages 5–6, 7–8 and 9–10 (many picture books: Beatrix Potter, L. Leslie Brooke, Kate Greenaway, Randolph Caldecott, Walter Crane…), 10 in French and 10 in German. Every author, illustrator and translator died more than 70 years ago, so the books are free to use in France and Luxembourg; the server works out the date from the death years and refuses a book before it (*The Aesop for Children*: 1 January 2027). Books with outdated ideas about people were left out, and some chapters are dropped. The school's server fetches a book from Project Gutenberg when staff add it (story and pictures, without licence pages and contents lists, cut into pages that suit the age group; pictures only from the book's own folder; the downloaded title must match the list), or reads the "HTML (zip)" file staff upload when the server is offline. Books whose pictures are still protected come in as text only.
- **Word check**: every page that comes in or is changed is checked for hurtful or outdated words for people, rude words, and groups old tales often show unkindly (English, French, German). Marked pages must be read – changed, deleted or kept as they are – before a book is published, or staff confirm they have read them.
- **Make a book**: staff write books page by page with their own words and pictures, reorder and delete pages, set a cover and credits.
- **Captain Sharko's Motley Flock** by James Dyson comes with Dyson Nestbox: 37 pages with pictures drawn for it from photos of the real flock, and a page of photos of the real crew. The pictures are made by `tools/books/draw_sharko.py`.
- **Progress for teachers**: the class's **📚 Books** tab (page reached, finished, last read), a **📚 Books** view in the mark book, *Books finished* in the scores view and the spreadsheet download, and the books in each pupil's report notes.
- Feature switch **Reading books**. Book pictures are visible only to staff and to pupils whose class has the book; unused ones are cleaned up.
- Teacher and admin guides, API reference, privacy notices (EN, FR, DE, LB) and record of processing updated; all new screens in six languages.

## [1.18.3] – 2026-12-05

### Added
- **Complete installation guide** (`docs/install/complete-guide.md`): one page from an empty Debian/Ubuntu server to a school ready for its first class – system preparation (time zone, swap, automatic updates, SSH), packages, installing a **signed release** and checking the key's fingerprint, the settings file with a generated `SECRET_KEY`, the service, Caddy and the firewall, email with SPF/DKIM/DMARC, video meetings (coturn and ports), the legal notice, the first admin and two-step sign-in, the Health page, updates from the admin page, off-site backups with restic and the restore test, the school's own set-up, phones and tablets, a final checklist and troubleshooting. Linked from the READMEs (EN, FR, DE, LB), the documentation index and the other install guides.

### Fixed
- The fingerprint check of the release key in the updating guide now works with the `allowed_signers` format.

## [1.18.2] – 2026-12-05

### Changed
- New installs get the font for video titles: `fonts-dejavu-core` in the install guide and README, `font-dejavu` in the Docker image; the updating guide tells existing servers to install it once.
- **Admin → Health → Videos** shows whether ffmpeg and the title font are installed, with the command to fix it.

## [1.18.1] – 2026-12-05

### Added
- **Admin → Yearbook:** every class as a 📁 folder with the photos and videos its teachers chose for the yearbook. The admin ticks the ones to use (ticks are saved, per class *Select all / Select none*) and exports one class – a ZIP named after the class, e.g. `yearbook-Wren-Class-2026-12-05.zip` – or everything ticked, with a folder per class. File names start with the class and the child's name. Only children whose families agreed; exports are logged. Translated into all six languages.

## [1.18.0] – 2026-12-05

### Added
- **👪 Family view:** staff see what a family of the class sees, as the sample pupil's sample family (no email, never on any list, cannot send messages or book meetings).
- **📺 Pupil view on the board:** full screen, with only a small way back in the corner.
- **🧒 Try it as a pupil** on tasks, quizzes, spelling lists and times-tables sets (editors and results) opens the pupil view straight on it.
- **⚙️ Settings of the sample:** language and reading settings of the sample pupil, from the pupil view's bar.
- **✂️ Video trimming and titles:** when adding a video, pupils (and staff and families) choose where it starts and ends and can add a title shown over its first four seconds; the server cuts it and draws the title (text read from a file, never interpreted). The title also shows above the video.
- **📚 School yearbook:** a new parents' choice – photos and videos of the child in the printed school yearbook – that every parent with parental responsibility must agree to. Only then is a full-quality copy of photos (full resolution) and videos (not made smaller) kept next to the normal one. Staff choose work with **📚 For the yearbook** and download it from the class's **📚 Yearbook** page, one by one or as a ZIP; the choice is checked at every download, and full-quality copies are deleted within an hour of a no. Feature switch **School yearbook** (when off, families are not asked). Letter to parents, paper form, privacy notices (EN, FR, DE, LB), record of processing and parent guides (6 languages) updated.

### Changed
- The sample pupil is left out of the mark book, report notes, exports (including iSAMS), task overviews, the Today page, spelling, times-tables, vocabulary and practice results, and "seen by" counts; quiz results show its tries greyed.
- Parents are asked the yearbook question the next time they sign in (consent wording `2026-12b`); their other answers stay.

## [1.17.0] – 2026-12-05

### Added
- **🧒 Pupil view:** teachers, other staff and admins can see a class exactly as its pupils do, through the class's sample pupil (🧪), and come back with one tap (**🏫 Back to staff view** or **👋 I'm finished**). The sample pupil's work goes to the class's approval list like any pupil's, so tasks can be tried from both sides; **🧹 Start again** empties it. It has no family, no sign-in pictures or card, never appears on the class QR code, in the admin's pupil list, in parents' choices, counts, roster imports or the year end, and is deleted with its class. No staff powers while in the pupil view. Translated into all six languages.

## [1.16.5] – 2026-12-05

### Fixed
- **Dyson-Mills Data was missing from releases:** `.gitignore` ignored every folder called `data`, including `web/apps/data`, so servers installed from git showed “Not found” under Toolkit → Data tools and had no Data app for pupils. Only the top-level `/data/` folder is ignored now.

## [1.16.4] – 2026-12-05

### Fixed
- Web addresses made from school names with accents are now clean (`École Pöhl` → `ecole-pohl`, was `e-cole-po-hl`). Existing addresses are not changed.
- Command-line tools stop with an error code when a command fails.

### Added
- `nestbox-cli.sh schools` and `nestbox-cli.sh school-address ADDRESS [N]`: the server operator can change a school's web address (admins can rename the school but not its address). Documented in the admin guide and the install guides.

## [1.16.3] – 2026-12-05

### Fixed
- The release signing key (`deploy/allowed_signers`) is now part of the release, so servers can check signed releases.

## [1.16.2] – 2026-12-05

### Added
- **Admin → Features:** the school's admin can switch off any part of Dyson Nestbox the school does not use – news and class story, messages, calendar events, parent meetings, video calls, learning from home, family hearts and comments, browser notifications, the Friday summary, quizzes, spelling, times tables, reading aloud, vocabulary, videos, practice apps (all, or one by one), the class wall, group work, the task library, the printable journal, the classroom toolkit and capture from the phone apps. A switched-off feature disappears from menus and pages, and the server refuses it (`403 feature_off`). Nothing is deleted; switching it back on restores everything. Translated into all six languages.

### Changed
- The **Google Play** button is shown again by default, so testers can find the app (`ANDROID_APP_PLAY_URL=` with nothing after it hides it).

### Fixed
- Headings of boxes such as the consent choices (“🥚 Using Dyson Nestbox for school work”) no longer run through the box's border on phones: long headings now wrap inside the box.

## [1.16.1] – 2026-12-05

Fixes from the weekly review of 5 December 2026.

### Security
- **Signed releases.** Server release tags are signed with the project's SSH key (`deploy/allowed_signers`, fingerprint in `SECURITY.md`). `deploy/update.sh` checks the signature with `git verify-tag` when `/etc/dyson-nestbox/allowed_signers` exists; **updates from the admin page now require it**. Published release tags are never moved: servers fetch only `v*` tags without `--force` and stop if one changed. **Admin → Health → Updates** shows whether releases are checked.
- **The updater no longer writes as root into the app's data folder.** Status and log go to `/var/lib/dyson-nestbox-update` (root-owned); the request file is only read if it is an ordinary file (not a link).
- **Client address:** with `TRUST_PROXY=true` the address is taken from the right of `X-Forwarded-For` (`TRUSTED_PROXY_HOPS`, default 1), so a client cannot choose its own address to get round sign-in limits or the school-network class codes. The nginx example now sets `X-Forwarded-For $remote_addr`.
- **Picture passwords:** when a pupil reaches the daily limit of wrong tries, the class's staff are told; when three pupils of one class do in a day, they are asked to renew the class QR code (someone may be guessing with a photo of it).
- **Video calls:** relay-only by default when a TURN server is set (`MEETING_RELAY_ONLY=all|families|off`), so nobody in a call sees another person's IP address. `setup-turn.sh` now also refuses IPv6 local addresses and TCP relays, and running it again keeps the secret.

### Legal and accuracy
- **⚖️ Legal notice** page (`#/legal`, French LCEN art. 1-1) from new settings `LEGAL_HOST_*` and `LEGAL_PUBLISHER_*` (anonymous publication supported), linked in the footer and on the sign-in page.
- Contact details filled in: `SECURITY.md`, terms of use, delete-your-data page, Android app privacy policy and `publiccode.yml` (j.dyson@orange.fr).
- Privacy notice (EN, FR, DE, LB), record of processing and DPIA: transfers outside the EU (push services, optional Google/Microsoft staff sign-in) under the EU–US Data Privacy Framework; DPIA risk 21 (IP addresses in video calls).
- The **Google Play** button is off by default until the listing is public (`ANDROID_APP_PLAY_URL`).
- iSAMS: the guide warns that iSAMS is reported to require client secrets for Batch API requests from 2 November 2026; the code comment no longer claims REST API support.
- README: cookies described exactly (the demo uses a second one); `publiccode.yml` release date.

## [1.16.0] – 2026-12-05

### Added – meetings that run themselves
- **Group video calls (up to 4 people):** both parents can join from their own devices, and the teacher can invite up to two colleagues (for example the head teacher, a support teacher or someone who interprets) under **👥 Invite a colleague** on the call page. Invited colleagues are told and find the call in their calendar. Each pair of devices connects directly (a mesh); the server checks who is in the call, never trusts the sender's name from the browser, and refuses a fifth person (`call_full`). A reloaded page replaces the person's old session.
- **No double bookings:** a family (the same parent, or the same child) cannot book two meetings that overlap, with any teacher (`409 clash`, with the time and teacher). *Book all my child's teachers* skips times that clash with the family's other meetings, staff cannot move a booking onto a clash, and free times that clash are marked on the family's page.
- **Booking confirmation by e-mail, with a calendar file:** both responsible parents get *Booked: your meeting with…* (video meetings: how to join), with `meeting.ics` attached (only meetings still booked when the e-mail goes out). E-mails can now carry attachments. **📲 Add to my calendar** next to each meeting also works in the browser (`GET /api/meetings/slots/:id/ics`).
- **Pages that keep themselves up to date:** the Calendar's meetings and the parents' evening overview check every 30 seconds and redraw only when something changed – not while a pop-up is open or someone is typing; open sections stay open.
- **The end of a call and the next one:** a toast 2 minutes before the end (the clock already turns orange); leaving early takes the teacher to the notes screen (with *Join again*). The notes screen shows the next meeting: **Save notes and go to the next call**, or **Go to the next call by itself** (15-second countdown once the next call is open, notes saved first, *Stay here* to stop; remembered on that device).
- Meetings are still never recorded.

### Documentation brought up to date
- README (EN, FR, DE, LB), `publiccode.yml`, the Google Play / F-Droid store texts, `package.json` and the roadmap now describe the app as it is: six languages (Portuguese and Italian for the interface, emails, parent guides, letter and Hatch pack), parents' evenings and video calls, notes and summaries, notifications, offline capture, encryption at rest and file backups; the old "version 0.x" limitations are replaced with the current ones.
- Legal templates: the privacy notice (EN, FR, DE, LB), record of processing, DPIA (risks 17–20), retention schedule and DPO pack now cover calendar events, parent meetings, video calls, meeting notes, booking confirmations, push notifications and offline capture. Threat model: video calls and lost phones; files are encrypted at rest since 1.9.0.

## [1.15.0] – 2026-12-04

### Added – meeting notes instead of recordings
- Meetings are **never recorded** (recording a private conversation needs both people's consent, and children's details are often discussed). Instead, the teacher has **📝 Notes** on every booked meeting – during the video call, on the finish screen, in their schedule and in the parents' evening overview:
  - **My notes** – only staff who teach the child see them.
  - **Summary for the family** (optional) – sent by notification and e-mail when the teacher ticks *Send the summary to the family now*; families find it under *Calendar → 📝 Summaries from your meetings*.
- Notes are deleted 365 days after the meeting.
- Reminder of the time limits already in place: video calls open 5 minutes before, a clock warns 2 minutes before the end, the call ends at the booked end time, and booking closes on the evening's closing date.

### Added – capture now, add later (Android app 1.3.0, iPhone app)
- **📷 Capture now, add later** in the Android and iPhone apps: take a photo or record sound (up to 5 minutes) with no connection, for example on a school trip. It stays inside the app (not in the phone's photos, not in backups) and is sent to the school as soon as the phone is online and the same person is signed in – never to someone else's account. It is then deleted from the phone.
- The website shows **📥 Captured on this phone** (`#/captured`): choose who each photo or recording is for, add a few words and add it to their nest (staff: consent is checked as usual; families: to their own child). Anything not added within 7 days is deleted.
- New endpoints: `GET /api/files/waiting`, `DELETE /api/files/:id` (own unattached uploads only).
- No names, journals or pupil lists are stored on the phone.
- Server note: after updating, families with Android app 1.2.0 are told a newer app exists. Publish app 1.3.0 at the same time, or set `ANDROID_APP_LATEST_CODE=5` until it is out.

## [1.14.0] – 2026-12-04

### Added – parents' evenings and video meetings
- **🌙 Parents' evenings** (admins, *Calendar → Plan a parents' evening*): the day, the hours, minutes per meeting, a break for walking between rooms, in person / video / the family chooses, when booking opens and closes, and who takes part. Class teachers meet the families of their own classes; staff without a class (head teacher, SENCo…) can be booked by every family. Families are told.
- **✨ Book all my child's teachers:** Nestbox finds the shortest run of free times with the break between them.
- **Language and notes when booking:** families can say which language they would like to speak (EN/FR/DE/LB/PT/IT) and what they would like to talk about – only the teacher sees it.
- **⏳ Waiting lists:** when a teacher's times are all taken; the first family is told when a time becomes free.
- **📋 Overview and schedules:** every teacher's bookings with languages and notes, **Move** a booking, **🔁 Hand over to a colleague** (substitution, families told), **🖨 Print**. Teachers see their own schedule.
- **📹 Video meetings in the browser and the apps** (WebRTC, nothing to install): straight between the two devices, end-to-end encrypted, never recorded; the school's server only passes on set-up messages, in memory. Opens 5 minutes before, a clock shows the time left, ends at the booked end time. Mute, camera off, sound only. Day-before reminders and calendar links point to the call.
- **Your own STUN/TURN server:** `deploy/setup-turn.sh` installs coturn on the same server and prints `MEETING_STUN`, `MEETING_TURN` and `MEETING_TURN_SECRET` (short-lived credentials per call). No outside service is used; without it the video option stays hidden.

### Added – Dyson-Mills Data
- **📊 Dyson-Mills Data** (from ndovu.org.uk/data, version 2.4) is now a practice app: bar, line and pie charts, tally charts, pictograms and branching databases, in EN/FR/DE/LB. Work is saved to the pupil's account, **📥 Add to my nest** turns a chart, pictogram or tree into work for the teacher to approve, and the mark book shows branching-database questions and levels and pictures added. Teachers also have it in **Toolkit → 📊 Data tools** for the board.
- Practice apps may ask for more room for progress (`maxStateKb`, up to 512 KB).

### Changed – working offline
- Practice progress that cannot be saved (no connection) is kept on the device and sent the next time the same pupil opens the app online (never given to another child).
- Large saves no longer use `keepalive` (browsers limit it to 64 KB).
- Documented what works offline in the Android app, the iPhone app and the Home Screen web app, with a recommendation (native offline photo and recording capture next; no copies of journals on phones). See `docs/developers/ios-app.md`.
- `.idea/` (Android Studio settings) is no longer kept in the repository.

## [1.13.0] – 2026-12-04

Ideas for the maths tools come from **[MathsBot](https://mathsbot.com/manipulativeMenu) by Jonathan Hall** and the **[White Rose Maths](https://whiteroseeducation.com)** digital tools and 1-Minute Maths. No code or content was copied; see [credits](docs/credits.md).

### Added
- **🥝 Number Nest** – maths you can touch, as a practice app for pupils and a set of tools for the board (*Class → 🎮 Practice → Open on the board*; ⛶ full screen and A+ for larger):
  - **Place value** – base-ten blocks (proportional units, rods, flats and cubes) or place value counters with up to two decimal places; tap a piece to exchange it for ten smaller ones, group ten into one; the number in digits and in words; *Make a number* challenges.
  - **Ten frames** (one or two, red and yellow counters, "3 more to make 10") and a **bead string** (rekenrek, two rows of ten).
  - **Number line** with any start, end and step, jumps drawn as arcs with their size, and numbers that can be hidden (empty number line).
  - **Bar model** – part–whole and comparison, drawn to scale, with "?" for the unknown.
  - **Fraction wall** (halves to twelfths) with fraction, decimal or percent labels; **hundred square** with multiples, hidden numbers and 0–99; **number rods** in the usual colours; **euro coins and notes** with *Make this amount* and "fewest coins"; a **clock** with a draggable minute hand and 12/24-hour time.
  - **One-minute challenges** – 22 sets: how many (dice and ten frames), bonds to 10, 20 and 100, adding and subtracting within 10 and 20, doubles and halves, each times table, mixed tables and division facts. On-screen keypad, a **💡 hint** that shows the calculation as a ten frame or an array, the facts to look at again, and a personal best (no leaderboards).
  - The **mark book** shows number-fact sets secure, accuracy over 7 days and best score; *Practice* also shows facts to work on and minutes.
  - Numbers in words in all six languages (French 70–99 and Luxembourgish to be checked by native speakers).
- **🔔 Web Push** – notifications in browsers on computers and Android, and on **iPhone and iPad** when Dyson Nestbox is on the Home Screen (iOS 16.4+): *Settings → Notifications in this browser*. The push is sent **empty**; the device asks the school's server what to show (a count and the school's name). Never for pupils, held during staff quiet hours, at most one every 5 minutes, turned off at sign-out. On an iPhone in Safari, Settings explains how to add it to the Home Screen first. No library: VAPID signing in Node's own crypto, the key derived from `SECRET_KEY`. `WEB_PUSH=false` turns it off.
- **📱 iPhone and iPad app** (`ios/`, version 1.0.0) – Swift and SwiftUI, built on GitHub's Macs with no Mac of our own (`.github/workflows/ios.yml`, XcodeGen). QR set-up, several schools, the school's colours, notifications without a push service, add to calendar, printing, downloads with the share sheet, camera and microphone for the journal. It offers the same `window.NestboxApp` functions as the Android app, plus `platform()`. See [the iPhone app docs](docs/developers/ios-app.md). Not yet compiled or tested.
- **Open on the board** for teachers next to each practice app.

### Changed
- The device check and the notification text know about the iPhone app.

## [1.12.0] – 2026-12-03

Design and accessibility ideas in this version come from **[Trellis](https://github.com/Pen-Tester-ORG/SafeTrellis) by Aleksandar Gjorgjiev** – thank you! They are written again in Dyson Nestbox's own code; see [credits](docs/credits.md).

### Added
- **Today** – a new home page for teachers and admins: four numbers (to approve, pupils, open tasks, work this week), *Needs your review* with **Approve** right on the page, *Due soon* with how many have handed in, then the classes.
- **Phone bottom bar** for staff and parents: the four most used places and *More* at the bottom of the screen.
- **Dark mode** for staff and parents: *Settings → Accessibility → Colours* (light, dark, or the same as the device). Pupils keep the bright look.
- **♿ Accessibility check** (*Admin → Health*, or `#/a11y-check`): opens the main pages for your role at 320 px and 1280 px and checks reflow, text alternatives, names of buttons and links, labels, contrast, target size, headings, page language and duplicate ids (WCAG 2.2). Needs no extra software; nothing is sent. All issues it found on the teacher, parent and admin pages, light and dark, are fixed.
- **♿ Describe for screen readers** on pupils' work: a picture description (used as its text alternative) and a transcript of recordings and videos, by the teacher or the pupil.
- **Writing style** guide (`docs/developers/writing-style.md`) and **credits** (`docs/credits.md`).

### Changed
- A calmer look: serif display titles, small labels above titles, status pills; tabs now wrap onto a second line instead of scrolling sideways (so *Admin → Health* is easy to find).
- Pages may be shown in a frame only by the same site, and only for the accessibility check; everything else still refuses framing.
- A gentler message in times-tables practice ("Any you miss come back at the end").

## [1.11.0] – 2026-12-02

### Added – more learning in “Bonjour, Pip !”
- **Real voices:** teachers (or a French-speaking colleague or parent) record the built-in words and sentences once for the whole school, and each word of their own lists. Recordings play instead of the device's voice and work on devices without a French voice. Device voices are now only used when they run on the device (no online voice service).
- **Teachers' own word lists** (French, German, Luxembourgish or English) with emoji or photos, other accepted spellings and sentences – they appear as topics with all the games.
- **New games:** 📖 *Lis et touche* (reading), 🎤 *Dis-le* (the pupil records the word, the teacher listens – only with the voice choice; nothing scored automatically), 🧩 *Les phrases* (about 40 built-in sentences: hear and put the words in order) and 🎩 *le ou la ?* (articles; der/die/das for German lists).
- **Words for today:** a daily set chosen by the teacher, words due for review first.
- **Pictures and sound only** for children who cannot read yet, or the written word always under the pictures.

### Added – evidence for teachers
- **Class → 🗣️ Vocabulary:** results by skill (listening, reading, spelling, speaking, sentences, articles), words known, kinds of mistakes (accents, le/la, spelling, too slow), week-by-week progress, words to work on; a **class word map**; spoken answers to mark; **checks** (each word once, no help) to compare the start of the year with each term.
- **Curriculum link:** choose the standard each skill is evidence for; the mark book (columns and CSV) and report notes show the results next to it. Teachers still set the levels.
- **Friday summary:** one line per child about French practice with a word to try at home. Vocabulary results are in the Hatch pack data and listed on “What Dyson Nestbox stores”.

## [1.10.0] – 2026-12-02

### Added
- **Italian** as a sixth interface language for families and staff: the whole interface, emails, the letter to parents, the Hatch pack viewer and a parent guide (`parent.it.md`). What teachers write stays in the four school languages.
- **💡 Ideas and feedback** (footer and Settings, for everyone except pupils): opens the person's own email program, addressed to the developer (`FEEDBACK_EMAIL`, default `j.dyson@orange.fr`), with the message and technical details shown first: Dyson Nestbox and Android app versions, server, role, language, page (numbers removed), screen, browser, reading settings and recent error messages. Dyson Nestbox sends nothing itself; *Copy the message* for devices without an email program. `FEEDBACK_EMAIL=` hides it.
- **Dyslexia font** in *Settings → Accessibility: reading and seeing* (and for pupils on their page): **OpenDyslexic**, with **Comic Relief** used until the operator adds OpenDyslexic with `scripts/get-fonts.sh`. Fonts are served by the school's own server and only loaded when chosen. Higher contrast stays in the same place.
- **Bonjour, Pip !** – a bundled French practice app: about 150 words in 12 topics with pictures and the device's French voice; *Écoute et touche* (listen and tap, like GCompris), *Les cartes* (spaced repetition, like Anki) and *Pluie de mots* (falling words with accent keys, like Tux Typing). A gentle "that's enough for today" after 10 minutes.
- **French results in the mark book:** words known, listening %, spelling % and accents % per pupil under *Practice and scores*; words practised, minutes this week and words to work on in report notes. Practice apps can now choose their mark book columns (`markbook` in `app.json`).

## [1.9.0] – 2026-12-02

### Added – trust, before real pupils use it
- **Uploaded files are encrypted on the server** (AES-256-GCM in 64 KiB pieces, key made from `SECRET_KEY`). Downloads, video seeking and Hatch packs work as before. Files from earlier versions are encrypted in the background (300 an hour) or at once with `deploy/nestbox-cli.sh encrypt-files`. `FILE_ENCRYPTION=off` turns it off for new files.
- **Backups of the uploaded files**, not only the database: each night an encrypted copy of every new or changed file goes to `BACKUP_DIR/files/`; files deleted in Dyson Nestbox are kept in `files-removed/` for `BACKUP_DAYS`, then deleted.
- **Restore test:** *Admin → Health → Run a restore test now* (or `deploy/nestbox-cli.sh restore-test`) opens the latest backup in a temporary folder, checks the database and a sample of files, and deletes the copy. **One-command restore** onto a new server: `deploy/nestbox-cli.sh restore <backup>` (see *Backups*).
- **School health page** (*Admin → Health*): free space, stored data, file encryption, where the key is kept, last backup, last restore test, last email sent or failed, background jobs, versions (including the newest Android app) and open problem reports.
- **🐞 Report a problem** at the bottom of every page for parents and staff. It goes to the school's admins only, with technical details the person sees before sending (version, page, screen size, browser, language, recent error messages). Nothing goes to an outside service. Solved reports are deleted after 90 days, all after 12 months.
- **Check this device** (`#/device-check`): tests the screen height, pop-ups, drawing, voice recording, uploads, the calendar, storage and offline saving on any phone, tablet or the Android app. Used by the new **in-app test** for the Android app (`android/test-in-emulator.sh`).
- **Outside reviews:** checklists for a data protection officer, native-speaker translators (FR/DE/LB/PT, with `npm run translations` to export and import spreadsheets), accessibility and security reviewers in `docs/review/`.

### Added – saving teachers time
- **Comment bank:** save feedback comments and reuse them with one tap; share them with colleagues if you like; the most used come first. **One-tap stickers** (⭐ 👏 💡 ❤️) under each piece of work.
- **Task overview:** who has handed in, who is waiting for approval and who has not handed in yet, with **Remind their families** (one short reminder per child and day; only the task and due date are named), and how the class rated itself against the "I can…" (😀 🙂 🤔) with a link to the mark book.
- **Approve all** for work (work that needs a check of the families' choices stays) and for comments.

### Added – families
- **Portuguese** as a fifth interface language, including emails, the letter to parents, the Hatch pack viewer and a parent guide. What teachers write stays in the four school languages.
- **"Seen by":** staff see how many families have opened a news item (a number, never names).
- **Friday summary email:** for each child, how much new work, feedback and next steps there were this week and the best piece of work. Families can turn it off; a **picture** of the best work is only included if the family turns that on (and the photo choice allows it).

### Added – small things
- **Class wall:** teachers can put approved work on a wall the class can see, only when that child's family allows *other families may see*; it leaves the wall by itself if they change their mind. Classmates can leave kind comments (with sentence starters), which a teacher approves first. Classmates never see feedback, self-ratings or hearts.
- **A newer Android app is available** hint in the app, once, for people with an older app (`ANDROID_APP_LATEST_CODE` / `_NAME`, normally read from the code).

### Changed
- The "What Dyson Nestbox stores" page lists the comment bank, "seen by", problem reports and the Friday summary choice.
- *Approve all* on *To approve* now runs on the server in one step and says how many need a check.
- Emails can carry one inline picture (`multipart/related`).

## [1.8.3] – 2026-12-02

### Fixed
- **Updates now reach phones at once.** The app's scripts, stylesheet and translations were kept by browsers and the Android app for up to an hour, so after an update a phone could show the new version number but still use old files (1.8.2's pop-up fix did not arrive). They are now checked on every visit; unchanged files get a quick "not changed" answer.
- Pop-up windows have a safety net: if a WebView still gives one no height, it is placed near the top with a height measured from the screen.

## [1.8.2] – 2026-12-02

### Fixed
- **Pop-up windows in the Android app showed only as a thin line** (for example *Add to my phone's calendar*, new message, feedback). The app's WebView can report the CSS screen-height unit `vh` as 0, so everything limited to a share of the screen height collapsed: pop-ups, the message list, *Show my nest* pictures and Pip's videos. The website now measures the real screen height itself (`--vh`), which works with every version of the app.

## [1.8.1] – 2026-12-02

### Added
- With **Android app 1.2.0**: *Add to my calendar* (events and your booked parent meetings) opens the phone's calendar app with everything filled in, and the printable journal can be printed or saved as PDF from the app. Older app versions keep working as before (`.ics` download; print from a computer).
- Calendar events and meeting times include UTC times (`startUtc`, `endUtc`) for apps.
- The phone-calendar window explains how Android phones follow the private calendar link (Google Calendar on a computer → *From URL*, or ICSx⁵).

### Android app 1.2.0 (versionCode 5)
- Add to calendar through the phone's own calendar app (no calendar permission), printing and PDF through Android's print service, and `webcal://` calendar links handed to a calendar app. Strings in all four languages.

## [1.8.0] – 2026-12-02

### Added
- **Worksheets pupils work on directly:** a task picture can be marked as a worksheet. Pupils draw on it, write labels with the new **🔤 Label** tool and can record **🎤 Explain your thinking** while they work (only with the voice choice). The picture and recording are saved together; works offline through the outbox.
- **"I can…" and self-reflection:** tasks can have an "I can…" statement in each language. Pupils rate their work 😀 Yes, I can · 🙂 Nearly · 🤔 Not yet when they hand it in, and can change it later.
- **Next steps:** feedback can be marked **👣 Next step**; the child's latest next steps are listed on the pupil's home screen, the family's page and the pupil's page for staff.
- **Printable journal:** a book of a child's work for any period and language, made on demand for families, staff and pupils (`GET /api/pupils/:id/book`), with feedback, next steps, "I can…" and family comments. It holds only what the family can see. The Hatch pack and its book of the year now include reflections, next steps, hearts and approved family comments.
- **Classroom toolkit** (🧰 Toolkit): timer, noise meter (measures loudness only; nothing recorded), name picker that gives everyone a turn, and group maker, with full screen. Nothing is stored.
- **Class story:** up to 12 photos or videos on class news. Teachers say which children can be seen (or that none can); every child shown needs the photo and "other families" choices, and photos are hidden at once if a family changes its mind. Families can send hearts (counts only).
- **Family hearts and comments** on their own child's work. Comments are only shown to the child and family after a teacher approves them (new list under *To approve*).
- **Calendar** (📅): class and whole-school events with replies (yes/no/maybe, number of people), helper sign-ups with places, notifications, day-before reminders, cancellation messages and an `.ics` file per event; **parent meetings** that teachers offer and families book or cancel (one per child and teacher, without seeing who booked other times); and a private **calendar link** for phones (stored as a hash, stoppable, deleted after 180 days unused). New setting `SCHOOL_TIMEZONE` (default `Europe/Luxembourg`).
- Transparency page: new entries for class story, family comments, calendar and calendar links. All new text in English, French, German and Luxembourgish.

### Changed
- The drawing pad keeps a worksheet picture's shape and saves worksheets as JPEG.
- Calendar events are deleted 60 days after they end and meeting times 30 days after; story pictures are removed with their news item.

## [1.7.1] – 2026-12-02

### Fixed
- **New message:** pupils without a parent account are now marked "no parent account yet" and listed last, with an explanation and the Send button off, instead of an empty "To" list. Parents whose child has no teacher who can receive messages see the same kind of explanation.

## [1.7.0] – 2026-12-02

### Added
- **Colleagues in parent conversations:** staff in a conversation can **add a colleague** or **pass it on** to the right person (and leave it), or **leave** as long as someone from the school stays. The parent always sees who joined, who it was passed to and who left. Read tracking is now per person.
- **Urgent messages:** parents can tick *This is urgent*. Urgent conversations are shown first in red, the staff in them get an email at once (also in quiet hours; the email has no message text), a reply or *Mark urgent message as dealt with* clears it, and admins see how many are waiting. Parents are reminded to phone the school for emergencies.
- **One task, several classes:** a new task can also be set for the teacher's other classes in one go (a copy per class).
- **Repeating and scheduled tasks:** repeat every day, every school day, every week or every month until an end date, or choose the day pupils first see a task. Planned copies stay hidden from pupils and parents until their day, are grouped under *Planned* in the Tasks tab, and can be deleted one at a time or "this one and all later ones".
- **Show a colleague:** staff can tag colleagues at the school on a piece of work – also colleagues who do not teach the class – who can then look at it (read-only) under *Shared with me*. Logged; the sharer or colleague can remove it.
- **Staff who are parents:** admins link a member of staff to their own children; the staff member then switches between **Staff view** and **Parent view** in the same session, without a second account. In the parent view they are exactly a parent, with no staff access. Linked staff are listed with the parents and receive school-wide announcements.

## [1.6.0] – 2026-12-02

### Added
- **Letter to parents** (Admin → Letter to parents): a ready-to-print letter with the school's logo and the Dyson Nestbox logo, in English, French, German or Luxembourgish, filled in from the school's own settings – where the data is stored and who runs the server, what is stored and never collected, who sees what, the four parents' choices and their rules, deletion dates and periods (school year end, Hatch pack download period, carry-over, messages, backups), parents' rights with the contact address and the CNPD, and how to get started with a QR code to the website and the Android app. Admins add the signature, server location and their own paragraph; print or save as PDF. Linked from the admin overview and checklist.
- **Google Play and F-Droid buttons** on the sign-in page's Android app card, the Android app page and a new Android app card on the admin overview. New settings `ANDROID_APP_PLAY_URL` (default: the official Play listing) and `ANDROID_APP_FDROID_URL` (empty until the app is on F-Droid).

## [1.5.1] – 2026-12-02

### Added
- Links to **How to delete your account and data**, **Terms of use** and the **Android app privacy policy** on the "What Dyson Nestbox stores" page and the Android app page. These pages are built in at `/docs/legal/…`, so app stores can link to them on the school's own address.

### Fixed
- `deploy/update.sh` now accepts a release tag that was moved on Codeberg (it fetched tags without `--force`, so a re-made tag was refused).

## [1.5.0] – 2026-12-02

### Added
- **“Android app” page** (`#/android`) for families and staff, in all four languages: install the official app with automatic updates through **Obtainium** (one tap: the link includes the release filters and the signing-key check) or download the APK from Codeberg, then connect it to the school. Linked from the sign-in page, Settings and the page footer; not shown to pupils or inside the app. New settings `ANDROID_APP_OBTAINIUM_URL` and `ANDROID_APP_DOWNLOAD_URL` (empty hides the page). Parent guides and READMEs explain it.
- **Ready for Google Play:** Android app **1.1.2** (versionCode 4) targets Android 16 (API 36), as Play requires for new apps; `release.sh` also builds the `.aab` for Play; a 1024 × 500 feature graphic; a privacy policy for the app and a “Deleting your account and data” page and short terms of use, all in four languages (`docs/legal/android-app-privacy.md`, `docs/legal/delete-your-data.md`, `docs/legal/terms.md`); and a step-by-step Play guide with every form answer (`docs/developers/google-play.md`).

### Changed
- The app no longer lists the foreground-service permission (WorkManager added it; the half-hourly check never needs it).
- `android/release.sh` ignores an old Java (before 17) in `JAVA_HOME` and looks for Android Studio's own.
- **Android app build tools updated by Android Studio:** Android Gradle Plugin 9.5.3, Kotlin 2.2.10, Gradle 9.6.0, Java 21. No change to the app's code or behaviour. The Codeberg workflow now uses Java 21, and `.gitignore` keeps release bundles, mapping files and Kotlin caches out of git.
- **Ready for F-Droid:** Android app 1.1.1 (versionCode 3) builds reproducibly (no git details or baseline profiles in the APK, no downloaded Java), `android/release.sh` builds and checks a signed release, F-Droid store texts and change notes in all four languages are in `fastlane/metadata/android/`, and the F-Droid recipe is in `android/fdroid/`.
- The developer docs list the app's official signing certificate fingerprint and every permission the built app asks for.

## [1.4.0] – 2026-12-02

### Added
- **Phone notifications in the Android app, without Google.** Parents and staff turn them on in Settings (parents also get a one-time suggestion). The app checks the school's own server about every 30 minutes with a key that can only count news, and shows “3 new things at <school>” – never names, pictures or messages. Staff quiet hours are respected. Turning off or signing out deletes the key; unused keys go after 90 days. Not on shared tablets. New `/api/app/news-token`, `/api/app/news`.
- **Full-screen video in the app.**
- **A real outbox for work saved offline** (browser and app). It is sent automatically when the page opens, when the device is back online, when the app returns to the front and every minute while waiting, with a “Work waiting to be sent” bar and Send now. The app also prompts the page as soon as the network returns.

### Fixed
- Work saved while offline was never sent, was deleted when signing out, and was silently dropped if the server refused it. It is now sent, kept on sign-out (with a warning) until the person next signs in on that device, and kept with the reason if refused, so it can be retried or deleted. It is deleted once sent or after 14 days.

## [1.3.0] – 2026-12-02

### Added
- **Android app** (`android/`, Kotlin + Jetpack Compose, EUPL-1.2). It connects to dyson-nestbox.fr by default, or to any school by QR code, typed address or a `dysonnestbox://connect` link, after asking “Is this your school?”. It takes on the school’s name, logo and colours (refreshed each time it opens) and keeps the Dyson Nestbox hen. It saves several schools, connects the camera, microphone, file picker, downloads and QR scanner, and uses Android’s own voices for read-aloud. It supports managed school tablets (`server_url`, `lock_server`, `shared_tablet`). No analytics, no Google services. App texts are in all four languages. A Codeberg/GitHub workflow builds the APK. See docs/developers/android-app.md.
- In the app, pages built for a big screen (building tasks and quizzes, the library, report notes, exports, sign-in cards, school admin) offer **Open in the browser** or **Continue in the app**.
- `/.well-known/dyson-nestbox.json` now includes `apiVersion`, `minAppVersion`, each school’s logo and colours, and the real source address. New `/.well-known/assetlinks.json` for Android app links (`ANDROID_CERT_SHA256`).

### Changed
- The donate link and card are not shown inside the app (app-store payment rules); they stay on the website.

## [1.2.4] – 2026-12-01

### Added
- **Pip’s guides:** walkthrough videos with Pip the quail, for pupils and for parents, in English, French, German and Luxembourgish (about 2½ minutes each). Open them from the sign-in page, the bottom of every page for families, the pupils’ home page (🐦 tile) and the parents’ choices page. The video opens in the reader’s language and can be switched; the words are written out below each video. Played from the school’s own server (no video website, nothing tracked); the offline cache leaves the videos out.

## [1.2.3] – 2026-12-01

### Added
- A quiet **♥ Support this project** link at the bottom of the sign-in page, and a **Donate** card on the admin overview, linking to the project’s PayPal donation page. Plain links only: no PayPal code is loaded and nothing is sent unless someone clicks. Never shown to pupils (not on the class QR or home sign-in pages either). Hide it with `DONATE_URL=` or point it elsewhere.

## [1.2.2] – 2026-12-01

### Fixed
- Spelling games (Listen and spell, the test) could show the "fill in the gap" sentence instead of speaking the word, because the browser had not finished loading its voices when the game opened. The games now wait for the voices.
- When a device has no voice for the list's language and the teacher has not recorded the words, the game now says so, instead of silently showing the gap sentence.

## [1.2.1] – 2026-12-01

### Fixed
- Updating stopped at "Backing up the database" with `Syntax error: newline unexpected` when the settings file had a value such as `MAIL_FROM=Dyson Nestbox <no-reply@…>`. `deploy/update.sh` now reads the settings file line by line, like systemd, instead of running it as shell code.

## [1.2.0] – 2026-12-01

### Added
- **Parents’ choices, enforced by the app.** Parents answer four separate questions for each child — using Dyson Nestbox for school work, photos and videos in which the child can be seen, recordings of the child’s voice, and photos seen by other families — on a screen shown before anything else when they sign in. Nothing is pre-ticked, no answer counts as no, and answers can be changed at any time. Every answer is kept with its date (GDPR Art. 7(1)).
- **Two parents:** a no from any parent with parental responsibility wins; if parents disagree the answer is no (Luxembourg Civil Code art. 372-1). One parent’s yes is enough for everyday choices; photos seen by other families need every parent with parental responsibility. Admins mark linked parents who do not hold parental responsibility; their answers are not counted. Parents do not see each other’s answers.
- **Enforcement on the server:** without agreement to use Nestbox, a pupil can look but nothing is saved; voice recordings are refused without the voice choice (for everyone in a group); photos and videos of a child without agreement wait for the teacher, who must confirm the child cannot be seen; group copies wait when a classmate’s family has not agreed to sharing; a pupil without agreement cannot join a group. When a parent withdraws agreement, work already shared is hidden from families at once (files too) and listed for the teacher to check.
- **Teachers:** a 🛡️ Parents’ choices tab per class (✓ ✕ ⏳ ⚠️ ½), badges on pupils’ names, paper forms (letter or email) recorded with who signed and who entered them, a list of work and reading recordings to check. “Approve all” skips work that needs a check.
- **Admins:** Admin → Parents’ choices with counts per class, CSV export, “Ask all families again” for a new school year, and the option to switch off the first question if the school relies on its public task.
- Docs: [Parents’ choices](docs/admin/consent.md); new four-language paper form; privacy notices, DPIA, record of processing, retention, teacher, admin and parent guides updated. Hatch packs include the child’s consent history and leave out group work showing classmates whose families did not agree to sharing.

### Changed
- The old “Parents agreed that photos may be shared” tick box is replaced. Pupils who had it ticked keep their agreement for photos and sharing, recorded as “before 1.2.0”. **After updating, pupils cannot add work until a parent has agreed to the use of Dyson Nestbox** (or you record a paper form, or switch that question off in Admin → Parents’ choices).
- Drawings made on the drawing pad are not treated as photos.

## [1.1.0] – 2026-12-01

### Added
- **Working together**: after scanning the class QR, pupils tap **👫 Working together?**, choose up to four names and each taps their own pictures (or PIN). Work they add goes into every child’s nest as a separate copy marked *With …* (parents see *Group work*, without the other names). Approving, returning and feedback apply to the whole group at once. Quizzes, spelling, times tables, reading and practice apps still count for one child only. Tapping *I’m finished* signs the whole group out.
- Teachers see 📷✕ next to a partner on a group post when that child’s parents have not agreed to photos being shared with other families.
- New API route `POST /api/class-code/:token/partner`; `/api/me` lists `partners` for pupils.

### Changed
- The transparency page and record of processing list “classmates a piece of work was made with”.

## [1.0.0] – 2026-12-01

The first complete version, after comparing Dyson Nestbox with Seesaw, ClassDojo, Tapestry, Showbie, Book Creator, Toddle, Purple Mash, Spelling Shed and Microsoft Reading Progress, and the new Luxembourg *plan d'études*.

### Added
- **Plan d'études 2026** as a built-in curriculum framework: every sub-domain of every domain for cycles 1–4 (125 items) and the seven cross-curricular themes, in four languages. *Met* = core level (*niveau socle*), *Exceeding* = advanced level (*niveau avancé*). Cycles 1–2 apply from 2026/27, cycles 3–4 from 2027/28. The earlier Luxembourgish list stays so existing marks remain readable.
- **Read it to me with word highlighting** on tasks and quiz questions, using the device's own voices (no text leaves the tablet). Says plainly when a device has no voice for a language (often Luxembourgish); the teacher's recording is always offered first.
- **Reading and seeing settings saved with the account**: easier-to-read letters, large or very large text, higher contrast, less movement, and instructions read aloud automatically. Teachers set them for each pupil, so they follow the pupil to any shared tablet.
- **Proud eggs**: pupils star the work they are proudest of (teachers can star for the youngest).
- **Show my nest**: a full-screen slideshow of starred work for parents' evenings and presenting learning – for pupils, their teachers and their parents. Nothing is saved.
- **Pen marks and pinned notes on work**: teachers draw on a picture of the work and pin written or voice notes to spots on it. Saved as a separate layer – the pupil's picture is never changed.
- **Evidence in report notes**: the work behind each curriculum mark (starred work first), the pupil's proudest work, and their reading progress.
- **Reading aloud log**: pupils record themselves reading a text; the teacher listens, taps the words read wrongly and checks the time; words read correctly per minute are shown as a graph on the pupil's page and in the report. No speech recognition, no automatic scoring.
- **Live class practice** on the classroom board: times tables, spelling (words spoken aloud) or a quiz, with one class score, no names and nothing saved.
- **Tasks away from the screen**: a calm "put the tablet down" page with a clock, then "add a photo of my work".
- **Screen-break reminder** for pupils (School settings, off by default): a calm one-minute break message after the chosen number of minutes. Nothing is recorded.
- **Competence overview** for school leaders: for each standard and class, the share of pupils at *Met* or above – counts only, no names.
- **Book of the year** in every Hatch pack (`book.html`): printable, or save as PDF, proudest work first, with the teacher's marks. Reading-aloud recordings are included in the pack.
- **Built-in documentation** at `/docs/` for the exact version running, with no sign-in and no outside requests: guides, data-protection templates, security documents, changelog. "Help" and new "ⓘ How this works" links open it; security.txt now points to it.
- **Transparency on the front page**: links to the documentation, *What Dyson Nestbox stores*, the source code and the version number; the footer shows the version too.
- **Information on the front page** (optional): the school's own plain-text note about its installation, in up to four languages.
- New guides: [reading and seeing settings](docs/guides/accessibility.md), [how to check what Dyson Nestbox does](docs/transparency.md), and a documentation [index](docs/index.md). Teacher, admin, pupil, parent (4 languages) and curriculum guides updated.
- Demo: starred work, notes pinned on a drawing, an off-screen task, a Luxembourgish reading text with three marked readings, plan d'études 2026 marks and a front-page note.

### Changed
- Reading preferences moved from the device to the account.
- The Docker image includes the documentation.
- Version 1.0.0: the database and API are now considered stable; updates keep adding columns automatically.

### Data protection
- New data, all kept and deleted like other pupil work: recordings of reading aloud with the teacher's marking (words read wrongly, time, words per minute, note); stars on work; teachers' pen layers and pinned notes. New account data: reading and seeing settings. The transparency page, privacy notice templates (4 languages), record of processing, retention schedule and DPIA are updated.
- No AI and no speech recognition anywhere. Speech-to-text was deliberately left out because browsers send recordings to Google or Apple.

## [0.7.0] – 2026-12-01

### Added
- **Forgotten passwords**: "Forgot your password?" on the sign-in page emails a one-time link (60 minutes, in the person's language). Admins can send a reset link to active staff and parents; invited people get a fresh invitation instead. A reset signs the person out everywhere else and keeps two-step sign-in.
- **Email check** in Admin → School settings: shows the mail server in use, sends a test email with the exact result, and lists recent emails as sent, failed (with the server's reply) or saved to the outbox.
- When email is not set up, adding someone or sending a reset shows the link to pass on, with a copy button.

### Fixed
- SMTP: AUTH LOGIN is used when the server does not offer AUTH PLAIN (Microsoft 365 failed before). EHLO now uses the site's host name. Connection errors after STARTTLS no longer crash the server.
- Mail failures were only logged on the server; they are now visible to admins.

### Changed
- **More formal look for staff, parents and the sign-in page**: white header with line icons, underlined tabs, calmer neutral background with the default theme, lighter borders, tidier tables, buttons and form fields. Pupils keep the playful look. School colour themes still apply.
- Emails have a cleaner layout that also works in Outlook, with the link written out under the button.

## [0.6.0] – 2026-12-01

### Added
- **Updates from the admin page.** Admin → Updates checks the project's releases on Codeberg (or GitHub), shows what's new and installs a newer release with one button: backup, restart, health check, automatic rollback. The web app never runs as root; it only requests a release, and a root systemd unit (`deploy/enable-web-updates.sh`, run once) accepts newer tags from the project's repository only. Admins need two-step sign-in; with several schools, only the platform owner.
- **Assessment export for iSAMS and spreadsheets.** Excel (.xlsx, built without libraries) or CSV, one row per pupil with the iSAMS School ID first (for Tracking → Import External Data), or one row per mark. Choose classes (one sheet per class if wanted), subjects and areas, tasks, pupils, dates, and whether to include standards, quizzes, spelling, times tables and practice apps. Levels as words, short codes or numbers, in four languages; a key sheet lists the standards. Preview before download; exports are logged.
- **Task and quiz library.** Save any task or quiz, privately or for all staff, with subject and year group. Recordings and pictures are copied, so items survive the end of the year and staff leaving. Use an item in one or many classes at once.

### Changed
- `deploy/update.sh` no longer assumes `sudo`.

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
