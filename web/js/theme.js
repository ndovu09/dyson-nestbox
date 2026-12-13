// School colour themes. Used by the browser (to apply a theme) and by the server
// (to check a theme before saving it), so both follow the same readability rules.
// Text colours are worked out automatically so every theme keeps WCAG AA contrast.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

export const DEFAULT_THEME = { primary: '#7E4828', background: '#FFF4DE', accent: '#E9BE4F' };

// Presets shown in School settings. Names are translated in the interface.
export const PRESETS = [
  { id: 'nestbox', name: 'Dyson-Nestbox (default)', ...DEFAULT_THEME },
  { id: 'ocean', name: 'Ocean', primary: '#1F5F8B', background: '#EEF6FB', accent: '#F2B134' },
  { id: 'forest', name: 'Forest', primary: '#2F6B3B', background: '#F1F7EC', accent: '#E3B23C' },
  { id: 'plum', name: 'Plum', primary: '#6B3A7A', background: '#F8F1FA', accent: '#F0A35E' },
  { id: 'slate', name: 'Slate', primary: '#37474F', background: '#F3F5F7', accent: '#7FD1D9' },
  { id: 'berry', name: 'Berry', primary: '#A3233A', background: '#FDF2F3', accent: '#F6C445' },
];

const INK = '#3B2414';
const MUTED = '#6E5644';
const WHITE = '#FFFFFF';
const DARK_TEXT = '#1A1A1A';

const HEX = /^#([0-9a-f]{6})$/i;

export function normHex(v) {
  if (typeof v !== 'string') return null;
  let s = v.trim();
  if (/^#[0-9a-f]{3}$/i.test(s)) s = '#' + s.slice(1).split('').map((c) => c + c).join('');
  return HEX.test(s) ? s.toUpperCase() : null;
}

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex([r, g, b]) {
  return '#' + [r, g, b].map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('').toUpperCase();
}
export function luminance(hex) {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** Mix colour a towards colour b by t (0..1). */
export function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
}
/** Darken (towards black) until it reaches the wanted contrast against bg. */
function darkenFor(color, bg, wanted) {
  let c = color;
  for (let i = 0; i < 20 && contrast(c, bg) < wanted; i++) c = mix(c, '#000000', 0.12);
  return c;
}
function lightenFor(color, text, wanted) {
  let c = color;
  for (let i = 0; i < 20 && contrast(c, text) < wanted; i++) c = mix(c, '#FFFFFF', 0.15);
  return c;
}

/**
 * Checks a theme. Returns { theme } with normalised colours, or { error } with a code.
 * The background must be light, because body text is dark.
 */
export function checkTheme(input) {
  if (!input || typeof input !== 'object') return { error: 'bad_colour' };
  const primary = normHex(input.primary);
  const background = normHex(input.background);
  const accent = normHex(input.accent);
  if (!primary || !background || !accent) return { error: 'bad_colour' };
  if (contrast(INK, background) < 7 || contrast(MUTED, background) < 4.5) return { error: 'background_too_dark' };
  return { theme: { primary, background, accent } };
}

export function isDefault(t) {
  return !t || (t.primary === DEFAULT_THEME.primary && t.background === DEFAULT_THEME.background && t.accent === DEFAULT_THEME.accent);
}

/** CSS custom properties for a (checked) theme. */
export function themeVars(t) {
  const { primary, background, accent } = t;
  const onPrimary = contrast(WHITE, primary) >= 4.5 ? WHITE : DARK_TEXT;
  // Hover goes darker for light text, lighter for dark text, so the label stays readable.
  const hover = onPrimary === WHITE ? darkenFor(mix(primary, '#000000', 0.2), onPrimary, 4.5) : lightenFor(mix(primary, '#FFFFFF', 0.2), onPrimary, 4.5);
  return {
    '--wood': primary,
    '--on-wood': onPrimary,
    '--wood-hover': hover,
    // Links and headings on the page background need 4.5:1.
    '--wood-dark': darkenFor(mix(primary, '#000000', 0.2), background, 4.5),
    '--wood-light': mix(primary, '#FFFFFF', 0.35),
    '--cream': background,
    '--cream-2': mix(background, primary, 0.1),
    '--line': mix(background, primary, 0.22),
    // The highlight carries dark text (for example the demo banner).
    '--straw': lightenFor(accent, INK, 4.5),
  };
}

/** Applies a theme to the page (browser only). Pass null for the default look. */
export function applyTheme(t) {
  const root = document.documentElement;
  const names = Object.keys(themeVars(DEFAULT_THEME));
  if (!t || isDefault(t)) {
    for (const n of names) root.style.removeProperty(n);
  } else {
    for (const [k, v] of Object.entries(themeVars(t))) root.style.setProperty(k, v);
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', (t && t.primary) || DEFAULT_THEME.primary);
}
