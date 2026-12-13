// Read aloud with word highlighting (1.0.0). Uses the voices built into the device
// (speechSynthesis), so no text leaves the tablet. Each word lights up as it is spoken
// where the device reports word positions; otherwise the text is simply read.
// Many devices have no Luxembourgish voice: then the button says so, and the teacher's own
// recording (always offered first) is the way to hear the instructions.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state, LANGS } from './core.js';

const LOCALE = { en: 'en-GB', fr: 'fr-FR', de: 'de-DE', lb: 'lb-LU', pt: 'pt-PT', it: 'it-IT' };
const supported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let voicesReady = null;
function voices() {
  if (!supported()) return Promise.resolve([]);
  const now = speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  voicesReady ||= new Promise((res) => {
    const done = () => res(speechSynthesis.getVoices());
    speechSynthesis.addEventListener?.('voiceschanged', done, { once: true });
    setTimeout(done, 1200);
  });
  return voicesReady;
}
/** The best voice on this device for a language, or null. */
export async function voiceFor(lang) {
  const list = await voices();
  const want = (LOCALE[lang] || lang || 'en').toLowerCase();
  const base = want.slice(0, 2);
  return list.find((v) => v.lang.toLowerCase().replace('_', '-') === want && v.localService) || list.find((v) => v.lang.toLowerCase().replace('_', '-') === want)
    || list.find((v) => v.lang.toLowerCase().startsWith(base) && v.localService) || list.find((v) => v.lang.toLowerCase().startsWith(base)) || null;
}

let current = null;
export function stopSpeaking() {
  if (supported()) speechSynthesis.cancel();
  current?.onStop?.();
  current = null;
}

/**
 * Text shown word by word, with a button that reads it aloud and highlights each word.
 * @returns {{ el: HTMLElement, button: HTMLElement, read: () => Promise<boolean> }}
 */
export function readable(text, lang, { big = true, label } = {}) {
  const box = h('p', { class: (big ? 'big-text ' : '') + 'pre readable', lang });
  let offset = 0;
  const spans = [];
  for (const part of String(text).split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) box.append(part);
    else { const s = h('span', { class: 'rw' }, part); s.dataset.start = offset; s.dataset.end = offset + part.length; spans.push(s); box.append(s); }
    offset += part.length;
  }
  const clear = () => spans.forEach((s) => s.classList.remove('now'));
  const btn = h('button', { class: 'btn ghost read-btn', type: 'button' }, '🔊 ', label || t('Read it to me'));
  const note = h('span', { class: 'small muted read-note', 'aria-live': 'polite' });
  const reset = () => { btn.replaceChildren('🔊 ', label || t('Read it to me')); clear(); };
  async function read() {
    if (current?.btn === btn) { stopSpeaking(); return false; }
    stopSpeaking();
    if (!supported()) { note.textContent = t('This device cannot read aloud.'); return false; }
    const v = await voiceFor(lang);
    if (!v) { note.textContent = t('This device has no {language} voice. Ask your teacher to record the instructions.', { language: LANGS[lang] || lang }); return false; }
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; u.rate = lang === 'en' ? 0.9 : 0.85;
    u.onboundary = (e) => {
      if (e.name && e.name !== 'word') return;
      clear();
      const s = spans.find((x) => e.charIndex >= Number(x.dataset.start) && e.charIndex < Number(x.dataset.end)) || spans.find((x) => Number(x.dataset.start) >= e.charIndex);
      if (s) { s.classList.add('now'); if (s.scrollIntoView && !document.body.classList.contains('reduce-motion')) s.scrollIntoView({ block: 'nearest' }); }
    };
    u.onend = u.onerror = () => { if (current?.utterance === u) { current = null; reset(); } };
    current = { btn, utterance: u, onStop: reset };
    btn.replaceChildren('⏹ ', t('Stop'));
    note.textContent = '';
    speechSynthesis.speak(u);
    return true;
  }
  btn.addEventListener('click', () => read());
  return { el: box, button: h('span', { class: 'read-wrap' }, btn, ' ', note), read };
}

/** A small speaker button for a short text (quiz questions, answer choices). */
export function speakButton(text, lang = state.lang) {
  const r = readable(text, lang, { big: false, label: t('Listen') });
  r.button.querySelector('button').classList.add('small');
  return r.button;
}

/** Reads a text aloud without showing it (used for automatic reading). */
export async function speakNow(text, lang = state.lang) {
  if (!supported() || !text) return false;
  const v = await voiceFor(lang);
  if (!v) return false;
  stopSpeaking();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = v; u.lang = v.lang; u.rate = 0.9;
  speechSynthesis.speak(u);
  return true;
}
