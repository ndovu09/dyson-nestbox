# Record of processing activities (GDPR Art. 30) — template

> Fill in the [brackets]. Keep this record up to date and available to the CNPD on request.

| | |
|---|---|
| **Controller** | [School / organising body], [address], [contact] |
| **Data protection officer** | [Name, contact] |
| **Processing activity** | Online learning portfolio and home–school communication (“Dyson-Nestbox”) |
| **Date of this record** | [date] — reviewed [annually] |

## 1. Purposes

1. Pupils record and share their learning (work, recordings, quizzes) with their teachers.
2. Teachers set tasks, give feedback and assess learning.
3. Parents/guardians see their own child’s learning and communicate with the school.
4. The school manages accounts, safeguarding concerns, security and accountability.
5. At the end of the year or on leaving, families receive a copy of the child’s portfolio, after which it is deleted.
6. The school organises events, parent meetings and parents' evenings (in person or by video call, never recorded), and teachers keep notes of meetings and may send families a summary.
7. Families and staff are told when there is something new (e-mail, phone or browser notifications without content).
8. (1.20.0) The school library lends printed books: who has which copy until when, what each pupil has read, reviews pupils write (shown to others only after a librarian approves them), and reminders to families about late books. (1.21.0) Reservations (who waits for which book; the family is told by e-mail when it is ready), and a self-service station: a library computer with a pass that can only lend and take back books, where children choose themselves by scanning their name on a printed class barcode list.
9. (1.23.0) Phonics: children practise reading by sounds in class and at home; their answers and their teachers' checks show the teacher (and, as a summary, the family) which sounds each child knows. Teachers record the sounds in their own voice; children's voices are not recorded.
10. (1.24.0) Home reading: families and children note reading at home; the teacher sees it, answers with a word and sets class reading challenges (books counted for the class together, no ranking). School library books a child might like are suggested from what they borrowed – worked out on the school's own server.
11. (1.24.0) Trip and activity forms: the school asks families whether their child may take part in a trip, activity or club, and a few practical questions; families answer on their child's page or on paper.
12. (1.24.0) Cover: a member of staff covers a class for some days; their access starts and ends by itself.
13. (1.24.0) Translation (optional): a parent or teacher asks for a message, news item or form to be translated by a translation service the school runs itself.
14. (1.29.0) Live lessons (home learning, optional): a teacher teaches a class online, for example on a snow day or during a lockdown; the school keeps a register of who joined. The picture and sound go between the devices and are never recorded or stored.
15. (1.29.0) Server status: the server's own load and free space are measured (numbers only, no personal data) so admins can keep the service available.

## 2. Legal basis

| Purpose | Basis |
|---|---|
| 1–4 | [Art. 6(1)(e) public task under [education law]] / [Art. 6(1)(b) enrolment contract and Art. 6(1)(f) legitimate interest] |
| Security and audit log | Art. 6(1)(c)/(e)/(f) and Art. 32 |
| Photos visible to other families | Art. 6(1)(a) consent of the parents |
| Full-quality photos and videos for the printed school yearbook (1.18.0) | Art. 6(1)(a) consent of every parent with parental responsibility; copies removed within an hour of a withdrawal |
| Parent meetings, video calls, meeting notes and summaries | Same as purposes 1–4 (the school's task / contract and legitimate interest in working with families) |
| Notifications on a phone or in a browser | Art. 6(1)(a) – each person turns them on themselves and can turn them off |
| School library: loans, library card numbers, reviews (1.20.0), reservations and self-service stations (1.21.0), amounts asked for lost or damaged books (1.22.0) | Same as purposes 1–4; showing a review with the pupil's first name to others only with the parents' agreement to share work (Art. 6(1)(a)), otherwise without the name |
| Phonics (1.23.0): pupils' practice answers and teachers' checks; teachers' recordings of sounds and words | Same as purposes 1–4 (teaching); teachers' recordings: Art. 6(1)(e), part of their work, each teacher records and deletes their own |
| Home reading and reading challenges (1.24.0) | Same as purposes 1–4 (teaching); what families note is given by them and can be deleted by them |
| Trip and activity forms (1.24.0) | Same as purposes 1–4 (the school's task / contract); the family's answer is the record that they agreed. Health data must not be asked for here (Art. 9) – schools use their own medical form |
| Cover teachers (1.24.0) | Art. 6(1)(e)/(b) – organising teaching; staff data as for other staff |
| Translation (1.24.0) | Art. 6(1)(e)/(f) – communicating with families in a language they read; on request only, by a service the school runs itself (no transfer to a third party) |
| Live lessons (1.29.0): the lesson and its register | Same as purposes 1–4 (the school's educational task / contract); taking part with a camera is the pupil's choice each time; nothing is recorded |
| Safeguarding concerns | Art. 6(1)(e)/(c) and, where relevant, Art. 9(2)(g) with national child-protection law |

## 3. Categories of data subjects and data

| Data subjects | Data | Source |
|---|---|---|
| Pupils (children, typically aged [4–12]) | First and last name, class, year group, avatar, hashed sign-in pictures/PIN, home code, work content (images, audio, video, text, files), feedback, quiz answers and scores, spelling practice and test answers, times tables practice (facts asked, right/wrong, time taken, scores), teachers' marks against curriculum standards per task, practice-app progress (levels, scores, badges), recordings of reading aloud with the teacher's marking (words read wrongly, time, words correct per minute, note), stars the pupil put on their own work, books read (which book, the page reached, when finished), words the pupil picked out while reading (with their sentence), (1.20.0) school library loans (book, copy, dates lent, due and brought back), library card number and book reviews (stars, text, approval), which classmates a piece of group work was made with, each parent’s answers to the parents’ choices (with date, and who recorded a paper form), teachers' pen marks and pinned notes on work, reading and seeing settings, photo-consent flag | School information system ([iSAMS / CSV / manual]), pupils, teachers |
| Parents/guardians | First and last name, email, language, links to children, notification preferences, messages | School information system, parents |
| Staff | First and last name, email, role, classes, hashed password, two-step sign-in secret (encrypted), messages | School, staff |
| All users | Activity log (user number, action, time), sessions (random ID, times; no IP address stored), concern reports | System |
| Pupils | (1.27.0) Clubs: places, waiting list, who asked, register marks | Families, staff |
| Pupils | (1.27.0) **Learning plans** – strengths, needs, what helps, support, targets, reviews, family comments; **may reveal special categories (health, disability, special educational needs – art. 9)**; encrypted at rest; access limited to the child's staff, plan leads and admins and logged; shared with the family only by decision of the school | Staff, families |
| Pupils | (1.27.0) Praise (value, note, by whom, shown to the family or not); seating plans | Staff |
| Staff | (1.27.0) Fault reports (description, photo, reporter, assignee, notes); training and policy records (item, date, how, certificate file) | Staff |
| Staff | (1.26.0) Room and equipment bookings (which, when, who, what for, class, note, status, who decided); for the usage map, the times a booking could not be made (room or type and time – not who) | Staff |
| Pupils and staff | (1.29.0) Live lessons: class, title, times, which teacher ran it; register of the pupils who joined (first joined, last seen); removals written to the activity log. **No picture or sound is stored.** | Staff, system |
| Families and staff | Calendar replies and volunteer sign-ups; parent meeting bookings (time, teacher, child, chosen language and note), waiting lists; colleagues invited to a video call; the teacher's private meeting notes and the summary sent to families; push-notification addresses of browsers and app installations; photos and recordings captured in the phone app until they are added to a nest | Users |

No special categories of data are collected by design, except in **learning plans (1.27.0)** and possibly in **safeguarding concerns** reported to the safeguarding lead (encrypted since 1.28.2, kept 90 days after closing once copied into the school's child-protection record), which a school may use for children who need extra support: legal basis [to be confirmed by the DPO – e.g. art. 9(2)(g) GDPR with the Luxembourg laws on education and school inclusion, or explicit parental consent, art. 9(2)(a)]; safeguards: encryption at rest, access limited and logged, sharing with the family only on purpose, deletion with the pupil. Pupil work or messages may incidentally reveal such data (e.g. health, religion); teachers approve work before others see it, and pupils are warned when typing personal details.

## 4. Recipients

- School staff according to role (see privacy notice). (1.30.0) IT admins: only the server's health and status and the problem reports people send – no pupil, family or class data.
- Parents: only their own children’s approved work.
- Processor: [hosting organisation] — Art. 28 agreement dated [date].
- Sub-processors: [data centre provider], [email provider], [Google/Microsoft for staff sign-in, if enabled].
- Push services of the browser or phone maker (Apple, Google, Mozilla, Microsoft), only if a person turns on notifications: they receive an empty signal and the device's push address, never content or names.
- Video calls: the picture and sound go directly between the participants' devices (encrypted); if needed they are relayed, still encrypted, by [the school's own TURN server / name the operator].
- Live lessons (1.29.0): the picture and sound go directly between each pupil's device and the teacher's (encrypted); pupils see only whoever the teacher lets present. If needed they are relayed by the school's own TURN server, which cannot read them.
- (1.20.0) Book catalogues, if the school library looks books up by ISBN: [Open Library (Internet Archive), Bibliothèque nationale de France, Deutsche Nationalbibliothek, Google Books]. The school's server sends them **only an ISBN**; no personal data. Covers are copied to the school's server.
- (1.43.0) GitHub, if staff add African Storybook books: the school's server asks for one story's text and pictures at a fixed version; **no personal data** is sent. The files are checked and stored on the school's server, so pupils' devices never contact GitHub.
- (1.20.0) Printers of the school yearbook, if the school sends them yearbook photos: Art. 28 agreement (see the processor agreement template, “Printers”).
- lod.lu (Lëtzebuerger Online Dictionnaire, Luxembourg State), if the *Moien, Hong!* practice app is kept: pupils' devices fetch native-speaker recordings from it and it sees their IP address. No other data is sent.
- (1.26.0) YouTube (Google Ireland / Google LLC) and Vimeo, if teachers add links to their videos: the school's server asks them only about the video (its address) and copies its title and picture; when a pupil presses play, the pupil's device loads their player (youtube-nocookie.com / player.vimeo.com with do-not-track) and they see its IP address. No names are sent. Adverts chosen by the video's owner may be shown. Teachers must tick that they watched the whole part shown before pupils can see it.
- No other recipients. No data is sold.

## 5. Transfers outside the EU/EEA

Push services of Apple, Google, Mozilla or Microsoft (only for people who turn notifications on: an empty signal and the device's push address) and [if enabled] Google/Microsoft staff sign-in (sign-in metadata of staff only): EU–US Data Privacy Framework, adequacy decision of 10 July 2023 (GDPR art. 45). (1.26.0) If teachers add YouTube or Vimeo links: the IP address of a pupil's device when play is pressed (Google LLC and Vimeo.com, Inc., United States; check their current certification under the EU–US Data Privacy Framework, or use files on the school's server instead). [Add any other transfer, with its safeguards.]

## 6. Retention

See [retention schedule](retention.md). In short: pupil data until [30] days after year end or leaving; messages [365] days; calendar events 60 days after they end; meeting times 30 days after the meeting; meeting notes and summaries 365 days; offline captures not added to a nest 7 days; room bookings and the usage map's records 1 year after the day; clubs 1 year after their last day; praise 1 year; closed fault reports 1 year; learning plans until the pupil's record is deleted; training records with the staff account; audit 12 months; backups [30] days.

## 7. Security measures (Art. 32)

- Hosted [on school premises in a locked room] / [in an ISO 27001-certified EU data centre]; full-disk encryption [yes/no].
- HTTPS only; HSTS; strict Content Security Policy; no third-party scripts.
- Passwords and pupil sign-in secrets hashed with scrypt; two-step sign-in mandatory for admins, safeguarding leads, learning-plan leads and staff who see every class, enforced on every page (1.28.2; optionally all staff); each code works once; admin sessions end after 2 hours idle.
- Learning plans, safeguarding concerns and meeting notes encrypted at rest (AES-256-GCM); every opening of a learning plan or of the concerns list is logged (1.28.2).
- Location and other metadata removed from JPEG, PNG and WebP photos; videos and recordings re-encoded without metadata, and deleted if that fails (1.28.2).
- Role-based access; parents limited to their own children; work approval before sharing.
- Rate limiting and lock-outs; class codes limited to the school network [yes/no].
- Photo/video metadata (incl. location) removed; uploads checked by content; [ClamAV scanning].
- Uploaded files and Hatch packs encrypted at rest (AES-256-GCM); encrypted nightly backups of the database and the files, kept [30] days, with a restore test.
- Video calls encrypted end to end between devices (WebRTC DTLS-SRTP); never recorded; set-up messages kept in memory only.
- Activity log of sign-ins, changes, exports and admin access to messages.
- Software updates applied within [7] days of a security release.
- Staff training: [describe].
