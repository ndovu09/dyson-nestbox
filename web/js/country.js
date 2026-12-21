// The sentences that depend on the school's country (1.38.0).
//
// The server sends the school's profile (server/countries.js): the law, the authority and the telephone numbers.
// These helpers turn it into the sentences the pages show, so that a school in The Gambia is not told about the
// GDPR, the CNPD or 112. A missing profile names nothing.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { t, state } from './core.js';

const NOTHING = { code: 'XX', law: { name: '', gdpr: false }, authority: {}, emergency: '', police: '', helpline: null };
/** The profile of the school on this page: the one given, else the signed-in user's school. */
export const countryOf = (c) => c || state.me?.school?.country || NOTHING;

/** The names in the Country list (Admin → School settings). */
export const countryNames = () => ({
  LU: t('Luxembourg'), FR: t('France'), DE: t('Germany'), GB: t('United Kingdom'), GM: t('The Gambia'), XX: t('Another country'),
});

const lawName = (c) => (c.law.gdpr && c.law.name === 'GDPR' ? t('GDPR') : c.law.name);
const authorityName = (c) => (c.authority?.name ? (c.authority.site ? `${c.authority.name} (${c.authority.site})` : c.authority.name) : '');

/** "Your rights" on the page "What Dyson-Nestbox stores". */
export function rightsText(country) {
  const c = countryOf(country);
  const ask = c.law.gdpr ? t('You can ask the school for a copy of your data, to correct it or to delete it ({law} articles 15 to 21).', { law: lawName(c) })
    : c.law.name ? t('You can ask the school for a copy of your data, to correct it or to delete it ({law}).', { law: lawName(c) })
      : t('You can ask the school for a copy of your data, to correct it or to delete it.');
  const who = authorityName(c) ? t('You can also contact the data protection authority: {name}.', { name: authorityName(c) })
    : c.authority?.regional ? t('You can also contact the data protection authority of your federal state.')
      : t('You can also contact the data protection authority of your country.');
  return ask + ' ' + who;
}

/** Who to call when a child is in danger now, and the children's helpline where the profile has one. */
export function dangerText(country) {
  const c = countryOf(country);
  // 1.47.0: a country without one emergency number (The Gambia) gives police, ambulance and fire, and the reminder
  // that these numbers do not reach everywhere.
  const call = c.emergency ? t('If a child is in immediate danger, call {number}.', { number: c.emergency })
    : c.services ? t('If a child is in immediate danger, call the police on {police} or an ambulance on {ambulance} (fire: {fire}). These numbers do not work everywhere: the school can give you the number of the nearest police station and health centre.', c.services)
      : t('If a child is in immediate danger, call the emergency services.');
  return c.helpline ? call + ' ' + t('Children can also call {name}: {number}.', { name: c.helpline.name, number: c.helpline.number }) : call;
}

/** The authority as the letter to parents names it: " (CNPD, cnpd.public.lu)", or nothing. */
export function letterAuthority(country, regionalWords) {
  const c = countryOf(country);
  if (c.authority?.name) return ` (${[c.authority.name, c.authority.site].filter(Boolean).join(', ')})`;
  return c.authority?.regional ? ' ' + regionalWords : '';
}
