# Native Android app — specification

Planned companion app, written in **Kotlin with Jetpack Compose**, published on Google Play (and as an APK / on F-Droid), free and open source under the EUPL. It connects to the online service by default, or to any school’s own server.

## Goals

- Pupils on school or family Android tablets sign in faster and more reliably than in a browser (camera, microphone, offline queue).
- Parents get push notifications without email, if they want.
- Teachers capture work quickly in class (photo → choose pupils → done).
- **No new data collection.** The app adds no analytics, no advertising ID, no crash reporter that sends data off-server, and no Google Play Services dependency for core features.

## Connecting to a server

First launch shows **“Where is your school’s Nestbox?”**:

1. **Scan a QR code** — the class poster, a pupil’s home card or a staff setup QR. The URL’s origin becomes the server.
2. **Type the address** (`nestbox.myschool.lu`).
3. **Use the online service** (the default server, if one is operated).

The app then fetches `https://<server>/.well-known/dyson-nestbox.json` and shows the school name and **“Run by …”** for the family to confirm before continuing. Only HTTPS servers are accepted. Several servers/accounts can be saved (e.g. two children at different schools).

**Managed devices:** schools can pre-configure the server, and lock it, with Android Enterprise *managed configurations* (`server_url`, `lock_server`, `kiosk_pupil_mode`).

## Sign-in

| Who | How |
|---|---|
| Pupil | Scan class QR → tap name → pictures/PIN (same API as the web) |
| Pupil at home | Scan home card |
| Parent / staff | Email + password (+ TOTP) via `POST /api/login` with `"client": "app"`, which returns a Bearer token; or OIDC through a Custom Tab with the app link `https://<server>/auth/oidc/...` |

Tokens are stored with the Android Keystore (EncryptedSharedPreferences or DataStore + Tink). Pupil mode on shared devices keeps no token after **I’m finished**.

## Features by phase

1. **Phase 1 (MVP):** server setup, all sign-ins, pupil home/tasks/add work (CameraX photo, drawing, audio), offline queue with WorkManager, parent feed, teacher approval queue.
2. **Phase 2:** quizzes, videos (ExoPlayer/Media3 with no recommendations), messages, announcements.
3. **Phase 3:** optional push notifications via **UnifiedPush** (works with self-hosted distributors) with FCM only as an opt-in fallback; the server sends only “there is news”, never content.

## Server changes needed

- `/.well-known/dyson-nestbox.json` already exists; add `apiVersion` and `minAppVersion`.
- Bearer tokens already work for the API (CSRF header not required with Bearer).
- Add a token-revocation endpoint and a “devices” list in Settings.
- Push: a small `push_endpoints` table (endpoint URL only, deleted with the user).

## Privacy and Play Store

- Data safety form: no data shared with third parties; data collected only by the school’s server; encrypted in transit; users can request deletion through the school.
- Target the **Designed for Families** requirements: no ads, no third-party SDKs that collect data, age-appropriate content.
- Permissions: `CAMERA`, `RECORD_AUDIO` (requested only when used), `POST_NOTIFICATIONS` (optional). No location, no contacts, no storage-wide access (use the photo picker).
