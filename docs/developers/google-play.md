# Publishing the Android app on Google Play

This is the checklist for putting Dyson Nestbox (`fr.dysonnestbox.app`) on Google Play, alongside the Codeberg releases and Obtainium. Everything Play asks for is listed here with the answer to give. (Written December 2026; Play Console wording changes from time to time.)

## Before you start

- **Target Android 16.** New apps on Play must target Android 16 (API level 36). App **1.1.2** does (`targetSdk = 36`); 1.1.1 does not, so Play needs 1.1.2 or later.
- **Personal developer account?** New personal accounts must run a **closed test with at least 12 testers, opted in for 14 days in a row**, before they can apply to publish. Organisation accounts (which need a D-U-N-S number) are exempt. Plan the testers early – colleagues and parents with Android phones.
- **A public contact email** for the store listing and privacy policy (replace `[your-public-contact-email]` in `docs/legal/android-app-privacy.md`).
- **Server on 1.5.0 or later**, so these addresses work:
  - privacy policy: `https://dyson-nestbox.fr/docs/legal/android-app-privacy.md`
  - demo for Google's reviewers: the **Try the demo** buttons on `https://dyson-nestbox.fr` (`DEMO_ENABLED` must not be `false`).

## 1. Create the app (Play Console → Create app)

| Field | Answer |
|---|---|
| App name | `Dyson Nestbox` (30 characters at most) |
| Default language | English (United Kingdom) – en-GB |
| App or game | **App** |
| Free or paid | **Free** (cannot be changed to paid later) |
| Declarations | Tick: Developer Program Policies, Play App Signing terms, US export laws |

## 2. App signing: keep one key everywhere

Play signs what it delivers with an *app signing key*. If Google generates a new one, the Play version and the Codeberg/Obtainium version would be signed differently and could not update each other. So give Play **our existing key** (`dyson-nestbox.jks`, alias `key0`, certificate SHA-256 `D0:2E:D6:6A:…:16:C5:A4`):

1. On first upload (Test and release → a testing track → Create new release), at **App integrity / Change app signing key**, choose **Use a different key** → **Export and upload a key from Java keystore**.
2. Download `pepk.jar` and the encryption public key that Play shows, then run (Java 21 from `/usr/lib/jvm/java-21-openjdk-amd64` works):
   ```bash
   java -jar pepk.jar --keystore=/path/to/dyson-nestbox.jks --alias=key0 \
     --output=nestbox-signing-key.zip --include-cert --rsa-aes-encryption \
     --encryption-key-path=encryption_public_key.pem
   ```
   Upload `nestbox-signing-key.zip`, then delete it.
3. Use the same keystore as the **upload key** (Play allows this). `android/release.sh` already signs the `.aab` with it.
4. Afterwards, check **Setup → App signing**: the *App signing key certificate* SHA-256 must be `D0:2E:D6:6A:22:D3:D5:F1:BE:40:DA:FA:C9:9F:67:EF:86:30:41:7C:64:90:DA:7B:3C:20:FF:9B:9A:16:C5:A4`. Then `ANDROID_CERT_SHA256` (app links) needs no change.

## 3. Build the bundle

Commit, tag and build as for any app release (see `android-app.md`):

```bash
git tag app-v1.1.2 && git push --tags
cd android && JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 ./release.sh
```

`release.sh` writes both `android/dist/dyson-nestbox-app-1.1.2.apk` (Codeberg/Obtainium) and `android/dist/dyson-nestbox-app-1.1.2.aab` (**upload this one to Play**). Publish the Codeberg release (title `Android app 1.1.2`) as usual, so every channel has the same version.

## 4. Store listing (Grow users → Store presence → Main store listing)

| Field | Where to find it |
|---|---|
| Short description (80) | `fastlane/metadata/android/en-US/short_description.txt` |
| Full description (4000) | `fastlane/metadata/android/en-US/full_description.txt` (Play shows the `<b>` tags as bold) |
| App icon – 512 × 512 PNG with transparency | `fastlane/metadata/android/en-US/images/icon.png` |
| Feature graphic – 1024 × 500 PNG/JPEG | `fastlane/metadata/android/en-US/images/featureGraphic.png` |
| Phone screenshots – 2 to 8 | `fastlane/metadata/android/en-US/images/phoneScreenshots/`. Play allows at most 2:1 (height no more than twice the width): screenshots from 20:9 phones (e.g. 1080 × 2400) must be cropped or padded to 1080 × 2160 first. Use the demo, never real pupils. |
| 7- and 10-inch tablet screenshots | Optional but recommended (schools use tablets): from a tablet or Android Studio's tablet emulator. |

**Translations:** add French (fr-FR) and German (de-DE) and paste the texts from the matching `fastlane/metadata/android/` folders; add Luxembourgish (`lb`) too if Play offers it in the language list.

**Store settings:** category **Education**; tags such as *Education*, *Classroom*; contact email (public); website `https://dyson-nestbox.fr`; privacy policy as above.

## 5. App content (Policy and programmes → App content)

**Privacy policy:** `https://dyson-nestbox.fr/docs/legal/android-app-privacy.md`

**App access:** *All or some functionality is restricted* → add instructions (no password needed):

> Everything needs a school account, so please use the built-in demo. Open the app, tap "Use dyson-nestbox.fr" and "Connect". On the sign-in page scroll to "Try the demo" and tap Teacher, Parent, Pupil or Admin. Each tap creates a separate temporary demo school; nothing is saved. Phone notifications are not available in the demo. Pages for school administration open in the browser by design.

**Ads:** No, the app does not contain ads.

**Advertising ID:** No, the app does not use it.

**Content rating** (IARC questionnaire): category *Reference, news or educational*. Violence, fear, sexuality, language, controlled substances, gambling: **No**. Users can interact or exchange content: **Yes** (messages between parents and teachers, work shared with families – teachers approve pupils' work before families see it). Shares the user's location: **No**. Digital purchases: **No**. Unrestricted internet access: **No** (other websites open outside the app). Expected result: PEGI 3 / Everyone, with "Users interact".

**Target audience and content:** tick the ages your pupils are – **6–8** and **9–12** (add **5 and under** if cycle 1 classes use it) – and **18 and over** (parents and teachers). Because children are included, the app falls under Google Play's **Families policy**; it meets it (no ads, no analytics, no Google services, no location). Later you can apply for the *Teacher Approved* programme.

**Data safety:**

| Question | Answer |
|---|---|
| Collects or shares user data? | **Yes, collects** (sent to the school's server you connect to). **Shared with third parties: No.** |
| Encrypted in transit? | Yes |
| Way to request deletion? | Yes – link: `https://dyson-nestbox.fr/docs/legal/android-app-privacy.md#deleting-your-account-and-data` |
| Personal info | **Name**, **Email address** (parents and staff), **User IDs** – collected, required, for *App functionality* and *Account management* |
| Photos and videos | **Photos**, **Videos** – collected, optional, *App functionality* |
| Audio | **Voice or sound recordings** – collected, optional, *App functionality* |
| Files and docs | Collected, optional, *App functionality* |
| Messages | **Other in-app messages** – collected, optional, *App functionality* |
| App activity | **Other user-generated content** (writing, quiz and practice answers) – collected, *App functionality* |
| Not collected | Location, financial info, health, contacts, calendar, web browsing, app info and performance (no crash logs or diagnostics), device or other IDs |

**Other declarations:** Government app – No. Financial features – None. Health – No. News app – No.

## 6. Testing, then production

1. **Internal testing** (optional, up to 100 people, available within minutes): upload the `.aab`, add your own Google account, install from the Play link, check everything works.
2. **Closed testing** (needed for personal accounts): create a track, upload the `.aab`, choose countries (Luxembourg, France, Germany, Belgium…), add an email list of at least **12 testers** and share the opt-in link. They must stay opted in for **14 days in a row**. Ask them to open the app now and then and send feedback.
3. **Apply for production access** (Dashboard), answering the questions about the test.
4. **Production:** promote the release, choose countries, submit for review (usually a few days for a first app).

## 7. Every later update

Raise `versionCode` and `versionName`, add the change notes in `fastlane/metadata/android/*/changelogs/<versionCode>.txt`, tag `app-v…`, run `release.sh`, then publish **the same version** everywhere: Codeberg release (Obtainium follows it automatically) and the `.aab` in Play Console. Each August, check Google's new target API level requirement.
