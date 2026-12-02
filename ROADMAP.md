# Roadmap

Ideas after 1.2.0, roughly in order. Suggestions are welcome in the issues.

## Next
- Native-speaker review of Luxembourgish, French and German (interface, guides and the plan d'études labels); Portuguese for families (a large community in Luxembourg), translated by people.
- A pilot term with one school, with a short feedback form for teachers and families.
- Encryption of uploaded files at rest, with per-school keys.
- Backups that include files, and a one-command restore.
- Live testing of the iSAMS and Microsoft 365 connectors with a pilot school.
- Accessibility audit against EN 301 549 / WCAG 2.2 AA, including with pupils who use the reading and seeing settings.
- Follow plandetudes.lu as the Ministry adds digital tools, and offer an import of its descriptors if they are published under an open licence.

## Practice ideas from other open-source learning apps
Looked at in December 2026: TuxMath, KBruch, KAlgebra, Feed the Monster, eduActiv8/Childsplay, Openwords, Parley and KWordQuiz. Any of these would be written fresh for Dyson Nestbox (EUPL-1.2), not copied, since most are GPL desktop apps.
1. **Vocabulary pairs** (from Parley/KWordQuiz): two-language word lists (LB↔FR, DE↔FR, EN↔LB…) with flashcards, multiple choice and typed answers, using the spelling engine. Import and export of KVTML and CSV files so teachers can reuse existing lists.
2. **Number facts beyond times tables** (from TuxMath): addition, subtraction and division facts with the same per-fact tracking as times tables, and a calm optional “meteor” game mode with no leaderboard.
3. **Fractions and percentages** (from KBruch): generated exercises for cycles 3–4 (compare, simplify, convert, mixed numbers), tagged to the plan d’études.
4. **Letters and sounds** (from Feed the Monster and eduActiv8): letter tracing on the drawing canvas and sound-to-letter matching for cycle 1–2, with teachers’ own recordings so Luxembourgish and German sounds are right.

Not planned: KAlgebra (graphing is beyond primary school), Openwords (no longer maintained), and bundling Feed the Monster as-is (its web version is set up for Firebase, which would send data to Google).

## Later
- **Native Android app** (Kotlin) that connects to the school’s own server or a hosted one, with QR-code setup — see [docs/developers/android-app.md](docs/developers/android-app.md).
- Teacher-to-teacher sharing of tasks, quizzes and reading texts between schools, without pupil data.
- Optional translation of teacher messages using a self-hosted engine (for example LibreTranslate), never a third-party cloud by default.
- Calendar export (ICS) for task due dates.
- Consent forms and parents' evening booking, deleted at year end.
- Moodle / LTI 1.3 link-out for secondary schools.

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
