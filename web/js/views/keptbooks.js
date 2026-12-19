// Books kept on this device (1.42.0): a shelf and a reader that work without a connection and without signing in.
// Only books from public collections can be kept (the server says which: canKeep), so nothing here is personal.
// Nothing is saved from here: the page a reader reached is not recorded, and tapping a word only reads it aloud.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state, go, toast, confirmBox, fmtDate } from '../core.js';
import { keptBooks, keptBook, removeBook } from '../kept.js';
import { reader } from './books.js';
import { BOOK_DAYS } from '../offline-rules.js';

export async function keptShelf(main) {
  const back = state.me ? (state.me.user.role === 'pupil' ? '#/books' : '#/settings') : '#/';
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '📥 ', t('Books on this device')), h('a', { class: 'btn ghost', href: back }, '← ', t('Back'))),
    h('p', { class: 'muted' }, t('These books can be read without a connection. A book stays for {n} days; open it again while you are connected to keep it longer.', { n: BOOK_DAYS })));
  const list = await keptBooks();
  if (!list.length) return main.append(h('div', { class: 'empty big-text' }, t('No books are kept on this device yet. Open a book while you are connected and choose “Keep this book on this device”.')));
  main.append(h('ul', { class: 'plain stack kept-list' }, list.map((b) => {
    const del = h('button', { class: 'btn ghost small', type: 'button', 'aria-label': t('Remove “{title}” from this device', { title: b.title }) }, '🗑 ', t('Remove'));
    del.addEventListener('click', async () => {
      if (!(await confirmBox(t('Remove “{title}” from this device?', { title: b.title }), { ok: t('Remove') }))) return;
      await removeBook(b.id); toast(t('Removed from this device.')); go('/kept-books?t=' + Date.now());
    });
    return h('li', { class: 'card row between wrap' },
      h('a', { class: 'kept-book', href: `#/kept-books/${b.id}`, lang: b.lang }, h('strong', null, '📖 ', b.title), b.author ? h('span', { class: 'small muted' }, ' · ', b.author) : null),
      h('span', { class: 'row' }, h('span', { class: 'small muted' }, t('Kept on {date}', { date: fmtDate(new Date(b.at).toISOString()) })), del));
  })));
}

export async function keptReader(main, { id }) {
  const d = await keptBook(id);
  if (!d) return main.append(h('div', { class: 'empty' }, t('This book is not kept on this device any more.'), ' ', h('a', { href: '#/kept-books' }, t('Books on this device'))));
  reader(main, d, { back: '#/kept-books', save: false, kept: true });
}
