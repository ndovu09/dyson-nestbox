// "Get the Android app": how families and staff install the official app, with automatic
// updates through Obtainium or as a plain download from the project's Codeberg releases.
// Not shown inside the app itself, and never to pupils.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state, go, inApp } from '../core.js';
import { publicInfo } from './public.js';

const CERT = 'D0:2E:D6:6A:22:D3:D5:F1:BE:40:DA:FA:C9:9F:67:EF:86:30:41:7C:64:90:DA:7B:3C:20:FF:9B:9A:16:C5:A4';

/** The links this server offers, or null when the page is switched off (ANDROID_APP_* empty). */
export function androidLinks() {
  if (inApp) return null;
  return (state.me ? state.me.androidApp : state.publicInfo?.androidApp) || null;
}

/** Buttons for the app stores this server lists (Google Play, F-Droid), in that order. */
export function storeButtons(links, { primary = true } = {}) {
  if (!links) return [];
  const btn = (href, label, cls) => h('a', { class: 'btn store-btn ' + cls, href, target: '_blank', rel: 'noopener noreferrer' }, label);
  return [
    links.playUrl ? btn(links.playUrl, '▶ ' + t('Get it on Google Play'), primary ? 'primary' : '') : null,
    links.fdroidUrl ? btn(links.fdroidUrl, '◆ ' + t('Get it on F-Droid'), '') : null,
  ].filter(Boolean);
}

/** A small card for the sign-in page and Settings: store buttons, and the page with every option. */
export function androidCard() {
  const links = androidLinks();
  if (!links || state.me?.user?.role === 'pupil') return null;
  return h('div', { class: 'card stack android-card' },
    h('h2', null, '📱 ', t('Android app')),
    h('p', null, t('Dyson Nestbox for Android phones and tablets: your school’s name and logo, phone notifications without Google, and work saved offline is sent later.')),
    h('div', { class: 'row wrap' }, storeButtons(links), h('a', { class: 'btn ghost', href: '#/android' }, t('More ways to install'))));
}

/** For the school admin overview: the links to give families, and the letter to parents. */
export function adminAppCard() {
  const links = androidLinks();
  if (!links) return null;
  const row = (label, url) => url ? h('li', null, h('strong', null, label), ' – ', h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', class: 'break' }, url)) : null;
  return h('div', { class: 'card stack android-card' },
    h('h2', null, '📱 ', t('Android app for families and staff')),
    h('p', null, t('Families can install the app from these places. The same links are on the sign-in page and in the letter to parents.')),
    h('div', { class: 'row wrap' }, storeButtons(links)),
    h('ul', { class: 'small' },
      row('Google Play', links.playUrl), row('F-Droid', links.fdroidUrl),
      row(t('Obtainium (automatic updates)'), links.obtainiumUrl ? location.origin + '/#/android' : ''),
      row(t('Download the app file'), links.downloadUrl)),
    h('div', { class: 'row wrap' }, h('a', { class: 'btn', href: '#/admin/letter' }, '✉ ', t('Letter to parents'))));
}

export async function androidPage(main) {
  if (inApp) return go('/');
  if (!state.me) await publicInfo();
  const links = androidLinks();
  main.append(h('h1', null, '📱 ', t('Dyson Nestbox for Android')));
  if (!links) {
    main.append(h('p', null, t('This school does not offer the Android app. You can keep using Dyson Nestbox in your web browser.')));
    return;
  }
  main.append(
    h('p', { class: 'lead' }, t('The app opens your school’s Dyson Nestbox with the school’s name and logo. It can tell you when there is something new, works with the camera and microphone, sends work saved offline as soon as there is a connection again, and can take photos and record sound with no connection at all.')),
    h('p', { class: 'small muted' }, t('For Android 8 or newer. On an iPhone or iPad, open this website in Safari and choose Share → Add to Home Screen.')),

    links.playUrl || links.fdroidUrl ? h('section', { class: 'card stack' },
      h('h2', null, t('From an app store')),
      h('p', null, t('Install Dyson Nestbox like any other app. Updates arrive automatically.')),
      h('div', { class: 'row wrap' }, storeButtons(links))) : null,

    links.obtainiumUrl ? h('section', { class: 'card stack' },
      h('h2', null, links.playUrl || links.fdroidUrl ? t('Without an app store, with automatic updates') : t('Recommended: with automatic updates')),
      h('p', null, t('Obtainium is a free, open-source app that installs apps straight from where their makers publish them and keeps them up to date. It does not need a Google account.')),
      h('ol', null,
        h('li', null, t('Tap the button below on your phone. If Obtainium is not installed yet, the page offers to get it first; then tap the button again.')),
        h('li', null, t('In Obtainium, tap Add, then Install. Allow Obtainium to install apps when Android asks.')),
        h('li', null, t('Obtainium checks for new versions by itself and only accepts updates signed by Dyson Nestbox.'))),
      h('div', { class: 'row wrap' }, h('a', { class: 'btn primary', href: links.obtainiumUrl, rel: 'noopener noreferrer' }, t('Get Dyson Nestbox with Obtainium')))) : null,

    links.downloadUrl ? h('section', { class: 'card stack' },
      h('h2', null, t('Or download the app file')),
      h('p', null, t('Open the newest “Android app” release and tap the file ending in .apk. Android asks you to allow your browser to install apps the first time. You will not get updates automatically: come back here from time to time.')),
      h('div', { class: 'row wrap' }, h('a', { class: 'btn', href: links.downloadUrl, target: '_blank', rel: 'noopener noreferrer' }, t('Download from Codeberg')))) : null,

    h('section', { class: 'card stack' },
      h('h2', null, t('After installing')),
      h('p', null, t('Open Dyson Nestbox and scan the QR code from the school’s letter, or type this address:'), ' ', h('strong', null, location.origin)),
      h('p', null, t('Then sign in as usual. The app takes on the school’s name, logo and colours.'))),

    h('details', { class: 'card' },
      h('summary', null, t('Privacy and checking the app')),
      h('div', { class: 'stack' },
        h('p', null, t('The app has no adverts, no analytics and no Google services. It only talks to your school’s server; Obtainium only contacts Codeberg to look for new versions.')),
        h('p', null, t('Official builds are signed with this certificate (SHA-256):')),
        h('p', null, h('code', { class: 'break' }, CERT)),
        h('ul', null,
          h('li', null, h('a', { href: '/docs/legal/android-app-privacy.md', target: '_blank', rel: 'noopener' }, t('Android app privacy policy'))),
          h('li', null, h('a', { href: '/docs/legal/delete-your-data.md', target: '_blank', rel: 'noopener' }, t('How to delete your account and data'))),
          h('li', null, h('a', { href: '/docs/legal/terms.md', target: '_blank', rel: 'noopener' }, t('Terms of use'))),
          h('li', null, h('a', { href: '/docs/developers/android-app.md', target: '_blank', rel: 'noopener' }, t('How the app works')))))));
}
