// The school library (1.20.0): the printed books a school lends. Librarians (admins, and staff the admin has
// marked as librarian) add books by scanning or typing the ISBN – the details and cover are looked up – or by
// typing them in, lend and take back copies at the library desk, and approve readers' reviews before anyone
// else sees them. Pupils see their loans and the books they have read, and write reviews; families see what
// each child has at home and has read before. The whole library can be imported from and exported to other
// library systems (CSV, Excel, MARC 21, MARCXML), for example Reading Cloud.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fail, readJson, readBody } from '../http.js';
import { requireUser, requireStaff, requireLibrarian, isLibrarian, isStaff, canSeePupil, fullName, pupilClassIds, STAFF } from '../perms.js';
import { consentState } from '../consent.js';
import { checkText } from '../books/wordcheck.js';
import { notifyParentsOfPupil } from '../notify.js';
import { buildCsv } from '../xlsx.js';
import { ZipWriter } from '../zip.js';
import { sniff } from '../files.js';
import { randomToken } from '../security.js';
import { normaliseIsbn, lookupIsbn, rankCovers, SOURCE_KEYS, SOURCES, COVER_HOSTS } from '../library/isbn.js';
import { addCharge, chargeOut, centsOf, copyFound, seesCharges } from '../library/charges.js';
import { titleToRecord, writeIso2709, writeMarcXml } from '../library/marc.js';
import * as X from '../library/transfer.js';
import { nextWaiting, openReservation, holdOf, holdCopy, copyFreed, releaseHold, expireHolds, collect, position } from '../library/reserve.js';

const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const nowIso = () => new Date().toISOString();
/** Today in the server's time zone (the school's), as YYYY-MM-DD. */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** A due date `days` from `from`; a Saturday or Sunday moves to the Monday. */
export function dueDate(days, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return today(d);
}
const COPY_STATUS = ['available', 'loaned', 'lost', 'damaged', 'withdrawn'];
const LANGS = ['en', 'fr', 'de', 'lb', 'pt', 'it', 'es', 'nl', ''];
const LANG_WORDS = { en: ['en', 'eng', 'english', 'anglais', 'englisch', 'englesch'], fr: ['fr', 'fre', 'fra', 'french', 'francais', 'français', 'französisch', 'franseisch'], de: ['de', 'ger', 'deu', 'german', 'deutsch', 'allemand', 'däitsch'], lb: ['lb', 'ltz', 'luxembourgish', 'luxembourgeois', 'luxemburgisch', 'lëtzebuergesch', 'letzebuergesch'], pt: ['pt', 'por', 'portuguese', 'portugais', 'português', 'portugues'], it: ['it', 'ita', 'italian', 'italien', 'italiano'], es: ['es', 'spa', 'spanish', 'espagnol', 'español'], nl: ['nl', 'dut', 'nld', 'dutch', 'néerlandais', 'nederlands'] };
const langOf = (s) => { const v = String(s || '').trim().toLowerCase(); if (!v) return ''; for (const [k, words] of Object.entries(LANG_WORDS)) if (words.includes(v)) return k; return ''; };
const STATUS_WORDS = { lost: /lost|missing|perdu|verloren/i, damaged: /damage|abîm|besch/i, withdrawn: /withdraw|discard|delet|weed|retir|ausgesondert/i };
const statusOf = (s) => { for (const [k, re] of Object.entries(STATUS_WORDS)) if (re.test(String(s || ''))) return k; return 'available'; };

const TITLE_FIELDS = { isbn: 20, title: 300, subtitle: 300, author: 200, illustrator: 200, publisher: 120, year: 10, lang: 5, age: 20, level: 20, shelfmark: 40, series: 200, summary: 2000, subjects: 400 };

export function libSettings(db, schoolId) {
  let s = db.get('SELECT * FROM lib_settings WHERE school_id = ?', schoolId);
  if (!s) { db.run('INSERT OR IGNORE INTO lib_settings(school_id) VALUES (?)', schoolId); s = db.get('SELECT * FROM lib_settings WHERE school_id = ?', schoolId); }
  let sources; try { sources = JSON.parse(s.sources); } catch { sources = []; }
  return { ...s, sources: (Array.isArray(sources) ? sources : []).filter((k) => SOURCE_KEYS.includes(k)) };
}
const settingsOut = (s) => ({ loanDays: s.loan_days, maxLoans: s.max_loans, maxRenewals: s.max_renewals, pupilsRenew: !!s.pupils_renew, maxReservations: s.max_reservations, holdDays: s.hold_days, sources: s.sources, barcodePrefix: s.barcode_prefix, nextBarcode: s.next_barcode,
  chargeLost: !!s.charge_lost, lostFee: s.lost_fee_cents, defaultPrice: s.default_price_cents });

function newBarcode(db, schoolId) {
  const s = libSettings(db, schoolId);
  let n = s.next_barcode;
  let code;
  do { code = `${s.barcode_prefix}${String(n).padStart(5, '0')}`; n++; } while (db.get('SELECT 1 AS x FROM lib_copies WHERE school_id = ? AND barcode = ?', schoolId, code));
  db.run('UPDATE lib_settings SET next_barcode = ? WHERE school_id = ?', n, schoolId);
  return code;
}
/** Luhn check digit of a string of digits (catches a mistyped digit and most swapped pairs). */
export function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return String((10 - (sum % 10)) % 10);
}
/**
 * 1.25.0: a library card number nobody can guess – "N", 8 random digits and a check digit (N48291573 + 6).
 * Before 1.25.0 a card was "P" + the person's number in the database, so anyone at the station could try P00001,
 * P00002… and borrow in someone else's name.
 */
export function randomCard(db, schoolId) {
  for (;;) {
    const d = String(crypto.randomInt(10000000, 100000000));
    const code = `N${d}${luhn(d)}`;
    if (!db.get('SELECT 1 AS x FROM users WHERE school_id = ? AND library_card = ? COLLATE NOCASE', schoolId, code)
      && !db.get('SELECT 1 AS x FROM lib_copies WHERE school_id = ? AND barcode = ? COLLATE NOCASE', schoolId, code)) return code;
  }
}
export const cardIsRandom = (code) => /^N\d{9}$/.test(code || '') && luhn(code.slice(1, 9)) === code[9];
function newCard(db, user) {
  const code = randomCard(db, user.school_id);
  db.run('UPDATE users SET library_card = ? WHERE id = ?', code, user.id);
  return code;
}

const className = (db, userId) => db.get('SELECT c.name FROM classes c JOIN class_pupils cp ON cp.class_id = c.id WHERE cp.pupil_id = ? AND c.archived = 0 ORDER BY c.name LIMIT 1', userId)?.name || '';
export const borrowerOut = (db, u) => u && ({ id: u.id, name: fullName(u), firstName: u.first_name, role: u.role, avatar: u.avatar, className: u.role === 'pupil' ? className(db, u.id) : '', card: u.library_card || '', yearGroup: u.year_group || '' });

/** How a reviewer is shown to others: first name and year, if the family lets the child's work be shared. */
function reviewerName(db, school, u, hide) {
  if (!u) return { name: '', year: '' };
  if (u.role !== 'pupil') return { name: hide ? '' : `${u.first_name} ${u.last_name ? u.last_name[0] + '.' : ''}`.trim(), year: '', staff: true };
  const share = consentState(db, school, u.id).allowed.share;
  return { name: hide || !share ? '' : u.first_name, year: u.year_group || '' };
}

function coverOf(t) { return t.cover_file ? `/files/${t.cover_file}` : null; }
export function titleOut(db, t, { full = false } = {}) {
  const c = db.get("SELECT COUNT(*) AS n, SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS free, SUM(CASE WHEN status = 'loaned' THEN 1 ELSE 0 END) AS out, SUM(CASE WHEN status = 'held' THEN 1 ELSE 0 END) AS held FROM lib_copies WHERE title_id = ? AND status IN ('available','loaned','held')", t.id);
  const r = db.get("SELECT COUNT(*) AS n, AVG(stars) AS avg FROM lib_reviews WHERE title_id = ? AND status = 'approved'", t.id);
  const out = {
    id: t.id, isbn: t.isbn, title: t.title, subtitle: t.subtitle, author: t.author, illustrator: t.illustrator, publisher: t.publisher, year: t.year,
    lang: t.lang, age: t.age, level: t.level, shelfmark: t.shelfmark, series: t.series, pages: t.pages, price: t.price_cents ?? null, cover: coverOf(t),
    copies: c.n || 0, available: c.free || 0, onLoan: c.out || 0, held: c.held || 0, waiting: db.get("SELECT COUNT(*) AS n FROM lib_reservations WHERE title_id = ? AND status = 'waiting'", t.id).n, reviews: r.n || 0, stars: r.avg ? Math.round(r.avg * 10) / 10 : null,
  };
  if (full) Object.assign(out, { summary: t.summary, subjects: t.subjects, source: t.source, extId: t.ext_id, createdAt: t.created_at,
    timesLent: db.get('SELECT COUNT(*) AS n FROM lib_loans WHERE title_id = ?', t.id).n });
  return out;
}

export const loanOut = (db, l, { withBorrower = false } = {}) => {
  const t = l.title_id ? db.get('SELECT * FROM lib_titles WHERE id = ?', l.title_id) : null;
  const c = l.copy_id ? db.get('SELECT barcode FROM lib_copies WHERE id = ?', l.copy_id) : null;
  const o = { id: l.id, titleId: l.title_id, copyId: l.copy_id, title: t?.title || '?', author: t?.author || '', cover: t ? coverOf(t) : null, barcode: c?.barcode || '', issuedAt: l.issued_at, due: l.due_date,
    returnedAt: l.returned_at, renewals: l.renewals, lost: !!l.lost, overdue: !l.returned_at && l.due_date < today(), remindedAt: l.reminded_at };
  if (withBorrower) o.borrower = l.borrower_id ? borrowerOut(db, db.get('SELECT * FROM users WHERE id = ?', l.borrower_id)) : null;
  return o;
};

/** A pupil's (or member of staff's) books: on loan now, read before, and their reviews. For the pupil, the family, staff and the Hatch pack. */
export function readerBooks(db, userId, { charges = false } = {}) {
  const current = db.all('SELECT * FROM lib_loans WHERE borrower_id = ? AND returned_at IS NULL ORDER BY due_date', userId).map((l) => loanOut(db, l));
  const past = db.all(`SELECT title_id, MAX(returned_at) AS last, COUNT(*) AS times FROM lib_loans WHERE borrower_id = ? AND returned_at IS NOT NULL AND title_id IS NOT NULL
    GROUP BY title_id ORDER BY last DESC LIMIT 300`, userId);
  const history = past.map((p) => { const t = db.get('SELECT * FROM lib_titles WHERE id = ?', p.title_id); return t && { titleId: t.id, title: t.title, author: t.author, cover: coverOf(t), returnedAt: p.last, times: p.times }; }).filter(Boolean);
  const reviews = db.all('SELECT r.*, t.title FROM lib_reviews r JOIN lib_titles t ON t.id = r.title_id WHERE r.user_id = ? ORDER BY r.updated_at DESC', userId)
    .map((r) => ({ id: r.id, titleId: r.title_id, title: r.title, stars: r.stars, body: r.body, hideName: !!r.hide_name, status: r.status, note: r.note, updatedAt: r.updated_at }));
  const reservations = db.all("SELECT r.*, t.title, t.author, t.cover_file FROM lib_reservations r JOIN lib_titles t ON t.id = r.title_id WHERE r.user_id = ? AND r.status IN ('waiting','ready') ORDER BY r.created_at", userId)
    .map((r) => ({ id: r.id, titleId: r.title_id, title: r.title, author: r.author, cover: r.cover_file ? `/files/${r.cover_file}` : null, status: r.status, position: r.status === 'waiting' ? position(db, r) : 0, readyAt: r.ready_at, createdAt: r.created_at }));
  const out = { current, history, reviews, reservations };
  // 1.22.0: what the family is asked to pay (open ones, and those settled in the last year)
  if (charges) out.charges = db.all("SELECT * FROM lib_charges WHERE pupil_id = ? AND (status = 'open' OR done_at >= ?) ORDER BY created_at DESC LIMIT 50", userId, new Date(Date.now() - 365 * 86400000).toISOString()).map((c) => chargeOut(c));
  return out;
}

// ---- Lending and taking back, for the desk and the self-service station (1.21.0) ------------------------------
const openLoanOf = (db, copyId) => db.get('SELECT * FROM lib_loans WHERE copy_id = ? AND returned_at IS NULL ORDER BY id DESC LIMIT 1', copyId);
const shortName = (u) => (u ? `${u.first_name} ${u.last_name ? u.last_name[0] + '.' : ''}`.trim() : '');

/** For an ISBN: the copy kept for this borrower on the reserved pile, or a copy on the shelf. */
export function copyForIsbn(db, titles, whoId) {
  const ids = titles.map((t) => t.id);
  const q = ids.map(() => '?').join(',');
  const mine = db.get(`SELECT c.* FROM lib_copies c JOIN lib_reservations r ON r.copy_id = c.id AND r.status = 'ready' WHERE c.title_id IN (${q}) AND c.status = 'held' AND r.user_id = ? LIMIT 1`, ...ids, whoId || 0);
  const copy = mine || db.get(`SELECT * FROM lib_copies WHERE title_id IN (${q}) AND status = 'available' ORDER BY barcode LIMIT 1`, ...ids)
    || db.get(`SELECT * FROM lib_copies WHERE title_id IN (${q}) AND status = 'held' ORDER BY barcode LIMIT 1`, ...ids);
  if (!copy) fail(409, 'no_copy_available', { title: titles[0].title });
  return copy;
}

/** Lends a copy (closing an old loan if forced). Throws 409s the desk can override with force. Returns the loan id. */
export function lendCopy(db, { copy, who, by = null, due = null, force = false, settings, quiet = false }) {
  const current = openLoanOf(db, copy.id);
  if (current && current.borrower_id === who.id) fail(409, 'already_lent_to_borrower');
  if (current && !force) {
    const other = current.borrower_id ? db.get('SELECT * FROM users WHERE id = ?', current.borrower_id) : null;
    fail(409, 'copy_on_loan', { borrower: other ? fullName(other) : '', due: current.due_date });
  }
  const hold = copy.status === 'held' ? holdOf(db, copy.id) : null;
  if (hold && hold.user_id !== who.id && !force) fail(409, 'copy_held', { for: shortName(db.get('SELECT * FROM users WHERE id = ?', hold.user_id)) });
  if (!current && !hold && copy.status !== 'available' && !force) fail(409, 'copy_not_available', { status: copy.status });
  if (!current && !hold && !force && !openReservation(db, copy.title_id, who.id)) {
    const w = nextWaiting(db, copy.title_id, who.id);
    if (w) fail(409, 'title_reserved', { for: shortName(db.get('SELECT * FROM users WHERE id = ?', w.user_id)) });
  }
  if (who.role === 'pupil' && !force) {
    const n = db.get('SELECT COUNT(*) AS n FROM lib_loans WHERE borrower_id = ? AND returned_at IS NULL', who.id).n;
    if (n >= settings.max_loans) fail(409, 'loan_limit', { max: settings.max_loans });
  }
  return db.tx(() => {
    if (current) db.run('UPDATE lib_loans SET returned_at = ?, returned_by = ? WHERE id = ?', nowIso(), by, current.id);
    if (hold && hold.user_id !== who.id) releaseHold(db, hold, 'waiting', { quiet });
    db.run("UPDATE lib_copies SET status = 'loaned' WHERE id = ?", copy.id);
    const id = db.insert('INSERT INTO lib_loans(school_id, copy_id, title_id, borrower_id, issued_by, due_date) VALUES (?,?,?,?,?,?)', copy.school_id, copy.id, copy.title_id, who.id, by, due || dueDate(settings.loan_days));
    collect(db, copy.title_id, who.id);
    return id;
  });
}

/** Takes a loan back; the copy goes on the reserved pile if someone is waiting. Returns { held: the person it is kept for }. */
export function returnLoan(db, { loan, copy, by = null, quiet = false }) {
  return db.tx(() => {
    db.run('UPDATE lib_loans SET returned_at = ?, returned_by = ? WHERE id = ?', nowIso(), by, loan.id);
    const c = copy || (loan.copy_id && db.get('SELECT * FROM lib_copies WHERE id = ?', loan.copy_id));
    return { held: c ? copyFreed(db, c, { quiet }) : null };
  });
}

export function register(r, app) {
  const sourceGet = (url, hosts, max) => app.fetchUrl(url, max, hosts);
  const lookups = new Map(); // isbn → { at, value } (one day)
  const previews = new Map(); // import token → parsed file (30 minutes)
  const sweepPreviews = () => { for (const [k, v] of previews) if (Date.now() - v.at > 30 * 60000) previews.delete(k); };

  const getTitle = (ctx, id) => {
    const t = ctx.db.get('SELECT * FROM lib_titles WHERE id = ? AND school_id = ?', Number(id), ctx.user.school_id);
    if (!t) fail(404, 'not_found');
    return t;
  };
  const getCopy = (ctx, id) => {
    const c = ctx.db.get('SELECT * FROM lib_copies WHERE id = ? AND school_id = ?', Number(id), ctx.user.school_id);
    if (!c) fail(404, 'not_found');
    return c;
  };
  const openLoan = (db, copyId) => db.get('SELECT * FROM lib_loans WHERE copy_id = ? AND returned_at IS NULL ORDER BY id DESC LIMIT 1', copyId);
  const borrowerById = (ctx, id) => {
    const b = ctx.db.get("SELECT * FROM users WHERE id = ? AND school_id = ? AND status IN ('active','leaving') AND role IN ('pupil','admin','teacher','support','specialist')", Number(id), ctx.user.school_id);
    if (!b) fail(404, 'borrower_not_found');
    return b;
  };

  /** Saves a cover from one of the catalogues (only their hosts) or a picture staff uploaded. */
  async function coverFrom(ctx, { coverUrl, coverFile }) {
    if (coverFile) {
      const f = ctx.db.get("SELECT id FROM files WHERE id = ? AND school_id = ? AND purpose = 'library_cover'", String(coverFile), ctx.user.school_id);
      if (!f) fail(400, 'bad_file');
      return f.id;
    }
    if (!coverUrl) return undefined;
    let buf;
    try { buf = await app.fetchUrl(String(coverUrl), 3 * 1024 * 1024, COVER_HOSTS); } catch { return null; }
    if (!buf || buf.length < 1200 || !['image/jpeg', 'image/png', 'image/webp'].includes(sniff(buf))) return null; // tiny images are "no cover" placeholders
    return (await app.files.save(ctx, { buffer: buf, purpose: 'library_cover', name: 'cover' })).id;
  }
  function cleanTitle(b, { partial = false } = {}) {
    const o = {};
    for (const [k, n] of Object.entries(TITLE_FIELDS)) if (b[k] !== undefined || !partial) o[k] = clip(b[k], n);
    if (o.isbn !== undefined) o.isbn = normaliseIsbn(o.isbn) || o.isbn.replace(/[^0-9Xx-]/g, '');
    if (o.lang !== undefined && !LANGS.includes(o.lang)) o.lang = langOf(o.lang);
    if (b.pages !== undefined || !partial) { const p = parseInt(b.pages, 10); o.pages = Number.isFinite(p) && p > 0 && p < 10000 ? p : null; }
    // 1.22.0: the price to replace the book – `price` in euros as typed, or `priceCents` from a catalogue
    if (b.price !== undefined) o.price_cents = centsOf(typeof b.price === 'number' ? Math.round(b.price * 100) : b.price);
    else if (b.priceCents !== undefined) o.price_cents = centsOf(Number(b.priceCents));
    else if (!partial) o.price_cents = null;
    return o;
  }

  // ---- Settings ---------------------------------------------------------------------------------------------
  r.get('/api/lending/settings', (ctx) => {
    const u = requireStaff(ctx);
    return { settings: settingsOut(libSettings(ctx.db, u.school_id)), sources: SOURCE_KEYS.map((k) => ({ key: k, name: SOURCES[k].name })), librarian: isLibrarian(u), demo: !!ctx.demo };
  });
  r.put('/api/lending/settings', async (ctx) => {
    const u = requireLibrarian(ctx);
    const b = await readJson(ctx.req);
    const s = libSettings(ctx.db, u.school_id);
    const num = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
    const prefix = b.barcodePrefix === undefined ? s.barcode_prefix : clip(b.barcodePrefix, 6).replace(/[^A-Z0-9-]/gi, '').toUpperCase();
    ctx.db.run('UPDATE lib_settings SET max_reservations = ?, hold_days = ? WHERE school_id = ?', num(b.maxReservations, 0, 20, s.max_reservations), num(b.holdDays, 1, 60, s.hold_days), u.school_id);
    // 1.22.0: lost books – whether families are asked to pay, the admin fee, and the price for books without one (euros)
    const eur = (v, d) => (v === undefined ? d : centsOf(v) ?? 0);
    ctx.db.run('UPDATE lib_settings SET charge_lost = ?, lost_fee_cents = ?, default_price_cents = ? WHERE school_id = ?',
      b.chargeLost === undefined ? s.charge_lost : (b.chargeLost ? 1 : 0), eur(b.lostFee, s.lost_fee_cents), eur(b.defaultPrice, s.default_price_cents), u.school_id);
    ctx.db.run('UPDATE lib_settings SET loan_days = ?, max_loans = ?, max_renewals = ?, pupils_renew = ?, sources = ?, barcode_prefix = ?, next_barcode = ? WHERE school_id = ?',
      num(b.loanDays, 1, 120, s.loan_days), num(b.maxLoans, 1, 20, s.max_loans), num(b.maxRenewals, 0, 10, s.max_renewals), b.pupilsRenew === undefined ? s.pupils_renew : (b.pupilsRenew ? 1 : 0),
      JSON.stringify(Array.isArray(b.sources) ? b.sources.filter((k) => SOURCE_KEYS.includes(k)) : s.sources), prefix, num(b.nextBarcode, 1, 9999999, s.next_barcode), u.school_id);
    app.audit(ctx, 'library_settings');
    return { settings: settingsOut(libSettings(ctx.db, u.school_id)) };
  });

  // ---- The catalogue (everyone at the school may browse it) -------------------------------------------------------
  r.get('/api/lending/titles', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil', 'parent']);
    const q = clip(ctx.query.q, 100).toLowerCase();
    const where = ['school_id = ?']; const args = [u.school_id];
    if (q) {
      const isbn = normaliseIsbn(q);
      if (isbn) { where.push('isbn = ?'); args.push(isbn); } else {
        where.push("(lower(title) LIKE ? OR lower(author) LIKE ? OR lower(series) LIKE ? OR lower(subjects) LIKE ? OR id IN (SELECT title_id FROM lib_copies WHERE lower(barcode) = ?))");
        args.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, q);
      }
    }
    if (ctx.query.lang) { where.push('lang = ?'); args.push(String(ctx.query.lang)); }
    if (ctx.query.age) { where.push('age = ?'); args.push(String(ctx.query.age)); }
    if (ctx.query.available === '1') { where.push("EXISTS (SELECT 1 FROM lib_copies c WHERE c.title_id = lib_titles.id AND c.status = 'available')"); }
    if (u.role === 'pupil' || u.role === 'parent') where.push("EXISTS (SELECT 1 FROM lib_copies c WHERE c.title_id = lib_titles.id AND c.status IN ('available','loaned','held'))");
    const sort = { new: 'created_at DESC', author: 'lower(author), lower(title)', popular: '(SELECT COUNT(*) FROM lib_loans l WHERE l.title_id = lib_titles.id) DESC, lower(title)' }[ctx.query.sort] || 'lower(title)';
    const page = Math.max(0, parseInt(ctx.query.page, 10) || 0);
    const total = ctx.db.get(`SELECT COUNT(*) AS n FROM lib_titles WHERE ${where.join(' AND ')}`, ...args).n;
    const rows = ctx.db.all(`SELECT * FROM lib_titles WHERE ${where.join(' AND ')} ORDER BY ${sort} LIMIT 60 OFFSET ?`, ...args, page * 60);
    const langs = ctx.db.all("SELECT DISTINCT lang FROM lib_titles WHERE school_id = ? AND lang != '' ORDER BY lang", u.school_id).map((x) => x.lang);
    const ages = ctx.db.all("SELECT DISTINCT age FROM lib_titles WHERE school_id = ? AND age != '' ORDER BY age", u.school_id).map((x) => x.age);
    return { titles: rows.map((t) => titleOut(ctx.db, t)), total, page, pages: Math.ceil(total / 60), langs, ages, librarian: isLibrarian(u) };
  });

  r.get('/api/lending/titles/:id', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil', 'parent']);
    const t = getTitle(ctx, ctx.params.id);
    const lib = isLibrarian(u);
    const out = titleOut(ctx.db, t, { full: true });
    if (isStaff(u)) {
      out.copyList = ctx.db.all('SELECT * FROM lib_copies WHERE title_id = ? ORDER BY barcode', t.id).map((c) => {
        const l = c.status === 'loaned' ? openLoan(ctx.db, c.id) : null;
        return { id: c.id, barcode: c.barcode, location: c.location, status: c.status, note: c.note, due: l?.due_date || null,
          borrower: lib && l?.borrower_id ? borrowerOut(ctx.db, ctx.db.get('SELECT * FROM users WHERE id = ?', l.borrower_id)) : null, loanId: lib ? l?.id || null : null };
      });
    }
    const school = ctx.school;
    out.reviewList = ctx.db.all("SELECT * FROM lib_reviews WHERE title_id = ? AND (status = 'approved' OR user_id = ?) ORDER BY created_at DESC LIMIT 100", t.id, u.id).map((rv) => {
      const who = ctx.db.get('SELECT * FROM users WHERE id = ?', rv.user_id);
      return { id: rv.id, stars: rv.stars, body: rv.body, status: rv.status, mine: rv.user_id === u.id, note: rv.user_id === u.id ? rv.note : '', hideName: !!rv.hide_name, ...reviewerName(ctx.db, school, who, !!rv.hide_name), createdAt: rv.created_at };
    });
    out.canReview = u.role === 'pupil' || isStaff(u);
    out.borrowedByMe = !!ctx.db.get('SELECT 1 AS x FROM lib_loans WHERE title_id = ? AND borrower_id = ?', t.id, u.id);
    // 1.21.0: reservations
    const mine = openReservation(ctx.db, t.id, u.id);
    out.myReservation = mine ? { id: mine.id, status: mine.status, position: mine.status === 'waiting' ? position(ctx.db, mine) : 0 } : null;
    out.haveIt = !!ctx.db.get('SELECT 1 AS x FROM lib_loans WHERE title_id = ? AND borrower_id = ? AND returned_at IS NULL', t.id, u.id);
    out.canReserve = (u.role === 'pupil' || isStaff(u)) && libSettings(ctx.db, u.school_id).max_reservations > 0;
    return { title: out, librarian: lib };
  });

  r.post('/api/lending/titles', async (ctx) => {
    const u = requireLibrarian(ctx);
    const b = await readJson(ctx.req);
    const f = cleanTitle(b);
    if (!f.title) fail(400, 'title_required');
    const cover = await coverFrom(ctx, b);
    const copies = Math.min(50, Math.max(0, parseInt(b.copies ?? 1, 10) || 0));
    const barcodes = (Array.isArray(b.barcodes) ? b.barcodes : []).map((x) => clip(x, 40)).filter(Boolean);
    for (const bc of barcodes) if (ctx.db.get('SELECT 1 AS x FROM lib_copies WHERE school_id = ? AND barcode = ?', u.school_id, bc)) fail(409, 'barcode_used', { barcode: bc });
    const id = ctx.db.tx(() => {
      const tid = ctx.db.insert(`INSERT INTO lib_titles(school_id, isbn, title, subtitle, author, illustrator, publisher, year, lang, age, level, shelfmark, series, pages, summary, subjects, price_cents, cover_file, source, created_by)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, u.school_id, f.isbn, f.title, f.subtitle, f.author, f.illustrator, f.publisher, f.year, f.lang, f.age, f.level, f.shelfmark, f.series, f.pages, f.summary, f.subjects, f.price_cents,
      cover || null, b.lookedUp ? 'lookup' : 'manual', u.id);
      const location = clip(b.location, 80);
      for (const bc of barcodes) ctx.db.run('INSERT INTO lib_copies(school_id, title_id, barcode, location) VALUES (?,?,?,?)', u.school_id, tid, bc, location);
      for (let i = barcodes.length; i < copies; i++) ctx.db.run('INSERT INTO lib_copies(school_id, title_id, barcode, location) VALUES (?,?,?,?)', u.school_id, tid, newBarcode(ctx.db, u.school_id), location);
      return tid;
    });
    return { title: titleOut(ctx.db, getTitle(ctx, id), { full: true }) };
  });

  r.put('/api/lending/titles/:id', async (ctx) => {
    const u = requireLibrarian(ctx);
    const t = getTitle(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    const f = cleanTitle(b, { partial: true });
    if (f.title === '') fail(400, 'title_required');
    const cover = b.removeCover ? null : await coverFrom(ctx, b);
    const sets = Object.keys(f).map((k) => `${k} = ?`);
    const vals = Object.values(f);
    if (cover !== undefined) { sets.push('cover_file = ?'); vals.push(cover); }
    sets.push('updated_at = ?'); vals.push(nowIso());
    ctx.db.run(`UPDATE lib_titles SET ${sets.join(', ')} WHERE id = ?`, ...vals, t.id);
    return { title: titleOut(ctx.db, getTitle(ctx, t.id), { full: true }) };
  });

  r.del('/api/lending/titles/:id', (ctx) => {
    const u = requireLibrarian(ctx);
    const t = getTitle(ctx, ctx.params.id);
    if (ctx.db.get('SELECT 1 AS x FROM lib_loans WHERE title_id = ? AND returned_at IS NULL', t.id)) fail(409, 'title_on_loan');
    ctx.db.run('DELETE FROM lib_titles WHERE id = ?', t.id);
    app.audit(ctx, 'library_title_deleted', `${t.id} ${t.title}`);
    return { ok: true, by: u.id };
  });

  // ---- Copies --------------------------------------------------------------------------------------------------
  r.post('/api/lending/titles/:id/copies', async (ctx) => {
    const u = requireLibrarian(ctx);
    const t = getTitle(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    const made = [];
    ctx.db.tx(() => {
      if (b.barcode) {
        const bc = clip(b.barcode, 40);
        if (ctx.db.get('SELECT 1 AS x FROM lib_copies WHERE school_id = ? AND barcode = ?', u.school_id, bc)) fail(409, 'barcode_used', { barcode: bc });
        made.push(ctx.db.insert('INSERT INTO lib_copies(school_id, title_id, barcode, location) VALUES (?,?,?,?)', u.school_id, t.id, bc, clip(b.location, 80)));
      } else {
        const n = Math.min(50, Math.max(1, parseInt(b.count, 10) || 1));
        for (let i = 0; i < n; i++) made.push(ctx.db.insert('INSERT INTO lib_copies(school_id, title_id, barcode, location) VALUES (?,?,?,?)', u.school_id, t.id, newBarcode(ctx.db, u.school_id), clip(b.location, 80)));
      }
    });
    return { copies: made.map((id) => ctx.db.get('SELECT id, barcode, location, status FROM lib_copies WHERE id = ?', id)) };
  });
  r.put('/api/lending/copies/:id', async (ctx) => {
    const u = requireLibrarian(ctx);
    const c = getCopy(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    if (b.barcode !== undefined) {
      const bc = clip(b.barcode, 40);
      if (!bc) fail(400, 'barcode_required');
      if (ctx.db.get('SELECT 1 AS x FROM lib_copies WHERE school_id = ? AND barcode = ? AND id != ?', u.school_id, bc, c.id)) fail(409, 'barcode_used', { barcode: bc });
      ctx.db.run('UPDATE lib_copies SET barcode = ? WHERE id = ?', bc, c.id);
    }
    if (b.location !== undefined) ctx.db.run('UPDATE lib_copies SET location = ? WHERE id = ?', clip(b.location, 80), c.id);
    if (b.note !== undefined) ctx.db.run('UPDATE lib_copies SET note = ? WHERE id = ?', clip(b.note, 300), c.id);
    let charged = null;
    if (b.status !== undefined && b.status !== c.status) {
      if (!['available', 'lost', 'damaged', 'withdrawn'].includes(b.status)) fail(400, 'bad_status');
      if (c.status === 'held') { const h = holdOf(ctx.db, c.id); if (h) releaseHold(ctx.db, h, 'waiting'); } // 1.21.0: off the reserved pile
      const l = openLoan(ctx.db, c.id);
      // Lost while on loan: the loan ends (the family sees it as lost); the book is no longer lent to anyone.
      if (l) ctx.db.run('UPDATE lib_loans SET returned_at = ?, returned_by = ?, lost = ? WHERE id = ?', nowIso(), u.id, b.status === 'lost' ? 1 : 0, l.id);
      ctx.db.run('UPDATE lib_copies SET status = ? WHERE id = ?', b.status, c.id);
      // 1.22.0: lost (or damaged) while a pupil had it – the family can be asked to pay
      const s = libSettings(ctx.db, u.school_id);
      const pupil = l?.borrower_id && ctx.db.get("SELECT * FROM users WHERE id = ? AND role = 'pupil'", l.borrower_id);
      const wanted = b.charge === undefined ? (b.status === 'lost' && !!s.charge_lost) : !!b.charge;
      if (pupil && wanted && (b.status === 'lost' || b.status === 'damaged')) {
        const t = ctx.db.get('SELECT * FROM lib_titles WHERE id = ?', c.title_id);
        const o = typeof b.charge === 'object' && b.charge ? b.charge : {};
        const price = o.price !== undefined ? centsOf(o.price) ?? 0 : (t?.price_cents ?? s.default_price_cents);
        const fee = o.fee !== undefined ? centsOf(o.fee) ?? 0 : (b.status === 'lost' ? s.lost_fee_cents : 0);
        if (price + fee > 0) charged = chargeOut(addCharge(ctx.db, { schoolId: u.school_id, pupil, loanId: l.id, copyId: c.id, title: t?.title || '', barcode: c.barcode, reason: b.status, price, fee, by: u.id, quiet: !!ctx.demo }));
      }
    }
    return { copy: ctx.db.get('SELECT id, barcode, location, status, note FROM lib_copies WHERE id = ?', c.id), charge: charged };
  });
  r.del('/api/lending/copies/:id', (ctx) => {
    requireLibrarian(ctx);
    const c = getCopy(ctx, ctx.params.id);
    if (openLoan(ctx.db, c.id)) fail(409, 'copy_on_loan');
    ctx.db.run('DELETE FROM lib_copies WHERE id = ?', c.id);
    return { ok: true };
  });
  /** Copies for printing barcode labels: one title, or the newest ones. */
  r.get('/api/lending/labels', (ctx) => {
    const u = requireLibrarian(ctx);
    const ids = String(ctx.query.titleIds || '').split(',').map(Number).filter((n) => n > 0).slice(0, 200);
    const rows = ids.length
      ? ctx.db.all(`SELECT c.id, c.barcode, t.title, t.shelfmark, t.author FROM lib_copies c JOIN lib_titles t ON t.id = c.title_id WHERE c.school_id = ? AND c.title_id IN (${ids.map(() => '?').join(',')}) AND c.status != 'withdrawn' ORDER BY t.title, c.barcode`, u.school_id, ...ids)
      : ctx.db.all("SELECT c.id, c.barcode, t.title, t.shelfmark, t.author FROM lib_copies c JOIN lib_titles t ON t.id = c.title_id WHERE c.school_id = ? AND c.status != 'withdrawn' AND c.added_at >= ? ORDER BY c.added_at DESC, c.barcode LIMIT 400",
        u.school_id, new Date(Date.now() - (parseInt(ctx.query.days, 10) || 7) * 86400000).toISOString());
    return { labels: rows };
  });

  // ---- Looking up an ISBN -------------------------------------------------------------------------------------------
  const lookupCount = new Map(); // school → [hour, n]
  r.get('/api/lending/lookup', async (ctx) => {
    const u = requireLibrarian(ctx);
    const isbn = normaliseIsbn(ctx.query.isbn);
    if (!isbn) fail(400, 'isbn_invalid');
    const have = ctx.db.get('SELECT * FROM lib_titles WHERE school_id = ? AND isbn = ? ORDER BY id LIMIT 1', u.school_id, isbn);
    const s = libSettings(ctx.db, u.school_id);
    let found = null;
    if (ctx.query.ask !== '0' && s.sources.length) {
      const cached = lookups.get(isbn);
      if (cached && Date.now() - cached.at < 86400000) found = cached.value;
      else {
        const hour = Math.floor(Date.now() / 3600000);
        const [h, n] = lookupCount.get(u.school_id) || [hour, 0];
        const count = h === hour ? n + 1 : 1;
        lookupCount.set(u.school_id, [hour, count]);
        if (count > 600) fail(429, 'too_many_lookups');
        found = await lookupIsbn(isbn, s.sources, sourceGet, { googleKey: app.cfg.googleBooksKey });
        // 1.22.0: the biggest real picture first; placeholders dropped
        if (found?.covers?.length) {
          const ranked = await rankCovers(found, sourceGet);
          found.covers = ranked.map((c) => c.url); found.coverFrom = ranked.map((c) => c.from); found.coverSizes = ranked.map((c) => (c.w ? `${c.w}×${c.h}` : ''));
        }
        lookups.set(isbn, { at: Date.now(), value: found });
        if (lookups.size > 5000) lookups.delete(lookups.keys().next().value);
      }
    }
    return { isbn, existing: have ? titleOut(ctx.db, have) : null, found, sources: s.sources.map((k) => SOURCES[k].name) };
  });

  // ---- The library desk ---------------------------------------------------------------------------------------------
  /** What a scanned or typed code is: a copy's barcode, a library card, or an ISBN. */
  function resolve(ctx, raw) {
    const code = clip(raw, 60);
    if (!code) fail(400, 'code_required');
    const sid = ctx.user.school_id;
    const copy = ctx.db.get('SELECT * FROM lib_copies WHERE school_id = ? AND barcode = ? COLLATE NOCASE', sid, code);
    if (copy) return { type: 'copy', copy };
    const card = ctx.db.get("SELECT * FROM users WHERE school_id = ? AND library_card = ? COLLATE NOCASE AND library_card != '' AND status IN ('active','leaving')", sid, code);
    if (card) return { type: 'borrower', borrower: card };
    const isbn = normaliseIsbn(code);
    if (isbn) {
      const titles = ctx.db.all('SELECT * FROM lib_titles WHERE school_id = ? AND isbn = ?', sid, isbn);
      if (titles.length) return { type: 'title', titles, isbn };
      return { type: 'unknown', isbn };
    }
    return { type: 'unknown', code };
  }
  const borrowerDetail = (db, b) => ({ ...borrowerOut(db, b), loans: db.all('SELECT * FROM lib_loans WHERE borrower_id = ? AND returned_at IS NULL ORDER BY due_date', b.id).map((l) => loanOut(db, l)),
    recent: db.all('SELECT * FROM lib_loans WHERE borrower_id = ? AND returned_at IS NOT NULL ORDER BY returned_at DESC LIMIT 8', b.id).map((l) => loanOut(db, l)) });
  const copyDetail = (db, c) => {
    const t = db.get('SELECT * FROM lib_titles WHERE id = ?', c.title_id);
    const l = openLoan(db, c.id);
    return { copy: { id: c.id, barcode: c.barcode, status: c.status, location: c.location }, title: titleOut(db, t), loan: l ? loanOut(db, l, { withBorrower: true }) : null };
  };

  r.get('/api/lending/scan', (ctx) => {
    requireLibrarian(ctx);
    const x = resolve(ctx, ctx.query.code);
    if (x.type === 'copy') return { type: 'copy', ...copyDetail(ctx.db, x.copy) };
    if (x.type === 'borrower') return { type: 'borrower', borrower: borrowerDetail(ctx.db, x.borrower) };
    if (x.type === 'title') return { type: 'title', titles: x.titles.map((t) => titleOut(ctx.db, t)), isbn: x.isbn };
    return x;
  });

  r.get('/api/lending/borrowers', (ctx) => {
    const u = requireLibrarian(ctx);
    const q = clip(ctx.query.q, 60).toLowerCase();
    const where = ["u.school_id = ?", "u.status IN ('active','leaving')", "u.role IN ('pupil','admin','teacher','support','specialist')", 'COALESCE(u.is_sample, 0) = 0'];
    const args = [u.school_id];
    if (q) { where.push("(lower(u.first_name || ' ' || u.last_name) LIKE ? OR lower(u.last_name || ' ' || u.first_name) LIKE ? OR lower(u.library_card) = ?)"); args.push(`%${q}%`, `%${q}%`, q); }
    if (ctx.query.classId) { where.push('u.id IN (SELECT pupil_id FROM class_pupils WHERE class_id = ?)'); args.push(Number(ctx.query.classId)); }
    if (!q && !ctx.query.classId) return { borrowers: [] };
    const rows = ctx.db.all(`SELECT u.* FROM users u WHERE ${where.join(' AND ')} ORDER BY u.role != 'pupil', lower(u.first_name), lower(u.last_name) LIMIT 60`, ...args);
    return { borrowers: rows.map((b) => ({ ...borrowerOut(ctx.db, b),
      loans: ctx.db.get('SELECT COUNT(*) AS n FROM lib_loans WHERE borrower_id = ? AND returned_at IS NULL', b.id).n,
      overdue: ctx.db.get('SELECT COUNT(*) AS n FROM lib_loans WHERE borrower_id = ? AND returned_at IS NULL AND due_date < ?', b.id, today()).n,
      read: ctx.db.get('SELECT COUNT(DISTINCT title_id) AS n FROM lib_loans WHERE borrower_id = ? AND returned_at IS NOT NULL', b.id).n,
      reserved: ctx.db.get("SELECT COUNT(*) AS n FROM lib_reservations WHERE user_id = ? AND status IN ('waiting','ready')", b.id).n })) };
  });
  r.get('/api/lending/borrowers/:id', (ctx) => {
    requireLibrarian(ctx);
    const who = borrowerById(ctx, ctx.params.id);
    const out = borrowerDetail(ctx.db, who);
    if (ctx.query.full === '1') { // 1.21.0: everything this reader has borrowed, reviewed and reserved
      out.history = ctx.db.all('SELECT * FROM lib_loans WHERE borrower_id = ? ORDER BY issued_at DESC', who.id).map((l) => loanOut(ctx.db, l));
      Object.assign(out, (({ reviews, reservations, charges }) => ({ reviews, reservations, charges }))(readerBooks(ctx.db, who.id, { charges: true })));
    }
    return { borrower: out };
  });

  r.post('/api/lending/issue', async (ctx) => {
    const u = requireLibrarian(ctx);
    const b = await readJson(ctx.req);
    const who = borrowerById(ctx, b.borrowerId);
    const s = libSettings(ctx.db, u.school_id);
    let copy = b.copyId ? getCopy(ctx, b.copyId) : null;
    if (!copy) {
      const x = resolve(ctx, b.code);
      if (x.type === 'copy') copy = x.copy;
      else if (x.type === 'title') copy = copyForIsbn(ctx.db, x.titles, who.id);
      else if (x.type === 'borrower') fail(400, 'scanned_a_card');
      else fail(404, 'not_in_library', { isbn: x.isbn || null });
    }
    const due = /^\d{4}-\d{2}-\d{2}$/.test(b.due || '') && b.due >= today() ? b.due : null;
    const id = lendCopy(ctx.db, { copy, who, by: u.id, due, force: !!b.force, settings: s, quiet: !!ctx.demo });
    return { loan: loanOut(ctx.db, ctx.db.get('SELECT * FROM lib_loans WHERE id = ?', id), { withBorrower: true }), borrower: borrowerDetail(ctx.db, who) };
  });

  r.post('/api/lending/return', async (ctx) => {
    const u = requireLibrarian(ctx);
    const b = await readJson(ctx.req);
    let loan = b.loanId ? ctx.db.get('SELECT * FROM lib_loans WHERE id = ? AND school_id = ?', Number(b.loanId), u.school_id) : null;
    let copy = loan?.copy_id ? ctx.db.get('SELECT * FROM lib_copies WHERE id = ?', loan.copy_id) : b.copyId ? getCopy(ctx, b.copyId) : null;
    if (!loan && !copy) {
      const x = resolve(ctx, b.code);
      if (x.type === 'copy') copy = x.copy;
      else if (x.type === 'title') {
        // An ISBN: if exactly one copy of it is out, that is the one coming back.
        const out = ctx.db.all(`SELECT c.* FROM lib_copies c WHERE c.title_id IN (${x.titles.map(() => '?').join(',')}) AND c.status = 'loaned'`, ...x.titles.map((t) => t.id));
        if (out.length !== 1) fail(409, out.length ? 'several_copies_out' : 'not_on_loan', { title: x.titles[0].title });
        copy = out[0];
      } else fail(404, 'not_in_library', { isbn: x.isbn || null });
    }
    if (!loan && copy) loan = openLoan(ctx.db, copy.id);
    if (!loan || loan.returned_at) {
      const title = copy ? ctx.db.get('SELECT title FROM lib_titles WHERE id = ?', copy.title_id)?.title : '';
      if (copy?.status === 'held') { const h = holdOf(ctx.db, copy.id); const w = h && ctx.db.get('SELECT * FROM users WHERE id = ?', h.user_id); fail(409, 'copy_held', { title, for: w ? fullName(w) : '' }); }
      if (copy && copy.status !== 'available' && copy.status !== 'withdrawn') { // found again
        const wasLost = copy.status === 'lost';
        const { held, ch } = ctx.db.tx(() => ({ ch: wasLost ? copyFound(ctx.db, copy.id, u.id) : null, held: copyFreed(ctx.db, copy, { quiet: !!ctx.demo }) }));
        // 1.22.0: an open charge for it ends; a paid one is pointed out, so the school can give the money back
        const paid = (ch?.paid || []).map((c) => ({ ...chargeOut(c), pupil: fullName(ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', c.pupil_id) || {}) }));
        if (held || ch?.cancelled || paid.length) return { found: true, title, reservedFor: held ? fullName(held) : null, chargesCancelled: ch?.cancelled || 0, paidCharges: paid };
      }
      fail(409, 'not_on_loan', { title });
    }
    const { held } = returnLoan(ctx.db, { loan, copy, by: u.id, quiet: !!ctx.demo });
    const done = ctx.db.get('SELECT * FROM lib_loans WHERE id = ?', loan.id);
    return { loan: loanOut(ctx.db, done, { withBorrower: true }), late: done.due_date < today(), reservedFor: held ? fullName(held) : null };
  });

  r.post('/api/lending/loans/:id/renew', async (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil']);
    const l = ctx.db.get('SELECT * FROM lib_loans WHERE id = ? AND school_id = ? AND returned_at IS NULL', Number(ctx.params.id), u.school_id);
    if (!l) fail(404, 'not_found');
    const s = libSettings(ctx.db, u.school_id);
    const lib = isLibrarian(u);
    if (!lib && !(u.role === 'pupil' && l.borrower_id === u.id && s.pupils_renew)) fail(403, 'forbidden');
    const b = await readJson(ctx.req).catch(() => ({}));
    if (l.renewals >= s.max_renewals && !(lib && b.force)) fail(409, 'renew_limit', { max: s.max_renewals });
    const due = dueDate(s.loan_days);
    ctx.db.run('UPDATE lib_loans SET due_date = ?, renewals = renewals + 1, reminded_at = NULL WHERE id = ?', due > l.due_date ? due : l.due_date, l.id);
    return { loan: loanOut(ctx.db, ctx.db.get('SELECT * FROM lib_loans WHERE id = ?', l.id), { withBorrower: lib }) };
  });

  r.get('/api/lending/loans', (ctx) => {
    const u = requireLibrarian(ctx);
    const view = ['current', 'overdue', 'returned'].includes(ctx.query.view) ? ctx.query.view : 'current';
    const where = ['l.school_id = ?']; const args = [u.school_id];
    if (view === 'returned') where.push('l.returned_at IS NOT NULL');
    else where.push('l.returned_at IS NULL');
    if (view === 'overdue') { where.push('l.due_date < ?'); args.push(today()); }
    if (ctx.query.classId) { where.push('l.borrower_id IN (SELECT pupil_id FROM class_pupils WHERE class_id = ?)'); args.push(Number(ctx.query.classId)); }
    const order = view === 'returned' ? 'l.returned_at DESC' : 'l.due_date, l.id';
    const rows = ctx.db.all(`SELECT l.* FROM lib_loans l WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 500`, ...args);
    const counts = {
      current: ctx.db.get('SELECT COUNT(*) AS n FROM lib_loans WHERE school_id = ? AND returned_at IS NULL', u.school_id).n,
      overdue: ctx.db.get('SELECT COUNT(*) AS n FROM lib_loans WHERE school_id = ? AND returned_at IS NULL AND due_date < ?', u.school_id, today()).n,
      titles: ctx.db.get('SELECT COUNT(*) AS n FROM lib_titles WHERE school_id = ?', u.school_id).n,
      copies: ctx.db.get("SELECT COUNT(*) AS n FROM lib_copies WHERE school_id = ? AND status IN ('available','loaned','held')", u.school_id).n,
      reservations: ctx.db.get("SELECT COUNT(*) AS n FROM lib_reservations WHERE school_id = ? AND status IN ('waiting','ready')", u.school_id).n,
      pendingReviews: ctx.db.get("SELECT COUNT(*) AS n FROM lib_reviews WHERE school_id = ? AND status = 'pending'", u.school_id).n,
      charges: ctx.db.get("SELECT COUNT(*) AS n FROM lib_charges WHERE school_id = ? AND status = 'open'", u.school_id).n,
    };
    return { loans: rows.map((l) => loanOut(ctx.db, l, { withBorrower: true })), counts, view };
  });

  /** Overdue books: a short note to each child's family (once a day at most per book). */
  r.post('/api/lending/remind', async (ctx) => {
    const u = requireLibrarian(ctx);
    const b = await readJson(ctx.req);
    const ids = (Array.isArray(b.loanIds) ? b.loanIds : []).map(Number).filter(Boolean);
    const rows = ctx.db.all(`SELECT * FROM lib_loans WHERE school_id = ? AND returned_at IS NULL AND due_date < ? AND borrower_id IS NOT NULL${ids.length ? ` AND id IN (${ids.map(() => '?').join(',')})` : ''}`, u.school_id, today(), ...ids);
    let sent = 0; let skipped = 0;
    const dayAgo = new Date(Date.now() - 20 * 3600000).toISOString();
    for (const l of rows) {
      const p = ctx.db.get("SELECT * FROM users WHERE id = ? AND role = 'pupil'", l.borrower_id);
      if (!p || (l.reminded_at && l.reminded_at > dayAgo)) { skipped++; continue; }
      const t = ctx.db.get('SELECT title FROM lib_titles WHERE id = ?', l.title_id);
      if (!ctx.demo) notifyParentsOfPupil(ctx.db, p, 'library_overdue', { pupil: p.first_name, title: t?.title || '', date: l.due_date.split('-').reverse().join('.') });
      ctx.db.run('UPDATE lib_loans SET reminded_at = ? WHERE id = ?', nowIso(), l.id);
      sent++;
    }
    app.audit(ctx, 'library_reminders', String(sent));
    return { sent, skipped };
  });

  // ---- Library cards ----------------------------------------------------------------------------------------------
  r.get('/api/lending/cards', (ctx) => {
    const u = requireLibrarian(ctx);
    const classId = Number(ctx.query.classId);
    const pupils = classId
      ? ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.school_id = ? AND u.status = 'active' AND COALESCE(u.is_sample, 0) = 0 ORDER BY lower(u.first_name), lower(u.last_name)", classId, u.school_id)
      : [];
    if (ctx.query.make === '1') ctx.db.tx(() => { for (const p of pupils) if (!p.library_card) p.library_card = newCard(ctx.db, p); });
    return { cards: pupils.map((p) => borrowerOut(ctx.db, p)), school: ctx.school?.name || '', guessable: pupils.filter((p) => p.library_card && !cardIsRandom(p.library_card)).length };
  });
  /** 1.25.0: new random numbers for a class's cards (or the whole school's) – the old cards and lists stop working. */
  r.post('/api/lending/cards/reissue', async (ctx) => {
    const u = requireLibrarian(ctx);
    const b = await readJson(ctx.req);
    const classId = Number(b.classId) || null;
    const people = classId
      ? ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.school_id = ? AND u.status IN ('active','leaving')", classId, u.school_id)
      : ctx.db.all("SELECT * FROM users WHERE school_id = ? AND library_card != '' AND status IN ('active','leaving')", u.school_id);
    const only = b.onlyGuessable !== false;
    let n = 0;
    ctx.db.tx(() => { for (const p of people) if (p.library_card && (!only || !cardIsRandom(p.library_card))) { newCard(ctx.db, p); n++; } });
    app.audit(ctx, 'library_cards_reissued', `${classId || 'school'} ${n}`);
    return { reissued: n };
  });
  r.put('/api/lending/cards/:id', async (ctx) => {
    const u = requireLibrarian(ctx);
    const who = borrowerById(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    const card = clip(b.card, 40);
    if (card && ctx.db.get('SELECT 1 AS x FROM users WHERE school_id = ? AND library_card = ? COLLATE NOCASE AND id != ?', u.school_id, card, who.id)) fail(409, 'card_used');
    if (card && ctx.db.get('SELECT 1 AS x FROM lib_copies WHERE school_id = ? AND barcode = ? COLLATE NOCASE', u.school_id, card)) fail(409, 'card_is_a_book');
    ctx.db.run('UPDATE users SET library_card = ? WHERE id = ?', card, who.id);
    return { borrower: borrowerOut(ctx.db, ctx.db.get('SELECT * FROM users WHERE id = ?', who.id)) };
  });

  // ---- Reservations (1.21.0) ----------------------------------------------------------------------------------
  r.post('/api/lending/titles/:id/reserve', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil']);
    const t = getTitle(ctx, ctx.params.id);
    const s = libSettings(ctx.db, u.school_id);
    if (!s.max_reservations) fail(403, 'reservations_off');
    if (openReservation(ctx.db, t.id, u.id)) fail(409, 'already_reserved');
    if (ctx.db.get('SELECT 1 AS x FROM lib_loans WHERE title_id = ? AND borrower_id = ? AND returned_at IS NULL', t.id, u.id)) fail(409, 'you_have_it');
    if (!ctx.db.get("SELECT 1 AS x FROM lib_copies WHERE title_id = ? AND status IN ('available','loaned','held')", t.id)) fail(409, 'no_copies');
    const n = ctx.db.get("SELECT COUNT(*) AS n FROM lib_reservations WHERE user_id = ? AND status IN ('waiting','ready')", u.id).n;
    if (n >= s.max_reservations && !isLibrarian(u)) fail(409, 'reservation_limit', { max: s.max_reservations });
    const id = ctx.db.insert('INSERT INTO lib_reservations(school_id, title_id, user_id) VALUES (?,?,?)', u.school_id, t.id, u.id);
    const res = ctx.db.get('SELECT * FROM lib_reservations WHERE id = ?', id);
    return { reservation: { id, status: 'waiting', position: position(ctx.db, res) }, onShelf: ctx.db.get("SELECT COUNT(*) AS n FROM lib_copies WHERE title_id = ? AND status = 'available'", t.id).n };
  });
  r.del('/api/lending/reservations/:id', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil']);
    const res = ctx.db.get('SELECT * FROM lib_reservations WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!res) fail(404, 'not_found');
    if (res.user_id !== u.id && !isLibrarian(u)) fail(403, 'forbidden');
    if (!['waiting', 'ready'].includes(res.status)) return { ok: true };
    ctx.db.tx(() => releaseHold(ctx.db, res, 'cancelled', { quiet: !!ctx.demo }));
    return { ok: true };
  });
  /** Librarians: who is waiting for what, and what is on the reserved pile. */
  r.get('/api/lending/reservations', (ctx) => {
    const u = requireLibrarian(ctx);
    const s = libSettings(ctx.db, u.school_id);
    ctx.db.tx(() => expireHolds(ctx.db, u.school_id, s.hold_days, { quiet: !!ctx.demo }));
    const rows = ctx.db.all("SELECT r.*, t.title, t.author, t.shelfmark FROM lib_reservations r JOIN lib_titles t ON t.id = r.title_id WHERE r.school_id = ? AND r.status IN ('waiting','ready') ORDER BY r.status DESC, r.created_at", u.school_id);
    const out = (r) => {
      const who = ctx.db.get('SELECT * FROM users WHERE id = ?', r.user_id);
      const copy = r.copy_id ? ctx.db.get('SELECT barcode FROM lib_copies WHERE id = ?', r.copy_id) : null;
      return { id: r.id, titleId: r.title_id, title: r.title, author: r.author, shelfmark: r.shelfmark, status: r.status, createdAt: r.created_at, readyAt: r.ready_at, barcode: copy?.barcode || '',
        borrower: borrowerOut(ctx.db, who), position: r.status === 'waiting' ? position(ctx.db, r) : 0,
        onShelf: r.status === 'waiting' ? ctx.db.get("SELECT COUNT(*) AS n FROM lib_copies WHERE title_id = ? AND status = 'available'", r.title_id).n : 0,
        until: r.ready_at ? new Date(Date.parse(r.ready_at) + s.hold_days * 86400000).toISOString() : null };
    };
    return { ready: rows.filter((r) => r.status === 'ready').map(out), waiting: rows.filter((r) => r.status === 'waiting').map(out), holdDays: s.hold_days };
  });
  /** Librarians: take a copy off the shelf (scanned, or the first one) and put it on the reserved pile. */
  r.post('/api/lending/reservations/:id/hold', async (ctx) => {
    const u = requireLibrarian(ctx);
    const res = ctx.db.get("SELECT * FROM lib_reservations WHERE id = ? AND school_id = ? AND status = 'waiting'", Number(ctx.params.id), u.school_id);
    if (!res) fail(404, 'not_found');
    const b = await readJson(ctx.req).catch(() => ({}));
    let copy = b.code ? ctx.db.get('SELECT * FROM lib_copies WHERE school_id = ? AND barcode = ? COLLATE NOCASE', u.school_id, clip(b.code, 40))
      : ctx.db.get("SELECT * FROM lib_copies WHERE title_id = ? AND status = 'available' ORDER BY barcode LIMIT 1", res.title_id);
    if (!copy || copy.title_id !== res.title_id) fail(409, 'not_this_book');
    if (copy.status !== 'available') fail(409, 'copy_not_available', { status: copy.status });
    const who = ctx.db.tx(() => holdCopy(ctx.db, copy, res, { quiet: !!ctx.demo }));
    return { ok: true, barcode: copy.barcode, for: who ? fullName(who) : '' };
  });

  // ---- Reviews -----------------------------------------------------------------------------------------------------
  r.post('/api/lending/titles/:id/review', async (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil']);
    const t = getTitle(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    const stars = parseInt(b.stars, 10);
    if (!(stars >= 1 && stars <= 5)) fail(400, 'stars_required');
    const body = clip(b.body, 1000);
    const flags = [...new Map(['en', 'fr', 'de'].flatMap((l) => checkText(body, l)).map((f) => [f.word.toLowerCase(), f])).values()];
    const auto = isLibrarian(u); // a librarian's own review needs no second look
    const have = ctx.db.get('SELECT * FROM lib_reviews WHERE title_id = ? AND user_id = ?', t.id, u.id);
    const status = auto ? 'approved' : 'pending';
    if (have) ctx.db.run('UPDATE lib_reviews SET stars = ?, body = ?, hide_name = ?, flags = ?, status = ?, note = ?, decided_by = ?, decided_at = ?, updated_at = ? WHERE id = ?',
      stars, body, b.hideName ? 1 : 0, JSON.stringify(flags), status, '', auto ? u.id : null, auto ? nowIso() : null, nowIso(), have.id);
    else ctx.db.run('INSERT INTO lib_reviews(school_id, title_id, user_id, stars, body, hide_name, flags, status, decided_by, decided_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      u.school_id, t.id, u.id, stars, body, b.hideName ? 1 : 0, JSON.stringify(flags), status, auto ? u.id : null, auto ? nowIso() : null);
    return { status };
  });
  r.del('/api/lending/reviews/:id', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil']);
    const rv = ctx.db.get('SELECT * FROM lib_reviews WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!rv) fail(404, 'not_found');
    if (rv.user_id !== u.id && !isLibrarian(u)) fail(403, 'forbidden');
    ctx.db.run('DELETE FROM lib_reviews WHERE id = ?', rv.id);
    return { ok: true };
  });
  r.get('/api/lending/reviews', (ctx) => {
    const u = requireLibrarian(ctx);
    const status = ['pending', 'approved', 'rejected'].includes(ctx.query.status) ? ctx.query.status : 'pending';
    const rows = ctx.db.all(`SELECT r.*, t.title FROM lib_reviews r JOIN lib_titles t ON t.id = r.title_id WHERE r.school_id = ? AND r.status = ? ORDER BY r.updated_at ${status === 'pending' ? 'ASC' : 'DESC'} LIMIT 200`, u.school_id, status);
    return { reviews: rows.map((rv) => {
      const who = ctx.db.get('SELECT * FROM users WHERE id = ?', rv.user_id);
      let flags = []; try { flags = JSON.parse(rv.flags); } catch {}
      return { id: rv.id, titleId: rv.title_id, title: rv.title, stars: rv.stars, body: rv.body, hideName: !!rv.hide_name, flags, status: rv.status, note: rv.note,
        author: borrowerOut(ctx.db, who), shownAs: reviewerName(ctx.db, ctx.school, who, !!rv.hide_name), updatedAt: rv.updated_at };
    }) };
  });
  r.post('/api/lending/reviews/:id/decide', async (ctx) => {
    const u = requireLibrarian(ctx);
    const rv = ctx.db.get('SELECT * FROM lib_reviews WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!rv) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    ctx.db.run('UPDATE lib_reviews SET status = ?, note = ?, decided_by = ?, decided_at = ? WHERE id = ?', b.approve ? 'approved' : 'rejected', clip(b.note, 300), u.id, nowIso(), rv.id);
    return { ok: true };
  });

  // ---- What families are asked to pay (1.22.0) -------------------------------------------------------------------------
  const pupilLine = (db, id) => { const p = db.get('SELECT id, first_name, last_name FROM users WHERE id = ?', id); return p ? { id: p.id, name: fullName(p), className: className(db, p.id) } : null; };
  r.get('/api/lending/charges', (ctx) => {
    const u = requireLibrarian(ctx);
    const status = ['open', 'paid', 'waived', 'cancelled', 'all'].includes(ctx.query.status) ? ctx.query.status : 'open';
    const rows = status === 'all'
      ? ctx.db.all('SELECT * FROM lib_charges WHERE school_id = ? ORDER BY created_at DESC LIMIT 1000', u.school_id)
      : ctx.db.all('SELECT * FROM lib_charges WHERE school_id = ? AND status = ? ORDER BY created_at DESC LIMIT 1000', u.school_id, status);
    const open = ctx.db.get("SELECT COUNT(*) AS n, COALESCE(SUM(price_cents + fee_cents), 0) AS total FROM lib_charges WHERE school_id = ? AND status = 'open'", u.school_id);
    return { charges: rows.map((c) => chargeOut(c, { withPupil: pupilLine(ctx.db, c.pupil_id) })), open: { count: open.n, total: open.total } };
  });
  r.post('/api/lending/charges', async (ctx) => {
    const u = requireLibrarian(ctx);
    const b = await readJson(ctx.req);
    const pupil = ctx.db.get("SELECT * FROM users WHERE id = ? AND school_id = ? AND role = 'pupil'", Number(b.pupilId), u.school_id);
    if (!pupil) fail(404, 'pupil_not_found');
    const price = centsOf(b.price) ?? 0, fee = centsOf(b.fee) ?? 0;
    if (price + fee <= 0) fail(400, 'amount_needed');
    const c = addCharge(ctx.db, { schoolId: u.school_id, pupil, title: clip(b.title, 300), barcode: clip(b.barcode, 40), reason: ['lost', 'damaged', 'other'].includes(b.reason) ? b.reason : 'other', price, fee, note: clip(b.note, 300), by: u.id, quiet: !!ctx.demo });
    app.audit(ctx, 'library_charge_added', String(c.id));
    return { charge: chargeOut(c) };
  });
  r.put('/api/lending/charges/:id', async (ctx) => {
    const u = requireLibrarian(ctx);
    const c = ctx.db.get('SELECT * FROM lib_charges WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!c) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    if (b.price !== undefined) ctx.db.run('UPDATE lib_charges SET price_cents = ? WHERE id = ?', centsOf(b.price) ?? 0, c.id);
    if (b.fee !== undefined) ctx.db.run('UPDATE lib_charges SET fee_cents = ? WHERE id = ?', centsOf(b.fee) ?? 0, c.id);
    if (b.note !== undefined) ctx.db.run('UPDATE lib_charges SET note = ? WHERE id = ?', clip(b.note, 300), c.id);
    if (b.status !== undefined) {
      if (!['open', 'paid', 'waived', 'cancelled'].includes(b.status)) fail(400, 'bad_status');
      ctx.db.run('UPDATE lib_charges SET status = ?, done_at = ?, done_by = ? WHERE id = ?', b.status, b.status === 'open' ? null : nowIso(), b.status === 'open' ? null : u.id, c.id);
      app.audit(ctx, 'library_charge_' + b.status, String(c.id));
    }
    return { charge: chargeOut(ctx.db.get('SELECT * FROM lib_charges WHERE id = ?', c.id), { withPupil: pupilLine(ctx.db, c.pupil_id) }) };
  });

  // ---- Pupils and families -----------------------------------------------------------------------------------------
  r.get('/api/lending/mine', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'pupil']);
    const s = libSettings(ctx.db, u.school_id);
    const mine = readerBooks(ctx.db, u.id);
    const reviewed = new Set(mine.reviews.map((x) => x.titleId));
    return { ...mine, toReview: mine.history.filter((h) => !reviewed.has(h.titleId)).slice(0, 6), canRenew: u.role === 'pupil' ? !!s.pupils_renew : isLibrarian(u), maxRenewals: s.max_renewals, card: u.library_card || '' };
  });
  r.get('/api/lending/child/:id', (ctx) => {
    const u = requireUser(ctx, [...STAFF, 'parent', 'pupil']);
    const p = canSeePupil(ctx.db, u, ctx.params.id);
    if (!p) fail(404, 'pupil_not_found');
    // 1.22.0: charges are shown to the parents who get the school's bills, and to librarians – not to the child
    return readerBooks(ctx.db, p.id, { charges: u.role === 'parent' ? seesCharges(ctx.db, u.id, p.id) : isLibrarian(u) });
  });

  // ---- Import ---------------------------------------------------------------------------------------------------------
  r.post('/api/lending/import/preview', async (ctx) => {
    const u = requireLibrarian(ctx);
    sweepPreviews();
    const buf = await readBody(ctx.req, (ctx.demo ? 3 : 40) * 1024 * 1024);
    const name = clip(ctx.query.name, 200);
    const fmt = X.sniffFormat(buf, name);
    const token = randomToken(12);
    if (fmt === 'marc' || fmt === 'marcxml') {
      const { records, skipped } = X.readMarc(buf, fmt);
      if (!records.length) fail(400, 'import_empty');
      const rows = X.marcRows(records, {});
      previews.set(token, { at: Date.now(), userId: u.id, fmt, records, rows });
      return { token, format: fmt, kind: 'catalogue', records: records.length, skipped, rows: rows.length, withBarcode: rows.filter((x) => x.barcode).length,
        sample: rows.slice(0, 8).map((x) => ({ title: x.title, author: x.author, isbn: x.isbn, barcode: x.barcode || '' })) };
    }
    let table;
    try { table = fmt === 'xlsx' ? X.parseXlsx(buf) : X.parseTable(buf.toString('utf8').includes('�') ? buf.toString('latin1') : buf.toString('utf8')); } catch { fail(400, 'import_unreadable'); }
    if (!table.head.length || !table.rows.length) fail(400, 'import_empty');
    if (table.rows.length > 50000) fail(413, 'import_too_many_rows');
    previews.set(token, { at: Date.now(), userId: u.id, fmt, table });
    const kind = X.guessKind(table.head);
    return { token, format: fmt, kind, columns: table.head, rows: table.rows.length, sample: table.rows.slice(0, 6),
      mappings: Object.fromEntries(Object.keys(X.KIND_FIELDS).map((k) => [k, X.guessMapping(table.head, k)])), fields: X.KIND_FIELDS };
  });

  r.post('/api/lending/import/run', async (ctx) => {
    const u = requireLibrarian(ctx);
    const b = await readJson(ctx.req);
    const p = previews.get(String(b.token || ''));
    if (!p || p.userId !== u.id) fail(410, 'import_expired');
    const kind = ['catalogue', 'loans', 'cards'].includes(b.kind) ? b.kind : 'catalogue';
    let rows;
    if (p.rows) rows = p.rows;
    else {
      const mapping = {};
      for (const f of X.KIND_FIELDS[kind]) { const i = parseInt(b.mapping?.[f], 10); mapping[f] = Number.isInteger(i) && i >= 0 && i < p.table.head.length ? i : -1; }
      rows = X.mapRows(p.table, mapping);
    }
    const result = ctx.db.tx(() => (kind === 'catalogue' ? importCatalogue(ctx, rows, b) : kind === 'loans' ? importLoans(ctx, rows) : importCards(ctx, rows)));
    previews.delete(String(b.token));
    app.audit(ctx, 'library_import', `${kind}: ${JSON.stringify(result.counts)}`);
    return result;
  });

  function importCatalogue(ctx, rows, opts) {
    const sid = ctx.user.school_id;
    const counts = { titles: 0, updated: 0, copies: 0, copiesKept: 0, skipped: 0 };
    const problems = [];
    const seen = new Map();
    const keyOf = (r) => { const isbn = normaliseIsbn(r.isbn); return isbn ? 'i:' + isbn : r.extId ? 'x:' + r.extId : 't:' + X.nameKey(r.title) + '|' + X.nameKey(r.author); };
    for (const r of rows) {
      const isbn = normaliseIsbn(r.isbn) || clip(r.isbn, 20).replace(/[^0-9Xx-]/g, '');
      const key = keyOf(r);
      let tid = seen.get(key);
      if (!tid) {
        const have = (normaliseIsbn(r.isbn) && ctx.db.get('SELECT * FROM lib_titles WHERE school_id = ? AND isbn = ? ORDER BY id LIMIT 1', sid, normaliseIsbn(r.isbn)))
          || (r.extId && ctx.db.get('SELECT * FROM lib_titles WHERE school_id = ? AND ext_id = ? ORDER BY id LIMIT 1', sid, clip(r.extId, 60)))
          || (r.title && ctx.db.get('SELECT * FROM lib_titles WHERE school_id = ? AND lower(title) = lower(?) AND lower(author) = lower(?) ORDER BY id LIMIT 1', sid, clip(r.title, 300), clip(r.author, 200)));
        const f = cleanTitle({ ...r, isbn, lang: langOf(r.lang) || '' });
        if (have) {
          tid = have.id;
          if (opts.update !== false) {
            // Only empty fields are filled: what the librarian has written here is kept.
            const sets = []; const vals = [];
            for (const [k, v] of Object.entries(f)) if (v !== '' && v !== null && v !== undefined && (have[k] === '' || have[k] === null)) { sets.push(`${k} = ?`); vals.push(v); }
            if (r.extId && !have.ext_id) { sets.push('ext_id = ?'); vals.push(clip(r.extId, 60)); }
            if (sets.length) { ctx.db.run(`UPDATE lib_titles SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`, ...vals, nowIso(), tid); counts.updated++; }
          }
        } else {
          if (!f.title) { problems.push({ row: r._row, problem: 'no_title', value: r.barcode || r.isbn || '' }); counts.skipped++; continue; }
          tid = ctx.db.insert(`INSERT INTO lib_titles(school_id, isbn, title, subtitle, author, illustrator, publisher, year, lang, age, level, shelfmark, series, pages, summary, subjects, price_cents, source, ext_id, created_by)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'import', ?, ?)`, sid, f.isbn, f.title, f.subtitle, f.author, f.illustrator, f.publisher, f.year, f.lang, f.age, f.level, f.shelfmark, f.series, f.pages, f.summary, f.subjects, f.price_cents, clip(r.extId, 60), ctx.user.id);
          counts.titles++;
        }
        seen.set(key, tid);
      }
      const bc = clip(r.barcode, 40);
      if (bc) {
        const c = ctx.db.get('SELECT * FROM lib_copies WHERE school_id = ? AND barcode = ?', sid, bc);
        if (c && c.title_id !== tid) { problems.push({ row: r._row, problem: 'barcode_used', value: bc }); counts.skipped++; continue; }
        if (c) { if (r.location) ctx.db.run('UPDATE lib_copies SET location = ? WHERE id = ?', clip(r.location, 80), c.id); counts.copiesKept++; continue; }
        const st = statusOf(r.status);
        ctx.db.run('INSERT INTO lib_copies(school_id, title_id, barcode, location, status) VALUES (?,?,?,?,?)', sid, tid, bc, clip(r.location, 80), st);
        counts.copies++;
      } else if (opts.noBarcode !== 'skip') {
        ctx.db.run('INSERT INTO lib_copies(school_id, title_id, barcode, location) VALUES (?,?,?,?)', sid, tid, newBarcode(ctx.db, sid), clip(r.location, 80));
        counts.copies++;
      }
    }
    return { counts, problems: problems.slice(0, 200), moreProblems: Math.max(0, problems.length - 200) };
  }

  /** Pupils and staff by name, for matching rows of another system's export. */
  function peopleIndex(db, sid) {
    const people = db.all("SELECT * FROM users WHERE school_id = ? AND status IN ('active','leaving') AND role IN ('pupil','admin','teacher','support','specialist') AND COALESCE(is_sample, 0) = 0", sid);
    const byName = new Map();
    const add = (k, p) => { if (!k) return; if (!byName.has(k)) byName.set(k, []); if (!byName.get(k).includes(p)) byName.get(k).push(p); };
    for (const p of people) { add(X.nameKey(`${p.first_name} ${p.last_name}`), p); add(X.nameKey(`${p.last_name} ${p.first_name}`), p); }
    const classes = new Map(db.all('SELECT cp.pupil_id, c.name FROM class_pupils cp JOIN classes c ON c.id = cp.class_id WHERE c.school_id = ?', sid).map((x) => [x.pupil_id, X.nameKey(x.name)]));
    const byCard = new Map(people.filter((p) => p.library_card).map((p) => [p.library_card.toLowerCase(), p]));
    return (r) => {
      if (r.card && byCard.has(r.card.toLowerCase())) return { person: byCard.get(r.card.toLowerCase()) };
      const name = r.firstName || r.lastName ? `${r.firstName || ''} ${r.lastName || ''}` : String(r.borrower || '').replace(',', ' ');
      let found = byName.get(X.nameKey(name)) || [];
      if (found.length > 1 && r.className) found = found.filter((p) => { const c = classes.get(p.id) || ''; const want = X.nameKey(r.className); return c === want || c.includes(want) || want.includes(c); });
      if (found.length === 1) return { person: found[0] };
      return { problem: found.length ? 'borrower_ambiguous' : 'borrower_not_found', value: name.trim() };
    };
  }

  function importLoans(ctx, rows) {
    const sid = ctx.user.school_id;
    const s = libSettings(ctx.db, sid);
    const find = peopleIndex(ctx.db, sid);
    const counts = { loans: 0, skipped: 0 };
    const problems = [];
    for (const r of rows) {
      const who = find(r);
      if (!who.person) { problems.push({ row: r._row, problem: who.problem, value: who.value }); counts.skipped++; continue; }
      let copy = r.barcode ? ctx.db.get('SELECT * FROM lib_copies WHERE school_id = ? AND barcode = ?', sid, clip(r.barcode, 40)) : null;
      if (!copy && normaliseIsbn(r.isbn)) copy = ctx.db.get("SELECT c.* FROM lib_copies c JOIN lib_titles t ON t.id = c.title_id WHERE t.school_id = ? AND t.isbn = ? AND c.status = 'available' ORDER BY c.barcode LIMIT 1", sid, normaliseIsbn(r.isbn));
      if (!copy) { problems.push({ row: r._row, problem: 'copy_not_found', value: r.barcode || r.isbn || r.title || '' }); counts.skipped++; continue; }
      if (openLoan(ctx.db, copy.id)) { problems.push({ row: r._row, problem: 'already_on_loan', value: copy.barcode }); counts.skipped++; continue; }
      const issued = X.parseDay(r.issued) || today();
      const due = X.parseDay(r.due) || dueDate(s.loan_days, new Date(issued + 'T12:00:00'));
      ctx.db.run('INSERT INTO lib_loans(school_id, copy_id, title_id, borrower_id, issued_by, issued_at, due_date) VALUES (?,?,?,?,?,?,?)', sid, copy.id, copy.title_id, who.person.id, ctx.user.id, issued + 'T12:00:00.000Z', due);
      ctx.db.run("UPDATE lib_copies SET status = 'loaned' WHERE id = ?", copy.id);
      counts.loans++;
    }
    return { counts, problems: problems.slice(0, 200), moreProblems: Math.max(0, problems.length - 200) };
  }

  function importCards(ctx, rows) {
    const sid = ctx.user.school_id;
    const find = peopleIndex(ctx.db, sid);
    const counts = { cards: 0, skipped: 0 };
    const problems = [];
    for (const r of rows) {
      const card = clip(r.card, 40);
      if (!card) { counts.skipped++; continue; }
      const who = find({ ...r, card: '' });
      if (!who.person) { problems.push({ row: r._row, problem: who.problem, value: who.value }); counts.skipped++; continue; }
      if (ctx.db.get('SELECT 1 AS x FROM users WHERE school_id = ? AND library_card = ? COLLATE NOCASE AND id != ?', sid, card, who.person.id)) { problems.push({ row: r._row, problem: 'card_used', value: card }); counts.skipped++; continue; }
      ctx.db.run('UPDATE users SET library_card = ? WHERE id = ?', card, who.person.id);
      counts.cards++;
    }
    return { counts, problems: problems.slice(0, 200), moreProblems: Math.max(0, problems.length - 200) };
  }

  // ---- Export ---------------------------------------------------------------------------------------------------------
  const H = {
    catalogue: ['Barcode', 'ISBN', 'Title', 'Subtitle', 'Author', 'Illustrator', 'Publisher', 'Year', 'Language', 'Interest age', 'Book level', 'Classification', 'Series', 'Pages', 'Subjects', 'Summary', 'Location', 'Status', 'Times lent', 'Record ID', 'Price (EUR)'],
    charges: ['Pupil', 'Class', 'Title', 'Barcode', 'Reason', 'Price (EUR)', 'Admin fee (EUR)', 'Total (EUR)', 'Status', 'Note', 'Recorded', 'Settled'],
    loans: ['Barcode', 'ISBN', 'Title', 'Borrower', 'First name', 'Last name', 'Class', 'Card number', 'Issue date', 'Due date', 'Returned', 'Lost'],
    reviews: ['Title', 'ISBN', 'Reviewer', 'Class', 'Stars', 'Review', 'Status', 'Date'],
    cards: ['First name', 'Last name', 'Class', 'Card number'],
  };
  function catalogueRows(db, sid) {
    const out = [H.catalogue];
    for (const t of db.all('SELECT * FROM lib_titles WHERE school_id = ? ORDER BY lower(title)', sid)) {
      const lent = db.get('SELECT COUNT(*) AS n FROM lib_loans WHERE title_id = ?', t.id).n;
      const base = (c) => [c?.barcode || '', t.isbn, t.title, t.subtitle, t.author, t.illustrator, t.publisher, t.year, t.lang, t.age, t.level, t.shelfmark, t.series, t.pages ?? '', t.subjects, t.summary, c?.location || '', c?.status || '', lent, t.ext_id || `nestbox-${t.id}`, t.price_cents ? (t.price_cents / 100).toFixed(2) : ''];
      const copies = db.all('SELECT * FROM lib_copies WHERE title_id = ? ORDER BY barcode', t.id);
      if (!copies.length) out.push(base(null));
      for (const c of copies) out.push(base(c));
    }
    return out;
  }
  function chargeRows(db, sid) {
    const e = (n) => (n / 100).toFixed(2);
    return [H.charges, ...db.all('SELECT * FROM lib_charges WHERE school_id = ? ORDER BY created_at', sid).map((c) => {
      const p = db.get('SELECT first_name, last_name FROM users WHERE id = ?', c.pupil_id);
      return [p ? fullName(p) : '', className(db, c.pupil_id), c.title, c.barcode, c.reason, e(c.price_cents), e(c.fee_cents), e(c.price_cents + c.fee_cents), c.status, c.note, c.created_at.slice(0, 10), (c.done_at || '').slice(0, 10)];
    })];
  }
  function loanRows(db, sid, open) {
    const out = [H.loans];
    for (const l of db.all(`SELECT * FROM lib_loans WHERE school_id = ? ${open ? 'AND returned_at IS NULL' : ''} ORDER BY issued_at`, sid)) {
      const t = l.title_id ? db.get('SELECT title, isbn FROM lib_titles WHERE id = ?', l.title_id) : null;
      const c = l.copy_id ? db.get('SELECT barcode FROM lib_copies WHERE id = ?', l.copy_id) : null;
      const p = l.borrower_id ? db.get('SELECT * FROM users WHERE id = ?', l.borrower_id) : null;
      out.push([c?.barcode || '', t?.isbn || '', t?.title || '', p ? fullName(p) : '', p?.first_name || '', p?.last_name || '', p ? className(db, p.id) : '', p?.library_card || '', l.issued_at.slice(0, 10), l.due_date, (l.returned_at || '').slice(0, 10), l.lost ? 'yes' : '']);
    }
    return out;
  }
  function reviewRows(db, sid) {
    return [H.reviews, ...db.all('SELECT r.*, t.title, t.isbn FROM lib_reviews r JOIN lib_titles t ON t.id = r.title_id WHERE r.school_id = ? ORDER BY r.created_at', sid).map((rv) => {
      const p = db.get('SELECT * FROM users WHERE id = ?', rv.user_id);
      return [rv.title, rv.isbn, p ? fullName(p) : '', p ? className(db, p.id) : '', rv.stars, rv.body, rv.status, rv.created_at.slice(0, 10)];
    })];
  }
  function cardRows(db, sid) {
    return [H.cards, ...db.all("SELECT * FROM users WHERE school_id = ? AND library_card != '' AND status IN ('active','leaving') ORDER BY lower(last_name), lower(first_name)", sid).map((p) => [p.first_name, p.last_name, className(db, p.id), p.library_card])];
  }
  const marcRecords = (db, sid) => db.all('SELECT * FROM lib_titles WHERE school_id = ? ORDER BY lower(title)', sid).map((t) => titleToRecord(t, db.all('SELECT * FROM lib_copies WHERE title_id = ? ORDER BY barcode', t.id)));

  r.get('/api/lending/export', (ctx) => {
    const u = requireStaff(ctx);
    const what = String(ctx.query.what || 'catalogue');
    if (!['catalogue', 'marc', 'marcxml'].includes(what)) requireLibrarian(ctx); // names of pupils: librarians only
    const sid = u.school_id;
    const stamp = today();
    let buf, mime, name;
    if (what === 'catalogue') { buf = buildCsv(catalogueRows(ctx.db, sid)); mime = 'text/csv; charset=utf-8'; name = `library-catalogue-${stamp}.csv`; }
    else if (what === 'marc') { buf = writeIso2709(marcRecords(ctx.db, sid)); mime = 'application/marc'; name = `library-${stamp}.mrc`; }
    else if (what === 'marcxml') { buf = Buffer.from(writeMarcXml(marcRecords(ctx.db, sid)), 'utf8'); mime = 'application/marcxml+xml'; name = `library-${stamp}.xml`; }
    else if (what === 'loans') { buf = buildCsv(loanRows(ctx.db, sid, ctx.query.open === '1')); mime = 'text/csv; charset=utf-8'; name = `library-loans-${stamp}.csv`; }
    else if (what === 'reviews') { buf = buildCsv(reviewRows(ctx.db, sid)); mime = 'text/csv; charset=utf-8'; name = `library-reviews-${stamp}.csv`; }
    else if (what === 'cards') { buf = buildCsv(cardRows(ctx.db, sid)); mime = 'text/csv; charset=utf-8'; name = `library-cards-${stamp}.csv`; }
    else if (what === 'charges') { buf = buildCsv(chargeRows(ctx.db, sid)); mime = 'text/csv; charset=utf-8'; name = `library-charges-${stamp}.csv`; }
    else if (what === 'all') {
      const tmp = path.join(os.tmpdir(), `nestbox-library-${randomToken(8)}.zip`);
      try {
        const z = new ZipWriter(tmp);
        z.add('catalogue.csv', buildCsv(catalogueRows(ctx.db, sid)), { compress: true });
        z.add('library.mrc', writeIso2709(marcRecords(ctx.db, sid)), { compress: true });
        z.add('library-marcxml.xml', writeMarcXml(marcRecords(ctx.db, sid)), { compress: true });
        z.add('loans-on-loan-now.csv', buildCsv(loanRows(ctx.db, sid, true)), { compress: true });
        z.add('loans-all.csv', buildCsv(loanRows(ctx.db, sid, false)), { compress: true });
        z.add('reviews.csv', buildCsv(reviewRows(ctx.db, sid)), { compress: true });
        z.add('library-cards.csv', buildCsv(cardRows(ctx.db, sid)), { compress: true });
        z.add('charges.csv', buildCsv(chargeRows(ctx.db, sid)), { compress: true });
        z.add('README.txt', [
          `School library export from Dyson-Nestbox, ${stamp}.`, '',
          'catalogue.csv          one row per copy (book barcode, ISBN, title, author …); titles without copies have an empty barcode',
          'library.mrc            the same catalogue as MARC 21 (ISO 2709, UTF-8), copies in field 852 ($p barcode, $b location, $h classification)',
          'library-marcxml.xml    the same as MARCXML',
          'loans-on-loan-now.csv  books lent out today, with the borrower',
          'loans-all.csv          every loan this server still keeps',
          'reviews.csv            readers\' reviews and whether they were approved',
          'library-cards.csv      library card numbers',
          'charges.csv            what families were asked to pay for lost or damaged books, and whether they paid', '',
          'This file contains pupils\' names. Keep it safe and delete it when it is no longer needed.',
        ].join('\r\n'), { compress: true });
        z.close();
        buf = fs.readFileSync(tmp);
      } finally { try { fs.unlinkSync(tmp); } catch {} }
      mime = 'application/zip'; name = `library-everything-${stamp}.zip`;
    } else fail(400, 'bad_export');
    app.audit(ctx, 'library_export', what);
    ctx.res.writeHead(200, { 'Content-Type': mime, 'Content-Disposition': `attachment; filename="${name}"`, 'Content-Length': buf.length, 'Cache-Control': 'no-store' });
    ctx.res.end(buf);
    return undefined;
  });
}
