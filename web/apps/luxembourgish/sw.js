// SPDX-FileCopyrightText: 2026 James Dyson (Dyson-Fereday Education)
// SPDX-License-Identifier: EUPL-1.2
/* Moien, Hong! service worker.
   - The app itself (page, manifest, icons) is cached so it opens offline.
   - Fonts and the chicken logo are cached the first time they load.
   - lod.lu audio is NOT intercepted: it always streams from lod.lu (needs internet).
   - Nothing about the pupils is stored here; progress stays in the browser's localStorage. */
const VERSION = 'moien-hong-v1-nestbox1'; // Dyson-Nestbox build: no fonts or logo from other sites
const CORE = VERSION + '-core';
const RUNTIME = VERSION + '-runtime';
const CORE_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './nestbox.js?v=1'
];
const RUNTIME_HOSTS = [];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CORE).then(c => c.addAll(CORE_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Native-speaker audio: always straight from lod.lu (range requests for audio are left to the browser).
  if (url.hostname === 'lod.lu' || url.hostname.endsWith('.lod.lu')) return;

  // The app page: try the network first so updates arrive, fall back to the cached copy offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CORE).then(c => c.put('./index.html', copy)); }
          return res;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }

  // Our own files: cache first.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CORE).then(c => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  // Fonts and the logo: serve from cache, refresh in the background.
  if (RUNTIME_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.open(RUNTIME).then(cache => cache.match(req).then(hit => {
        const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      }))
    );
  }
});
