// Reading and accessibility settings (1.0.0) and the pupils' screen-break reminder.
// Settings are saved with the person's account, so they follow a pupil from one shared
// tablet to the next. Before signing in, the choices made on this device are used.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state } from './core.js';
import { STYLES, styleFor, styleOf, cleanStyles } from './styles.js';

function localAccess() {
  try { return { font: localStorage.getItem('nb_dys') === '1' ? 'easy' : '', contrast: localStorage.getItem('nb_contrast') === '1' }; } catch { return {}; }
}
export const currentAccess = () => state.me?.user?.access || localAccess();

export function applyAccess(a = currentAccess()) {
  const b = document.body.classList;
  b.toggle('dys', a.font === 'easy' || a.font === 'dyslexic');
  b.toggle('dysfont', a.font === 'dyslexic'); // 1.10.0: OpenDyslexic (or Comic Relief if it is not installed)
  b.toggle('contrast', !!a.contrast);
  b.toggle('text-large', a.size === 'large');
  b.toggle('text-xl', a.size === 'xl');
  b.toggle('reduce-motion', a.motion === 'reduce');
  // 1.28.0: the style – the person's own choice if the school offers it, else the school's default for their side
  const style = currentStyle(a);
  for (const s of STYLES) b.toggle('style-' + s.id, s.id === style && s.id !== 'classic');
  // 1.12.0: dark colours for the staff and parent look – chosen, or following the device's setting.
  // Night is always dark; Clear is always light.
  b.toggle('dark', style === 'night' || (style !== 'clear' && (a.theme === 'dark' || (!a.theme && darkQuery?.matches))));
}
/** Which side of Dyson-Nestbox this is: children's or adults'. */
export const sideNow = () => (state.me?.user?.role === 'pupil' ? 'pupils' : 'adults');
export function currentStyle(a = currentAccess()) {
  if (previewStyle) return previewStyle;
  return styleOf(state.me?.school?.styles, sideNow(), a.style);
}
let previewStyle = null;
/** The admin page tries a style on this page only, without saving (null ends it). */
export function setPreviewStyle(id) { previewStyle = id; applyAccess(); }
/** The styles a person may choose on their side, with the school's default first. */
export function stylesOffered(side = sideNow()) {
  const s = cleanStyles(state.me?.school?.styles);
  return { def: s[side], list: ['classic', ...s.offer].filter((id) => styleFor(id, side)) };
}
export const styleName = (id) => ({ classic: t('Classic'), calm: t('Calm'), compact: t('Compact'), playful: t('Playful'), notebook: t('Notebook'), clear: t('Clear (high contrast)'), night: t('Night') }[id] || id);
export const styleAbout = (id) => ({
  classic: t('The look Dyson-Nestbox has always had.'), calm: t('Flat and quiet, with more space.'), compact: t('Smaller and denser, for desks and long lists.'),
  playful: t('Chunky and round, with a rounded font.'), notebook: t('Paper, ink and a serif for headings.'), clear: t('High contrast, thick borders and an easy-to-read font.'), night: t('Dark colours, for evenings and dim rooms.'),
}[id] || '');
const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
darkQuery?.addEventListener?.('change', () => applyAccess());

/** Form controls for the settings; calls onChange(newSettings) after every change. */
export function accessForm(initial = {}, onChange, { pupil = false } = {}) {
  const a = { ...initial };
  const sel = (key, options, label) => {
    const s = h('select', null, options.map(([v, l]) => h('option', { value: v, selected: (a[key] || '') === v }, l)));
    s.addEventListener('change', () => { a[key] = s.value; onChange({ ...a }); });
    return h('label', { class: 'field' }, h('span', null, label), s);
  };
  const box = (key, label) => {
    const c = h('input', { type: 'checkbox', checked: !!(key === 'motion' ? a.motion === 'reduce' : a[key]) });
    c.addEventListener('change', () => { a[key] = key === 'motion' ? (c.checked ? 'reduce' : '') : c.checked; onChange({ ...a }); });
    return h('label', { class: 'check' }, c, ' ', label);
  };
  // 1.28.0: a look of their own, if the school offers more than one
  const offered = stylesOffered(pupil ? 'pupils' : 'adults');
  const look = offered.list.length > 1 ? sel('style', [['', t('The school’s choice ({name})', { name: styleName(offered.def) })], ...offered.list.map((id) => [id, styleName(id)])], t('Style')) : null;
  return h('div', { class: 'stack small-gap access-form' },
    look,
    sel('font', [['', t('Normal')], ['easy', t('Easier to read (wider spacing, no italics)')], ['dyslexic', t('Dyslexia font (OpenDyslexic)')]], t('Letters')),
    sel('size', [['', t('Normal')], ['large', t('Large')], ['xl', t('Very large')]], t('Text size')),
    box('contrast', t('Higher contrast')),
    pupil ? null : sel('theme', [['', t('Same as this device')], ['light', t('Light')], ['dark', t('Dark')]], t('Colours')),
    box('motion', t('Less movement (no animations)')),
    pupil ? box('autoRead', t('Read task instructions aloud automatically')) : null);
}

// ---- Screen-break reminder for pupils --------------------------------------------------
// After the number of minutes the school chose (School settings), a calm full-screen message
// suggests a short break away from the screen. Nothing is recorded.
let timer = null;
let hiddenAt = null;
const since = () => Number(sessionStorage.getItem('nb_break_since')) || 0;
const resetSince = () => { try { sessionStorage.setItem('nb_break_since', String(Date.now())); } catch {} };
document.addEventListener('visibilitychange', () => {
  // Five minutes or more away from the screen counts as a break.
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 5 * 60000) resetSince();
});
export function startBreakReminder(minutes) {
  clearInterval(timer);
  timer = null;
  if (!minutes || state.me?.user?.role !== 'pupil') return;
  if (!since()) resetSince();
  timer = setInterval(() => {
    if (document.hidden || document.querySelector('.break-overlay') || state.me?.user?.role !== 'pupil') return;
    if (Date.now() - since() >= minutes * 60000) showBreak(resetSince);
  }, 15000);
}
export function stopBreakReminder() { clearInterval(timer); timer = null; try { sessionStorage.removeItem('nb_break_since'); } catch {} }

function showBreak(done) {
  let left = 60;
  const count = h('div', { class: 'break-count', 'aria-live': 'polite' }, String(left));
  const ok = h('button', { class: 'btn primary big', type: 'button', disabled: true }, t('Carry on'));
  const box = h('div', { class: 'break-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Time for a screen break') },
    h('div', { class: 'break-card stack center' },
      h('div', { class: 'big-emoji' }, '🌳'),
      h('h1', null, t('Time for a screen break')),
      h('p', { class: 'big-text' }, t('Stand up, stretch and look out of the window. Your work is saved.')),
      count, ok));
  document.body.append(box);
  const iv = setInterval(() => {
    left--;
    count.textContent = String(Math.max(0, left));
    if (left <= 0) { clearInterval(iv); ok.disabled = false; ok.focus(); count.textContent = '✓'; }
  }, 1000);
  ok.addEventListener('click', () => { clearInterval(iv); box.remove(); done(); });
}
