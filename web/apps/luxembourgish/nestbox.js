// Dyson-Nestbox connector for "Moien, Hong!".
// Inside Dyson-Nestbox, the app starts with the signed-in pupil's own profile (no nickname needed),
// loaded from their account on the school's own server, and saves it back as they play.
// Outside Dyson-Nestbox (for example at ndovu.org.uk/luxembourgish/) this file does nothing.
// The app waits for window.NestboxReady before it starts.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
(function () {
  "use strict";
  const KEY = "moienHong.v1";
  const ID = "nestbox";
  const LANGS = ["en", "fr", "de", "lb"];

  function summary(st) {
    const p = st && st.profiles && st.profiles[ID];
    if (!p) return {};
    const units = Object.values(p.units || {});
    return {
      units: units.filter((u) => u && u.done).length,
      words: Object.values(p.words || {}).filter((w) => w && w.b >= 3).length,
      feathers: p.feathers || 0,
      cards: (p.cards || []).length,
    };
  }

  window.NestboxReady = (async function () {
    if (!window.Nestbox) return;
    const nb = await Nestbox.connect("luxembourgish");
    if (!nb.pupil) return;

    // This pupil's saved state, or a fresh profile with their first name.
    let st = await nb.load();
    if (!st || typeof st !== "object" || !st.profiles || typeof st.profiles !== "object") st = {};
    const mine = st.profiles && st.profiles[ID];
    const fresh = { name: nb.name || "", hat: "none", feathers: 0, words: {}, units: {}, cards: [], created: Date.now() };
    st = {
      lang: LANGS.includes(st.lang) ? st.lang : LANGS.includes(nb.lang) ? nb.lang : "lb",
      // Only this pupil's profile is ever on the device, never other children's.
      profiles: { [ID]: mine && typeof mine === "object" ? Object.assign(fresh, mine) : fresh },
      cur: ID,
      teacher: false,
      seen: true,
    };
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
    window.__nbTexts = {
      privacy: [
        "In Dyson-Nestbox, your progress is saved in your school's Dyson-Nestbox, on the school's own server, so your teacher can see it. Recordings are never saved or uploaded.",
        "Dans Dyson-Nestbox, ta progression est enregistrée dans le Dyson-Nestbox de ton école, sur le serveur de l'école, pour que ton enseignant puisse la voir. Les enregistrements ne sont jamais sauvegardés ni envoyés.",
        "In Dyson-Nestbox wird dein Fortschritt im Dyson-Nestbox deiner Schule gespeichert, auf dem eigenen Server der Schule, damit deine Lehrkraft ihn sehen kann. Aufnahmen werden nie gespeichert oder hochgeladen.",
        "An Dyson-Nestbox gëtt däi Fortschrëtt am Dyson-Nestbox vun denger Schoul gespäichert, um Server vun der Schoul, fir datt däin Enseignant e gesäit. Opnamen ginn ni gespäichert oder eropgelueden.",
      ],
    };

    // Save whenever the app saves.
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      setItem.apply(this, arguments);
      if (this === localStorage && k === KEY) {
        try { const s = JSON.parse(v); nb.saveSoon(s, summary(s)); } catch (e) {}
      }
    };
    window.addEventListener("pagehide", () => {
      try { const s = JSON.parse(localStorage.getItem(KEY)); nb.save(s, summary(s)); } catch (e) {}
    });
  })().catch(() => {});
})();
