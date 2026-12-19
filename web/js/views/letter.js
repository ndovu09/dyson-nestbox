// Standard letter to parents (1.6.0): the school prints a letter, in any of the four languages, with
// its own logo and the Dyson-Nestbox logo, that explains – from the school's actual settings – where
// the data is stored, what is kept and for how long, who sees what, parents' choices and rights, and
// how to get started (website, Android app, QR code). Nothing is sent anywhere: it is printed.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, state, UI_LANGS as LANGS, featureOn } from '../core.js';
import { adminNav, needs2fa } from './admin.js';
import { LETTER, fill } from '../letter-text.js';
import { qrSvg } from '../qr.js';
import { letterAuthority } from '../country.js';

const STORE_KEY = 'nb_parent_letter';
const load = () => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { return {}; } };
const keep = (v) => { try { localStorage.setItem(STORE_KEY, JSON.stringify(v)); } catch { /* storage off: nothing to keep */ } };

export function longDate(iso, lang) {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
  // Many browsers have no Luxembourgish month names, so these are built in.
  if (lang === 'lb') return `${d.getDate()}. ${['Januar', 'Februar', 'Mäerz', 'Abrëll', 'Mee', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][d.getMonth()]} ${d.getFullYear()}`;
  for (const loc of [{ en: 'en-GB', fr: 'fr-LU', de: 'de-LU', lb: 'lb-LU', pt: 'pt-PT', it: 'it-IT' }[lang] || lang, 'en-GB']) {
    try { return d.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' }); } catch { /* try the next */ }
  }
  return iso;
}

export async function letterPage(main) {
  main.append(h('h1', { class: 'no-print' }, t('School admin')), adminNav('letter'));
  let d, pub;
  try { [d, pub] = await Promise.all([get('/api/admin/settings'), get('/api/public/stores')]); } catch (e) { return needs2fa(main, e); }
  const s = d.settings;
  const links = state.me.androidApp || {};
  const saved = load();
  const opts = {
    lang: saved.lang || s.defaultLang || 'en',
    date: new Date().toISOString().slice(0, 10),
    signer: saved.signer || '',
    hosting: saved.hosting || '',
    extra: saved.extra || '',
    app: saved.app !== false,
  };

  const letter = h('article', { class: 'letter', lang: opts.lang });
  const render = () => {
    const L = LETTER[opts.lang] || LETTER.en;
    const address = location.origin;
    const v = {
      school: s.name, address, operator: s.operator || s.name,
      hosting: opts.hosting.trim() ? fill(L.hostingIn, { hosting: opts.hosting.trim() }) : '',
      backup: pub.backupDays ?? 30, yearEnd: longDate(s.yearEnd, opts.lang), days: s.downloadDays ?? 30, msg: s.messageRetentionDays ?? 365,
      contact: s.contactEmail || L.rightsNoContact,
      authority: letterAuthority(null, L.rightsRegional), // 1.38.0: the authority of the school's country
    };
    const para = (txt) => h('p', null, fill(txt, v));
    const section = (title, ...body) => h('section', null, h('h3', null, title), ...body);
    const storeLines = [links.playUrl ? h('li', null, L.play) : null, links.fdroidUrl ? h('li', null, L.fdroid) : null].filter(Boolean);
    letter.lang = opts.lang;
    letter.replaceChildren(
      h('div', { class: 'letter-head' },
        h('div', { class: 'letter-school' },
          d.logoUrl ? h('img', { src: d.logoUrl, alt: '', class: 'letter-logo' }) : null,
          h('div', null, h('strong', null, s.name), h('div', { class: 'small' }, address.replace(/^https?:\/\//, '')))),
        h('div', { class: 'letter-nestbox' }, h('img', { src: '/icons/logo.svg', alt: '', class: 'letter-logo' }), h('span', null, 'Dyson-Nestbox'))),
      h('p', { class: 'letter-date' }, longDate(opts.date, opts.lang)),
      h('h2', { class: 'letter-title' }, L.title),
      h('p', null, L.dear),
      para(L.intro),
      section(L.whereH, para(L.where)),
      section(L.whatH, h('ul', null, L.what.map((x) => h('li', null, x))), para(L.never)),
      section(L.whoH, h('p', null, L.who, s.approvalDefault ? L.whoApproval : '', L.whoShare)),
      section(L.choicesH, para(L.choices), h('ol', null, [...L.q, ...(featureOn('yearbook') ? [L.qYearbook] : [])].map((x) => h('li', null, x))), para(L.choicesRule)),
      section(L.keptH, para(s.carryOver ? L.keptCarry : L.kept)),
      section(L.rightsH, para(L.rights)),
      section(L.startH,
        h('div', { class: 'letter-start' },
          h('div', null,
            para(L.start),
            opts.app ? [para(L.appIntro), h('ul', null, storeLines, h('li', null, fill(L.otherWays, v)))] : null,
            h('p', { class: 'small' }, L.iphone)),
          h('figure', { class: 'letter-qr' }, qrSvg(address + '/', { size: 120, label: L.scan }), h('figcaption', null, L.scan)))),
      opts.extra.trim() ? h('section', null, opts.extra.trim().split(/\n{2,}/).map((p) => h('p', null, p))) : null,
      para(L.full),
      L.kids ? para(L.kids) : null, // 1.20.0
      h('p', { class: 'letter-sign' }, L.regards, opts.signer.trim() ? opts.signer.trim().split('\n').flatMap((line) => [h('br'), line]) : [h('br'), s.name]));
  };

  const input = (key, el) => {
    const update = () => {
      opts[key] = el.type === 'checkbox' ? el.checked : el.value;
      keep({ lang: opts.lang, signer: opts.signer, hosting: opts.hosting, extra: opts.extra, app: opts.app });
      render();
    };
    el.addEventListener('input', update);
    el.addEventListener('change', update);
    return el;
  };
  const controls = h('div', { class: 'card stack no-print' },
    h('h2', null, '✉ ', t('Letter to parents')),
    h('p', null, t('A ready-made letter for families: where their data is stored, what is kept and for how long, who sees what, their choices and rights, and how to get started. It uses this school’s settings and logo; check it, add anything you need, then print it or save it as a PDF.')),
    h('div', { class: 'row wrap' },
      h('label', { class: 'field' }, h('span', null, t('Language')), input('lang', h('select', { class: 'letter-lang' }, Object.entries(LANGS).map(([c, n]) => h('option', { value: c, selected: c === opts.lang }, n))))),
      h('label', { class: 'field' }, h('span', null, t('Date')), input('date', h('input', { type: 'date', value: opts.date })))),
    h('label', { class: 'field' }, h('span', null, t('Signed by (name and role, one per line)')), input('signer', h('textarea', { rows: 2, placeholder: t('e.g. Anne Muller') + '\n' + t('Head teacher') }, opts.signer))),
    h('label', { class: 'field' }, h('span', null, t('Where the server is (optional)')), input('hosting', h('input', { value: opts.hosting, placeholder: t('e.g. Scaleway data centre, Paris, France') }))),
    h('label', { class: 'field' }, h('span', null, t('Anything else to add (optional)')), input('extra', h('textarea', { rows: 3 }, opts.extra))),
    h('label', { class: 'check' }, input('app', h('input', { type: 'checkbox', checked: opts.app })), ' ', t('Include the Android app')),
    !s.contactEmail ? h('p', { class: 'warn' }, t('No contact email for data questions is set, so the letter tells parents to contact the school office.'), ' ', h('a', { href: '#/admin/settings' }, t('School settings'))) : null,
    h('p', { class: 'small muted' }, t('Dates, deletion periods and the contact address come from School settings. Change them there and they change here.')),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', type: 'button', onclick: () => window.print() }, '🖨 ', t('Print or save as PDF'))));

  render();
  main.append(controls, letter);
}
