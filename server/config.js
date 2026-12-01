// Dyson Nestbox configuration. Every setting comes from an environment variable,
// so the same code runs on a school server, a Raspberry Pi or the online service.
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const env = process.env;
const bool = (v, d) => (v === undefined || v === '' ? d : /^(1|true|yes|on)$/i.test(v));
const int = (v, d) => (v === undefined || v === '' ? d : parseInt(v, 10));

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
  let docsUrl = overrides.docsUrl ?? env.DOCS_URL ?? pkg.homepage ?? '';
  if (!/^https:\/\//.test(docsUrl) || /YOUR-ORG/.test(docsUrl)) docsUrl = '';
  docsUrl = docsUrl.replace(/\/$/, '');

  // Bundled practice apps: one folder per app with an app.json (see docs/developers/practice-apps.md).
  const appsDir = path.resolve(overrides.appsDir ?? env.APPS_DIR ?? new URL('../web/apps', import.meta.url).pathname);

  // Updates from the admin page (systemd installs only; see docs/install/updating.md).
  // UPDATE_REPO: the Codeberg (Forgejo/Gitea) or GitHub project to check for new releases.
  let updateRepo = overrides.updateRepo ?? env.UPDATE_REPO ?? pkg.homepage ?? '';
  if (!/^https:\/\/(codeberg\.org|github\.com|[\w.-]+)\/[\w.-]+\/[\w.-]+\/?$/.test(updateRepo) || /YOUR-ORG/.test(updateRepo)) updateRepo = '';

  // DONATE_URL: the "Support this project" link (an https address); set DONATE_URL= (empty) to hide it.
  // It is a plain link: no payment script is loaded and nothing is sent to anyone until someone clicks.
  let donateUrl = overrides.donateUrl ?? env.DONATE_URL ?? 'https://www.paypal.com/donate/?hosted_button_id=8MMH3G6BM2NU8';
  if (!/^https:\/\/[^\s"'<>]+$/.test(donateUrl)) donateUrl = '';

  const cfg = {
    appsDir,
    donateUrl,
    webUpdates: bool(overrides.webUpdates ?? env.WEB_UPDATES, false),
    updateRepo: updateRepo.replace(/\/$/, ''),
    version: pkg.version || '0.0.0',
    docsUrl,
    port: int(overrides.port ?? env.PORT, 8080),
    host: overrides.host ?? env.HOST ?? '0.0.0.0',
    dataDir,
    baseUrl,
    secureCookies: bool(env.SECURE_COOKIES, baseUrl.startsWith('https://')),
    trustProxy: bool(env.TRUST_PROXY, false),
    secret: Buffer.from(crypto.createHash('sha256').update(String(secret)).digest()),
    multiSchool: bool(overrides.multiSchool ?? env.MULTI_SCHOOL, false),
    demoEnabled: bool(overrides.demoEnabled ?? env.DEMO_ENABLED, true),
    demoMaxSessions: int(env.DEMO_MAX_SESSIONS, 200),
    maxUploadMb: int(env.MAX_UPLOAD_MB, 50),
    maxVideoMb: int(env.MAX_VIDEO_MB, 300),
    videoMaxSeconds: int(env.VIDEO_MAX_SECONDS, 120),
    ffmpeg: env.FFMPEG_PATH ?? 'ffmpeg',
    clamav: env.CLAMAV_HOST ? { host: env.CLAMAV_HOST, port: int(env.CLAMAV_PORT, 3310) } : null,
    backupDir: path.resolve(env.BACKUP_DIR ?? path.join(dataDir, 'backups')),
    backupDays: int(env.BACKUP_DAYS, 30),
    jobsEnabled: bool(overrides.jobsEnabled ?? env.JOBS_ENABLED, true),
    smtp: env.SMTP_HOST
      ? {
          host: env.SMTP_HOST,
          port: int(env.SMTP_PORT, 587),
          secure: env.SMTP_SECURE ?? (int(env.SMTP_PORT, 587) === 465 ? 'tls' : 'starttls'),
          user: env.SMTP_USER ?? '',
          pass: env.SMTP_PASS ?? '',
          from: env.MAIL_FROM ?? `Dyson Nestbox <no-reply@${new URL(baseUrl).hostname}>`,
        }
      : null,
    mailFrom: env.MAIL_FROM ?? `Dyson Nestbox <no-reply@${new URL(baseUrl).hostname}>`,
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
