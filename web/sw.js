// Dyson-Nestbox service worker.
// Caches only the app itself (HTML, CSS, JS, icons, translations) so it opens offline.
// It never caches pupil data: /api, /files and /pack requests always go to the server.
// (1.42.0: what a person chooses to keep for reading offline is stored by the page itself, in web/js/kept.js,
// under its own names and rules; this worker only leaves those stores alone when the app updates.)
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
const VERSION = 'nestbox-v1.44.0';
const SHELL = ['/', '/index.html', '/css/app.css', '/css/styles.css', '/js/styles.js', '/js/app.js', '/js/core.js', '/js/qr.js', '/js/media.js', '/js/theme.js', '/js/icons.js', '/js/checks.js',
  '/js/country.js', '/js/views/roost.js', '/js/views/signinletter.js', '/js/views/risks.js', '/js/views/qrmaker.js', '/js/qrcontent.js', '/js/contentlangs.js', '/js/offline-rules.js', '/js/lowdata.js', '/js/kept.js', '/js/views/keptbooks.js', '/js/views/lessons.js', '/js/views/status.js', '/js/screenshot.js', '/js/views/public.js', '/js/views/common.js', '/js/views/pupil.js', '/js/views/teacher.js', '/js/views/parent.js', '/js/views/admin.js', '/js/views/spelling.js', '/js/views/times.js', '/js/views/markbook.js', '/js/views/library.js', '/js/views/export.js', '/js/views/updates.js', '/js/views/practice.js', '/js/nestbox-bridge.js',
  '/js/speak.js', '/js/access.js', '/js/annotate.js', '/js/views/reading.js', '/js/views/live.js', '/js/views/showcase.js', '/js/views/consent.js', '/js/views/guide.js', '/js/views/android.js', '/js/views/letter.js', '/js/views/toolkit.js', '/js/views/calendar.js', '/js/views/health.js', '/js/views/devicecheck.js', '/js/views/vocab.js', '/js/views/a11ycheck.js', '/js/letter-text.js', '/js/app-speech.js', '/js/outbox.js', '/js/appnotify.js', '/js/webpush.js', '/js/views/meet.js', '/js/views/captured.js', '/js/views/books.js', '/js/views/lending.js', '/js/views/kiosk.js', '/js/views/phonics.js', '/js/views/forms.js', '/js/views/cover.js', '/js/views/homereading.js', '/js/views/videos.js', '/js/views/rooms.js', '/js/views/clubs.js', '/js/views/plans.js', '/js/views/seating.js', '/js/views/training.js', '/js/translate.js', '/js/barcode.js', '/guides/guides.json', '/guides/pip.svg',
  '/i18n/fr.json', '/i18n/de.json', '/i18n/lb.json', '/i18n/pt.json', '/i18n/it.json', '/icons/logo.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // 1.42.0: pages and books a person chose to keep on this device (web/js/kept.js) survive an update of the app.
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && !k.startsWith('nestbox-kept-')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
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

// ---- Web Push (1.13.0) ---------------------------------------------------------------------------------------
// The push itself is empty. The worker asks the school's server what to show (a count and the school's name),
// so the push service never sees any content. See server/webpush.js.
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let msg = { title: 'Dyson-Nestbox', body: '', url: '/' };
    try {
      const sub = await self.registration.pushManager.getSubscription();
      if (sub) {
        const r = await fetch('/api/push/news', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json', 'X-Nestbox': '1' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        if (r.ok) msg = { ...msg, ...(await r.json()) };
      }
    } catch { /* offline: show the plain notification below */ }
    await self.registration.showNotification(msg.title, { body: msg.body || '🔔', icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: 'nestbox-news', data: { url: msg.url || '/' } });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = all.find((c) => new URL(c.url).origin === location.origin);
    if (open) { await open.focus(); return; }
    await self.clients.openWindow(url);
  })());
});
