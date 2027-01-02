# HTTP API

The browser app and the future Android app use the same JSON API. It is not a public integration API and may change between minor versions until 1.0.

## Conventions

- JSON in and out (`Content-Type: application/json`), except uploads (raw body) and downloads.
- **Authentication:** the `nb_session` cookie (browser) or `Authorization: Bearer <token>` (apps: send `"client": "app"` to `/api/login` to receive a token).
- **CSRF:** every `POST`, `PUT`, `PATCH`, `DELETE` with a cookie session must include the header `X-Nestbox: 1`.
- **Errors:** HTTP status + `{ "error": "code" }`, e.g. `401 {"error":"sign_in_required"}`, `403 {"error":"two_factor_required"}`, `429 {"error":"too_many_attempts"}`.
- Times are ISO 8601 UTC strings. IDs are integers, except file IDs and tokens (strings).

## Public

| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | `{ ok, version }` |
| GET | `/api/public/school` | Name, operator, languages, sign-in options, year-end info |
| GET | `/api/public/stores` | What is stored, why, how long; what is never stored |
| GET | `/.well-known/dyson-nestbox.json` | Machine-readable server info (for the Android app’s server discovery) |
| GET | `/.well-known/security.txt` | |
| GET | `/.well-known/assetlinks.json` | Android App Links: the app's package and signing certificate (`ANDROID_PACKAGE`, `ANDROID_CERT_SHA256`); `[]` when not set |
| GET/POST | `/api/setup` | First-run setup with the setup code |

## Sign-in

| Method | Path | Body / notes |
|---|---|---|
| POST | `/api/login` | `{ email, password, totp?, schoolId?, client? }` → may answer `totp_required` or `choose_school`. 1.39.0: `email` may be the sign-in name of a parent without email (no `@` in it) |
| POST | `/api/logout` | |
| POST | `/api/magic-link` · `/api/magic-link/redeem` | Email sign-in link (15 min, single use) |
| POST | `/api/password-reset` | `{ email }` – always the same answer, whether or not the address is known; sends a link (1 hour, single use). Not for staff who must use the school's Microsoft or Google account |
| GET/POST | `/api/password-reset/:token` | GET: `{ firstName, email, lang }` for the page; POST `{ password }` sets the new password and ends the person's other sessions. Two-step sign-in still applies afterwards |
| GET/POST | `/api/invite/:token` | Accept an invitation, set password. 1.39.0: the token may be the 16-character code of a printed sign-in letter, typed in any case with or without dashes; `GET` also returns `loginName`. The same holds for `/api/password-reset/:token` |
| GET | `/api/class-code/:token` | Class name and pupils (first name + initial, avatar) |
| POST | `/api/class-code/:token/login` | `{ pupilId, pictures: [i,j,k] }` or `{ pupilId, pin }` |
| POST | `/api/class-code/:token/partner` | Signed-in pupil only. Adds a classmate working on the same tablet: `{ pupilId, pictures }` or `{ pupilId, pin }`. Up to 3 partners (`group_full`). Returns `{ partners }`. Work added afterwards is copied into each partner’s nest (`copies` in the `POST /api/posts` reply) and linked by a group key; `group` on a post is a list of names for staff and pupils and `true` for parents. |
| GET/POST | `/api/home-code/:code`, `/login` | Personal home sign-in |
| GET | `/auth/oidc/:provider/start` · `/callback` | `google` or `microsoft`, staff only |
| POST | `/api/demo/start` · `/api/demo/switch` | `{ role, lang? }` |

## Me

`GET /api/me` · `PUT /api/me` (language, digest, `access` = reading and seeing settings `{ font: 'easy', size: 'large'|'xl', contrast, motion: 'reduce', autoRead }`) · `POST /api/me/password` · `POST /api/me/totp/setup|enable|disable`

## Work

| Method | Path | Who |
|---|---|---|
| POST | `/api/files?purpose=…&name=…` | Raw body upload. Purposes: `post_photo`, `post_drawing`, `post_audio`, `post_video`, `post_file`, `feedback_audio`, `instruction_audio`, `instruction_image`, `library_video`, `quiz_voice`, `spelling_audio`, `annotation_image`, `reading_audio`, `story_photo`, `story_video` (allowed set depends on role) |
| GET | `/files/:id` | Anyone allowed to see it; supports `Range` |
| GET | `/api/files/waiting` | Own unattached uploads named `capture-*` from the last 7 days (photos and recordings from the apps' *Capture now, add later*) → `{ files: [{ id, kind, mime, size, name, createdAt, url }] }` (1.15.0) |
| DELETE | `/api/files/:id` | Own unattached post upload (1.15.0) |
| GET/POST | `/api/posts` | List (`classId`, `pupilId`, `status`) / create `{ kind, body, fileIds, assignmentId?, pupilId?, reflection? }` (`reflection` 0–2, pupils only). Posts include `reflection`, `ican`, `hearts`, `hearted`, `comments` (1.8.0) |
| POST | `/api/posts/:id/approve` · `/return` · `/feedback` | Staff; approve takes `{ consentConfirmed }` when a consent check is needed; feedback takes `nextStep: true` (1.8.0) |
| POST | `/api/posts/:id/reflection` | Pupil, own work: `{ value: 0 \| 1 \| 2 \| null }` (1.8.0) |
| GET | `/api/pupils/:id/next-steps` | The pupil, their parents, their staff: the 10 latest visible next steps (1.8.0) |
| GET | `/api/pupils/:id/book?lang=&from=&to=` | Printable journal (HTML, no scripts): the work the family can see, between two days (1.8.0) |
| POST | `/api/posts/:id/heart` · `/api/posts/:id/comments` | The child's own parents: `{ on }` · `{ body }` (comments start as `pending`) (1.8.0) |
| GET | `/api/comments/pending` | Staff: family comments waiting in their classes (`?count=1`) |
| POST/DELETE | `/api/comments/:id/approve` · `/api/comments/:id` | Staff of the child approve or delete; authors can delete their own |
| PATCH/DELETE | `/api/posts/:id` | Staff (`staffOnly`), owner while pending |
| POST | `/api/posts/:id/star` | `{ on }` – pupil (own work) or staff; up to 30 stars per pupil |
| GET/POST | `/api/posts/:id/shares` · `/api/posts/:id/share` | Staff who can see the work: list, or tag colleagues `{ userIds, note }` (1.7.0) |
| DELETE | `/api/posts/:id/share/:userId` | The sharer, the colleague, or an admin |
| GET | `/api/shared` | Work shared with me (`?count=1` for the number); `GET /api/staff-list` lists colleagues |
| POST | `/api/me/view` | `{ as: 'parent' \| 'pupil' \| 'staff', classId?, reset?, name? }` – `GET /api/me` gives staff `viewAs: { current: 'staff'|'parent'|'pupil'|'family', options }` for the *View as* menu, with `parent` only for staff with their own children and `pupil` only for staff with classes (1.28.6); staff linked to their own children switch view in the same session (1.7.0); `pupil` (1.17.0) acts as the class's sample pupil (`users.is_sample`, made on first use, `reset: true` = empty again). `/api/me` then has `preview: { as, classId, className }`; staff with classes get `pupilView: true`. `POST /api/logout` in the pupil view returns to staff (`backToStaff: true`). 1.18.0: `as: 'family'` (sample parent; `/api/threads` and `/api/meetings` writes answer `403 sample_view_only`). |
| POST | `/api/files?purpose=post_video&trimStart=&trimEnd=&title=&full=1` | 1.18.0: trim (seconds), title (≤ 60 characters, drawn over the first 4 s) and a full-quality copy when the yearbook choice allows it |
| POST | `/api/files/:id/full` | 1.18.0: the full-quality picture for a photo just uploaded (raw body; `403 yearbook_consent` without the choice) |
| POST | `/api/posts/:id/yearbook` | `{ on }` – staff choose approved work with photos or videos for the yearbook |
| GET | `/api/admin/yearbook` | 1.18.1: admins (two-step sign-in) – every class with its chosen work and `picked` per file |
| PUT | `/api/yearbook/picks` | `{ fileIds, on }` – the admin's (or a teacher's) ticks, kept in `yearbook_picks` |
| POST | `/api/yearbook/export` | `{ classIds, picked: true, confirmed: true, neutralNames? }` → `{ url }` (1.20.0: `yearbook_confirm_needed` without `confirmed`; `neutralNames` → `class-0001.jpg`): a one-time link (10 minutes, same user) to a ZIP named after the class, or with a folder per class |
| GET | `/api/yearbook?classId=` · `/api/yearbook/files/:fileId` · `/api/yearbook/download?classId=&confirmed=1&neutral=1` | 1.18.0 (1.20.0: `confirmed=1` required): the yearbook list, one file in full quality, everything as a ZIP (up to 1.5 GB) |
| GET | `/api/showcase?pupilId=` | *Show my nest*: starred approved work, or the newest work if nothing is starred |
| POST | `/api/posts/:id/annotate` | Staff: `{ targetFileId, overlayFileId?, pins: [{ x, y, text?, audioFileId? }] }` (x, y from 0 to 1) |
| DELETE | `/api/feedback/:id` | Staff (author or admin): removes feedback and its files |
| GET/POST/PUT/DELETE | `/api/assignments[/:id]` | Tasks; `instructions` and `ican` (1.8.0) are `{ en?, fr?, de?, lb? }`; `worksheet` (1.8.0, needs a picture); `offScreen`, `offMinutes`; `availableFrom` (hidden from pupils and parents before that day). New tasks also take `alsoClassIds` and `repeat: { every: 'day' \| 'weekday' \| 'week' \| 'month', start, until }` (up to 200 copies; answer has `created`). `DELETE …?series=later` deletes this copy and all later ones of its series (1.7.0) |
| GET/POST/PUT/DELETE | `/api/quizzes[/:id]` | Answers are never sent to pupils |
| POST | `/api/quizzes/:id/attempt` | `{ answers: [...] }` → `{ score, max, results }` |
| GET | `/api/quizzes/:id/results` | Staff |
| GET/POST/DELETE | `/api/videos[/:id]` | |
| GET | `/api/pupil/home` · `/api/stickers` | |

## Parents’ choices (1.2.0)

Answers are `{ account?, photos, voice, share }` with `1` (yes) or `0` (no); `account` only when the school asks it (`consentRequired`). Each choice's result is `yes`, `no`, `waiting`, `disagree` or `partial`; anything but `yes` means not allowed. See [Parents’ choices](../admin/consent.md).

| Method | Path | Who |
|---|---|---|
| GET | `/api/consent/:pupilId` | Parent of the child (result, own answers and history, `toDo`, `canAnswer`) or staff (result, each linked parent's answers, full history) |
| PUT | `/api/consent/:pupilId` | Parent with parental responsibility: `{ answers }`. Errors: `consent_answer_missing`, `consent_share_needs_photos`, `not_responsible` |
| POST | `/api/consent/:pupilId/paper` | Teacher or admin: `{ label, allParents, answers }` |
| GET | `/api/consent/class/:classId` | Staff: every pupil's result, work to check (`check`) and reading recordings without voice agreement (`recordings`) |
| GET | `/api/admin/consent` | Admin: counts per class; `?format=csv` for a spreadsheet |
| POST | `/api/admin/consent/round` | Admin: ask every family again |
| PUT | `/api/admin/parent-links/:pupilId/:parentId` | Admin: `{ responsible?, bills?, apart? }` – holds parental responsibility; (1.22.0) gets the school's bills; separated – meetings kept apart from the other parent's |

Enforcement: while a pupil's `account` choice is not allowed, every change a pupil makes is refused with `403 consent_needed` (except sign-in, sign-out and `PUT /api/me`). Voice uploads without the voice choice: `403 consent_voice`. Creating or approving work with photos or videos of a child without the photo (or, in groups, sharing) choice: `409 consent_check` with `consent: [{ type, name, firstName }]` for staff, who send `consentConfirmed: true` to confirm the child cannot be seen; pupils' and parents' work waits for the teacher instead. Parents never see work with an unchecked consent question, and its files return 404. `GET /api/me` includes `consent` (pupils) and `consentNeeded` (parents: children with unanswered choices). Posts for staff include `consent` (the questions still to check).

## Phone notifications (1.4.0)

| Method | Path | Who |
|---|---|---|
| POST | `/api/app/news-token` | Signed-in parent or staff (not pupils, not the demo). Returns `{ token, since }`; up to 5 keys per person |
| POST | `/api/app/news-token/delete` | Signed-in: `{ token }` deletes that key; no body deletes all of this person's keys |
| GET | `/api/app/news?since=<ISO time>` | `Authorization: NewsKey <token>`, no session. Returns `{ count, quiet, now }` only; `401` once the key is gone. Limited to 120 requests an hour per address |

## Reading aloud

`GET /api/reading` (pupil: own classes with own attempts; staff: `?classId=`) · `POST /api/reading` (staff; `{ classId, title, lang, body }`) · `PUT/DELETE /api/reading/:id` · `GET /api/reading/:id` · `POST /api/reading/:id/attempts` (pupil; `{ audioFileId, seconds }`) · `PUT /api/reading/attempts/:aid` (staff; `{ errors: [word positions], seconds, note }` → `{ wcpm }`) · `DELETE /api/reading/attempts/:aid` · `GET /api/reading/pupil/:pupilId` (staff; reviewed readings for the graph)

## Spelling

`GET /api/spelling` (pupil: current lists; parent: `?pupilId=`; staff: `?classId=`) · `GET /api/spelling/:id` · `POST /api/spelling` (staff; `{ classId, title, lang, weekOf, testDate, caseSensitive, words: [{ word, sentence, audioFileId }], pupilIds }`) · `PUT/DELETE /api/spelling/:id` · `POST /api/spelling/:id/attempt` (pupil; `{ mode: 'learn'|'listen'|'unscramble'|'missing', score, max }` or `{ mode: 'test', answers: [{ wordId, typed }] }` — tests are marked by the server) · `GET /api/spelling/:id/results` (staff)

## Library, export, updates

`GET /api/library?kind=&q=&mine=1` (staff) · `POST /api/library` (`{ from: 'task'|'quiz', id, shared, subject, yearGroup, title }`; copies files as `template_*`) · `PUT/DELETE /api/library/:id` (author or admin) · `POST /api/library/:id/use` (`{ classIds, dueDate }`) · `GET /api/export/options?classIds=` · `POST /api/export/marks` (`{ classIds, include: { standards, quizzes, spelling, times, practice }, strands: ['fw|strand'], taskIds, pupilIds, from, to, columns: 'standard'|'task', values: 'words'|'short'|'number'|'number1', layout: 'wide'|'long', sheets: 'one'|'perClass', headers: 'code'|'codeText', lang, format: 'xlsx'|'csv'|'preview' }`; logged as `export_marks`) · `GET /api/admin/updates` (1.45.0: also `fallbackRepo`, `source` – the host whose releases are shown –, `mirror` – true when they come from the mirror –, `primary` – why the project's host could not be asked – and `mirrorFailed`) · `POST /api/admin/updates/install` (`{ tag }`; needs `WEB_UPDATES=true`; a tag the mirror lists is accepted, and `deploy/update.sh` still checks its signature)

## Curriculum standards, mark book, report notes

`GET /api/standards` (staff: switched-on frameworks with their standards, `bands`, `strands`) · tasks take `standards: ['framework:code', …]` in `POST/PUT /api/assignments` · `GET /api/assignments/:id/marks` (staff: standards and pupils with `marks`) · `PUT /api/assignments/:id/marks` (`{ marks: [{ pupilId, standard, level: 0–3 | null }] }` or one mark; only standards linked to the task) · `GET /api/markbook/:classId` (staff: tasks, marks, quizzes, spelling, times tables, practice summaries) · `GET /api/report/:pupilId` (staff) · `GET /api/admin/standards` · `PUT /api/admin/standards/enabled` (`{ off: [keys] }`) · `POST /api/admin/standards/import` (`{ name, key, csv }`; columns code, text, strand, band) · `DELETE /api/admin/standards/import/:key`

## Times tables

`GET /api/times` (pupil: current sets + `me: { bestRate, rank, games }`; parent: `?pupilId=`; staff: `?classId=`) · `GET /api/times/me` (pupil: `levels` per fact, `-1` tricky … `3` known fast) · `GET /api/times/:id` · `POST /api/times` (staff; `{ classId, title, tables: [1–12], division, maxFactor: 10|12, weekOf, dueDate, pupilIds }`) · `PUT/DELETE /api/times/:id` · `POST /api/times/attempt` (pupil; `{ setId | tables, game: 'sprint'|'race'|'nest'|'pairs'|'missing'|'truefalse'|'check', items: [{ t, f, op: 'x'|'d'|'m'|'tf'|'p', given, shown?, ok?, ms }] }` — each item is re-checked; only `[table, factor, op, correct, ms]` is stored; returns `{ correct, total, bestStreak, rate, personalBest, rank }`) · `GET /api/times/:id/results` (staff: pupils + class heat map `cells`) · `GET /api/times/class/:classId` (staff: last 30 days)

## Practice apps

`GET /api/practice/apps` · `GET/PUT /api/practice/:app/progress` (pupil; `{ state, summary }`, state ≤ 64 KB) · `GET /api/practice/:app/class/:classId` (staff). Apps are served from `/apps/<id>/`; see [practice apps](practice-apps.md).

## Classes

`GET/PATCH /api/classes/:id` · `POST /api/classes/:id/qr-reset` · `GET /api/classes/:id/cards` (audited) · `POST /api/classes/:id/pupils/:pid/reset-secret|unlock`

## Communication

`GET/POST /api/announcements` · `DELETE /api/announcements/:id` · `GET /api/messaging/contacts` · `GET /api/messaging/colleagues` · `GET/POST /api/threads` (parents may send `urgent: true`) · `GET /api/threads/:id` (messages include events: `added`, `passed`, `left`, `urgent_done`) · `POST /api/threads/:id/messages` · `POST /api/threads/:id/staff` (`{ userId, leave? }`; with `leave` the person passing it on keeps a read-only copy up to then – `GET /api/threads` lists it with `kept: { to, at }`, `GET /api/threads/:id` returns `kept: true` and only the messages up to the hand-over, 1.28.5) · `DELETE /api/threads/:id/kept` (delete my copy) · `POST /api/threads/:id/leave` · `POST /api/threads/:id/urgent-done` · `POST /api/concerns` · `GET /api/parent/packs` · `GET /api/parent/packs/:id/download` · `GET /pack/:token`

**Class story (1.8.0):** `POST /api/announcements` also takes `fileIds` (purposes `story_photo`/`story_video`, up to 12), `pupilIds` (children who can be seen) and `noChildren`. With files, either `pupilIds` or `noChildren: true` is required (`story_who`), and every child shown needs the photo and share choices (409 `story_consent` with `names`). Announcements include `kind`, `files`, `hidden`, `hearts`, `hearted`, `canHeart` (and `shownNames`/`blockedNames` for staff). `POST /api/announcements/:id/heart` `{ on }` – parents.

## Calendar (1.8.0)

Times are school-local strings (`2026-12-14T15:30`, or `2026-12-14` for all-day) in `SCHOOL_TIMEZONE`.

| Method | Path | Who |
|---|---|---|
| GET | `/api/events?from=&to=` · `/api/events/:id` | Parents and staff: school-wide events and those of their classes. Replies lists only for staff |
| POST/PUT/DELETE | `/api/events[/:id]` | Staff (school-wide: admin; editing: author or admin): `{ classId?, title, body?, place?, start, end?, allDay?, rsvp?, slots?: [{ label, need }], notify? }` |
| POST | `/api/events/:id/reply` · `/api/events/:id/signup` | `{ answer: 'yes' \| 'no' \| 'maybe', people? }` · `{ slot, on? }` (409 `slot_full`) |
| GET | `/api/events/:id/ics` | iCalendar file (UTC times) |
| GET | `/api/meetings` | Upcoming meeting times, parents' evenings, waiting list, `video.available`; families see `free`/`mine` only (and `forPupils`) |
| POST | `/api/meetings/evenings` | Admins (1.14.0): `{ title, day, from, to, minutes, gap, mode: in_person\|video\|both, place?, opensOn?, closesOn?, staff: [ids] }` |
| GET · DELETE | `/api/meetings/evenings/:id` | Staff overview (own times; admins all) · admins delete (families told) |
| POST | `/api/meetings/evenings/:id/autobook` | Parents `{ pupilId, staffIds, mode?, lang?, note? }` → `{ booked, full, already }` (shortest run of times) |
| POST | `/api/meetings/evenings/:id/substitute` | Admins `{ from, to }` (409 `clash`) |
| POST | `/api/meetings/slots/:id/move` | Staff `{ to }` – the family is told |
| POST · DELETE | `/api/meetings/waitlist` · `/:id` | Parents `{ staffId, pupilId }` |
| GET | `/api/meetings/slots/:id/call` | The teacher or the family: times, `iceServers` (STUN, short-lived TURN credentials) |
| POST · GET | `/api/meetings/slots/:id/signal` | WebRTC set-up `{ kind: hello\|offer\|answer\|ice\|bye, data }`; GET `?since=n` long-polls 20 s. Kept in memory only, only in the call window |
| GET · PUT | `/api/meetings/slots/:id/notes` | The teacher of the meeting (or an admin): `{ private, shared, send }` – `send: true` sends `shared` to the family (1.15.0) |
| GET | `/api/meetings/notes` | Parents: summaries sent for their children. Staff: `?pupilId=` all notes for a pupil they teach (1.15.0) |
| GET | `/api/meetings/colleagues` | Staff: colleagues who can be invited to a video call (1.16.0) |
| PUT | `/api/meetings/slots/:id/guests` | The teacher of the meeting (or an admin): `{ staffIds }`, at most 2 – they are told and may join the call (1.16.0) |
| GET | `/api/meetings/slots/:id/ics` | The calendar file of one booked meeting, for the people in it (1.16.0) |
| POST | `/api/meetings/slots` | Staff: `{ classId, date, from, to, minutes?, gap?, place?, notify? }` (up to 60 times) |
| POST | `/api/meetings/slots/:id/book` · `/cancel` | Parents `{ pupilId, mode?, lang?, note? }` (409 `already_booked` / `slot_taken`); cancel: the booker or the teacher |
| DELETE | `/api/meetings/slots/:id` | The teacher or an admin |
| GET/POST/DELETE | `/api/calendar/feed` | Status / make a new private link (returns `url`, `webcal`; only a hash is stored) / stop it |
| GET | `/cal/:token.ics` | The private calendar feed (no sign-in) |

## Teaching time-savers (1.9.0)

| Method | Path | Who |
|---|---|---|
| GET/POST | `/api/comment-bank` | Staff: own and shared comments, most used first · `{ body, nextStep?, shared? }` (same text returns the existing one) |
| POST | `/api/comment-bank/:id/used` | Counts a use |
| DELETE | `/api/comment-bank/:id` | The owner (or an admin) |
| GET | `/api/assignments/:id/overview` | Staff of the class: `{ task, pupils: [{ id, name, avatar, state: missing\|pending\|done\|returned, posts, reflection, hasParent, nudgedAt }], counts, reflection: { yes, nearly, notYet, none } }` |
| POST | `/api/assignments/:id/nudge` | `{ pupilIds }` → `{ sent, skipped }`; families get a `task_nudge` notification; at most once in 20 hours per child and task; children who handed in are skipped |
| POST | `/api/posts/approve-all` | `{ classId }` → `{ approved, needCheck }`; work that needs a check of the families' choices is left |
| POST | `/api/comments/approve-all` | `{ classId }` → `{ approved }` |

**Class wall:** `POST /api/posts/:id/wall` `{ on }` (staff; 409 `not_yet` or `wall_consent`) · `GET /api/class-wall` (pupils: their classes; staff: `?classId=`). Classmates get the work without `feedback`, `reflection` or hearts. Pupils may `POST /api/posts/:id/comments` on wall work of their class; comments wait for a teacher (`GET /api/comments/pending` marks them `byPupil`). Posts include `classWall`.

**Seen by:** announcements include `seen` and `families` for staff (counts only). Parents send `POST /api/announcements/seen` `{ ids }` when news is shown.

**Families:** `PUT /api/me` takes `weeklySummary` and `weeklyPicture` (parents) and `lang: 'pt'` (1.9.0: Portuguese as an interface language; content stays in the four school languages). `/api/me` includes `androidLatest` `{ versionCode, versionName }` for the app hint.

## Health and problem reports (1.9.0)

| Method | Path | Who |
|---|---|---|
| GET | `/api/admin/health` | Admin or IT admin (TOTP); 1.30.0 adds `techTeam: { people: [{ id, name, role }], allAdmins }` – who gets problem reports and server alerts: `{ checks: [{ key, status: ok\|warn\|bad\|unknown, value }] }` for `disk`, `data`, `encryption`, `key`, `backup`, `restoreTest`, `email`, `jobs`, `version`, `problems` |
| POST | `/api/admin/health/restore-test` | Admin: runs the restore test → `{ result }` |
| POST | `/api/ideas` | (1.50.0) Signed-in adults, never pupils; 404 unless the server has `FEEDBACK_EXPORT_TOKEN`. `{ kind: idea\|problem\|like\|other, body (3–1200), lang?, page? }` → `{ ok }`. Saved without the account or the school; `page` is kept as a pattern. Five a day for one person → 429 |
| GET | `/api/ideas/export` | (1.50.0) No sign-in. Header `X-Nestbox-Feedback-Token: <FEEDBACK_EXPORT_TOKEN>`; optional `?since=YYYY-MM-DD` → `{ version, since, count, ideas: [{ id, day, kind, role, lang, page, version, demo, text }] }` (at most 500). Read-only; 403 without the right token, 404 when the server saves no ideas |
| GET | `/api/admin/roost` | (1.37.0) The Dyson-Roost badge for this server. One school: admin (TOTP); several schools: platform owner. → `{ available, host, on, listed, legalReady, result: { tier, checkedAt, expires, nextCheck }, page, privateLink, badge }`; `?refresh=1` asks Dyson-Roost for the newest level |
| POST | `/api/admin/roost` | `{ on, listed? }` → the same, plus `outcome` (`queued`, `known`, `no_file`, `unreachable`, `wait`, `network`). On: makes the key, publishes `/.well-known/dyson-roost.json`, tells Dyson-Roost the address. Off: the file answers 404 |
| POST | `/api/admin/roost/key` · `/api/admin/roost/check` | A new private link · ask Dyson-Roost to check again |
| GET | `/.well-known/dyson-roost.json` · `/privacy` · `/legal` | Public. The consent file (404 when off), and the privacy and legal notices as plain HTML (`?lang=`, `?school=slug`) |
| POST | `/api/problems` | Parents and staff: `{ body, details, shotId? }` (1.29.1: `shotId` = a file uploaded with `purpose=problem_shot` by the same person, used by one report only; admins get it as `shot: '/files/<id>'` in `/api/admin/problems`) – only `version, appVersion, page, screen, viewport, pixelRatio, browser, language, online, standalone, errors, time` are kept; 10 an hour |
| GET | `/api/admin/problems` | Admin or IT admin |
| POST | `/api/admin/problems/:id/close` | Admin or IT admin: `{ open? }` |
| DELETE | `/api/admin/problems/:id` | Admin or IT admin |

## IT admins and staff sign-in (1.30.0)

- Role `it`: created with `POST /api/admin/users { role: 'it', … }` (staff flags and classes are ignored and cleared). Two-step sign-in is required. An IT admin may call only `/api/me…`, `/api/logout`, `/api/push/…`, `/api/public/…`, `POST /api/problems`, `POST /api/files?purpose=problem_shot`, `/api/admin/health…`, `/api/admin/status` and `/api/admin/problems…`; everything else answers `403 it_admin_not_allowed`. `/files/:id` serves them only `problem_shot` files.
- `PATCH /api/admin/users/:id { itContact }` (admins only): also gets problem reports and server alerts. Problem notifications go to `techContacts()` in *server/perms.js*: active IT admins and admins with `it_contact`, otherwise every admin.
- `PUT /api/admin/staff-sign-in { mode: 'any' | 'school' }` – admin with two-step sign-in. `409 school_sign_in_not_set_up` without a Google domain or Microsoft tenant and server keys. Switching to `school` ends the sessions of staff and IT admins (not admins). Audited as `staff_sign_in_changed`. `GET /api/admin/settings` returns `staffSignIn: { mode, google, microsoft, serverGoogle, serverMicrosoft, passwordStaff }`; `/api/public/school` returns `staffSignIn: 'any' | 'school'`.
- With `school`: `POST /api/login` for staff/IT admins answers `403 use_school_sign_in` after a correct password (a wrong one still says `wrong_email_or_password`); magic links and password resets are not sent; `GET /api/invite/:token` returns `schoolSignIn: { slug, google, microsoft }` and `POST` answers `403 use_school_sign_in`. Admins with two-step sign-in are not affected.
- `/auth/oidc/:provider/callback` also accepts staff whose invitation is still open, activates them and marks the invitation used.

## 1.12.0

- `GET /api/teacher/today` (staff): `{ stats: { toApprove, pupils, openTasks, workThisWeek }, due: [{ id, title, classId, className, due, done, total }] }`
- `PUT /api/posts/:id/describe` (staff who can see the pupil, or the pupil): `{ altText, transcript }`; posts include `altText` and `transcript`.
- `access.theme` in `PUT /api/me`: `'' | 'light' | 'dark'`.
- `GET /?a11ycheck=1` is the only page that may be framed (by the same site).

## Vocabulary (1.11.0)

| Method | Path | Who |
|---|---|---|
| GET | `/api/vocab/me` | Pupil: teacher lists, recordings of built-in words, `showText`, `daily`, open `checks`, `voice` |
| POST | `/api/vocab/attempts` | Pupil: `{ items: [{ list: 'b:animaux' \| 'l:<id>', word, skill: listen\|read\|spell\|speak\|sentence\|gender, result: 0\|1\|2, error: accent\|gender\|spelling\|missed, check?, audioFileId? (speak, purpose vocab_speak) }] }` |
| GET | `/api/vocab/class/:classId` | Staff: lists, topics, settings, checks, per-pupil `skills`, `errors`, `known`, `weekly`, `checks`, `toWork` |
| GET | `/api/vocab/class/:classId/map?list=` | Word map |
| GET | `/api/vocab/class/:classId/speaking` · PUT/DELETE `/api/vocab/attempts/:id` | Spoken answers; `{ result }` |
| POST/PUT/DELETE | `/api/vocab/lists[/:id]` | `{ classId, title, lang, emoji, text }` (one word per line) |
| POST | `/api/vocab/items/:id/media` | `{ kind: audio\|sentence\|image, fileId }` (purposes `vocab_audio`, `vocab_image`) |
| GET/POST | `/api/vocab/recordings` | Built-in words and their school recordings; `{ word, fileId? }` |
| PUT | `/api/vocab/class/:classId/settings` | `{ showText: auto\|always\|never, dailyList, dailyN, standards: { skill: standardKey } }` |
| POST/DELETE | `/api/vocab/checks[/:id]`, `/api/vocab/checks/:id/close` | `{ classId, title, list, words? }` |

`/api/markbook/:classId` adds `vocab` per pupil and `vocabStandards`; `/api/report/:pupilId` adds `vocab`.

## Reading books (1.19.0)

Feature key `books` (403 `feature_off` when switched off).

| Method | Path | Who |
|---|---|---|
| GET | `/api/books` | Staff: the school's books (`status`: draft, importing, review, published, failed; `flagged` pages, `classIds`, `canEdit`). Adds built-in books on first use |
| GET | `/api/books/catalogue` | Staff: the starter list (`ebook`, `title`, `lang`, `age`, `people` with death years, `pictures`, `drop`, `notes`, `freeFrom`, `free`, `bookId`) |
| POST | `/api/books/import` | Staff: `{ ebook }` from the starter list; read from the starter-books file on the server, in the background (`starter_pack_missing`, `book_not_free_yet`, `book_already_imported`, `book_not_in_list`). 1.20.0: no requests to gutenberg.org |
| POST | `/api/books/import-file?ebook=` | Staff: raw body = Project Gutenberg's "HTML (zip)", up to 40 MB (`book_bad_zip`, `import_wrong_book`) |
| GET | `/api/books/pack` | Staff: `{ pack: { installed, version, books, bytes, download }, published: { version, url, verified }, admin }` (1.20.0) |
| POST | `/api/books/pack/download` | Admin: the server downloads the starter-books file from `STARTER_BOOKS_URL` / `server/books/starter-pack.json` in the background (`pack_not_published`, `pack_download_failed`, `pack_wrong_file`) |
| POST | `/api/books/pack/upload` | Admin: raw body = the starter-books ZIP, streamed to disk (`pack_bad_file`, `pack_wrong_file`) |
| POST · GET · PUT · DELETE | `/api/books[/:id]` | `{ title, author, illustrator, lang, age, credits, coverFileId }`; GET returns `pages` with `flags` |
| POST · PUT · DELETE | `/api/books/:id/pages[/:pageId]` | `{ text, imageFileId (purpose book_image) \| null, imageAlt, after?, checked? }` |
| PUT | `/api/books/:id/order` | `{ pageIds }` |
| POST | `/api/books/:id/publish` | `{ checked? }` (409 `book_flagged` with `flagged`), `{ publish: false }` hides it |
| PUT | `/api/books/:id/classes` | `{ classIds, on }` |
| GET | `/api/books/african` | Staff (1.43.0): the African Storybook list (`id`, `title`, `text`, `pictures`, `translation`, `adaptation`, `level` 1–4, `age`, `pages`, `words`, `bookId`, `bookStatus`) |
| POST | `/api/books/african/import` | Staff (1.43.0): `{ id }`; the server fetches the story and its pictures from `raw.githubusercontent.com` at the commits in `server/books/african-storybook.json`, checks each file's SHA-256, puts one picture on every page (the first is the cover) and leaves the book in `review` (`asb_not_in_list`, `book_already_imported`; a failed book has `importError` `asb_unreachable`, `asb_changed` or `asb_picture_missing`). Books have `source: 'asb'` and `asb` = the story number |
| GET | `/api/books/progress?classId=` | Staff: books of the class and each pupil's `progress[bookId]` (`page`, `furthest`, `pages`, `finished`, dates) |
| GET | `/api/bookshelf` · `/api/bookshelf/:id` | Pupil: books given to their classes; one book with `pages` and the saved `page` |
| PUT | `/api/bookshelf/:id/progress` | Pupil: `{ page }` (0-based); the last page marks the book finished |

| GET · POST · DELETE | `/api/words[/:id]` | Pupil (1.19.2): their words (`word`, `lang`, `sentence`, `book`) and `spelling` (language → their own spelling list id); POST `{ word, sentence, bookId? , lang? }` (the book's language wins; `not_a_word`) returns `{ word, added, spellingListId }` |

`/api/markbook/:classId` and `/api/report/:pupilId` add `books` (`books`, `finished`, `reading`, `words` by language); `/api/books/progress` adds `words` per pupil. Spelling lists made from pupils' words have `fromBooks: true`, are left out of the teacher's list and cannot be edited (`list_from_books`).

## School library (1.20.0)

Feature key `lending` (403 `feature_off`). *Librarian* = admin, or staff with `isLibrarian` (set with `PATCH /api/admin/users/:id { isLibrarian }`); otherwise 403 `librarian_only`.

| Method | Path | Notes |
|---|---|---|
| GET/PUT | `/api/lending/settings` | Staff read, librarians change: `{ loanDays, maxLoans, maxRenewals, pupilsRenew, maxReservations (0 = off), holdDays, sources: ['openlibrary','bnf','dnb','google'], barcodePrefix, nextBarcode }` |
| GET | `/api/lending/titles?q=&lang=&age=&available=1&sort=new\|author\|popular&page=` | Staff, pupils, parents (pupils and parents: titles with a copy). 60 a page. `q` can be an ISBN or a copy's barcode |
| GET | `/api/lending/titles/:id` | Title with `copyList` (staff; borrower for librarians), approved reviews and the caller's own (`reviewList`), `waiting`, `held`, and (1.21.0) `myReservation { id, status, position }`, `haveIt`, `canReserve` |
| POST | `/api/lending/titles` | Librarian: title fields, `copies` (new barcodes), `barcodes` (labels already on the books), `location`, `coverUrl` (from a look-up; only catalogue hosts) or `coverFile` (upload with purpose `library_cover`) |
| PUT/DELETE | `/api/lending/titles/:id` | Librarian (`title_on_loan`) |
| POST | `/api/lending/titles/:id/copies` | Librarian: `{ count }` or `{ barcode, location }` (`barcode_used`) |
| PUT/DELETE | `/api/lending/copies/:id` | Librarian: `{ barcode, location, note, status: available\|lost\|damaged\|withdrawn }`; lost ends an open loan |
| GET | `/api/lending/lookup?isbn=` | Librarian: `{ isbn, existing, found: { title, author, …, covers, from }, sources }`; only the ISBN is sent, by the server (`isbn_invalid`, `too_many_lookups`) |
| GET | `/api/lending/scan?code=` | Librarian: `{ type: 'copy'\|'borrower'\|'title'\|'unknown', … }` – a copy's barcode, a library card or an ISBN |
| GET | `/api/lending/borrowers?q=\|classId=` · `/api/lending/borrowers/:id?full=1` | Librarian. The list has `loans`, `read`, `reserved`; `full=1` adds `history` (every loan, with dates), `reviews` and `reservations` |
| POST | `/api/lending/issue` | Librarian: `{ borrowerId, code \| copyId, due?, force? }` (`loan_limit`, `copy_on_loan`, `copy_not_available`, `already_lent_to_borrower`, `no_copy_available`, `not_in_library`; 1.21.0: `copy_held { for }` – on the reserved pile for someone else, `title_reserved { for }` – someone is waiting; `force` lends anyway and puts them back to waiting) |
| POST | `/api/lending/return` | Librarian: `{ code \| copyId \| loanId }` → `{ loan, late, reservedFor? }` – `reservedFor`: put it on the reserved pile (`not_on_loan`, `several_copies_out`, `copy_held`) |
| POST | `/api/lending/loans/:id/renew` | Librarian (`{ force }`), or the pupil when `pupilsRenew` (`renew_limit`) |
| GET | `/api/lending/loans?view=current\|overdue\|returned&classId=` | Librarian: loans with borrowers and `counts` |
| POST | `/api/lending/remind` | Librarian: `{ loanIds? }` → e-mails to families of pupils with late books (once a day per loan) |
| GET | `/api/lending/cards?classId=&make=1` · PUT `/api/lending/cards/:userId` | Librarian: library cards (make missing numbers); set one (`card_used`, `card_is_a_book`) |
| GET | `/api/lending/labels?titleIds=\|days=` | Librarian: copies for barcode labels |
| POST | `/api/lending/titles/:id/review` | Pupils and staff: `{ stars 1–5, body, hideName }` → `{ status: pending\|approved }` |
| GET · POST | `/api/lending/reviews?status=` · `/api/lending/reviews/:id/decide` | Librarian: `{ approve, note }` |
| DELETE | `/api/lending/reviews/:id` | The author or a librarian |
| GET | `/api/lending/mine` | Pupil (or staff): `{ current, history, reviews, reservations, toReview, canRenew, card }` |
| POST | `/api/lending/titles/:id/reserve` | Pupils and staff (1.21.0) → `{ reservation, onShelf }` (`reservations_off`, `already_reserved`, `you_have_it`, `no_copies`, `reservation_limit`) |
| DELETE | `/api/lending/reservations/:id` | The person who reserved it, or a librarian; a copy on the pile goes to the next person or back on the shelf |
| GET | `/api/lending/reservations` | Librarian: `{ ready: [on the reserved pile, with barcode and borrower], waiting: [with position and copies on the shelf], holdDays }`; holds not collected in time end here |
| POST | `/api/lending/reservations/:id/hold` | Librarian: `{ code? }` puts a copy from the shelf on the pile (`not_this_book`, `copy_not_available`) |
| GET | `/api/lending/child/:pupilId` | Parents of the child, the child, staff who teach them: `{ current, history, reviews }` |
| POST | `/api/lending/import/preview?name=` | Librarian: raw body = CSV, TSV, XLSX, MARC 21 or MARCXML → `{ token, format, kind, columns, sample, mappings, fields }` |
| POST | `/api/lending/import/run` | Librarian: `{ token, kind: catalogue\|loans\|cards, mapping, noBarcode: new\|skip }` → `{ counts, problems }` (`import_expired`) |
| GET | `/api/lending/export?what=catalogue\|marc\|marcxml\|loans\|reviews\|cards\|all` | Staff for the catalogue and MARC; librarians for the rest (names) |

### Phonics (1.23.0)

Languages `en`, `fr`, `de`, `lb`; sets are counted from 0. Feature key `phonics`.

| Method | Path | |
|---|---|---|
| GET | `/api/phonics/content?lang=` | Staff and pupils: `{ sets: [{ index, sounds: [{ id, display, hint, pic, kind }], tricky, pseudo, syllables }], words: [{ text, pic, parts: [{ t, id, silent?, split?, splitStart? }], set, own, hidden }], voices: { 's:<sound>' \| 'w:<word>': url }, mySet }` – pupils get no hidden words; voices: the viewer's own teachers (or own recordings) first |
| GET | `/api/phonics/me` | Pupil: `{ langs: [summary] }` – summary: `{ lang, set, sets, taught, secure, practised, learning, known: [sounds], reading (%, after 5 words), weekTries, weekMinutes, lastPractice }` |
| POST | `/api/phonics/attempts` | Pupil: `{ lang, results: [{ activity: sound\|read\|spell\|tricky\|syllable\|story, item, ok, ms }] }` (≤ 60; `not_learning_this`) |
| GET | `/api/phonics/child/:id` | Parent (or staff): `{ langs: [summary] }` |
| GET · PUT | `/api/phonics/class/:classId` | Staff of the class: pupils with summaries and own sets · `{ lang, set }` (`set: null` stops the language) |
| GET · PUT | `/api/phonics/pupil/:pupilId` | Staff: every sound taught so far with `status` (secure, practised, learning, new), checks, practice this week, words missed · `{ lang, set }` (`null`: back to the class set) |
| POST | `/api/phonics/checks` | Staff: `{ pupilId, lang, items: [{ item, kind: sound\|word\|pseudo\|tricky, ok }] }` |
| POST | `/api/phonics/markbook` | Staff: `{ classId, lang, standard }` – one mark per pupil from the share of sounds known |
| GET · POST | `/api/phonics/recordings` | Staff: all recordings by item · `{ lang, item: 's:<sound>' \| 'w:<word>', fileId \| null }` (upload purpose `phonics_audio`; `unknown_item`) |
| POST · DELETE | `/api/phonics/words` · `/api/phonics/words/:id` | Staff: `{ lang, word: 'sh·i·p\|🚢' }` (`sound_not_taught { sounds }`, `word_exists`) |
| POST | `/api/phonics/hide` | Staff: `{ lang, text, hidden }` |
| GET | `/api/phonics/stories?lang=` | (1.24.0) Staff: every story; pupils: stories of their set and before, not hidden – `{ stories: [{ key: 'b<n>'\|'s<id>', own, hidden, set, title, pages, pic, read, problems? }] }` |
| GET | `/api/phonics/stories/:key?lang=` | (1.24.0) `{ title, set, titleWords, pages: [{ pic, words: [{ gap } \| { word, parts } \| { word, tricky } \| { word, unknown }] }] }`; staff get `raw`, `notTaught`, `check` for their own stories |
| POST | `/api/phonics/stories/check` | (1.24.0) Staff: `{ lang, set, title, pages: [{ text, pic }] }` → `{ problems, notTaught, check }` |
| POST · PUT · DELETE | `/api/phonics/stories` · `/api/phonics/stories/:id` | (1.24.0) Staff: the school's own stories (same body) |
| POST | `/api/phonics/stories/hide` | (1.24.0) Staff: `{ lang, key, hidden }` |

The mark book (`GET /api/markbook/:classId`) and report notes (`GET /api/report/:pupilId`) add `phonics` (the summaries).

### Lost books (1.22.0)

Titles have `price` (euro cents); `POST/PUT /api/lending/titles` take `price` in euros as typed (“7,99”). Settings add `chargeLost`, `lostFee`, `defaultPrice` (cents out, euros in). `GET /api/lending/lookup` adds `priceCents`, `origin` (which catalogue gave each field), `coverFrom` and `coverSizes` (biggest first).

| Method | Path | |
|---|---|---|
| PUT | `/api/lending/copies/:id` | `{ status: 'lost' \| 'damaged', charge?: false \| true \| { price, fee } }` – on loan to a pupil: lost is charged when `chargeLost` is on (title price or the default, plus the fee); damaged only when asked. → `{ copy, charge }` |
| GET | `/api/lending/charges?status=open\|paid\|waived\|cancelled\|all` | Librarian: `{ charges: [{ id, pupil, title, barcode, reason, price, fee, total, status, note, createdAt, doneAt }], open: { count, total } }` |
| POST | `/api/lending/charges` | Librarian: `{ pupilId, title, barcode?, reason: lost\|damaged\|other, price, fee, note }` (`amount_needed`) |
| PUT | `/api/lending/charges/:id` | Librarian: `{ status?: open\|paid\|waived\|cancelled, price?, fee?, note? }` |
| GET | `/api/lending/export?what=charges` | Librarian: CSV |

`GET /api/lending/child/:id` adds `charges` for the parents who get the school's bills (and librarians), never for the pupil. A lost copy scanned back in (`POST /api/lending/return`) answers `{ found, title, reservedFor, chargesCancelled, paidCharges }`.

### Self-service station (1.21.0)

A station is a computer with an `nb_kiosk` cookie (HttpOnly, SameSite=Strict; the server keeps its SHA-256) and **no user session**. It reaches only the `/api/kiosk…` routes; every other route answers as for someone signed out. A librarian's own session works as a *preview* (`preview: true`) without starting a station.

| Method | Path | |
|---|---|---|
| POST | `/api/lending/kiosks` | Librarian, not in the demo: `{ name, pin (4–8 digits), days (0 = until midnight, up to 14) }`. Ends the caller's session on this device and sets the station cookie (`kiosk_pin_needed`) |
| GET · DELETE | `/api/lending/kiosks` · `/api/lending/kiosks/:id` | Librarian: running stations (`name, startedBy, createdAt, expires, lastSeen`); stop one |
| GET | `/api/kiosk/status` | Anyone: `{ running }` – is this device a station (asked by the app when nobody is signed in) |
| GET | `/api/kiosk` | Station or preview: `{ kiosk: { name, school, expires, preview, maxLoans } }` (401 `kiosk_not_started`) |
| POST | `/api/kiosk/scan` | Station or preview: `{ code, readerId?, copyId? }` → `{ action, book?, reader?, by?, due?, late? }`. `action`: `hello` (a name: first name and their books), `need_reader` (a book to borrow: scan a name next), `lent`, `returned`, `returned_reserved` (brought back and wanted: put it on the pile), `reserved` (not lent: put it on the pile), `too_many`, `already_yours`, `see_librarian` (lost, damaged), `use_label` (an ISBN shared by several copies), `unknown`. 150 scans a minute (`too_many_scans`) |
| POST | `/api/kiosk/close` | Station: `{ pin }` ends it and removes the cookie (`kiosk_wrong_pin`; 5 tries in 10 minutes, then `too_many_tries`) |

## Admin (TOTP required)

`GET /api/admin/competences?framework=` – counts per standard and class of pupils' latest level (no names). `PUT /api/admin/settings` also takes `featuresOff: ['messages', 'app:type', …]` (1.16.2; unknown keys are dropped; `GET` returns `features: { off, list, apps }`, and `/api/me` gives `school.featuresOff`; a switched-off feature answers `403 { error: 'feature_off', feature }`), `breakMinutes` and `frontInfo: { enabled, title: { en… }, text: { en… } }`.


`GET /api/admin/overview` · `GET/POST /api/admin/users` · `PATCH/DELETE /api/admin/users/:id` · `POST /api/admin/users/:id/invite|unlock|reset-2fa|leave|pause` (1.39.0: `POST /api/admin/users` accepts a parent without `email` and answers with `user.loginName` and `letter: { kind, loginName, code, link, firstName, lang, validUntil }`; `invite` answers with the same `letter` for an account without email; `PATCH` with `email: ""` removes a parent's address) (1.35.3: `pause` signs the person out at once and refuses sign-in until `POST /api/cover/resume/:userId`; nothing is deleted; not for oneself) · `GET/POST /api/admin/classes` · `PATCH/DELETE /api/admin/classes/:id` · `GET/PUT /api/admin/settings` · `GET /api/admin/audit` · `GET /api/admin/concerns` · `PATCH /api/admin/concerns/:id` · `GET /api/admin/email-log` (1.35.2: only the admin's own school's messages) · `POST /api/admin/email-test` (a test message to the admin's own address) · `POST /api/admin/import/preview|apply` · `GET/PUT /api/admin/roster` · `GET /api/admin/data` · `POST /api/admin/year-end/run` · `GET /api/admin/packs/:id/download` · `GET /api/admin/export/:pupilId` · `POST /api/admin/backup`

## Logo and colours (admin)

`PUT /api/admin/branding/theme` (body `{ theme: { primary, background, accent } }` or `{ theme: null }` for the default; checked for readability) · `POST /api/admin/branding/logo` (raw PNG body, max 1 MB) · `DELETE /api/admin/branding/logo` · `GET /branding/:schoolId/logo.png` (public)

`/api/public/school` and `/api/me` include `school.theme`, `school.logoUrl` and `docsUrl`.

## Platform (multi-school, platform owner)

`GET/POST /api/platform/schools` · `DELETE /api/platform/schools/:id` (body `{ confirmName }`)


### Home reading (1.24.0)

Feature key `home_reading` (suggestions need `lending`).

| Method | Path | |
|---|---|---|
| GET | `/api/home-reading/:pupilId` (`me` for a pupil) | The pupil, their parents, their staff: `{ pupil, today, entries: [{ id, day, title, titleId, minutes, how, finished, comment, teacherNote, seen, byRole, by, mine, canChange }], week: { days, minutes }, streak, challenges: [{ …, total, pupils, reachedEach, mine: [{ title, day, from: record\|library }] }] }` |
| POST | `/api/home-reading` | `{ pupilId?, day (YYYY-MM-DD, last 60 days), title, titleId?, minutes?, how: together\|to_me\|alone\|listened, finished, comment }` |
| PUT · DELETE | `/api/home-reading/entry/:id` | The writer, within 14 days (staff may delete) |
| POST | `/api/home-reading/entry/:id/note` | Staff: `{ note }` – also marks it seen |
| GET | `/api/home-reading/class/:classId?from&to` | Staff of the class: per pupil `{ days, minutes, finished, unseen, last, entries }`, challenges with `perPupil` |
| POST | `/api/home-reading/class/:classId/seen` | Staff: marks all as seen |
| POST · PUT · DELETE | `/api/reading-challenges` · `/:id` | Staff: `{ classId, title, goalBooks, eachBooks, startsOn, endsOn, counts: both\|log\|library }` |
| GET | `/api/lending/suggest/:pupilId?n=` | `{ books: [title + { why: [author\|series\|subjects\|classmates\|popular], score }] }` |

### Trip and activity forms (1.24.0)

Feature key `forms`. Mail kinds `form_new`, `form_new_open`, `form_reminder`.

| Method | Path | |
|---|---|---|
| GET · POST | `/api/forms` | Staff: list (`?classId=`) with `counts` · `{ kind: trip\|activity\|club\|other, title, body, place, startsAt, endsAt, deadline, costCents, payNote, consent: yesno\|seen\|none, who: one\|all, questions: [{ type: yesno\|choice\|text, label, options, required }], classIds, pupilIds }` |
| GET · PUT · DELETE | `/api/forms/:id` | Staff: the form (with `version`), `questions`, `pupils: [{ status: yes\|no\|seen\|done\|partly\|waiting\|changed, answers: [{ …, version, outdated }] }]` · change (questions only before any answer; `closed`). 1.25.0: changing the title, text, place, times, cost or kind after answers → `{ changed: true, version, asked }`, families who answered are e-mailed (`form_changed`) and their answers stop counting until they confirm |
| POST | `/api/forms/:id/remind` | Staff: email those still to answer (429 `reminded_recently` within 12 h) |
| POST | `/api/forms/:id/paper` | Staff: `{ pupilId, answer \| null }` |
| GET | `/api/forms/:id/export` | Staff: CSV |
| GET | `/api/forms/mine` | Parent: `{ forms: [form + { children: [{ id, name, status, mine, onPaper }], open, todo }], todo }` |
| POST | `/api/forms/:id/answer` | Parent with parental responsibility: `{ pupilId, answer, answers, signedName, version }` – 409 `form_changed` if `version` is not the form's current one (1.25.0) |

### Cover and moving up (1.24.0)

| Method | Path | |
|---|---|---|
| GET | `/api/cover` | Staff: `{ today, classes (they may give cover for), canPause, covers, mine }` |
| GET | `/api/cover/staff` | Staff who may give cover: names of staff |
| POST | `/api/cover` | Admin, or a class's own teacher: `{ classIds, userId, startsOn, endsOn, note, pauseAfter (admin) }` |
| PUT | `/api/cover/:id` · POST `/api/cover/:id/end` | Change · end now (or call off) |
| POST | `/api/cover/resume/:userId` | Admin: open a paused account |
| GET | `/api/admin/move-up` | Admin: classes with pupils, staff and suggested names |
| POST | `/api/admin/move-up` | Admin: `{ label, dryRun, plan: [{ classId, how: new\|rename\|leave\|none, name, yearGroup, staffIds?, pupils: { id: stay\|leave\|with:<classId> } }] }` → `{ summary }` |

`/api/me` adds `cover: [{ id, name, endsOn }]` for staff. `GET /api/setup` adds `network` (a suggested range); `POST /api/setup` takes `networkChoice: school\|anywhere` and `classCodeNetworks`.

### Translation (1.24.0)

Feature key `translate`; needs `LIBRETRANSLATE_URL`.

| Method | Path | |
|---|---|---|
| GET | `/api/translate/languages` | `{ on, langs }` |
| POST | `/api/translate` | Parents and staff: `{ kind: message\|news\|form, id, to }` → `{ text, from }` – only items the person can read (1.25.0; free text is refused); 300 a day per person; cached per school |

### 1.25.0

| Method | Path | |
|---|---|---|
| POST | `/api/lending/cards/reissue` | Librarian: `{ classId?, onlyGuessable (default true) }` → `{ reissued }` – random card numbers ("N" + 8 digits + Luhn check digit); `GET /api/lending/cards` adds `guessable` |
| POST | `/api/kiosk/forget` | Station: forget the name and the book waiting for a name. `POST /api/kiosk/scan` takes only `{ code }`; the reader and waiting book are kept on the server for each station (30 s) |

Mail kinds `form_changed`, `cover_given` (to admins when a class teacher gives cover). iSAMS roster config takes `clientSecret` (the Batch API key's client secret).

### Rooms and equipment (1.26.0)

Feature key `rooms`; staff only (children and families get 403). Times are school-local `YYYY-MM-DDTHH:MM`. Room managers are admins and staff with `users.room_manager`.

| Method | Path | |
|---|---|---|
| GET | `/api/rooms[?all=1]` | `{ rooms: [{ id, kind: room\|equipment, name, type, building, capacity, units, description, photo, needsApproval, maxWeeksAhead, maxHoursWeek, onlyUsers, active, mayBook }], periods, manager, today, pending }` (`all=1`: managers, hidden ones too) |
| GET | `/api/rooms/day?day=&days=1..7&roomId=` | `{ bookings, closures }` – the day grid, or a room's week |
| GET | `/api/rooms/mine` | Your bookings to come |
| POST | `/api/rooms/book` | `{ roomId, startsAt, endsAt, units, title, classId, note, repeat: none\|daily\|weekly\|fortnightly, until, remind }` → `{ made, ids, status: confirmed\|pending, clashes: [{ day, reason: taken\|hours_week, free: [{ id, name }] }], closed: [{ day, label }] }` – at most 80 dates; checked in one transaction |
| PUT | `/api/rooms/bookings/:id` | Owner or manager: `{ title, note, remind, classId }` |
| POST | `/api/rooms/bookings/:id/cancel` | `{ series, reason }` → `{ cancelled }` |
| GET | `/api/rooms/requests` · POST `/api/rooms/bookings/:id/decide` | Managers: waiting requests · `{ approve, series, reason }` |
| GET | `/api/rooms/free?kind=&type=&startsAt=&endsAt=&units=` | Free rooms; if none, recorded as demand (`none_free`) |
| GET | `/api/rooms/usage?from=&to=&kind=[&format=csv]` | Managers: `{ schoolDays, slots, rooms: [{ id, name, share, hours, bookings, demand: { clash, refused }, cells[weekday 0–4][slot] = { share, demand } }], noneFree }` |
| POST · PUT · DELETE | `/api/rooms[/:id]` | Managers: `{ kind, name, type, building, capacity, units, description, photoFileId (upload purpose room_photo), needsApproval, maxWeeksAhead, maxHoursWeek, onlyUsers, active }`; delete refuses `room_has_bookings` |
| GET | `/api/rooms-settings` | Managers: `{ periods, closures, staff, canSetManagers }` |
| PUT | `/api/rooms-settings/periods` | `{ periods: [{ label, starts, ends, days: '12345' }] }` |
| POST · DELETE | `/api/rooms-settings/closures[/:id]` | `{ startsOn, endsOn, roomId?, label }` → `{ id, affected }` (owners of bookings in it are e-mailed) |
| PUT | `/api/rooms-settings/managers` | Admin: `{ userIds }` |

Errors: `room_not_active`, `room_not_for_you`, `too_far_ahead`, `bad_time`, `in_the_past`, `room_has_bookings`. Mail kinds `room_request`, `room_approved`, `room_refused`, `room_cancelled`, `room_closed`, `room_reminder`. Bookings appear in the private calendar link. Bookings and demand are deleted a year after the day.

### Safe videos (1.26.0)

| Method | Path | |
|---|---|---|
| GET | `/api/videos` | Pupils: only ticked videos, without `notes`/`sourceUrl`. Each: `{ id, title, classId, kind: file\|youtube\|vimeo, subject, url (file), picture (link: a copy on this server), player (link: youtube-nocookie.com or player.vimeo.com address for the part), start, end, questions, channel }`; staff also `notes, sourceUrl, checked, checkedAt, checkedBy, canEdit` |
| POST | `/api/videos/check` | Staff: `{ url }` → `{ kind, title, channel, duration, start, picture (data: URL) }` – asked through oEmbed by the server |
| POST | `/api/videos` | Staff: `{ url \| fileId, title, classId, start, end (seconds or m:ss), subject, notes, questions: [], checked }` |
| PUT | `/api/videos/:id` | `{ title, classId, start, end, subject, notes, questions, checked }` – a new start or end clears the tick unless `checked: true` |
| DELETE | `/api/videos/:id` | Deletes the video and its file or picture |

Errors: `video_link_not_supported`, `video_not_found`, `video_not_embeddable`, `video_check_failed`, `bad_clip`. The page's CSP adds `frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com`.

### 1.27.0: clubs, learning plans, seating, praise, faults, training

Feature keys `clubs`, `plans`, `praise`, `seating`, `training` (faults belong to `rooms`).

| Method | Path | |
|---|---|---|
| GET | `/api/clubs` | Staff: all current clubs (`members`, `waiting`, `canEdit`). Parents: `?pupilId=` – clubs open to that child (year groups) or where they have a place, with `status` (member\|waiting\|null) and `position` |
| GET | `/api/clubs/mine` | Pupils: their clubs with the next day |
| GET · POST · PUT · DELETE | `/api/clubs[/:id]` | Staff. `{ name, description, place, leaderId \| leaderName, starts, ends, firstDay, lastDay, repeat: weekly\|fortnightly\|once, places (0 = no limit), yearGroups, open, bring }`; sessions follow the days, skipping whole-school closures |
| POST | `/api/clubs/:id/join` · `/leave` · `/promote` | `{ pupilId }` – parents for their children (`club_closed`, `club_not_for_year`); full → `waiting`; a free place goes to the first waiting child (mail `club_place`) |
| PUT | `/api/clubs/:id/sessions/:sid` | `{ cancelled, note }` → mail `club_cancelled` |
| GET · PUT | `/api/clubs/:id/register/:sid` | `{ marks: { pupilId: present\|late\|absent\|excused\|null }, tellFamilies }` → `{ told }` (mail `club_absent` for today's absences) |
| GET | `/api/clubs/:id/register.csv` | |
| GET | `/api/plans?classId=` | Staff: titles and review dates only |
| GET | `/api/plans/pupil/:pupilId` | Staff who teach the child, plan leads, admins (logged `plan_viewed`); parents: shared plans without staff notes; the pupil: `{ helps, targets: [{ text (pupilText), status }] }` if `pupilCanSee` |
| POST · PUT · DELETE | `/api/plans[/:id]` | `{ pupilId, title, strengths, needs, support, helps, targets: [{ text, pupilText, strategies, measure, status: working\|achieved\|changed }], reviewOn, familyCanSee, pupilCanSee, status: active\|closed }` – body encrypted (`body_enc`); sharing mails `plan_shared` |
| POST · DELETE | `/api/plans/:id/notes[/:nid]` | Staff `{ kind: review\|voice\|staff, text, on }`; parents of a shared plan `{ text }` (mail `plan_comment`) |
| PUT | `/api/plan-leads` | Admin: `{ userIds }` |
| GET · POST · PUT · DELETE | `/api/classes/:id/seating[/:sid]` | `{ name, cols ≤ 12, rows ≤ 10, seats: { "row-col": pupilId \| 0 } }` – only children of the class, once each |
| GET | `/api/praise/values` · PUT `/api/admin/praise-values` | `{ values, own }` (defaults are English keys, translated in the browser) |
| POST | `/api/praise` | Staff: `{ pupilIds, value, note, shareFamily, classId }` |
| GET | `/api/praise?classId=` · `?pupilId=` | Staff: the class's praise (4 weeks) and per child `count`, `thisWeek`; parents: shared praise |
| GET | `/api/praise/mine[?peek=1]` | Pupils: their praise, `unseen` (marked seen unless `peek`) |
| POST | `/api/rooms/:id/faults` | Staff: `{ description, photoFileId (fault_photo), outOfUse, unitsOut }` → mail `fault_reported` to caretakers and managers; out-of-use units are not bookable (`room_out_of_use`) |
| GET · PUT | `/api/faults[?status=done]` · `/api/faults/:id` | Caretakers (`users.caretaker`) and managers: `{ status: open\|in_progress\|done\|wont_fix, assignedTo, notes, unitsOut }`; the reporter may close their own. Mails `fault_fixed`, `fault_wont_fix`, `fault_assigned`. `PUT /api/rooms-settings/managers` takes `caretakerIds` |
| GET | `/api/training/mine` · POST `/api/training/:id/done` | Staff: items for their role with `state: done\|due_soon\|todo\|overdue`, `due`, `expires`; `{ doneOn, fileId (training_file) }` |
| GET · POST · PUT · DELETE | `/api/training[/:id]` | Training leads (`users.training_lead`, admins): `{ kind: policy\|course, title, description, link (https), fileId (policy_file), everyMonths, dueDays, forRoles, active }` |
| POST | `/api/training/:id/record` · DELETE `/api/training/records/:rid` | `{ userIds, doneOn, note }` |
| GET | `/api/training/matrix[?format=csv]` · GET/PUT `/api/training-leads` | |

Mail `plan_review` a week before a plan's review date; `training_due` at most weekly for overdue or soon-due items.

### Styles (1.28.0)

| Method | Path | |
|---|---|---|
| PUT | `/api/admin/branding/styles` | Admin (two-step sign-in): `{ offer: [calm\|compact\|playful\|notebook\|clear\|night], adults, pupils }` – defaults must be `classic` or offered, and made for that side (compact and night: adults only) |

`school.styles` in `/api/me` and `/api/admin/settings`; `PUT /api/me { access: { style } }` keeps a person's own choice. Shared rules in `web/js/styles.js`; CSS in `web/css/styles.css` (`body.style-<id>`).

### Legal notice (1.28.1)

| Method | Path | |
|---|---|---|
| PUT | `/api/admin/legal` | Admin (two-step sign-in): `{ ownHost, hostName, hostAddress, hostPhone, ownPublisher, publisher, address, phone, director, email }` – `legal_host_needed`, `legal_publisher_needed`, `bad_email`; `{}` = the server's `LEGAL_…` settings; 1.28.2: a school's own publisher is never anonymous |
| PUT | `/api/admin/accessibility` | 1.28.2. Admin (two-step sign-in): `{ enabled, status: full\|partial\|none, prepared, reviewed, method: self\|third, auditor, contact, issues: { en, fr, de, lb, pt, it } }` – `accessibility_details_needed` (contact and date needed to publish), `bad_email` |
| GET | `/api/public/accessibility?slug=` | 1.28.2. The school's accessibility statement, or 404 when not published |
| PUT | `/api/admin/two-step` | 1.28.2. Admin: `{ mode: '' \| 'all_staff' }` – who must use two-step sign-in; answers `{ twoStep: { mode, missing: [{ id, name, role, reason }], on, staff } }` |
| POST | `/api/login/code` | 1.28.2. `{ step, totp }` – the code after Google/Microsoft sign-in for people who use two-step sign-in (`step` comes in the `#/login?step=` address) |
| GET | `/api/admin/concerns/:id/download` | 1.28.2. Admin or safeguarding lead: the concern as a text file for the school's child-protection record (logged) |

**1.28.2 – two-step sign-in everywhere.** For an account that must use two-step sign-in (`twoStep.required` in `/api/me`) and whose session has not proved it (`mustSetupTotp: true`), every route answers `403 two_factor_required` except `GET/PUT /api/me`, `POST /api/me/totp/setup` (`{ password, code? }`), `POST /api/me/totp/enable` (`{ code }`), `POST /api/me/password`, `POST /api/logout`, `/api/public/*`, `/api/health` and `/.well-known/*`. `POST /api/me/totp/disable` needs `{ password, code }` and answers `two_factor_needed_for_role` for those who must keep it. `/files/:id` answers `409 still_processing` for a video still being processed and `410 processing_failed` for a deleted failed upload.
| GET | `/api/public/legal[?slug=]` | The notice for the signed-in person's school (or the slug, or the first school): the school's own parts where given, the server's otherwise; 404 without a host |

`/api/admin/settings` adds `legal: { own, server }`.

### Live lessons – home learning (1.29.0)

Staff of the class plan and run lessons; pupils of the class join. Needs `MEETING_STUN` or `MEETING_TURN` + `MEETING_TURN_SECRET` (else `409 live_network_missing`). Feature key `live`. See `server/routes/live.js` for the star topology.

| Method | Path | |
|---|---|---|
| GET | `/api/live/class/:classId` | Staff of the class: `{ className, network, maxPeople, lessons: [{ id, title, status: planned\|live\|ended\|cancelled, startsAt, minutes, teacher, mine, joined, people }] }` (running, planned, and ended in the last 14 days) |
| POST | `/api/live/class/:classId` | `{ title, minutes, now: true }` starts a lesson (`409 live_already_running` if one runs), or `{ title, minutes, startsAt: 'YYYY-MM-DDTHH:MM' }` plans one (`400 date_in_past`); `tellFamilies` (default true) queues `live_lesson` / `live_planned` for the class's parents |
| POST | `/api/live/:id/start` | Start a planned lesson (from 10 minutes before; `409 live_too_early`); whoever starts it is the host |
| POST | `/api/live/:id/take-over` | Another staff member of the class becomes the host; the old host's browser gets `cmd: not_host` |
| POST | `/api/live/:id/end` | Ends a running lesson (everyone gets `end`) or cancels a planned one |
| GET | `/api/live/:id/register` | Staff: `{ pupils: [{ id, name, joined, lastSeen }] }` – the register, kept 90 days |
| GET | `/api/live/mine` | Pupils and parents: running lessons of their (children's) classes and today's planned ones |
| GET | `/api/live/:id` | Pupils and staff of the class: `{ role: host\|staff\|pupil, iceServers, iceTransportPolicy, … }` (`pupilsInClass` for staff only) |
| POST | `/api/live/:id/signal` | `{ kind: hello\|offer\|answer\|ice\|bye, sid, data: { to, sdp, c } }` – only the host may address someone else; everyone else may only address the host (`403`). Refusals: `live_removed`, `live_locked`, `live_full`, `live_not_running` |
| GET | `/api/live/:id/signal?since=&sid=` | Long poll (20 s): `{ msgs: [{ n, kind: hello\|offer\|answer\|ice\|bye\|state\|roster\|cmd\|end, from, data }], n }`. `state` (everyone): `{ host, presenter, speakers, hands, locked, people }`; `roster` (host only): who is there; `cmd` (one person): `mute`, `camera_off`, `ask_camera`, `removed`, `not_host` |
| POST | `/api/live/:id/control` | Host only: `{ action: present\|speak\|mute_all\|camera_off\|ask_camera\|lower_hand\|lower_all\|lock\|remove\|let_back, sid?, on?, uid? }` |
| POST | `/api/live/:id/hand` | `{ sid, up }` – raise or lower one's own hand |

### Server status (1.29.0)

| Method | Path | |
|---|---|---|
| GET | `/api/admin/status` | Admin (two-step sign-in) or platform: `{ now: { cpu, proc, mem, memTotal, procMem, diskFree, diskTotal, rx, tx, loop, people, live, calls }, minutes: [one point a minute, 24 h], sizes: { database, files, backups }, status: { cpu, memory, disk, loop: { value, level: ok\|warn\|bad\|unknown } }, limits, school: { signedIn: { role: n }, liveLessons } }`. `?since=<ms>` returns only newer minutes. Numbers only. |

## Risk assessments (1.40.0)

Feature key `risks`. Staff = admin, teacher, support, specialist. "Editors" of an assessment are its author, the safety officers (people in a chain step with `notify`) and admins.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/risks` | Everyone signed in. Readers get approved assessments; editors and the approvers of the waiting step also get drafts. `{ items, canCreate, canManage, safety, today }` |
| POST | `/api/risks` | Staff. The text of a new draft → `{ id }` |
| GET | `/api/risks/:id` | By number or by link id. Readers: `approved` only. Editors and approvers also: `draft`, `problems`, `chain`, `history`, `acks` |
| PUT | `/api/risks/:id` | Editors. Saves the working copy; an approved assessment becomes a draft and its approved text stays in force. `409 in_review` while it waits |
| POST | `/api/risks/:id/submit` · `withdraw` · `renew` · `archive` · `restore` | Editors. `submit` answers `400 not_complete` with `problems` when something is missing |
| POST | `/api/risks/:id/approve` · `return` | The approvers of the waiting step. `return` needs `{ note }` |
| DELETE | `/api/risks/:id` | Admins; the author for a draft that was never approved |
| POST | `/api/risks/:id/read` | Everyone signed in: "I have read this version" |
| GET | `/api/risks/:id/readers` | Editors. `?format=csv` downloads the list |
| GET/PUT | `/api/risk-settings` | Admins. `{ chain: [{ key, title, userIds, notify }], publicRead }` |
| POST | `/api/risks/import` | Admins and safety officers. `{ docs: [...], as: 'approved' | 'draft' }` – the saved files of the earlier /risks tool |
| GET | `/api/public/risks/:pid` | No sign-in. Only when the school has switched reading without signing in on; the approved text only |


## Low data and offline (1.42.0)

Almost all of it happens in the browser (`web/js/offline-rules.js` holds the rules, `lowdata.js` and `kept.js` apply them). The server adds three things:

| What | Where | Notes |
|---|---|---|
| The school's default | `PUT /api/admin/settings { lowData: true }`; `GET /api/me` → `school.lowData` | Admins. A device's own choice (`on`, `off`) wins over it |
| The switch for reading offline | feature key `offline_reading` in `featuresOff` | No request is refused when it is off: the browser stops keeping pages and books |
| Which books may be kept | `GET /api/bookshelf/:id` → `book.canKeep` (and `book.age`) | `true` for books from public collections (`source` is not `own`) |

Results of practice that could not be sent go to the same addresses as before, later: `POST /api/times/attempt`, `POST /api/spelling/:id/attempt`, `POST /api/phonics/attempts`.

In the browser: pages are kept in Cache storage `nestbox-kept-pages` (one person's, wiped at sign-out), books in `nestbox-kept-books`, waiting results in `localStorage` under `nb_later`, the data counter under `nb_data_used`, the choices under `nb_low_data` and `nb_keep_offline`. The service worker (`web/sw.js`) still never answers `/api` or `/files` from a cache.

## Content languages and The Gambia's curriculum (1.44.0)

- `PUT /api/admin/settings { contentLangs: ['en', 'mnk', 'wo'] }` (admins): the languages of the school's own content, from `web/js/contentlangs.js` (`en fr de lb pt it dyo mnk mfv fuc srr snk wo`). An empty or unknown list changes nothing. `GET /api/admin/settings` returns `settings.contentLangs` and `contentLangChoices`; `GET /api/me` returns `school.contentLangs` (default `['en','fr','de','lb']`).
- Task `instructions` and `ican`, spelling lists (`lang`), reading passages (`lang`) and books (`lang`) accept the school's content languages. A task keeps a language it already has even if the school drops it.
- `GET /api/books/african?lang=` returns `lang`, `langs` (the school's content languages that have stories, with `count`) and per book `lang` and `otherLangs`; `POST /api/books/african/import { id, lang }` (`lang_not_used` when the school does not use that language). Books in another language have `source_ref` `<id>-<lang>`.
- Framework `gm-lat` (The Gambia – Lower Basic LATs, `country: 'GM'`): on by default only when the school's country is GM. `PUT /api/admin/standards/enabled { off }` stores a framework for another country that is left on as `+gm-lat` in `standards_off`.
