// The sign-in letter for a parent without e-mail (1.39.0).
//
// A parent who has no e-mail address cannot be sent an invitation or a password link. The school office prints this
// letter instead: the parent's sign-in name, and a code (as a QR code and as 16 characters to type) that lets them
// choose their own password. The code is a secret that the server gives once, so the letter is kept in memory
// only: reload the page and it is gone, and the admin makes a new one from the parent's card.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state, go, UI_LANGS } from '../core.js';
import { adminNav } from './admin.js';
import { SIGNIN_LETTER, fill } from '../letter-text.js';
import { qrSvg } from '../qr.js';
import { longDate } from './letter.js';

let current = null;
/** Called from the Parents page with what the server returned: { kind, loginName, code, link, firstName, lang, validUntil }. */
export function openSignInLetter(letter) {
  current = letter;
  go('/admin/sign-in-letter');
}

/** "ABCDEFGHJKMNPQRS" → "ABCD-EFGH-JKMN-PQRS": four groups are easier to read and to type. */
export const groupCode = (code) => String(code || '').replace(/(.{4})(?=.)/g, '$1-');

export function signInLetterPage(main) {
  main.append(h('h1', { class: 'no-print' }, t('School admin')), h('div', { class: 'no-print' }, adminNav('people/parent')));
  if (!current) {
    main.append(h('div', { class: 'card stack' },
      h('h2', null, t('Sign-in letter')),
      h('p', null, t('The letter is no longer here: its code is shown once and is not kept on this device. Open the parent’s card and choose “Sign-in letter” to make a new one. The old code then stops working.')),
      h('a', { class: 'btn primary', href: '#/admin/people/parent' }, t('Back to parents'))));
    return;
  }
  const d = current;
  const school = state.me.school || {};
  const address = location.origin;
  const host = address.replace(/^https?:\/\//, '');
  let lang = SIGNIN_LETTER[d.lang] ? d.lang : 'en';
  const letter = h('article', { class: 'letter signin-letter' });
  const render = () => {
    const L = SIGNIN_LETTER[lang];
    const v = { name: d.firstName, school: school.name || 'Dyson-Nestbox', address: host, date: longDate(d.validUntil, lang) };
    const para = (text) => h('p', null, fill(text, v));
    letter.lang = lang;
    letter.replaceChildren(
      h('div', { class: 'letter-head' },
        h('div', { class: 'letter-school' }, h('div', null, h('strong', null, v.school), h('div', { class: 'small' }, host))),
        h('div', { class: 'letter-nestbox' }, h('img', { src: '/icons/logo.svg', alt: '', class: 'letter-logo' }), h('span', null, 'Dyson-Nestbox'))),
      h('p', { class: 'letter-date' }, longDate(new Date().toISOString().slice(0, 10), lang)),
      h('h2', { class: 'letter-title' }, L.title),
      para(L.dear),
      para(d.kind === 'reset' ? L.introReset : L.introInvite),
      h('section', null, h('h3', null, L.nameH), h('p', { class: 'signin-big' }, d.loginName), para(L.nameNote)),
      h('section', null, h('h3', null, L.stepsH),
        h('div', { class: 'letter-start' },
          h('ol', null, [L.step1, L.step2, L.step3].map((x) => h('li', null, fill(x, v)))),
          h('figure', { class: 'letter-qr' }, qrSvg(d.link, { size: 150, label: L.scan }), h('figcaption', null, L.scan)))),
      h('section', null, h('h3', null, L.codeH), h('p', { class: 'signin-big signin-code' }, groupCode(d.code)), para(L.valid)),
      para(L.safe),
      para(L.forgot),
      h('p', { class: 'letter-sign' }, L.regards, h('br'), v.school));
  };
  const sel = h('select', { class: 'letter-lang' }, Object.entries(UI_LANGS).map(([c, n]) => h('option', { value: c, selected: c === lang }, n)));
  sel.addEventListener('change', () => { lang = sel.value; render(); });
  const controls = h('div', { class: 'card stack no-print' },
    h('h2', null, '✉ ', t('Sign-in letter for {name}', { name: d.firstName })),
    h('p', null, t('Print this letter and give it to the parent in a closed envelope, or hand it over yourself. The code lets one person choose the password of this account, so treat the letter like a key.')),
    h('p', { class: 'small muted' }, t('The code is shown once. If you leave this page before printing, make a new letter from the parent’s card.')),
    h('div', { class: 'row wrap' },
      h('label', { class: 'field' }, h('span', null, t('Language')), sel),
      h('button', { class: 'btn primary', type: 'button', onclick: () => window.print() }, '🖨 ', t('Print or save as PDF')),
      h('a', { class: 'btn ghost', href: '#/admin/people/parent' }, t('Back to parents'))));
  render();
  main.append(controls, letter);
}
