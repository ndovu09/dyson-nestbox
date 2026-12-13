// The looks a school can offer (1.28.0). Shared by the browser and the server.
// A style changes shapes, type, spacing and the header – never the school's colours, which come from the theme.
// "classic" is the look Dyson-Nestbox has always had; a school that chooses nothing keeps it everywhere.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

/** id, and who it is made for: adults (staff and families) and/or pupils. */
export const STYLES = [
  { id: 'classic', adults: true, pupils: true },
  { id: 'calm', adults: true, pupils: true },
  { id: 'compact', adults: true, pupils: false },
  { id: 'playful', adults: true, pupils: true },
  { id: 'notebook', adults: true, pupils: true },
  { id: 'clear', adults: true, pupils: true },
  { id: 'night', adults: true, pupils: false },
];
const IDS = new Set(STYLES.map((s) => s.id));
export const styleFor = (id, side) => STYLES.find((s) => s.id === id && s[side]) || null;
export const DEFAULT_STYLES = Object.freeze({ offer: [], adults: 'classic', pupils: 'classic' });

/**
 * A school's choice, cleaned: `offer` – the styles people may pick for themselves (besides the school's default);
 * `adults` and `pupils` – the default for each side (classic, or one the school offers to that side).
 */
export function cleanStyles(v) {
  let o = v;
  if (typeof v === 'string') { try { o = JSON.parse(v || '{}'); } catch { o = {}; } }
  o = o && typeof o === 'object' ? o : {};
  const offer = [...new Set((Array.isArray(o.offer) ? o.offer : []).filter((x) => IDS.has(x) && x !== 'classic'))];
  const side = (k) => (typeof o[k] === 'string' && styleFor(o[k], k) && (o[k] === 'classic' || offer.includes(o[k])) ? o[k] : 'classic');
  return { offer, adults: side('adults'), pupils: side('pupils') };
}

/** The style a person sees: their own choice if the school offers it to their side, else the school's default. */
export function styleOf(styles, side, own) {
  const s = cleanStyles(styles);
  if (own && (own === 'classic' || s.offer.includes(own)) && styleFor(own, side)) return own;
  return s[side];
}
