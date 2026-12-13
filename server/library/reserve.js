// Reservations for the school library (1.21.0). A pupil (or member of staff) reserves a book. When a copy comes
// back – or a librarian takes one off the shelf – it goes on the reserved pile for the first person waiting
// (copy status 'held', reservation 'ready') and their family is told. If it is not collected within the school's
// hold time, it goes to the next person waiting, or back on the shelf.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { notifyParentsOfPupil } from '../notify.js';

const nowIso = () => new Date().toISOString();

/** The first reservation still waiting for a copy of this book (oldest first), optionally not this person's. */
export const nextWaiting = (db, titleId, notUserId = 0) =>
  db.get("SELECT * FROM lib_reservations WHERE title_id = ? AND status = 'waiting' AND user_id != ? ORDER BY created_at, id LIMIT 1", titleId, notUserId);

/** This person's open reservation of this book (waiting or ready), if any. */
export const openReservation = (db, titleId, userId) =>
  db.get("SELECT * FROM lib_reservations WHERE title_id = ? AND user_id = ? AND status IN ('waiting','ready') ORDER BY id LIMIT 1", titleId, userId);

/** The reservation a copy on the reserved pile is kept for. */
export const holdOf = (db, copyId) => db.get("SELECT * FROM lib_reservations WHERE copy_id = ? AND status = 'ready' ORDER BY id DESC LIMIT 1", copyId);

/** Puts a copy on the reserved pile for a reservation, and tells the child's family. */
export function holdCopy(db, copy, res, { quiet = false } = {}) {
  db.run("UPDATE lib_copies SET status = 'held' WHERE id = ?", copy.id);
  db.run("UPDATE lib_reservations SET status = 'ready', copy_id = ?, ready_at = ? WHERE id = ?", copy.id, nowIso(), res.id);
  const who = db.get('SELECT * FROM users WHERE id = ?', res.user_id);
  if (!quiet && who?.role === 'pupil') {
    const t = db.get('SELECT title FROM lib_titles WHERE id = ?', res.title_id);
    try { notifyParentsOfPupil(db, who, 'library_reserved_ready', { pupil: who.first_name, title: t?.title || '' }); } catch {}
  }
  return who;
}

/**
 * A copy is free (brought back, released from a hold, found again): it goes on the reserved pile for the next
 * person waiting – the person returned – or back on the shelf (null).
 */
export function copyFreed(db, copy, opts = {}) {
  const res = nextWaiting(db, copy.title_id);
  if (res) return holdCopy(db, copy, res, opts);
  db.run("UPDATE lib_copies SET status = 'available' WHERE id = ?", copy.id);
  return null;
}

/**
 * A ready reservation ends ('cancelled', 'expired') – its copy goes to the next person or back on the shelf – or goes
 * back to 'waiting' because a librarian lent its copy to someone else (the copy is then not freed).
 */
export function releaseHold(db, res, status, opts = {}) {
  const copy = res.copy_id && db.get('SELECT * FROM lib_copies WHERE id = ?', res.copy_id);
  if (status === 'waiting') { db.run("UPDATE lib_reservations SET status = 'waiting', copy_id = NULL, ready_at = NULL WHERE id = ?", res.id); return null; }
  db.run('UPDATE lib_reservations SET status = ?, done_at = ? WHERE id = ?', status, nowIso(), res.id);
  if (copy && copy.status === 'held') return copyFreed(db, copy, opts);
  return null;
}

/** Holds not collected in time go to the next person, or back on the shelf. */
export function expireHolds(db, schoolId, holdDays, opts = {}) {
  const limit = new Date(Date.now() - Math.max(1, holdDays) * 86400000).toISOString();
  for (const r of db.all("SELECT * FROM lib_reservations WHERE school_id = ? AND status = 'ready' AND ready_at < ?", schoolId, limit)) releaseHold(db, r, 'expired', opts);
}

/** After a book is lent: the borrower's reservation of it is collected. */
export function collect(db, titleId, userId) {
  db.run("UPDATE lib_reservations SET status = 'collected', done_at = ? WHERE title_id = ? AND user_id = ? AND status IN ('waiting','ready')", nowIso(), titleId, userId);
}

/** Where someone is in the queue for a book (1 = next). */
export function position(db, res) {
  return db.get("SELECT COUNT(*) AS n FROM lib_reservations WHERE title_id = ? AND status = 'waiting' AND (created_at < ? OR (created_at = ? AND id <= ?))", res.title_id, res.created_at, res.created_at, res.id).n;
}

/**
 * Before someone is deleted (a pupil leaves, an account is erased): their open reservations end, and any copy kept
 * for them goes to the next person waiting or back on the shelf – otherwise it would stay on the pile for nobody.
 */
export function forgetReserver(db, userId) {
  for (const r of db.all("SELECT * FROM lib_reservations WHERE user_id = ? AND status IN ('waiting','ready')", userId)) releaseHold(db, r, 'cancelled');
}
