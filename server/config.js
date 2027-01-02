// Dyson-Nestbox configuration. Every setting comes from an environment variable,
// so the same code runs on a school server, a Raspberry Pi or the online service.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// The official Android app in Obtainium, with its release filters and signing-key check (see docs/developers/android-app.md).
// 1.45.0: the project's own repository and its push mirror (see UPDATE_FALLBACK_REPO).
export const OFFICIAL_REPO = 'https://codeberg.org/ndovu09/dyson-nestbox';
export const OFFICIAL_MIRROR = 'https://github.com/ndovu09/dyson-nestbox';
const DEFAULT_OBTAINIUM = 'https://apps.obtainium.imranr.dev/redirect?r=obtainium://app/%7B%22id%22%3A%22fr.dysonnestbox.app%22%2C%22url%22%3A%22https%3A%2F%2Fcodeberg.org%2Fndovu09%2Fdyson-nestbox%22%2C%22author%22%3A%22James%20Dyson%22%2C%22name%22%3A%22Dyson-Nestbox%22%2C%22preferredApkIndex%22%3A0%2C%22additionalSettings%22%3A%22%7B%5C%22includePrereleases%5C%22%3Afalse%2C%5C%22includeDrafts%5C%22%3Afalse%2C%5C%22fallbackToOlderReleases%5C%22%3Atrue%2C%5C%22filterReleaseTitlesByRegEx%5C%22%3A%5C%22Android%20app%5C%22%2C%5C%22invertReleaseTitlesFilter%5C%22%3Afalse%2C%5C%22filterReleaseNotesByRegEx%5C%22%3A%5C%22%5C%22%2C%5C%22invertReleaseNotesFilter%5C%22%3Afalse%2C%5C%22verifyLatestTag%5C%22%3Afalse%2C%5C%22sortMethodChoice%5C%22%3A%5C%22date%5C%22%2C%5C%22useLatestAssetDateAsReleaseDate%5C%22%3Afalse%2C%5C%22releaseTitleAsVersion%5C%22%3Afalse%2C%5C%22versionExtractionRegEx%5C%22%3A%5C%22%5C%22%2C%5C%22matchGroupToUse%5C%22%3A%5C%22%5C%22%2C%5C%22versionDetection%5C%22%3Atrue%2C%5C%22releaseDateAsVersion%5C%22%3Afalse%2C%5C%22useVersionCodeAsOSVersion%5C%22%3Afalse%2C%5C%22apkFilterRegEx%5C%22%3A%5C%22dyson-nestbox-app%5C%22%2C%5C%22invertAPKFilter%5C%22%3Afalse%2C%5C%22autoApkFilterByArch%5C%22%3Afalse%2C%5C%22minimumUpdateAgeDays%5C%22%3A%5C%22%5C%22%2C%5C%22exemptFromBackgroundUpdates%5C%22%3Afalse%2C%5C%22skipUpdateNotifications%5C%22%3Afalse%2C%5C%22refreshBeforeDownload%5C%22%3Afalse%2C%5C%22detectionDateAsReleaseDate%5C%22%3Afalse%2C%5C%22trackOnly%5C%22%3Afalse%2C%5C%22appName%5C%22%3A%5C%22Dyson-Nestbox%5C%22%2C%5C%22appAuthor%5C%22%3A%5C%22James%20Dyson%5C%22%2C%5C%22installerMode%5C%22%3A%5C%22%5C%22%2C%5C%22shizukuPretendToBeGooglePlay%5C%22%3Afalse%2C%5C%22allowInsecure%5C%22%3Afalse%2C%5C%22allowedSigningCertHashes%5C%22%3A%5C%22d02ed66a22d3d5f1be40dafac99f67ef8630417c6490da7b3c20ff9b9a16c5a4%5C%22%2C%5C%22about%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthStaleRelease%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthStaleVersion%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthFailedChecks%5C%22%3A%5C%2220%5C%22%2C%5C%22updateHealthArchived%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthFilteredReleases%5C%22%3A%5C%22%5C%22%7D%22%2C%22overrideSource%22%3Anull%7D';

const env = process.env;
const bool = (v, d) => (v === undefined || v === '' ? d : /^(1|true|yes|on)$/i.test(v));
const int = (v, d) => (v === undefined || v === '' ? d : parseInt(v, 10));

/** LibreTranslate's address: https anywhere, or http on this machine / a private network. '' if unusable. */
function translateUrl(v) {
  const t = String(v || '').trim().replace(/\/+$/, '');
  if (!t) return '';
  try {
    const u = new URL(t);
    if (u.protocol === 'https:') return t;
    if (u.protocol === 'http:' && /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]$|[a-z0-9-]+$)/i.test(u.hostname)) return t;
  } catch { /* fall through */ }
  console.warn('LIBRETRANSLATE_URL ignored: use https://, or http:// only on this machine or the school network');
  return '';
}

export function loadConfig(overrides = {}) {
  const dataDir = path.resolve(overrides.dataDir ?? env.DATA_DIR ?? './data');
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const baseUrl = (overrides.baseUrl ?? env.BASE_URL ?? 'http://localhost:8080').replace(/\/$/, '');

  // The secret key encrypts stored credentials and backups, and hashes roster IDs.
  // It is created on first start and kept in the data folder (mode 600).
  let secret = overrides.secretKey ?? env.SECRET_KEY;
  const keyFile = path.join(dataDir, 'secret.key');
  if (!secret) {
    if (fs.existsSync(keyFile)) secret = fs.readFileSync(keyFile, 'utf8').trim();
    else {
      secret = crypto.randomBytes(32).toString('hex');
      fs.writeFileSync(keyFile, secret + '\n', { mode: 0o600 });
    }
  }

  // "Help" link in the footer: DOCS_URL, or the project's home page from package.json.
  // Placeholder addresses (YOUR-ORG) are ignored so no broken link is shown.
  let pkg = {};
  try { pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')); } catch {}
  // 1.34.1: the release date (publiccode.yml) fixes security.txt's Expires, so it changes with each release only.
  let releaseDate = '';
  try { releaseDate = fs.readFileSync(new URL('../publiccode.yml', import.meta.url), 'utf8').match(/^releaseDate:\s*"?(\d{4}-\d{2}-\d{2})"?/m)?.[1] || ''; } catch {}
  let docsUrl = overrides.docsUrl ?? env.DOCS_URL ?? pkg.homepage ?? '';
  if (!/^https:\/\//.test(docsUrl) || /YOUR-ORG/.test(docsUrl)) docsUrl = '';
  docsUrl = docsUrl.replace(/\/$/, '');

  // Bundled practice apps: one folder per app with an app.json (see docs/developers/practice-apps.md).
  const appsDir = path.resolve(overrides.appsDir ?? env.APPS_DIR ?? new URL('../web/apps', import.meta.url).pathname);

  // Updates from the admin page (systemd installs only; see docs/install/updating.md).
  // UPDATE_REPO: the Codeberg (Forgejo/Gitea) or GitHub project to check for new releases.
  let updateRepo = overrides.updateRepo ?? env.UPDATE_REPO ?? pkg.homepage ?? '';
  if (!/^https:\/\/(codeberg\.org|github\.com|[\w.-]+)\/[\w.-]+\/[\w.-]+\/?$/.test(updateRepo) || /YOUR-ORG/.test(updateRepo)) updateRepo = '';
  updateRepo = updateRepo.replace(/\/$/, '');
  // 1.45.0: UPDATE_FALLBACK_REPO: a mirror asked only when UPDATE_REPO cannot be reached. Not set: the project's GitHub
  // mirror when UPDATE_REPO is the official Codeberg project, otherwise none. Set it empty to use UPDATE_REPO only.
  // The mirror cannot bring in code of its own: deploy/update.sh installs only tags signed by a trusted key, and
  // never a tag that differs from one this server already has.
  let updateFallbackRepo = overrides.updateFallbackRepo ?? env.UPDATE_FALLBACK_REPO ?? (updateRepo === OFFICIAL_REPO ? OFFICIAL_MIRROR : '');
  updateFallbackRepo = String(updateFallbackRepo).replace(/\/$/, '');
  if (!/^https:\/\/[\w.-]+\/[\w.-]+\/[\w.-]+$/.test(updateFallbackRepo) || /YOUR-ORG/.test(updateFallbackRepo) || updateFallbackRepo === updateRepo) updateFallbackRepo = '';

  // DONATE_URL: the "Support this project" link (an https address); set DONATE_URL= (empty) to hide it.
  // It is a plain link: no payment script is loaded and nothing is sent to anyone until someone clicks.
  let donateUrl = overrides.donateUrl ?? env.DONATE_URL ?? 'https://www.paypal.com/donate/?hosted_button_id=8MMH3G6BM2NU8';
  if (!/^https:\/\/[^\s"'<>]+$/.test(donateUrl)) donateUrl = '';
  // 1.10.0: "Ideas and feedback" opens the person's own email program with this address (the
  // project's developer by default, so the app can be improved). FEEDBACK_EMAIL= (empty) hides it.
  let feedbackEmail = String(overrides.feedbackEmail ?? env.FEEDBACK_EMAIL ?? 'j.dyson@orange.fr').trim();
  if (!/^[^\s@"'<>,;]+@[^\s@"'<>,;]+\.[a-z]{2,}$/i.test(feedbackEmail)) feedbackEmail = '';
  // 1.50.0: FEEDBACK_EXPORT_TOKEN turns "Ideas and feedback" into a form that is saved on this server, without
  // the sender's name, and lets the holder of the token read the saved ideas (GET /api/ideas/export). It is meant
  // for the server of the people who develop Dyson-Nestbox. Empty (the default): nothing is saved, and the form
  // opens the person's own email program as before. At least 32 letters, digits, "-" or "_".
  let feedbackToken = String(overrides.feedbackToken ?? env.FEEDBACK_EXPORT_TOKEN ?? '').trim();
  if (!/^[A-Za-z0-9_-]{32,200}$/.test(feedbackToken)) feedbackToken = '';

  // ANDROID_APP_OBTAINIUM_URL / ANDROID_APP_DOWNLOAD_URL: where families get the Android app (the "Android app" page).
  // Defaults: the official app through Obtainium (automatic updates) and its Codeberg releases. Set both empty to hide the page.
  const httpsOrEmpty = (v) => (/^https:\/\/[^\s"'<>]+$/.test(v || '') ? v : '');
  // ANDROID_APP_PLAY_URL / ANDROID_APP_FDROID_URL (1.6.0): store pages, shown as buttons wherever the app is offered.
  // F-Droid stays hidden until the app is published there: then set ANDROID_APP_FDROID_URL=https://f-droid.org/packages/fr.dysonnestbox.app/
  const androidApp = {
    // 1.20.1: shown again – testers find the app there; set ANDROID_APP_PLAY_URL= (empty) to hide it
    playUrl: httpsOrEmpty(overrides.androidAppPlayUrl ?? env.ANDROID_APP_PLAY_URL ?? 'https://play.google.com/store/apps/details?id=fr.dysonnestbox.app'),
    fdroidUrl: httpsOrEmpty(overrides.androidAppFdroidUrl ?? env.ANDROID_APP_FDROID_URL ?? ''),
    obtainiumUrl: httpsOrEmpty(overrides.androidAppObtainiumUrl ?? env.ANDROID_APP_OBTAINIUM_URL ?? DEFAULT_OBTAINIUM),
    downloadUrl: httpsOrEmpty(overrides.androidAppDownloadUrl ?? env.ANDROID_APP_DOWNLOAD_URL ?? 'https://codeberg.org/ndovu09/dyson-nestbox/releases?q=Android+app'),
  };

  const cfg = {
    appsDir,
    androidApp: Object.values(androidApp).some(Boolean) ? androidApp : null,
    // 1.9.0: the newest Android app this version knows (from android/app/build.gradle.kts in this
    // installation, or ANDROID_APP_LATEST_CODE / _NAME); the app shows a hint when it is older.
    androidLatest: (() => {
      if (env.ANDROID_APP_LATEST_CODE) return { versionCode: int(env.ANDROID_APP_LATEST_CODE, 0), versionName: env.ANDROID_APP_LATEST_NAME || '' };
      try {
        const g = fs.readFileSync(new URL('../android/app/build.gradle.kts', import.meta.url), 'utf8');
        const code = /versionCode\s*=\s*(\d+)/.exec(g), name = /versionName\s*=\s*"([^"]+)"/.exec(g);
        return code ? { versionCode: Number(code[1]), versionName: name ? name[1] : '' } : null;
      } catch { return null; }
    })(),
    donateUrl,
    feedbackEmail,
    feedbackToken,
    // 1.14.0: video meetings. STUN/TURN servers help two browsers find each other; without them video calls only
    // work when teacher and family are on the same network, so the video option stays hidden. No third-party
    // server is used by default: see deploy/setup-turn.sh to run your own (coturn).
    meetingIce: {
      stun: String(env.MEETING_STUN || '').split(',').map((s) => s.trim()).filter((s) => /^stuns?:[a-z0-9.-]+(:\d+)?$/i.test(s)).slice(0, 4),
      turn: String(env.MEETING_TURN || '').split(',').map((s) => s.trim()).filter((s) => /^turns?:[a-z0-9.-]+(:\d+)?(\?transport=(udp|tcp))?$/i.test(s)).slice(0, 4),
      turnSecret: String(env.MEETING_TURN_SECRET || ''),
      // 1.16.1: send calls through the school's own TURN relay, so participants do not see each other's IP
      // addresses: 'all' (default when a TURN server is set), 'families' (only parents' devices) or 'off'.
      relayOnly: ['all', 'families', 'off'].includes(String(env.MEETING_RELAY_ONLY || '').toLowerCase())
        ? String(env.MEETING_RELAY_ONLY).toLowerCase() : (env.MEETING_TURN && env.MEETING_TURN_SECRET ? 'all' : 'off'),
    },
    // 1.16.1: the legal notice (French LCEN art. 1-1, "mentions légales"), shown at #/legal when LEGAL_HOST_NAME is
    // set. Leave the LEGAL_PUBLISHER_* settings empty to publish anonymously as a private person (art. 1-1 II):
    // then only the host is named, and you must have given your identity to the host.
    legal: {
      publisher: String(env.LEGAL_PUBLISHER_NAME || '').slice(0, 200),
      address: String(env.LEGAL_PUBLISHER_ADDRESS || '').slice(0, 300),
      phone: String(env.LEGAL_PUBLISHER_PHONE || '').slice(0, 60),
      director: String(env.LEGAL_PUBLICATION_DIRECTOR || env.LEGAL_PUBLISHER_NAME || '').slice(0, 200),
      email: String(env.LEGAL_CONTACT_EMAIL || '').slice(0, 200),
      hostName: String(env.LEGAL_HOST_NAME || '').slice(0, 200),
      hostAddress: String(env.LEGAL_HOST_ADDRESS || '').slice(0, 300),
      hostPhone: String(env.LEGAL_HOST_PHONE || '').slice(0, 60),
    },
    // 1.13.0: extra push-service hosts allowed for Web Push (the big four are built in), and a switch to turn it off.
    pushHosts: String(overrides.pushHosts ?? env.PUSH_HOSTS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter((s) => /^[a-z0-9.-]+$/.test(s)),
    webPush: (overrides.webPush ?? env.WEB_PUSH ?? 'true') !== 'false' && (overrides.webPush ?? env.WEB_PUSH) !== false,
    webUpdates: bool(overrides.webUpdates ?? env.WEB_UPDATES, false),
    updateRepo,
    updateFallbackRepo, // 1.45.0
    version: pkg.version || '0.0.0',
    releaseDate,
    docsUrl,
    port: int(overrides.port ?? env.PORT, 8080),
    host: overrides.host ?? env.HOST ?? '0.0.0.0',
    dataDir,
    baseUrl,
    secureCookies: bool(env.SECURE_COOKIES, baseUrl.startsWith('https://')),
    trustProxy: bool(env.TRUST_PROXY, false),
    // 1.16.1: how many proxies in front of the app add to X-Forwarded-For (Caddy or nginx alone: 1). The client's
    // address is taken that many places from the right, never from the left (which the client can write itself).
    proxyHops: Math.max(1, Math.min(5, int(env.TRUSTED_PROXY_HOPS, 1))),
    secret: Buffer.from(crypto.createHash('sha256').update(String(secret)).digest()),
    multiSchool: bool(overrides.multiSchool ?? env.MULTI_SCHOOL, false),
    // 1.38.0: the country of the schools on this server unless a school chooses its own (server/countries.js): LU, FR, DE, GB, GM or XX
    country: String(overrides.country ?? env.COUNTRY ?? '').trim().toUpperCase(),
    demoEnabled: bool(overrides.demoEnabled ?? env.DEMO_ENABLED, true),
    // 1.32.0: the project's OpenSSF results on the sign-in page; the server asks bestpractices.dev and api.scorecard.dev
    // (1.35.0: and api.reuse.software) once a day (server/badges.js). Off by default: a school's server contacts nobody new unless it is switched on.
    projectBadges: bool(overrides.projectBadges ?? env.PROJECT_BADGES, false),
    demoMaxSessions: int(env.DEMO_MAX_SESSIONS, 200),
    maxUploadMb: int(env.MAX_UPLOAD_MB, 50),
    // 1.20.0: where the server downloads the starter books (default: the file published on Codeberg, server/books/starter-pack.json)
    starterBooksUrl: httpsOrEmpty(overrides.starterBooksUrl ?? env.STARTER_BOOKS_URL ?? ''),
    // 1.21.0: the SHA-256 the starter-books file must have (unset: the one published in starter-pack.json; empty: none)
    starterBooksSha256: overrides.starterBooksSha256 ?? env.STARTER_BOOKS_SHA256 ?? null,
    // 1.22.0: an optional Google Books API key – more look-ups a day than without one. Never sent to browsers.
    googleBooksKey: String(overrides.googleBooksKey ?? env.GOOGLE_BOOKS_KEY ?? '').trim(),
    // 1.24.0: the school's own translation engine (LibreTranslate), for translating messages. Unset: no translating.
    // http:// only for this machine or the school's own network; text is never sent anywhere else.
    translateUrl: translateUrl(overrides.translateUrl ?? env.LIBRETRANSLATE_URL ?? ''),
    translateKey: String(overrides.translateKey ?? env.LIBRETRANSLATE_KEY ?? '').trim(),
    maxVideoMb: int(env.MAX_VIDEO_MB, 300),
    videoMaxSeconds: int(env.VIDEO_MAX_SECONDS, 120),
    ffmpeg: env.FFMPEG_PATH ?? 'ffmpeg',
    clamav: env.CLAMAV_HOST ? { host: env.CLAMAV_HOST, port: int(env.CLAMAV_PORT, 3310) } : null,
    backupDir: path.resolve(env.BACKUP_DIR ?? path.join(dataDir, 'backups')),
    backupDays: int(env.BACKUP_DAYS, 30),
    fileEncryption: !/^(off|false|0|no)$/i.test(env.FILE_ENCRYPTION || ''), // 1.9.0
    jobsEnabled: bool(overrides.jobsEnabled ?? env.JOBS_ENABLED, true),
    smtp: env.SMTP_HOST
      ? {
          host: env.SMTP_HOST,
          port: int(env.SMTP_PORT, 587),
          secure: env.SMTP_SECURE ?? (int(env.SMTP_PORT, 587) === 465 ? 'tls' : 'starttls'),
          user: env.SMTP_USER ?? '',
          pass: env.SMTP_PASS ?? '',
          from: env.MAIL_FROM ?? `Dyson-Nestbox <no-reply@${new URL(baseUrl).hostname}>`,
        }
      : null,
    mailFrom: env.MAIL_FROM ?? `Dyson-Nestbox <no-reply@${new URL(baseUrl).hostname}>`,
    oidc: {
      google: env.GOOGLE_CLIENT_ID
        ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET ?? '' }
        : null,
      microsoft: env.MICROSOFT_CLIENT_ID
        ? { clientId: env.MICROSOFT_CLIENT_ID, clientSecret: env.MICROSOFT_CLIENT_SECRET ?? '' }
        : null,
    },
    ...overrides.extra,
  };
  return cfg;
}
