# Roadmap

What the project plans for the next twelve months, roughly in order. It is reviewed with every minor release; finished items move to the [changelog](CHANGELOG.md). Suggestions are welcome in the issues.

## Next 12 months (December 2026 – December 2027)

- **Project:** a second maintainer with full access to every account (see [GOVERNANCE.md](GOVERNANCE.md#if-a-maintainer-is-not-available)), the repositories moved to Codeberg and GitHub organisations, and the OpenSSF Best Practices **gold** badge with OpenSSF Baseline level 3 (silver was reached on 13 December 2026 and Baseline levels 1 and 2 on 20 December; gold and level 3 both wait for the second maintainer's reviews).
- **Android app build:** move off the build settings and APIs that Android Gradle Plugin 9 marks as deprecated (`android.newDsl=false`, `kotlinOptions`, the legacy variant API) before Android Gradle Plugin 10 removes them.
- After 1.27.0: clubs in the families' calendar link and a club linked to a room booking; learning plans in the Hatch pack when shared with the family, and an export for a transfer to another school; seating plans from the MIS timetable; certificates expiring reminders for training leads.
- Rooms: import the timetable's periods and rooms from the MIS or a CSV; vehicles (the minibus) as equipment with a driver check.
- Native-speaker review of Luxembourgish, French, German, Portuguese and Italian (interface, guides, e-mails and the plan d'études labels), by people.
- A pilot term with one school, with a short feedback form for teachers and families.
- Android app 1.3.1 is out (Codeberg, December 2026); next: the first iPhone build (TestFlight), the Google Play closed test and the F-Droid submission.
- Video calls tried across real networks (school Wi-Fi, home broadband, mobile data) with the school's own TURN server.
- **iSAMS:** the Batch API with the key's client secret is in 1.25.0 (as iSAMS requires since 2 November 2026); confirm it with iSAMS and a pilot school, then a REST API connector with OAuth2 client credentials (no secret in the address), read-only, and a listing in the iSAMS marketplace. Until then, CSV import works.
- Live testing of the iSAMS and Microsoft 365 connectors with a pilot school.
- Practice apps served from their own origin or in a sandboxed frame.
- Accessibility audit against EN 301 549 / WCAG 2.2 AA, including with pupils who use the reading and seeing settings and adults who use screen readers.
- An independent security review (the pack is ready in docs/review).
- Follow plandetudes.lu as the Ministry adds digital tools, and offer an import of its descriptors if they are published under an open licence.
- Reading books in Portuguese and Italian (public domain), and Luxembourgish books made with *Make a book*.
- School library: an optional weekly e-mail to families about late books; the British Library and Penguin Random House as catalogues once they can be tested; the Luxembourg union catalogue (a-z.lu).
- Phonics: Portuguese and Italian; more decodable stories for each set, read through by teachers of each language.
- Forms: optional online payment through the school's own provider; a form linked to a calendar event.
- Home reading: a printable reading record for families without the app.
- OneRoster 1.2 next to 1.1; a short guide for a commune or school group hosting many schools (`MULTI_SCHOOL=true`) with a filled-in processor agreement.

## Practice ideas from other open-source learning apps
Looked at in December 2026: TuxMath, KBruch, KAlgebra, Feed the Monster, eduActiv8/Childsplay, Openwords, Parley and KWordQuiz. Any of these would be written fresh for Dyson-Nestbox (EUPL-1.2), not copied, since most are GPL desktop apps.
1. **Vocabulary pairs** (from Parley/KWordQuiz) – *partly done in 1.11.0 (Class → Vocabulary); KVTML import still to do*: two-language word lists (LB↔FR, DE↔FR, EN↔LB…) with flashcards, multiple choice and typed answers, using the spelling engine. Import and export of KVTML and CSV files so teachers can reuse existing lists.
2. **Number facts beyond times tables** (from TuxMath) – *partly done in 1.13.0 (Number Nest's one-minute fact sets)*: addition, subtraction and division facts with the same per-fact tracking as times tables, and a calm optional “meteor” game mode with no leaderboard.
3. **Fractions and percentages** (from KBruch): generated exercises for cycles 3–4 (compare, simplify, convert, mixed numbers), tagged to the plan d’études.
4. **Letters and sounds** (from Feed the Monster and eduActiv8): letter tracing on the drawing canvas and sound-to-letter matching for cycle 1–2, with teachers’ own recordings so Luxembourgish and German sounds are right.

Not planned: KAlgebra (graphing is beyond primary school), Openwords (no longer maintained), and bundling Feed the Monster as-is (its web version is set up for Firebase, which would send data to Google).

## Later
- Teacher-to-teacher sharing of tasks, quizzes and reading texts between schools, without pupil data.
- Task due dates in the phone calendar link (events and parent meetings are already in it since 1.8.0).
- Moodle / LTI 1.3 link-out for secondary schools.

Done in 1.25.0: fixes from the weekly review of 9 December – random library card numbers and a station that keeps the reader itself, trip forms that ask families again after a change, translation of items people can read (cached per school), no kept Google Books descriptions or covers, iSAMS Batch API with the key's client secret, admins told about cover.

Done in 1.24.0: **decodable stories** and **printable** sound mats and cards for phonics; a **home reading record**, class **reading challenges** and **books a child might like**; **trip and activity forms**; **cover teachers** whose access ends by itself; **moving classes up** for the new year in one step; school **network ranges in the setup wizard**; **translation** of messages with the school's own LibreTranslate.

Done in 1.23.0: **phonics** in English, French, German and Luxembourgish – sound cards and a sound check in class, short games at home, results in the mark book.

Done in 1.22.0: more catalogues for ISBN look-ups (Library of Congress), prices and what families pay for lost library books, separated parents.

Done in 1.21.0: a **self-service station** for the school library (children bring books back and borrow them by scanning the book and their name on a class barcode list; the computer can do nothing else), **reservations** with a reserved pile, class barcode lists, and each reader's history for the librarian.

Done in 1.20.0: the **school library** – lending printed books at a library desk (USB scanner or camera), ISBN look-up with covers, library cards and barcode labels, reviews approved by the librarian, what each child has and has read for families, and import and export (CSV, Excel, MARC 21, MARCXML, for example from Reading Cloud); starter books from one file published on Codeberg instead of requests to gutenberg.org; a check before yearbook files are exported.

Done in 1.16.1–1.19.2: signed releases, feature switches for each school, the pupil view and family view for staff, the yearbook (full-quality copies only with the families' yes), video trimming and titles, reading books with a starter list of 80 public-domain books, *Make a book* and the word check, Captain Sharko, and words pupils tap while reading going into their own spelling lists.

Done in 1.13.0–1.16.0: Number Nest maths tools, Web Push, the iPhone app, parents' evenings with video calls (group calls of up to 4, never recorded), Dyson-Mills Data, meeting notes and summaries, offline photo and sound capture in both apps, no double bookings and booking confirmations.

Done in 1.8.0–1.12.0: worksheets, “I can…” and next steps, printable journal, classroom toolkit, class story and wall, calendar with parent meetings and a phone-calendar link, encryption of files at rest, file backups with a restore test, the Health page, Portuguese and Italian for families, vocabulary, the French app, the dyslexia font, the Today page, dark mode and the accessibility check.

Done in 1.3.0: Android app (Kotlin, WebView-based, school branding, managed devices). Done in 1.4.0: phone notifications (half-hourly check, no push service), full-screen video, offline outbox. Next for the app: optional instant push with UnifiedPush.

Done in 1.2.0: parents’ choices (consent) with enforcement.

Done in 1.1.0: pupils working together on one tablet.

Done in 1.0.0: curriculum tags and progress views (plan d'études 2026), pupil-chosen highlights, reading aloud log, live class practice, reading and seeing settings, built-in documentation.

## Will not do
- Adverts, analytics, profiling or selling data.
- Public profiles, likes, followers or leaderboards.
- Open chat between pupils.
- Location tracking or facial recognition.
- AI marking or generation of pupils' work, and automatic scoring of children's voices.
- Speech-to-text that sends children's voices to outside services.
