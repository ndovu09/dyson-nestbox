// Notifications on this phone (1.4.0), only inside the Android app. Turning them on gives the app a key that can
// only ask the school's server "how many new things?" – see server/routes/appnews.js.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state, post, toast, busy, inApp } from './core.js';

const supported = () => {
  if (!inApp || !window.NestboxApp?.enableNotifications || !state.me?.user || state.me.user.role === 'pupil' || state.me.demo) return false;
  try { return window.NestboxApp.notificationsAvailable?.() !== false; } catch { return false; } // not on shared tablets
};
const ios = () => { try { return window.NestboxApp.platform?.() === 'ios'; } catch { return false; } }; // the iPhone app (1.13.0)
const enabled = () => { try { return !!window.NestboxApp.notificationsEnabled(); } catch { return false; } };

async function turnOn() {
  const r = await post('/api/app/news-token');
  window.NestboxApp.enableNotifications(r.token, r.since);
  toast(t('Notifications are on for this phone.'));
}
async function turnOff() {
  const token = window.NestboxApp.disableNotifications();
  if (token) await post('/api/app/news-token/delete', { token }).catch(() => {});
  toast(t('Notifications are off for this phone.'));
}

/** The on/off switch for Settings. */
export function notificationsCard() {
  if (!supported()) return null;
  const box = h('input', { type: 'checkbox', checked: enabled() });
  box.addEventListener('change', async () => {
    box.disabled = true;
    try { if (box.checked) await turnOn(); else await turnOff(); } catch (e) { box.checked = !box.checked; toast(e.message || String(e), 'error'); }
    box.disabled = false;
  });
  return h('div', { class: 'card stack' }, h('h2', null, '🔔 ', t('Notifications on this phone')),
    h('label', { class: 'check' }, box, ' ', t('Tell me when there is something new')),
    h('p', { class: 'small muted' }, ios()
      ? t('The app asks the school’s server from time to time – iOS decides when, usually every hour or so. The notification only says how many new things there are – never names, pictures or messages. No push service is used.')
      : t('The app asks the school’s server about every 30 minutes. The notification only says how many new things there are – never names, pictures or messages. No Google or other push service is used.')));
}

/** A one-time suggestion at the top of a parent's page. */
export function notificationsSuggestion() {
  if (!supported() || enabled()) return null;
  try { if (localStorage.getItem('nb_notify_asked')) return null; } catch { return null; }
  const done = () => { try { localStorage.setItem('nb_notify_asked', '1'); } catch {} card.remove(); };
  const on = h('button', { class: 'btn primary small', type: 'button' }, t('Turn on'));
  on.addEventListener('click', busy(on, async () => { await turnOn(); done(); }));
  const card = h('div', { class: 'card row wrap between notify-suggest' },
    h('span', null, '🔔 ', t('Get a notification on this phone when there is news from school?')),
    h('span', { class: 'row' }, on, h('button', { class: 'btn ghost small', type: 'button', onclick: done }, t('No thanks'))));
  return card;
}
