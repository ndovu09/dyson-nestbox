// Parents' choices (1.2.0). Every answer is kept as a separate record, so the school can show who
// agreed to what and when (GDPR Art. 7(1)). The rules that turn the answers into "allowed or not":
//
// - No answer counts as no (CNPD: without a reply the pupil may not be photographed or filmed).
// - A "no" from any parent with parental responsibility wins. If one parent says yes and another
//   says no, the parents disagree and the answer is no until they agree or a court decides
//   (Luxembourg Civil Code art. 372-1: with joint parental authority, each act needs both parents;
//   in a disagreement the parents go to the court).
// - For everyday choices (the child using Dyson-Nestbox, photos and voice in the child's own nest, seen
//   only by school staff and the child's own family) one parent's yes is enough, because each
//   parent is presumed to act with the other's agreement for usual acts (art. 372-1).
// - Showing photos of the child to other families is not an everyday act, so every parent with
//   parental responsibility that the school has on record must say yes (or the school records a
//   paper form signed by all of them).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { featureOn } from './features.js';

export const CONSENT_WORDING = '2026-12b'; // 1.18.0: yearbook question added
export const ALL_ITEMS = ['account', 'photos', 'voice', 'share', 'yearbook'];

// 1.18.0: the yearbook question is only asked when the school uses the yearbook feature.
export const consentItems = (school) => ALL_ITEMS.filter((i) => (i !== 'account' || school?.consent_required) && (i !== 'yearbook' || featureOn(school, 'yearbook')));

function parseAnswers(s) {
  try {
    const a = JSON.parse(s);
    const out = {};
    for (const k of ALL_ITEMS) if (a[k] === 0 || a[k] === 1) out[k] = a[k];
    return out;
  } catch { return {}; }
}

/** The parents linked to a pupil, and whether each holds parental responsibility. */
export function linkedParents(db, pupilId) {
  return db.all("SELECT u.id, u.first_name, u.last_name, l.responsible FROM parent_links l JOIN users u ON u.id = l.parent_id WHERE l.pupil_id = ? AND u.status IN ('active','invited','leaving') ORDER BY u.id", pupilId)
    .map((p) => ({ id: p.id, name: `${p.first_name} ${p.last_name}`.trim(), responsible: !!p.responsible }));
}

/** The latest answers from each person, in the school's current round of asking. */
export function latestAnswers(db, school, pupilId) {
  const rows = db.all('SELECT * FROM consent_records WHERE pupil_id = ? AND round = ? ORDER BY id', pupilId, school?.consent_round || 1);
  const by = new Map();
  for (const r of rows) by.set(r.responder, r);
  return [...by.values()];
}

/**
 * Works out each choice for one pupil. Returns { items, required, state: {item: 'yes'|'no'|'waiting'|'disagree'|'partial'},
 * allowed: {item: bool}, answers: [...] }.
 */
export function consentState(db, school, pupilId) {
  const items = consentItems(school);
  const required = !!school?.consent_required;
  // 1.16.5: the sample pupil of the "Pupil view" has no family and is only seen by staff.
  if (db.get('SELECT is_sample FROM users WHERE id = ?', pupilId)?.is_sample) {
    const yes = Object.fromEntries(ALL_ITEMS.map((i) => [i, 'yes']));
    return { items, required, state: yes, allowed: Object.fromEntries(ALL_ITEMS.map((i) => [i, true])), counted: [], sample: true };
  }
  const parents = linkedParents(db, pupilId);
  const responsible = parents.filter((p) => p.responsible);
  const counted = latestAnswers(db, school, pupilId).filter((r) => r.source !== 'online' || responsible.some((p) => p.id === r.parent_id))
    .map((r) => ({ ...r, a: parseAnswers(r.answers) }));
  const state = {};
  for (const item of ALL_ITEMS) {
    const yes = counted.filter((r) => r.a[item] === 1);
    const no = counted.filter((r) => r.a[item] === 0);
    if (no.length && yes.length) state[item] = 'disagree';
    else if (no.length) state[item] = 'no';
    else if (!yes.length) state[item] = 'waiting';
    // Showing a child to other families, or printing them in the yearbook, is not an everyday act: every parent
    // with parental responsibility must agree (or a paper form signed by all of them).
    else if ((item === 'share' || item === 'yearbook') && !yes.some((r) => r.all_parents) && !responsible.every((p) => yes.some((r) => r.parent_id === p.id))) state[item] = 'partial';
    else state[item] = 'yes';
  }
  const allowed = {};
  allowed.account = !required || state.account === 'yes';
  allowed.photos = allowed.account && state.photos === 'yes';
  allowed.voice = allowed.account && state.voice === 'yes';
  allowed.share = allowed.photos && state.share === 'yes';
  allowed.yearbook = allowed.photos && state.yearbook === 'yes' && items.includes('yearbook');
  return { items, required, state, allowed, counted };
}

/** Choices this parent still has to answer for this child (empty when done or not responsible). */
export function unanswered(db, school, parentId, pupilId) {
  const link = db.get('SELECT responsible FROM parent_links WHERE parent_id = ? AND pupil_id = ?', parentId, pupilId);
  if (!link || !link.responsible) return [];
  const mine = latestAnswers(db, school, pupilId).find((r) => r.responder === `parent:${parentId}`);
  const a = mine ? parseAnswers(mine.answers) : {};
  return consentItems(school).filter((i) => a[i] === undefined);
}

/** Saves one set of answers. `answers` must hold 0 or 1 for every current choice. */
export function recordConsent(db, school, pupilId, { answers, source, parentId = null, label = '', allParents = false, recordedBy = null }) {
  const clean = {};
  for (const i of consentItems(school)) {
    if (answers?.[i] !== 0 && answers?.[i] !== 1 && answers?.[i] !== true && answers?.[i] !== false) return { error: 'consent_answer_missing' };
    clean[i] = answers[i] === 1 || answers[i] === true ? 1 : 0;
  }
  if (clean.share && !clean.photos) return { error: 'consent_share_needs_photos' };
  if (clean.yearbook && !clean.photos) return { error: 'consent_share_needs_photos' };
  if (school.consent_required && !clean.account) { clean.photos = 0; clean.voice = 0; clean.share = 0; if ('yearbook' in clean) clean.yearbook = 0; }
  const responder = parentId ? `parent:${parentId}` : `paper:${String(label).trim().toLowerCase().slice(0, 60) || 'form'}`;
  db.run('INSERT INTO consent_records(school_id, pupil_id, round, responder, parent_id, label, all_parents, source, answers, recorded_by, wording) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    school.id, pupilId, school.consent_round || 1, responder, parentId, String(label).slice(0, 80), allParents ? 1 : 0, source, JSON.stringify(clean), recordedBy, CONSENT_WORDING);
  return { ok: true };
}

/**
 * What stops a post from being shown to families. Photos and videos need the photo choice for the
 * child whose nest it is in, and the "other families" choice for every other child in a group.
 * Sound (voice notes and videos) needs the voice choice for every child in the group.
 * Returns issue keys like "photos:12", minus those a teacher has checked and confirmed.
 */
export function postIssues(db, school, p, cache = new Map()) {
  // Drawings made on the tablet's drawing pad cannot contain a photo, so they need no check.
  const files = db.all('SELECT f.mime, f.purpose FROM post_files pf JOIN files f ON f.id = pf.file_id WHERE pf.post_id = ?', p.id);
  const image = files.some((f) => /^(image|video)\//.test(f.mime) && f.purpose !== 'post_drawing');
  const sound = files.some((f) => /^(audio|video)\//.test(f.mime));
  if (!image && !sound) return [];
  const members = p.group_key ? db.all('SELECT DISTINCT pupil_id FROM posts WHERE group_key = ?', p.group_key).map((r) => r.pupil_id) : [p.pupil_id];
  const st = (id) => { if (!cache.has(id)) cache.set(id, consentState(db, school, id).allowed); return cache.get(id); };
  const out = [];
  if (image && !st(p.pupil_id).photos) out.push(`photos:${p.pupil_id}`);
  if (image) for (const m of members) if (m !== p.pupil_id && !st(m).share) out.push(`share:${m}`);
  if (sound) for (const m of members) if (!st(m).voice) out.push(`voice:${m}`);
  let ok = [];
  try { ok = JSON.parse(p.consent_ok || '[]'); } catch {}
  return out.filter((k) => !ok.includes(k));
}

/** Issue keys turned into names for the teacher. */
export function issuesOut(db, issues) {
  return issues.map((k) => {
    const [type, id] = k.split(':');
    const u = db.get('SELECT first_name, last_name FROM users WHERE id = ?', Number(id));
    return { key: k, type, name: u ? `${u.first_name} ${u.last_name ? u.last_name[0] + '.' : ''}`.trim() : '?', firstName: u?.first_name || '?' };
  });
}
