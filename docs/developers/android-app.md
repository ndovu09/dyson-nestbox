# Android app

The Dyson-Nestbox app for Android (`android/` in this repository) is a small native app, written in **Kotlin with Jetpack Compose**, under the same EUPL-1.2 licence. It connects to **dyson-nestbox.fr** by default, and any family or school can switch it to their own school's installation in a few seconds. Once connected, it takes on that school's **name, logo and colours**, and always keeps the Dyson-Nestbox hen so people know which app it is.

## How it is built

The app's own screens are native: choosing a school, "Is this your school?", the list of schools, the school-branded bar, the about box and the offline screen. The Dyson-Nestbox itself is the school's website, shown inside the app (an Android WebView) and connected to the phone. That means:

- **Every feature is always up to date.** When a school updates its server, the app gets the new features at once, with no app update. Each school can run a different version.
- **Nothing is written twice.** The four languages, accessibility settings, parents' choices and data protection rules are the server's, so they cannot drift apart.
- **The phone does what a browser does badly.** That covers the camera and microphone, QR codes, downloads, device voices, several schools in one app, and device management.

| Part | Where | Notes |
|---|---|---|
| School set-up, QR scanner, list of schools | Native | `MainActivity.kt`, `Ui.kt`, `Schools.kt` |
| School name, logo and colours | Native, read from the server | `SchoolLookup.kt` reads `/.well-known/dyson-nestbox.json` and `/api/public/school` |
| The Dyson-Nestbox (all pages) | School's website in a WebView | `WebController.kt` |
| Camera, video, files for "Add to my nest" | Native, handed to the page | Camera app or file picker; nothing is kept after upload |
| Voice recording | Native permission, recorded by the page | Asked the first time only |
| Read it to me, spelling words | Android's own voices | `NestboxBridge.kt` + `web/js/app-speech.js` (WebView has no speech of its own) |
| Hatch packs, exports, files | Android Downloads | Uses the user's own sign-in; only from the school's address |
| Other websites, privacy notice, "Open in the browser" | Browser (Custom Tab) | Never inside the app |

## What works in the app, and what opens in the browser

The app is for the things people do on a phone or tablet. Pages built for a big screen and a keyboard show **"This works best on a computer"**, with **Open in the browser** and **Continue in the app** buttons. Nothing is blocked; it is a suggestion.

| Who | In the app | Suggested in the browser |
|---|---|---|
| **Pupils** | Everything: sign-in by QR and pictures, working together, adding work (photo, drawing, voice, video, writing), tasks, quizzes, spelling, times tables, practice apps, reading aloud, videos, Show my nest, Pip's guide | – |
| **Parents** | Everything: the choices screen, the nest feed, feedback, hearts and comments, learning from home, news and class story, calendar and parent meetings, printable journal, messages, Show my nest, Hatch packs, settings | – |
| **Teachers** | Dashboard, approving work and family comments, feedback with voice and next steps, pen marks and pinned notes, calendar and parent meetings, classroom toolkit, pupils' nests, the class tabs (including parents' choices), concerns, reading review, quiz and spelling results, live practice, news, messages | Building tasks, quizzes, spelling lists and times-tables sets; the library; report notes; printing sign-in cards; assessment export |
| **Admins** | Their own teacher pages, news and messages | All of School admin (people, classes, imports, settings, curriculum, updates, parents' choices overview, data and year end, activity log) |

The list of big-screen pages is `WEB_FIRST` in `web/js/app.js`. The website recognises the app by `DysonNestboxApp/<version>` in its user agent (`inApp` in `web/js/core.js`). The donate card and link are not shown inside the app (app-store payment rules); they stay on the website.

## Connecting to a school

The first time the app opens, it asks **"Where is your school's Dyson-Nestbox?"**:

1. **Scan a QR code.** The class poster, a pupil's home card or any link to the school's Dyson-Nestbox works. The scanned page opens straight away, so a pupil scanning a class poster lands on the name list.
2. **Type the address** (`nestbox.myschool.lu`), or
3. **Use dyson-nestbox.fr.**

The app then checks `https://<address>/.well-known/dyson-nestbox.json`. It must say `"app": "Dyson Nestbox"` (a fixed value that apps recognise, so it keeps the space; since 1.33.1 the apps also accept `"Dyson-Nestbox"`) and a `minAppVersion` the app supports. The app then shows the school's logo, name, operator ("Run by …") and privacy link and asks **"Is this your school?"**. Only HTTPS addresses are accepted, and redirects are not followed.

Several schools can be saved (for example two children at different schools); switch with **⋮ → Switch school**. Scanning a QR code from another school offers to switch. Branding is refreshed every time the app comes to the front, so a new logo appears on its own.

A school can also share a set-up link: `dysonnestbox://connect?server=https://nestbox.myschool.lu`.

## School devices (managed configuration)

Schools that manage tablets with Android Enterprise (MDM) can push these settings (`res/xml/app_restrictions.xml`):

| Key | Type | Effect |
|---|---|---|
| `server_url` | string | Connects to this school straight away, without the "Is this your school?" question |
| `lock_server` | bool | Nobody can add, remove or switch schools |
| `shared_tablet` | bool | Everyone is signed out when the app is closed (classroom tablets) |

## Privacy

- No analytics, no advertising ID, no crash reporter, no Google Play Services. The only libraries are AndroidX, Jetpack Compose, Coil (logos) and ZXing (QR codes).
- The app talks only to the school's server, plus a browser tab when someone opens another website.
- Sign-in cookies stay in the app's private storage. They are excluded from cloud backup and device transfer, and are cleared on shared tablets.
- Permissions: camera and microphone, asked only when first needed; notifications, asked only when someone turns them on. There is no location, contacts or storage-wide access. The full list in the built app is: internet, network state, camera, microphone (record audio, audio settings), notifications, and two added by Android's WorkManager for the half-hourly check (keep the phone awake briefly, restart the check after a reboot). From app 1.1.2 the foreground-service permission WorkManager would add is removed: the check never needs it.
- Photos and videos taken for a post go to the app's private cache and are only uploaded when the pupil sends them.
- Read-aloud uses the device's own voices: no text leaves the tablet.

Google Play **data safety** answers: no data shared with third parties; data collected by the school's own server only (photos, audio, user content, name, email for parents and staff), for app functionality; encrypted in transit; deletion on request through the school. The app suits the **Designed for Families** programme: no ads, no third-party SDKs that collect data.

## Building it

You need a current **Android Studio** (2026 or newer). It installs the Android SDK and Java for you. The project uses Android Gradle Plugin 9.5, Gradle 9.6, Kotlin 2.2 and Java 21 (Android Studio includes it). The `android.*` switches in `gradle.properties` were added by Android Studio's upgrade assistant to keep the older build behaviour; leave them until someone moves the build to the new defaults.

1. Open the `android/` folder in Android Studio and let it sync. It downloads Gradle and the libraries the first time.
2. **Run ▶** on a phone (with USB debugging) or an emulator. Debug builds are called *Dyson-Nestbox (debug)* and install beside the real app.
3. For a release: **Build → Generate Signed App Bundle / APK**, or from a terminal:
   ```bash
   cd android
   export NESTBOX_KEYSTORE=/path/to/nestbox.jks NESTBOX_KEYSTORE_PASSWORD=… NESTBOX_KEY_ALIAS=nestbox NESTBOX_KEY_PASSWORD=…
   ./gradlew assembleRelease bundleRelease
   ```
   Make the key once with `keytool -genkey -v -keystore nestbox.jks -alias nestbox -keyalg RSA -keysize 4096 -validity 10000`, and keep it safe: every update must be signed with the same key. Never commit it, email it or upload it anywhere: keep it outside the project folder, with one offline backup. If a key is ever exposed before the app is published, simply make a new one.

   Android Studio puts release builds in `android/app/release/` (`app-release.aab`, `mapping.txt`). These are ignored by git: attach them to a release instead. An `.aab` is for Google Play; for Codeberg and F-Droid users choose **APK** in the same dialog. Keep `mapping.txt` with each release; it turns crash reports from the shrunk app back into readable code.

**Automatic builds:** `.github/workflows/android.yml` builds the APK on the GitHub mirror whenever `android/` changes (1.30.2: moved from `.forgejo/workflows/` – Codeberg's shared runners do not offer the machine it needs). For signed release builds, add these secrets on GitHub (repository Settings → Secrets and variables → Actions) `NESTBOX_KEYSTORE_B64` (the keystore, base64), `NESTBOX_KEYSTORE_PASSWORD`, `NESTBOX_KEY_ALIAS` and `NESTBOX_KEY_PASSWORD`.

## Publishing

**Every change to the app gets a new version (1.34.0).** Google Play refuses an upload whose `versionCode` it has already seen, and phones and F-Droid only offer an update when `versionCode` goes up. So any pull request that changes what goes into the app – code, resources, the manifest, Gradle files or library versions (including a Dependabot reminder copied to Codeberg) – must, in `android/app/build.gradle.kts`, raise `versionCode` by 1 and change `versionName` (`1.3.0` → `1.3.1` for fixes, `1.4.0` for something new), and add `fastlane/metadata/android/{en-US,fr-FR,de-DE,lb}/changelogs/<versionCode>.txt` (at most 500 characters each, Google Play's limit). Codeberg checks this on every pull request (*Tests → Android app version*, `scripts/check-android-version.mjs`) and the pull request cannot be merged until it passes; `android/release.sh` checks it again against the last `app-v…` tag before building. Tests (`src/test`), debug-only code (`src/debug`), the F-Droid recipe and these docs need no new version. Run the check yourself on a branch with `node scripts/check-android-version.mjs`.

- **Direct APK and Obtainium (what we use now):** every app release is a Codeberg release for the tag `app-v<version>`, **titled `Android app <version>`**, with `dyson-nestbox-app-<version>.apk` from `release.sh` attached (not renamed, not a pre-release). Schools can also install that APK with their MDM.
  Families use the website's **📱 Android app** page (`#/android`). Its main button is an Obtainium link that fills in everything: the source (this repository), the release-title filter `Android app` (so server releases are ignored), the APK filter `dyson-nestbox-app`, and the signing-certificate check, so Obtainium refuses any APK not signed with our key. The link is the default for `ANDROID_APP_OBTAINIUM_URL` in `server/config.js`; if the title or file naming ever changes, make a new link in Obtainium (app → share → *Share app configuration as HTML link*) and update it there.
- **F-Droid (reproducible builds):** F-Droid builds the app itself from this repository and checks that its build is identical to the APK we publish. If it is, F-Droid ships *our* signed APK, so the F-Droid and Codeberg versions can update each other.
  1. The new `versionCode`, `versionName` and change notes are already in place (above); add a build entry for the new version to `android/fdroid/fr.dysonnestbox.app.yml` and set its `CurrentVersion` and `CurrentVersionCode` (the tests check the latter).
  2. Tag the commit `app-v<versionName>` (for example `app-v1.1.1`) and push the tag. App tags are separate from the server's `vX.Y.Z` tags.
  3. Run `android/release.sh`. It refuses to build from uncommitted changes, asks for the key and passwords (never stored), builds, and checks the signature is the official one.
  4. Make a Codeberg release for the `app-v…` tag and attach `android/dist/dyson-nestbox-app-<version>.apk` **without renaming it**: F-Droid downloads it from `releases/download/app-v%v/dyson-nestbox-app-%v.apk`. 1.46.0: attach `android/dist/dyson-nestbox-app-<version>.cdx.json` too – the SBOM that `release.sh` makes from Gradle's dependency report ([security policies](../security/policies.md)).
  
  F-Droid's recipe is kept in `android/fdroid/fr.dysonnestbox.app.yml` (the copy that counts is in the `fdroiddata` repository). The store texts, icon, screenshots and change notes come from `fastlane/metadata/android/` in all four languages. To keep builds reproducible, release builds leave out git details (`vcsInfo`) and baseline profiles, and Gradle uses whatever Java is installed rather than downloading one.
- **Google Play:** step-by-step in [Publishing on Google Play](google-play.md) – create-app form, using our own signing key, store listing and graphics, data safety, target audience and the closed test.

## Official signing certificate

Official Dyson-Nestbox builds (`fr.dysonnestbox.app`) are signed with this certificate. Anyone can check a downloaded APK against it with `apksigner verify --print-certs app.apk`:

```
CN=James Dyson, L=Manderen-Ritzing, ST=Moselle, C=FR  (RSA 2048, valid until 2051)
SHA-256: D0:2E:D6:6A:22:D3:D5:F1:BE:40:DA:FA:C9:9F:67:EF:86:30:41:7C:64:90:DA:7B:3C:20:FF:9B:9A:16:C5:A4
```

An APK signed with anything else is not an official build.

## App links

To let links to the default server open in the app, set the release key's fingerprint on that server:

```
ANDROID_CERT_SHA256=AB:CD:…   # from: keytool -list -v -keystore nestbox.jks -alias nestbox
```

The server then publishes `/.well-known/assetlinks.json`. Other schools' links still work through QR codes and the set-up link.

## Notifications on the phone (1.4.0)

Parents and staff can turn on **Settings → Notifications on this phone** inside the app (parents also get a one-time suggestion on their first visit). There is no Google, Firebase or other push service:

1. Turning it on asks the school's server for a random **news key** (`POST /api/app/news-token`). Only its hash is stored, and the key can do nothing but count.
2. About every 30 minutes, when there is a connection, Android's WorkManager runs `NewsWorker` (`News.kt`). It calls `GET /api/app/news?since=…` with `Authorization: NewsKey …` for each school that has notifications on.
3. The answer is only `{ count, quiet, now }`. If `count` > 0, the phone shows **"3 new things at Chicken school"**. On the lock screen it only says "Something new at school". Tapping it opens that school.
4. For staff, the school's **quiet hours** (evenings and weekends) hold notifications back; they arrive when quiet hours end.
5. Turning it off, or signing out, deletes the key on the phone and on the server. Keys unused for 90 days are deleted. Shared classroom tablets never get notifications.

What counts as "new" is the same list that drives notification emails (approved work, feedback, news, messages, parents' choices and so on). The trade-off: notifications arrive up to about 30 minutes late (Android may stretch this to save battery), in exchange for nothing passing through a third party. Instant push could be added later with UnifiedPush for families who install a distributor app.

## Work saved offline (1.4.0)

When there is no connection, "Add to my nest" saves the work on the device (`web/js/outbox.js`, IndexedDB), in the browser and in the app alike. A bar at the top shows **Work waiting to be sent: 2**, with **Send now**. It is sent automatically:

- when the page opens or the person signs in again on that device;
- when the device comes back online (the app also tells the page as soon as Android reports a network);
- when the app or tab returns to the front, and every minute while something is waiting.

Work the school refuses (for example, parents have not agreed yet) is **kept with the reason**, under "Could not be sent → See why". There the person can try again or delete it; nothing is thrown away silently. Signing out sends what it can first. If work is still waiting, it warns, and the work stays for the next time that person signs in on that device. Each person only sends their own saved work. It is deleted once sent, or after 14 days. Work saved in a group goes to the author's nest only.

The page has to be open to send: Android does not let a web page upload while the app is closed. In practice the work goes the next time anyone opens the app with a connection.

## Capture now, add later (app 1.3.0, website 1.15.0)

**Menu → 📷 Capture now, add later** (also on the offline screen) takes photos (`TakePicture` into a `FileProvider` path) and records sound (`MediaRecorder`, AAC, up to 5 minutes) with no connection. Files stay in `filesDir/capture` (not the gallery, excluded from backups), tagged with the school and the signed-in user id the website gave through `NestboxApp.setUser(id)`. They are uploaded with the WebView's cookies when the network returns, only if `/api/me` is still the same user, and then deleted from the phone; the website lists them under **📥 Captured on this phone** to add to a nest. See `docs/developers/ios-app.md` for the full design, which the iPhone app shares.

## Full-screen video (1.4.0)

The video's full-screen button hands the video to the app (`onShowCustomView`), which shows it over everything and hides the system bars. Back, or the video's own button, returns to the page.

## Calendar and printing (app 1.2.0, website 1.8.1)

- **Add to my calendar** (events and booked parent meetings): the website calls `NestboxApp.addToCalendar(json)` with the title, place, details and start/end in UTC. The app opens the phone's calendar app with the event filled in (`Intent.ACTION_INSERT` on `CalendarContract.Events`); the person saves it there. The app has **no calendar permission** and reads nothing from the calendar. Older apps download the `.ics` file instead.
- **Private calendar link** (`webcal://…`): handed to whichever app on the phone can follow calendar links (for example ICSx⁵). Google Calendar on Android cannot, so the website also explains adding the link once in Google Calendar on a computer (*Other calendars → From URL*).
- **Printable journal:** `NestboxApp.printPage(path, title)` loads the journal in a hidden WebView with the same sign-in and hands it to Android's print service, which can also **save as PDF**. Older apps show the journal and suggest printing from a computer.
- All three are only answered for pages of the school that is open, like the rest of the bridge. The noise meter in the classroom toolkit uses the microphone permission the app already has (it only measures loudness), and the toolkit's full screen uses the same full-screen view as videos.

## Testing inside the real app (1.9.0)

The website has a built-in **device check** (`#/device-check`, also linked from *Report a problem*). It tests what the app's WebView must do – the screen-height unit, pop-ups, drawing, voice recording (`?mic=1`), uploads, the calendar bridge, storage and offline saving – and sets `window.__deviceCheck = { done, ok, results }`.

An instrumented test (`app/src/androidTest/.../InAppCheckTest.kt`) opens the real app against a server, starts the demo, opens the device check and fails if anything fails. To run it on an emulator or a phone with USB debugging:

```sh
cd android
./test-in-emulator.sh                       # starts a local demo server on port 8099 (uses ../server)
./test-in-emulator.sh https://school.example  # or test against a server that has the demo on
```

For a phone on USB the script runs `adb reverse` so the phone can reach the local server. Debug builds allow plain http only to `10.0.2.2` and `localhost` (`src/debug/res/xml/network_security_config.xml`); release builds stay https-only. `release.sh` offers the check when a device is connected, and the Forgejo workflow has an optional `in-app-check` job (set the repository variable `RUN_EMULATOR=true`).

## Not yet in the app

- **Instant push** (UnifiedPush), for families who want notifications within seconds rather than about 30 minutes.
- **Native sign-in with tokens.** The app uses the same sign-in as the website (cookies), so two-step sign-in and email links work unchanged. The Bearer-token API (`"client": "app"`) is ready for a future fully native app.
