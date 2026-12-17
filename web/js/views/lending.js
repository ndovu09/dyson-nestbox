// The school library (1.20.0): the desk where librarians lend and take back books, the catalogue with
// ISBN look-up, readers' reviews (approved by the librarian), import and export, printed labels and library
// cards; "My library" for pupils and the library card on the family page.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, fieldError, field, busy, modal, confirmBox, fmtDate, query, state, errorText, featureOn, upload, uploadTo } from '../core.js';
import { code39Svg, code39Ok, readImage } from '../barcode.js';
import { howLink, isStaffRole } from './common.js';

const act = (fn) => (e) => busy(e.currentTarget, fn)(e);
const LANG_NAMES = () => ({ en: 'English', fr: 'Français', de: 'Deutsch', lb: 'Lëtzebuergesch', pt: 'Português', it: 'Italiano', es: 'Español', nl: 'Nederlands' });
const langName = (l) => LANG_NAMES()[l] || l || '';
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const starLine = (n) => (n ? '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)) : '');
const isLib = () => !!state.me?.user?.isLibrarian;
export const lendingOn = () => featureOn('lending');

/** A book's cover, or a coloured card with its title when there is none. */
function cover(b, cls = 'lib-cover') {
  if (b.cover) return h('img', { class: cls, src: b.cover, alt: '', loading: 'lazy' });
  let n = 0; for (const ch of String(b.title || '')) n = (n * 31 + ch.charCodeAt(0)) % 6;
  return h('span', { class: `${cls} lib-ph lib-ph-${n}`, 'aria-hidden': 'true' }, h('span', null, b.title || '📕'));
}
function dueLine(l) {
  if (l.returnedAt) return h('span', { class: 'small muted' }, l.lost ? t('Lost') : t('Brought back {date}', { date: fmtDate(l.returnedAt) }));
  return h('span', { class: 'small' + (l.overdue ? ' lib-late' : '') }, l.overdue ? '⚠️ ' : '📅 ', t('Due back {date}', { date: fmtDate(l.due) }), l.overdue ? ' · ' + t('late') : '');
}

// ---- Scanning --------------------------------------------------------------------------------------------------
/** A box for a USB scanner (it types the code and presses Enter), typing, or the camera. */
function scanBox({ label, placeholder, onCode, camera = true, autofocus = true }) {
  const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: placeholder || '', 'aria-label': label, class: 'lib-scan-input', enterkeyhint: 'go' });
  const form = h('form', { class: 'row lib-scan', onsubmit: (e) => { e.preventDefault(); const v = input.value.trim(); if (!v) return; input.value = ''; onCode(v); input.focus(); } },
    input, h('button', { class: 'btn primary', type: 'submit' }, t('OK')),
    camera && navigator.mediaDevices?.getUserMedia ? h('button', { class: 'btn ghost', type: 'button', onclick: () => cameraScan((v) => { onCode(v); }) }, '📷 ', t('Camera')) : null);
  if (autofocus) setTimeout(() => input.focus(), 50);
  form.focusInput = () => input.focus();
  return form;
}

/** Reads one barcode with the camera: the browser's reader if it has one, otherwise ours (EAN-13 and Code 39). */
async function cameraScan(onCode) {
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); } catch {
    toast(t('The camera could not be started. Check the permissions for this site.'), 'error'); return;
  }
  const video = h('video', { class: 'lib-video', playsinline: true, muted: true, autoplay: true });
  video.srcObject = stream;
  const status = h('p', { class: 'small muted center' }, t('Hold the barcode inside the frame, about a hand’s width away.'));
  let done = false;
  const stop = () => { done = true; stream.getTracks().forEach((tr) => tr.stop()); };
  const close = modal(t('Scan a barcode'), [h('div', { class: 'lib-video-wrap' }, video, h('span', { class: 'lib-video-line', 'aria-hidden': 'true' })), status], { onClose: stop });
  let detector = null;
  if ('BarcodeDetector' in window) {
    try {
      const formats = await window.BarcodeDetector.getSupportedFormats();
      const want = ['ean_13', 'code_39', 'code_128', 'upc_a', 'ean_8', 'qr_code'].filter((f) => formats.includes(f));
      if (want.length) detector = new window.BarcodeDetector({ formats: want });
    } catch {}
  }
  const canvas = document.createElement('canvas');
  const ctx2d = canvas.getContext('2d', { willReadFrequently: true });
  let last = null;
  const found = (code) => { if (done) return; stop(); close(); navigator.vibrate?.(60); onCode(code); };
  const tick = async () => {
    if (done) return;
    if (video.readyState >= 2) {
      try {
        if (detector) {
          const codes = await detector.detect(video);
          if (codes[0]?.rawValue) return found(codes[0].rawValue);
        } else {
          const w = 720; const hgt = Math.round((video.videoHeight / video.videoWidth) * w) || 405;
          canvas.width = w; canvas.height = hgt;
          ctx2d.drawImage(video, 0, 0, w, hgt);
          const code = readImage(ctx2d.getImageData(0, 0, w, hgt));
          if (code && code === last) return found(code); // the same twice in a row
          last = code || last;
        }
      } catch {}
    }
    setTimeout(tick, detector ? 200 : 120);
  };
  video.addEventListener('loadeddata', tick, { once: true });
}

// ---- Staff: the library page ------------------------------------------------------------------------------------
// 1.22.0: amounts in euros, written the way the page's language writes them
const SOURCE_NAMES = { openlibrary: 'Open Library', bnf: 'BnF', dnb: 'DNB', loc: 'Library of Congress', google: 'Google Books' };
const eurosIn = (c) => (c === null || c === undefined || c === '' ? '' : (c / 100).toFixed(2).replace('.', state.lang === 'en' ? '.' : ','));
export const money = (c) => { const v = ((c || 0) / 100).toFixed(2); return state.lang === 'en' ? `€${v}` : `${v.replace('.', ',')} €`; };
const chargeStatus = (st) => ({ open: t('To pay'), paid: t('Paid'), waived: t('Waived'), cancelled: t('Cancelled – the book came back') }[st] || st);
const reasonName = (r) => ({ lost: t('Lost'), damaged: t('Damaged'), other: t('Other') }[r] || r);
const TABS = () => [['desk', '🛎️', t('Desk')], ['station', '🖥️', t('Self-service')], ['books', '📚', t('Books')], ['loans', '📅', t('On loan')], ['reservations', '📥', t('Reservations')], ['readers', '🧒', t('Readers')], ['reviews', '⭐', t('Reviews')], ['charges', '💶', t('Lost books')], ['transfer', '⇄', t('Import and export')], ['settings', '⚙️', t('Settings')]];

export async function lendingPage(main) {
  const s = await get('/api/lending/settings');
  if (!s.librarian) {
    main.append(h('div', { class: 'row between wrap' }, h('h1', null, '🏫 ', t('School library')), howLink('guides/library.md')),
      h('p', { class: 'notice' }, t('You can look through the library here. To lend books, ask the school’s admin to mark you as a librarian (Admin → Staff).')));
    return catalogue(main, { staff: true });
  }
  const tab = TABS().some(([k]) => k === query().tab) ? query().tab : 'desk';
  const counts = (await get('/api/lending/loans?view=overdue')).counts;
  const badge = { loans: counts.overdue ? `${counts.overdue} ⚠️` : counts.current || '', reviews: counts.pendingReviews || '', books: counts.titles || '', reservations: counts.reservations || '', charges: counts.charges || '' };
  main.append(
    h('div', { class: 'row between wrap' }, h('h1', null, '🏫 ', t('School library')), howLink('guides/library.md')),
    h('nav', { class: 'tabs', role: 'tablist' }, TABS().map(([k, i, label]) => h('a', { class: 'tab' + (k === tab ? ' on' : ''), role: 'tab', 'aria-selected': String(k === tab), href: `#/lending?tab=${k}` },
      i, ' ', label, badge[k] ? h('span', { class: 'badge' }, String(badge[k])) : null))));
  const body = h('div', { class: 'stack' });
  main.append(body);
  await ({ desk, books: (b) => catalogue(b, { staff: true, librarian: true }), loans: loansTab, reservations: reservationsTab, readers: readersTab, station: stationTab, reviews: reviewsTab, charges: chargesTab, transfer: transferTab, settings: settingsTab }[tab])(body, s);
}

// ---- The desk ------------------------------------------------------------------------------------------------------
async function desk(body, s) {
  let mode = query().mode === 'return' ? 'return' : 'lend';
  let who = null;
  const log = h('ul', { class: 'lib-log' });
  const note = (text, kind = 'ok') => { log.prepend(h('li', { class: 'lib-log-' + kind }, text)); while (log.children.length > 12) log.lastChild.remove(); };
  const whoBox = h('div', { class: 'card stack' });
  const results = h('div', { class: 'stack small-gap' });
  const dueIn = h('input', { type: 'date', min: today(), 'aria-label': t('Due back') });

  const showWho = () => {
    if (!who) { whoBox.replaceChildren(h('p', { class: 'muted' }, t('Scan a library card or type a name to start.'))); return; }
    whoBox.replaceChildren(
      h('div', { class: 'row between wrap' }, h('div', { class: 'row' }, h('span', { class: 'avatar' }, who.avatar || '🙂'), h('div', null, h('strong', null, who.name), h('div', { class: 'small muted' }, [who.className, who.card ? `🪪 ${who.card}` : ''].filter(Boolean).join(' · ')))),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { who = null; showWho(); box.focusInput(); } }, t('Next person'))),
      who.loans.length ? h('ul', { class: 'lib-loans' }, who.loans.map((l) => h('li', { class: 'row between wrap' },
        h('span', null, h('strong', null, l.title), ' ', h('span', { class: 'small muted' }, l.barcode), h('br'), dueLine(l)),
        h('span', { class: 'row' },
          h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { await renew(l.id, true); await reloadWho(); }) }, '↻ ', t('Renew')),
          h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { await takeBack({ loanId: l.id }); }) }, '↩ ', t('Take back')))))) : h('p', { class: 'small muted' }, t('No books on loan.')),
      who.recent.length ? h('details', null, h('summary', { class: 'small' }, t('Read before ({n})', { n: who.recent.length })), h('ul', { class: 'small' }, who.recent.map((l) => h('li', null, l.title, ' · ', fmtDate(l.returnedAt))))) : null);
  };
  const reloadWho = async () => { if (who) { who = (await get(`/api/lending/borrowers/${who.id}`)).borrower; showWho(); } };
  const renew = async (id, force = false) => {
    try { const r = await post(`/api/lending/loans/${id}/renew`, { force }); toast(t('Due back {date}', { date: fmtDate(r.loan.due) })); } catch (e) { toast(errorText(e), 'error'); }
  };
  const takeBack = async (b) => {
    try {
      const r = await post('/api/lending/return', b);
      if (r.found) {
        note(`🔎 ${r.title}: ${t('Found again – back on the shelf.')}`, 'ok');
        if (r.chargesCancelled) note(`💶 ${r.title}: ${t('The family no longer has to pay for it.')}`, 'ok');
        for (const c of r.paidCharges || []) note(`💶 ${r.title}: ${t('{name}’s family already paid {amount} for it – you may want to give it back.', { name: c.pupil, amount: money(c.total) })}`, 'warn');
        if (r.reservedFor) note(`📥 ${r.title}: ${t('Put it on the reserved pile – for {name}.', { name: r.reservedFor })}`, 'warn');
        return;
      }
      note(`↩ ${r.loan.title} – ${r.loan.borrower?.name || t('a former pupil')}${r.late ? ' · ' + t('late') : ''}`, r.late ? 'warn' : 'ok');
      if (r.reservedFor) note(`📥 ${r.loan.title}: ${t('Put it on the reserved pile – for {name}.', { name: r.reservedFor })}`, 'warn');
      if (who && r.loan.borrower?.id === who.id) await reloadWho();
    } catch (e) { note(`${b.code || ''} ${errorText(e)}`, 'err'); }
  };
  const lend = async (code, force = false) => {
    try {
      const r = await post('/api/lending/issue', { borrowerId: who.id, code, due: dueIn.value || undefined, force });
      note(`📕 ${r.loan.title} → ${who.name} · ${t('Due back {date}', { date: fmtDate(r.loan.due) })}`);
      who = r.borrower; showWho();
    } catch (e) {
      const d = e.data || {};
      const ask = { loan_limit: () => t('{name} already has {n} books. Lend this one too?', { name: who.firstName, n: d.max }),
        copy_on_loan: () => t('This copy is still on loan to {name}. Take it back from them and lend it to {other}?', { name: d.borrower || t('someone'), other: who.firstName }),
        copy_not_available: () => t('This copy is marked “{status}”. Lend it anyway? It will be marked as on the shelf again.', { status: statusName(d.status) }),
        copy_held: () => t('This copy is on the reserved pile for {name}. Lend it to {other} anyway? {name} goes back to waiting.', { name: d.for || t('someone'), other: who.firstName }),
        title_reserved: () => t('{name} is waiting for this book. Lend it to {other} anyway?', { name: d.for || t('someone'), other: who.firstName }) }[e.code];
      if (ask && !force && await confirmBox(ask())) return lend(code, true);
      if (e.code === 'not_in_library') return note(h('span', null, `${code}: ${errorText(e)} `, d.isbn ? h('a', { href: '#', onclick: (ev) => { ev.preventDefault(); addBookDialog(d.isbn); } }, t('Add it to the library')) : null), 'err');
      note(`${code}: ${errorText(e)}`, 'err');
    }
  };
  const onCode = async (code) => {
    if (mode === 'return') return takeBack({ code });
    let x;
    try { x = await get(`/api/lending/scan?code=${encodeURIComponent(code)}`); } catch (e) { return note(errorText(e), 'err'); }
    if (x.type === 'borrower') { who = x.borrower; showWho(); results.replaceChildren(); return; }
    if (x.type === 'copy' || x.type === 'title') {
      if (!who) return note(t('Scan the library card first, or type the name.'), 'warn');
      return lend(code);
    }
    if (x.isbn) return note(h('span', null, t('{code} is not in the library yet.', { code: x.isbn }), ' ', h('a', { href: '#', onclick: (ev) => { ev.preventDefault(); addBookDialog(x.isbn); } }, t('Add it to the library'))), 'warn');
    // Letters: look for a person
    const { borrowers } = await get(`/api/lending/borrowers?q=${encodeURIComponent(code)}`);
    if (borrowers.length === 1) { who = (await get(`/api/lending/borrowers/${borrowers[0].id}`)).borrower; showWho(); results.replaceChildren(); return; }
    results.replaceChildren(borrowers.length ? h('div', { class: 'lib-people' }, borrowers.map((b) => personButton(b))) : h('p', { class: 'small muted' }, t('Nobody found with “{q}”.', { q: code })));
  };
  const personButton = (b) => h('button', { class: 'btn ghost lib-person', type: 'button', onclick: act(async () => { who = (await get(`/api/lending/borrowers/${b.id}`)).borrower; showWho(); results.replaceChildren(); box.focusInput(); }) },
    h('span', { class: 'avatar' }, b.avatar || '🙂'), ' ', b.name, h('span', { class: 'small muted' }, ' ', b.className || ''), b.loans ? h('span', { class: 'badge' }, String(b.loans)) : null, b.overdue ? ' ⚠️' : '');

  const box = scanBox({ label: t('Scan or type'), placeholder: mode === 'return' ? t('Scan the book coming back') : t('Library card, book barcode, ISBN or a name'), onCode });
  const classes = (state.me.classes || []).filter((c) => !c.archived);
  const classSel = h('select', { 'aria-label': t('Class'), onchange: act(async () => {
    if (!classSel.value) return results.replaceChildren();
    const { borrowers } = await get(`/api/lending/borrowers?classId=${classSel.value}`);
    results.replaceChildren(h('div', { class: 'lib-people' }, borrowers.map((b) => personButton(b))));
  }) }, h('option', { value: '' }, t('Choose a class…')), classes.map((c) => h('option', { value: c.id }, c.name)));

  const modeBtn = (m, label) => h('a', { class: 'btn ' + (mode === m ? 'primary' : 'ghost'), href: `#/lending?tab=desk&mode=${m}`, 'aria-pressed': String(mode === m) }, label);
  body.append(
    h('div', { class: 'row wrap' }, modeBtn('lend', '📕 ' + t('Lend books')), modeBtn('return', '↩ ' + t('Take books back'))),
    h('div', { class: 'card stack' }, box,
      mode === 'lend' ? h('div', { class: 'row wrap small' }, h('label', null, t('Or pick from a class'), ' ', classSel), h('label', null, t('Due back'), ' ', dueIn), h('span', { class: 'muted' }, t('(empty: {n} days)', { n: s.settings.loanDays }))) : null),
    results,
    mode === 'lend' ? whoBox : null,
    h('section', null, h('h2', { class: 'small-h' }, t('Just now')), log));
  if (mode === 'lend') showWho();
}
const statusName = (st) => ({ available: t('On the shelf'), held: t('On the reserved pile'), loaned: t('On loan'), lost: t('Lost'), damaged: t('Damaged'), withdrawn: t('Taken out of the library') }[st] || st);

// ---- The catalogue (staff, pupils and families) --------------------------------------------------------------------
async function catalogue(body, { staff = false, librarian = false } = {}) {
  const q = h('input', { type: 'search', placeholder: t('Title, author, series or ISBN'), 'aria-label': t('Search'), value: query().q || '' });
  const lang = h('select', { 'aria-label': t('Language') }, h('option', { value: '' }, t('All languages')));
  const age = h('select', { 'aria-label': t('Age') }, h('option', { value: '' }, t('All ages')));
  const avail = h('input', { type: 'checkbox' });
  const sort = h('select', { 'aria-label': t('Order') }, [['', t('A to Z')], ['author', t('By author')], ['new', t('Newest')], ['popular', t('Most borrowed')]].map(([v, l]) => h('option', { value: v }, l)));
  const grid = h('div', { class: 'lib-grid' });
  const more = h('div', { class: 'row center' });
  let page = 0; let timer;
  const load = async (reset = true) => {
    if (reset) page = 0;
    const p = new URLSearchParams({ q: q.value.trim(), lang: lang.value, age: age.value, available: avail.checked ? '1' : '', sort: sort.value, page });
    const d = await get(`/api/lending/titles?${p}`);
    if (lang.options.length === 1) d.langs.forEach((l) => lang.append(h('option', { value: l }, langName(l))));
    if (age.options.length === 1) d.ages.forEach((a) => age.append(h('option', { value: a }, a)));
    if (reset) grid.replaceChildren();
    grid.append(...d.titles.map((b) => titleCard(b)));
    if (!d.total) grid.replaceChildren(h('div', { class: 'empty' }, librarian ? t('No books yet. Add them one by one, or import your whole library.') : t('No books found.')));
    more.replaceChildren(d.page + 1 < d.pages ? h('button', { class: 'btn ghost', type: 'button', onclick: act(async () => { page++; await load(false); }) }, t('More books')) : '');
    if (staff) countLine.textContent = t('{n} books', { n: d.total });
  };
  const countLine = h('span', { class: 'small muted' });
  for (const el of [lang, age, avail, sort]) el.addEventListener('change', () => load());
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load(), 300); });
  body.append(
    librarian ? h('div', { class: 'row wrap' },
      h('button', { class: 'btn primary', type: 'button', onclick: () => addBookDialog() }, '＋ ', t('Add a book')),
      h('a', { class: 'btn ghost', href: '#/lending/labels?days=7' }, '🏷️ ', t('Labels for new copies')),
      h('button', { class: 'btn ghost', type: 'button', onclick: cardsDialog }, '🪪 ', t('Library cards'))) : null,
    h('div', { class: 'row wrap filters' }, q, lang, age, h('label', { class: 'check lib-avail-check' }, avail, ' ', t('On the shelf now')), sort, countLine),
    grid, more);
  await load();
}

function titleCard(b) {
  return h('a', { class: 'card lib-card', href: `#/lending/title/${b.id}` }, cover(b),
    h('span', { class: 'stack small-gap' },
      h('strong', null, b.title), b.author ? h('span', { class: 'small muted' }, b.author) : null,
      h('span', { class: 'small' }, b.available ? `✅ ${t('{n} on the shelf', { n: b.available })}` : b.copies ? `📅 ${t('All on loan')}` : t('No copies')),
      b.stars ? h('span', { class: 'small lib-stars', 'aria-label': t('{n} stars', { n: b.stars }) }, starLine(b.stars), ' ', h('span', { class: 'muted' }, `(${b.reviews})`)) : null));
}

// ---- Adding a book --------------------------------------------------------------------------------------------------
export function addBookDialog(isbn) {
  const area = h('div', { class: 'stack' });
  const close = modal(t('Add a book'), area, { wide: true });
  const start = () => {
    area.replaceChildren(
      h('p', null, t('Scan the barcode on the back of the book (the ISBN), or type it. The title, author and cover are looked up for you.')),
      scanBox({ label: 'ISBN', placeholder: 'ISBN', onCode: (v) => lookup(v) }),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => form({}, null) }, '✍️ ', t('The book has no ISBN – type it in')));
  };
  const lookup = async (raw) => {
    area.replaceChildren(h('p', { class: 'muted' }, '⏳ ', t('Looking it up…')));
    let d;
    try { d = await get(`/api/lending/lookup?isbn=${encodeURIComponent(raw)}`); } catch (e) { toast(errorText(e), 'error'); return start(); }
    if (d.existing) {
      area.replaceChildren(h('div', { class: 'row' }, cover(d.existing), h('div', { class: 'stack small-gap' }, h('strong', null, d.existing.title), h('span', null, t('This book is already in the library ({n} copies).', { n: d.existing.copies })))),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn primary', type: 'button', onclick: act(async () => { const r = await post(`/api/lending/titles/${d.existing.id}/copies`, { count: 1 }); toast(t('Copy {code} added.', { code: r.copies[0].barcode })); labelsPrompt(d.existing.id); }) }, '＋ ', t('Add another copy')),
          h('a', { class: 'btn ghost', href: `#/lending/title/${d.existing.id}`, onclick: () => close() }, t('Open the book')),
          h('button', { class: 'btn ghost', type: 'button', onclick: start }, t('Scan another book'))));
      return;
    }
    form(d.found ? { ...d.found, isbn: d.isbn } : { isbn: d.isbn }, d.found, d.sources);
  };
  const labelsPrompt = (titleId) => { close(); go(`/lending/labels?titleIds=${titleId}`); };
  const form = (v, found, sources = []) => {
    const f = {};
    const inp = (k, attrs = {}) => (f[k] = h('input', { value: v[k] ?? '', ...attrs }));
    const langSel = (f.lang = h('select', null, h('option', { value: '' }, '—'), Object.entries(LANG_NAMES()).map(([k, n]) => h('option', { value: k, selected: v.lang === k }, n))));
    const summary = (f.summary = h('textarea', { rows: 3, maxlength: 2000 }, v.summary || ''));
    let coverUrl = (v.covers || [])[0] || ''; let coverFile = null;
    const coverBox = h('div', { class: 'row wrap lib-cover-pick' });
    const drawCovers = () => coverBox.replaceChildren(
      ...(v.covers || []).map((u, i) => h('button', { type: 'button', class: 'lib-cover-choice' + (u === coverUrl && !coverFile ? ' on' : ''), onclick: () => { coverUrl = u; coverFile = null; drawCovers(); } },
        h('span', { class: 'small' }, '🖼️ ', SOURCE_NAMES[v.coverFrom?.[i]] || new URL(u).hostname.replace(/^www\./, ''), v.coverSizes?.[i] ? ` · ${v.coverSizes[i]}` : '', i === 0 && v.coverSizes?.length > 1 ? ` · ${t('biggest')}` : ''))),
      h('label', { class: 'btn ghost small' }, '📷 ', coverFile ? t('Photo chosen ✓') : t('Take a photo of the cover'),
        h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'sr-only', onchange: async (e) => {
          const file = e.target.files[0]; if (!file) return;
          try { coverFile = (await upload('library_cover', file, 'cover')).id; coverUrl = ''; drawCovers(); } catch (err) { toast(errorText(err), 'error'); }
        } })),
      coverUrl || coverFile ? h('button', { type: 'button', class: 'btn ghost small', onclick: () => { coverUrl = ''; coverFile = null; drawCovers(); } }, t('No cover')) : null);
    drawCovers();
    const copies = h('input', { type: 'number', min: 0, max: 50, value: 1 });
    const barcodes = h('textarea', { rows: 2, placeholder: t('One barcode a line') });
    const location = h('input', { maxlength: 80, placeholder: t('For example Fiction, Français, Class 3 shelf') });
    area.replaceChildren(
      found ? h('p', { class: 'notice' }, '✅ ', t('Found in: {list}. Check the details, then save.', { list: (found.from || []).map((k) => (SOURCE_NAMES[k] || k)).join(', ') }))
        : v.isbn ? h('p', { class: 'notice' }, t('Not found in {list}. Type the details in.', { list: sources.join(', ') || '—' })) : null,
      h('div', { class: 'grid-2' },
        field(t('Title'), inp('title', { required: true, maxlength: 300 })), field(t('Subtitle'), inp('subtitle', { maxlength: 300 })),
        field(t('Author'), inp('author', { maxlength: 200 })), field(t('Illustrator'), inp('illustrator', { maxlength: 200 })),
        field('ISBN', inp('isbn', { maxlength: 20 })), field(t('Language'), langSel),
        field(t('Publisher'), inp('publisher', { maxlength: 120 })), field(t('Year'), inp('year', { maxlength: 10, inputmode: 'numeric' })),
        field(t('Age'), inp('age', { maxlength: 20, placeholder: t('For example 7-8') })), field(t('Reading level'), inp('level', { maxlength: 20, placeholder: t('For example a book band or book level') })),
        field(t('Shelf mark'), inp('shelfmark', { maxlength: 40, placeholder: t('For example 823 or DON') }), t('Printed on the label, to put the book back in the right place.')), field(t('Series'), inp('series', { maxlength: 200 })),
        field(t('Pages'), inp('pages', { type: 'number', min: 1, max: 9999 })), field(t('Subjects'), inp('subjects', { maxlength: 400, placeholder: t('For example animals; friendship') })),
        field(t('Price (€)'), (f.price = h('input', { value: eurosIn(v.price ?? v.priceCents), inputmode: 'decimal', maxlength: 8, placeholder: '7,99' })), t('What it costs to replace – used if it is lost.'))),
      field(t('Summary'), summary),
      h('div', { class: 'field' }, h('label', null, t('Cover')), coverBox),
      h('fieldset', { class: 'stack small-gap' }, h('legend', null, t('Copies')),
        field(t('Copies with a new barcode label'), copies, t('Dyson-Nestbox numbers them; print the labels afterwards.')),
        field(t('Or: barcodes already on the books'), barcodes, t('Scan each book’s label here, one a line.')),
        field(t('Where it goes'), location)),
      h('div', { class: 'row end' }, h('button', { class: 'btn ghost', type: 'button', onclick: start }, t('Back')),
        h('button', { class: 'btn primary', type: 'button', onclick: act(async () => {
          const b = Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value]));
          if (!b.title.trim()) return fieldError(f.title, t('Please give the title.'));
          const codes = barcodes.value.split(/\n/).map((x) => x.trim()).filter(Boolean);
          const r = await post('/api/lending/titles', { ...b, coverUrl: coverFile ? undefined : coverUrl || undefined, coverFile: coverFile || undefined, copies: Number(copies.value) + codes.length, barcodes: codes, location: location.value, lookedUp: !!found });
          toast(t('“{title}” is in the library.', { title: r.title.title }));
          close();
          go(Number(copies.value) > 0 ? `/lending/labels?titleIds=${r.title.id}` : `/lending/title/${r.title.id}`);
        }) }, '💾 ', t('Save'))));
  };
  if (isbn) lookup(isbn); else start();
}

// ---- One book --------------------------------------------------------------------------------------------------------
export async function titlePage(main, { id }) {
  const { title: b, librarian } = await get(`/api/lending/titles/${id}`);
  const role = state.me.user.role;
  const back = role === 'parent' ? '#/' : role === 'pupil' ? '#/my-library?tab=find' : '#/lending?tab=books';
  const facts = [[t('Author'), b.author], [t('Illustrator'), b.illustrator], [t('Series'), b.series], [t('Publisher'), b.publisher], [t('Year'), b.year], [t('Language'), langName(b.lang)],
    [t('Age'), b.age], [t('Reading level'), b.level], [t('Pages'), b.pages], [t('Shelf mark'), b.shelfmark], ['ISBN', b.isbn], [t('Subjects'), b.subjects], [t('Price'), librarian && b.price ? money(b.price) : '']].filter(([, v]) => v);
  main.append(h('a', { class: 'btn ghost', href: back }, '← ', t('Back')),
    h('div', { class: 'lib-title' }, cover(b, 'lib-cover big'),
      h('div', { class: 'stack' },
        h('h1', null, b.title), b.subtitle ? h('p', { class: 'muted' }, b.subtitle) : null,
        b.stars ? h('p', { class: 'lib-stars big' }, starLine(b.stars), ' ', h('span', { class: 'small muted' }, t('{n} reviews', { n: b.reviews }))) : null,
        h('p', { class: 'lib-avail' }, b.available ? `✅ ${t('{n} of {m} on the shelf', { n: b.available, m: b.copies })}` : b.copies ? `📅 ${t('All copies are on loan')}` : t('No copies'),
          b.waiting ? h('span', { class: 'small muted' }, ' · ', t('{n} waiting', { n: b.waiting })) : null),
        reserveBox(b),
        h('dl', { class: 'lib-facts' }, facts.map(([k, v]) => [h('dt', null, k), h('dd', null, String(v))])),
        b.summary ? h('p', null, b.summary) : null,
        librarian ? h('div', { class: 'row wrap' },
          h('button', { class: 'btn ghost', type: 'button', onclick: () => editDialog(b) }, '✏️ ', t('Edit')),
          h('a', { class: 'btn ghost', href: `#/lending/labels?titleIds=${b.id}` }, '🏷️ ', t('Print labels')),
          h('button', { class: 'btn ghost danger', type: 'button', onclick: act(async () => {
            if (!await confirmBox(t('Delete “{title}” and all its copies from the library?', { title: b.title }), { danger: true, ok: t('Delete') })) return;
            await api('DELETE', `/api/lending/titles/${b.id}`); toast(t('Deleted.')); go('/lending?tab=books');
          }) }, '🗑 ', t('Delete'))) : null)));
  const s = librarian ? await get('/api/lending/settings').catch(() => null) : null;
  if (b.copyList) main.append(copiesCard(b, librarian, s?.settings));
  main.append(reviewsCard(b));
}

function copiesCard(b, librarian, settings) {
  const rows = b.copyList.map((c) => {
    const status = h('select', { 'aria-label': t('Status'), disabled: !librarian || c.status === 'loaned' }, ['available', 'loaned', 'lost', 'damaged', 'withdrawn'].map((s) => h('option', { value: s, selected: c.status === s, disabled: s === 'loaned' }, statusName(s))));
    status.addEventListener('change', async () => { try { await api('PUT', `/api/lending/copies/${c.id}`, { status: status.value }); toast(t('Saved.')); } catch (e) { toast(errorText(e), 'error'); } });
    return h('tr', null, h('td', null, h('code', null, c.barcode)), h('td', null, c.location || ''), h('td', null, status),
      h('td', null, c.status === 'loaned' ? [c.borrower ? c.borrower.name : '', c.due ? h('div', { class: 'small' + (c.due < today() ? ' lib-late' : '') }, t('Due back {date}', { date: fmtDate(c.due) })) : null] : ''),
      h('td', null, librarian ? h('span', { class: 'row' },
        c.status === 'loaned' ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => lostDialog({ copyId: c.id, barcode: c.barcode, title: b.title, price: b.price, borrower: c.borrower?.name, settings }) }, '📕 ', t('Lost or damaged')) : null,
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Edit'), onclick: () => copyDialog(c) }, '✏️'),
        c.status !== 'loaned' ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Delete'), onclick: act(async () => {
          if (!await confirmBox(t('Delete copy {code}?', { code: c.barcode }), { danger: true, ok: t('Delete') })) return;
          await api('DELETE', `/api/lending/copies/${c.id}`); go(`/lending/title/${b.id}?t=${Date.now()}`);
        }) }, '🗑') : null) : null));
  });
  return h('section', { class: 'card stack' },
    h('div', { class: 'row between wrap' }, h('h2', null, t('Copies')), librarian ? h('div', { class: 'row' },
      h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { await post(`/api/lending/titles/${b.id}/copies`, { count: 1 }); go(`/lending/title/${b.id}?t=${Date.now()}`); }) }, '＋ ', t('New copy')),
      h('button', { class: 'btn ghost small', type: 'button', onclick: () => copyDialog(null, b) }, '＋ ', t('Copy with its own barcode'))) : null),
    rows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, [t('Barcode'), t('Where'), t('Status'), t('On loan to'), ''].map((x) => h('th', null, x)))), h('tbody', null, rows))) : h('p', { class: 'muted' }, t('No copies')),
    b.timesLent ? h('p', { class: 'small muted' }, t('Lent {n} times so far.', { n: b.timesLent })) : null);
}

function copyDialog(c, b) {
  const code = h('input', { value: c?.barcode || '', maxlength: 40, required: true });
  const where = h('input', { value: c?.location || '', maxlength: 80 });
  const noteIn = h('input', { value: c?.note || '', maxlength: 300 });
  const close = modal(c ? t('Copy {code}', { code: c.barcode }) : t('Copy with its own barcode'), h('form', { class: 'stack', onsubmit: (e) => e.preventDefault() },
    field(t('Barcode'), code, t('Scan the label on the book.')), field(t('Where'), where), c ? field(t('Note'), noteIn) : null,
    h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'submit', onclick: act(async () => {
      if (c) await api('PUT', `/api/lending/copies/${c.id}`, { barcode: code.value, location: where.value, note: noteIn.value });
      else await post(`/api/lending/titles/${b.id}/copies`, { barcode: code.value, location: where.value });
      close(); go(`${location.hash.slice(1).split('?')[0]}?t=${Date.now()}`);
    }) }, t('Save')))));
}

function editDialog(b) {
  const keys = [['title', t('Title')], ['subtitle', t('Subtitle')], ['author', t('Author')], ['illustrator', t('Illustrator')], ['isbn', 'ISBN'], ['publisher', t('Publisher')], ['year', t('Year')],
    ['age', t('Age')], ['level', t('Reading level')], ['shelfmark', t('Shelf mark')], ['series', t('Series')], ['pages', t('Pages')], ['subjects', t('Subjects')]];
  const f = Object.fromEntries(keys.map(([k]) => [k, h('input', { value: b[k] ?? '' })]));
  f.lang = h('select', null, h('option', { value: '' }, '—'), Object.entries(LANG_NAMES()).map(([k, n]) => h('option', { value: k, selected: b.lang === k }, n)));
  f.summary = h('textarea', { rows: 4, maxlength: 2000 }, b.summary || '');
  f.price = h('input', { value: eurosIn(b.price), inputmode: 'decimal', maxlength: 8, placeholder: '7,99' });
  let coverFile = null; let removeCover = false;
  const coverLabel = h('span', null, b.cover ? t('Change the cover photo') : t('Take a photo of the cover'));
  const close = modal(t('Edit'), h('div', { class: 'stack' },
    h('div', { class: 'grid-2' }, keys.map(([k, l]) => field(l, f[k])), field(t('Language'), f.lang), field(t('Price (€)'), f.price, t('What it costs to replace – used if it is lost.'))), field(t('Summary'), f.summary),
    h('div', { class: 'row wrap' }, h('label', { class: 'btn ghost small' }, '📷 ', coverLabel, h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'sr-only', onchange: async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try { coverFile = (await upload('library_cover', file, 'cover')).id; coverLabel.textContent = t('Photo chosen ✓'); } catch (err) { toast(errorText(err), 'error'); }
    } })), b.cover ? h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { removeCover = e.target.checked; } }), ' ', t('No cover')) : null),
    h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'button', onclick: act(async () => {
      const body = Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value]));
      await api('PUT', `/api/lending/titles/${b.id}`, { ...body, coverFile: coverFile || undefined, removeCover });
      close(); go(`/lending/title/${b.id}?t=${Date.now()}`);
    }) }, t('Save')))), { wide: true });
}

function reviewsCard(b) {
  const mine = b.reviewList.find((r) => r.mine);
  const others = b.reviewList.filter((r) => !r.mine);
  const who = (r) => (r.name ? (r.year ? t('{name}, year {year}', { name: r.name, year: r.year }) : r.name) : r.year ? t('A reader in year {year}', { year: r.year }) : t('A reader'));
  return h('section', { class: 'card stack' }, h('h2', null, '⭐ ', t('What readers think')),
    others.length ? h('ul', { class: 'lib-reviews' }, others.map((r) => h('li', null, h('div', { class: 'lib-stars' }, starLine(r.stars)), r.body ? h('p', null, r.body) : null, h('div', { class: 'small muted' }, who(r), ' · ', fmtDate(r.createdAt))))) : h('p', { class: 'muted' }, t('No reviews yet.')),
    b.canReview ? reviewForm(b, mine) : null);
}

function reviewForm(b, mine) {
  let stars = mine?.stars || 0;
  const starBtns = h('div', { class: 'lib-star-pick', role: 'radiogroup', 'aria-label': t('Stars') });
  const draw = () => starBtns.replaceChildren(...[1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(n === stars), 'aria-label': t('{n} stars', { n }), class: n <= stars ? 'on' : '', onclick: () => { stars = n; draw(); } }, n <= stars ? '★' : '☆')));
  draw();
  const text = h('textarea', { rows: 3, maxlength: 1000, placeholder: t('What did you like? Who would enjoy it?'), 'aria-label': t('What did you like? Who would enjoy it?') }, mine?.body || '');
  const hide = h('input', { type: 'checkbox', checked: !!mine?.hideName });
  const status = mine ? { pending: ['⏳', t('The librarian will read your review soon.')], approved: ['✅', t('Everyone at school can read your review.')], rejected: ['✋', t('The librarian did not put your review up.')] }[mine.status] : null;
  return h('div', { class: 'stack lib-review-form' }, h('h3', null, mine ? t('Your review') : t('Write a review')),
    status ? h('p', { class: 'small' }, status[0], ' ', status[1], mine.note ? h('em', null, ' “', mine.note, '”') : '') : null,
    starBtns, text,
    h('label', { class: 'check small' }, hide, ' ', t('Don’t show my name')),
    h('p', { class: 'small muted' }, t('The librarian reads every review before other people can see it.')),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'button', onclick: act(async () => {
        if (!stars) return toast(t('Choose how many stars.'), 'error');
        const r = await post(`/api/lending/titles/${b.id}/review`, { stars, body: text.value, hideName: hide.checked });
        toast(r.status === 'approved' ? t('Saved.') : t('Thank you! The librarian will read it soon.'));
        go(`/lending/title/${b.id}?t=${Date.now()}`);
      }) }, mine ? t('Save') : t('Send my review')),
      mine ? h('button', { class: 'btn ghost', type: 'button', onclick: act(async () => { await api('DELETE', `/api/lending/reviews/${mine.id}`); go(`/lending/title/${b.id}?t=${Date.now()}`); }) }, t('Delete')) : null));
}

// ---- On loan ---------------------------------------------------------------------------------------------------------
async function loansTab(body, s) {
  const view = ['current', 'overdue', 'returned'].includes(query().view) ? query().view : 'overdue';
  const classId = query().class || '';
  const d = await get(`/api/lending/loans?view=${view}&classId=${classId}`);
  const classes = (state.me.classes || []).filter((c) => !c.archived);
  const link = (v, label) => h('a', { class: 'btn ' + (v === view ? 'primary' : 'ghost'), href: `#/lending?tab=loans&view=${v}&class=${classId}` }, label);
  const classSel = h('select', { 'aria-label': t('Class'), onchange: () => go(`/lending?tab=loans&view=${view}&class=${classSel.value}`) }, h('option', { value: '' }, t('All classes')), classes.map((c) => h('option', { value: c.id, selected: String(c.id) === classId }, c.name)));
  body.append(
    h('div', { class: 'row wrap' }, link('overdue', `⚠️ ${t('Late')} (${d.counts.overdue})`), link('current', `📅 ${t('On loan')} (${d.counts.current})`), link('returned', `↩ ${t('Brought back')}`), classSel,
      view === 'overdue' && d.loans.length ? h('button', { class: 'btn ghost', type: 'button', onclick: act(async () => {
        if (!await confirmBox(t('Send a short reminder to the families of {n} pupils with late books?', { n: new Set(d.loans.filter((l) => l.borrower?.role === 'pupil').map((l) => l.borrower.id)).size }))) return;
        const r = await post('/api/lending/remind', {}); toast(t('{n} reminders sent.', { n: r.sent }));
      }) }, '✉️ ', t('Remind families')) : null,
      h('a', { class: 'btn ghost', href: '/api/lending/export?what=loans&open=1', download: '' }, '⬇ CSV')),
    d.loans.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', null, h('tr', null, [t('Book ##noun'), t('Borrower'), t('Class'), t('Lent'), view === 'returned' ? t('Brought back') : t('Due back'), ''].map((x) => h('th', null, x)))),
      h('tbody', null, d.loans.map((l) => h('tr', { class: l.overdue ? 'lib-late-row' : '' },
        h('td', null, h('a', { href: `#/lending/title/${l.titleId}` }, l.title), ' ', h('span', { class: 'small muted' }, l.barcode)),
        h('td', null, l.borrower?.name || h('em', { class: 'muted' }, t('a former pupil'))), h('td', null, l.borrower?.className || ''),
        h('td', null, fmtDate(l.issuedAt)), h('td', null, view === 'returned' ? fmtDate(l.returnedAt) : [fmtDate(l.due), l.renewals ? h('span', { class: 'small muted' }, ` ↻${l.renewals}`) : '', l.remindedAt ? h('span', { class: 'small muted', title: t('Reminder sent {date}', { date: fmtDate(l.remindedAt) }) }, ' ✉️') : '']),
        h('td', null, view === 'returned' ? '' : h('span', { class: 'row' },
          h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { await post(`/api/lending/loans/${l.id}/renew`, { force: true }); go(`/lending?tab=loans&view=${view}&class=${classId}&t=${Date.now()}`); }) }, '↻ ', t('Renew')),
          h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { await post('/api/lending/return', { loanId: l.id }); go(`/lending?tab=loans&view=${view}&class=${classId}&t=${Date.now()}`); }) }, '↩ ', t('Take back')),
          l.copyId ? h('button', { class: 'btn ghost small', type: 'button', onclick: () => lostDialog({ copyId: l.copyId, barcode: l.barcode, title: l.title, titleId: l.titleId, borrower: l.borrower?.name, settings: s.settings }) }, '📕 ', t('Lost')) : null)))))))
      : h('div', { class: 'empty' }, view === 'overdue' ? t('No late books. 🎉') : t('Nothing here.')));
}

// ---- Reviews to approve -------------------------------------------------------------------------------------------------
async function reviewsTab(body) {
  const status = ['pending', 'approved', 'rejected'].includes(query().status) ? query().status : 'pending';
  const { reviews } = await get(`/api/lending/reviews?status=${status}`);
  const link = (v, label) => h('a', { class: 'btn ' + (v === status ? 'primary' : 'ghost'), href: `#/lending?tab=reviews&status=${v}` }, label);
  const shown = (r) => (r.shownAs.name ? r.shownAs.name : t('A reader')) + (r.shownAs.year ? `, ${t('year {year}', { year: r.shownAs.year })}` : '');
  body.append(h('div', { class: 'row wrap' }, link('pending', '⏳ ' + t('To read')), link('approved', '✅ ' + t('Approved')), link('rejected', '✋ ' + t('Not approved'))),
    h('p', { class: 'small muted' }, t('Only approved reviews can be seen by other pupils, staff and families. Pupils whose families have not agreed to share their work are shown without their name.')),
    reviews.length ? h('div', { class: 'stack' }, reviews.map((r) => {
      const noteIn = h('input', { maxlength: 300, placeholder: t('A short note for the reader (optional)'), value: r.note || '' });
      return h('div', { class: 'card stack small-gap' },
        h('div', { class: 'row between wrap' }, h('a', { href: `#/lending/title/${r.titleId}` }, h('strong', null, r.title)), h('span', { class: 'lib-stars' }, starLine(r.stars))),
        r.body ? h('p', { class: 'lib-review-body' }, markFlags(r.body, r.flags)) : h('p', { class: 'muted' }, t('Stars only, no words.')),
        r.flags.length ? h('p', { class: 'small notice' }, '🔎 ', t('Words to look at: {list}', { list: r.flags.map((f) => f.word).join(', ') })) : null,
        h('div', { class: 'small muted' }, t('By {name}', { name: `${r.author?.name || '?'}${r.author?.className ? ' (' + r.author.className + ')' : ''}` }), ' · ', t('Shown as: {name}', { name: shown(r) }), ' · ', fmtDate(r.updatedAt)),
        h('div', { class: 'row wrap' }, noteIn,
          status !== 'approved' ? h('button', { class: 'btn primary small', type: 'button', onclick: act(async () => { await post(`/api/lending/reviews/${r.id}/decide`, { approve: true, note: noteIn.value }); go(`/lending?tab=reviews&status=${status}&t=${Date.now()}`); }) }, '✅ ', t('Approve')) : null,
          status !== 'rejected' ? h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { await post(`/api/lending/reviews/${r.id}/decide`, { approve: false, note: noteIn.value }); go(`/lending?tab=reviews&status=${status}&t=${Date.now()}`); }) }, '✋ ', status === 'approved' ? t('Take it down') : t('Do not approve')) : null));
    })) : h('div', { class: 'empty' }, status === 'pending' ? t('No reviews waiting.') : t('Nothing here.')));
}
function markFlags(text, flags) {
  if (!flags.length) return text;
  const words = flags.map((f) => f.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return String(text).split(new RegExp(`(${words.join('|')})`, 'gi')).map((part, i) => (i % 2 ? h('mark', null, part) : part));
}

// ---- Import and export --------------------------------------------------------------------------------------------------
const FIELD_LABEL = () => ({ isbn: 'ISBN', title: t('Title'), subtitle: t('Subtitle'), author: t('Author'), illustrator: t('Illustrator'), publisher: t('Publisher'), year: t('Year'), lang: t('Language'), age: t('Age'),
  level: t('Reading level'), shelfmark: t('Shelf mark'), series: t('Series'), pages: t('Pages'), summary: t('Summary'), subjects: t('Subjects'), extId: t('Record number in the old system'), barcode: t('Book barcode'),
  location: t('Where'), status: t('Status'), borrower: t('Borrower (full name)'), firstName: t('First name'), lastName: t('Last name'), card: t('Library card number'), className: t('Class'), issued: t('Date lent'), due: t('Due date') });
const KIND_LABEL = () => ({ catalogue: t('Books and copies'), loans: t('Books on loan now'), cards: t('Library card numbers') });
const PROBLEM = () => ({ no_title: t('no title'), barcode_used: t('this barcode belongs to another book'), borrower_not_found: t('nobody with this name'), borrower_ambiguous: t('several people with this name – add the class'),
  copy_not_found: t('no copy with this barcode'), already_on_loan: t('already on loan'), card_used: t('this card number belongs to someone else') });

async function transferTab(body) {
  const area = h('div', { class: 'stack' });
  const file = h('input', { type: 'file', class: 'sr-only', accept: '.csv,.txt,.tsv,.xlsx,.mrc,.marc,.xml,.dat' });
  body.append(
    h('section', { class: 'card stack' }, h('h2', null, '⬆ ', t('Import')),
      h('p', null, t('Bring in a whole library from another system, for example Reading Cloud: export the catalogue with its copies (barcodes) as a CSV or Excel file, or as MARC 21 (.mrc) or MARCXML. Books on loan and library card numbers can be imported the same way.')),
      h('p', { class: 'small muted' }, t('Nothing changes until you have checked the columns and pressed Import. Books already here (same ISBN) get the new copies; what you have written here is kept.')),
      h('label', { class: 'btn primary' }, '📂 ', t('Choose a file'), file), area),
    h('section', { class: 'card stack' }, h('h2', null, '⬇ ', t('Export')),
      h('p', null, t('For another library system, for a backup, or to look at in a spreadsheet.')),
      h('div', { class: 'row wrap' },
        h('a', { class: 'btn ghost', href: '/api/lending/export?what=catalogue', download: '' }, t('Books and copies (CSV)')),
        h('a', { class: 'btn ghost', href: '/api/lending/export?what=marc', download: '' }, 'MARC 21 (.mrc)'),
        h('a', { class: 'btn ghost', href: '/api/lending/export?what=marcxml', download: '' }, 'MARCXML'),
        h('a', { class: 'btn ghost', href: '/api/lending/export?what=loans', download: '' }, t('Loans (CSV)')),
        h('a', { class: 'btn ghost', href: '/api/lending/export?what=reviews', download: '' }, t('Reviews (CSV)')),
        h('a', { class: 'btn ghost', href: '/api/lending/export?what=cards', download: '' }, t('Library cards (CSV)')),
        h('a', { class: 'btn primary', href: '/api/lending/export?what=all', download: '' }, '📦 ', t('Everything (ZIP)'))),
      h('p', { class: 'small muted' }, t('Loans, reviews and library cards contain pupils’ names: keep these files safe and delete them when you no longer need them.'))));
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    area.replaceChildren(h('p', { class: 'muted' }, '⏳ ', t('Reading the file…')));
    let pv;
    try { pv = await uploadTo(`/api/lending/import/preview?name=${encodeURIComponent(f.name)}`, f); } catch (e) { area.replaceChildren(h('p', { class: 'notice' }, errorText(e))); return; }
    file.value = '';
    importPreview(area, pv);
  });
}

function importPreview(area, pv) {
  const run = async (payload) => {
    const r = await post('/api/lending/import/run', { token: pv.token, ...payload });
    const c = r.counts;
    const line = [c.titles !== undefined && t('{n} new books', { n: c.titles }), c.updated && t('{n} books completed', { n: c.updated }), c.copies !== undefined && t('{n} copies added', { n: c.copies }),
      c.copiesKept && t('{n} copies were already here', { n: c.copiesKept }), c.loans !== undefined && t('{n} loans added', { n: c.loans }), c.cards !== undefined && t('{n} library cards', { n: c.cards }), c.skipped && t('{n} rows left out', { n: c.skipped })].filter(Boolean).join(' · ');
    area.replaceChildren(h('p', { class: 'notice' }, '✅ ', line),
      r.problems.length ? h('details', { open: true }, h('summary', null, t('Rows left out')), h('ul', { class: 'small' }, r.problems.map((p) => h('li', null, t('Row {n}', { n: p.row }), ': ', PROBLEM()[p.problem] || p.problem, p.value ? ` (${p.value})` : ''))),
        r.moreProblems ? h('p', { class: 'small muted' }, t('…and {n} more.', { n: r.moreProblems })) : null) : null,
      h('a', { class: 'btn ghost', href: '#/lending?tab=books' }, t('See the books')));
  };
  const options = () => {
    const nb = h('select', null, h('option', { value: 'new' }, t('give each a new barcode')), h('option', { value: 'skip' }, t('add the book without a copy')));
    return { el: h('label', { class: 'small' }, t('Rows without a book barcode:'), ' ', nb), get: () => ({ noBarcode: nb.value }) };
  };
  if (pv.format === 'marc' || pv.format === 'marcxml') {
    const o = options();
    area.replaceChildren(h('p', null, t('{n} records in this file, {m} copies with a barcode.', { n: pv.records, m: pv.withBarcode })),
      h('ul', { class: 'small' }, pv.sample.map((s) => h('li', null, s.title, s.author ? ` – ${s.author}` : '', s.barcode ? ` · ${s.barcode}` : ''))),
      o.el, h('button', { class: 'btn primary', type: 'button', onclick: act(() => run({ kind: 'catalogue', ...o.get() })) }, '⬆ ', t('Import')));
    return;
  }
  let kind = pv.kind;
  const mapBox = h('div', { class: 'grid-2' });
  const sels = {};
  const kindSel = h('select', { onchange: () => { kind = kindSel.value; drawMap(); } }, Object.entries(KIND_LABEL()).map(([k, l]) => h('option', { value: k, selected: k === kind }, l)));
  const drawMap = () => {
    mapBox.replaceChildren(...pv.fields[kind].map((f) => {
      sels[f] = h('select', null, h('option', { value: -1 }, '—'), pv.columns.map((c, i) => h('option', { value: i, selected: pv.mappings[kind][f] === i }, c || `#${i + 1}`)));
      return field(FIELD_LABEL()[f] || f, sels[f]);
    }));
  };
  drawMap();
  const o = options();
  area.replaceChildren(
    field(t('What is in this file?'), kindSel),
    h('p', { class: 'small muted' }, t('{n} rows. Check which column holds what (guessed from the column names):', { n: pv.rows })),
    mapBox,
    h('details', null, h('summary', { class: 'small' }, t('The first rows')), h('div', { class: 'table-wrap' }, h('table', { class: 'table small' }, h('thead', null, h('tr', null, pv.columns.map((c) => h('th', null, c)))),
      h('tbody', null, pv.sample.map((r) => h('tr', null, r.map((c) => h('td', null, c)))))))),
    o.el,
    h('button', { class: 'btn primary', type: 'button', onclick: act(() => run({ kind, mapping: Object.fromEntries(Object.entries(sels).filter(([f]) => pv.fields[kind].includes(f)).map(([f, s]) => [f, Number(s.value)])), ...o.get() })) }, '⬆ ', t('Import')));
}

// ---- Settings ----------------------------------------------------------------------------------------------------------
async function settingsTab(body, s) {
  const v = s.settings;
  const num = (val, min, max) => h('input', { type: 'number', min, max, value: val });
  const loanDays = num(v.loanDays, 1, 120); const maxLoans = num(v.maxLoans, 1, 20); const maxRen = num(v.maxRenewals, 0, 10);
  const pupilsRenew = h('input', { type: 'checkbox', checked: v.pupilsRenew });
  const maxRes = num(v.maxReservations, 0, 20); const holdDays = num(v.holdDays, 1, 60);
  const prefix = h('input', { value: v.barcodePrefix, maxlength: 6 }); const next = num(v.nextBarcode, 1, 9999999);
  const chargeLost = h('input', { type: 'checkbox', checked: v.chargeLost });
  const lostFee = h('input', { value: eurosIn(v.lostFee), inputmode: 'decimal', maxlength: 8 }); const defPrice = h('input', { value: eurosIn(v.defaultPrice), inputmode: 'decimal', maxlength: 8 });
  const src = s.sources.map((x) => [x.key, h('input', { type: 'checkbox', checked: v.sources.includes(x.key) }), x.name]);
  body.append(h('form', { class: 'card stack', onsubmit: (e) => e.preventDefault() },
    h('div', { class: 'grid-2' }, field(t('Days a book may stay at home'), loanDays, t('Due dates on a Saturday or Sunday move to the Monday.')), field(t('Books a pupil may have at once'), maxLoans),
      field(t('Times a loan may be renewed'), maxRen), h('label', { class: 'check' }, pupilsRenew, ' ', t('Pupils may renew their own books')),
      field(t('Books a pupil may reserve at once'), maxRes, t('0 switches reservations off.')), field(t('Days a reserved book waits on the pile'), holdDays)),
    h('fieldset', { class: 'stack small-gap' }, h('legend', null, t('Where to look up an ISBN')),
      h('p', { class: 'small muted' }, t('Only the ISBN is sent, from the school’s server – never who is borrowing or who is asking. Covers are copied to the school’s server.')),
      src.map(([, box, name]) => h('label', { class: 'check' }, box, ' ', name))),
    h('fieldset', { class: 'stack small-gap' }, h('legend', null, t('Lost and damaged books')),
      h('label', { class: 'check' }, chargeLost, ' ', t('Ask families to pay for a book lost while their child had it')),
      h('div', { class: 'grid-2' }, field(t('Admin fee on top (€)'), lostFee, t('The same for every lost book; 0 for none.')), field(t('Price for books without one (€)'), defPrice, t('Used when a book has no price written in.'))),
      h('p', { class: 'small muted' }, t('Dyson-Nestbox takes no money: it tells the parents who get the school’s bills what to pay, and you mark it paid or waived under Lost books. For a damaged book you choose each time.'))),
    h('div', { class: 'grid-2' }, field(t('Barcode labels start with'), prefix), field(t('Next label number'), next)),
    h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'submit', onclick: act(async () => {
      await api('PUT', '/api/lending/settings', { loanDays: loanDays.value, maxLoans: maxLoans.value, maxRenewals: maxRen.value, pupilsRenew: pupilsRenew.checked, maxReservations: maxRes.value, holdDays: holdDays.value, sources: src.filter(([, b]) => b.checked).map(([k]) => k), barcodePrefix: prefix.value, nextBarcode: next.value,
        chargeLost: chargeLost.checked, lostFee: lostFee.value || '0', defaultPrice: defPrice.value || '0' });
      toast(t('Saved.'));
    }) }, t('Save')))));
}

// ---- Printing: labels and library cards ---------------------------------------------------------------------------------
export async function labelsPage(main) {
  const q = query();
  const { labels } = await get(`/api/lending/labels?${new URLSearchParams(q.titleIds ? { titleIds: q.titleIds } : { days: q.days || 7 })}`);
  const school = state.me.school?.name || '';
  main.append(h('div', { class: 'row between wrap no-print' }, h('a', { class: 'btn ghost', href: '#/lending?tab=books' }, '← ', t('Back')), h('h1', null, '🏷️ ', t('Barcode labels')),
    h('button', { class: 'btn primary', type: 'button', onclick: () => window.print() }, '🖨 ', t('Print'))),
  h('p', { class: 'small muted no-print' }, t('Print on plain paper or sticker sheets, cut out and stick inside the cover. Every USB barcode scanner can read these (Code 39).')),
  labels.length ? h('div', { class: 'lib-labels' }, labels.map((l) => h('div', { class: 'lib-label' },
    h('div', { class: 'lib-label-top' }, h('span', null, school), h('strong', null, l.shelfmark || '')),
    h('div', { class: 'lib-label-title' }, l.title),
    code39Ok(l.barcode) ? code39Svg(l.barcode) : h('div', { class: 'lib-label-code' }, l.barcode)))) : h('div', { class: 'empty' }, t('No new copies this week.')));
}

function cardsDialog(classId) {
  const classes = (state.me.classes || []).filter((c) => !c.archived);
  const sel = h('select', null, classes.map((c) => h('option', { value: c.id, selected: String(c.id) === String(classId || '') }, c.name)));
  const layout = h('select', null, h('option', { value: 'list' }, t('Class barcode list (one sheet for the library)')), h('option', { value: 'cards' }, t('A card for each pupil')));
  const close = modal(t('Library cards'), h('div', { class: 'stack' },
    h('p', null, t('Pupils scan their name at the desk or at the self-service station. Pupils without a number get one; cards and lists show the same barcodes.')),
    field(t('Class'), sel), field(t('Print as'), layout),
    h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'button', onclick: () => { close(); go(`/lending/cards?classId=${sel.value}&layout=${layout.value}`); } }, t('Show')))));
}
export async function cardsPage(main) {
  const { cards, school, guessable } = await get(`/api/lending/cards?classId=${encodeURIComponent(query().classId || '')}&make=1`);
  // 1.25.0: cards with old, guessable numbers (P00042, or imported numbers in a row) get random ones before printing
  if (guessable) {
    const re = h('button', { class: 'btn primary', type: 'button' }, '🔀 ', t('Give these cards new numbers'));
    re.addEventListener('click', async () => {
      if (!(await confirmBox(t('Give {n} cards in this class new random numbers? The old cards and class lists stop working at the station, so print the new ones.', { n: guessable }), { ok: t('New numbers') }))) return;
      await post('/api/lending/cards/reissue', { classId: Number(query().classId) });
      go(`/lending/cards?classId=${query().classId}&layout=${query().layout || ''}&t=${Date.now()}`);
    });
    main.append(h('div', { class: 'notice row between wrap no-print' }, h('span', null, '⚠️ ', t('{n} cards in this class have old or imported numbers that may be easy to guess. Anyone at the self-service station could type one and borrow in that child’s name.', { n: guessable })), re));
  }
  main.append(h('div', { class: 'row between wrap no-print' }, h('a', { class: 'btn ghost', href: '#/lending?tab=books' }, '← ', t('Back')), h('h1', null, '🪪 ', query().layout === 'list' ? t('Class barcode list') : t('Library cards')),
    h('button', { class: 'btn primary', type: 'button', onclick: () => window.print() }, '🖨 ', t('Print'))),
  query().layout === 'list' && cards.length ? h('div', { class: 'stack' },
    h('div', { class: 'lib-classhead' }, h('h2', null, '📚 ', cards[0].className), h('span', null, school, ' · ', t('Scan your name'))),
    h('table', { class: 'lib-classlist' }, h('tbody', null, cards.map((c) => h('tr', null, h('td', { class: 'name' }, c.avatar || '', ' ', c.firstName, ' ', h('span', { class: 'small' }, c.name.split(' ').slice(1).join(' '))),
      h('td', null, code39Ok(c.card) ? code39Svg(c.card, { height: 34 }) : h('div', { class: 'lib-label-code' }, c.card))))))) :
  cards.length ? h('div', { class: 'lib-cards' }, cards.map((c) => h('div', { class: 'lib-cardprint' },
    h('div', { class: 'lib-cardprint-top' }, '📚 ', school), h('div', { class: 'lib-cardprint-name' }, c.avatar || '', ' ', c.name), h('div', { class: 'small' }, c.className),
    code39Ok(c.card) ? code39Svg(c.card) : h('div', { class: 'lib-label-code' }, c.card)))) : h('div', { class: 'empty' }, t('No pupils in this class.')));
}

// ---- Pupils: My library ---------------------------------------------------------------------------------------------------
export async function myLibrary(main) {
  const tab = query().tab === 'find' ? 'find' : 'mine';
  main.append(h('h1', null, '🏫 ', t('School library')),
    h('nav', { class: 'tabs', role: 'tablist' },
      h('a', { class: 'tab' + (tab === 'mine' ? ' on' : ''), role: 'tab', 'aria-selected': String(tab === 'mine'), href: '#/my-library' }, '📚 ', t('My books')),
      h('a', { class: 'tab' + (tab === 'find' ? ' on' : ''), role: 'tab', 'aria-selected': String(tab === 'find'), href: '#/my-library?tab=find' }, '🔎 ', t('Find a book'))));
  if (tab === 'find') return catalogue(main);
  const d = await get('/api/lending/mine');
  main.append(
    h('section', { class: 'card stack' }, h('h2', null, '🎒 ', t('Books I have now')),
      d.current.length ? h('div', { class: 'lib-shelf' }, d.current.map((l) => h('div', { class: 'lib-shelf-item' + (l.overdue ? ' late' : '') },
        h('a', { href: `#/lending/title/${l.titleId}` }, cover(l)), h('strong', null, l.title), dueLine(l),
        d.canRenew && l.renewals < d.maxRenewals ? h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { const r = await post(`/api/lending/loans/${l.id}/renew`, {}); toast(t('Due back {date}', { date: fmtDate(r.loan.due) })); go(`/my-library?t=${Date.now()}`); }) }, '↻ ', t('Keep it longer')) : null)))
        : h('p', { class: 'muted' }, t('You have no library books at the moment.'))),
    d.reservations.length ? h('section', { class: 'card stack' }, h('h2', null, '📥 ', t('Books I reserved')), reservationList(d.reservations, true)) : null,
    d.toReview.length ? h('section', { class: 'card stack' }, h('h2', null, '⭐ ', t('Tell others what you thought')),
      h('div', { class: 'lib-shelf' }, d.toReview.map((x) => h('a', { class: 'lib-shelf-item', href: `#/lending/title/${x.titleId}` }, cover(x), h('strong', null, x.title), h('span', { class: 'small' }, t('Write a review')))))) : null,
    h('section', { class: 'card stack' }, h('h2', null, '📖 ', t('Books I have read')),
      d.history.length ? h('ul', { class: 'lib-history' }, d.history.map((x) => h('li', null, h('a', { href: `#/lending/title/${x.titleId}` }, x.title), x.author ? h('span', { class: 'small muted' }, ` – ${x.author}`) : null, h('span', { class: 'small muted' }, ' · ', fmtDate(x.returnedAt)))))
        : h('p', { class: 'muted' }, t('Books you bring back will be listed here.'))),
    d.reviews.length ? h('section', { class: 'card stack' }, h('h2', null, '✍️ ', t('My reviews')),
      h('ul', { class: 'lib-history' }, d.reviews.map((r) => h('li', null, h('a', { href: `#/lending/title/${r.titleId}` }, r.title), ' ', h('span', { class: 'lib-stars' }, starLine(r.stars)), ' ',
        h('span', { class: 'tag ' + (r.status === 'approved' ? 'st-approved' : r.status === 'pending' ? 'st-pending' : 'st-returned') }, { approved: t('Everyone can read it'), pending: t('Waiting for the librarian'), rejected: t('Not put up') }[r.status]))))) : null,
    d.card && code39Ok(d.card) ? h('details', { class: 'card' }, h('summary', null, '🪪 ', t('My library card')), h('div', { class: 'lib-mycard' }, code39Svg(d.card))) : null);
}

// ---- Families: the library card on the child's page --------------------------------------------------------------------
export async function parentLibrary(childId, firstName) {
  if (!lendingOn()) return null;
  const d = await get(`/api/lending/child/${childId}`).catch(() => null);
  if (!d || (!d.current.length && !d.history.length && !d.reservations?.length && !d.charges?.length)) return null;
  const toPay = (d.charges || []).filter((c) => c.status === 'open');
  const late = d.current.filter((l) => l.overdue).length;
  return h('details', { class: 'card', open: !!d.current.length },
    h('summary', null, '🏫 ', t('Library books'), d.current.length ? h('span', { class: 'badge' }, String(d.current.length)) : null, late || toPay.length ? ' ⚠️' : ''),
    toPay.length ? h('div', { class: 'notice stack small-gap' }, h('strong', null, '💶 ', t('The school asks you to pay for a lost or damaged book:')),
      h('ul', null, toPay.map((c) => h('li', null, c.title, ' – ', reasonName(c.reason), ': ', h('strong', null, money(c.total)), c.fee ? h('span', { class: 'small muted' }, ` (${t('book {a} + admin fee {b}', { a: money(c.price), b: money(c.fee) })})`) : null))),
      h('p', { class: 'small' }, t('The school will tell you how to pay. If the book turns up, please bring it back – then you no longer have to pay.'))) : null,
    d.current.length ? h('div', { class: 'stack small-gap' }, h('strong', null, t('{name} has these books at home:', { name: firstName })),
      h('ul', { class: 'lib-loans' }, d.current.map((l) => h('li', { class: 'row' }, cover(l, 'lib-cover tiny'), h('span', null, h('a', { href: `#/lending/title/${l.titleId}` }, l.title), l.author ? h('span', { class: 'small muted' }, ` – ${l.author}`) : null, h('br'), dueLine(l))))),
      late ? h('p', { class: 'small notice' }, t('Please help {name} bring late books back to school.', { name: firstName })) : null)
      : h('p', { class: 'small muted' }, t('{name} has no library books at home at the moment.', { name: firstName })),
    d.history.length ? h('details', null, h('summary', null, t('Read before ({n})', { n: d.history.length })),
      h('ul', { class: 'lib-history' }, d.history.map((x) => h('li', null, h('a', { href: `#/lending/title/${x.titleId}` }, x.title), x.author ? h('span', { class: 'small muted' }, ` – ${x.author}`) : null, h('span', { class: 'small muted' }, ' · ', fmtDate(x.returnedAt)))))) : null,
    d.reservations?.length ? h('div', { class: 'stack small-gap' }, h('strong', null, t('Reserved:')), reservationList(d.reservations, false)) : null,
    d.reviews.length ? h('details', null, h('summary', null, t('{name}’s reviews ({n})', { name: firstName, n: d.reviews.length })),
      h('ul', { class: 'lib-history' }, d.reviews.map((r) => h('li', null, r.title, ' ', h('span', { class: 'lib-stars' }, starLine(r.stars)), r.body ? h('div', { class: 'small' }, r.body) : null)))) : null);
}

export const staffCanSee = () => isStaffRole(state.me?.user?.role) && lendingOn();
export { isLib };

// ---- 1.21.0: reservations ---------------------------------------------------------------------------------------------------
function reserveBox(b) {
  if (!b.canReserve || b.haveIt) return null;
  const box = h('div', { class: 'row wrap' });
  const draw = (res) => {
    if (res) {
      box.replaceChildren(h('span', { class: 'tag ' + (res.status === 'ready' ? 'st-approved' : 'st-pending') }, res.status === 'ready' ? '📥 ' + t('Waiting for you at the library') : '⏳ ' + t('Reserved – number {n} in the queue', { n: res.position })),
        h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { await api('DELETE', `/api/lending/reservations/${res.id}`); toast(t('Reservation cancelled.')); draw(null); }) }, t('Cancel the reservation')));
    } else {
      box.replaceChildren(h('button', { class: 'btn primary', type: 'button', onclick: act(async () => {
        const r = await post(`/api/lending/titles/${b.id}/reserve`);
        toast(r.onShelf ? t('Reserved. The librarian will put a copy aside for you.') : t('Reserved. You will get the next copy that comes back.'));
        draw(r.reservation);
      }) }, '📥 ', t('Reserve this book')));
    }
  };
  draw(b.myReservation);
  return box;
}

function reservationList(list, canCancel) {
  return h('ul', { class: 'lib-history' }, list.map((r) => h('li', null, h('a', { href: `#/lending/title/${r.titleId}` }, r.title), ' ',
    h('span', { class: 'tag ' + (r.status === 'ready' ? 'st-approved' : 'st-pending') }, r.status === 'ready' ? t('Waiting at the library') : t('Number {n} in the queue', { n: r.position })),
    canCancel ? [' ', h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { await api('DELETE', `/api/lending/reservations/${r.id}`); go(`/my-library?t=${Date.now()}`); }) }, t('Cancel'))] : null)));
}

async function reservationsTab(body) {
  const d = await get('/api/lending/reservations');
  const reload = () => go(`/lending?tab=reservations&t=${Date.now()}`);
  const who = (r) => [r.borrower?.name || '?', r.borrower?.className ? `(${r.borrower.className})` : ''].join(' ');
  body.append(
    h('p', { class: 'small muted' }, t('A book that comes back goes on the reserved pile for the first person waiting, and their family is told. Not collected within {n} days, it goes to the next person or back on the shelf.', { n: d.holdDays })),
    h('section', { class: 'card stack' }, h('h2', null, '📥 ', t('On the reserved pile ({n})', { n: d.ready.length })),
      d.ready.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, [t('Book ##noun'), t('Barcode'), t('For'), t('Until'), ''].map((x) => h('th', null, x)))),
        h('tbody', null, d.ready.map((r) => h('tr', null, h('td', null, h('a', { href: `#/lending/title/${r.titleId}` }, r.title)), h('td', null, h('code', null, r.barcode)), h('td', null, who(r)), h('td', null, fmtDate(r.until)),
          h('td', null, h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { if (await confirmBox(t('Cancel this reservation? The book goes to the next person waiting, or back on the shelf.'))) { await api('DELETE', `/api/lending/reservations/${r.id}`); reload(); } }) }, t('Cancel')))))))) : h('p', { class: 'muted' }, t('Nothing on the pile.'))),
    h('section', { class: 'card stack' }, h('h2', null, '⏳ ', t('Waiting ({n})', { n: d.waiting.length })),
      d.waiting.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, [t('Book ##noun'), t('For'), t('Queue'), t('Since'), ''].map((x) => h('th', null, x)))),
        h('tbody', null, d.waiting.map((r) => h('tr', null, h('td', null, h('a', { href: `#/lending/title/${r.titleId}` }, r.title), r.shelfmark ? h('span', { class: 'small muted' }, ` ${r.shelfmark}`) : null), h('td', null, who(r)), h('td', null, `#${r.position}`), h('td', null, fmtDate(r.createdAt)),
          h('td', null, h('span', { class: 'row' },
            r.onShelf && r.position === 1 ? h('button', { class: 'btn primary small', type: 'button', onclick: act(async () => { const x = await post(`/api/lending/reservations/${r.id}/hold`, {}); toast(t('Take copy {code} off the shelf and put it on the reserved pile.', { code: x.barcode })); reload(); }) }, '📥 ', t('On the shelf – put it aside')) : null,
            h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { await api('DELETE', `/api/lending/reservations/${r.id}`); reload(); }) }, t('Cancel'))))))))) : h('p', { class: 'muted' }, t('Nobody is waiting for a book.'))));
}

// ---- 1.21.0: readers – what each child has borrowed ----------------------------------------------------------------------------
async function readersTab(body) {
  const classes = (state.me.classes || []).filter((c) => !c.archived);
  const classId = query().class || String(classes[0]?.id || '');
  const sel = h('select', { 'aria-label': t('Class'), onchange: () => go(`/lending?tab=readers&class=${sel.value}`) }, classes.map((c) => h('option', { value: c.id, selected: String(c.id) === classId }, c.name)));
  const { borrowers } = classId ? await get(`/api/lending/borrowers?classId=${classId}`) : { borrowers: [] };
  body.append(h('div', { class: 'row wrap' }, sel, classId ? h('button', { class: 'btn ghost', type: 'button', onclick: () => cardsDialog(classId) }, '🖨 ', t('Print the class barcode list')) : null),
    borrowers.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, [t('Name'), t('On loan'), t('Books read'), t('Reserved'), t('Library card')].map((x) => h('th', null, x)))),
      h('tbody', null, borrowers.map((b) => h('tr', null, h('td', null, h('a', { href: `#/lending/reader/${b.id}` }, b.avatar || '', ' ', b.name)), h('td', null, String(b.loans), b.overdue ? ' ⚠️' : ''), h('td', null, String(b.read)), h('td', null, String(b.reserved || '')), h('td', null, h('code', null, b.card || '–')))))))
      : h('div', { class: 'empty' }, t('No pupils in this class.')));
}

// ---- 1.22.0: lost and damaged books ------------------------------------------------------------------------------------------
function lostDialog({ copyId, barcode, title, price, titleId, borrower, settings = {} }) {
  const status = h('select', null, h('option', { value: 'lost' }, t('Lost')), h('option', { value: 'damaged' }, t('Damaged')));
  const ask = h('input', { type: 'checkbox', checked: !!settings.chargeLost });
  const priceIn = h('input', { value: eurosIn(price ?? settings.defaultPrice), inputmode: 'decimal', maxlength: 8 });
  const feeIn = h('input', { value: eurosIn(settings.lostFee || 0), inputmode: 'decimal', maxlength: 8 });
  const sum = h('strong');
  const cents = (el) => Math.round(parseFloat(String(el.value || '0').replace(',', '.')) * 100) || 0;
  const amounts = h('div', { class: 'grid-2' }, field(t('Price of the book (€)'), priceIn), field(t('Admin fee (€)'), feeIn));
  const draw = () => { amounts.hidden = !ask.checked; sum.textContent = ask.checked ? money(cents(priceIn) + cents(feeIn)) : ''; };
  status.addEventListener('change', () => { ask.checked = status.value === 'lost' && !!settings.chargeLost; feeIn.value = eurosIn(status.value === 'lost' ? settings.lostFee || 0 : 0); draw(); });
  [ask, priceIn, feeIn].forEach((el) => el.addEventListener('input', draw));
  if (price === undefined && titleId) get(`/api/lending/titles/${titleId}`).then((d) => { if (d.title.price) { priceIn.value = eurosIn(d.title.price); draw(); } }).catch(() => {});
  draw();
  const close = modal(t('Copy {code}', { code: barcode }), h('div', { class: 'stack' },
    h('p', null, h('strong', null, title), borrower ? h('span', { class: 'muted' }, ' – ', t('on loan to {name}', { name: borrower })) : null),
    field(t('What happened'), status),
    borrower ? h('label', { class: 'check' }, ask, ' ', t('Ask the family to pay')) : null, borrower ? amounts : null, borrower ? h('p', null, t('Total'), ': ', sum) : null,
    h('p', { class: 'small muted' }, t('The loan ends. If the book turns up and is scanned back in, it goes back on the shelf and an unpaid amount is cancelled.')),
    h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'button', onclick: act(async () => {
      const r = await api('PUT', `/api/lending/copies/${copyId}`, { status: status.value, charge: borrower && ask.checked ? { price: priceIn.value || '0', fee: feeIn.value || '0' } : false });
      close(); toast(r.charge ? t('Saved. The family is asked to pay {amount}.', { amount: money(r.charge.total) }) : t('Saved.'));
      go(`${location.hash.slice(1).split('?')[0]}?${new URLSearchParams({ ...query(), t: Date.now() })}`);
    }) }, t('Save')))));
}

function chargeTable(list, withPupil = true) {
  return h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('thead', null, h('tr', null, [withPupil ? t('Pupil') : null, t('Book'), t('Reason'), t('Amount'), t('Status'), withPupil ? '' : null].filter((x) => x !== null).map((x) => h('th', null, x)))),
    h('tbody', null, list.map((c) => {
      const setStatus = (st) => act(async () => { await api('PUT', `/api/lending/charges/${c.id}`, { status: st }); go(`${location.hash.slice(1).split('?')[0]}?${new URLSearchParams({ ...query(), t: Date.now() })}`); });
      return h('tr', null,
        withPupil ? h('td', null, c.pupil ? h('a', { href: `#/lending/reader/${c.pupil.id}` }, c.pupil.name) : '–', c.pupil?.className ? h('span', { class: 'small muted' }, ` · ${c.pupil.className}`) : null) : null,
        h('td', null, c.title || '–', c.barcode ? h('span', { class: 'small muted' }, ` ${c.barcode}`) : null, h('div', { class: 'small muted' }, fmtDate(c.createdAt))),
        h('td', null, reasonName(c.reason), c.note ? h('div', { class: 'small muted' }, c.note) : null),
        h('td', null, h('strong', null, money(c.total)), c.fee ? h('div', { class: 'small muted' }, t('book {a} + admin fee {b}', { a: money(c.price), b: money(c.fee) })) : null),
        h('td', null, chargeStatus(c.status), c.doneAt ? h('div', { class: 'small muted' }, fmtDate(c.doneAt)) : null),
        withPupil ? h('td', null, c.status === 'open' ? h('span', { class: 'row' },
          h('button', { class: 'btn ghost small', type: 'button', onclick: setStatus('paid') }, '✅ ', t('Paid')),
          h('button', { class: 'btn ghost small', type: 'button', onclick: setStatus('waived') }, t('Waive'))) :
          h('button', { class: 'btn ghost small', type: 'button', onclick: setStatus('open') }, t('Undo'))) : null);
    }))));
}

async function chargesTab(body) {
  const status = ['open', 'paid', 'waived', 'all'].includes(query().status) ? query().status : 'open';
  const d = await get(`/api/lending/charges?status=${status}`);
  const link = (v, label) => h('a', { class: 'btn ' + (v === status ? 'primary' : 'ghost'), href: `#/lending?tab=charges&status=${v}` }, label);
  body.append(
    h('div', { class: 'row wrap' }, link('open', `💶 ${t('To pay')} (${d.open.count})`), link('paid', '✅ ' + t('Paid')), link('waived', t('Waived')), link('all', t('All')),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => addChargeDialog() }, '＋ ', t('Ask a family to pay')),
      h('a', { class: 'btn ghost', href: '/api/lending/export?what=charges', download: '' }, '⬇ CSV')),
    d.open.count ? h('p', { class: 'small muted' }, t('Still to pay: {amount}', { amount: money(d.open.total) })) : null,
    h('p', { class: 'small muted' }, t('Mark a book lost from On loan or from the book’s page. The parents who get the school’s bills are told by e-mail and see it on their child’s page; the child does not.')),
    d.charges.length ? chargeTable(d.charges) : h('div', { class: 'empty' }, status === 'open' ? t('Nobody has anything to pay. 🎉') : t('Nothing here.')));
}

function addChargeDialog() {
  const q = h('input', { placeholder: t('Name or library card'), maxlength: 60 });
  const pick = h('select'); let pupils = [];
  q.addEventListener('input', async () => {
    if (q.value.trim().length < 2) return;
    pupils = (await get(`/api/lending/borrowers?q=${encodeURIComponent(q.value.trim())}`)).borrowers.filter((b) => b.role === 'pupil');
    pick.replaceChildren(...pupils.map((p) => h('option', { value: p.id }, `${p.name}${p.className ? ' · ' + p.className : ''}`)));
  });
  const title = h('input', { maxlength: 300 }); const reason = h('select', null, h('option', { value: 'damaged' }, t('Damaged')), h('option', { value: 'lost' }, t('Lost')), h('option', { value: 'other' }, t('Other')));
  const price = h('input', { inputmode: 'decimal', maxlength: 8 }); const fee = h('input', { inputmode: 'decimal', maxlength: 8, value: '0' }); const note = h('input', { maxlength: 300 });
  const close = modal(t('Ask a family to pay'), h('div', { class: 'stack' },
    h('div', { class: 'grid-2' }, field(t('Find the pupil'), q), field(t('Pupil'), pick)), field(t('Book'), title), field(t('Reason'), reason),
    h('div', { class: 'grid-2' }, field(t('Price of the book (€)'), price), field(t('Admin fee (€)'), fee)), field(t('Note'), note),
    h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'button', onclick: act(async () => {
      if (!pick.value) { q.focus(); return toast(t('Choose a pupil.'), 'error'); }
      await post('/api/lending/charges', { pupilId: Number(pick.value), title: title.value, reason: reason.value, price: price.value, fee: fee.value, note: note.value });
      close(); go(`/lending?tab=charges&t=${Date.now()}`);
    }) }, t('Save')))));
}

export async function readerPage(main, { id }) {
  const { borrower: b } = await get(`/api/lending/borrowers/${id}?full=1`);
  main.append(h('a', { class: 'btn ghost', href: '#/lending?tab=readers' }, '← ', t('Back')),
    h('h1', null, b.avatar || '', ' ', b.name), h('p', { class: 'muted' }, [b.className, b.card ? `🪪 ${b.card}` : ''].filter(Boolean).join(' · ')),
    h('section', { class: 'card stack' }, h('h2', null, t('Everything {name} has borrowed ({n})', { name: b.firstName, n: b.history.length })),
      b.history.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, [t('Book'), t('Lent'), t('Due back'), t('Brought back')].map((x) => h('th', null, x)))),
        h('tbody', null, b.history.map((l) => h('tr', { class: l.overdue ? 'lib-late-row' : '' }, h('td', null, h('a', { href: `#/lending/title/${l.titleId}` }, l.title), l.author ? h('span', { class: 'small muted' }, ` – ${l.author}`) : null),
          h('td', null, fmtDate(l.issuedAt)), h('td', null, fmtDate(l.due)), h('td', null, l.returnedAt ? fmtDate(l.returnedAt) : l.lost ? t('Lost') : h('strong', null, t('Has it now'))))))))
        : h('p', { class: 'muted' }, t('Nothing borrowed yet.'))),
    b.reservations.length ? h('section', { class: 'card stack' }, h('h2', null, '📥 ', t('Reserved')), reservationList(b.reservations, false)) : null,
    b.charges?.length ? h('section', { class: 'card stack' }, h('h2', null, '💶 ', t('Lost books')), chargeTable(b.charges, false)) : null,
    b.reviews.length ? h('section', { class: 'card stack' }, h('h2', null, '⭐ ', t('Reviews')), h('ul', { class: 'lib-history' }, b.reviews.map((r) => h('li', null, h('a', { href: `#/lending/title/${r.titleId}` }, r.title), ' ', h('span', { class: 'lib-stars' }, starLine(r.stars)), ' ', h('span', { class: 'small muted' }, { approved: t('Approved'), pending: t('To read'), rejected: t('Not approved') }[r.status]), r.body ? h('div', { class: 'small' }, r.body) : null)))) : null);
}

// ---- 1.21.0: the self-service station ---------------------------------------------------------------------------------------------
async function stationTab(body, s) {
  const { stations } = await get('/api/lending/kiosks');
  const name = h('input', { maxlength: 60, placeholder: t('For example Library computer') });
  const pin = h('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]{4,8}', maxlength: 8, autocomplete: 'new-password' });
  const days = h('select', null, h('option', { value: 0 }, t('Until tonight')), h('option', { value: 4 }, t('For 5 days')));
  body.append(
    h('section', { class: 'card stack' }, h('h2', null, '🖥️ ', t('Self-service station')),
      h('p', null, t('Children use the library themselves: to bring a book back they scan it; to borrow one they scan the book and then their name on the class barcode list (or their library card). A book someone has reserved is not lent: the screen asks them to put it on the reserved pile.')),
      h('ol', null, h('li', null, t('Print a class barcode list for each class (Readers tab) and keep them at the station.')), h('li', null, t('On the library computer, sign in, come to this page and start the station. Your own sign-in on that computer ends, and the computer can do nothing but the station.')), h('li', null, t('Close it in the evening with the PIN, or stop it from any computer below. It stops by itself at night.'))),
      h('div', { class: 'row wrap' }, h('a', { class: 'btn ghost', href: '#/kiosk' }, '👀 ', t('Try it here first'))),
      s.demo ? h('p', { class: 'notice' }, t('Starting a real station is not possible in the demo – use “Try it here first”.')) :
        h('form', { class: 'stack', onsubmit: (e) => e.preventDefault() },
          h('div', { class: 'grid-2' }, field(t('Name of this computer'), name), field(t('PIN to close the station (4 to 8 digits)'), pin), field(t('Keep it running'), days)),
          h('div', { class: 'row end' }, h('button', { class: 'btn primary', type: 'submit', onclick: act(async () => {
            if (!/^\d{4,8}$/.test(pin.value)) { pin.focus(); return toast(t('Choose a PIN of 4 to 8 digits.'), 'error'); }
            if (!await confirmBox(t('Start the station on this computer? You will be signed out here, and this computer will only show the library station.'))) return;
            await post('/api/lending/kiosks', { name: name.value, pin: pin.value, days: Number(days.value) });
            location.href = '/#/kiosk';
            location.reload();
          }) }, '▶ ', t('Start the station on this computer'))))),
    h('section', { class: 'card stack' }, h('h2', null, t('Stations running now')),
      stations.length ? h('ul', { class: 'lib-history' }, stations.map((k) => h('li', null, h('strong', null, k.name || t('Station')), ' · ', t('started by {name}', { name: k.startedBy || '?' }), ' · ', t('until {date}', { date: fmtDate(k.expires) }),
        k.lastSeen ? h('span', { class: 'small muted' }, ' · ', t('last used {date}', { date: fmtDate(k.lastSeen) })) : null, ' ',
        h('button', { class: 'btn ghost small', type: 'button', onclick: act(async () => { await api('DELETE', `/api/lending/kiosks/${k.id}`); go(`/lending?tab=station&t=${Date.now()}`); }) }, '⏹ ', t('Stop'))))) : h('p', { class: 'muted' }, t('No station is running.'))));
}
