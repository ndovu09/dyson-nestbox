// Passwords, tokens, encryption, TOTP two-factor codes and rate limiting.
// Built only on Node's crypto module.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import crypto from 'node:crypto';

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
/** 1.28.2: a whole number in [min, max) from the operating system's secure random source. */
export const secureInt = (min, max) => crypto.randomInt(min, max);
/** A fair shuffle (Fisher–Yates) with the secure random generator (1.30.2); returns a new array. */
export function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
export const hmac = (key, s) => crypto.createHmac('sha256', key).update(String(s)).digest('hex');
export const safeEqual = (a, b) => {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// scrypt with N = 2^15, r = 8, p = 1 (OWASP-recommended parameters for scrypt).
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export function hashSecret(secret, params = SCRYPT) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(secret).normalize('NFKC'), salt, 32, params);
  return `scrypt$${params.N}$${params.r}$${params.p}$${salt.toString('base64')}$${hash.toString('base64')}`;
}
export function verifySecret(secret, stored) {
  if (!stored || !stored.startsWith('scrypt$')) return false;
  const [, N, r, p, salt, hash] = stored.split('$');
  const expected = Buffer.from(hash, 'base64');
  const got = crypto.scryptSync(String(secret).normalize('NFKC'), Buffer.from(salt, 'base64'), expected.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem,
  });
  return crypto.timingSafeEqual(expected, got);
}
// Cheaper parameters for picture passwords and PINs (they are rate-limited instead).
export const hashPicture = (s) => hashSecret(s, { N: 4096, r: 8, p: 1, maxmem: SCRYPT.maxmem });

export function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 10) return 'password_too_short';
  if (pw.length > 200) return 'password_too_long';
  return null;
}

// AES-256-GCM for secrets at rest (roster API keys, TOTP secrets) and backups.
/** 1.30.2: what each key derived from SECRET_KEY is for. These are labels, not secrets – they keep the keys apart.
 *  Never change one: the key it names (and everything encrypted with it) would change too. */
export const PURPOSE = Object.freeze({ files: 'files', webpushVapid: 'webpush-vapid' });
export function subKey(master, purpose) {
  return Buffer.from(crypto.hkdfSync('sha256', master, Buffer.alloc(0), Buffer.from('nestbox:' + purpose), 32));
}
export function encrypt(master, purpose, plain) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', subKey(master, purpose), iv, { authTagLength: 16 });
  const data = Buffer.concat([c.update(Buffer.isBuffer(plain) ? plain : Buffer.from(String(plain))), c.final()]);
  return Buffer.concat([Buffer.from('NB1'), iv, c.getAuthTag(), data]);
}
export function decrypt(master, purpose, blob) {
  const b = Buffer.isBuffer(blob) ? blob : Buffer.from(blob, 'base64');
  // 1.30.2: the tag is always 16 bytes. Without authTagLength, Node would also accept a shorter tag – so a value cut
  // short could pass a much weaker check. Too short to hold the whole tag is refused before anything is decrypted.
  if (b.length < 31 || b.subarray(0, 3).toString() !== 'NB1') throw new Error('bad_ciphertext');
  const d = crypto.createDecipheriv('aes-256-gcm', subKey(master, purpose), b.subarray(3, 15), { authTagLength: 16 });
  d.setAuthTag(b.subarray(15, 31));
  return Buffer.concat([d.update(b.subarray(31)), d.final()]);
}
export const encryptText = (m, p, s) => encrypt(m, p, s).toString('base64');
export const decryptText = (m, p, s) => decrypt(m, p, s).toString('utf8');
// 1.28.2: free text kept in an ordinary column, sealed: '' stays '' (so "is there a note?" still works), anything
// else becomes "NB1:" + AES-256-GCM. Text written before 1.28.2 is read as it is, and sealed by a one-off job.
const SEALED = 'NB1:';
export const isSealed = (s) => typeof s === 'string' && s.startsWith(SEALED);
export const sealText = (m, p, s) => (s ? SEALED + encryptText(m, p, String(s)) : '');
export function openText(m, p, s) {
  if (!s) return '';
  if (!isSealed(s)) return String(s);
  try { return decryptText(m, p, s.slice(SEALED.length)); } catch { return ''; }
}

// TOTP (RFC 6238), SHA-1, 30-second steps, 6 digits.
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Encode(buf) {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
export function base32Decode(str) {
  const clean = String(str).toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0, value = 0; const out = [];
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
export function totpCode(secretB32, time = Date.now(), step = 30) {
  const counter = Math.floor(time / 1000 / step);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', base32Decode(secretB32)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, '0');
}
export function verifyTotp(secretB32, code, time = Date.now()) {
  return totpStep(secretB32, code, time) !== null;
}
/** 1.28.2: the 30-second time step a code belongs to (null if wrong), so a code cannot be used twice. */
export function totpStep(secretB32, code, time = Date.now()) {
  const c = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(c)) return null;
  for (const w of [-1, 0, 1]) {
    const t = time + w * 30000;
    if (safeEqual(totpCode(secretB32, t), c)) return Math.floor(t / 30000);
  }
  return null;
}
export const newTotpSecret = () => base32Encode(crypto.randomBytes(20));

// Simple in-memory rate limiter (fixed window).
export class RateLimiter {
  constructor() { this.map = new Map(); setInterval(() => this.sweep(), 60000).unref(); }
  hit(key, limit, windowMs) {
    const t = Date.now();
    let e = this.map.get(key);
    if (!e || e.reset < t) { e = { count: 0, reset: t + windowMs }; this.map.set(key, e); }
    e.count += 1;
    return e.count <= limit;
  }
  // True while a key is over its limit, without counting a new hit.
  blocked(key, limit) {
    const e = this.map.get(key);
    return !!e && e.reset >= Date.now() && e.count >= limit;
  }
  // 1.47.0: when a key's window ends (ISO time), or null; and forgetting every key that starts with a prefix.
  until(key) { const e = this.map.get(key); return e && e.reset >= Date.now() ? new Date(e.reset).toISOString() : null; }
  clear(prefix) { for (const k of this.map.keys()) if (k.startsWith(prefix)) this.map.delete(k); }
  sweep() { const t = Date.now(); for (const [k, v] of this.map) if (v.reset < t) this.map.delete(k); }
}

// ---- Sign-in letters (1.39.0) ------------------------------------------------------
// A parent without e-mail gets a printed letter. Its code must be typed by hand on a phone, so it is short and
// leaves out the characters people mix up (0 and O, 1, I and L). 16 characters of 31 = 79 bits: not guessable,
// and the pages that take it are rate-limited.
export const LETTER_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function letterCode() {
  let s = '';
  for (let i = 0; i < 16; i++) s += LETTER_ALPHABET[secureInt(0, LETTER_ALPHABET.length)];
  return s;
}
/** A token as it arrives in a link or typed from a letter ("abcd-efgh jkmn pqrs" → "ABCDEFGHJKMNPQRS"). Other tokens pass unchanged. */
export function tokenParam(raw) {
  const s = String(raw || '');
  if (/^[A-Za-z0-9_-]{32}$/.test(s)) return s; // an e-mailed link
  const c = s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[2-9A-HJKMNP-Z]{16}$/.test(c) ? c : s;
}
