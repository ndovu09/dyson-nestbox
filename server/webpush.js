// Web Push (1.13.0): notifications in browsers and in iPhone/iPad Home Screen web apps, with no outside library.
//
// The push message carries NO content at all (an empty body): it only wakes the browser, whose service worker
// then asks this server "what should I show?" and gets back a count and the school's name. So the push services
// (Apple, Google, Mozilla, Microsoft) never see names, messages or pictures – only that something happened.
//
// The VAPID signing key is derived from SECRET_KEY, so nothing extra is stored. Changing SECRET_KEY changes the
// key, and browsers then need to turn notifications on again.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { featureOn } from './features.js';
import crypto from 'node:crypto';
import { subKey, PURPOSE } from './security.js';
import { inQuietHours } from './notify.js';

// Only real push services may receive our requests (otherwise a "subscription" could make the server call any
// address). Operators can add more with PUSH_HOSTS=host1,host2.
const HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/, /^[a-z0-9-]+\.push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];
const MAX_SUBS = 5; // browsers per person
const MIN_GAP_MS = 5 * 60000; // at most one notification per browser every 5 minutes

export function allowedEndpoint(endpoint, extra = []) {
  let u;
  try { u = new URL(String(endpoint)); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password || String(endpoint).length > 1000) return false;
  const host = u.hostname.toLowerCase();
  return HOSTS.some((re) => re.test(host)) || extra.includes(host);
}

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const N = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'); // P-256 group order

/** The server's VAPID key pair, derived from SECRET_KEY. */
export function vapidKeys(secret) {
  // PURPOSE.webpushVapid is the label of this key (see security.js); the secret is SECRET_KEY, never in the code.
  let d = subKey(secret, PURPOSE.webpushVapid), i = 0;
  while (BigInt('0x' + d.toString('hex')) === 0n || BigInt('0x' + d.toString('hex')) >= N) d = subKey(secret, `${PURPOSE.webpushVapid}-${++i}`);
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(d);
  const pub = ecdh.getPublicKey(); // 65 bytes: 0x04 || x || y
  const key = crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: b64u(d), x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33)) }, format: 'jwk' });
  return { publicKey: b64u(pub), privateKey: key };
}

/** A VAPID JWT (RFC 8292) for one push service. */
export function vapidJwt(keys, audience, subject, now = Date.now()) {
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const body = b64u(JSON.stringify({ aud: audience, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject }));
  const sig = crypto.sign('sha256', Buffer.from(head + '.' + body), { key: keys.privateKey, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64u(sig)}`;
}

/** Sends one empty push. Returns 'ok', 'gone' (subscription ended) or 'failed'. */
export async function sendPush(app, endpoint) {
  const keys = app.vapid ||= vapidKeys(app.cfg.secret);
  const u = new URL(endpoint);
  const subject = /^https:\/\//.test(app.cfg.baseUrl) ? app.cfg.baseUrl : 'mailto:nestbox@localhost';
  const doFetch = app.pushFetch || fetch; // tests replace this
  try {
    const res = await doFetch(endpoint, {
      method: 'POST',
      headers: { TTL: String(24 * 3600), Urgency: 'normal', Topic: 'nestbox-news', 'Content-Length': '0', Authorization: `vapid t=${vapidJwt(keys, u.origin, subject)}, k=${keys.publicKey}` },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 404 || res.status === 410) return 'gone';
    return res.status >= 200 && res.status < 300 ? 'ok' : 'failed';
  } catch {
    return 'failed';
  }
}

/** Called every minute: one notification for each browser whose person has something new since the last one. */
export async function pushPending(app, date = new Date()) {
  const { db } = app;
  const subs = db.all(`SELECT s.*, u.role, u.school_id FROM push_subs s JOIN users u ON u.id = s.user_id
    WHERE u.status IN ('active','leaving') AND EXISTS (SELECT 1 FROM outbox o WHERE o.user_id = s.user_id AND o.created_at > COALESCE(s.last_push, s.created_at))`);
  let sent = 0;
  for (const s of subs) {
    if (s.last_push && date - new Date(s.last_push) < MIN_GAP_MS) continue;
    const school = db.get('SELECT * FROM schools WHERE id = ?', s.school_id);
    if (school && !featureOn(school, 'web_push')) continue; // 1.16.2: switched off by the school's admin
    if (s.role !== 'parent' && school && inQuietHours(school, date)) continue; // staff: after quiet hours
    const since = s.last_push || s.created_at;
    const count = db.get('SELECT COUNT(*) AS n FROM outbox WHERE user_id = ? AND created_at > ?', s.user_id, since).n;
    const r = await sendPush(app, s.endpoint);
    if (r === 'gone') { db.run('DELETE FROM push_subs WHERE id = ?', s.id); continue; }
    if (r === 'ok') {
      db.run("UPDATE push_subs SET last_push = strftime('%Y-%m-%dT%H:%M:%fZ','now'), pending = ?, fails = 0 WHERE id = ?", count, s.id);
      sent++;
    } else {
      db.run('UPDATE push_subs SET fails = fails + 1 WHERE id = ?', s.id);
      db.run('DELETE FROM push_subs WHERE id = ? AND fails >= 20', s.id); // a browser that has been unreachable for a long time
    }
  }
  return sent;
}

export { MAX_SUBS };
