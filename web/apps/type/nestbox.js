// Dyson-Nestbox connector for Dyson-Fereday Typing.
// Inside Dyson-Nestbox, a signed-in pupil's progress is loaded from and saved to their account on
// the school's own server (so it follows them between devices and appears for their teacher).
// Outside Dyson-Nestbox (for example at ndovu.org.uk/type/) this file does nothing.
// Needs script.js (for its globals) and /js/nestbox-bridge.js loaded first.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
(function () {
  "use strict";
  if (!window.Nestbox) return;

  // The progress items the game keeps (the same ones a progress code carries).
  const KEYS = ["df_stars", "df_achievements", "df_best_times", "df_history", "df_key_stats", "df_placement"];
  const HISTORY_KEEP = 300; // newest results kept on the server, to keep each save small

  const TEXT = {
    back: { en: "🐔 Back to Dyson-Nestbox", fr: "🐔 Retour à Dyson-Nestbox", de: "🐔 Zurück zu Dyson-Nestbox", lb: "🐔 Zréck op Dyson-Nestbox" },
    priv2: {
      en: "2. In Dyson-Nestbox, your scores are saved in your school's Dyson-Nestbox, on the school's own server, so your teacher can see them.",
      fr: "2. Dans Dyson-Nestbox, tes scores sont enregistrés dans le Dyson-Nestbox de ton école, sur le serveur de l'école, pour que ton enseignant puisse les voir.",
      de: "2. In Dyson-Nestbox werden deine Ergebnisse im Dyson-Nestbox deiner Schule gespeichert, auf dem eigenen Server der Schule, damit deine Lehrkraft sie sehen kann.",
      lb: "2. An Dyson-Nestbox ginn deng Resultater am Dyson-Nestbox vun denger Schoul gespäichert, um Server vun der Schoul, fir datt däin Enseignant se gesäit.",
    },
    parentDesc: {
      en: "Inside Dyson-Nestbox, progress is saved to the pupil's school account (stars, trophies, speed and accuracy) and deleted with the pupil's other Dyson-Nestbox data. Nothing is sent to anyone else.",
      fr: "Dans Dyson-Nestbox, la progression est enregistrée dans le compte scolaire de l'élève (étoiles, trophées, vitesse et précision) et supprimée avec ses autres données Dyson-Nestbox. Rien n'est envoyé à qui que ce soit d'autre.",
      de: "In Dyson-Nestbox wird der Fortschritt im Schulkonto des Kindes gespeichert (Sterne, Trophäen, Tempo und Genauigkeit) und mit seinen anderen Dyson-Nestbox-Daten gelöscht. Nichts wird an andere gesendet.",
      lb: "An Dyson-Nestbox gëtt de Fortschrëtt am Schoulkont vum Kand gespäichert (Stären, Trophäen, Vitess a Genauegkeet) a mat sengen aneren Dyson-Nestbox-Donnéeë geläscht. Näischt gëtt un anerer geschéckt.",
    },
  };

  const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const parse = (k, fallback) => { try { const v = JSON.parse(read(k)); return v == null ? fallback : v; } catch (e) { return fallback; } };

  function collect() {
    const st = {};
    KEYS.forEach((k) => {
      let v = read(k);
      if (v === null) return;
      if (k === "df_history") { try { v = JSON.stringify((JSON.parse(v) || []).slice(-HISTORY_KEEP)); } catch (e) { return; } }
      st[k] = v;
    });
    return st;
  }

  // Short summary for the teacher's Practice tab.
  function summary() {
    const stars = parse("df_stars", {});
    const done = Object.keys(stars).filter((k) => stars[k] > 0).map(Number);
    const hist = parse("df_history", []).filter((r) => r && typeof r === "object");
    const wpms = hist.map((r) => Number(r.wpm)).filter((v) => Number.isFinite(v));
    const last = hist[hist.length - 1];
    return {
      level: done.length ? Math.max(...done) + 1 : 0,
      stars: Object.values(stars).reduce((a, b) => a + (+b || 0), 0),
      wpm: wpms.length ? Math.max(...wpms) : 0,
      accuracy: last && Number.isFinite(Number(last.acc)) ? Number(last.acc) : 0,
      trophies: parse("df_achievements", []).length,
    };
  }

  Nestbox.connect("type").then(async (nb) => {
    if (!nb.pupil) return;

    // 1. This device now shows only this pupil's progress (never another pupil's on a shared tablet).
    const saved = (await nb.load()) || {};
    KEYS.forEach((k) => { try { if (typeof saved[k] === "string") localStorage.setItem(k, saved[k]); else localStorage.removeItem(k); } catch (e) {} });
    try { if (nb.lang && i18n[nb.lang]) localStorage.setItem("df_lang", nb.lang); } catch (e) {}

    // 2. Save whenever the game changes progress (including "Reset My Progress").
    const watch = (fn) => function (k) { const r = fn.apply(this, arguments); if (this === localStorage && KEYS.includes(k)) nb.saveSoon(collect(), summary()); return r; };
    Storage.prototype.setItem = watch(Storage.prototype.setItem);
    Storage.prototype.removeItem = watch(Storage.prototype.removeItem);
    window.addEventListener("pagehide", () => nb.save(collect(), summary()));

    // 3. Texts that are different inside Dyson-Nestbox, and a way back.
    for (const lang of Object.keys(i18n)) {
      i18n[lang].nbBack = TEXT.back[lang] || TEXT.back.en;
      i18n[lang].priv2 = TEXT.priv2[lang] || TEXT.priv2.en;
      i18n[lang].parentDesc = TEXT.parentDesc[lang] || TEXT.parentDesc.en;
    }
    function decorate() {
      const bar = document.getElementById("settings-bar");
      if (!bar || document.getElementById("nb-back")) return;
      // Progress codes are not needed: Dyson-Nestbox keeps progress with the pupil's account.
      bar.querySelectorAll('button[onclick="toggleSync()"]').forEach((b) => b.classList.add("hidden"));
      const back = document.createElement("button");
      back.id = "nb-back"; back.type = "button"; back.className = "btn-3d btn-orange";
      back.dataset.i18n = "nbBack";
      back.addEventListener("click", () => { nb.save(collect(), summary()).then(() => nb.finish()); });
      bar.prepend(back);
    }
    const start = () => {
      decorate();
      try { document.getElementById("lang-selector").value = getLang(); applyAll(); showMenu(); } catch (e) {}
    };
    if (document.readyState === "complete") start(); else window.addEventListener("load", () => setTimeout(start, 0));
  });
})();
