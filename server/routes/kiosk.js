// The library's self-service station (1.21.0). A librarian signs in on the library computer in the morning and
// starts the station: their own sign-in on that computer ends, and the computer gets a station pass that can do
// nothing but this – children scan a book to bring it back, or scan a book and then their name (from the class
// barcode list or their library card) to borrow it. A book reserved for someone else is not lent: the screen
// asks the child to put it on the reserved pile. The pass ends at night, when the librarian stops it from their
// page, or with the station's PIN.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import crypto from 'node:crypto';
import { fail, readJson, setCookie, parseCookies } from '../http.js';
import { requireLibrarian, isLibrarian } from '../perms.js';
import { sha256, randomToken } from '../security.js';
import { featureOn } from '../features.js';
import { normaliseIsbn } from '../library/isbn.js';
import { holdOf, holdCopy, nextWaiting, openReservation, expireHolds } from '../library/reserve.js';
import { libSettings, lendCopy, returnLoan, today } from './lending.js';

const COOKIE = 'nb_kiosk';
const nowIso = () => new Date().toISOString();
const hashPin = (pin, salt = crypto.randomBytes(16).toString('hex')) => `${salt}:${crypto.scryptSync(String(pin), salt, 32).toString('hex')}`;
const pinOk = (pin, stored) => {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const got = crypto.scryptSync(String(pin), salt, 32);
  return crypto.timingSafeEqual(got, Buffer.from(hash, 'hex'));
};
/** Tonight at 23:59 (server time), or in `days` days. */
function until(days) {
  const d = new Date();
  d.setDate(d.getDate() + Math.max(0, days));
  d.setHours(23, 59, 0, 0);
  return d.toISOString();
}

export function register(r, app) {
  const scans = new Map(); // station → [minute, n]
  const pinTries = new Map(); // station → [time, n]
  // 1.25.0: who scanned their name a moment ago, and the book waiting for a name, are kept here – per station – and
  // never taken from the browser. A name stays chosen 30 seconds after the last scan, like on the screen.
  const READER_MS = 30000;
  const chosen = new Map(); // station → { readerId, copyId, at }
  const misses = new Map(); // station → [minute, n] – names typed that match nobody

  /** The station behind this request: its pass, or – to try it out – a librarian's own sign-in ("preview"). */
  function station(ctx) {
    const token = parseCookies(ctx.req.headers.cookie)[COOKIE];
    let k = null;
    if (token) {
      k = app.db.get('SELECT * FROM lib_kiosks WHERE token_hash = ? AND ended_at IS NULL', sha256(token));
      if (k && Date.parse(k.expires_at) < Date.now()) k = null;
    }
    if (k) {
      ctx.db = app.db;
      ctx.school = app.db.get('SELECT * FROM schools WHERE id = ?', k.school_id);
      if (!k.last_seen || Date.now() - Date.parse(k.last_seen) > 60000) app.db.run('UPDATE lib_kiosks SET last_seen = ? WHERE id = ?', nowIso(), k.id);
    } else if (ctx.user && isLibrarian(ctx.user)) {
      k = { id: 0, school_id: ctx.user.school_id, name: '', preview: true, expires_at: until(0) };
    } else fail(401, 'kiosk_not_started');
    if (!ctx.school || !featureOn(ctx.school, 'lending')) fail(403, 'feature_off', { feature: 'lending' });
    return k;
  }

  // ---- Starting and stopping (librarians) ---------------------------------------------------------------------
  r.post('/api/lending/kiosks', async (ctx) => {
    const u = requireLibrarian(ctx);
    const b = await readJson(ctx.req);
    const pin = String(b.pin || '');
    if (!/^\d{4,8}$/.test(pin)) fail(400, 'kiosk_pin_needed');
    const token = randomToken(32);
    const expires = until(Math.min(14, Math.max(0, parseInt(b.days, 10) || 0)));
    const id = ctx.db.insert('INSERT INTO lib_kiosks(school_id, token_hash, name, pin_hash, created_by, expires_at) VALUES (?,?,?,?,?,?)',
      u.school_id, sha256(token), String(b.name || '').trim().slice(0, 60), hashPin(pin), u.id, expires);
    app.audit(ctx, 'library_station_started', String(id));
    // The librarian's own sign-in ends on this computer: from now on it can only be the station.
    app.endSession(ctx);
    setCookie(ctx.res, COOKIE, token, { secure: app.cfg.secureCookies, maxAge: Math.floor((Date.parse(expires) - Date.now()) / 1000), sameSite: 'Strict' });
    return { ok: true, expires };
  }, { noDemo: true });

  r.get('/api/lending/kiosks', (ctx) => {
    const u = requireLibrarian(ctx);
    const rows = ctx.db.all('SELECT k.*, u.first_name, u.last_name FROM lib_kiosks k LEFT JOIN users u ON u.id = k.created_by WHERE k.school_id = ? AND k.ended_at IS NULL AND k.expires_at > ? ORDER BY k.created_at DESC', u.school_id, nowIso());
    return { stations: rows.map((k) => ({ id: k.id, name: k.name, startedBy: [k.first_name, k.last_name].filter(Boolean).join(' '), createdAt: k.created_at, expires: k.expires_at, lastSeen: k.last_seen })) };
  });

  r.del('/api/lending/kiosks/:id', (ctx) => {
    const u = requireLibrarian(ctx);
    ctx.db.run('UPDATE lib_kiosks SET ended_at = ? WHERE id = ? AND school_id = ?', nowIso(), Number(ctx.params.id), u.school_id);
    app.audit(ctx, 'library_station_stopped', String(ctx.params.id));
    return { ok: true };
  });

  // ---- The station ------------------------------------------------------------------------------------------------
  // Asked once by the app when nobody is signed in: is this device a running station? (Always 200, so the sign-in
  // page has no error in the console.)
  r.get('/api/kiosk/status', (ctx) => {
    const token = parseCookies(ctx.req.headers.cookie)[COOKIE];
    if (!token) return { running: false };
    const k = app.db.get('SELECT expires_at FROM lib_kiosks WHERE token_hash = ? AND ended_at IS NULL', sha256(token));
    return { running: !!k && Date.parse(k.expires_at) >= Date.now() };
  });

  r.get('/api/kiosk', (ctx) => {
    const k = station(ctx);
    return { kiosk: { name: k.name, school: ctx.school.name, expires: k.expires_at, preview: !!k.preview, maxLoans: libSettings(ctx.db, k.school_id).max_loans } };
  });

  r.post('/api/kiosk/close', async (ctx) => {
    const k = station(ctx);
    if (k.preview) return { ok: true };
    const b = await readJson(ctx.req);
    const [at, n] = pinTries.get(k.id) || [0, 0];
    const tries = Date.now() - at > 10 * 60000 ? 0 : n;
    if (tries >= 5) fail(429, 'too_many_tries');
    if (!pinOk(String(b.pin || ''), k.pin_hash)) { pinTries.set(k.id, [Date.now(), tries + 1]); fail(403, 'kiosk_wrong_pin'); }
    pinTries.delete(k.id);
    app.db.run('UPDATE lib_kiosks SET ended_at = ? WHERE id = ?', nowIso(), k.id);
    setCookie(ctx.res, COOKIE, '', { secure: app.cfg.secureCookies, maxAge: 0, sameSite: 'Strict' });
    return { ok: true };
  });

  const readerOut = (db, u) => {
    const loans = db.all('SELECT l.*, t.title FROM lib_loans l JOIN lib_titles t ON t.id = l.title_id WHERE l.borrower_id = ? AND l.returned_at IS NULL ORDER BY l.due_date', u.id)
      .map((l) => ({ title: l.title, due: l.due_date, late: l.due_date < today() }));
    const ready = db.all("SELECT t.title FROM lib_reservations r JOIN lib_titles t ON t.id = r.title_id WHERE r.user_id = ? AND r.status = 'ready'", u.id).map((x) => x.title);
    return { id: u.id, firstName: u.first_name, avatar: u.avatar || '🙂', loans, ready };
  };
  const bookOut = (db, copy) => {
    const t = db.get('SELECT * FROM lib_titles WHERE id = ?', copy.title_id);
    return { copyId: copy.id, title: t?.title || '?', author: t?.author || '', cover: t?.cover_file ? `/files/${t.cover_file}` : null };
  };

  /**
   * One scan. Body: { code, readerId?, copyId? } – readerId: the child who scanned their name a moment ago; copyId:
   * the book scanned a moment ago that is waiting for a name. Answer: { action, … } for the screen to show.
   */
  r.post('/api/kiosk/scan', async (ctx) => {
    const k = station(ctx);
    const db = ctx.db;
    const sid = k.school_id;
    const minute = Math.floor(Date.now() / 60000);
    const [m, n] = scans.get(k.id) || [minute, 0];
    const count = m === minute ? n + 1 : 1;
    scans.set(k.id, [minute, count]);
    if (count > 150) fail(429, 'too_many_scans');
    const b = await readJson(ctx.req);
    const code = String(b.code || '').trim().slice(0, 60);
    if (!code) fail(400, 'code_required');
    const s = libSettings(db, sid);
    const quiet = !!ctx.demo;
    db.tx(() => expireHolds(db, sid, s.hold_days, { quiet }));
    const readerById = (id) => id && db.get("SELECT * FROM users WHERE id = ? AND school_id = ? AND status = 'active' AND role IN ('pupil','admin','teacher','support','specialist')", Number(id), sid);
    const was = chosen.get(k.id);
    const now = chosen.get(k.id) && Date.now() - was.at < READER_MS ? was : { readerId: null, copyId: null };
    const keep = (readerId, copyId) => { if (readerId || copyId) chosen.set(k.id, { readerId, copyId, at: Date.now() }); else chosen.delete(k.id); };

    const lendTo = (copy, who) => {
      try {
        lendCopy(db, { copy, who, settings: s, quiet });
      } catch (e) {
        const map = { loan_limit: 'too_many', copy_held: 'reserved', title_reserved: 'reserved', copy_on_loan: 'see_librarian', copy_not_available: 'see_librarian', already_lent_to_borrower: 'already_yours' };
        if (map[e.code]) return { action: map[e.code], book: bookOut(db, copy), reader: readerOut(db, who), max: s.max_loans };
        throw e;
      }
      const loan = db.get('SELECT * FROM lib_loans WHERE copy_id = ? AND returned_at IS NULL ORDER BY id DESC LIMIT 1', copy.id);
      keep(null, null);
      return { action: 'lent', book: bookOut(db, copy), due: loan.due_date, reader: readerOut(db, who) };
    };

    // A name: a library card or a line of the class barcode list
    const person = db.get("SELECT * FROM users WHERE school_id = ? AND library_card = ? COLLATE NOCASE AND library_card != '' AND status = 'active' AND role IN ('pupil','admin','teacher','support','specialist')", sid, code);
    if (person) {
      if (now.copyId) {
        const copy = db.get('SELECT * FROM lib_copies WHERE id = ? AND school_id = ?', now.copyId, sid);
        if (copy) { const out = lendTo(copy, person); if (out.action !== 'lent') keep(person.id, null); return out; }
      }
      keep(person.id, null);
      return { action: 'hello', reader: readerOut(db, person) };
    }

    // A book: its own label, or the ISBN on the back
    let copy = db.get('SELECT * FROM lib_copies WHERE school_id = ? AND barcode = ? COLLATE NOCASE', sid, code);
    const reader = readerById(now.readerId);
    if (!copy) {
      const isbn = normaliseIsbn(code);
      const titles = isbn ? db.all('SELECT id FROM lib_titles WHERE school_id = ? AND isbn = ?', sid, isbn) : [];
      if (titles.length) {
        const q = titles.map(() => '?').join(',');
        const ids = titles.map((t) => t.id);
        // Coming back (this child's copy, or the only copy out), or the copy to take from the shelf
        copy = (reader && db.get(`SELECT c.* FROM lib_copies c JOIN lib_loans l ON l.copy_id = c.id AND l.returned_at IS NULL WHERE c.title_id IN (${q}) AND l.borrower_id = ? LIMIT 1`, ...ids, reader.id))
          || (reader && db.get(`SELECT c.* FROM lib_copies c JOIN lib_reservations r ON r.copy_id = c.id AND r.status = 'ready' WHERE c.title_id IN (${q}) AND r.user_id = ? LIMIT 1`, ...ids, reader.id));
        if (!copy) {
          const out = db.all(`SELECT * FROM lib_copies WHERE title_id IN (${q}) AND status = 'loaned'`, ...ids);
          const shelf = db.get(`SELECT * FROM lib_copies WHERE title_id IN (${q}) AND status = 'available' ORDER BY barcode LIMIT 1`, ...ids);
          copy = out.length === 1 && !shelf ? out[0] : shelf || (out.length ? null : db.get(`SELECT * FROM lib_copies WHERE title_id IN (${q}) AND status = 'held' LIMIT 1`, ...ids));
          if (!copy && out.length > 1) return { action: 'use_label' };
        }
      }
    }
    if (!copy) {
      // Someone typing made-up card numbers: after 10 unknown codes in a minute the station waits.
      const [mm, mn] = misses.get(k.id) || [minute, 0];
      const miss = mm === minute ? mn + 1 : 1;
      misses.set(k.id, [minute, miss]);
      if (miss > 10) fail(429, 'too_many_scans');
      return { action: 'unknown' };
    }
    const book = bookOut(db, copy);
    if (reader) keep(reader.id, null); // the name stays chosen a little longer

    // Coming back
    const loan = db.get('SELECT * FROM lib_loans WHERE copy_id = ? AND returned_at IS NULL ORDER BY id DESC LIMIT 1', copy.id);
    if (loan) {
      const who = loan.borrower_id ? db.get('SELECT first_name, avatar FROM users WHERE id = ?', loan.borrower_id) : null;
      const { held } = returnLoan(db, { loan, copy, quiet });
      return { action: held ? 'returned_reserved' : 'returned', book, late: loan.due_date < today(), by: who ? { firstName: who.first_name, avatar: who.avatar } : null };
    }
    // On the reserved pile
    if (copy.status === 'held') {
      const h = holdOf(db, copy.id);
      if (h && reader && h.user_id === reader.id) return lendTo(copy, reader);
      return { action: 'reserved', book };
    }
    if (copy.status !== 'available') return { action: 'see_librarian', book };
    // On the shelf but someone is waiting for it: it goes on the reserved pile (unless it is this child who waits)
    const waiting = nextWaiting(db, copy.title_id, reader?.id || 0);
    if (waiting && !(reader && openReservation(db, copy.title_id, reader.id))) {
      db.tx(() => holdCopy(db, copy, waiting, { quiet }));
      return { action: 'reserved', book };
    }
    if (reader) return lendTo(copy, reader);
    keep(null, copy.id);
    return { action: 'need_reader', book };
  });
  /** "That's not me" or "Cancel" on the screen: forget the name and the waiting book. */
  r.post('/api/kiosk/forget', (ctx) => {
    const k = station(ctx);
    chosen.delete(k.id);
    return { ok: true };
  });
}
