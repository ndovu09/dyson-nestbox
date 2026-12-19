// The outbox (1.4.0): work saved on this device while offline is sent as soon as the connection is back – when the
// page opens, when the device comes back online, when the app returns to the front, and every minute while some is
// waiting. Nothing is thrown away silently: work the server refuses stays here with the reason until the person
// deletes it. Each person only ever sees and sends their own saved work; it is deleted once sent, or after 14 days.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state, post, upload, toast, modal, confirmBox, errorText, fmtDate } from './core.js';
import { listDrafts, removeDraft, updateDraft } from './media.js';
import { laterCount, flushLater, setLaterListener } from './kept.js'; // 1.42.0: results of practice wait here too

const MAX_AGE = 14 * 86400000;
let sending = false;
let timer = null;
const banner = h('div', { class: 'notice outbox-banner hidden', role: 'status' });

async function mine() {
  const me = state.me?.user?.id;
  if (!me) return [];
  const all = await listDrafts().catch(() => []);
  for (const d of all) if (Date.now() - (d.savedAt || 0) > MAX_AGE) await removeDraft(d.id); // too old to matter now
  return all.filter((d) => d.userId === me && Date.now() - (d.savedAt || 0) <= MAX_AGE);
}

/** The "waiting to be sent" bar shown at the top of every page while something is saved. */
export function outboxBanner() { return banner; }

export async function refreshOutbox() {
  const list = await mine();
  const failed = list.filter((d) => d.error);
  const later = laterCount(); // 1.42.0: times tables, spelling and phonics results that could not be sent
  const waiting = list.length - failed.length + later;
  banner.replaceChildren();
  banner.classList.toggle('hidden', !list.length && !later);
  if (!list.length && !later) { clearInterval(timer); timer = null; return list; }
  if (waiting) {
    const send = h('button', { class: 'btn small', type: 'button', onclick: () => flushOutbox({ loud: true }) }, t('Send now'));
    banner.append(h('span', null, '📤 ', t('Work waiting to be sent: {n}', { n: waiting })), ' ', send);
  }
  if (failed.length) {
    banner.append(h('span', null, ' ⚠️ ', t('Could not be sent: {n}', { n: failed.length })), ' ',
      h('button', { class: 'btn small ghost', type: 'button', onclick: () => showFailed() }, t('See why')));
  }
  if (waiting && !timer) timer = setInterval(() => flushOutbox(), 60000);
  return list;
}

/** Sends everything this person saved. Returns how many were sent. */
export async function flushOutbox({ loud = false } = {}) {
  if (sending || !state.me?.user) return 0;
  if (!navigator.onLine) { if (loud) toast(t('Still offline. Your work is safe on this device.')); return 0; }
  sending = true;
  let sent = 0;
  try {
    for (const d of await mine()) {
      if (d.error && !loud) continue; // refused before: only retried when someone presses Send now
      try {
        const fileIds = [];
        for (const f of d.files || []) fileIds.push((await upload(f.purpose, f.blob, f.name, null, f.extra || {})).id);
        await post('/api/posts', { ...d.post, fileIds });
        await removeDraft(d.id);
        sent++;
      } catch (e) {
        if (e.code === 'offline' || !e.status || e.status >= 500) break; // try again later
        await updateDraft({ ...d, error: e.code || String(e.status), triedAt: Date.now() }); // keep it, with the reason
      }
    }
    sent += await flushLater();
  } finally {
    sending = false;
  }
  if (sent) toast(t('{n} saved piece(s) of work sent.', { n: sent }));
  await refreshOutbox();
  return sent;
}

async function showFailed() {
  const list = (await mine()).filter((d) => d.error);
  const close = modal(t('Could not be sent'), [
    h('p', null, t('The school did not accept this work. You can try again, or delete it from this device.')),
    h('ul', { class: 'stack' }, list.map((d) => {
      const del = h('button', { class: 'btn small danger', type: 'button' }, t('Delete'));
      del.addEventListener('click', async () => {
        if (!(await confirmBox(t('Delete this work from this device?'), { danger: true, ok: t('Delete') }))) return;
        await removeDraft(d.id); close(); refreshOutbox();
      });
      return h('li', null, h('strong', null, d.post?.body?.slice(0, 60) || t('Work without words')), ' · ', fmtDate(new Date(d.savedAt).toISOString()),
        h('br'), h('span', { class: 'small' }, errorText({ code: d.error })), ' ', del);
    })),
    h('button', { class: 'btn primary', type: 'button', onclick: () => { close(); flushOutbox({ loud: true }); } }, t('Try again')),
  ]);
}

/** Before signing out: send what we can, and say if anything has to stay on this device. */
export async function outboxBeforeSignOut() {
  await flushOutbox();
  const left = (await mine()).length + laterCount();
  if (!left) return true;
  const pupil = state.me?.user?.role === 'pupil';
  return confirmBox(pupil
    ? t('Some of your work has not been sent yet: {n}. It stays safe on this tablet and is sent the next time you sign in here. Finish anyway?', { n: left })
    : t('Work not sent yet: {n}. It stays on this device and is sent the next time you sign in here. Sign out anyway?', { n: left }),
  { ok: pupil ? t('Yes, finish') : t('Sign out') });
}

export function startOutbox() {
  setLaterListener(() => refreshOutbox());
  window.addEventListener('online', () => flushOutbox());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flushOutbox(); });
  window.nestboxFlushOutbox = () => flushOutbox(); // the Android app calls this when the network comes back
}
