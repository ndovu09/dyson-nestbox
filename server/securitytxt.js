// /.well-known/security.txt (RFC 9116), 1.34.1. Where security researchers find whom to tell about a problem.
// SECURITY_CONTACT in /etc/dyson-nestbox.env is checked before it is published: only a mailto: with one plain
// address, or an https: link, is shown. Anything else (for example two settings pasted onto one line) falls back
// to security@<this server's domain> and is reported in Admin → Health, so a slip never silently breaks the
// reporting channel. Expires is fixed by the release date (publiccode.yml) plus 180 days: a server that has not
// been updated for half a year shows an expired file, which is the reminder RFC 9116 intends.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

// One plain address, checked without nested repetition (tests/regex-safety.test.js): local part, @, dotted labels.
const LOCAL = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}$/;
const LABEL = /^[A-Za-z0-9-]{1,63}$/;
function plainAddress(a) {
  const at = a.split('@');
  if (at.length !== 2 || !LOCAL.test(at[0])) return false;
  const labels = at[1].split('.');
  return labels.length >= 2 && labels.every((l) => LABEL.test(l) && !l.startsWith('-') && !l.endsWith('-'));
}

/** { contact, ok, given }: ok = false when a SECURITY_CONTACT was given but cannot be used. */
export function securityContact(raw, baseUrl) {
  const fallback = 'mailto:security@' + new URL(baseUrl).hostname;
  const given = String(raw ?? '').trim();
  if (!given) return { contact: fallback, ok: true, given: '' };
  if (/^mailto:/i.test(given) && plainAddress(given.slice(7)) && given.length <= 254) return { contact: given, ok: true, given };
  if (/^https:\/\//i.test(given)) {
    try { const u = new URL(given); if (u.protocol === 'https:' && !/\s/.test(given)) return { contact: u.href, ok: true, given }; } catch {}
  }
  return { contact: fallback, ok: false, given };
}

/** The file's text. releaseDate = 'YYYY-MM-DD' (cfg.releaseDate); without one, 180 days from now. */
export function securityTxt({ baseUrl, releaseDate }, raw, now = Date.now()) {
  const { contact } = securityContact(raw, baseUrl);
  const from = /^\d{4}-\d{2}-\d{2}$/.test(releaseDate || '') ? Date.parse(releaseDate + 'T00:00:00Z') : now;
  const expires = new Date(from + 180 * 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  return `Contact: ${contact}\nExpires: ${expires}\nPreferred-Languages: en, fr, de, lb\nPolicy: ${baseUrl}/docs/SECURITY.md\n`;
}
