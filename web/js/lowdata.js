// Low-data mode and the data counter (1.42.0). The choice is kept on this device only; the school sets the default.
// The counter adds up what this browser moved for Dyson-Nestbox (the browser's own figures), day by day, on this
// device only: nothing is sent anywhere. The rules themselves are in offline-rules.js.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state } from './core.js';
import { lowDataOn, addUsage, usageSums, dayKey, fmtBytes } from './offline-rules.js';

const CHOICE = 'nb_low_data';
const USED = 'nb_data_used';
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} };

/** 'on', 'off', or '' when this device follows the school. */
export const lowDataChoice = () => { const v = read(CHOICE); return v === 'on' || v === 'off' ? v : ''; };
export const setLowDataChoice = (v) => write(CHOICE, v === 'on' || v === 'off' ? v : null);
const schoolDefault = () => !!state.me?.school?.lowData;
const saverOn = () => { try { return !!navigator.connection?.saveData; } catch { return false; } };
export const lowData = () => lowDataOn({ device: lowDataChoice(), school: schoolDefault(), saveData: saverOn() });

// ---- The data counter -----------------------------------------------------------------------------------------------------
let waiting = 0;
const log = () => { try { return JSON.parse(read(USED) || '{}') || {}; } catch { return {}; } };
function flush() {
  if (!waiting) return;
  write(USED, JSON.stringify(addUsage(log(), dayKey(), waiting)));
  waiting = 0;
}
/** Bytes sent that the browser does not count by itself (photos, recordings and answers going to the school). */
export function countSent(bytes) { if (Number.isFinite(bytes) && bytes > 0) waiting += bytes; }
export function startUsage() {
  try {
    new PerformanceObserver((list) => { for (const e of list.getEntries()) waiting += e.transferSize || 0; })
      .observe({ type: 'resource', buffered: true });
    waiting += performance.getEntriesByType('navigation')[0]?.transferSize || 0;
  } catch { /* an old browser: the counter stays at what was sent */ }
  setInterval(flush, 10000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', flush);
}
export function usageNow() { flush(); return usageSums(log()); }
export const resetUsage = () => { waiting = 0; write(USED, null); };

/** "Show the picture" in place of a picture, in low-data mode. `make` builds the real element when it is asked for. */
export function tapToLoad(label, size, make) {
  const btn = h('button', { class: 'btn ghost small tap-media', type: 'button' }, label, size ? ` · ${fmtBytes(size, state.lang)}` : '');
  // The keyboard stays where the button was: the picture takes the focus (it is not a stop for the Tab key).
  btn.addEventListener('click', () => { const el = make(); el.setAttribute('tabindex', '-1'); btn.replaceWith(el); el.focus({ preventScroll: true }); });
  return btn;
}

/** The part of the Settings page about low data and the counter. */
export function lowDataCard(after) {
  const sel = h('select', { 'aria-label': t('Low-data mode') },
    [['', schoolDefault() || saverOn() ? t('As the school set it (on)') : t('As the school set it (off)')], ['on', t('On')], ['off', t('Off')]]
      .map(([v, label]) => h('option', { value: v, selected: v === lowDataChoice() }, label)));
  const used = h('p', { class: 'small' });
  const draw = () => {
    const u = usageNow();
    used.replaceChildren('📊 ', t('Data used on this device: about {today} today, {week} in the last 7 days, {month} in the last 30 days.',
      { today: fmtBytes(u.today, state.lang), week: fmtBytes(u.week, state.lang), month: fmtBytes(u.month, state.lang) }));
  };
  sel.addEventListener('change', () => { setLowDataChoice(sel.value); after?.(); });
  draw();
  return [
    h('label', { class: 'field' }, h('span', null, t('Low-data mode')), sel),
    h('p', { class: 'small muted' }, t('In low-data mode pictures and videos load only when you tap them, photos you send are made smaller, and pages do not refresh by themselves as often.')),
    used,
    h('p', { class: 'small muted' }, t('Counted by this browser for Dyson-Nestbox only, and kept on this device. Your phone company may count a little more.')),
  ];
}
