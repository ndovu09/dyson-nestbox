// Who may see and change what. Every route goes through these checks.
//
// DEBUGGING: a 404 where you expected a 403 is deliberate – what someone may not see "does not exist" for them.
// When a page says "not found", check the person's role and links first: class_staff (staff ↔ classes),
// class_pupils (pupils ↔ classes), parent_links (parents ↔ children), users.all_classes and users.status.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail } from './http.js';

export const STAFF = ['admin', 'teacher', 'support', 'specialist'];
// 1.30.0: IT admins look after the technical side – Health, Server status, problem reports – and nothing else: no
// classes, pupils, families or messages. They are not in STAFF, so every route that needs STAFF refuses them.
export const IT = 'it';
/** Everyone who works at the school and has a staff account: STAFF and IT admins (staff lists, school sign-in). */
export const SCHOOL_ACCOUNTS = [...STAFF, IT];
/** Admins and IT admins: who may open the technical pages. */
export const TECH_ROLES = ['admin', IT];
/**
 * Who gets technical messages (problem reports, server alerts) for a school: its IT admins and the admins marked
 * "also IT admin". If the school has none, all its admins – so nothing is ever lost.
 */
export function techContacts(db, schoolId) {
  const it = db.all("SELECT id FROM users WHERE school_id = ? AND status = 'active' AND (role = 'it' OR (role = 'admin' AND it_contact = 1))", schoolId);
  return it.length ? it : db.all("SELECT id FROM users WHERE school_id = ? AND status = 'active' AND role = 'admin'", schoolId);
}
/**
 * 1.30.0: may this account sign in with a password? Not when the school says staff use its Microsoft or Google
 * accounts – except admins who use two-step sign-in, so the school can never be locked out (for example when the
 * school's Microsoft or Google sign-in is down or set up wrongly). Parents always may.
 */
export function mustUseSchoolSignIn(user, school) {
  if (!user || school?.staff_sign_in !== 'school' || !SCHOOL_ACCOUNTS.includes(user.role)) return false;
  return !(user.role === 'admin' && user.totp_enabled);
}
export const isStaff = (u) => !!u && STAFF.includes(u.role);

export function requireUser(ctx, roles) {
  if (!ctx.user) fail(401, 'sign_in_required');
  if (roles && !roles.includes(ctx.user.role)) fail(403, 'forbidden');
  return ctx.user;
}
export const requireStaff = (ctx) => requireUser(ctx, STAFF);
// School library (1.20.0): admins and staff marked as librarian run the library desk.
export const isLibrarian = (u) => !!u && (u.role === 'admin' || (STAFF.includes(u.role) && !!u.is_librarian));
export function requireLibrarian(ctx) {
  requireStaff(ctx);
  if (!isLibrarian(ctx.user)) fail(403, 'librarian_only');
  return ctx.user;
}
export const requireAdmin = (ctx) => requireUser(ctx, ['admin']);

// 1.28.2: who must use two-step sign-in. Admins and platform owners always; staff who can read the most sensitive
// records (safeguarding concerns, every learning plan, every class) always; all staff when the school says so.
export function twoStepRequired(user, school) {
  if (!user) return false;
  if (user.role === 'platform' || user.role === 'admin' || user.role === IT) return true; // 1.30.0: IT admins too
  if (!STAFF.includes(user.role)) return false;
  if (user.is_safeguarding || user.plan_lead || user.all_classes) return true;
  return school?.two_step === 'all_staff';
}
/** Why two-step sign-in is needed ('admin', 'role' or 'school'), for the explanation shown to the person. */
export function twoStepReason(user, school) {
  if (!twoStepRequired(user, school)) return null;
  if (user.role === 'platform' || user.role === 'admin' || user.role === IT) return 'admin';
  if (user.is_safeguarding || user.plan_lead || user.all_classes) return 'role';
  return 'school';
}
/**
 * Did this session prove the second step? sessions.two_step: 1 = the person typed a code from their authenticator,
 * 2 = the school's Google or Microsoft account said it used a second step (staff only, never admins).
 */
export function sessionIsTwoStep(user, twoStep) {
  if (twoStep === 1) return !!user.totp_enabled;
  if (twoStep === 2) return (STAFF.includes(user.role) && user.role !== 'admin') || user.role === IT; // IT admins: their school account's second step counts
  return false;
}

export function staffClassIds(db, user) {
  if (user.role === 'admin' || user.all_classes) {
    return db.all('SELECT id FROM classes WHERE school_id = ? AND archived = 0', user.school_id).map((r) => r.id);
  }
  return db.all('SELECT c.id FROM classes c JOIN class_staff s ON s.class_id = c.id WHERE s.user_id = ? AND c.archived = 0', user.id).map((r) => r.id);
}

export function accessibleClass(db, user, classId) {
  const c = db.get('SELECT * FROM classes WHERE id = ? AND school_id = ?', Number(classId), user.school_id);
  if (!c) return null;
  if (user.role === 'admin' || user.all_classes) return c;
  if (isStaff(user) && db.get('SELECT 1 AS ok FROM class_staff WHERE class_id = ? AND user_id = ?', c.id, user.id)) return c;
  return null;
}
export function requireClass(ctx, classId) {
  requireStaff(ctx);
  const c = accessibleClass(ctx.db, ctx.user, classId);
  if (!c) fail(404, 'class_not_found');
  return c;
}

export const pupilClassIds = (db, pupilId) => db.all('SELECT class_id FROM class_pupils WHERE pupil_id = ?', pupilId).map((r) => r.class_id);
export const childIds = (db, parentId) => db.all(
  "SELECT l.pupil_id FROM parent_links l JOIN users u ON u.id = l.pupil_id WHERE l.parent_id = ? AND u.status IN ('active','leaving')", parentId,
).map((r) => r.pupil_id);

// Can this user see this pupil's work?
export function canSeePupil(db, user, pupilId) {
  const p = db.get("SELECT * FROM users WHERE id = ? AND role = 'pupil' AND school_id = ?", Number(pupilId), user.school_id);
  if (!p) return null;
  if (user.id === p.id) return p;
  if (user.role === 'parent') return db.get('SELECT 1 AS ok FROM parent_links WHERE parent_id = ? AND pupil_id = ?', user.id, p.id) ? p : null;
  if (user.role === 'admin' || user.all_classes) return p;
  if (isStaff(user)) {
    const ok = db.get('SELECT 1 AS ok FROM class_pupils cp JOIN class_staff cs ON cs.class_id = cp.class_id WHERE cp.pupil_id = ? AND cs.user_id = ?', p.id, user.id);
    return ok ? p : null;
  }
  return null;
}
export function requirePupilAccess(ctx, pupilId) {
  const p = canSeePupil(ctx.db, ctx.user, pupilId);
  if (!p) fail(404, 'pupil_not_found');
  return p;
}

// Staff who teach a pupil (used to route parent messages).
export function staffForPupil(db, pupilId) {
  return db.all(`SELECT DISTINCT u.id, u.first_name, u.last_name, u.role, u.can_message_parents FROM users u
    JOIN class_staff cs ON cs.user_id = u.id JOIN class_pupils cp ON cp.class_id = cs.class_id
    WHERE cp.pupil_id = ? AND u.status = 'active' ORDER BY u.role = 'teacher' DESC, u.first_name`, pupilId);
}

// Reading and accessibility settings saved with the account (1.0.0), so they follow a pupil
// from one shared tablet to the next. Only these keys and values are accepted.
const ACCESS = { font: ['', 'easy', 'dyslexic'], size: ['', 'large', 'xl'], contrast: [false, true], motion: ['', 'reduce'], autoRead: [false, true], theme: ['', 'light', 'dark'], style: ['', 'classic', 'calm', 'compact', 'playful', 'notebook', 'clear', 'night'] }; // style (1.28.0): '' = the school's default // theme (1.12.0): '' follows the device
export function cleanAccess(v) {
  let o = v;
  if (typeof v === 'string') { try { o = JSON.parse(v || '{}'); } catch { o = {}; } }
  const out = {};
  for (const [k, allowed] of Object.entries(ACCESS)) if (o && allowed.includes(o[k]) && o[k] !== allowed[0]) out[k] = o[k];
  return out;
}

export const publicUser = (u) => u && ({
  id: u.id, role: u.role, firstName: u.first_name, lastName: u.last_name, email: u.email, loginName: u.login_name || '', lang: u.lang, avatar: u.avatar,
  schoolId: u.school_id, totpEnabled: !!u.totp_enabled, allClasses: !!u.all_classes, canMessageParents: !!u.can_message_parents,
  isSafeguarding: !!u.is_safeguarding, hasPassword: !!u.password_hash, isLibrarian: !!u.is_librarian || u.role === 'admin', digest: u.digest, status: u.status, yearGroup: u.year_group, access: cleanAccess(u.access),
  weeklySummary: u.weekly_summary !== 0, weeklyPicture: !!u.weekly_picture,
});

// Pupils are shown by first name and surname initial only.
export const pupilName = (u) => (u ? `${u.first_name}${u.last_name ? ' ' + u.last_name.slice(0, 1) + '.' : ''}` : '');
export const fullName = (u) => (u ? `${u.first_name} ${u.last_name}`.trim() : '');
