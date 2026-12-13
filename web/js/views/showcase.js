// "Show my nest" (1.0.0): a full-screen slideshow of the work a pupil is proudest of, for
// showing to family at parents' evenings or at home. Nothing is saved while it runs.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, state, go, fmtDate, query } from '../core.js';
import { mediaEl, howLink } from './common.js';

export async function showcase(main, params = {}) {
  const role = state.me.user.role;
  const pupilId = params.pupilId || query().pupil;
  const d = await get('/api/showcase' + (role === 'pupil' ? '' : `?pupilId=${encodeURIComponent(pupilId)}`));
  const back = role === 'pupil' ? '#/nest' : role === 'parent' ? `#/child/${d.pupil.id}` : `#/pupil/${d.pupil.id}?class=${query().class || ''}`;
  if (!d.posts.length) {
    return main.append(h('a', { class: 'btn ghost', href: back }, '← ', t('Back')),
      h('div', { class: 'empty big-text' }, t('There is no work to show yet.')));
  }
  let i = 0;
  const stage = h('div', { class: 'show-stage' });
  const counter = h('span', { class: 'show-count' });
  const prev = h('button', { class: 'show-nav', type: 'button', 'aria-label': t('Previous') }, '‹');
  const next = h('button', { class: 'show-nav', type: 'button', 'aria-label': t('Next') }, '›');
  const paint = () => {
    const p = d.posts[i];
    stage.replaceChildren(h('div', { class: 'show-slide' },
      h('div', { class: 'show-media' }, p.files.map(mediaEl)),
      p.body ? h('p', { class: 'show-text' }, p.body) : null,
      h('p', { class: 'show-meta' }, p.starred ? '⭐ ' : '', p.assignment ? p.assignment + ' · ' : '', fmtDate(p.createdAt))));
    counter.textContent = `${i + 1} / ${d.posts.length}`;
    prev.disabled = i === 0; next.disabled = i === d.posts.length - 1;
  };
  prev.addEventListener('click', () => { if (i > 0) { i--; paint(); } });
  next.addEventListener('click', () => { if (i < d.posts.length - 1) { i++; paint(); } });
  const keys = (e) => {
    if (!document.body.contains(stage)) return document.removeEventListener('keydown', keys);
    if (e.key === 'ArrowRight') next.click();
    if (e.key === 'ArrowLeft') prev.click();
  };
  document.addEventListener('keydown', keys);
  let startX = null;
  stage.addEventListener('pointerdown', (e) => { startX = e.clientX; });
  stage.addEventListener('pointerup', (e) => { if (startX !== null && Math.abs(e.clientX - startX) > 60) (e.clientX < startX ? next : prev).click(); startX = null; });
  const box = h('section', { class: 'showcase' },
    h('div', { class: 'row between wrap show-top' },
      h('a', { class: 'btn ghost', href: back }, '← ', t('Back')),
      h('h1', null, d.pupil.avatar, ' ', t('{name}’s nest', { name: d.pupil.firstName })),
      h('div', { class: 'row' }, counter, document.fullscreenEnabled ? h('button', { class: 'btn ghost', type: 'button', onclick: () => (document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen()).catch(() => {}) }, '⛶ ', t('Full screen')) : null)),
    d.starred ? null : h('p', { class: 'notice' }, t('Nothing is starred yet, so here is the newest work. Tap ☆ on work to choose what to show.')),
    h('div', { class: 'show-row' }, prev, stage, next),
    role === 'pupil' ? null : h('p', { class: 'small muted center' }, howLink('guides/teacher.md#proud-eggs-and-show-my-nest')));
  main.append(box);
  paint();
}
