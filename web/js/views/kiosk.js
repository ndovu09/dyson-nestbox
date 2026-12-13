// The library's self-service station (1.21.0): a screen children use themselves. Scan a book to bring it back;
// scan a book and then your name (from the class barcode list or a library card) to borrow it. Books reserved for
// someone else go on the reserved pile. It shows nothing else and leads nowhere else.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, state, setLang, fmtDate, errorText, modal } from '../core.js';
import { readImage } from '../barcode.js';

const RESET_MS = 7000; // a result stays this long
const READER_MS = 30000; // a name stays chosen this long
const LANGS = [['en', 'English'], ['fr', 'Français'], ['de', 'Deutsch'], ['lb', 'Lëtzebuergesch']];

let audio;
function sound(kind) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === 'ok' ? [660, 880] : kind === 'warn' ? [520, 390] : [440];
    notes.forEach((f, i) => {
      const o = audio.createOscillator(); const g = audio.createGain();
      o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, audio.currentTime + i * 0.13);
      g.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + i * 0.13 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + i * 0.13 + 0.12);
      o.connect(g).connect(audio.destination); o.start(audio.currentTime + i * 0.13); o.stop(audio.currentTime + i * 0.13 + 0.14);
    });
  } catch {}
}

/** Draws the station into the whole window. */
export async function kioskScreen(root) {
  let info;
  try { info = (await get('/api/kiosk')).kiosk; } catch (e) {
    root.replaceChildren(h('div', { class: 'kiosk' }, h('div', { class: 'kiosk-main' }, h('div', { class: 'kiosk-msg' }, h('div', { class: 'kiosk-big' }, '🔒'), h('h1', null, t('This station is not running')), h('p', null, t('A librarian can start it from the School library page.')), h('a', { class: 'btn primary', href: '/' }, t('Sign in'))))));
    return;
  }
  document.title = t('School library') + ' · Dyson-Nestbox';
  let reader = null; let readerTimer = null;
  let pending = null; let resetTimer = null;
  let busy = false;
  const input = h('input', { class: 'kiosk-input', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': t('Scan a book or your name') });
  const stage = h('div', { class: 'kiosk-main', 'aria-live': 'polite' });
  const clock = h('span', { class: 'kiosk-clock' });
  const tick = () => { const d = new Date(); clock.textContent = d.toLocaleTimeString(state.lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); };
  tick(); const clockTimer = setInterval(tick, 15000);

  const cover = (b) => (b?.cover ? h('img', { class: 'kiosk-cover', src: b.cover, alt: '' }) : h('span', { class: 'kiosk-cover kiosk-cover-ph', 'aria-hidden': 'true' }, '📕'));
  const show = (cls, ...kids) => { stage.className = 'kiosk-main ' + cls; stage.replaceChildren(h('div', { class: 'kiosk-msg' }, ...kids)); };
  const later = (ms = RESET_MS) => { clearTimeout(resetTimer); resetTimer = setTimeout(idle, ms); };
  const setReader = (r) => {
    reader = r; clearTimeout(readerTimer);
    if (r) readerTimer = setTimeout(() => { reader = null; pending = null; idle(); }, READER_MS);
  };
  const loansList = (r) => (r.loans.length ? h('ul', { class: 'kiosk-loans' }, r.loans.map((l) => h('li', { class: l.late ? 'late' : '' }, '📕 ', h('strong', null, l.title), ' · ', l.late ? '⚠️ ' : '', t('Due back {date}', { date: fmtDate(l.due) })))) : h('p', null, t('You have no library books at the moment.')));

  function idle() {
    clearTimeout(resetTimer);
    pending = null;
    if (reader) return helloScreen(reader);
    show('k-idle', h('div', { class: 'kiosk-big' }, '📚'), h('h1', null, t('Scan a book')),
      h('div', { class: 'kiosk-steps' },
        h('div', { class: 'kiosk-step' }, h('span', { class: 'kiosk-n' }, '↩'), h('strong', null, t('Bringing a book back?')), h('span', null, t('Just scan it.'))),
        h('div', { class: 'kiosk-step' }, h('span', { class: 'kiosk-n' }, '📖'), h('strong', null, t('Borrowing a book?')), h('span', null, t('Scan the book, then your name.')))),
      h('p', { class: 'kiosk-hint' }, t('Scan your name to see your books.')));
  }
  function helloScreen(r) {
    show('k-hello', h('div', { class: 'kiosk-big' }, r.avatar || '🙂'), h('h1', null, t('Hello {name}!', { name: r.firstName })),
      loansList(r),
      r.ready.length ? h('p', { class: 'kiosk-note' }, '📥 ', t('A book you reserved is waiting for you: {list}. Ask the librarian.', { list: r.ready.join(', ') })) : null,
      h('p', { class: 'kiosk-hint' }, t('Scan a book to borrow it or bring it back.')),
      h('button', { class: 'btn ghost kiosk-small', type: 'button', onclick: () => { post('/api/kiosk/forget').catch(() => {}); setReader(null); idle(); focus(); } }, t('That’s not me')));
  }

  async function onCode(code) {
    if (busy || !code) return;
    busy = true;
    clearTimeout(resetTimer);
    let x;
    try { x = await post('/api/kiosk/scan', { code }); } catch (e) { // 1.25.0: the server keeps who scanned their name
      busy = false;
      if (e.status === 401) return location.reload();
      sound('warn'); show('k-warn', h('div', { class: 'kiosk-big' }, '⚠️'), h('h1', null, errorText(e))); later(); return;
    }
    busy = false;
    const b = x.book;
    switch (x.action) {
      case 'need_reader':
        sound('ok'); pending = b;
        show('k-ask', cover(b), h('h2', null, b.title), h('h1', null, t('Now scan your name')), h('p', { class: 'kiosk-hint' }, t('Find your name on the class list, or use your library card.')),
          h('button', { class: 'btn ghost kiosk-small', type: 'button', onclick: () => { post('/api/kiosk/forget').catch(() => {}); pending = null; idle(); focus(); } }, t('Cancel')));
        later(READER_MS); return;
      case 'hello':
        sound('ok'); setReader(x.reader); helloScreen(x.reader); later(READER_MS); return;
      case 'lent':
        sound('ok'); pending = null; setReader(null);
        show('k-ok', cover(b), h('h1', null, '✅ ', t('Enjoy your book, {name}!', { name: x.reader.firstName })), h('h2', null, b.title),
          h('p', { class: 'kiosk-due' }, t('Bring it back by {date}.', { date: fmtDate(x.due) })));
        later(); return;
      case 'returned':
        sound('ok');
        show('k-ok', cover(b), h('h1', null, '✅ ', x.by ? t('Thank you, {name}!', { name: x.by.firstName }) : t('Thank you!')), h('h2', null, t('“{title}” is back.', { title: b.title })),
          x.late ? h('p', { class: 'kiosk-note' }, t('It was a little late. Next time, please bring it back on time.')) : h('p', { class: 'kiosk-hint' }, t('Put it in the box for returned books.')));
        later(); return;
      case 'returned_reserved':
      case 'reserved':
        sound('warn'); pending = null;
        show('k-reserved', h('div', { class: 'kiosk-big' }, '📥'), cover(b), x.action === 'returned_reserved' ? h('p', { class: 'kiosk-hint' }, t('“{title}” is back – thank you!', { title: b.title })) : null,
          h('h1', null, t('This book is reserved')), h('h2', null, t('Please put it on the reserved pile.')));
        later(9000); return;
      case 'too_many':
        sound('warn'); pending = null;
        show('k-warn', h('div', { class: 'kiosk-big' }, '✋'), h('h1', null, t('You already have {n} books', { n: x.max })), h('h2', null, t('Bring one back first, or ask the librarian.')), loansList(x.reader));
        later(9000); return;
      case 'already_yours':
        sound('warn'); show('k-warn', h('div', { class: 'kiosk-big' }, '🙂'), h('h1', null, t('You already have this book')), h('h2', null, b.title)); later(); return;
      case 'use_label':
        sound('warn'); show('k-warn', h('div', { class: 'kiosk-big' }, '🏷️'), h('h1', null, t('Scan the library label inside the book')), h('h2', null, t('The barcode on the back is the same for several copies.'))); later(); return;
      case 'see_librarian':
        sound('warn'); pending = null; show('k-warn', h('div', { class: 'kiosk-big' }, '🙋'), b ? cover(b) : null, h('h1', null, t('Please give this book to the librarian'))); later(); return;
      default:
        sound('warn'); show('k-warn', h('div', { class: 'kiosk-big' }, '❓'), h('h1', null, t('I don’t know this barcode')), h('h2', null, t('Try again, or give the book to the librarian.'))); later();
    }
  }

  const focus = () => { if (!document.querySelector('dialog[open]')) input.focus({ preventScroll: true }); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const v = input.value.trim(); input.value = ''; onCode(v); } });
  const refocus = () => setTimeout(focus, 50);
  input.addEventListener('blur', refocus);
  document.addEventListener('click', refocus);

  const langBtns = h('div', { class: 'kiosk-langs' }, LANGS.map(([c, n]) => h('button', { type: 'button', class: 'kiosk-lang' + (state.lang === c ? ' on' : ''), lang: c, 'aria-pressed': String(state.lang === c), onclick: async () => { await setLang(c); stop(); kioskScreen(root); } }, n)));
  const camera = navigator.mediaDevices?.getUserMedia ? h('button', { type: 'button', class: 'btn ghost kiosk-camera', onclick: () => cameraScan(onCode) }, '📷 ', t('Camera')) : null;
  const closeBtn = h('button', { type: 'button', class: 'kiosk-lock', 'aria-label': t('Close the station'), title: t('Close the station'), onclick: () => closeDialog(info) }, '🔒');
  root.replaceChildren(h('div', { class: 'kiosk' },
    h('header', { class: 'kiosk-top' }, h('span', { class: 'kiosk-brand' }, '🏫 ', info.school, ' · ', t('School library'), info.preview ? h('span', { class: 'kiosk-preview' }, ' – ', t('Preview')) : ''), langBtns, clock, camera, closeBtn),
    stage, input));
  idle(); focus();

  // Keep the screen on while the station runs
  let lock = null;
  const wake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
  wake();
  const onVisible = () => { if (document.visibilityState === 'visible') wake(); };
  document.addEventListener('visibilitychange', onVisible);
  function stop() {
    clearInterval(clockTimer); clearTimeout(resetTimer); clearTimeout(readerTimer);
    document.removeEventListener('click', refocus); document.removeEventListener('visibilitychange', onVisible);
    try { lock?.release(); } catch {}
  }
  root.stopKiosk = stop;
}

function closeDialog(info) {
  if (info.preview) { location.hash = '#/lending?tab=station'; return; }
  const pin = h('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: 8, class: 'kiosk-pin', 'aria-label': t('PIN') });
  const msg = h('p', { class: 'small', role: 'alert' });
  const close = modal(t('Close the station'), h('form', { class: 'stack', onsubmit: async (e) => {
    e.preventDefault();
    try { await post('/api/kiosk/close', { pin: pin.value }); location.href = '/'; } catch (err) { msg.textContent = errorText(err); pin.value = ''; pin.focus(); }
  } }, h('p', null, t('Librarians: type the station’s PIN.')), pin, msg, h('div', { class: 'row end' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => close() }, t('Cancel')), h('button', { class: 'btn primary', type: 'submit' }, t('Close the station')))));
  setTimeout(() => pin.focus(), 50);
}

/** The camera, for stations without a barcode scanner (tablets). */
async function cameraScan(onCode) {
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: false }); } catch { return; }
  const video = h('video', { class: 'lib-video', playsinline: true, muted: true, autoplay: true });
  video.srcObject = stream;
  let done = false;
  const stop = () => { done = true; stream.getTracks().forEach((tr) => tr.stop()); };
  const close = modal(t('Show the barcode to the camera'), h('div', { class: 'lib-video-wrap' }, video, h('span', { class: 'lib-video-line', 'aria-hidden': 'true' })), { onClose: stop });
  let detector = null;
  if ('BarcodeDetector' in window) { try { detector = new window.BarcodeDetector({ formats: ['ean_13', 'code_39', 'code_128', 'upc_a'] }); } catch {} }
  const canvas = document.createElement('canvas'); const c2 = canvas.getContext('2d', { willReadFrequently: true });
  let last = null;
  const found = (v) => { if (done) return; stop(); close(); onCode(v); };
  const loop = async () => {
    if (done) return;
    if (video.readyState >= 2) {
      try {
        if (detector) { const r = await detector.detect(video); if (r[0]?.rawValue) return found(r[0].rawValue); }
        else {
          canvas.width = 720; canvas.height = Math.round((video.videoHeight / video.videoWidth) * 720) || 405;
          c2.drawImage(video, 0, 0, canvas.width, canvas.height);
          const v = readImage(c2.getImageData(0, 0, canvas.width, canvas.height));
          if (v && v === last) return found(v);
          last = v || last;
        }
      } catch {}
    }
    setTimeout(loop, detector ? 200 : 120);
  };
  video.addEventListener('loadeddata', loop, { once: true });
}
