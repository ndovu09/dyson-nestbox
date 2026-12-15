# Debugging Dyson-Nestbox

This guide covers what to look at, in what order, when something goes wrong. It starts with the quickest checks. Every module also begins with a comment that explains what it does, and the larger ones have a **DEBUGGING** note for their usual problems.

## 1. Where to look first

| Symptom | First look |
|---|---|
| The site does not open | `systemctl status nestbox caddy`, then `journalctl -u nestbox -n 50` |
| A page shows a red error message | Find its error code (step 2) |
| "Something went wrong" (500) | `journalctl -u nestbox -n 100`: the line `… error GET /api/…` is followed by the stack trace |
| Slow pages, or slow during parents' evenings or live lessons | **Admin → Server status** (CPU, memory, disk, response delay, network) |
| Disk, backups, email, encryption | **Admin → Health** |
| Something a person reported | **Admin → Health → Problem reports** (IT admins see it too – 1.30.0): each report carries the page, version, browser and their last errors |
| Video meetings or live lessons do not connect | Section 6 |

## 2. From an error message to the code that raised it

Every refusal comes from the server as JSON, `{ "error": "code" }`. The browser turns the code into words through `errorText()` in `web/js/core.js`. To find where a code is raised:

```bash
npm run errors -- live_locked
#  "live_locked" is raised in 1 place(s):
#    server/routes/live.js:254  (HTTP 403)
#  The browser shows: "Your teacher has closed this lesson to new people."
npm run errors          # every code, and which have no message of their own
```

These refusals come from the request pipeline before any route runs, in this order (`server/app.js`):

| Code | Meaning |
|---|---|
| `csrf_check_failed` (403) | A POST, PUT or DELETE without the header `X-Nestbox: 1`, for example from a script |
| `two_factor_required` (403) | The account must use two-step sign-in and has not proved it in this session |
| `consent_needed` (403) | A pupil whose parents have not agreed tried to save something |
| `feature_off` (403) | The school switched the feature off under **Admin → Features** |
| `sign_in_required` (401) | No session, or it timed out (pupils 20 minutes idle, admins 2 hours) |
| `not_found` (404) | Often deliberate: people do not see what they may not see. Check `class_staff`, `class_pupils` and `parent_links` |

## 3. More output from the server

Add any of these to `/etc/dyson-nestbox.env`, then run `sudo systemctl restart nestbox` and `journalctl -u nestbox -f`:

| Setting | What it logs |
|---|---|
| `LOG_REQUESTS=1` | Every request: shortened IP address, method, path, status, time in ms |
| `NESTBOX_DEBUG=live` | Live lessons: each join, state change (presenter, speakers, locked) |
| `NESTBOX_DEBUG=monitor` | Server status: each 10-second sample and each alert |
| `NESTBOX_DEBUG=mail` | Each email: subject and result (never the address) |
| `NESTBOX_DEBUG=jobs` | Each round of background jobs and any failure |
| `NESTBOX_DEBUG=*` | All of the above (noisy: use it for a short time only) |

**Without any setting (1.35.0):** when **Admin → Server** shows a red *Response* card, look for what was slow:

```bash
journalctl -u nestbox --since "1 hour ago" | grep -E 'slow request|busy:'
```

A request that took a second or more is logged as `slow request: GET /api/… took 3300 ms` – the route pattern, never the address with its ids or tokens. A second-long pause is logged as `busy: answers were up to … ms late …; slowest request: …`; *none – a background job* means a scheduled job (backups, the hourly clean-up, reminders) was running. Send those lines when you ask for help.

Areas can be combined: `NESTBOX_DEBUG=live,monitor`. Debug lines never contain personal data, only ids, counts, states and error codes, so they can be shared when you ask for help. Keep it that way when you add new ones: use `debug(area, …)` from `server/debug.js`, and never pass names, email addresses, message text, codes or tokens.

## 4. In the browser

Open the browser's developer tools (F12) and type in the console:

```js
localStorage.nestboxDebug = 'api'        // every API call: method, address, status, time, error code
localStorage.nestboxDebug = 'api,live'   // and live lessons: every set-up message and state change
delete localStorage.nestboxDebug         // off again
```

- `recentErrors()` lists the last errors on the page. A problem report sends them to the school's IT team (1.30.0: IT admins and admins ticked as IT team, otherwise all admins).
- The **Network** tab shows each `/api/…` call; the response body holds the error code.
- **🐞 Report a problem** at the bottom of every page attaches the same details, for staff and parents, and (1.29.1) an optional screenshot with circles and drawings on what is wrong. The page address in the report and the time let you find the matching server log lines (`journalctl -u nestbox --since … --until …`).

## 5. The database

The schema is created at every start with `CREATE TABLE IF NOT EXISTS`. New columns are added from `ADDED_COLUMNS`, and one-off changes leave a marker in the `meta` table (`server/db.js`). To look inside without any risk, open it read-only:

```bash
sudo -u nestbox sqlite3 -readonly /var/lib/dyson-nestbox/nestbox.sqlite
.tables
SELECT key, value FROM meta ORDER BY key;                          -- migrations and job markers
SELECT kind, user_id, sent_at FROM outbox ORDER BY id DESC LIMIT 20;  -- notifications waiting or sent
SELECT action, target, created_at FROM audit ORDER BY id DESC LIMIT 20;
```

(The path is `DATA_DIR` from `/etc/dyson-nestbox.env`.) Never change a live database by hand. If you really must, stop the service first and take a backup with `/opt/dyson-nestbox/deploy/nestbox-cli.sh backup`.

Useful command-line tools (`deploy/nestbox-cli.sh help`): `stats`, `sweep` (what the retention rules delete next), `backup`, `restore-test`, `reset-admin-2fa`.

## 6. Video meetings and live lessons

Both run between the browsers (WebRTC). The server only passes on short set-up messages, which it keeps in memory and never stores.

1. **Is a STUN/TURN server set?** Look for `MEETING_STUN`, `MEETING_TURN` and `MEETING_TURN_SECRET` in the environment file (`deploy/setup-turn.sh`). Without them, video is hidden and live lessons are refused (`live_network_missing`).
2. **Does one person never connect?** Their home or school network may block direct connections, which happens behind strict routers or mobile networks. Only TURN gets through then. Check that the TURN server's ports are open (UDP and TCP 3478, and TLS 5349 if used).
3. **See the connection itself:** open `chrome://webrtc-internals` (Chrome or Edge) or `about:webrtc` (Firefox) during the call. Each connection shows its state, the candidates it tried, and bit rates in and out.
4. **Live lessons:** every pupil connects only to the host (the teacher running the lesson). A pupil who sees nothing is usually not connected to the host, so look at the host's tile for them ("Connecting…"). With `localStorage.nestboxDebug = 'live'` on the host, the console shows each hello, offer and state.
5. **Sound:** the host's browser mixes the sound for each pupil (Web Audio). If a pupil who may speak is not heard, check their own 🎤 button first. Chrome also needs a click on the host's page before it plays sound, which the start button does.
6. **Load:** the host's computer sends the lesson to every pupil. **Admin → Server status** shows the server's side. If the TURN server runs on the same machine and relays video, the network figures there are high.

## 7. Tests

```bash
npm test                                         # everything (rebuilds the PDF guides first)
node --test --test-name-pattern="live lesson" tests/api.test.js   # one group of tests
FUZZ_RUNS=20000 node --test tests/fuzz.test.js   # longer fuzzing of uploads and parsers
```

The API tests start a real server on a free port with an in-memory mailer. A failing assertion prints its line number (`tests/api.test.js:1234`). Tests run in order and share one database, so a test that changes shared data (classes, sessions) should set up its own, as the 1.29.0 live-lesson test does.

## 8. Before you change code

- Read the module's top comment: it says what the module does and what it must never do (for example, never log personal data, never trust the browser for who someone is).
- New refusals: `fail(status, 'code')`, plus a message in `errorText()` in `web/js/core.js`. Run `npm run errors` to see codes without a message.
- New screen text: `t('…')`, then translate it (`npm run i18n` lists what is missing; see [Translating](translating.md)).
- New stored data: add it to `STORES` in `server/db.js` (it drives the transparency page), give it a retention rule in `lifecycle.js`, and update the privacy notices and the DPIA.
- Bring your copy up to date from Codeberg before you start, and apply a release zip with `scripts/apply-release.sh` (see [Making a release](releasing.md)), so nobody's changes get lost.
