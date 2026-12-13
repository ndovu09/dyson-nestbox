// Notifications in this browser (1.13.0, Web Push): computers, Android browsers, and iPhones/iPads where
// Dyson Nestbox has been added to the Home Screen (iOS 16.4 or later). Inside the Android app, appnotify.js is
// used instead. The push message is empty; see server/webpush.js.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state, get, post, toast, inApp, featureOn } from './core.js';

const hasApi = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
const eligible = () => !inApp && state.me?.user && state.me.user.role !== 'pupil' && !state.me.demo;

function keyBytes(b64) {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
async function currentSub() {
  try { const reg = await navigator.serviceWorker.getRegistration(); return reg ? await reg.pushManager.getSubscription() : null; } catch { return null; }
}

async function turnOn() {
  const k = await get('/api/push/key');
  if (!k.available) throw new Error(t('Notifications are not available here.'));
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(t('Notifications are blocked for this site. Allow them in the browser’s settings, then try again.'));
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(k.publicKey) });
  await post('/api/push/subscribe', { endpoint: sub.endpoint });
  toast(t('Notifications are on for this browser.'));
}
async function turnOff() {
  const sub = await currentSub();
  if (sub) {
    await post('/api/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  toast(t('Notifications are off for this browser.'));
}

/** Called just before signing out: this browser stops getting this person's notifications. */
export async function pushSignedOut() {
  if (!hasApi()) return;
  const sub = await currentSub();
  if (!sub) return;
  await post('/api/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

/** The on/off switch for Settings (or how to get it on an iPhone). */
export function webPushCard() {
  if (!eligible()) return null;
  const title = h('h2', null, '🔔 ', t('Notifications in this browser'));
  const note = h('p', { class: 'small muted' }, t('Only “something new at your school” and how many – never names, pictures or messages. The message travels empty through the browser’s push service (Apple, Google, Mozilla or Microsoft); your device then asks the school’s server what to show.'));
  if (isIos() && !standalone()) {
    return h('div', { class: 'card stack' }, title,
      h('p', null, t('On an iPhone or iPad, notifications work once Dyson Nestbox is on your Home Screen:')),
      h('ol', null, h('li', null, t('Tap the Share button in Safari.')), h('li', null, t('Choose “Add to Home Screen”.')), h('li', null, t('Open Dyson Nestbox from the new icon and come back to Settings.'))),
      note);
  }
  if (!hasApi()) return null;
  const box = h('input', { type: 'checkbox', disabled: true });
  const card = h('div', { class: 'card stack' }, title, h('label', { class: 'check' }, box, ' ', t('Tell me when there is something new')), note);
  (async () => {
    const k = await get('/api/push/key').catch(() => ({ available: false }));
    if (!k.available) { card.remove(); return; }
    box.checked = !!(await currentSub()) && Notification.permission === 'granted';
    box.disabled = false;
  })();
  box.addEventListener('change', async () => {
    box.disabled = true;
    try { if (box.checked) await turnOn(); else await turnOff(); } catch (e) { box.checked = !box.checked; toast(e.message || String(e), 'error'); }
    box.disabled = false;
  });
  return card;
}
