# All server settings

Server settings are environment variables (in `.env` for Docker, `/etc/dyson-nestbox.env` for systemd). School-level settings — year-end date, languages, quiet hours, approval, retention, Google/Microsoft domain, allowed websites — are changed by school admins in **School settings**, not here.

| Variable | Default | Meaning |
|---|---|---|
| `BASE_URL` | `http://localhost:8080` | Public address, used in emails, QR codes and sign-in redirects. Use `https://`. |
| `PORT` | `8080` | Port the app listens on. |
| `HOST` | `0.0.0.0` | Address the app listens on. Use `127.0.0.1` behind a reverse proxy on the same machine. |
| `DATA_DIR` | `./data` | Database, files, packs, backups and secret key. Must be private (`chmod 700`). |
| `SECRET_KEY` | generated into `DATA_DIR/secret.key` | Encrypts backups and stored integration secrets; hashes roster IDs. Keep a copy. Changing it makes old backups unreadable. |
| `SECURE_COOKIES` | on if `BASE_URL` is https | Sets the `Secure` flag on cookies. |
| `TRUST_PROXY` | `false` | Trust `X-Forwarded-For` from a reverse proxy. Needed for correct rate limiting and network-restricted class codes. Never enable without a proxy. |
| `TRUSTED_PROXY_HOPS` | `1` | (1.16.1) How many of your own proxies add to `X-Forwarded-For` (Caddy or nginx alone: 1; a CDN in front of nginx: 2). The address is read that many places from the right, so a client cannot choose its own. |
| `MEETING_RELAY_ONLY` | `all` when a TURN server is set | (1.16.1) `all`: every video call goes through your TURN relay, so nobody sees another person's IP address. `families`: only parents' devices. `off`: direct connections when possible (less load on the server). Live lessons (1.29.0) treat pupils like families. |
| `LEGAL_HOST_NAME`, `LEGAL_HOST_ADDRESS`, `LEGAL_HOST_PHONE` | – | (1.16.1) The hosting company, for the **⚖️ Legal notice** page (`#/legal`; Directive 2000/31/EC art. 5 – in Luxembourg the amended law of 14 August 2000 on electronic commerce, in France the LCEN art. 1-1). The page and its link appear once `LEGAL_HOST_NAME` is set. 1.28.1: these are the default for every school on the server; a school's admin can give its own host and/or publisher under **Admin → School settings → Legal notice**. 1.49.0: if the host publishes no phone number, `LEGAL_HOST_PHONE` may hold its registration number and contact page instead (shown without the ☎ sign). |
| `LEGAL_PUBLISHER_NAME`, `LEGAL_PUBLISHER_ADDRESS`, `LEGAL_PUBLISHER_PHONE`, `LEGAL_PUBLICATION_DIRECTOR`, `LEGAL_CONTACT_EMAIL` | – | (1.16.1) Who publishes the service. A person must give name, home address and phone; a person publishing on a non-professional basis may leave these empty and stay anonymous (the page then says so) if they have given their identity to the host (French LCEN). A school or company gives its name, registered address, phone and director of publication; a school's own notice (Admin → School settings) can never be anonymous (1.28.2). |
| `SECURITY_CONTACT` | `mailto:security@<your domain>` | The contact in `/.well-known/security.txt`. Set it to an address that is read, for example `mailto:it@myschool.lu`. Since 1.34.1 only `mailto:` with one address, or an `https:` link, is used; anything else (such as another setting pasted onto the same line) is replaced by the default and shown as a problem in **Admin → Health**. |
| `MULTI_SCHOOL` | `false` | Several schools on one server, with a platform owner account. |
| `COUNTRY` | `LU` | (1.38.0) The country of the schools on this server, until a school chooses its own under **Admin → School settings → Country**: `LU`, `FR`, `DE`, `GB`, `GM` (The Gambia) or `XX` (another country: no law, authority or number is named). It decides which data protection law, authority and emergency numbers the pages name. See [the country of your school](../legal/countries.md). |
| `DEMO_ENABLED` | `true` | Show the in-memory demo on the sign-in page. |
| `DEMO_MAX_SESSIONS` | `200` | Maximum simultaneous demo visitors. |
| `PROJECT_BADGES` | `false` | (1.32.0) Show the project's OpenSSF results (Best Practices level and Scorecard score; since 1.35.0 also the OpenSSF Baseline level and REUSE compliance) in a **Security checks** card on the sign-in page. Since 1.36.0 the card also shows the result of Dyson-Roost, the project's own weekly check of its code and of dyson-nestbox.fr; the card says that it is not an independent check and that it does not test your server. The server asks `www.bestpractices.dev`, `api.scorecard.dev`, `api.reuse.software` and (1.36.0) `roost.dyson-nestbox.fr` once a day – the requests name only the project, never the school – and the page draws the badges itself, so visitors' browsers contact nobody else. |
| `MAX_UPLOAD_MB` | `50` | Largest photo/audio/document upload. |
| `STARTER_BOOKS_URL` | the file published on Codeberg (`server/books/starter-pack.json`) | (1.20.0) Where **Books → Starter list → Download the starter books** downloads the starter-books file from. Only `https://` addresses; set it to a copy on your own network if the server cannot reach Codeberg. |
| `GOOGLE_BOOKS_KEY` | (empty) | (1.22.0) An API key for Google Books (Google Cloud console → Books API). Optional: without it the school library's ISBN look-up still works, with Google's lower daily limit. Only the server uses it; it is never sent to browsers. |
| `LIBRETRANSLATE_URL` | (empty) | (1.24.0) The address of a [LibreTranslate](translation.md) server the school runs itself, for the **🌐 Translate** button on messages, news and forms. `http://` only on this machine or a private network; otherwise `https://`. Empty: no translating. |
| `LIBRETRANSLATE_KEY` | (empty) | (1.24.0) An API key, if your LibreTranslate server asks for one. Never sent to browsers. |
| `STARTER_BOOKS_SHA256` | the SHA-256 published with the release (`server/books/starter-pack.json`) | (1.21.0) The SHA-256 the starter-books file must have, downloaded or uploaded; any other file is refused. Set it empty (`STARTER_BOOKS_SHA256=`) for a copy of your own that differs. |
| `MAX_VIDEO_MB` | `300` | Largest video upload. |
| `VIDEO_MAX_SECONDS` | `120` | Pupil and feedback videos are cut to this length when re-encoded (voice recordings to 5×, teacher library videos to 1 hour). |
| `FFMPEG_PATH` | `ffmpeg` | Path to ffmpeg. Without ffmpeg, video uploads are refused (their metadata could not be removed) and audio is stored as recorded. Titles on videos (1.18.0) also need a font: install `fonts-dejavu-core` (Debian/Ubuntu; `font-dejavu` on Alpine, already in the Docker image). Without it, videos are made without their title. **Admin → Health → Videos** shows both. |
| `CLAMAV_HOST`, `CLAMAV_PORT` | – , `3310` | Scan uploads with a ClamAV daemon. Infected files are refused. |
| `BACKUP_DIR` | `DATA_DIR/backups` | Where nightly encrypted backups go: the database, and (1.9.0) an encrypted copy of every uploaded file under `files/`. Copy this folder to another place. |
| `BACKUP_DAYS` | `30` | How long backups are kept. |
| `FILE_ENCRYPTION` | `on` | Uploaded files are encrypted on disk with a key made from `SECRET_KEY` (AES-256-GCM, 1.9.0). Files from before 1.9.0 are encrypted in the background (300 an hour), or at once with `deploy/nestbox-cli.sh encrypt-files`. `off` stores new files unencrypted; existing encrypted files stay readable. |
| `JOBS_ENABLED` | `true` | Background jobs: emails, digests, deletion, reminders, backups, year end, roster sync. Only turn off for tests. |
| `DIGEST_TIME` | `16:30` | When daily and weekly (Friday) email digests are sent. |
| `TZ` | system | Time zone for jobs, e.g. `Europe/Luxembourg`. |
| `SCHOOL_TIMEZONE` | `Europe/Luxembourg` | Time zone of calendar events and parent meetings, used for phone calendar files and day-before reminders (1.8.0). |
| `SMTP_HOST` | – | Mail server. Without it, emails are saved to `DATA_DIR/outbox`. |
| `SMTP_PORT` | `587` | |
| `SMTP_SECURE` | `starttls` (or `tls` on port 465) | `starttls`, `tls` or `none` (local relay only). |
| `SMTP_USER`, `SMTP_PASS` | – | Sign-in for the mail server. AUTH PLAIN is used when offered, otherwise AUTH LOGIN (Microsoft 365). |
| `ANDROID_CERT_SHA256` | (empty) | Fingerprint(s) of the Android app's signing key, comma separated. When set, `/.well-known/assetlinks.json` lets links to this server open in the Dyson-Nestbox app. `ANDROID_PACKAGE` changes the package name (default `fr.dysonnestbox.app`). |
| `DONATE_URL` | the project’s PayPal page | The “Support this project” link: a quiet link at the bottom of the sign-in page and a card on the admin overview. Never shown to pupils. It is a plain link – no PayPal code is loaded. Set `DONATE_URL=` (empty) to hide it, or your own https address. |
| `ANDROID_APP_PLAY_URL`, `ANDROID_APP_FDROID_URL` | Google Play: the official listing (`https://play.google.com/store/apps/details?id=fr.dysonnestbox.app`), so testers can find the app. F-Droid: empty (hidden) | Store buttons on the sign-in page, the Android app page, the admin overview and the letter to parents. Set `ANDROID_APP_PLAY_URL=` (empty) to hide Google Play, and `ANDROID_APP_FDROID_URL=https://f-droid.org/packages/fr.dysonnestbox.app/` once F-Droid publishes the app. |
| `ANDROID_APP_OBTAINIUM_URL`, `ANDROID_APP_DOWNLOAD_URL` | the official app (Obtainium link and Codeberg releases) | The **📱 Android app** page (`#/android`), linked from the sign-in page, Settings and the page footer – never for pupils or inside the app. Set your own https addresses if you publish your own build, or set both empty to hide the page. |
| `ANDROID_APP_LATEST_CODE`, `ANDROID_APP_LATEST_NAME` | read from `android/app/build.gradle.kts` | The newest Android app version. People using an older app see a quiet *A newer app is available* hint (1.9.0), and **Admin → Health** shows it. Set `ANDROID_APP_LATEST_CODE=0` to turn the hint off. |
| `FEEDBACK_EMAIL` | `j.dyson@orange.fr` (the project's developer) | Address for **💡 Ideas and feedback** (footer and Settings, never for pupils). It opens the person's own email program with the message and technical details (versions, page without numbers, screen, browser, language, recent errors); Dyson-Nestbox sends nothing itself. Set your own address, or `FEEDBACK_EMAIL=` (empty) to hide it. |
| `FEEDBACK_EXPORT_TOKEN` | *(empty)* | (1.50.0) For the server of the people who develop Dyson-Nestbox; **a school leaves it empty**. When set (32 or more letters, digits, `-` or `_`), **💡 Ideas and feedback** becomes a form saved on this server without the sender's name, and whoever holds the token can read the saved ideas at `/api/ideas/export`. Make one with `openssl rand -hex 32`; it is a secret, like `SECRET_KEY`. See [Ideas and feedback](../developers/feedback.md). |
| `WEB_PUSH` | `true` | (1.13.0) Notifications in browsers and iPhone/iPad Home Screen apps. Pushes are sent **empty** through the browser's push service (Apple, Google, Mozilla, Microsoft); the device then asks this server for a count. The signing key is derived from `SECRET_KEY` – changing that key means people must turn notifications on again. `false` turns it off. |
| `PUSH_HOSTS` | – | (1.13.0) Extra push-service host names to allow, comma-separated (the big four are built in). Only needed for unusual browsers. |
| `MEETING_STUN`, `MEETING_TURN`, `MEETING_TURN_SECRET` | – | (1.14.0) Video meetings. `MEETING_STUN=stun:host:3478`; `MEETING_TURN=turn:host:3478?transport=udp,turn:host:3478?transport=tcp`; `MEETING_TURN_SECRET` = coturn's `static-auth-secret` (short-lived credentials are made per call). Without STUN or TURN the video option is hidden. `deploy/setup-turn.sh` installs coturn on the same server and prints these lines (1.20.0: `--tls` adds TURN over TLS on port 5349 – `turns:host:5349?transport=tcp` – for strict networks, using Caddy's certificate). No outside service is used by default. |
| `MAIL_FROM` | `Dyson-Nestbox <no-reply@host>` | Sender address. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | – | Enables “Sign in with Google” for staff. See [staff sign-in](../admin/staff-sign-in.md). |
| `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` | – | Enables “Sign in with Microsoft” for staff. |
| `SECURITY_CONTACT` | – | Contact shown in `/.well-known/security.txt`. |
| `APPS_DIR` | `web/apps` | Folder with practice apps (one folder each, with an `app.json`). Keep your own apps outside the code folder by pointing this elsewhere. See [practice apps](../developers/practice-apps.md). |
| `DOCS_URL` | `homepage` in package.json | Address of the project’s documentation (Codeberg or GitHub repository). Adds a **Help** link in the footer that opens the guide for the person’s role. Must start with `https://`. |
| `UPDATE_REPO` | `homepage` in package.json | The Codeberg (Forgejo) or GitHub project that **Admin → Updates** asks for new releases. Empty or not a project address: no check is made. See [updating](updating.md). |
| `UPDATE_FALLBACK_REPO` | the GitHub mirror, for the official project; otherwise none | 1.45.0: the mirror asked for releases when `UPDATE_REPO` (Codeberg) cannot be reached, by the Updates page and by `deploy/update.sh`. Only tags signed by a trusted key are installed, and never a tag that differs from one the server already has. Empty: no mirror. See [updating](updating.md#when-codeberg-cannot-be-reached-the-github-mirror-1450). |
| `WEB_UPDATES` | `false` | Lets an admin start an update from **Admin → Updates**. Needs the two systemd units set up by `deploy/enable-web-updates.sh`; only releases signed by a key in `allowed_signers` are installed. See [updating](updating.md). |
| `UPDATE_DIR` | `/var/lib/dyson-nestbox-update` | Where the server reads how a web update went (`update-status.json`, `update.log`); the request itself is written to `DATA_DIR/update-request`. Change it only together with the systemd units from `enable-web-updates.sh`. |
| `ALLOWED_SIGNERS_FILE` | `/etc/dyson-nestbox/allowed_signers` | The list of release keys. **Admin → Health** says whether the file is there, that is, whether updates are checked against a release key. The update script uses the same file. |
| `SETUP_TOKEN` | random | Choose the first-run setup code yourself (useful for automated installs). |
| `LOG_REQUESTS` | `false` | Log each request (method, path, status, time). Tokens in paths are hidden and IP addresses are shortened (last part removed). |
| `NESTBOX_DEBUG` | – | (1.29.0) Extra log lines by area, separated by commas: `live`, `monitor`, `mail`, `jobs`, or `*` for all. Never contains personal data. See [Debugging](../developers/debugging.md). |

### Email checklist

1. Put the mail settings in `/etc/dyson-nestbox.env` and restart (`systemctl restart nestbox`). Common examples:

   | Provider | `SMTP_HOST` | `SMTP_PORT` | `SMTP_SECURE` | Notes |
   |---|---|---|---|---|
   | Microsoft 365 | `smtp.office365.com` | `587` | `starttls` | The mailbox needs *Authenticated SMTP* turned on in the Microsoft 365 admin centre. |
   | Google Workspace | `smtp.gmail.com` | `587` | `starttls` | Use an app password (two-step verification must be on). |

2. Set `MAIL_FROM` to an address on your own domain, for example `Dyson-Nestbox <nestbox@school.lu>`. Add that domain's SPF and DKIM records (your mail provider explains how), or emails may land in spam.
3. In **Admin → School settings → Email**, press **Send a test email to me**. It reports exactly what happened, and the table below it shows the result of recent emails (sent, failed with the server's reply, or saved to the outbox).

Without SMTP settings, emails are saved as `.eml` files in `DATA_DIR/outbox`. When an admin adds someone or sends a reset, they are shown the link to pass on.

## Time-based jobs

| When | Job |
|---|---|
| Every minute | Send instant email notifications (staff notifications wait for the end of quiet hours) |
| `DIGEST_TIME` daily / Fridays | Daily and weekly digests |
| Hourly | Delete expired data (packs, leavers, old messages, audit, sessions); send Hatch pack reminders |
| After 01:00 | Encrypted database backup |
| After 08:00 | Calendar reminders for tomorrow's events and parent meetings (1.8.0) |
| After 02:00 | Year end for schools whose year-end date has arrived |
| After 03:00 | Roster sync for schools with automatic sync (stops if more than 25% of pupils would be marked as leaving) |
