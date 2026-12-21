// The country a school is in (1.38.0).
//
// Dyson-Nestbox was written for schools in Luxembourg, and its pages named Luxembourg's and the EU's rules and
// telephone numbers as if they were everybody's: the GDPR, the CNPD, 112. A school in The Gambia answers to its own
// law and its own authority, and 112 is not the number to teach there. One setting per school (Admin → School
// settings → Country) now chooses a profile, and the privacy pages, the letter to parents and "Report a concern"
// take the law, the authority and the numbers from it.
//
// A profile holds facts, not sentences: the sentences are translated in the app (web/js/country.js) and in
// server/publicpages.js. Every fact has its source in docs/legal/countries.md. A school in a country that has no
// profile chooses "Another country": nothing is named that might be wrong.
//
// TO ADD A COUNTRY: add a profile here with a source for each fact in docs/legal/countries.md, its name in
// web/js/country.js and the translations, and a line in tests/countries.test.js. Do not guess a number.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

/** law.gdpr: the GDPR's article numbers apply (EU, and the UK GDPR keeps them). Another law is named
 *  without section numbers (they are in docs/legal/countries.md, with their source). authority: who people complain to. emergency: the number to call when a
 *  child is in danger now ('' where there is no single one: then services gives police, ambulance and fire, 1.47.0).
 *  police: the police's own number where it differs. helpline: free help for children.
 *  hotline: where illegal content met on the public internet is reported. parents: 'lu' adds Luxembourg's rule
 *  that parents decide together. accessibility: 'lu' = the statement follows Luxembourg's law of 28 May 2019. */
export const COUNTRIES = Object.freeze({
  LU: {
    law: { name: 'GDPR', gdpr: true },
    authority: { name: 'CNPD', site: 'cnpd.public.lu' },
    emergency: '112', police: '113',
    helpline: { name: 'Kanner-Jugendtelefon', number: '116 111' },
    hotline: { name: 'BEE SECURE Stopline', url: 'https://stopline.bee-secure.lu' },
    parents: 'lu', accessibility: 'lu',
  },
  FR: {
    law: { name: 'GDPR', gdpr: true },
    authority: { name: 'CNIL', site: 'cnil.fr' },
    emergency: '112', police: '17',
    helpline: { name: 'Allô enfance en danger', number: '119' },
    hotline: { name: 'Point de Contact', url: 'https://www.pointdecontact.net' },
  },
  DE: {
    law: { name: 'GDPR', gdpr: true },
    authority: { regional: true }, // one authority for each Land: the page says so instead of naming one
    emergency: '112', police: '110',
    helpline: { name: 'Nummer gegen Kummer', number: '116 111' },
    hotline: { name: 'jugendschutz.net', url: 'https://www.jugendschutz.net' },
  },
  GB: {
    law: { name: 'UK GDPR', gdpr: true },
    authority: { name: 'ICO', site: 'ico.org.uk' },
    emergency: '999', police: '101',
    helpline: { name: 'Childline', number: '0800 1111' },
    hotline: { name: 'Internet Watch Foundation', url: 'https://www.iwf.org.uk' },
  },
  GM: {
    law: { name: 'Personal Data Protection and Privacy Act of The Gambia', gdpr: false },
    authority: { name: 'Information Commission' },
    // 1.47.0 (weekly review of 21 December 2026): no single emergency number – police, ambulance and fire each have
    // their own, and they do not work everywhere, so the page gives all three and points to the nearest station.
    emergency: '', police: '117', services: { police: '117', ambulance: '116', fire: '118' },
    helpline: { name: 'Child Helpline Gambia', number: '199' },
    hotline: { name: 'INHOPE', url: 'https://www.inhope.org/what-we-do/how-to-report' },
  },
  XX: { // another country: nothing is named that might be wrong
    law: { name: '', gdpr: false },
    authority: {},
    emergency: '', police: '',
    helpline: null,
    hotline: { name: 'INHOPE', url: 'https://www.inhope.org/what-we-do/how-to-report' },
  },
});
export const COUNTRY_CODES = Object.freeze(Object.keys(COUNTRIES));
export const DEFAULT_COUNTRY = 'LU';

/** The code of a school's country: its own setting, else the server's COUNTRY setting, else Luxembourg. */
export const countryCode = (cfg, school) => (COUNTRY_CODES.includes(school?.country) ? school.country : COUNTRY_CODES.includes(cfg?.country) ? cfg.country : DEFAULT_COUNTRY);
/** The profile the pages use, with its code. */
export function countryOf(cfg, school) {
  const code = countryCode(cfg, school);
  return { code, ...COUNTRIES[code] };
}
