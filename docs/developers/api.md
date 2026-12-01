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
| GET/POST | `/api/setup` | First-run setup with the setup code |

## Sign-in

| Method | Path | Body / notes |
|---|---|---|
| POST | `/api/login` | `{ email, password, totp?, schoolId?, client? }` → may answer `totp_required` or `choose_school` |
| POST | `/api/logout` | |
| POST | `/api/magic-link` · `/api/magic-link/redeem` | Email sign-in link (15 min, single use) |
| GET/POST | `/api/invite/:token` | Accept an invitation, set password |
| GET | `/api/class-code/:token` | Class name and pupils (first name + initial, avatar) |
| POST | `/api/class-code/:token/login` | `{ pupilId, pictures: [i,j,k] }` or `{ pupilId, pin }` |
| GET/POST | `/api/home-code/:code`, `/login` | Personal home sign-in |
| GET | `/auth/oidc/:provider/start` · `/callback` | `google` or `microsoft`, staff only |
| POST | `/api/demo/start` · `/api/demo/switch` | `{ role, lang? }` |

## Me

`GET /api/me` · `PUT /api/me` (language, digest, reading preferences) · `POST /api/me/password` · `POST /api/me/totp/setup|enable|disable`

## Work

| Method | Path | Who |
|---|---|---|
| POST | `/api/files?purpose=…&name=…` | Raw body upload. Purposes: `post_photo`, `post_drawing`, `post_audio`, `post_video`, `post_file`, `feedback_audio`, `instruction_audio`, `instruction_image`, `library_video`, `quiz_voice` (allowed set depends on role) |
| GET | `/files/:id` | Anyone allowed to see it; supports `Range` |
| GET/POST | `/api/posts` | List (`classId`, `pupilId`, `status`) / create `{ kind, body, fileIds, assignmentId?, pupilId? }` |
| POST | `/api/posts/:id/approve` · `/return` · `/feedback` | Staff |
| PATCH/DELETE | `/api/posts/:id` | Staff (`staffOnly`), owner while pending |
| GET/POST/PUT/DELETE | `/api/assignments[/:id]` | Tasks; `instructions` is `{ en?, fr?, de?, lb? }` |
| GET/POST/PUT/DELETE | `/api/quizzes[/:id]` | Answers are never sent to pupils |
| POST | `/api/quizzes/:id/attempt` | `{ answers: [...] }` → `{ score, max, results }` |
| GET | `/api/quizzes/:id/results` | Staff |
| GET/POST/DELETE | `/api/videos[/:id]` | |
| GET | `/api/pupil/home` · `/api/stickers` | |

## Spelling

`GET /api/spelling` (pupil: current lists; parent: `?pupilId=`; staff: `?classId=`) · `GET /api/spelling/:id` · `POST /api/spelling` (staff; `{ classId, title, lang, weekOf, testDate, caseSensitive, words: [{ word, sentence, audioFileId }], pupilIds }`) · `PUT/DELETE /api/spelling/:id` · `POST /api/spelling/:id/attempt` (pupil; `{ mode: 'learn'|'listen'|'unscramble'|'missing', score, max }` or `{ mode: 'test', answers: [{ wordId, typed }] }` — tests are marked by the server) · `GET /api/spelling/:id/results` (staff)

## Library, export, updates

`GET /api/library?kind=&q=&mine=1` (staff) · `POST /api/library` (`{ from: 'task'|'quiz', id, shared, subject, yearGroup, title }`; copies files as `template_*`) · `PUT/DELETE /api/library/:id` (author or admin) · `POST /api/library/:id/use` (`{ classIds, dueDate }`) · `GET /api/export/options?classIds=` · `POST /api/export/marks` (`{ classIds, include: { standards, quizzes, spelling, times, practice }, strands: ['fw|strand'], taskIds, pupilIds, from, to, columns: 'standard'|'task', values: 'words'|'short'|'number'|'number1', layout: 'wide'|'long', sheets: 'one'|'perClass', headers: 'code'|'codeText', lang, format: 'xlsx'|'csv'|'preview' }`; logged as `export_marks`) · `GET /api/admin/updates` · `POST /api/admin/updates/install` (`{ tag }`; needs `WEB_UPDATES=true`)

## Curriculum standards, mark book, report notes

`GET /api/standards` (staff: switched-on frameworks with their standards, `bands`, `strands`) · tasks take `standards: ['framework:code', …]` in `POST/PUT /api/assignments` · `GET /api/assignments/:id/marks` (staff: standards and pupils with `marks`) · `PUT /api/assignments/:id/marks` (`{ marks: [{ pupilId, standard, level: 0–3 | null }] }` or one mark; only standards linked to the task) · `GET /api/markbook/:classId` (staff: tasks, marks, quizzes, spelling, times tables, practice summaries) · `GET /api/report/:pupilId` (staff) · `GET /api/admin/standards` · `PUT /api/admin/standards/enabled` (`{ off: [keys] }`) · `POST /api/admin/standards/import` (`{ name, key, csv }`; columns code, text, strand, band) · `DELETE /api/admin/standards/import/:key`

## Times tables

`GET /api/times` (pupil: current sets + `me: { bestRate, rank, games }`; parent: `?pupilId=`; staff: `?classId=`) · `GET /api/times/me` (pupil: `levels` per fact, `-1` tricky … `3` known fast) · `GET /api/times/:id` · `POST /api/times` (staff; `{ classId, title, tables: [1–12], division, maxFactor: 10|12, weekOf, dueDate, pupilIds }`) · `PUT/DELETE /api/times/:id` · `POST /api/times/attempt` (pupil; `{ setId | tables, game: 'sprint'|'race'|'nest'|'pairs'|'missing'|'truefalse'|'check', items: [{ t, f, op: 'x'|'d'|'m'|'tf'|'p', given, shown?, ok?, ms }] }` — each item is re-checked; only `[table, factor, op, correct, ms]` is stored; returns `{ correct, total, bestStreak, rate, personalBest, rank }`) · `GET /api/times/:id/results` (staff: pupils + class heat map `cells`) · `GET /api/times/class/:classId` (staff: last 30 days)

## Practice apps

`GET /api/practice/apps` · `GET/PUT /api/practice/:app/progress` (pupil; `{ state, summary }`, state ≤ 64 KB) · `GET /api/practice/:app/class/:classId` (staff). Apps are served from `/apps/<id>/`; see [practice apps](practice-apps.md).

## Classes

`GET/PATCH /api/classes/:id` · `POST /api/classes/:id/qr-reset` · `GET /api/classes/:id/cards` (audited) · `POST /api/classes/:id/pupils/:pid/reset-secret|unlock`

## Communication

`GET/POST /api/announcements` · `DELETE /api/announcements/:id` · `GET /api/messaging/contacts` · `GET/POST /api/threads` · `GET /api/threads/:id` · `POST /api/threads/:id/messages` · `POST /api/concerns` · `GET /api/parent/packs` · `GET /api/parent/packs/:id/download` · `GET /pack/:token`

## Admin (TOTP required)

`GET /api/admin/overview` · `GET/POST /api/admin/users` · `PATCH/DELETE /api/admin/users/:id` · `POST /api/admin/users/:id/invite|unlock|reset-2fa|leave` · `GET/POST /api/admin/classes` · `PATCH/DELETE /api/admin/classes/:id` · `GET/PUT /api/admin/settings` · `GET /api/admin/audit` · `GET /api/admin/concerns` · `PATCH /api/admin/concerns/:id` · `GET /api/admin/email-log` · `POST /api/admin/import/preview|apply` · `GET/PUT /api/admin/roster` · `GET /api/admin/data` · `POST /api/admin/year-end/run` · `GET /api/admin/packs/:id/download` · `GET /api/admin/export/:pupilId` · `POST /api/admin/backup`

## Logo and colours (admin)

`PUT /api/admin/branding/theme` (body `{ theme: { primary, background, accent } }` or `{ theme: null }` for the default; checked for readability) · `POST /api/admin/branding/logo` (raw PNG body, max 1 MB) · `DELETE /api/admin/branding/logo` · `GET /branding/:schoolId/logo.png` (public)

`/api/public/school` and `/api/me` include `school.theme`, `school.logoUrl` and `docsUrl`.

## Platform (multi-school, platform owner)

`GET/POST /api/platform/schools` · `DELETE /api/platform/schools/:id` (body `{ confirmName }`)
