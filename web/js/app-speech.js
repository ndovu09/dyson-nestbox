// Read-aloud inside the Android app (1.3.0). Android's WebView has no speechSynthesis, so the app offers its own
// device voices through window.NestboxApp, and this file makes them look like the browser's speech API.
// Nothing leaves the device: Android's text-to-speech runs on the tablet. Word highlighting is not available here.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

export function installAppSpeech() {
  const app = window.NestboxApp;
  if (!app?.speak || ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window)) return;
  const pending = new Map();
  let next = 1;
  // Asked each time: Android's voices may still be starting when the page opens.
  const voices = () => { try { return JSON.parse(app.voices() || '[]').map((v) => ({ name: v.name, lang: v.lang, localService: true, default: false, voiceURI: v.name })); } catch { return []; } };

  class Utterance extends EventTarget {
    constructor(text = '') { super(); this.text = text; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null; }
  }
  const fire = (u, type) => { const e = new Event(type); try { u.dispatchEvent(e); } catch {} try { u['on' + type]?.(e); } catch {} };

  // The app calls this when an utterance has finished (or was stopped).
  window.__nestboxSpeechDone = (id, error) => {
    const u = pending.get(id);
    if (!u) return;
    pending.delete(id);
    synth.speaking = pending.size > 0;
    fire(u, error ? 'error' : 'end');
  };

  const synth = {
    speaking: false, pending: false, paused: false,
    getVoices: () => voices(),
    speak(u) {
      const id = next++;
      pending.set(id, u);
      const lang = u.voice?.lang || u.lang || document.documentElement.lang || 'en';
      const ok = app.speak(String(u.text || ''), lang, Number(u.rate) || 1, id);
      if (!ok) { pending.delete(id); fire(u, 'error'); return; }
      synth.speaking = true;
      fire(u, 'start');
    },
    cancel() {
      app.stopSpeaking();
      for (const id of [...pending.keys()]) window.__nestboxSpeechDone(id, false);
    },
    pause() {}, resume() {},
    addEventListener() {}, removeEventListener() {},
  };
  window.speechSynthesis = synth;
  window.SpeechSynthesisUtterance = Utterance;
}
