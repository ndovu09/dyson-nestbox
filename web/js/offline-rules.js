// The rules for low data and offline (1.42.0). No page and no network here, so that every rule can be tested:
// who may keep pages on a device and for how long, which pages may be kept, which results may be sent later,
// how small a photo is made in low-data mode, and how the data counter adds up.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

const MINUTE = 60000;
const DAY = 86400000;

// ---- Low data -------------------------------------------------------------------------------------------------------------
/**
 * Is low-data mode on? The choice made on this device wins ('on' or 'off'). Without one, the school's default
 * applies, and a device that asks every website to save data (the browser's "data saver") gets it as well.
 */
export function lowDataOn({ device = '', school = false, saveData = false } = {}) {
  if (device === 'on') return true;
  if (device === 'off') return false;
  return !!school || !!saveData;
}

/** The longest side and the JPEG quality of a photo before it is sent. */
export const photoPlan = (low) => (low ? { maxSide: 1024, quality: 0.7 } : { maxSide: 1600, quality: 0.85 });

/** How long a page waits before it asks the server again by itself: five times longer in low-data mode, at least a minute. */
export const pollMs = (ms, low) => (low ? Math.max(ms * 5, MINUTE) : ms);

// ---- Pages kept for reading offline ----------------------------------------------------------------------------------
// Kept pages never outlive the session they came from: a parent's session lasts 30 days without use, a member of
// staff's 12 hours (server/app.js, SESSION_RULES). Pupils' sessions end after 20 minutes and admins see everything,
// so neither keeps pages; pupils keep books instead (below).
export const KEEP_MINUTES = { parent: 7 * 24 * 60, teacher: 12 * 60, support: 12 * 60, specialist: 12 * 60 };

/** For how many minutes this person's pages may be read offline on this device. 0 = not at all. */
export function keepMinutes(me) {
  if (!me?.user || me.demo || me.preview || me.switchView) return 0;
  if ((me.sessionKind || 'full') !== 'full') return 0; // a class code on a tablet many children use
  if ((me.school?.featuresOff || []).includes('offline_reading')) return 0;
  return KEEP_MINUTES[me.user.role] || 0;
}

// Only pages people read: news, the calendar, the class, the child's work and what there is to practise. Never
// messages, forms, learning plans, health, concerns, the mark book, reports, risk assessments or anything for admins.
const KEEP_PATHS = [
  /^\/api\/me$/,
  /^\/api\/announcements$/,
  /^\/api\/events(\/\d+)?$/,
  /^\/api\/meetings$/, // the meeting times shown on the calendar page (never the notes of a meeting)
  /^\/api\/classes\/\d+$/,
  /^\/api\/teacher\/today$/,
  /^\/api\/posts$/,
  /^\/api\/assignments$/,
  /^\/api\/pupils\/\d+\/next-steps$/,
  /^\/api\/praise$/,
  /^\/api\/home-reading\/\d+$/,
  /^\/api\/spelling(\/\d+)?$/,
  /^\/api\/times(\/(me|\d+))?$/,
];

/** May the answer to this request be kept on the device? Only reading (GET), only the pages listed above. */
export function keepable(method, url) {
  if (method !== 'GET') return false;
  const path = String(url).split('?')[0];
  return KEEP_PATHS.some((re) => re.test(path));
}

/** Is a copy saved at `savedAt` still young enough? */
export const fresh = (savedAt, minutes, now = Date.now()) => minutes > 0 && Number.isFinite(savedAt) && savedAt <= now && now - savedAt <= minutes * MINUTE;

// ---- Books kept on the device ----------------------------------------------------------------------------------------------
export const BOOKS_MAX = 12;
export const BOOK_DAYS = 30;
/**
 * Only books that came from a public collection may be kept: a kept book can be read without signing in, and a
 * book the school wrote itself may show the children of a class.
 */
export const bookKeepable = (book) => !!book && !!book.canKeep;
export const bookFresh = (savedAt, now = Date.now()) => fresh(savedAt, BOOK_DAYS * 24 * 60, now);

// ---- Results sent later ---------------------------------------------------------------------------------------------------
export const LATER_DAYS = 14;
export const LATER_MAX = 200;
const LATER_PATHS = [/^\/api\/times\/attempt$/, /^\/api\/spelling\/\d+\/attempt$/, /^\/api\/phonics\/attempts$/];
/** Results of practice that may wait on the device until there is a connection. */
export const laterable = (path) => LATER_PATHS.some((re) => re.test(String(path)));

/** Adds one result to the list. The oldest go when there are more than LATER_MAX; a path not listed above is refused. */
export function laterAdd(list, { userId, path, body, now = Date.now() }) {
  const clean = Array.isArray(list) ? list.filter((x) => x && typeof x.path === 'string') : [];
  if (!userId || !laterable(path)) return clean;
  return [...clean, { userId, path, body, savedAt: now }].slice(-LATER_MAX);
}
/** Drops what is too old or was not allowed in the first place. */
export function laterPrune(list, now = Date.now()) {
  return (Array.isArray(list) ? list : []).filter((x) => x && x.userId && laterable(x.path) && fresh(x.savedAt, LATER_DAYS * 24 * 60, now));
}
/** One person's waiting results. Nobody sends anybody else's. */
export const laterFor = (list, userId, now = Date.now()) => laterPrune(list, now).filter((x) => x.userId === userId);

// ---- The data counter ----------------------------------------------------------------------------------------------------
export const USAGE_DAYS = 35;
/** A day as YYYY-MM-DD in the device's own time zone. */
export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
/** Adds bytes to a day. The log is { 'YYYY-MM-DD': bytes } and keeps USAGE_DAYS days. */
export function addUsage(log, day, bytes) {
  const out = {};
  for (const [k, v] of Object.entries(log && typeof log === 'object' ? log : {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(v) && v >= 0) out[k] = v;
  const n = Number(bytes);
  if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(n) && n > 0) out[day] = (out[day] || 0) + Math.round(n);
  const keep = Object.keys(out).sort().slice(-USAGE_DAYS);
  return Object.fromEntries(keep.map((k) => [k, out[k]]));
}
/** Bytes today, in the last 7 days and in the last 30 days (today included). */
export function usageSums(log, today = dayKey()) {
  const t0 = Date.parse(today + 'T00:00:00Z');
  const sums = { today: 0, week: 0, month: 0 };
  for (const [k, v] of Object.entries(addUsage(log, '', 0))) {
    const age = Math.round((t0 - Date.parse(k + 'T00:00:00Z')) / DAY);
    if (age < 0) continue;
    if (age === 0) sums.today += v;
    if (age < 7) sums.week += v;
    if (age < 30) sums.month += v;
  }
  return sums;
}
/** 0 B, 12 KB, 3.4 MB, 1.2 GB – with the decimal mark of the language, and in French with its own units (o, ko, Mo, Go). */
export function fmtBytes(n, lang = 'en') {
  const v = Math.max(0, Number(n) || 0);
  const num = (x, digits) => x.toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits });
  const [b, kb, mb, gb] = String(lang).startsWith('fr') ? ['o', 'ko', 'Mo', 'Go'] : ['B', 'KB', 'MB', 'GB'];
  if (v < 1000) return `${num(v, 0)} ${b}`;
  if (v < 1e6) return `${num(v / 1000, 0)} ${kb}`;
  if (v < 1e9) return `${num(v / 1e6, 1)} ${mb}`;
  return `${num(v / 1e9, 1)} ${gb}`;
}
