# Review pack: security review

Dyson Nestbox holds children's work, voices and photos. Please try to break it – on a **test server**, never the school's.

## Set up a test server
Follow [install/vps.md](../install/vps.md) or [install/docker.md](../install/docker.md), or locally:
```
DATA_DIR=/tmp/nb PORT=8099 BASE_URL=http://localhost:8099 DEMO_ENABLED=true npm start
```
Make a school with the setup code, then add classes, staff, parents and pupils (Admin → Import accepts a CSV).

## Read first
[Threat model](../security/threat-model.md) · [Hardening](../security/hardening.md) · [Architecture](../developers/architecture.md) · [API](../developers/api.md)

## Please look especially at
1. **Who can see what:** a parent must only reach their own children's work, files, comments, meetings and calendar; a teacher only their classes; pupils only their own work and the class wall. Try other ids in every `/api/…` path and in `/files/<id>`.
2. **Parents' choices are enforced on the server:** photos, voice and "other families may see" (`409 consent_check`, `story_consent`, `wall_consent`); withdrawing a choice hides things at once.
3. **Sign-in:** pupil QR codes and picture passwords (rate limits, lock-outs), staff passwords and two-step sign-in, email links, sessions, the staff "parent view", the Android app's notification key.
4. **Uploads:** file type checks by content, metadata removal, size limits, video processing with ffmpeg, the content security policy on served files.
5. **Encryption at rest** (`server/filecrypt.js`): AES-256-GCM in 64 KiB chunks with an authenticated "last chunk" flag; key derived from `SECRET_KEY`. Backups: `server/backup.js`.
6. **Links that work without sign-in:** Hatch pack downloads (`/pack/<token>`), calendar feeds (`/cal/<token>.ics`): guessability, expiry, what they reveal.
7. **The printable journal** (`/api/pupils/<id>/book`): HTML built from pupils' text – look for injection.
8. **The web update path** (Admin → Updates) and `deploy/update.sh`.
9. **The Android app** (`android/`): the JavaScript bridge only answers the open school; links to other sites open outside the app.

## Out of scope
Denial of service by sheer volume; the hosting company's own systems; social engineering of school staff.

## Reporting
See [SECURITY.md](../../SECURITY.md). Please do not open public issues for security problems.
