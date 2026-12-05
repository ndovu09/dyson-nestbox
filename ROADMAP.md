# Roadmap

Ideas after 1.16.0, roughly in order. Suggestions are welcome in the issues.

## Next
- Native-speaker review of Luxembourgish, French, German, Portuguese and Italian (interface, guides, e-mails and the plan d'études labels), by people.
- A pilot term with one school, with a short feedback form for teachers and families.
- First builds of Android app 1.3.0 and the iPhone app (TestFlight), the Google Play closed test and an F-Droid submission.
- Video calls tried across real networks (school Wi-Fi, home broadband, mobile data) with the school's own TURN server.
- Live testing of the iSAMS and Microsoft 365 connectors with a pilot school.
- Accessibility audit against EN 301 549 / WCAG 2.2 AA, including with pupils who use the reading and seeing settings and adults who use screen readers.
- An independent security review (the pack is ready in docs/review).
- Follow plandetudes.lu as the Ministry adds digital tools, and offer an import of its descriptors if they are published under an open licence.

## Practice ideas from other open-source learning apps
Looked at in December 2026: TuxMath, KBruch, KAlgebra, Feed the Monster, eduActiv8/Childsplay, Openwords, Parley and KWordQuiz. Any of these would be written fresh for Dyson Nestbox (EUPL-1.2), not copied, since most are GPL desktop apps.
1. **Vocabulary pairs** (from Parley/KWordQuiz) – *partly done in 1.11.0 (Class → Vocabulary); KVTML import still to do*: two-language word lists (LB↔FR, DE↔FR, EN↔LB…) with flashcards, multiple choice and typed answers, using the spelling engine. Import and export of KVTML and CSV files so teachers can reuse existing lists.
2. **Number facts beyond times tables** (from TuxMath) – *partly done in 1.13.0 (Number Nest's one-minute fact sets)*: addition, subtraction and division facts with the same per-fact tracking as times tables, and a calm optional “meteor” game mode with no leaderboard.
3. **Fractions and percentages** (from KBruch): generated exercises for cycles 3–4 (compare, simplify, convert, mixed numbers), tagged to the plan d’études.
4. **Letters and sounds** (from Feed the Monster and eduActiv8): letter tracing on the drawing canvas and sound-to-letter matching for cycle 1–2, with teachers’ own recordings so Luxembourgish and German sounds are right.

Not planned: KAlgebra (graphing is beyond primary school), Openwords (no longer maintained), and bundling Feed the Monster as-is (its web version is set up for Firebase, which would send data to Google).

## Later
- Teacher-to-teacher sharing of tasks, quizzes and reading texts between schools, without pupil data.
- Optional translation of teacher messages using a self-hosted engine (for example LibreTranslate), never a third-party cloud by default.
- Task due dates in the phone calendar link (events and parent meetings are already in it since 1.8.0).
- Moodle / LTI 1.3 link-out for secondary schools.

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
