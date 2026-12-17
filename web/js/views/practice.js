// Bundled practice apps (typing, Luxembourgish, …): pupils open them inside Dyson-Nestbox,
// teachers see each pupil's progress summary.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, state, go, fmtDate } from '../core.js';

export async function practiceApps() {
  if (!state.practiceApps) state.practiceApps = (await get('/api/practice/apps').catch(() => ({ apps: [] }))).apps;
  return state.practiceApps;
}
export const appName = (a) => a.name[state.lang] || a.name.en || a.id;

/** Removes what practice apps keep in this browser, so the next pupil on a shared tablet starts clean. */
export function clearPracticeStorage() {
  const prefixes = (state.practiceApps || []).flatMap((a) => a.storageKeys || []).filter(Boolean);
  if (!prefixes.length) return;
  try {
    for (const store of [localStorage, sessionStorage]) {
      for (let i = store.length - 1; i >= 0; i--) {
        const k = store.key(i);
        if (k && prefixes.some((p) => k.startsWith(p))) store.removeItem(k);
      }
    }
  } catch { /* storage not available */ }
}

let onMessage = null;
export async function appPage(main, { app }) {
  const apps = await practiceApps();
  const a = apps.find((x) => x.id === app);
  if (!a) return go('/');
  if (onMessage) window.removeEventListener('message', onMessage);
  onMessage = (e) => {
    if (e.origin !== location.origin || !e.data || e.data.nestbox !== 'finish') return;
    window.removeEventListener('message', onMessage);
    onMessage = null;
    go('/');
  };
  window.addEventListener('message', onMessage);
  main.classList.add('app-page');
  main.append(h('h1', { class: 'sr-only' }, appName(a)), // 1.35.2: the page has a heading for screen readers; the app fills the screen
    h('iframe', { class: 'practice-frame', src: a.url, title: appName(a), allow: 'autoplay; fullscreen; microphone' }));
}

export async function practiceTab(body, classId) {
  const apps = await practiceApps();
  if (!apps.length) return body.append(h('div', { class: 'empty' }, t('No practice apps are installed on this server.')));
  for (const a of apps) {
    const d = await get(`/api/practice/${a.id}/class/${classId}`);
    const keys = [...new Set([...Object.keys(a.summaryLabels || {}), ...d.pupils.flatMap((p) => Object.keys(p.summary || {}))])].slice(0, 8);
    const label = (k) => { const l = a.summaryLabels?.[k]; return typeof l === 'object' ? l[state.lang] || l.en || k : l || k; };
    body.append(h('div', { class: 'card stack' },
      h('div', { class: 'row wrap between' },
        h('h2', { class: 'row' }, a.iconUrl ? h('img', { src: a.iconUrl, alt: '', class: 'app-icon-sm' }) : a.icon, ' ', appName(a)),
        // 1.13.0: teachers can open an app themselves, for example the maths tools on the board.
        h('a', { class: 'btn small', href: `${a.url}?lang=${encodeURIComponent(state.lang)}`, target: '_blank', rel: 'noopener' }, t('Open on the board'))),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, h('th', null, t('Pupil')), keys.map((k) => h('th', null, label(k))), h('th', null, t('Last practised')))),
        h('tbody', null, d.pupils.map((p) => h('tr', null,
          h('td', null, p.avatar, ' ', p.name),
          keys.map((k) => h('td', null, p.summary && p.summary[k] !== undefined ? String(p.summary[k] === true ? '✓' : p.summary[k] === false ? '–' : p.summary[k]) : '–')),
          h('td', null, p.updatedAt ? fmtDate(p.updatedAt) : t('Not yet')))))))));
  }
}
