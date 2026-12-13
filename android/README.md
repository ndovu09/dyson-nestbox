# Dyson-Nestbox for Android

The Android app for Dyson-Nestbox. It connects to dyson-nestbox.fr or any school's own installation, takes on the school's name, logo and colours, and connects the Dyson-Nestbox to the phone's camera, microphone, QR scanner, downloads and voices. Licence: EUPL-1.2.

**Build:** open this folder in Android Studio and press Run ▶. See [docs/developers/android-app.md](../docs/developers/android-app.md) for how it works, what opens in the browser, managed devices, signing and publishing.

| File | What it does |
|---|---|
| `MainActivity.kt` | Schools, QR codes, permissions, camera and file picking |
| `Ui.kt` | Set-up, "Is this your school?", list of schools, branded bar, about, offline |
| `Schools.kt` | Saved schools, address checking, managed configuration |
| `SchoolLookup.kt` | Reads the school's name, logo and colours from its server |
| `WebController.kt` | The Dyson-Nestbox in a WebView: links, uploads, downloads, permissions |
| `NestboxBridge.kt` | What the website may ask the app (open in browser, scan, voices, add to calendar, print) |
| `NestboxApplication.kt` | Android text-to-speech for read-aloud |

**Release:** `./release.sh` builds the signed APK for Codeberg and F-Droid (see the docs).
