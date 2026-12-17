# Architecture

Dyson-Nestbox is deliberately small and boring: one Node.js process, one SQLite file, one folder of uploads, and a browser app with no build step. **No external packages** — only Node’s standard library and the web platform.

```
browser (PWA, ES modules)            server (Node.js 24)                     disk (DATA_DIR)
 web/index.html                      server/index.js  ── http.createServer
 web/js/app.js  ── routes ──fetch──► server/app.js    ── sessions, CSRF, router ──► nestbox.sqlite (node:sqlite, WAL)
 web/js/views/* ─ screens            server/routes/*  ── JSON API                 files/<school>/<id>
 web/js/core.js ─ h(), t(), api()    server/files.js  ── uploads, ffmpeg          packs/<school>/*.zip
 web/sw.js      ─ offline shell      server/lifecycle ── packs, deletion, backup  backups/*.enc
 web/i18n/*.json                     server/jobs.js   ── timers                   secret.key
                                     server/mail.js   ── SMTP client              outbox/
                                     server/roster/*  ── CSV, iSAMS, OneRoster
                                     server/oidc.js   ── Google/Microsoft
```

## Server

| File | Responsibility |
|---|---|
| `config.js` | Reads environment variables; creates `secret.key`. |
| `db.js` | Schema (created on start; new columns added automatically via `ADDED_COLUMNS`), `STORES`/`NEVER_STORED` (drive the transparency page), a thin `Db` wrapper around `node:sqlite` with prepared-statement cache. |
| `http.js` | Router with `:params`, body parsing with limits, cookies, security headers, static files with ETag, `Range` support for media. |
| `app.js` | Builds the app: loads the session (cookie, Bearer token or demo), enforces CSRF header and idle/absolute timeouts, dispatches routes, serves the SPA. |
| `perms.js` | Every permission check lives here: `requireUser`, `requireStaff`, `requireAdmin`, `requireClass`, `requirePupilAccess`, `staffClassIds`, `childIds`… |
| `security.js` | scrypt hashing, AES-256-GCM with HKDF sub-keys, TOTP (RFC 6238), random tokens, rate limiter. |
| `files.js` | Content sniffing, EXIF/PNG stripping, ffmpeg re-encoding, optional ClamAV, `FileStore` (in-memory for the demo). |
| `routes/auth.js` | Setup, password/TOTP sign-in, sign-in links, invitations, class-code and home-code sign-in for pupils, demo, transparency endpoints. |
| `routes/work.js` | Uploads, posts (pupil work), approval, feedback (including pen marks and pinned notes), stars and *Show my nest*, tasks, quizzes (server-side marking), videos. |
| `routes/reading.js` | Reading-aloud log: texts, recordings, the teacher's marking, words correct per minute. |
| `docs.js`, `markdown.js` | The built-in documentation at `/docs/`: Markdown from `docs/` and the project root, rendered on the server with everything escaped, for the version that is running. |
| `routes/comms.js` | Announcements, message threads, concerns, parents’ Hatch packs. |
| `routes/classes.js` | Class pages, QR codes, sign-in cards. |
| `routes/admin.js` | People, classes, settings, audit, concerns, imports, roster connection, platform (multi-school). |
| `routes/data.js` | File and pack downloads, year end, access-request export, backups. |
| `routes/spelling.js` | Weekly spelling lists, word recordings, games, server-marked tests, results. |
| `routes/library.js` | School task and quiz library (copies, sharing, reuse in many classes). |
| `routes/export.js`, `xlsx.js` | Assessment export: iSAMS layout (one row per pupil, School ID), filters, preview, Excel/CSV without libraries. |
| `routes/live.js` | Home learning (1.29.0): live lessons. Planning, the register, the host's controls and the set-up messages of a star around the host's browser (kept in memory only). |
| `monitor.js`, `routes/status.js` | Server status (1.29.0): CPU, memory, disk, network, response delay and people online, one point a minute for 24 hours; email alerts to admins. |
| `debug.js` | Debug lines by area, switched on with `NESTBOX_DEBUG` – never with personal data. See [Debugging](debugging.md). |
| `routes/updates.js` | Release check and update requests; the root side is `deploy/web-update.sh` with `nestbox-update.path/.service`. |
| `routes/standards.js` | Curriculum frameworks (built-in in `standards/builtin.js`, imported per school), task links, 4-step marks, class mark book, report notes. |
| `routes/times.js` | Times tables sets, server-checked game answers, personal bests and ranks, heat maps. No leaderboards. |
| `routes/practice.js` | Bundled practice apps in `APPS_DIR`: discovery from `app.json`, progress saving, teacher summaries. |
| `routes/branding.js` | School logo upload/serving and colour themes (checked with `web/js/theme.js`, shared with the browser). |
| `lifecycle.js` | Hatch pack builder (ZIP with an offline viewer), leaving, erasing, year end, the hourly `sweep`, reminders, backups. |
| `zip.js` | Minimal streaming ZIP writer (deflate + CRC-32 from `zlib`). |
| `mail.js` | Email texts in 6 languages (en, fr, de, lb, pt, it), attachments (1.16.0: calendar files), MIME builder, SMTP client (STARTTLS/TLS, AUTH PLAIN). |
| `notify.js` | Queues notifications; sends instantly or as daily/weekly digests; quiet hours. |
| `roster/sources.js`, `roster/sync.js` | Parse CSV/iSAMS/OneRoster into one small roster model; compute a plan (preview) and apply it. |
| `oidc.js` | OpenID Connect (authorisation code + PKCE), JWKS RS256 verification. |
| `demo.js` | Per-visitor in-memory database seeded with a demo school. |
| `jobs.js` | Minute timer for mail, digests, sweep, backups, year end, roster sync. |
| `cli.js` | Admin commands. |

### Request lifecycle

1. Security headers are set on every response.
2. Static files under `web/` are served directly; unknown non-API paths return `index.html` (hash routing).
3. For API routes: load the session (`nb_demo` cookie → demo DB; `nb_session` cookie or `Authorization: Bearer` → `sessions` table by SHA-256 of the token), check expiry, update `last_seen`.
4. Unsafe methods require `X-Nestbox: 1` unless a Bearer token was used.
5. The route handler gets `ctx = { req, res, db, user, school, demo, params, query, ip }`, checks permissions via `perms.js`, and returns an object (sent as JSON) or writes the response itself.
6. Errors thrown with `fail(status, code)` become `{ "error": "code" }`.

### Multi-tenancy

Every table that holds school data has `school_id`, and every query filters by the user’s school. In demo mode, `ctx.db` is a separate in-memory database, so demo code paths are the real ones.

### Data deletion

Deletion is explicit, not left to cascades alone: `erasePupil` removes files from disk, then rows; `sweep` runs hourly and writes a count-only `deletion_log` entry. `PRAGMA secure_delete=ON` overwrites deleted rows.

## Browser

- `core.js`: `h(tag, attrs, ...children)` builds DOM safely (text is always `textContent`); `t('English text', vars)` translates using `web/i18n/<lang>.json` (English text is the key); `api()` adds the CSRF header and turns errors into `ApiError`; hash router; toasts, dialogs, `busy()` for buttons.
- Messages and forms (1.35.1), all in `core.js`: `toast()` shows a message bar where it can be read – a pop-up opened with `modal()` and a part of the page shown full screen are drawn above everything else, so the bars are moved inside them; `fieldError(input, text)` says what is wrong with one field (the bar, the same words under the field, `aria-invalid`, the cursor in the field) – use it instead of `toast(…, 'error')` when a form's own check finds one field missing; a `<form>`'s built-in checks (`required`, `type="email"`, `minlength`) are said in the app's words and language instead of the browser's bubble; `passwordField()` is `field()` with a show/hide button; `confirmBox()` answers *no* when it is closed with ✕ or Esc.
- `checks.js`: the decisions behind those that need no browser – where a message goes, what is wrong with a field, which quiz questions have no answer, how the class page's sections are grouped (`CLASS_GROUPS`: a new section must be added there too, `tests/checks.test.js` says so if it is forgotten). `npm test` runs them.
- `views/*.js`: one module per area (public, pupil, teacher, parent, admin, common). Each screen is an `async function (main, params)` that appends to `main`.
- `media.js`: camera/photo picker with re-encoding to JPEG (drops EXIF), drawing pad, audio recorder, offline drafts in IndexedDB.
- `qr.js`: QR code encoder (byte mode, ECC M, versions 1–10) rendered as SVG.
- `sw.js`: caches only the app shell. Never caches `/api/`, `/files/` or `/pack/`, so no personal data is stored by the service worker.

## Design rules

1. No new dependency, ever, without a governance discussion.
2. Every new stored field is listed in `STORES` with a reason and a deletion rule.
3. Every route has a permission check and, if it touches another person’s data, a test.
4. Every string the user sees is translatable.
5. Children first: large targets, few words, pictures, no dark patterns, no gamified pressure.
