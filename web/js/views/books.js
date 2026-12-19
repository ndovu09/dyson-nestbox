// Reading books (1.19.0): the pupil's bookshelf and reader, the school's book library (the starter list of
// public-domain books, books that come with Dyson-Nestbox, and books staff make), the book editor with the
// word check, giving books to classes, and how far each pupil has read.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, go, toast, field, busy, modal, confirmBox, fmtDate, upload, uploadTo, query, state, errorText, featureOn, schoolLangs, langName } from '../core.js';
import { howLink } from './common.js';
import { speakButton, stopSpeaking } from '../speak.js';
import { keepBook, removeBook, isBookKept, keptBooks, keepAvailable } from '../kept.js';

const BOOK_LANGS = () => schoolLangs(); // 1.44.0: the school's content languages
const AGE_LABEL = () => ({ '5-6': t('Ages 5–6'), '7-8': t('Ages 7–8'), '9-10': t('Ages 9–10'), '': t('Any age') });
const STATUS = () => ({ draft: ['✏️', t('Draft')], importing: ['⏳', t('Bringing it in…')], review: ['🔎', t('To check')], published: ['✅', t('Pupils can read it')], failed: ['⚠️', t('Could not bring it in')] });
/** A button handler that shows it is busy and reports errors (like busy(), for buttons made inline). */
const act = (fn) => (e) => busy(e.currentTarget, fn)(e);
/** A thin progress bar; its width is set from script (the page's security rules forbid style attributes). */
function fill(pct) { const s = h('span'); s.style.width = `${Math.max(0, Math.min(100, Math.round(pct)))}%`; return s; }
const ROLE = () => ({ author: t('Text'), illustrator: t('Pictures'), translator: t('Translation') });

// ---- Text size: the same on the computer and in the app; kept on this device ---------------------------
const SIZES = [1, 1.2, 1.45, 1.75, 2.1, 2.5, 3];
const AGE_SIZE = { '5-6': 4, '7-8': 3, '9-10': 2 };
const savedSize = () => { try { const v = Number(localStorage.getItem('nb_reader_size')); return Number.isInteger(v) && v >= 0 && v < SIZES.length ? v : null; } catch { return null; } };
const saveSize = (v) => { try { localStorage.setItem('nb_reader_size', String(v)); } catch {} };

// Progress that could not be sent (no connection) is kept here and sent next time.
const pendingKey = 'nb_book_progress';
const pending = () => { try { return JSON.parse(localStorage.getItem(pendingKey) || '{}') || {}; } catch { return {}; } };
const setPending = (o) => { try { localStorage.setItem(pendingKey, JSON.stringify(o)); } catch {} };
async function flushPending() {
  const all = pending();
  for (const [id, page] of Object.entries(all)) {
    try { await api('PUT', `/api/bookshelf/${id}/progress`, { page }); delete all[id]; } catch (e) { if (e.status === 404) delete all[id]; }
  }
  setPending(all);
}

/** A page's text as paragraphs; "# " starts a heading; single line breaks are kept (poems, songs). */
function pageText(text, { mark = [] } = {}) {
  const re = mark.length ? new RegExp(`(?<!\\p{L})(${mark.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?!\\p{L})`, 'giu') : null;
  const withMarks = (s) => {
    if (!re) return s;
    const out = []; let last = 0;
    for (const m of s.matchAll(re)) { out.push(s.slice(last, m.index), h('mark', { class: 'word-flag' }, m[0])); last = m.index + m[0].length; }
    out.push(s.slice(last));
    return out;
  };
  return String(text || '').split(/\n{2,}/).filter((p) => p.trim()).map((p) => (p.startsWith('# ') ? h('h2', { class: 'reader-heading' }, withMarks(p.slice(2))) : h('p', null, withMarks(p))));
}

// ---- Pupils: my books ----------------------------------------------------------------------------
export async function pupilShelf(main) {
  flushPending();
  let books;
  try { ({ books } = await get('/api/bookshelf')); } catch (e) {
    if (e.code === 'offline' && (await keptBooks()).length) return go('/kept-books'); // 1.42.0
    throw e;
  }
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '📚 ', t('My books')), h('a', { class: 'btn', href: '#/words' }, '📝 ', t('My words'))));
  keptBooks().then((kept) => { if (kept.length) main.append(h('p', { class: 'center' }, h('a', { href: '#/kept-books' }, '📥 ', t('Books kept on this device: {n}.', { n: kept.length })))); });
  if (!books.length) return main.append(h('div', { class: 'empty big-text' }, t('No books yet. Your teacher will give you some.')));
  main.append(h('div', { class: 'shelf' }, books.map((b) => h('a', { class: 'shelf-book', href: `#/books/${b.id}` },
    h('div', { class: 'shelf-cover' }, b.cover ? h('img', { src: b.cover, alt: '', loading: 'lazy' }) : h('span', { class: 'shelf-cover-text' }, b.title)),
    h('strong', { class: 'shelf-title' }, b.title),
    h('span', { class: 'small muted' }, b.finished ? '✅ ' + t('Finished') : b.page ? '📖 ' + t('Page {n} of {m}', { n: b.page, m: b.pages }) : '✨ ' + t('New')),
    h('span', { class: 'shelf-bar', 'aria-hidden': 'true' }, fill(b.finished ? 100 : ((b.page || 0) / Math.max(1, b.pages)) * 100))))));
}

export async function pupilReader(main, { id }) {
  await flushPending();
  let d;
  try { d = await get(`/api/bookshelf/${id}`); } catch (e) {
    // 1.42.0: no connection, but this book is kept on the device
    if (e.code === 'offline' && (await isBookKept(id))) return go(`/kept-books/${Number(id)}`);
    throw e;
  }
  reader(main, d, { back: '#/books', save: true });
  if (d.book.canKeep && featureOn('offline_reading') && keepAvailable() && !state.me?.demo) main.append(keepRow(d));
}

/** 1.42.0: "Keep this book on this device" under the book – for books from public collections only. */
function keepRow(d) {
  const row = h('div', { class: 'row wrap center-row kept-row' });
  const draw = async () => {
    const kept = await isBookKept(d.book.id);
    const btn = h('button', { class: 'btn ghost small', type: 'button' }, kept ? '🗑 ' + t('Remove from this device') : '📥 ' + t('Keep this book on this device'));
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      if (kept) { await removeBook(d.book.id); toast(t('Removed from this device.')); return draw(); }
      const r = await keepBook(d, (n, m) => { btn.textContent = t('Keeping the pictures… {n} of {m}', { n, m }); });
      if (r.ok) toast(t('This book can now be read on this device without a connection, for 30 days.'));
      else toast(r.error === 'full' ? t('This device already keeps 12 books. Remove one first.') : t('The book could not be kept on this device.'), 'error');
      draw();
    });
    row.replaceChildren(btn, kept ? h('span', { class: 'small muted' }, ' ✅ ', t('Kept on this device')) : '');
  };
  draw();
  return row;
}

/** Staff read a book the way pupils will see it; nothing is saved. */
export async function staffReader(main, { id }) {
  const d = await get(`/api/books/${id}`);
  reader(main, { book: d.book, pages: d.pages.map((p) => ({ text: p.text, image: p.image, imageAlt: p.imageAlt })), page: Number(query().page) || 0 }, { back: `#/book-edit/${id}`, save: false });
}

/** The word under a tap or click, with the sentence it is in. */
function wordAt(x, y) {
  let node = null, offset = 0;
  if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) { node = p.offsetNode; offset = p.offset; } }
  else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); if (r) { node = r.startContainer; offset = r.startOffset; } }
  if (!node || node.nodeType !== 3) return null;
  const text = node.data;
  const inWord = (c) => !!c && /[\p{L}'’-]/u.test(c);
  let a = offset, b = offset;
  if (!inWord(text[a]) && inWord(text[a - 1])) a = b = offset - 1;
  while (a > 0 && inWord(text[a - 1])) a--;
  while (b < text.length && inWord(text[b])) b++;
  while (a < b && /['’-]/.test(text[a])) a++;
  while (b > a && /['’-]/.test(text[b - 1])) b--;
  const word = text.slice(a, b);
  if (!/\p{L}/u.test(word)) return null;
  const range = document.createRange();
  range.setStart(node, a); range.setEnd(node, b);
  const para = node.parentElement?.closest('p, h2')?.textContent || text;
  return { word, range, sentence: sentenceWith(para, word) };
}

/** The sentence of a text that contains a word (for the word list and the spelling games). */
function sentenceWith(text, word) {
  const parts = String(text).replace(/\s+/g, ' ').split(/(?<=[.!?…])\s+/);
  const w = String(word).trim().toLocaleLowerCase();
  return (parts.find((p) => p.toLocaleLowerCase().includes(w)) || '').slice(0, 300);
}

export function reader(main, d, { back, save, kept = false }) {
  const { book, pages } = d;
  let page = Math.max(0, Math.min(pages.length - 1, d.page || 0));
  let size = savedSize() ?? AGE_SIZE[book.age] ?? 3;
  let timer = null;
  const root = h('div', { class: 'reader', lang: book.lang });
  // 1.19.2: tap a word to hear it and keep it in "My words" (pupils) – or just hear it (staff preview)
  const known = new Set();
  if (save) get('/api/words').then((r) => r.words.filter((w) => w.lang === book.lang).forEach((w) => known.add(w.word.toLocaleLowerCase()))).catch(() => {});
  const panel = h('div', { class: 'word-panel', hidden: true, role: 'dialog', 'aria-label': t('A word') });
  const clearMark = () => { try { CSS.highlights?.delete('nb-word'); } catch {} };
  const closeWord = () => { panel.hidden = true; clearMark(); };
  const showWord = ({ word, sentence, range }) => {
    clearMark();
    try { if (range && window.Highlight && CSS.highlights) CSS.highlights.set('nb-word', new Highlight(range)); } catch {}
    const isKnown = () => known.has(word.toLocaleLowerCase());
    const add = h('button', { class: 'btn primary', type: 'button' });
    const label = () => add.replaceChildren(isKnown() ? '✓ ' + t('In my words') : '＋ ' + t('Add to my words'));
    label(); add.disabled = isKnown();
    add.addEventListener('click', act(async () => {
      const r = await post('/api/words', { word, sentence, bookId: book.id });
      known.add(r.word.word.toLocaleLowerCase()); known.add(word.toLocaleLowerCase());
      toast(r.spellingListId ? t('“{word}” is in your words and your spelling list.', { word: r.word.word }) : t('“{word}” is in your words.', { word: r.word.word }));
      closeWord();
    }));
    panel.replaceChildren(h('div', { class: 'row between' }, h('strong', { class: 'word-big', lang: book.lang }, word), h('button', { class: 'btn ghost', type: 'button', 'aria-label': t('Close'), onclick: closeWord }, '✕')),
      h('div', { class: 'row wrap' }, speakButton(word, book.lang), save ? add : null, save ? h('a', { class: 'btn ghost', href: '#/words' }, '📝 ', t('My words')) : null));
    panel.hidden = false;
  };
  const body = h('div', { class: 'reader-page', 'aria-live': 'polite' });
  const counter = h('span', { class: 'reader-count' });
  const bar = h('span', { class: 'reader-bar', 'aria-hidden': 'true' }, h('span'));
  const prev = h('button', { class: 'btn big reader-nav', type: 'button', 'aria-label': t('Previous page') }, '◀');
  const next = h('button', { class: 'btn primary big reader-nav', type: 'button', 'aria-label': t('Next page') }, '▶');
  const smaller = h('button', { class: 'btn ghost reader-size', type: 'button', 'aria-label': t('Smaller text') }, h('span', { class: 'small-a' }, 'A'), '−');
  const bigger = h('button', { class: 'btn ghost reader-size', type: 'button', 'aria-label': t('Bigger text') }, h('span', { class: 'big-a' }, 'A'), '+');
  const speakHolder = h('span', { class: 'reader-speak' });
  const applySize = () => {
    root.style.setProperty('--reader-size', SIZES[size] + 'rem');
    smaller.disabled = size === 0; bigger.disabled = size === SIZES.length - 1;
  };
  const sendProgress = () => {
    if (!save) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try { await api('PUT', `/api/bookshelf/${book.id}/progress`, { page }); const all = pending(); delete all[book.id]; setPending(all); }
      catch { const all = pending(); all[book.id] = page; setPending(all); }
    }, 500);
  };
  const draw = () => {
    stopSpeaking();
    closeWord();
    const p = pages[page] || { text: '' };
    const last = page === pages.length - 1;
    body.replaceChildren(
      p.image ? h('figure', { class: 'reader-figure' }, h('img', { src: p.image, alt: p.imageAlt || '', class: 'reader-img' })) : null,
      h('div', { class: 'reader-text' }, pageText(p.text)),
      last ? h('div', { class: 'reader-end' }, h('p', { class: 'big-text' }, '🎉 ', t('The end! Well done.')),
        book.credits ? h('p', { class: 'small muted' }, book.credits) : null,
        h('a', { class: 'btn primary', href: back }, save ? t('Back to my books') : t('Back'))) : null);
    counter.textContent = t('Page {n} of {m}', { n: page + 1, m: pages.length });
    bar.firstChild.style.width = `${Math.round(((page + 1) / pages.length) * 100)}%`;
    prev.disabled = page === 0; next.disabled = last;
    speakHolder.replaceChildren(p.text ? speakButton(p.text.replace(/^# /gm, ''), book.lang) : '');
    // Back to the top of the page, below the app's own header
    const top = root.getBoundingClientRect().top + window.scrollY - 90;
    if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top) });
    body.classList.toggle('has-image', !!p.image);
    sendProgress();
  };
  body.addEventListener('click', (e) => {
    if (!e.target.closest?.('.reader-text') || window.getSelection?.().toString().trim()) return;
    const hit = wordAt(e.clientX, e.clientY);
    if (hit) showWord(hit);
  });
  const addTyped = () => {
    const input = h('input', { maxlength: 40, lang: book.lang, autocomplete: 'off' });
    const ok = h('button', { class: 'btn primary', type: 'button' }, t('Add to my words'));
    const close = modal(t('Add a word'), [field(t('The word from this page'), input), ok]);
    ok.addEventListener('click', busy(ok, async () => {
      const text = pages[page]?.text || '';
      const r = await post('/api/words', { word: input.value, sentence: sentenceWith(text, input.value), bookId: book.id });
      known.add(r.word.word.toLocaleLowerCase());
      close(); toast(t('“{word}” is in your words.', { word: r.word.word }));
    }));
    setTimeout(() => input.focus(), 50);
  };
  const turn = (n) => { const to = Math.max(0, Math.min(pages.length - 1, page + n)); if (to !== page) { page = to; draw(); } };
  prev.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  smaller.addEventListener('click', () => { size = Math.max(0, size - 1); saveSize(size); applySize(); });
  bigger.addEventListener('click', () => { size = Math.min(SIZES.length - 1, size + 1); saveSize(size); applySize(); });
  // Swipe on phones and tablets, arrow keys on a computer
  let x0 = null, y0 = null;
  body.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  body.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
  }, { passive: true });
  const onKey = (e) => {
    if (!document.body.contains(root)) { document.removeEventListener('keydown', onKey); return; }
    if (e.target.closest?.('input, textarea, select')) return;
    if (['ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); turn(1); }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); turn(-1); }
  };
  document.addEventListener('keydown', onKey);
  const leave = () => { if (save && timer) { clearTimeout(timer); api('PUT', `/api/bookshelf/${book.id}/progress`, { page }).catch(() => { const all = pending(); all[book.id] = page; setPending(all); }); } };
  window.addEventListener('hashchange', leave, { once: true });
  root.append(
    h('div', { class: 'reader-top' }, h('a', { class: 'btn ghost', href: back }, '← ', save ? t('My books') : t('Back')),
      h('div', { class: 'reader-title' }, h('strong', null, book.title), book.author ? h('span', { class: 'small muted' }, book.author) : null),
      h('div', { class: 'row reader-tools', role: 'group', 'aria-label': t('Text size') }, smaller, bigger, speakHolder,
        save ? h('button', { class: 'btn ghost', type: 'button', title: t('Add a word'), 'aria-label': t('Add a word'), onclick: addTyped }, '📝') : null)),
    h('p', { class: 'small muted reader-tip' }, '👆 ', save ? t('Tap a word you don’t know to hear it and keep it in your words.') : t('Tap a word you don’t know to hear it.')),
    kept ? h('p', { class: 'notice small' }, '📥 ', t('You are reading the copy kept on this device. The page you reach is not saved.'))
      : !save ? h('p', { class: 'notice small' }, '👀 ', t('This is how pupils see the book. Nothing is saved.')) : null,
    body,
    panel,
    h('div', { class: 'reader-foot' }, prev, h('div', { class: 'reader-where' }, counter, bar), next));
  main.append(root);
  applySize();
  if (!pages.length) body.append(h('div', { class: 'empty' }, t('This book has no pages yet.')));
  else draw();
}

// ---- Staff: the book library -----------------------------------------------------------------------
const peopleLine = (people) => people.map((p) => `${ROLE()[p.role] || p.role}: ${p.name} (†${p.died})`).join(' · ');
const NOTE = () => ({
  pictures_protected: t('Text only: the pictures in this edition are still protected.'),
  pictures_unknown: t('Text only: the illustrator is not named, so the pictures are left out.'),
  dropped_dated: t('Some parts with outdated ideas about people are left out.'),
  dropped_frightening: t('Some frightening or unsuitable stories are left out.'),
  long: t('A long book – good for reading over several weeks.'),
  songs: t('Songs with music.'),
});

export async function libraryPage(main) {
  const tab = ['starter', 'african'].includes(query().tab) ? query().tab : 'ours';
  const classId = query().class || '';
  const [{ books }, cat] = await Promise.all([get('/api/books'), tab === 'starter' ? get('/api/books/catalogue') : tab === 'african' ? get(`/api/books/african?lang=${encodeURIComponent(query().lang || '')}`) : Promise.resolve(null)]);
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '📚 ', t('Books')),
    h('div', { class: 'row wrap' }, howLink('guides/teacher.md#reading-books-books'), h('button', { class: 'btn primary', type: 'button', onclick: newBookDialog }, '＋ ', t('Make a book')))),
  h('div', { class: 'tabs', role: 'tablist' },
    h('a', { class: 'tab' + (tab === 'ours' ? ' on' : ''), role: 'tab', 'aria-selected': String(tab === 'ours'), href: `#/books-library?class=${classId}` }, t('Our books'), ' ', h('span', { class: 'badge' }, String(books.length))),
    h('a', { class: 'tab' + (tab === 'starter' ? ' on' : ''), role: 'tab', 'aria-selected': String(tab === 'starter'), href: `#/books-library?tab=starter&class=${classId}` }, t('Starter list')),
    h('a', { class: 'tab' + (tab === 'african' ? ' on' : ''), role: 'tab', 'aria-selected': String(tab === 'african'), href: `#/books-library?tab=african&class=${classId}` }, '🌍 ', t('African Storybook'))));
  if (tab === 'ours') ourBooks(main, books, classId);
  else if (tab === 'african') africanList(main, cat, classId);
  else starterList(main, cat, classId);
  // While a book is being brought in, look again every few seconds.
  if (books.some((b) => b.status === 'importing')) {
    const here = location.hash;
    setTimeout(() => { if (location.hash === here) go(`/books-library?${new URLSearchParams({ tab, class: classId, t: Date.now() })}`); }, 4000);
  }
}

function filters(onChange, { withStatus } = {}) {
  const lang = h('select', { 'aria-label': t('Language') }, h('option', { value: '' }, t('All languages')), Object.entries(schoolLangs()).map(([k, v]) => h('option', { value: k }, v)));
  const age = h('select', { 'aria-label': t('Age') }, h('option', { value: '' }, t('All ages')), ['5-6', '7-8', '9-10'].map((k) => h('option', { value: k }, AGE_LABEL()[k])));
  const status = withStatus ? h('select', { 'aria-label': t('Status') }, h('option', { value: '' }, t('All')), Object.entries(STATUS()).map(([k, [i, v]]) => h('option', { value: k }, `${i} ${v}`))) : null;
  const q = h('input', { type: 'search', placeholder: t('Search'), 'aria-label': t('Search') });
  const get = () => ({ lang: lang.value, age: age.value, status: status?.value || '', q: q.value.trim().toLowerCase() });
  for (const el of [lang, age, status, q].filter(Boolean)) el.addEventListener('input', () => onChange(get()));
  return { el: h('div', { class: 'row wrap filters' }, q, lang, age, status), get };
}

function ourBooks(main, books, classId) {
  const list = h('div', { class: 'book-grid' });
  const f = filters((v) => draw(v), { withStatus: true });
  const draw = (v) => list.replaceChildren(...books.filter((b) => (!v.lang || b.lang === v.lang) && (!v.age || b.age === v.age) && (!v.status || b.status === v.status)
    && (!v.q || `${b.title} ${b.author}`.toLowerCase().includes(v.q))).map((b) => bookCard(b, classId)));
  main.append(f.el, list);
  if (!books.length) main.append(h('div', { class: 'empty' }, t('No books yet. Make one, or bring some in from the starter list.')));
  draw(f.get());
}

function bookCard(b, classId) {
  const [icon, label] = STATUS()[b.status] || ['', b.status];
  return h('div', { class: 'card book-card' },
    h('a', { class: 'book-thumb', href: `#/book-edit/${b.id}`, 'aria-label': b.title }, b.cover ? h('img', { src: b.cover, alt: '', loading: 'lazy' }) : h('span', null, '📖')),
    h('div', { class: 'stack small-gap grow' },
      h('a', { href: `#/book-edit/${b.id}` }, h('strong', null, b.title)),
      b.author ? h('span', { class: 'small muted' }, b.author) : null,
      h('span', { class: 'small' }, langName(b.lang), b.age ? ' · ' + AGE_LABEL()[b.age] : '', ' · ', t('{n} pages', { n: b.pages })),
      h('span', { class: 'small status-line' }, icon, ' ', label, b.status === 'review' && b.flagged ? ' · ' + t('{n} pages to check', { n: b.flagged }) : '', b.status === 'failed' ? ' · ' + errorText({ code: b.importError }) : '',
        b.classIds.length ? ' · ' + t('Given to {n} classes', { n: b.classIds.length }) : ''),
      h('div', { class: 'row wrap' },
        b.status === 'published' ? h('button', { class: 'btn small', type: 'button', onclick: () => giveDialog(b, classId) }, '🎒 ', t('Give to a class')) : null,
        b.pages ? h('a', { class: 'btn ghost small', href: `#/book-read/${b.id}` }, '👀 ', t('Preview')) : null)));
}

function starterList(main, cat, classId) {
  main.append(h('p', { class: 'small muted' }, t('Children’s books that are free to use in France and Luxembourg: everyone who wrote, drew or translated them died more than 70 years ago. Each book was chosen for children and checked for outdated ideas and rude words. The books come from the starter-books file on your school’s server; you read the pages the word check points out before pupils see it.')));
  if (cat.demo) main.append(h('p', { class: 'notice' }, t('Books cannot be brought in in the demo.')));
  else if (!cat.pack?.installed) main.append(packCard(cat));
  const list = h('div', { class: 'stack' });
  const f = filters((v) => draw(v));
  const draw = (v) => {
    const shown = cat.books.filter((e) => (!v.lang || e.lang === v.lang) && (!v.age || e.age === v.age) && (!v.q || `${e.title} ${e.people.map((p) => p.name).join(' ')}`.toLowerCase().includes(v.q)));
    const groups = new Map();
    for (const e of shown) { const k = `${e.lang}|${e.age}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
    list.replaceChildren(...[...groups].map(([k, items]) => {
      const [lang, age] = k.split('|');
      return h('section', { class: 'stack small-gap' }, h('h2', null, langName(lang), ' · ', AGE_LABEL()[age], ' ', h('span', { class: 'small muted' }, `(${items.length})`)),
        h('div', { class: 'stack small-gap' }, items.map((e) => starterRow(e, cat.demo, classId))));
    }));
  };
  main.append(f.el, list);
  draw(f.get());
}

function starterRow(e, demo, classId) {
  const add = h('button', { class: 'btn small primary', type: 'button', disabled: demo || !e.free || null }, '＋ ', t('Add to our books'));
  add.addEventListener('click', busy(add, async () => {
    try {
      const r = await post('/api/books/import', { ebook: e.ebook });
      toast(t('Bringing in “{title}”… it will be ready to check in a minute.', { title: e.title }));
      go(`/book-edit/${r.book.id}?class=${classId}`);
    } catch (err) {
      if (err.code === 'starter_pack_missing') return zipDialog(e);
      throw err;
    }
  }));
  return h('div', { class: 'card row between wrap starter-row' },
    h('div', { class: 'stack small-gap grow' },
      h('strong', null, e.title),
      h('span', { class: 'small muted' }, peopleLine(e.people)),
      h('span', { class: 'small' }, e.pictures ? '🖼 ' + t('With pictures') : '📝 ' + t('Text only'), ...e.notes.map((n) => ' · ' + (NOTE()[n] || n)),
        e.drop.length ? h('span', { class: 'muted' }, ' · ', t('Left out: {list}', { list: e.drop.join(', ') })) : null)),
    h('div', { class: 'row wrap' },
      e.bookId ? h('a', { class: 'btn small', href: `#/book-edit/${e.bookId}` }, e.bookStatus === 'failed' ? '⚠️ ' : '✅ ', t('In our books'))
        : !e.free ? h('span', { class: 'badge' }, t('Free to use from {date}', { date: fmtDate(e.freeFrom) }))
          : [add, h('button', { class: 'linklike small', type: 'button', disabled: demo || null, onclick: () => zipDialog(e) }, t('Upload the file instead'))]));
}

// ---- African Storybook (1.43.0): picture books by African writers and illustrators, for every school ----------------
const LEVEL = () => ({ 1: t('Level 1 · First words'), 2: t('Level 2 · First sentences'), 3: t('Level 3 · First paragraphs'), 4: t('Level 4 · Longer paragraphs') });
function africanList(main, cat, classId) {
  main.append(h('p', { class: 'small muted' }, t('Picture books written and illustrated in Africa, from the African Storybook (africanstorybook.org), an initiative of Saide. They are free to use in every country under the Creative Commons Attribution licence: the names of the people who made each book go with it. Every page has its picture. Your server fetches a book only when you add it, and checks every file first.')));
  if (cat.demo) main.append(h('p', { class: 'notice' }, t('Books cannot be brought in in the demo.')));
  // 1.44.0: the same stories in the school's other content languages (French and Portuguese translations)
  if (cat.langs.length > 1) main.append(h('div', { class: 'row wrap', role: 'group', 'aria-label': t('Language') }, cat.langs.map((x) =>
    h('a', { class: 'chip' + (x.lang === cat.lang ? ' on' : ''), href: `#/books-library?tab=african&lang=${x.lang}&class=${classId}`, hreflang: x.lang, 'aria-current': x.lang === cat.lang ? 'true' : null }, langName(x.lang), ` (${x.count})`))));
  const level = h('select', { 'aria-label': t('Reading level') }, h('option', { value: '' }, t('All levels')), Object.entries(LEVEL()).map(([k, v]) => h('option', { value: k }, v)));
  const q = h('input', { type: 'search', placeholder: t('Search'), 'aria-label': t('Search') });
  const list = h('div', { class: 'stack' });
  const draw = () => {
    const s = q.value.trim().toLowerCase();
    const shown = cat.books.filter((e) => (!level.value || String(e.level) === level.value) && (!s || `${e.title} ${e.text} ${e.pictures}`.toLowerCase().includes(s)));
    list.replaceChildren(...[1, 2, 3, 4].map((lv) => {
      const items = shown.filter((e) => e.level === lv);
      return items.length ? h('section', { class: 'stack small-gap' }, h('h2', null, LEVEL()[lv], ' ', h('span', { class: 'small muted' }, `(${items.length})`)),
        h('div', { class: 'stack small-gap' }, items.map((e) => africanRow(e, cat.demo, classId)))) : null;
    }).filter(Boolean));
    if (!shown.length) list.append(h('div', { class: 'empty' }, t('No book matches.')));
  };
  for (const el of [level, q]) el.addEventListener('input', draw);
  main.append(h('div', { class: 'row wrap filters' }, q, level), list);
  draw();
}

function africanRow(e, demo, classId) {
  const add = h('button', { class: 'btn small primary', type: 'button', disabled: demo || null }, '＋ ', t('Add to our books'));
  add.addEventListener('click', busy(add, async () => {
    const r = await post('/api/books/african/import', { id: e.id, lang: e.lang });
    toast(t('Bringing in “{title}”… it will be ready to check in a minute.', { title: e.title }));
    go(`/book-edit/${r.book.id}?class=${classId}`);
  }));
  const who = [e.text && t('Text: {names}', { names: e.text }), e.pictures && t('Pictures: {names}', { names: e.pictures }), e.translation && t('Translation: {names}', { names: e.translation })].filter(Boolean).join(' · ');
  return h('div', { class: 'card row between wrap starter-row' },
    h('div', { class: 'stack small-gap grow' },
      h('strong', { lang: e.lang }, e.title),
      who ? h('span', { class: 'small muted' }, who) : null,
      h('span', { class: 'small' }, '🖼 ', t('{n} pages, each with its picture', { n: e.pages }), ' · ', AGE_LABEL()[e.age],
        e.otherLangs.length ? ' · ' + t('Also in: {list}', { list: e.otherLangs.map(langName).join(', ') }) : '')),
    h('div', { class: 'row wrap' },
      e.bookId ? h('a', { class: 'btn small', href: `#/book-edit/${e.bookId}` }, e.bookStatus === 'failed' ? '⚠️ ' : e.bookStatus === 'importing' ? '⏳ ' : '✅ ', t('In our books')) : add));
}

// 1.20.0: the starter-books file is not on this server yet. The admin downloads it from Codeberg (once) or
// uploads it; anyone can still bring in one book from its Project Gutenberg ZIP.
function packCard(cat) {
  const box = h('div', { class: 'card stack notice' });
  const draw = (pack) => {
    const dl = pack?.download;
    box.replaceChildren(
      h('strong', null, '📦 ', t('The starter books are not on this server yet')),
      h('p', { class: 'small' }, t('They come as one file (a few hundred MB) published with Dyson-Nestbox on Codeberg, so your server never has to ask Project Gutenberg’s website for them.')),
      dl?.state === 'downloading' ? h('p', null, '⏳ ', t('Downloading… this can take a few minutes. You can leave this page.'))
        : dl?.state === 'failed' ? h('p', { class: 'small' }, '⚠️ ', errorText({ code: dl.error })) : null,
      cat.packAdmin ? h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', type: 'button', disabled: dl?.state === 'downloading' || null, onclick: (ev) => busy(ev.currentTarget, async () => { const r = await post('/api/books/pack/download'); draw({ download: r.download }); poll(); })(ev) }, '⬇ ', t('Download the starter books')),
        h('label', { class: 'btn ghost' }, '📂 ', t('Upload the file'), h('input', { type: 'file', accept: '.zip,application/zip', class: 'sr-only', onchange: async (ev) => {
          const file = ev.target.files[0]; if (!file) return;
          box.append(h('p', null, '⏳ ', t('Uploading…')));
          try { await uploadTo('/api/books/pack/upload', file); toast(t('The starter books are ready.')); go(`/books-library?tab=starter&t=${Date.now()}`); } catch (err) { toast(errorText(err), 'error'); }
        } }))) : h('p', { class: 'small' }, t('Ask the school’s admin to download them (Books → Starter list). Until then, use “Upload the file instead” next to a book.')));
  };
  const poll = () => setTimeout(async () => {
    if (!box.isConnected) return;
    const { pack } = await get('/api/books/pack');
    if (pack.installed) { toast(t('The starter books are ready.')); return go(`/books-library?tab=starter&t=${Date.now()}`); }
    draw(pack);
    if (pack.download?.state === 'downloading') poll();
  }, 4000);
  draw(cat.pack);
  if (cat.pack?.download?.state === 'downloading') poll();
  return box;
}

// A single book: the teacher downloads Project Gutenberg's ZIP and uploads it.
function zipDialog(e) {
  const input = h('input', { type: 'file', accept: '.zip,application/zip' });
  const send = h('button', { class: 'btn primary', type: 'button' }, t('Upload'));
  const url = `https://www.gutenberg.org/ebooks/${e.ebook}`;
  const close = modal(t('Upload “{title}”', { title: e.title }), [
    h('ol', { class: 'stack small-gap' },
      h('li', null, t('Open the book’s page on Project Gutenberg:'), ' ', h('a', { href: url, target: '_blank', rel: 'noopener' }, url)),
      h('li', null, t('Choose “Download HTML (zip)” and save the file.')),
      h('li', null, t('Choose the file here and upload it.'))),
    input, send]);
  send.addEventListener('click', busy(send, async () => {
    const file = input.files[0];
    if (!file) return;
    const res = await fetch(`/api/books/import-file?ebook=${e.ebook}`, { method: 'POST', headers: { 'X-Nestbox': '1', 'Content-Type': 'application/zip' }, body: file, credentials: 'same-origin' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { toast(errorText({ code: data.error, status: res.status }), 'error'); return; }
    close();
    go(`/book-edit/${data.book.id}`);
  }));
}

function newBookDialog() {
  const title = h('input', { maxlength: 200, required: true });
  const author = h('input', { maxlength: 200, value: '' });
  const lang = h('select', null, Object.entries(BOOK_LANGS()).map(([k, v]) => h('option', { value: k, selected: k === (BOOK_LANGS()[state.lang] ? state.lang : Object.keys(BOOK_LANGS())[0]) || null }, v)));
  const age = h('select', null, Object.entries(AGE_LABEL()).map(([k, v]) => h('option', { value: k }, v)));
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Make the book'));
  const close = modal(t('Make a book'), [field(t('Title'), title), field(t('Written by'), author, t('For example the class, or a pupil’s first name.')), field(t('Language'), lang), field(t('Age'), age), save]);
  save.addEventListener('click', busy(save, async () => {
    const r = await post('/api/books', { title: title.value, author: author.value, lang: lang.value, age: age.value });
    close(); go(`/book-edit/${r.book.id}`);
  }));
}

async function giveDialog(b, classId) {
  const classes = (state.me.classes || []).filter((c) => !c.archived);
  const boxes = classes.map((c) => h('label', { class: 'row' }, h('input', { type: 'checkbox', value: c.id, checked: b.classIds.includes(c.id) || String(c.id) === String(classId) || null }), ' ', c.name));
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  const close = modal(t('Give “{title}” to', { title: b.title }), [classes.length ? h('div', { class: 'stack small-gap' }, boxes) : h('p', { class: 'muted' }, t('You have no classes.')), save]);
  save.addEventListener('click', busy(save, async () => {
    const on = boxes.map((l) => l.querySelector('input')).filter((i) => i.checked).map((i) => Number(i.value));
    const off = classes.map((c) => c.id).filter((id) => !on.includes(id) && b.classIds.includes(id));
    if (on.length) await api('PUT', `/api/books/${b.id}/classes`, { classIds: on, on: true });
    if (off.length) await api('PUT', `/api/books/${b.id}/classes`, { classIds: off, on: false });
    close(); toast(t('Saved.'));
    go(`${location.hash.slice(1).split('&t=')[0]}${location.hash.includes('?') ? '&' : '?'}t=${Date.now()}`);
  }));
}

// ---- Staff: one book – details, pages, word check, publishing ------------------------------------------
export async function bookEdit(main, { id }) {
  const d = await get(`/api/books/${id}`);
  const b = d.book;
  const onlyFlagged = query().check === '1';
  const reload = (extra = '') => go(`/book-edit/${id}?t=${Date.now()}${extra}`);
  const [icon, label] = STATUS()[b.status] || ['', b.status];
  main.append(h('a', { class: 'btn ghost', href: '#/books-library' }, '← ', t('Books')),
    h('div', { class: 'row between wrap' }, h('h1', null, b.title), h('span', { class: 'badge big' }, icon, ' ', label)));
  if (b.status === 'importing') {
    main.append(h('div', { class: 'card stack center' }, h('p', { class: 'big-text' }, '⏳ ', t('Bringing the book in… This takes a minute for a picture book.')), h('div', { class: 'spinner' })));
    const here = location.hash;
    setTimeout(() => { if (location.hash === here) reload(); }, 3000);
    return;
  }
  if (b.status === 'failed') {
    main.append(h('div', { class: 'card stack' }, h('p', { class: 'notice' }, '⚠️ ', errorText({ code: b.importError })),
      b.ebook ? h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', type: 'button', onclick: act(async () => { const r = await post('/api/books/import', { ebook: b.ebook }); go(`/book-edit/${r.book.id}`); }) }, '🔁 ', t('Try again')),
        h('button', { class: 'btn', type: 'button', onclick: () => zipDialog({ ebook: b.ebook, title: b.title }) }, t('Upload the file instead'))) : null,
      b.canEdit ? deleteButton(b) : null));
    return;
  }
  // Actions
  const publish = h('button', { class: 'btn primary', type: 'button' }, '✅ ', t('Let pupils read it'));
  publish.addEventListener('click', busy(publish, async () => {
    try { await post(`/api/books/${id}/publish`, {}); toast(t('Pupils can read it now. Give it to a class.')); reload(); }
    catch (e) {
      if (e.code !== 'book_flagged') throw e;
      if (await confirmBox(t('The word check found words to look at on {n} pages. Have you read them, and are they all right for pupils?', { n: e.data?.flagged ?? b.flagged }), { ok: t('Yes, I have read them') })) {
        await post(`/api/books/${id}/publish`, { checked: true }); reload();
      } else reload('&check=1');
    }
  }));
  const hide = h('button', { class: 'btn ghost', type: 'button', onclick: act(async () => { await post(`/api/books/${id}/publish`, { publish: false }); reload(); }) }, '🙈 ', t('Hide from pupils'));
  main.append(h('div', { class: 'row wrap' },
    b.canEdit && b.status !== 'published' ? publish : null,
    b.canEdit && b.status === 'published' ? hide : null,
    b.status === 'published' ? h('button', { class: 'btn', type: 'button', onclick: () => giveDialog(b, query().class) }, '🎒 ', t('Give to a class')) : null,
    d.pages.length ? h('a', { class: 'btn ghost', href: `#/book-read/${id}` }, '👀 ', t('Read it as a pupil')) : null,
    b.canEdit && b.source !== 'builtin' ? deleteButton(b) : null));
  if (b.status === 'review' && b.source === 'asb') main.append(h('p', { class: 'notice' }, '🔎 ', t('Brought in from the African Storybook. Look through the pages, then let pupils read it. Keep the credits: the licence asks for the names of the people who made the book.')));
  if (b.status === 'failed' && b.source === 'asb') main.append(h('p', { class: 'notice' }, '⚠️ ', errorText({ code: b.importError }), ' ', h('a', { href: '#/books-library?tab=african' }, t('Try again from the African Storybook list'))));
  if (b.status === 'review' && b.source === 'gutenberg') main.append(h('p', { class: 'notice' }, '🔎 ', t('Brought in from the starter list. Look through the pages – especially any the word check marks – then let pupils read it.')));
  if (b.flagged) main.append(h('div', { class: 'card row between wrap flag-summary' },
    h('p', null, '🚩 ', t('The word check found words to look at on {n} pages. Read each one: change the words, delete the page, or keep it as it is.', { n: b.flagged }), ' ', howLink('guides/teacher.md#the-word-check')),
    h('a', { class: 'chip' + (onlyFlagged ? ' on' : ''), href: `#/book-edit/${id}${onlyFlagged ? '' : '?check=1'}` }, onlyFlagged ? t('Show all pages') : t('Only pages to check'))));
  if (b.canEdit) main.append(detailsCard(b, reload));
  else main.append(h('p', { class: 'small muted' }, t('Only the person who made this book, or an admin, can change it.')));
  if (b.credits) main.append(h('p', { class: 'small muted' }, b.credits));
  // Pages
  const pages = onlyFlagged ? d.pages.filter((p) => p.flags.length) : d.pages;
  main.append(h('h2', null, t('Pages'), ' ', h('span', { class: 'small muted' }, `(${d.pages.length})`)));
  if (!d.pages.length) main.append(h('div', { class: 'empty' }, t('No pages yet. Add the first one.')));
  main.append(h('div', { class: 'stack page-list' }, pages.map((p) => pageCard(b, p, d.pages, reload))));
  if (b.canEdit && !onlyFlagged) main.append(h('button', { class: 'btn primary', type: 'button', onclick: () => pageDialog(b, null, d.pages.length ? d.pages.at(-1).position : null, reload) }, '＋ ', t('Add a page')));
}

function deleteButton(b) {
  return h('button', { class: 'btn ghost danger-text', type: 'button', onclick: async () => {
    if (!(await confirmBox(t('Delete “{title}”? Pupils’ places in it are deleted too.', { title: b.title }), { danger: true, ok: t('Delete') }))) return;
    await api('DELETE', `/api/books/${b.id}`); toast(t('Deleted.')); go('/books-library');
  } }, '🗑 ', t('Delete'));
}

function detailsCard(b, reload) {
  const title = h('input', { maxlength: 200, value: b.title });
  const author = h('input', { maxlength: 200, value: b.author });
  const illustrator = h('input', { maxlength: 200, value: b.illustrator });
  const lang = h('select', null, Object.entries({ ...BOOK_LANGS(), [b.lang]: langName(b.lang) }).map(([k, v]) => h('option', { value: k, selected: k === b.lang || null }, v)));
  const age = h('select', null, Object.entries(AGE_LABEL()).map(([k, v]) => h('option', { value: k, selected: k === b.age || null }, v)));
  const credits = h('textarea', { rows: 2, maxlength: 1000, value: b.credits });
  const cover = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  save.addEventListener('click', busy(save, async () => {
    const body = { title: title.value, author: author.value, illustrator: illustrator.value, lang: lang.value, age: age.value, credits: credits.value };
    if (cover.files[0]) body.coverFileId = (await upload('book_image', cover.files[0], cover.files[0].name)).id;
    await api('PUT', `/api/books/${b.id}`, body); toast(t('Saved.')); reload();
  }));
  return h('details', { class: 'card' }, h('summary', null, '✏️ ', t('Title, author, language and cover')),
    h('div', { class: 'stack' }, field(t('Title'), title), h('div', { class: 'grid-2' }, field(t('Written by'), author), field(t('Pictures by'), illustrator)),
      h('div', { class: 'grid-2' }, field(t('Language'), lang), field(t('Age'), age)),
      field(t('Credits'), credits, t('Who made the book and where it comes from. Pupils see this on the last page.')),
      field(t('Cover picture'), cover, b.cover ? t('A cover is set. Choose a picture to change it.') : t('Without a cover, the first picture in the book is used.')), save));
}

function pageCard(b, p, all, reload) {
  const words = p.flags.map((f) => f.word);
  const i = all.findIndex((x) => x.id === p.id);
  const move = async (dir) => {
    const ids = all.map((x) => x.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await api('PUT', `/api/books/${b.id}/order`, { pageIds: ids }); reload();
  };
  const CAT = { slur: t('hurtful word'), dated: t('outdated word'), rude: t('rude word'), check: t('check how people are shown') };
  return h('div', { class: 'card page-card' + (p.flags.length ? ' flagged' : ''), id: `page-${p.id}` },
    h('div', { class: 'page-no' }, String(i + 1)),
    p.image ? h('img', { class: 'page-thumb', src: p.image, alt: p.imageAlt || '', loading: 'lazy' }) : null,
    h('div', { class: 'grow stack small-gap' },
      h('div', { class: 'page-text' }, pageText(p.text.length > 900 ? p.text.slice(0, 900) + ' …' : p.text, { mark: words })),
      p.flags.length ? h('div', { class: 'row wrap' }, p.flags.map((f) => h('span', { class: `chip flag-${f.category}` }, '🚩 ', f.word, ' – ', CAT[f.category] || f.category))) : null,
      b.canEdit ? h('div', { class: 'row wrap' },
        h('button', { class: 'btn small', type: 'button', onclick: () => pageDialog(b, p, null, reload) }, '✏️ ', t('Edit')),
        p.flags.length ? h('button', { class: 'btn small', type: 'button', onclick: act(async () => { await api('PUT', `/api/books/${b.id}/pages/${p.id}`, { checked: true }); reload(location.hash.includes('check=1') ? '&check=1' : ''); }) }, '👍 ', t('Keep as it is')) : null,
        h('button', { class: 'btn ghost small', type: 'button', 'aria-label': t('Move up'), disabled: i === 0 || null, onclick: () => move(-1) }, '↑'),
        h('button', { class: 'btn ghost small', type: 'button', 'aria-label': t('Move down'), disabled: i === all.length - 1 || null, onclick: () => move(1) }, '↓'),
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => pageDialog(b, null, p.position, reload) }, '＋ ', t('Page after')),
        h('a', { class: 'btn ghost small', href: `#/book-read/${b.id}?page=${i}` }, '👀'),
        h('button', { class: 'btn ghost small danger-text', type: 'button', 'aria-label': t('Delete page'), onclick: async () => { if (await confirmBox(t('Delete this page?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/books/${b.id}/pages/${p.id}`); reload(); } } }, '🗑')) : null));
}

function pageDialog(b, p, after, reload) {
  const text = h('textarea', { rows: 10, maxlength: 6000, value: p?.text || '' });
  const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
  const alt = h('input', { maxlength: 300, value: p?.imageAlt || '', placeholder: t('What the picture shows (read out to pupils who cannot see it)') });
  const remove = p?.image ? h('label', { class: 'row' }, h('input', { type: 'checkbox' }), ' ', t('Take the picture off this page')) : null;
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  const close = modal(p ? t('Edit page') : t('New page'), [
    p?.image ? h('img', { class: 'page-thumb big', src: p.image, alt: '' }) : null,
    field(t('Picture'), file, t('Your own drawing or photo, or one you are allowed to use. Photos of pupils need their parents’ agreement.')), remove, field(t('Picture description'), alt),
    field(t('Words'), text, t('A blank line starts a new paragraph. Start a line with “# ” for a heading.')), save], { wide: true });
  save.addEventListener('click', busy(save, async () => {
    const body = { text: text.value, imageAlt: alt.value };
    if (file.files[0]) body.imageFileId = (await upload('book_image', file.files[0], file.files[0].name)).id;
    else if (remove?.querySelector('input').checked) body.imageFileId = null;
    if (p) await api('PUT', `/api/books/${b.id}/pages/${p.id}`, body);
    else await post(`/api/books/${b.id}/pages`, { ...body, after: after ?? undefined });
    close(); reload();
  }));
}

// ---- Staff: the class's books and how far each pupil has read ---------------------------------------------
export async function booksTab(body, classId) {
  const d = await get(`/api/books/progress?classId=${classId}`);
  body.append(h('div', { class: 'row between wrap' },
    h('p', { class: 'small muted' }, t('Books given to this class are on each pupil’s bookshelf. Their place is kept, so they can read a bit and carry on later.'), ' ', howLink('guides/teacher.md#reading-books-books')),
    h('div', { class: 'row wrap' }, h('a', { class: 'btn ghost', href: `#/books-library?class=${classId}` }, '📚 ', t('All books')), h('button', { class: 'btn primary', type: 'button', onclick: () => chooseBooks(classId, d.books) }, '＋ ', t('Give a book')))));
  if (!d.books.length) body.append(h('div', { class: 'empty' }, t('No books for this class yet.')));
  else body.append(progressTable(d, classId));
  body.append(h('h2', null, '📝 ', t('Words to work on')),
    h('p', { class: 'small muted' }, t('Words pupils tapped because they did not know them, a list for each language. They also go into each pupil’s own spelling list for that language, to practise.')),
    wordsTable(d.pupils));
}

export function progressTable(d, classId, { removable = true } = {}) {
  const cell = (pr, pages) => {
    if (!pr) return h('td', { class: 'mb-cell muted' }, '–');
    if (pr.finished) return h('td', { class: 'mb-cell', title: `${t('Finished')} ${fmtDate(pr.finishedAt)}${pr.page !== pages ? ' · ' + t('Reading again: page {n}', { n: pr.page }) : ''}` }, '✅');
    return h('td', { class: 'mb-cell', title: `${t('Last read')} ${fmtDate(pr.updatedAt)}` }, h('span', { class: 'small' }, `📖 ${pr.page}/${pages}`), h('span', { class: 'mini-bar' }, fill((pr.furthest / Math.max(1, pages)) * 100)));
  };
  const remove = async (b) => { if (await confirmBox(t('Take “{title}” off this class’s bookshelf? Pupils’ places are kept.', { title: b.title }))) { await api('PUT', `/api/books/${b.id}/classes`, { classIds: [Number(classId)], on: false }); go(`/class/${classId}/books?t=${Date.now()}`); } };
  return h('div', { class: 'table-wrap' }, h('table', { class: 'table markbook' },
    h('thead', null, h('tr', null, h('th', null, t('Pupil')), d.books.map((b) => h('th', { class: 'mb-task' },
      h('a', { href: `#/book-read/${b.id}` }, b.title), h('div', { class: 'small muted' }, t('{n} of {m} finished', { n: d.pupils.filter((p) => p.progress[b.id]?.finished).length, m: d.pupils.length })),
      removable ? h('button', { class: 'linklike small', type: 'button', onclick: () => remove(b) }, '✕ ', t('Take off')) : null)))),
    h('tbody', null, d.pupils.map((p) => h('tr', null, h('th', { scope: 'row' }, p.avatar, ' ', p.name), d.books.map((b) => cell(p.progress[b.id], b.pages)))))));
}

async function chooseBooks(classId, given) {
  const { books } = await get('/api/books');
  const ready = books.filter((b) => b.status === 'published');
  const have = new Set(given.map((b) => b.id));
  const list = h('div', { class: 'stack small-gap choose-list' });
  const f = filters((v) => draw(v));
  const boxes = new Map();
  const draw = (v) => list.replaceChildren(...ready.filter((b) => (!v.lang || b.lang === v.lang) && (!v.age || b.age === v.age) && (!v.q || `${b.title} ${b.author}`.toLowerCase().includes(v.q))).map((b) => {
    if (!boxes.has(b.id)) boxes.set(b.id, h('input', { type: 'checkbox', checked: have.has(b.id) || null, disabled: have.has(b.id) || null }));
    return h('label', { class: 'row choose-book' }, boxes.get(b.id), b.cover ? h('img', { src: b.cover, alt: '', class: 'choose-thumb', loading: 'lazy' }) : h('span', { class: 'choose-thumb' }, '📖'),
      h('span', { class: 'stack small-gap' }, h('strong', null, b.title), h('span', { class: 'small muted' }, [b.author, langName(b.lang), AGE_LABEL()[b.age], t('{n} pages', { n: b.pages })].filter(Boolean).join(' · '))));
  }));
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Give to the class'));
  const close = modal(t('Give a book'), [ready.length ? [f.el, list] : h('p', { class: 'muted' }, t('No books are ready yet. Open “All books” to add some.')),
    h('div', { class: 'row between wrap' }, h('a', { href: `#/books-library?tab=starter&class=${classId}` }, t('More books from the starter list')), save)], { wide: true });
  draw(f.get());
  save.addEventListener('click', busy(save, async () => {
    const ids = [...boxes].filter(([id, box]) => box.checked && !have.has(id)).map(([id]) => id);
    for (const id of ids) await api('PUT', `/api/books/${id}/classes`, { classIds: [Number(classId)], on: true });
    close(); go(`/class/${classId}/books?t=${Date.now()}`);
  }));
}

/** The pupil's books for the report notes. */
export function reportBooks(books) {
  if (!books || (!books.books.length && !Object.keys(books.words || {}).length)) return null;
  return h('section', { class: 'card stack' }, h('h2', null, '📚 ', t('Books')),
    h('p', { class: 'small muted' }, t('{n} books finished', { n: books.finished })),
    h('ul', { class: 'stack small-gap' }, books.books.map((b) => h('li', null, b.finished ? '✅ ' : b.page ? '📖 ' : '· ', h('strong', null, b.title), ' – ',
      b.finished ? t('Finished {date}', { date: fmtDate(b.finishedAt) }) : b.page ? t('Page {n} of {m}', { n: b.page, m: b.pages }) : t('Not started')))),
    ...Object.entries(books.words || {}).map(([lang, list]) => h('p', null, h('strong', null, '📝 ', t('Words to work on'), ' – ', langName(lang), ` (${list.length}): `), list.map((w) => w.word).join(', '))));
}

// ---- 1.19.2: words pupils picked while reading -------------------------------------------------------
const LANG_FLAG = { en: '🇬🇧', fr: '🇫🇷', de: '🇩🇪', lb: '🇱🇺', pt: '🇵🇹', it: '🇮🇹' };
const flagName = (l) => `${LANG_FLAG[l] || ''} ${langName(l)}`.trim();

export async function pupilWords(main) {
  const { words, spelling } = await get('/api/words');
  main.append(h('div', { class: 'row between wrap' }, h('h1', null, '📝 ', t('My words')), h('a', { class: 'btn ghost', href: '#/books' }, '📚 ', t('My books'))));
  if (!words.length) return main.append(h('div', { class: 'empty big-text' }, t('No words yet. When you read, tap a word you don’t know and keep it here.')));
  const byLang = new Map();
  for (const w of words) { if (!byLang.has(w.lang)) byLang.set(w.lang, []); byLang.get(w.lang).push(w); }
  for (const [lang, list] of byLang) {
    main.append(h('section', { class: 'stack' },
      h('div', { class: 'row between wrap' }, h('h2', null, flagName(lang), ' ', h('span', { class: 'small muted' }, t('{n} words', { n: list.length }))),
        spelling[lang] ? h('a', { class: 'btn primary', href: `#/spelling/${spelling[lang]}` }, '🐝 ', t('Practise spelling them')) : null),
      h('div', { class: 'word-list' }, list.map((w) => {
        const del = h('button', { class: 'btn ghost small', type: 'button', 'aria-label': t('Delete'), title: t('I know it now') }, '✓ ', t('I know it now'));
        const card = h('div', { class: 'card word-card', lang },
          h('div', { class: 'row between' }, h('strong', { class: 'word-big' }, w.word), speakButton(w.word, lang)),
          w.sentence ? h('div', { class: 'small word-sentence' }, pageText(w.sentence, { mark: [w.word] })) : null,
          h('div', { class: 'row between wrap' }, h('span', { class: 'small muted' }, w.book ? '📖 ' + w.book : ''), del));
        del.addEventListener('click', busy(del, async () => { await api('DELETE', `/api/words/${w.id}`); card.remove(); }));
        return card;
      }))));
  }
}

/** For teachers: each pupil's words, a list per language. */
export function wordsTable(pupils) {
  const withWords = pupils.filter((p) => p.words && Object.keys(p.words).length);
  if (!withWords.length) return h('p', { class: 'small muted' }, t('No pupil has picked out a word yet. Pupils tap words they don’t know while reading.'));
  const langs = [...new Set(withWords.flatMap((p) => Object.keys(p.words)))].sort();
  return h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('thead', null, h('tr', null, h('th', null, t('Pupil')), langs.map((l) => h('th', null, flagName(l))))),
    h('tbody', null, withWords.map((p) => h('tr', null, h('th', { scope: 'row' }, p.avatar || '', ' ', p.name),
      langs.map((l) => h('td', null, (p.words[l] || []).length ? h('div', { class: 'word-chips' }, h('span', { class: 'small muted' }, `(${p.words[l].length}) `),
        p.words[l].map((w) => h('span', { class: 'chip', title: w.sentence || '' }, w.word))) : '–')))))));
}

export const booksOn = () => featureOn('books');
