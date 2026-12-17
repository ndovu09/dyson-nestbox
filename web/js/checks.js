// Small decisions behind the screens that need no browser to run, so `npm test` can check them (1.35.1):
// where a message is shown so that it can be read, what is wrong with a field, which quiz questions have no
// answer yet, and how the sections of a class page are sorted into groups. The words themselves are in core.js
// and the views (the translation check reads them there).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

/**
 * Where the message bars (toasts) belong so that they can be read.
 * A pop-up opened with showModal(), and a part of the page shown full screen, are drawn in the browser's "top
 * layer": above everything else on the page, whatever its z-index, and the rest of the page is switched off for
 * screen readers. A message left in <body> is then hidden behind the pop-up (a tester found this on the New event
 * form: only the lower edge of "Please add a title and a day." showed under the form). So the messages go inside
 * the pop-up opened last, else inside the part shown full screen, else in <body>.
 */
export function toastHost(doc) {
  const open = [...doc.querySelectorAll('dialog[open]')].filter((d) => {
    try { return d.matches(':modal'); } catch { return true; } // old browsers: every pop-up here is opened with showModal()
  });
  if (open.length) return open[open.length - 1];
  const full = doc.fullscreenElement || doc.webkitFullscreenElement || null;
  if (full && full !== doc.documentElement && full !== doc.body && full.isConnected !== false) return full;
  return doc.body;
}

/**
 * What is wrong with a form field, from the browser's own check (element.validity):
 * 'missing' (nothing typed or chosen), 'choose' (none of a group of options picked), 'email' (not a full email
 * address), 'short' (fewer characters than asked for) or 'other'. null when the field is fine.
 */
export function invalidKind(validity, type = 'text') {
  if (!validity || validity.valid) return null;
  if (validity.valueMissing) return type === 'radio' ? 'choose' : 'missing';
  if (validity.typeMismatch && type === 'email') return 'email';
  if (validity.tooShort) return 'short';
  return 'other';
}

/**
 * The questions of a quiz that have no answer yet, as positions starting at 0.
 * `answers[i]` is what the quiz player keeps for question i (null until the pupil answers). Putting things in
 * order always has an answer once the question was shown (the order on the screen); matching counts as answered
 * when every line has a partner. `recorded(i)` says whether question i has a spoken answer; with `canRecord`
 * false (recordings are switched off for this pupil) spoken questions cannot be answered and are left out.
 */
export function unanswered(questions, answers, { recorded = () => false, canRecord = true } = {}) {
  const out = [];
  (questions || []).forEach((q, i) => {
    const a = answers ? answers[i] : null;
    let done;
    switch (q?.type) {
      case 'voice': done = !canRecord || !!recorded(i); break;
      case 'multi': done = Array.isArray(a) && a.length > 0; break;
      case 'short': done = typeof a === 'string' && a.trim() !== ''; break;
      case 'match': done = Array.isArray(a) && a.length > 0 && a.every((x) => x !== '' && x !== null && x !== undefined); break;
      case 'order': done = Array.isArray(a); break;
      default: done = a !== null && a !== undefined; // one choice, true or false
    }
    if (!done) out.push(i);
  });
  return out;
}

/**
 * The sections of a class page, sorted into a few groups (a tester's suggestion: twenty links in a row are hard
 * to scan on a phone). Each group lists its sections in the order they are shown; the first one that the school
 * uses is where the group's own link leads. "forms" opens the Forms page and leaves the class page, so it is never
 * first in its group.
 */
export const CLASS_GROUPS = [
  ['work', ['approvals', 'nest', 'tasks', 'markbook']],
  ['class', ['pupils', 'praise', 'seating', 'plans', 'settings']],
  ['activities', ['spelling', 'times', 'vocab', 'quizzes', 'videos', 'practice']],
  ['reading', ['reading', 'books', 'homereading']],
  ['families', ['consent', 'forms']],
];

/**
 * Sort the sections a class has (`keys`, in their usual order) into the groups above.
 * Returns [{ id, keys, on }]: groups without a section are left out, `on` marks the group of the section that is
 * open. A section no group knows (one added later and forgotten here) is put in the last group, so that it can
 * never disappear from the page.
 */
export function groupSections(keys, current, groups = CLASS_GROUPS) {
  const have = new Set(keys);
  const out = groups.map(([id, list]) => ({ id, keys: list.filter((k) => have.has(k)), on: false }));
  const known = new Set(groups.flatMap(([, list]) => list));
  const extra = keys.filter((k) => !known.has(k));
  if (extra.length && out.length) out[out.length - 1].keys.push(...extra);
  const shown = out.filter((g) => g.keys.length);
  const cur = shown.find((g) => g.keys.includes(current)) || shown[0];
  if (cur) cur.on = true;
  return shown;
}
