// Captured on this phone (1.15.0): photos and recordings taken in the Android or iPhone app with no connection
// ("Capture now, add later"). The app uploads them when the connection is back; here the person chooses the
// child, adds a few words and puts them in the nest. Only names never leave the server: the phone keeps only the
// pictures and sounds until they are uploaded, then deletes them.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, state, toast, fieldError, busy, go, fmtDate, inApp, appCan, featureOn } from '../core.js';
import { withConsentCheck } from './consent.js';
import { isStaffRole } from './common.js';

let lastCount = 0;
const banner = h('a', { class: 'notice link-notice hidden', href: '#/captured' });

/** "3 photos captured on this phone are waiting" – at the top of every page while there are some. */
export function capturedBanner() { return banner; }
export async function refreshCaptured() {
  if (!state.me?.user || state.me.demo || !featureOn('capture')) { banner.classList.add('hidden'); return; }
  const n = (await get('/api/files/waiting').catch(() => ({ files: [] }))).files.length;
  lastCount = n;
  banner.replaceChildren('📷 ', t('{n} photos or recordings captured on this phone are waiting to be added to a nest.', { n }));
  banner.classList.toggle('hidden', !n || location.hash.startsWith('#/captured'));
}

// The app calls this after it has uploaded what was captured offline.
window.nestboxCaptured = (n) => { refreshCaptured().then(() => { if (lastCount) toast(t('{n} photos or recordings arrived from this phone.', { n: Number(n) || lastCount })); }); };

async function pupilsFor() {
  const me = state.me;
  if (me.user.role === 'pupil') return [];
  if (me.user.role === 'parent') return (me.children || []).filter((c) => c.status === 'active').map((c) => ({ id: c.id, name: c.name }));
  const out = [];
  for (const c of me.classes || []) {
    const d = await get(`/api/classes/${c.id}`).catch(() => ({ pupils: [] }));
    for (const p of d.pupils || []) if (!out.some((x) => x.id === p.id)) out.push({ id: p.id, name: `${p.name} (${c.name})` });
  }
  return out;
}

export async function capturedPage(main) {
  const { files } = await get('/api/files/waiting');
  banner.classList.add('hidden');
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '📷 ', t('Captured on this phone')),
    appCan('openCapture') ? h('button', { class: 'btn primary', type: 'button', onclick: () => window.NestboxApp.openCapture() }, '＋ ', t('Capture now, add later')) : null));
  main.append(h('p', { class: 'muted' }, t('Photos and recordings taken in the app without a connection arrive here. Choose who each one is for and add it to their nest. Anything not added is deleted after 7 days.')));
  if (!files.length) {
    main.append(h('div', { class: 'empty' }, t('Nothing is waiting.'), inApp ? null : h('p', { class: 'small muted' }, t('In the Android or iPhone app, choose “Capture now, add later” in the menu.'))));
    return;
  }
  const pupils = await pupilsFor();
  const role = state.me.user.role;
  for (const f of files) {
    const media = f.kind === 'photo' ? h('img', { src: f.url, alt: t('Captured photo'), class: 'captured-img', loading: 'lazy' })
      : f.kind === 'audio' ? h('audio', { src: f.url, controls: true, preload: 'none' })
        : h('video', { src: f.url, controls: true, preload: 'metadata', class: 'captured-img' });
    const who = role === 'pupil' ? null : h('select', { 'aria-label': t('Who is it for?') }, h('option', { value: '' }, t('Choose…')), pupils.map((p) => h('option', { value: p.id }, p.name)));
    const words = h('textarea', { rows: 2, maxlength: 2000, placeholder: t('A few words about it (optional)'), 'aria-label': t('A few words about it (optional)') });
    const add = h('button', { class: 'btn primary', type: 'button' }, '🥚 ', t('Add to the nest'));
    const del = h('button', { class: 'btn ghost danger-text', type: 'button' }, '🗑 ', t('Delete'));
    const card = h('div', { class: 'card stack small-gap captured-card' },
      h('p', { class: 'small muted' }, fmtDate(f.createdAt, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })),
      media, who ? h('label', { class: 'field' }, h('span', null, t('Who is it for?')), who) : null, words, h('div', { class: 'row wrap' }, add, del));
    add.addEventListener('click', busy(add, async () => {
      if (who && !who.value) { fieldError(who, t('Please choose who it is for.')); return; }
      const body = { kind: f.kind === 'photo' ? 'photo' : f.kind, body: words.value.trim(), fileIds: [f.id], pupilId: who ? Number(who.value) : undefined };
      const r = isStaffRole(role) ? await withConsentCheck((extra) => post('/api/posts', { ...body, ...extra })) : await post('/api/posts', body);
      if (!r) return;
      card.remove(); toast(t('Added to the nest.'));
      if (!main.querySelector('.captured-card')) go('/');
    }));
    del.addEventListener('click', busy(del, async () => { await api('DELETE', `/api/files/${f.id}`); card.remove(); }));
    main.append(card);
  }
}
