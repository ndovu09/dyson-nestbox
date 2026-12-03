// Dyson Nestbox service worker.
// Caches only the app itself (HTML, CSS, JS, icons, translations) so it opens offline.
// It never caches pupil data: /api, /files and /pack requests always go to the server.
// SPDX-License-Identifier: EUPL-1.2
const VERSION = 'nestbox-v1.12.0';
const SHELL = ['/', '/index.html', '/css/app.css', '/js/app.js', '/js/core.js', '/js/qr.js', '/js/media.js', '/js/theme.js', '/js/icons.js',
  '/js/views/public.js', '/js/views/common.js', '/js/views/pupil.js', '/js/views/teacher.js', '/js/views/parent.js', '/js/views/admin.js', '/js/views/spelling.js', '/js/views/times.js', '/js/views/markbook.js', '/js/views/library.js', '/js/views/export.js', '/js/views/updates.js', '/js/views/practice.js', '/js/nestbox-bridge.js',
  '/js/speak.js', '/js/access.js', '/js/annotate.js', '/js/views/reading.js', '/js/views/live.js', '/js/views/showcase.js', '/js/views/consent.js', '/js/views/guide.js', '/js/views/android.js', '/js/views/letter.js', '/js/views/toolkit.js', '/js/views/calendar.js', '/js/views/health.js', '/js/views/devicecheck.js', '/js/views/vocab.js', '/js/views/a11ycheck.js', '/js/letter-text.js', '/js/app-speech.js', '/js/outbox.js', '/js/appnotify.js', '/guides/guides.json', '/guides/pip.svg',
  '/i18n/fr.json', '/i18n/de.json', '/i18n/lb.json', '/i18n/pt.json', '/i18n/it.json', '/icons/logo.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (/^\/(api|files|pack|auth|\.well-known)\//.test(url.pathname)) return; // never cache personal data
  if (/\.(mp4|webm)$/.test(url.pathname)) return; // guide videos stream from the server (too big to cache)
  // Network first, so updates arrive at once; the cache is only a fallback when offline.
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('/index.html'))));
});
