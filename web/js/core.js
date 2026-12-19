// Core helpers for the Dyson-Nestbox web app: DOM building, API calls, translations,
// routing, dialogs and small formatting helpers. No outside libraries.
//
// DEBUGGING IN THE BROWSER: in the console, localStorage.nestboxDebug = 'api' logs every API call with its status
// and time ('api,live' for live lessons too; delete the key to stop). recentErrors() holds the last errors, which a
// problem report (🐞) sends to the school's admins. errorText() turns an error code from the server into words.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { toastHost, invalidKind } from './checks.js';
import { icon } from './icons.js';
import { CONTENT_LANGS, DEFAULT_CONTENT_LANGS, langNames } from './contentlangs.js';

// Let element.append()/replaceChildren() take arrays and skip null/false children.
for (const m of ['append', 'prepend', 'replaceChildren']) {
  const orig = Element.prototype[m];
  Element.prototype[m] = function (...xs) { return orig.apply(this, xs.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false)); };
}

// Languages of what teachers write (tasks, spelling lists) – the national languages and English.
export const LANGS = { en: 'English', fr: 'Français', de: 'Deutsch', lb: 'Lëtzebuergesch' };
// Languages of the screens (1.9.0: also Portuguese, for families).
export const UI_LANGS = { ...LANGS, pt: 'Português', it: 'Italiano' };
export const state = { me: null, lang: 'en', strings: {}, publicInfo: null };
/** 1.44.0: the languages of this school's own content, { code: name }, as the admin chose them (Admin → Settings). */
export const schoolLangs = () => langNames(state.me?.school?.contentLangs || DEFAULT_CONTENT_LANGS);
/** The name of a content language (also one the school no longer uses). */
export const langName = (code) => CONTENT_LANGS[code] || UI_LANGS[code] || code;
/** 1.33.0: a guide in the reader's language. Every guide exists in English, French, German and Luxembourgish (npm test
 *  checks this, and that the anchors the app links to exist in each), the parent guide also in Portuguese and Italian. */
export function guideUrl(docPath, lang = state.lang) {
  const m = /^(?:\/docs\/)?guides\/([a-z-]+)\.md(#.*)?$/.exec(docPath);
  const langs = m && m[1] === 'parent' ? ['fr', 'de', 'lb', 'pt', 'it'] : ['fr', 'de', 'lb'];
  if (!m || m[1] === 'pupil' || !langs.includes(lang)) return docPath.startsWith('/docs/') ? docPath : '/docs/' + docPath;
  return `/docs/guides/${m[1]}.${lang}.md${m[2] || ''}`;
}

// Running inside the Dyson-Nestbox Android app (1.3.0)? The app adds "DysonNestboxApp/<n>" to its user agent
// and offers window.NestboxApp. Pages that work better on a computer then offer to open in the browser.
export const inApp = /\bDysonNestboxApp\/\d/.test(navigator.userAgent);
// 1.30.2: random numbers from the browser's secure generator (no bias), for games, shuffles and ids.
/** A whole number from 0 to n − 1. */
export function randomInt(n) {
  if (!(n > 1)) return 0;
  const limit = Math.floor(0x100000000 / n) * n, buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
}
/** A fair shuffle (Fisher–Yates); returns a new array. */
export function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** True about half the time. */
export const coinFlip = () => randomInt(2) === 1;
// The last few error messages on this page, for "Report a problem" (1.9.0). Kept in memory only.
const ERRORS = [];
window.addEventListener('error', (e) => { ERRORS.push(`${e.message || 'error'} @ ${(e.filename || '').split('/').pop()}:${e.lineno || 0}`); ERRORS.splice(0, ERRORS.length - 5); });
window.addEventListener('unhandledrejection', (e) => { ERRORS.push('promise: ' + String(e.reason?.message || e.reason || '').slice(0, 200)); ERRORS.splice(0, ERRORS.length - 5); });
export const recentErrors = () => [...ERRORS];

/** Does the Android app offer this? (Older app versions do not have every function.) */
/** 1.16.2: is a feature switched on for this school (by its admin)? Everything is on unless switched off. */
export const featureOn = (key) => !(state.me?.school?.featuresOff || []).includes(key);
export const appCan = (name) => inApp && typeof window.NestboxApp?.[name] === 'function';

// Screen height for the stylesheet (--vh = 1% of it). Inside the Android app's WebView the CSS unit
// "vh" can be 0, which squashed every pop-up to a thin line; the real height is measured here instead.
function setVh() {
  const hgt = window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight || screen.height || 800;
  document.documentElement.style.setProperty('--vh', `${hgt / 100}px`);
}
setVh();
window.addEventListener('resize', setVh);
window.visualViewport?.addEventListener('resize', setVh);
export function openOutside(url) {
  const full = new URL(url, location.href).href;
  try { if (window.NestboxApp?.openExternal) return window.NestboxApp.openExternal(full); } catch {}
  window.open(full, '_blank', 'noopener');
}

// ---- Translations: English text is the key; other languages map from it ----------
// 1.35.2: one English word can need two different words in another language ("Open" on a button is "Ouvrir",
// "Open" as a state is "Ouvert"). Such a key carries a hint after " ##" – t('Open ##status') – which translators
// see and readers never do: it is cut off whenever the English text itself is shown.
export function t(s, vars) {
  let out = (state.lang !== 'en' && state.strings[s]) || (s.includes(' ##') ? s.replace(/ ##[\w-]+$/, '') : s);
  if (vars) out = out.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return out;
}
export async function setLang(lang) {
  if (!UI_LANGS[lang]) lang = 'en';
  state.lang = lang;
  document.documentElement.lang = lang;
  try { localStorage.setItem('nb_lang', lang); } catch {}
  if (lang === 'en') { state.strings = {}; return; }
  try {
    const r = await fetch(`/i18n/${lang}.json`, { cache: 'no-cache' });
    state.strings = r.ok ? await r.json() : {};
  } catch { state.strings = {}; }
}
export function savedLang() {
  try { return localStorage.getItem('nb_lang'); } catch { return null; }
}

// ---- DOM -------------------------------------------------------------------
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'html') el.innerHTML = v; // only used with trusted, static markup
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, children);
  return el;
}
function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
export const $ = (sel, root = document) => root.querySelector(sel);

// ---- API -------------------------------------------------------------------
export class ApiError extends Error {
  constructor(status, code, data) { super(code); this.status = status; this.code = code; this.data = data; }
}
/** Console lines for developers, off unless localStorage.nestboxDebug names the area ('api', 'live' or '*'). */
export function debugLog(area, ...args) {
  let on = '';
  try { on = localStorage.getItem('nestboxDebug') || ''; } catch { return; }
  if (on === '*' || on.split(',').includes(area)) console.log(`[${area}]`, ...args);
}
// 1.42.0: kept.js hooks in here, so that pages a person chose to keep can be read without a connection.
let offlineHooks = null;
export function setOfflineHooks(hooks) { offlineHooks = hooks; }
let sentCounter = null;
/** lowdata.js counts what is sent (the browser counts by itself what arrives). */
export function setSentCounter(fn) { sentCounter = fn; }
export async function api(method, url, body) {
  const opts = { method, headers: { 'X-Nestbox': '1', Accept: 'application/json' }, credentials: 'same-origin' };
  if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); sentCounter?.(opts.body.length); }
  let res;
  const t0 = performance.now();
  try { res = await fetch(url, opts); } catch {
    debugLog('api', method, url, 'offline');
    const kept = method === 'GET' && offlineHooks ? await offlineHooks.recall(url) : null;
    if (kept) return kept;
    throw new ApiError(0, 'offline');
  }
  let data = {};
  try { data = await res.json(); } catch {}
  debugLog('api', method, url, res.status, `${Math.round(performance.now() - t0)} ms`, res.ok ? '' : data.error || '');
  if (!res.ok) {
    if (res.status === 401 && data.error === 'sign_in_required' && state.me) { state.me = null; offlineHooks?.wipe(); location.hash = '#/'; }
    // 1.28.2: this account now needs two-step sign-in (for example a new safeguarding role): show the set-up page
    if (res.status === 403 && data.error === 'two_factor_required' && state.me && !state.me.demo) { state.me.mustSetupTotp = true; state.me.twoStep = state.me.twoStep || { required: true }; if (!location.hash.startsWith('#/two-step')) location.hash = '#/two-step'; }
    throw new ApiError(res.status, data.error || 'error', data);
  }
  if (method === 'GET' && offlineHooks) offlineHooks.keep(url, data);
  return data;
}
export const get = (u) => api('GET', u);
export const post = (u, b = {}) => api('POST', u, b);

// Upload a Blob as the raw request body, with progress.
export function upload(purpose, blob, name = '', onProgress, extra = {}) {
  // 1.18.0: extra settings travel with the upload (a video's trim and title, keeping a full-quality copy)
  const more = Object.entries(extra || {}).filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== 0).map(([k, v]) => `&${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('');
  return uploadTo(`/api/files?purpose=${encodeURIComponent(purpose)}&name=${encodeURIComponent(name)}${more}`, blob, onProgress);
}
/** Sends a file to an address and returns the JSON answer. */
export function uploadTo(url, blob, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', url);
    x.setRequestHeader('X-Nestbox', '1');
    x.setRequestHeader('Content-Type', 'application/octet-stream');
    if (onProgress) x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => {
      let d = {}; try { d = JSON.parse(x.responseText); } catch {}
      if (x.status >= 200 && x.status < 300) resolve(d); else reject(new ApiError(x.status, d.error || 'upload_failed'));
    };
    x.onerror = () => reject(new ApiError(0, 'offline'));
    sentCounter?.(blob?.size || 0);
    x.send(blob);
  });
}

// ---- Friendly error messages ------------------------------------------------
export function errorText(e) {
  const code = e?.code || e?.message || 'error';
  const map = {
    offline: t('You seem to be offline. Please try again when you are connected.'),
    feature_off: t('Your school has switched this off.'),
    it_admin_not_allowed: t('IT admins only see the technical pages.'),
    use_school_sign_in: t('Staff at this school sign in with the school’s Microsoft or Google account. Use the button above.'),
    school_sign_in_not_set_up: t('Set up Microsoft or Google sign-in for the school first (School settings).'),
    // 1.29.0: live lessons (home learning)
    live_network_missing: t('Live lessons need a TURN relay server, so pupils’ home internet addresses stay hidden. Ask your admin to set one up (the same one as for video meetings).'),
    secret_required_for_new_address: t('The address changed, so enter the key and secret again. They are never sent to a new address.'),
    live_already_running: t('A live lesson is already running for this class. Join it or end it first.'),
    live_not_planned: t('This lesson cannot be started any more.'),
    live_too_early: t('This lesson can be started 10 minutes before its time.'),
    live_not_running: t('This live lesson is not running.'),
    live_not_host: t('Only the teacher running the lesson can do this.'),
    live_removed: t('Your teacher has taken you out of this lesson.'),
    live_locked: t('Your teacher has closed this lesson to new people.'),
    live_full: t('This lesson is full.'),
    date_in_past: t('This time has already passed.'),
    // 1.19.0: reading books
    book_flagged: t('The word check found words to look at. Read those pages first.'),
    // 1.20.0: the school library
    librarian_only: t('Only librarians can do this. The admin can mark you as a librarian.'),
    isbn_invalid: t('This is not a valid ISBN. Check the numbers.'),
    title_required: t('Please give the title.'),
    barcode_used: t('This barcode is already used by another book.'),
    barcode_required: t('Please give a barcode.'),
    title_on_loan: t('A copy of this book is on loan. Take it back first.'),
    copy_on_loan: t('This copy is on loan. Take it back first.'),
    no_copy_available: t('All copies of this book are on loan.'),
    not_in_library: t('This book is not in the library.'),
    scanned_a_card: t('That is a library card. Scan the book.'),
    already_lent_to_borrower: t('This person already has this copy.'),
    copy_not_available: t('This copy cannot be lent.'),
    loan_limit: t('This pupil already has as many books as they may borrow.'),
    not_on_loan: t('This book is not on loan.'),
    several_copies_out: t('Several copies of this book are on loan. Scan the barcode on the label instead.'),
    renew_limit: t('This book cannot be renewed again.'),
    borrower_not_found: t('This person was not found.'),
    card_used: t('This card number belongs to someone else.'),
    card_is_a_book: t('This number is a book’s barcode.'),
    stars_required: t('Choose how many stars.'),
    too_many_lookups: t('Too many look-ups this hour. Please try again later.'),
    import_empty: t('Nothing found in this file.'),
    import_unreadable: t('This file could not be read. Save it as CSV (UTF-8), Excel, MARC 21 or MARCXML.'),
    import_too_many_rows: t('This file is too big. Split it into parts of up to 50,000 rows.'),
    import_expired: t('This import has run out of time. Choose the file again.'),
    // 1.21.0: reservations and the self-service station
    copy_held: t('This copy is on the reserved pile for someone else.'),
    title_reserved: t('Someone is waiting for this book.'),
    already_reserved: t('You have already reserved this book.'),
    you_have_it: t('You have this book already.'),
    no_copies: t('The library has no copy of this book to lend.'),
    reservation_limit: t('You have reserved as many books as you may. Wait for one, or cancel one.'),
    reservations_off: t('The library does not take reservations.'),
    not_this_book: t('That copy is a different book.'),
    kiosk_pin_needed: t('Choose a PIN of 4 to 8 digits.'),
    kiosk_wrong_pin: t('That is not the station’s PIN.'),
    kiosk_not_started: t('This station is not running.'),
    too_many_tries: t('Too many tries. Wait ten minutes.'),
    too_many_scans: t('Too many scans at once. Wait a moment.'),
    room_not_active: t('This room or item cannot be booked at the moment.'),
    room_not_for_you: t('Only some staff can book this. Ask a room manager.'),
    too_far_ahead: t('That is too far ahead for this room. Book nearer the time.'),
    bad_time: t('Please choose a start and an end on the same day, with the end after the start.'),
    room_has_bookings: t('This has bookings still to come. Hide it instead, or cancel them first.'),
    video_link_not_supported: t('Only YouTube and Vimeo links can be added. For other videos, upload the file.'),
    video_not_found: t('This video was not found. Is the link complete?'),
    video_not_embeddable: t('This video is private, or its owner does not allow it to be shown on other sites.'),
    video_check_failed: t('YouTube or Vimeo did not answer. Try again in a moment.'),
    bad_clip: t('Please check the start and stop times (minutes:seconds), with the stop after the start.'),
    bad_email: t('Please check the e-mail address.'),
    legal_host_needed: t('Please give the name of the host.'),
    legal_publisher_needed: t('Please give the publisher’s name and address, or tick that it is published by a private person.'),
    school_wide_admin_only: t('Only admins can add something for the whole school.'),
    yearbook_confirm_needed: t('Please confirm first that no other child can be recognised.'),
    starter_pack_missing: t('The starter books are not on this server yet. Upload this book’s file instead, or ask the admin to download the starter books.'),
    pack_bad_file: t('This is not the starter-books file.'),
    pack_wrong_file: t('This file does not match the published starter books.'),
    pack_not_published: t('The starter books for this version are not published yet. Upload a book’s file instead.'),
    pack_download_failed: t('The starter books could not be downloaded. Check that the server can reach codeberg.org, or upload the file.'),
    book_not_free_yet: t('This book is not free to use in France and Luxembourg yet.'),
    book_already_imported: t('This book is already in your school’s books.'),
    book_not_in_list: t('This book is not on the starter list.'),
    book_not_published: t('Let pupils read the book first, then give it to a class.'),
    book_empty: t('This book has no pages yet.'),
    book_builtin: t('This book comes with Dyson-Nestbox. You can hide it from pupils instead.'),
    book_importing: t('The book is still being brought in. Wait a moment.'),
    book_too_long: t('A book can have at most 800 pages.'),
    book_bad_zip: t('That is not a Project Gutenberg “HTML (zip)” file.'),
    import_wrong_book: t('Project Gutenberg sent a different book under this number. Nothing was added.'),
    import_failed_network: t('Your server could not reach Project Gutenberg. Upload the book’s file instead.'),
    asb_not_in_list: t('This book is not on the African Storybook list.'),
    lang_not_used: t('Your school does not use this language. An admin can add it under Admin → Settings → School.'), // 1.44.0
    asb_unreachable: t('Your server could not reach GitHub, where the African Storybook books are kept. Try again later.'), // 1.43.0
    asb_changed: t('A file of this book is not the one Dyson-Nestbox checked, so nothing was added. Tell the people who develop Dyson-Nestbox.'),
    asb_picture_missing: t('A picture of this book could not be stored, so nothing was added: every page must have its picture.'),
    import_not_found: t('Project Gutenberg does not have this book any more.'),
    import_no_text: t('No story was found in this book’s file.'),
    import_too_large: t('This book’s file is too big.'),
    bad_file: t('That picture cannot be used here. Upload it again.'),
    yearbook_nothing_selected: t('Nothing is selected for the yearbook in these classes.'),
    yearbook_consent: t('This family has not agreed to the yearbook, so this cannot go in it.'),
    yearbook_not_approved: t('Only approved work that families can see can go in the yearbook.'),
    yearbook_no_media: t('Only photos and videos can go in the yearbook.'),
    sample_view_only: t('In the family view you can look around, but not send messages or book meetings.'),
    video_unavailable: t('Videos cannot be added on this server yet. Ask the administrator to install ffmpeg.'),
    logo_bad_type: t('Please use a PNG, JPEG or WebP image.'),
    bad_colour: t('Please choose a valid colour.'),
    background_too_dark: t('The background colour must be light so that text stays easy to read.'),
    wrong_email_or_password: t('That email or sign-in name, or the password, is not right.'), // 1.39.0: parents without e-mail have a sign-in name
    totp_required: t('Enter the 6-digit code from your authenticator app.'),
    wrong_totp: t('That code is not right. Try the newest code.'),
    too_many_attempts: t('Too many tries. Please wait a few minutes.'),
    account_locked: t('This account is paused for a few minutes after several wrong tries.'),
    try_again: t('Not quite! Try again.'),
    group_full: t('That group is full. Up to 4 pupils can work together.'),
    already_in_conversation: t('That colleague is already in this conversation.'),
    last_staff_in_conversation: t('Someone from the school has to stay in the conversation. Pass it on instead.'),
    cannot_message_this_person: t('This person cannot be added to messages with parents.'),
    already_shared: t('This work is already shared with that colleague.'),
    too_many_repeats: t('That is too many copies. Choose a shorter period or fewer classes.'),
    bad_repeat: t('Please choose how often to repeat and an end date after the start date.'),
    not_a_parent: t('Your account is not linked to any children at this school.'),
    consent_needed: t('Your grown-ups need to say yes before your work can be saved.'),
    consent_needed_partner: t('{name}’s grown-ups have not said yes yet, so {name} can’t join the group.', { name: e?.data?.name || '' }),
    consent_voice: t('Recordings are not allowed for everyone here, because a family has not agreed.'),
    consent_answer_missing: t('Please answer every question with yes or no.'),
    consent_share_needs_photos: t('Sharing photos with other families is only possible if you agree to photos.'),
    not_responsible: t('Your answers are not counted, because the school has recorded that you do not hold parental responsibility.'),
    consent_label_missing: t('Please write who signed the form.'),
    link_expired: t('This link has expired. Please ask for a new one.'),
    invite_expired: t('This invitation has expired. Please ask the school for a new one.'),
    password_too_short: t('Use at least 10 characters for your password.'),
    two_factor_required: t('Please turn on two-step sign-in in Settings first.'),
    accessibility_details_needed: t('Please give a contact e-mail and the date the statement was prepared.'),
    processing_failed: t('This recording or video could not be prepared, so it was deleted. Please add it again.'),
    still_processing: t('Getting this ready… refresh in a minute.'),
    two_factor_needed_for_role: t('Your account needs two-step sign-in, so it cannot be turned off.'),
    sign_in_expired: t('This sign-in took too long. Please start again.'),
    bad_url: t('This address is not valid.'),
    wrong_password: t('Wrong password.'),
    file_type_not_allowed: t('This type of file cannot be added.'),
    too_large: t('This file is too big.'),
    school_network_only: t('This class code only works on the school network.'),
    class_code_not_found: t('This class code is not valid any more. Ask your teacher for the new one.'),
    not_available_in_demo: t('This is not available in the demo.'),
    email_in_use: t('Someone at this school already uses that email address.'),
    link_not_allowed: t('Links must use https and be on the school’s list of allowed websites.'),
    sign_in_required: t('Please sign in.'),
    forbidden: t('You do not have permission to do that.'),
    demo_storage_full: t('The demo is full. Start a new demo to keep trying.'),
    confirm_required: t('Please type the confirmation text exactly.'),
    no_attempts_left: t('No tries left for this quiz.'),
    no_staff_account: t('There is no staff account for that email. Ask your school admin.'),
    wrong_domain: t('Please use your school account.'),
    // 1.24.0
    bad_networks: t('Write network ranges like 192.168.1.0/24, separated by commas.'),
    bad_date: t('Please check the dates.'),
    ends_before_start: t('The last day is before the first day.'),
    in_the_past: t('These dates are in the past.'),
    cover_too_long: t('Cover can be given for at most 120 days at a time.'),
    cover_ended: t('This cover has already ended.'),
    user_not_found: t('This person was not found.'),
    class_not_found: t('This class was not found.'),
    class_twice: t('A class is in the plan twice.'),
    missing_fields: t('Please fill in the missing fields.'),
    title_needed: t('Please give a title.'),
    // 1.40.0: risk assessments
    in_review: t('This risk assessment is waiting for approval. Take it back first to change it.'),
    not_complete: t('This risk assessment is not complete yet.'),
    note_needed: t('Please write what should be changed.'),
    not_in_review: t('This risk assessment is no longer waiting for approval.'),
    not_a_draft: t('This risk assessment has already been sent.'),
    not_approved: t('Only an approved risk assessment can be renewed.'),
    goal_needed: t('Please give a number of books.'),
    no_pupils: t('Please choose at least one class or child.'),
    answer_needed: t('Please answer the questions marked with *.'),
    name_needed: t('Please type your name.'),
    already_answered: t('Families have already answered, so the questions cannot be changed. Make a new form instead.'),
    reminded_recently: t('A reminder was sent less than 12 hours ago.'),
    form_closed: t('This form is closed.'),
    translate_off: t('Translation is not set up at this school.'),
    translate_failed: t('The translation did not work. Please try again later.'),
    language_not_available: t('The school’s translation service does not offer this language.'),
    text_too_long: t('This text is too long to translate in one go.'),
    form_changed: t('The school changed this form while you were reading it. Please read it again.'),
    isams_secret_needed: t('iSAMS refused the key. Since November 2026 it also needs the Batch API key’s client secret: add it under Import and iSAMS.'),
    isams_secret_refused: t('iSAMS did not accept the client secret. Check the Batch API key and its client secret in iSAMS (API Services Manager).'),
    isams_failed: t('iSAMS could not be reached or gave an error. Try again later, or import a CSV file instead.'),
  };
  return map[code] || t('Something went wrong ({code}).', { code });
}

// ---- Routing ----------------------------------------------------------------
const routes = [];
// 1.30.2: a route is matched part by part ('/class/:id' = "class", then any one part, called id), never by building a
// regular expression, so nothing in an address can change how it is matched. The query (?…) is ignored here.
export function route(pattern, handler) {
  routes.push({ parts: pattern.split('/'), handler });
}
export function matchRoute(parts, path) {
  const segs = path.split('?')[0].split('/');
  if (segs.length !== parts.length) return null;
  const params = {};
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].startsWith(':')) {
      if (!segs[i]) return null;
      params[parts[i].slice(1)] = decodeURIComponent(segs[i]);
    } else if (parts[i] !== segs[i]) return null;
  }
  return params;
}
export function currentPath() { return (location.hash || '#/').slice(1) || '/'; }
export function query() { const q = currentPath().split('?')[1] || ''; return Object.fromEntries(new URLSearchParams(q)); }
export function go(path) { if (currentPath() === path) render(); else location.hash = '#' + path; }
let renderer = null;
export function setRenderer(fn) { renderer = fn; }
export async function render() {
  const path = currentPath();
  for (const r of routes) {
    const params = matchRoute(r.parts, path);
    if (params) return renderer(r.handler, params);
  }
  return renderer(null, {});
}

// ---- Dialogs and toasts -----------------------------------------------------
// 1.35.1: the message bars sit where they can be read. A pop-up, and a part of the page shown full screen, are
// drawn above everything else on the page, so a message left in <body> was hidden behind them (found by an outside
// tester on the New event form). toastHost() in checks.js chooses the place; a tap on a message puts it away.
function placeToasts(box = $('#toasts')) {
  if (!box) return;
  const host = toastHost(document);
  if (box.parentNode !== host) host.appendChild(box);
}
export function toast(msg, kind = 'ok') {
  const box = $('#toasts') || h('div', { id: 'toasts', 'aria-live': 'polite' });
  placeToasts(box);
  const el = h('div', { class: `toast ${kind}`, role: kind === 'error' ? 'alert' : 'status' }, msg);
  el.addEventListener('click', () => el.remove());
  for (const old of [...box.children]) if (old.className === el.className && old.textContent === el.textContent) old.remove(); // said again: shown once
  box.appendChild(el);
  setTimeout(() => el.remove(), kind === 'error' ? 6000 : 3500);
}
document.addEventListener('fullscreenchange', () => placeToasts());
export function modal(title, content, { wide = false, onClose = null } = {}) {
  const dlg = h('dialog', { class: 'modal' + (wide ? ' wide' : ''), 'aria-label': title });
  let closed = false;
  // The messages move out before the pop-up goes (to the pop-up underneath, or the page), so none is lost with it.
  const close = () => { if (closed) return; closed = true; dlg.close(); placeToasts(); dlg.remove(); onClose?.(); };
  dlg.append(
    h('div', { class: 'modal-head' }, h('h2', null, title), h('button', { class: 'icon-btn', onclick: close, 'aria-label': t('Close') }, '✕')),
    h('div', { class: 'modal-body' }, content),
  );
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  document.body.appendChild(dlg);
  dlg.showModal();
  // Some Android WebViews give pop-ups no height (they showed as a thin line). If that happens, place the
  // pop-up near the top with a height measured from the screen.
  requestAnimationFrame(() => {
    if (dlg.isConnected && dlg.getBoundingClientRect().height < 40) {
      const hgt = window.innerHeight || document.documentElement.clientHeight || screen.availHeight || 700;
      Object.assign(dlg.style, { position: 'fixed', top: '12px', bottom: 'auto', left: '0', right: '0', margin: '0 auto', height: 'auto', maxHeight: `${Math.round(hgt * 0.9)}px`, overflow: 'auto' });
      dlg.classList.add('modal-fallback');
    }
  });
  return close;
}
export function confirmBox(text, { ok = t('Yes'), cancel = t('Cancel'), danger = false } = {}) {
  return new Promise((resolve) => {
    // 1.35.1: closing the box with ✕ or the Esc key answers "no". Before, nothing was answered, and a button
    // waiting for the answer (Approve all, Finish…) stayed greyed out until the page was loaded again.
    let answer = false;
    const finish = (v) => { answer = v; close(); };
    const close = modal(t('Please confirm'), [
      h('p', null, text),
      h('div', { class: 'row end' },
        h('button', { class: 'btn ghost', type: 'button', onclick: () => finish(false) }, cancel),
        h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), type: 'button', onclick: () => finish(true) }, ok)),
    ], { onClose: () => resolve(answer) });
  });
}

// ---- Formatting -------------------------------------------------------------
const locale = () => ({ en: 'en-GB', fr: 'fr-LU', de: 'de-LU', lb: 'lb-LU', pt: 'pt-PT', it: 'it-IT' }[state.lang] || 'en-GB');
export function fmtDate(iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '';
  try { return new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString(locale(), opts); } catch { return iso; }
}
export function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const same = new Date().toDateString() === d.toDateString();
  try { return same ? d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return iso; }
}
export const fmtBytes = (n) => (n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' kB');

// Find personal details that children should not post (phone numbers, emails, addresses).
export function personalInfoWarning(text) {
  const s = String(text || '');
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(s)) return t('It looks like you wrote an email address. Please do not share email addresses.');
  if (/(\+?\d[\d\s/.-]{7,}\d)/.test(s)) return t('It looks like you wrote a phone number. Please do not share phone numbers.');
  if (/\b\d{1,4}[,]?\s+(rue|route|avenue|op|an|um|strooss|straße|strasse|street|road)\b/i.test(s)) return t('It looks like you wrote an address. Please do not share where you live.');
  return null;
}

// Form helpers
export function field(label, input, hint) {
  const id = input.id || 'f' + randomInt(2 ** 31).toString(36);
  input.id = id;
  return h('div', { class: 'field' }, h('label', { for: id }, label), input, hint ? h('div', { class: 'hint' }, hint) : null);
}
/** A password field with a button that shows or hides what was typed (1.35.1, an outside tester's suggestion). */
export function passwordField(label, input, hint) {
  const f = field(label, input, hint);
  for (const [k, v] of [['autocapitalize', 'off'], ['autocorrect', 'off'], ['spellcheck', 'false']]) input.setAttribute(k, v);
  const btn = h('button', { class: 'pw-toggle', type: 'button' });
  const paint = () => {
    const shown = input.type !== 'password';
    const text = shown ? t('Hide password') : t('Show password');
    btn.replaceChildren(icon(shown ? 'eyeOff' : 'eye'));
    btn.setAttribute('aria-label', text);
    btn.title = text;
  };
  btn.addEventListener('click', () => { input.type = input.type === 'password' ? 'text' : 'password'; paint(); });
  const wrap = h('div', { class: 'pw-wrap' });
  wrap.hidePassword = () => { if (input.type !== 'password') { input.type = 'password'; paint(); } };
  input.replaceWith(wrap);
  wrap.append(input, btn);
  paint();
  return f;
}
// Back to dots before a form is sent, so that the browser keeps it as a password and not as ordinary text.
document.addEventListener('submit', (e) => { e.target?.querySelectorAll?.('.pw-wrap').forEach((w) => w.hidePassword?.()); }, true);

// ---- What is wrong with a field (1.35.1) ---------------------------------------
// One way to say it everywhere: the words in the red bar, the same words under the field, the field outlined in
// red and the cursor in it (which also brings the field into view in a long form). The mark goes as soon as the
// person changes the field.
const marks = new WeakMap();
const errId = (input) => `${input.id || (input.id = 'f' + randomInt(2 ** 31).toString(36))}-err`;
export function clearFieldError(input) {
  if (!input?.removeAttribute) return;
  marks.get(input)?.();
  marks.delete(input);
  input.removeAttribute('aria-invalid');
  const id = errId(input);
  input.closest('.field')?.querySelectorAll('.field-error').forEach((n) => { if (n.id === id) n.remove(); });
  const rest = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter((x) => x && x !== id);
  if (rest.length) input.setAttribute('aria-describedby', rest.join(' ')); else input.removeAttribute('aria-describedby');
}
function markField(input, msg) {
  clearFieldError(input);
  input.setAttribute('aria-invalid', 'true');
  const wrap = input.closest('.field');
  if (wrap) {
    const id = errId(input);
    wrap.appendChild(h('div', { class: 'field-error', id }, msg));
    input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), id].filter(Boolean).join(' '));
  }
  const clear = () => clearFieldError(input);
  input.addEventListener('input', clear);
  input.addEventListener('change', clear);
  marks.set(input, () => { input.removeEventListener('input', clear); input.removeEventListener('change', clear); });
}
export function fieldError(input, msg) {
  toast(msg, 'error');
  if (!input?.setAttribute) return;
  markField(input, msg);
  try { input.focus(); } catch {}
}
// Forms say what is missing in the app's own words and in the language of the screen. Before, the browser's own
// bubble appeared ("Please include an '@' in the email address"): in the language of the phone, not of the screen,
// and unlike every other message. The browser still does the checking; this only changes how it is said. Every
// field that is not right gets its words under it; the red bar and the cursor go to the first one.
function fieldName(el) {
  return (el.labels?.[0]?.textContent || el.getAttribute('aria-label') || el.placeholder || '').replace(/\s+/g, ' ').trim();
}
function invalidText(el) {
  const kind = invalidKind(el.validity, el.type);
  const name = fieldName(el);
  if (kind === 'email') return t('Please type the full email address, for example name@example.com.');
  if (kind === 'choose') return t('Please choose one of the options.');
  if (!name) return t('Please check the field marked in red.');
  if (kind === 'missing') return t('Please fill in “{field}”.', { field: name });
  if (kind === 'short') return t('“{field}” needs at least {n} characters.', { field: name, n: el.minLength });
  return t('Please check “{field}”.', { field: name });
}
document.addEventListener('invalid', (e) => {
  const el = e.target;
  if (!el?.validity || !el.form) return;
  let msg, first;
  try {
    msg = invalidText(el);
    first = el === [...el.form.elements].find((x) => x.willValidate && !x.validity.valid); // the browser goes through the fields in order
  } catch { return; } // then the browser says it in its own way
  e.preventDefault(); // no bubble from the browser
  if (el.type === 'radio') { if (first) { toast(msg, 'error'); el.focus(); } return; } // a group of options: nothing to outline
  if (first) fieldError(el, msg); else markField(el, msg);
}, true);
export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
    else if (el.multiple) out[el.name] = [...el.selectedOptions].map((o) => o.value);
    else out[el.name] = el.value;
  }
  return out;
}
export function busy(btn, fn) {
  return async (e) => {
    e?.preventDefault?.();
    if (btn.disabled) return;
    btn.disabled = true;
    const old = btn.textContent;
    btn.classList.add('busy');
    try { await fn(e); } catch (err) { toast(errorText(err), 'error'); } finally { btn.disabled = false; btn.classList.remove('busy'); btn.textContent = old; }
  };
}
