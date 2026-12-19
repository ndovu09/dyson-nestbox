// What stays on this device for times without a connection (1.42.0):
//   1. pages a parent or a member of staff opened, if they switched this on – for reading only, wiped at sign-out;
//   2. books from public collections a reader chose to keep – no personal data, readable without signing in;
//   3. results of practice (times tables, spelling, phonics) that could not be sent – sent later, like the outbox.
// The rules (who, which pages, how long) are in offline-rules.js. DEBUGGING: everything here is in the browser's
// Cache storage under "nestbox-kept-pages" and "nestbox-kept-books", and in localStorage under nb_keep_offline
// (the id of the person who switched it on), nb_kept_owner and nb_later (developer tools → Application).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state, post, fmtDate, fmtTime, setOfflineHooks } from './core.js';
import { keepMinutes, keepable, fresh, BOOKS_MAX, bookKeepable, bookFresh, laterAdd, laterFor, laterPrune } from './offline-rules.js';

const PAGES = 'nestbox-kept-pages';
const BOOKS = 'nestbox-kept-books';
const CHOICE = 'nb_keep_offline';
const OWNER = 'nb_kept_owner';
const LATER = 'nb_later';
const MAX_PAGE_BYTES = 400000;
const MAX_PAGES = 150;
const MAX_IMAGE_BYTES = 2000000;

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} };
const json = (k, fallback) => { try { return JSON.parse(read(k) || 'null') ?? fallback; } catch { return fallback; } };
const store = (name) => (typeof caches === 'undefined' ? Promise.reject(new Error('no cache storage')) : caches.open(name));
const drop = (name) => (typeof caches === 'undefined' ? Promise.resolve(false) : caches.delete(name).catch(() => false));
const jsonResponse = (o) => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json' } });

// ---- 1. Pages ---------------------------------------------------------------------------------------------------------------
export const keepAvailable = () => typeof caches !== 'undefined';
// The choice belongs to one person on this device: somebody else who signs in here has not chosen anything.
const chosenBy = (id) => !!id && read(CHOICE) === String(id);
export const keepChoice = () => chosenBy(state.me?.user?.id);
const owner = () => json(OWNER, null);
export async function wipeKeptPages() { write(OWNER, null); await drop(PAGES); }
export async function setKeepChoice(on) {
  const minutes = keepMinutes(state.me);
  write(CHOICE, on && minutes ? String(state.me.user.id) : null);
  if (!on || !minutes) return wipeKeptPages();
  await keep('/api/me', state.me);
}

async function put(url, data) {
  const body = JSON.stringify({ at: Date.now(), data });
  if (body.length > MAX_PAGE_BYTES) return;
  const c = await store(PAGES);
  await c.put(url, new Response(body, { headers: { 'Content-Type': 'application/json' } }));
  const keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) await c.delete(k); // the oldest go first
}

/** Called after every answer the server gave to a GET. */
async function keep(url, data) {
  try {
    if (url === '/api/me') {
      // Who is signed in decides everything: somebody else, nobody, or somebody who may not keep pages → all gone.
      const minutes = chosenBy(data?.user?.id) ? keepMinutes(data) : 0;
      const o = owner();
      if (!minutes) { if (o) await wipeKeptPages(); return; }
      if (o && o.id !== data.user.id) await wipeKeptPages();
      write(OWNER, JSON.stringify({ id: data.user.id, minutes }));
      return await put(url, data);
    }
    const o = owner();
    if (!o || !chosenBy(o.id) || state.me?.user?.id !== o.id || !keepMinutes(state.me) || !keepable('GET', url)) return;
    await put(url, data);
  } catch { /* storage full or switched off in the browser: the page still works online */ }
}

let shownAt = 0;
const banner = h('div', { class: 'notice kept-banner hidden', role: 'status' });
/** The bar that says a page comes from this device, not from the school. */
export function keptBanner() { return banner; }
export function keptReset() { shownAt = 0; banner.classList.add('hidden'); banner.replaceChildren(); }
function showKept(at) {
  if (shownAt && shownAt <= at) return;
  shownAt = at;
  const when = new Date(at).toISOString();
  banner.replaceChildren('📴 ', t('You are offline. This page was kept on this device on {date} at {time}; it may have changed since.', { date: fmtDate(when), time: fmtTime(when) }));
  banner.classList.remove('hidden');
}

/** Called when a GET could not reach the server. Returns the kept answer, or null. */
async function recall(url) {
  try {
    const o = owner();
    if (!o || !chosenBy(o.id) || !keepable('GET', url)) return null;
    if (url !== '/api/me' && state.me?.user?.id !== o.id) return null;
    const hit = await (await store(PAGES)).match(url);
    if (!hit) return null;
    const { at, data } = await hit.json();
    if (!fresh(at, o.minutes)) return null;
    if (url === '/api/me' && data?.user?.id !== o.id) return null;
    showKept(at);
    return data;
  } catch { return null; }
}

// ---- 2. Books -----------------------------------------------------------------------------------------------------------------
const bookKey = (id) => `/kept-book/${Number(id)}`;
const sameSite = (u) => typeof u === 'string' && u.startsWith('/') && !u.startsWith('//');

export async function keptBooks() {
  try {
    const c = await store(BOOKS);
    const out = [];
    for (const req of await c.keys()) {
      const path = new URL(req.url).pathname;
      if (!path.startsWith('/kept-book/')) continue;
      const d = await (await c.match(req)).json();
      if (!bookFresh(d.at)) { await removeBook(d.book.id); continue; }
      out.push({ id: d.book.id, title: d.book.title, author: d.book.author, lang: d.book.lang, pages: d.pages.length, at: d.at });
    }
    return out.sort((a, b) => a.title.localeCompare(b.title));
  } catch { return []; }
}
export async function isBookKept(id) { try { return !!(await (await store(BOOKS)).match(bookKey(id))); } catch { return false; } }

/** Keeps a book and its pictures. Returns { ok } or { error: 'full' | 'not_allowed' | 'failed' }. */
export async function keepBook(d, onProgress) {
  if (!bookKeepable(d?.book)) return { error: 'not_allowed' };
  try {
    if (!(await isBookKept(d.book.id)) && (await keptBooks()).length >= BOOKS_MAX) return { error: 'full' };
    const c = await store(BOOKS);
    const images = [...new Set([d.book.cover, ...d.pages.map((p) => p.image)].filter(sameSite))];
    let done = 0;
    for (const url of images) {
      try {
        const res = await fetch(url, { credentials: 'same-origin' });
        const size = Number(res.headers.get('Content-Length')) || 0;
        if (res.ok && size <= MAX_IMAGE_BYTES) await c.put(url, res);
      } catch { /* a picture that will not load is left out: the words are what matters */ }
      onProgress?.(++done, images.length);
    }
    const book = { id: d.book.id, title: d.book.title, author: d.book.author, illustrator: d.book.illustrator, lang: d.book.lang, age: d.book.age, credits: d.book.credits, cover: d.book.cover };
    await c.put(bookKey(book.id), jsonResponse({ at: Date.now(), book, pages: d.pages.map((p) => ({ text: p.text, image: p.image, imageAlt: p.imageAlt })) }));
    return { ok: true };
  } catch { return { error: 'failed' }; }
}

/** A kept book, with its pictures as addresses that work without a connection. null when it is not there. */
export async function keptBook(id) {
  try {
    const c = await store(BOOKS);
    const hit = await c.match(bookKey(id));
    if (!hit) return null;
    const d = await hit.json();
    if (!bookFresh(d.at)) { await removeBook(id); return null; }
    const local = async (url) => {
      if (!sameSite(url)) return null;
      const img = await c.match(url);
      return img ? URL.createObjectURL(await img.blob()) : null;
    };
    const pages = [];
    for (const p of d.pages) pages.push({ ...p, image: p.image ? await local(p.image) : null });
    return { book: d.book, pages, page: 0, at: d.at };
  } catch { return null; }
}
export async function removeBook(id) {
  try {
    const c = await store(BOOKS);
    const hit = await c.match(bookKey(id));
    if (!hit) return;
    const d = await hit.json();
    await c.delete(bookKey(id));
    // Pictures another kept book still uses stay.
    const others = new Set();
    for (const req of await c.keys()) {
      if (!new URL(req.url).pathname.startsWith('/kept-book/')) continue;
      const o = await (await c.match(req)).json();
      [o.book.cover, ...o.pages.map((p) => p.image)].filter(sameSite).forEach((u) => others.add(u));
    }
    for (const url of [d.book.cover, ...d.pages.map((p) => p.image)].filter(sameSite)) if (!others.has(url)) await c.delete(url);
  } catch { /* nothing to remove */ }
}
/** Everything that is kept for reading: pages and books. Work waiting to be sent is never removed here. */
export async function removeAllKept() { await wipeKeptPages(); await drop(BOOKS); }

// ---- 3. Results sent later ----------------------------------------------------------------------------------------------------
const laterList = () => json(LATER, []);
const saveLater = (list) => write(LATER, list.length ? JSON.stringify(list) : null);
export const laterCount = () => (state.me?.user ? laterFor(laterList(), state.me.user.id).length : 0);
let onLaterChange = null;
export const setLaterListener = (fn) => { onLaterChange = fn; };

/**
 * Sends a result of practice; without a connection it is kept on this device and sent later. Returns the
 * server's answer, or { kept: true }.
 */
export async function sendOrKeep(path, body) {
  try { return await post(path, body); } catch (e) {
    if (e.code !== 'offline' || !state.me?.user || state.me.demo) throw e;
    const before = laterPrune(laterList());
    const after = laterAdd(before, { userId: state.me.user.id, path, body });
    if (after.length === before.length) throw e;
    saveLater(after);
    onLaterChange?.();
    return { kept: true };
  }
}
/** Sends this person's waiting results. Returns how many were sent. */
export async function flushLater() {
  const me = state.me?.user?.id;
  if (!me || !navigator.onLine) return 0;
  let sent = 0;
  for (const x of laterFor(laterList(), me)) {
    let gone = false;
    try { await post(x.path, x.body); sent++; gone = true; } catch (e) {
      if (e.code === 'offline' || !e.status || e.status >= 500) break; // try again later
      gone = true; // refused (the list was deleted, for example): there is nothing more to do with it
    }
    if (gone) saveLater(laterPrune(laterList()).filter((y) => !(y.userId === x.userId && y.path === x.path && y.savedAt === x.savedAt)));
  }
  return sent;
}

setOfflineHooks({ keep, recall, wipe: wipeKeptPages });
