// SPDX-FileCopyrightText: 2026 James Dyson (Dyson-Fereday Education)
// SPDX-License-Identifier: EUPL-1.2
// Dyson-Fereday Typing - offline support. Scope: /type/ only.
// Only this app's caches (names starting "df-typing-") are ever deleted,
// so other apps on the same domain keep their offline files.
const CACHE_NAME = "df-typing-v6.1-nestbox1"; // Dyson-Nestbox build: logo replaced, connector added
const OLD_CACHES = ["ndovu-typing-v1"]; // previous version of this app
const ASSETS = [
  "./", "./index.html", "./dashboard.html", "./privacy.html", "./accessibility.html",
  "./style.css?v=6.1", "./i18n.js?v=6.1", "./passages.js?v=6.1", "./script.js?v=6.1",
  "./manifest.json", "./cemani.svg", "./how-to.html", "./video/poster.jpg", "./nestbox.js?v=6.1"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys
      .filter((k) => (k.startsWith("df-typing-") && k !== CACHE_NAME) || OLD_CACHES.includes(k))
      .map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Pages: network first (so updates arrive), cache when offline.
// Other files: cache first, then network.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE_NAME).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match(req).then((r) => r || caches.match("./index.html")))
    );
    return;
  }
  event.respondWith(caches.match(req).then((cached) => cached || fetch(req)));
});
