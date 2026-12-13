# The iPhone and iPad app

*New in 1.13.0. App version 1.0.0. Status: written and ready to build; **not yet compiled or tested on a device** – the first build on GitHub will show any mistakes, which are then fixed from the build log.*

The iOS app does the same job as the [Android app](android-app.md): it opens the school's own Dyson-Nestbox and adds what a phone can do better. The website itself is unchanged – the app offers the same `window.NestboxApp` functions as the Android app, so pages that already work with Android work here too.

| | |
|---|---|
| Code | `ios/` (Swift and SwiftUI, no outside libraries) |
| Bundle ID | `fr.dysonnestbox.app` (the same name as the Android app) |
| iOS | 16.0 or later, iPhone and iPad |
| Languages | English, French, German, Luxembourgish, Portuguese, Italian |
| Privacy | No adverts, no tracking, no analytics. The app only talks to the school's server. Apple privacy manifest: `ios/Nestbox/PrivacyInfo.xcprivacy` |

## What the app adds to the website

| Feature | How |
|---|---|
| Set-up by QR code or address, several schools | `Schools.swift`, `QRScanner.swift` (camera on the device) |
| The school's name, logo and colour in the bar | from `/.well-known/dyson-nestbox.json` and `/api/public/school` |
| Notifications ("3 new things at …") | `News.swift`: iOS background refresh asks `/api/app/news` with a key that can only count. **No Apple push service is used.** iOS decides how often (usually every hour or so) |
| Add to calendar | the calendar's own editor, filled in (no calendar permission on iOS 17+) |
| Print or save the journal as PDF | iOS printing |
| Downloads (exports, the Hatch pack) | saved, then the share sheet (Files, Mail, AirDrop…) |
| Photos, voice and video for the journal | the camera and microphone, only for the school's own pages |
| Read-aloud | Safari's own voices (no bridge needed) |
| `dysonnestbox://connect?server=…` links | open the school straight away |

For quicker notifications on iPhone, families can also use the website from the Home Screen with **Web Push** (also new in 1.13.0, see `server/webpush.js`).

## Working without internet (1.14.0)

What works offline differs between the two apps, because of how Apple's web view works:

| | Android app | iPhone app | iPhone Home Screen web app (Safari) |
|---|---|---|---|
| Open Dyson-Nestbox without internet (last version of the screens) | ✅ service worker | ❌ shows the offline screen | ✅ service worker |
| Save work offline and send it later (outbox) | ✅ | ✅ once the page has loaded | ✅ |
| Practice apps already opened once | ✅ | ❌ | ✅ |
| Practice progress made offline, sent later (1.14.0) | ✅ | ✅ (if the page was open) | ✅ |
| Take photos and record sound with no connection, sent later (1.15.0) | ✅ app 1.3.0 | ✅ | ❌ |

Apple allows service workers inside an app's web view only for a fixed list of at most 10 websites ("App-Bound Domains"), and the list stops the app from opening any other school. Dyson-Nestbox serves many schools, so the iPhone app cannot use one.

**Recommendation:** keep the apps as thin as they are, and add native offline features only where they bring real value:

1. **Done in 1.15.0 – a native "Capture now, add later" screen** (see below) that works with no connection at all. This is the one thing pupils and teachers really need offline (school trips, the playground, weak Wi-Fi), and it also strengthens the App Store case (guideline 4.2).
2. **Not recommended:** copying the whole Dyson-Nestbox (journals, messages, class lists) onto phones for offline reading. It would put children's personal data on many devices, including shared and lost ones, and make deletion at the end of the year unreliable. Dyson-Nestbox's privacy promises depend on the data staying on the school's server.
3. On iPhones and iPads, families who need offline reading of the screens can use the Home Screen web app, which also gets Web Push (1.13.0).

## Capture now, add later (1.15.0)

`Capture.swift` (iPhone) and `Capture.kt` (Android, app 1.3.0) are the same design:

- **Menu → 📷 Capture now, add later**, also a button on the offline screen. Take a photo (the system camera) or record sound (AAC, up to 5 minutes).
- Files are kept in the app's private storage (`Application Support/capture`, excluded from iCloud backup; Android `filesDir/capture`), named `capture-YYYYMMDD-HHMMSS-xxxx.jpg|m4a`. Nothing goes into the photo library. **No names, pupils or journals are stored on the phone.**
- Each capture remembers the school and the **user id** that was signed in. The website tells the app who is signed in with `NestboxApp.setUser(id)` (and `setUser('')` at sign-out; never in the demo). Before taking anything the app needs a signed-in user for that school.
- Upload: when the network returns (`NWPathMonitor` / Android's network callback), when the app comes to the front, or with **Send now**. The app uses the web view's cookies, checks `GET /api/me` returns the **same user id**, then `POST /api/files?purpose=post_photo|post_audio&name=capture-…`. A refusal (for example a pupil whose family has not agreed to voice recordings) is kept with its reason and can be deleted. Sent files are deleted from the phone.
- The website then shows **📥 Captured on this phone** (`#/captured`, from `GET /api/files/waiting`): choose who each item is for, add a caption, *Add to the nest* (normal consent checks), or delete. Unattached captures are deleted by the server after 7 days.
- Shared tablets: on Android, closing the app forgets which users the captures belong to; they are only sent after that person signs in again.

## Building without a Mac

You do not need a Mac. **GitHub Actions** builds the app on GitHub's own Macs, which are free for public repositories. The Xcode project is not stored in the repository: it is made from `ios/project.yml` by [XcodeGen](https://github.com/yonaskolb/XcodeGen) on each build.

The workflow is `.github/workflows/ios.yml`. It runs only on GitHub, so the Codeberg repository must be mirrored there (Codeberg → repository settings → **Mirror settings** → push mirror to `https://github.com/ndovu09/dyson-nestbox.git`).

- **Every push to `main` that changes `ios/`** – a check that the app still compiles. No Apple account needed. Look under **Actions** on GitHub.
- **A tag `ios-vX.Y.Z`** – a signed build uploaded to App Store Connect, where it appears under **TestFlight**.

### One-time set-up for uploads

1. **Apple Developer Program** – join at <https://developer.apple.com/programs/> (99 USD a year; schools and non-profits can ask for a fee waiver).
2. **Bundle ID** – *developer.apple.com → Certificates, IDs & Profiles → Identifiers → +* → App IDs → App → *Explicit* `fr.dysonnestbox.app`. Tick no extra capabilities.
3. **The app in App Store Connect** – *appstoreconnect.apple.com → Apps → + → New App*: platform iOS, name *Dyson-Nestbox*, language English, bundle ID as above, SKU `dyson-nestbox`.
4. **An API key for GitHub** – *App Store Connect → Users and Access → Integrations → App Store Connect API → Team Keys → +*: name *GitHub*, access **Admin** (needed so the build can make its own signing certificate). Download the `.p8` file – **Apple lets you download it only once**; keep a copy offline next to the Android keystore. Note the **Key ID** and the **Issuer ID** on that page.
5. **Your Team ID** – *developer.apple.com → Account → Membership details* (10 characters).
6. **GitHub secrets** – *github.com/ndovu09/dyson-nestbox → Settings → Secrets and variables → Actions → New repository secret*:

   | Name | Value |
   |---|---|
   | `ASC_KEY_ID` | the Key ID |
   | `ASC_ISSUER_ID` | the Issuer ID |
   | `ASC_KEY_P8` | the whole contents of the `.p8` file, including the `BEGIN` and `END` lines |
   | `APPLE_TEAM_ID` | the Team ID |

   Never paste these into a chat, an issue or a commit.

### Making a build

On the laptop, after committing:

```
git tag ios-v1.0.0
git push && git push --tags
```

Codeberg mirrors the tag to GitHub, GitHub builds it (10–20 minutes) and uploads it. The build number goes up by itself on each run. If it fails, open **Actions** on GitHub, open the run and copy the red lines.

### TestFlight and the App Store

1. *App Store Connect → Apps → Dyson-Nestbox → **TestFlight***: the build appears after Apple's processing (5–30 minutes). Add yourself under *Internal Testing*, then install the **TestFlight** app on the iPhone and open the invitation.
2. The first time, fill in the App Store listing (*Distribution* tab):
   - description in English, French, German (and Luxembourgish if Apple offers it; otherwise in the description)
   - screenshots from the **demo** – never real pupils – for 6.9" iPhone and 13" iPad
   - **App Privacy**: *Data Not Collected* (the developer collects nothing; each school's server is run by the school under its own privacy notice – link the school's notice and `docs/legal/android-app-privacy.md` adapted for iOS)
   - age rating questionnaire, category *Education*, support URL and privacy policy URL
   - **App Review Information**: a sign-in for the reviewer on a demo school (an address and a parent account with sample data), and a note: *"The app connects to a school's own Dyson-Nestbox server. Use the address and account below."*
3. Choose the build under the version and press **Add for Review**, then **Submit**.

### App Review: what to expect

Apple refuses apps that are "just a website" (guideline 4.2, minimum functionality). The review note should list what the app adds: QR set-up and several schools, notifications without a push service, calendar, printing, saving files with the share sheet, camera and microphone for the learning journal. If Apple still refuses, possible next steps are a home-screen widget ("2 to approve") and an offline photo uploader; both need more native code.

## Changing the app

- Swift code: `ios/Nestbox/*.swift`. Texts: `ios/Nestbox/<lang>.lproj/Localizable.strings` (permission texts in `InfoPlist.strings`).
- Version: the tag decides it (`ios-v1.1.0` → 1.1.0).
- The default school address is `NESTBOX_DEFAULT_SERVER` in `ios/project.yml`.
- New `window.NestboxApp` functions must be added to both apps: `android/…/NestboxBridge.kt` and `WebController.shim()` in `ios/Nestbox/WebController.swift`. Websites check with `appCan('name')`; `NestboxApp.platform()` returns `'ios'` on iPhone.
