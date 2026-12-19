// Pip's guides (1.2.4): short walkthrough videos for pupils and for parents, in English, French,
// German and Luxembourgish, with the words written out below each video. The videos are served by
// this server (no video platform, nothing is tracked) and have no sound: Pip's words are on screen.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, state, query } from '../core.js';
import { lowData } from '../lowdata.js';

const VIDEO_LANGS = { en: 'English', fr: 'Français', de: 'Deutsch', lb: 'Lëtzebuergesch' };
let scripts = null;

/** A small link to one of Pip's guides, in the reader's language. */
export function guideLink(kind, { cls = 'btn ghost' } = {}) {
  return h('a', { class: cls, href: `#/guide/${kind}` }, h('img', { src: '/guides/pip.svg', alt: '', class: 'pip-icon', width: 22, height: 26 }), ' ',
    kind === 'parent' ? t('Pip’s guide for parents') : t('Pip’s guide for pupils'));
}

export async function guidePage(main, { kind }) {
  kind = kind === 'parent' ? 'parent' : 'pupil';
  const q = query();
  const lang = VIDEO_LANGS[q.lang] ? q.lang : VIDEO_LANGS[state.lang] ? state.lang : 'en';
  scripts ||= await get('/guides/guides.json');
  const s = scripts[kind][lang];
  const other = kind === 'pupil' ? 'parent' : 'pupil';
  const video = h('video', {
    class: 'guide-video', controls: true, preload: lowData() ? 'none' : 'metadata', playsinline: true, lang,
    poster: `/guides/${kind}-${lang}.jpg`, 'aria-label': `${s.title} (${VIDEO_LANGS[lang]})`,
  }, h('source', { src: `/guides/${kind}-${lang}.mp4`, type: 'video/mp4' }));
  main.append(
    h('div', { class: 'row between wrap' },
      h('h1', null, h('img', { src: '/guides/pip.svg', alt: '', class: 'pip-icon big', width: 44, height: 51 }), ' ',
        kind === 'parent' ? t('Pip’s guide for parents') : t('Pip’s guide for pupils')),
      h('a', { class: 'btn ghost', href: '#/' }, '← ', t('Back'))),
    h('nav', { class: 'row wrap', 'aria-label': t('Language of the video') },
      Object.entries(VIDEO_LANGS).map(([code, name]) => h('a', { class: 'chip' + (code === lang ? ' on' : ''), href: `#/guide/${kind}?lang=${code}`, hreflang: code, lang: code, 'aria-current': code === lang ? 'true' : null }, name))),
    h('div', { class: 'card stack guide-card' }, video,
      h('p', { class: 'small muted' }, t('The video has no sound: Pip’s words are on the screen, and written out below. It plays from this school’s server – no video website is used and nothing is tracked.'))),
    h('details', { class: 'card', open: kind === 'parent' },
      h('summary', null, t('Read what Pip says')),
      h('ol', { class: 'guide-script', lang }, s.scenes.map((sc) => h('li', null, h('strong', null, sc.title), h('br'), sc.text)))),
    h('p', null, guideLink(other)));
}
