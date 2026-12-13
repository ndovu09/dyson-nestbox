// What families are asked to pay for a lost or damaged library book (1.22.0). Dyson Nestbox takes no money: it
// records the amount, tells the parents who get the school's bills, and lets the librarian mark it paid or waived.
// The amount is the book's price (or the school's standard price) plus the school's admin fee, if it has one.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { queue } from '../notify.js';

export const euro = (cents) => `€${(Math.max(0, cents || 0) / 100).toFixed(2).replace('.', ',')}`;

/** Euros as typed (“12,50”, “12.5”, “€ 7”) → cents, or null for empty/invalid. */
export function centsOf(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 && v < 100000 ? Math.round(v) : null;
  const m = String(v).replace(/\s|€|EUR/gi, '').replace(',', '.').match(/^\d{1,4}(\.\d{1,2})?$/);
  return m ? Math.round(parseFloat(m[0]) * 100) : null;
}

/**
 * The parents who get the school's bills for a child: those the school marked (Admin → the pupil → parents),
 * otherwise every linked parent with parental responsibility, otherwise every linked parent.
 */
export function billPayers(db, pupilId) {
  const links = db.all("SELECT l.parent_id AS id, l.responsible, l.bills FROM parent_links l JOIN users u ON u.id = l.parent_id WHERE l.pupil_id = ? AND u.status IN ('active','invited','leaving')", pupilId);
  const marked = links.filter((l) => l.bills);
  if (marked.length) return marked.map((l) => l.id);
  const resp = links.filter((l) => l.responsible);
  return (resp.length ? resp : links).map((l) => l.id);
}

export const chargeOut = (c, { withPupil = null } = {}) => ({
  id: c.id, pupilId: c.pupil_id, title: c.title, barcode: c.barcode, reason: c.reason, price: c.price_cents, fee: c.fee_cents,
  total: c.price_cents + c.fee_cents, status: c.status, note: c.note, createdAt: c.created_at, doneAt: c.done_at, ...(withPupil ? { pupil: withPupil } : {}),
});

export function addCharge(db, { schoolId, pupil, loanId = null, copyId = null, title = '', barcode = '', reason = 'lost', price = 0, fee = 0, note = '', by = null, quiet = false }) {
  const id = db.insert('INSERT INTO lib_charges(school_id, pupil_id, loan_id, copy_id, title, barcode, reason, price_cents, fee_cents, note, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    schoolId, pupil.id, loanId, copyId, String(title).slice(0, 300), String(barcode).slice(0, 40), reason, Math.max(0, price || 0), Math.max(0, fee || 0), String(note || '').slice(0, 300), by);
  if (!quiet) for (const p of billPayers(db, pupil.id)) queue(db, schoolId, p, 'library_charge', { pupil: pupil.first_name, title: String(title).slice(0, 120), cents: (price || 0) + (fee || 0) });
  return db.get('SELECT * FROM lib_charges WHERE id = ?', id);
}

/** A lost copy came back: open charges for it end (“found”). Paid ones are returned, so the school can refund. */
export function copyFound(db, copyId, by) {
  const open = db.all("SELECT * FROM lib_charges WHERE copy_id = ? AND status = 'open'", copyId);
  for (const c of open) db.run("UPDATE lib_charges SET status = 'cancelled', note = TRIM(note || ' found again'), done_at = ?, done_by = ? WHERE id = ?", new Date().toISOString(), by, c.id);
  return { cancelled: open.length, paid: db.all("SELECT * FROM lib_charges WHERE copy_id = ? AND status = 'paid'", copyId) };
}

/** Whether a parent sees a child's charges: the bill payers do; other parents only if nobody was marked. */
export function seesCharges(db, parentId, pupilId) {
  return billPayers(db, pupilId).includes(parentId);
}
