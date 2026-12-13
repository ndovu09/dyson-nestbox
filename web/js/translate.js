// "Translate" (1.24.0): a button under a message, a news item or a form. The text goes to this school's server, which
// asks the translation engine the school runs itself – never an outside service. The original stays one tap away,
// and a translation is always marked as a machine translation.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, state, errorText, featureOn, LANGS, UI_LANGS } from './core.js';

let langs = null;
/** The languages the school's engine offers ([] if there is none). Asked once per page load. */
export function translateLanguages() {
  if (!featureOn('translate') || state.me?.demo || !state.me?.user) return Promise.resolve([]);
  if (!langs) langs = get('/api/translate/languages').then((d) => (d.on ? d.langs : [])).catch(() => []);
  return langs;
}
const name = (l) => { if (UI_LANGS[l]) return UI_LANGS[l]; try { return new Intl.DisplayNames([state.lang || 'en'], { type: 'language' }).of(l) || l; } catch { return LANGS[l] || l; } };

/**
 * A small "Translate" button for a message, news item or form ({ kind, id }); the translation appears below it.
 * The server reads the text itself, so only what this person can already read is translated. Returns an element
 * (empty until the school's engine has answered that it is there, and nothing at all when it is not).
 */
export function translateButton(item, text = 'x') {
  const box = h('div', { class: 'tr-box' });
  if (!item?.id || !text || !String(text).trim() || !['parent', 'admin', 'teacher', 'support', 'specialist'].includes(state.me?.user?.role)) return box;
  translateLanguages().then((list) => {
    if (!list.length) return;
    const mine = state.lang === 'lb' ? null : list.includes(state.lang) ? state.lang : null;
    const out = h('div', { class: 'tr-out', hidden: true, lang: '' });
    const pick = h('select', { class: 'tr-pick', 'aria-label': t('Translate into') },
      list.map((l) => h('option', { value: l, selected: l === (mine || (list.includes('fr') ? 'fr' : list[0])) }, name(l))));
    const go = async () => {
      btn.disabled = true;
      try {
        const r = await post('/api/translate', { kind: item.kind, id: item.id, to: pick.value });
        out.lang = pick.value;
        out.replaceChildren(h('p', { class: 'pre' }, r.text), h('p', { class: 'small muted' }, '🌐 ', t('Machine translation by the school’s own translation service. It can contain mistakes – if something matters, ask.')));
        out.hidden = false; hide.hidden = false;
      } catch (e) { out.replaceChildren(h('p', { class: 'small error-text' }, errorText(e))); out.hidden = false; } finally { btn.disabled = false; }
    };
    const btn = h('button', { class: 'btn ghost small', type: 'button', onclick: go }, '🌐 ', t('Translate'));
    const hide = h('button', { class: 'btn ghost small', type: 'button', hidden: true, onclick: () => { out.hidden = true; hide.hidden = true; } }, t('Show the original only'));
    // In Luxembourgish (which most engines do not offer) the reader picks French, German or another language.
    box.append(h('div', { class: 'row wrap small-gap tr-tools' }, btn, mine && list.length < 2 ? null : pick, hide), out);
  });
  return box;
}
