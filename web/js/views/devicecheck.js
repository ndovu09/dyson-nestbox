// "Check this device" (1.9.0): checks that this phone, tablet or browser – or the Android app – can do
// what Dyson-Nestbox needs: pop-up windows with a real height, the screen-height unit, drawing,
// recording, uploads, offline storage and the calendar. The Android emulator test opens this page inside
// the real app and reads window.__deviceCheck. Nothing is kept: the test upload is deleted by the
// nightly clean-up, and nothing is recorded.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, upload, state, modal, inApp, appCan, recentErrors, query } from '../core.js';

const ICON = { ok: '✅', warn: '⚠️', bad: '⛔', skip: '➖' };

async function runChecks({ mic }) {
  const out = [];
  const add = (key, status, detail = '') => out.push({ key, status, detail: String(detail) });
  // 1. Screen height (the 1.8.2 problem: "vh" was 0 inside the app)
  const vhVar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vh')) || 0;
  const probe = h('div', { class: 'vh-probe' });
  document.body.append(probe);
  const cssVh = probe.getBoundingClientRect().height; // height: 100vh in the stylesheet
  probe.remove();
  add('screen', innerHeight > 200 && vhVar > 2 ? 'ok' : 'bad', `innerHeight ${innerHeight}, --vh ${vhVar.toFixed(1)}px, 100vh = ${Math.round(cssVh)}px`);
  if (cssVh < 50) add('vh_unit', 'warn', t('This browser reports the screen height as {n} px; Dyson-Nestbox measures it itself.', { n: Math.round(cssVh) }));
  // 2. Pop-up windows
  const close = modal(t('Test window'), [h('p', null, t('This window opens and closes by itself.')), h('p', null, '🐔 🐣 🥚')]);
  await new Promise((r) => setTimeout(r, 400));
  const dlg = [...document.querySelectorAll('dialog.modal')].pop();
  const dh = dlg ? dlg.getBoundingClientRect().height : 0;
  close();
  add('popup', dh > 100 ? 'ok' : 'bad', `${Math.round(dh)} px`);
  // 3. Drawing (canvas → picture)
  const c = document.createElement('canvas'); c.width = 40; c.height = 40;
  const g = c.getContext('2d'); g.fillStyle = '#D7263D'; g.fillRect(0, 0, 40, 40);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  add('drawing', blob && blob.size > 50 ? 'ok' : 'bad', blob ? `${blob.size} bytes` : 'toBlob failed');
  // 4. Recording
  if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) add('recording', 'bad', 'MediaRecorder / getUserMedia missing');
  else if (!mic) add('recording', 'skip', t('Not tested (it would ask for the microphone).'));
  else {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(s);
      const chunks = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      await new Promise((r) => { rec.onstop = r; rec.start(); setTimeout(() => rec.stop(), 600); });
      s.getTracks().forEach((x) => x.stop());
      const size = chunks.reduce((n, x) => n + x.size, 0);
      add('recording', size > 0 ? 'ok' : 'warn', `${size} bytes, ${rec.mimeType || '?'}`);
    } catch (e) { add('recording', 'bad', e.name || e.message); }
  }
  // 5. Upload (signed in, not a pupil; a tiny drawing, cleaned up overnight)
  if (!state.me || state.me.user.role === 'pupil' || state.me.user.role === 'parent') add('upload', 'skip', t('Sign in as staff to test uploads.'));
  else {
    // 1.30.0: IT admins may only upload screenshots (an unsent one is removed after a day)
    try { const r = await upload(state.me.user.role === 'it' ? 'problem_shot' : 'post_drawing', blob, 'device-check.png'); add('upload', r?.id ? 'ok' : 'bad', r?.id ? 'ok' : 'no id'); } catch (e) { add('upload', 'bad', e.code || e.message); }
  }
  // 6. Calendar and news (the pages people open most)
  if (state.me && ['parent', 'teacher', 'admin', 'support', 'specialist'].includes(state.me.user.role)) {
    try { const r = await get('/api/events'); add('calendar', Array.isArray(r.events) ? 'ok' : 'bad', `${r.events.length} events`); } catch (e) { add('calendar', 'bad', e.code || e.message); }
  } else add('calendar', 'skip', t('Sign in to test the calendar.'));
  // 7. Offline: storage and the service worker
  let ls = false; try { localStorage.setItem('nb_check', '1'); localStorage.removeItem('nb_check'); ls = true; } catch {}
  add('storage', ls ? 'ok' : 'warn', ls ? 'localStorage' : t('Settings on this device are not remembered.'));
  const sw = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration().catch(() => null) : null;
  add('offline', sw ? 'ok' : 'warn', sw ? 'service worker' : t('Not available: Dyson-Nestbox will not open without internet.'));
  // 8. The Android app's own functions
  if (inApp) {
    // The iPhone app (1.13.0) uses the browser's own speech, so it has no 'speak'.
    const ios = appCan('platform') && window.NestboxApp.platform() === 'ios';
    const fns = ['appVersion', 'addToCalendar', 'printPage', ...(ios ? [] : ['speak']), 'openExternal'];
    const missing = fns.filter((f) => !appCan(f));
    add('app', missing.length ? 'warn' : 'ok', `app ${appCan('appVersion') ? window.NestboxApp.appVersion() : '?'}${missing.length ? ' – ' + t('missing: {list}', { list: missing.join(', ') }) : ''}`);
  }
  // 9. Errors on this page so far
  const errs = recentErrors();
  add('errors', errs.length ? 'warn' : 'ok', errs.join(' | ') || t('none'));
  return out;
}

const LABEL = () => ({
  screen: t('Screen height'), vh_unit: t('Screen-height unit'), popup: t('Pop-up windows'), drawing: t('Drawing'), recording: t('Voice recording'),
  upload: t('Uploading'), calendar: t('Calendar'), storage: t('Remembering settings'), offline: t('Opening without internet'), app: t('Android app'), errors: t('Errors'),
});

export async function deviceCheckPage(main) {
  window.__deviceCheck = { done: false };
  const mic = query().mic === '1';
  const list = h('div', { class: 'stack small-gap' }, h('p', null, '⏳ ', t('Checking…')));
  main.append(h('h1', null, '🩺 ', t('Check this device')),
    h('p', { class: 'small muted' }, t('Checks that this device can do what Dyson-Nestbox needs. Nothing is kept.')), list);
  const results = await runChecks({ mic });
  const ok = !results.some((r) => r.status === 'bad');
  window.__deviceCheck = { done: true, ok, results, version: state.me?.version || state.publicInfo?.version || '', userAgent: navigator.userAgent };
  const L = LABEL();
  list.replaceChildren(h('p', { class: 'notice' }, ok ? '✅ ' + t('This device is ready for Dyson-Nestbox.') : '⛔ ' + t('Something does not work on this device (marked ⛔). Use “Report a problem” to send these results to the school.')),
    ...results.map((r) => h('div', { class: 'row between wrap card check-row' }, h('strong', null, ICON[r.status], ' ', L[r.key] || r.key), h('span', { class: 'small muted' }, r.detail))),
    !mic ? h('a', { class: 'btn ghost', href: '#/device-check?mic=1&t=' + Date.now() }, '🎤 ', t('Also test the microphone')) : null);
}
