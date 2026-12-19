// 1.35.1: what an outside tester of the Android app found (the app shows this server's pages, so the fixes are
// here). M-01: a message hidden behind the New event form. Suggestions: the app's own words for a badly formed
// email, a button to show the password, one language choice on the sign-in page, a question before a quiz is
// finished with gaps, and the class page's sections sorted into groups. The decisions are in web/js/checks.js,
// which needs no browser; the rest is checked in the source of the screens.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { toastHost, invalidKind, unanswered, groupSections, CLASS_GROUPS } from '../web/js/checks.js';
import { contrast } from '../web/js/theme.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// A stand-in for the page: just what toastHost() looks at.
function page({ dialogs = [], full = null } = {}) {
  const body = { tag: 'body' };
  const root = { tag: 'html' };
  return { body, documentElement: root, fullscreenElement: full === 'root' ? root : full, querySelectorAll: (sel) => { assert.equal(sel, 'dialog[open]'); return dialogs; } };
}
const dialog = (name, modal = true) => ({ name, matches: (sel) => { assert.equal(sel, ':modal'); return modal; } });

test('1.35.1: messages go where they can be read – inside the pop-up opened last, else the full-screen part, else the page', () => {
  const plain = page();
  assert.equal(toastHost(plain), plain.body, 'nothing open: the page');

  const event = dialog('New event');
  assert.equal(toastHost(page({ dialogs: [event] })), event, 'M-01: a pop-up is drawn above the page, so the message goes inside it');

  const confirm = dialog('Please confirm');
  assert.equal(toastHost(page({ dialogs: [event, confirm] })), confirm, 'two pop-ups: the one opened last is on top');

  const notModal = dialog('side panel', false);
  const withPanel = page({ dialogs: [notModal] });
  assert.equal(toastHost(withPanel), withPanel.body, 'a pop-up that is not modal does not cover the page');

  const board = { name: 'phonics board' };
  assert.equal(toastHost(page({ full: board })), board, 'a part shown full screen covers the page too');
  assert.equal(toastHost(page({ dialogs: [event], full: board })), event, 'a pop-up opened over it is on top');
  const whole = page({ full: 'root' });
  assert.equal(toastHost(whole), whole.body, 'the whole page full screen: the page');

  const old = { name: 'old browser', matches: () => { throw new SyntaxError(':modal'); } };
  assert.equal(toastHost(page({ dialogs: [old] })), old, 'a browser that does not know :modal: every pop-up here is modal');
});

test('1.35.1: the message bars are moved by toast(), follow a closing pop-up, and can be read in dark mode and on a phone', () => {
  const core = read('web/js/core.js');
  assert.match(core, /export function toast\(msg, kind = 'ok'\) \{\n {2}const box = [^\n]*\n {2}placeToasts\(box\);/, 'toast() places the bars before showing one');
  assert.match(core, /dlg\.close\(\); placeToasts\(\); dlg\.remove\(\);/, 'the bars leave a pop-up before it is removed');
  assert.match(core, /addEventListener\('fullscreenchange', \(\) => placeToasts\(\)\)/);
  assert.doesNotMatch(core, /document\.body\.appendChild\(box\)/, 'the old place: always <body>, behind any pop-up');

  const css = read('web/css/app.css');
  // dark mode: the bar is light (var(--ink)), so its words must be dark – they were white on it
  const dark = /body\.ui-pro\.dark \{[^}]*--ink: (#[0-9A-F]{6});[^}]*--err: (#[0-9A-F]{6});/i.exec(css.replace(/\n/g, ' '));
  const words = /body\.ui-pro\.dark \.toast \{ color: (#[0-9A-F]{6}); \}/i.exec(css);
  const errWords = /body\.ui-pro\.dark \.toast\.error \{ color: (#[0-9A-F]{6}); \}/i.exec(css);
  assert.ok(dark && words && errWords, 'dark-mode colours for the bars');
  assert.ok(contrast(words[1], dark[1]) >= 7, `dark mode, message: ${contrast(words[1], dark[1]).toFixed(1)}`);
  assert.ok(contrast(errWords[1], dark[2]) >= 7, `dark mode, error: ${contrast(errWords[1], dark[2]).toFixed(1)}`);
  assert.ok(contrast('#FFFFFF', dark[1]) < 1.5, 'white words on that bar could not be read – the reason for the rule');
  assert.match(css, /body\.has-bottom-bar > #toasts \{ bottom: calc\(76px \+ env\(safe-area-inset-bottom\)\); \}/, 'on a phone: above the bottom bar');
});

test('1.35.1: M-01 – the New event form says what is missing at the field, and other forms do the same', () => {
  const cal = read('web/js/views/calendar.js');
  assert.match(cal, /fieldError\(title\.value\.trim\(\) \? date : title, t\('Please add a title and a day\.'\)\)/);
  assert.match(cal, /fieldError\(from, t\('Please add a start time, or tick “All day”\.'\)\)/);
  const core = read('web/js/core.js');
  // fieldError: the red bar, the words under the field, the field marked for screen readers, the cursor in it
  const fn = /export function fieldError\(input, msg\) \{[\s\S]*?\n\}/.exec(core)[0];
  assert.match(fn, /toast\(msg, 'error'\)/);
  assert.match(fn, /markField\(input, msg\)/);
  assert.match(fn, /input\.focus\(\)/);
  assert.match(core, /input\.setAttribute\('aria-invalid', 'true'\)/);
  assert.match(core, /class: 'field-error', id \}/);
  assert.match(core, /aria-describedby/);
});

test('1.35.1: S-01 – a field that is not right is described in the app\'s own words', () => {
  assert.equal(invalidKind({ valid: true }), null);
  assert.equal(invalidKind(null), null);
  assert.equal(invalidKind({ valueMissing: true }, 'email'), 'missing', 'nothing typed comes first');
  assert.equal(invalidKind({ valueMissing: true }, 'radio'), 'choose');
  assert.equal(invalidKind({ typeMismatch: true }, 'email'), 'email', '"anna" in the email field');
  assert.equal(invalidKind({ typeMismatch: true }, 'url'), 'other');
  assert.equal(invalidKind({ tooShort: true }, 'password'), 'short');
  assert.equal(invalidKind({ patternMismatch: true }, 'text'), 'other');

  const core = read('web/js/core.js');
  // the browser still checks; its bubble is replaced, and only when our own words are ready
  const handler = /document\.addEventListener\('invalid', \(e\) => \{[\s\S]*?\n\}, true\);/.exec(core)[0];
  const said = handler.indexOf('msg = invalidText(el)');
  assert.ok(said > 0 && said < handler.indexOf('e.preventDefault()'), 'the bubble is only stopped once our own words are ready');
  assert.match(handler, /\} catch \{ return; \}/, 'if they cannot be made, the browser says it in its own way');
  assert.match(handler, /first = el === \[\.\.\.el\.form\.elements\]\.find\(\(x\) => x\.willValidate && !x\.validity\.valid\)/, 'the red bar and the cursor go to the first field that is not right');
  for (const k of ['Please type the full email address, for example name@example.com.', 'Please fill in “{field}”.', '“{field}” needs at least {n} characters.', 'Please check “{field}”.', 'Please choose one of the options.', 'Please check the field marked in red.']) {
    assert.ok(core.includes(`t('${k}'`), k);
    for (const lang of ['fr', 'de', 'lb', 'pt', 'it']) {
      const tr = JSON.parse(read(`web/i18n/${lang}.json`))[k];
      assert.ok(tr && tr !== k, `${lang}: ${k}`);
    }
  }
  // adults read these (no form of this kind is shown to pupils): Sie in German, vous in French, Dir in Luxembourgish
  assert.match(JSON.parse(read('web/i18n/de.json'))['Please fill in “{field}”.'], /Sie/);
  assert.match(JSON.parse(read('web/i18n/fr.json'))['Please fill in “{field}”.'], /^Veuillez/);
  assert.match(JSON.parse(read('web/i18n/lb.json'))['Please fill in “{field}”.'], /w\.e\.g\./);
});

test('1.35.1: S-02 and S-03 – the password can be shown, and the sign-in page offers the languages once', () => {
  const core = read('web/js/core.js');
  const fn = /export function passwordField\(label, input, hint\) \{[\s\S]*?\n\}/.exec(core)[0];
  assert.match(fn, /t\('Hide password'\) : t\('Show password'\)/);
  assert.match(fn, /btn\.setAttribute\('aria-label', text\)/, 'the button has a name for screen readers');
  assert.match(fn, /type: 'button'/, 'it never sends the form');
  assert.match(core, /addEventListener\('submit', \(e\) => \{ e\.target\?\.querySelectorAll\?\.\('\.pw-wrap'\)\.forEach\(\(w\) => w\.hidePassword\?\.\(\)\); \}, true\)/, 'dots again before the form is sent');
  const icons = read('web/js/icons.js');
  assert.match(icons, /\n {2}eye: '/);
  assert.match(icons, /\n {2}eyeOff: '/);
  const pub = read('web/js/views/public.js');
  assert.match(pub, /field\(t\('Email or sign-in name'\), email\), passwordField\(t\('Password'\), pw\)/, 'the sign-in form'); // 1.39.0: parents without e-mail type a sign-in name
  assert.equal((pub.match(/passwordField\(/g) || []).length, 6, 'sign in, new password (twice), invitation (twice), first set-up');

  const app = read('web/js/app.js');
  assert.match(app, /langSel\.hidden = !state\.me && \/\^\\\/\(login\)\?\$\/\.test\(currentPath\(\)\.split\('\?'\)\[0\]\);/, 'left out on the sign-in page only');
  assert.match(app, /if \(hiddenLang && !main\.querySelector\('\.lang-row'\)\) hiddenLang\.hidden = false;/, 'and back when that page could not be shown');
  assert.match(pub, /langPicker\(\),\n\s*err \?/, 'the row with the six languages stays on the sign-in page');
});

test('1.35.1: S-04 – the quiz knows which questions have no answer yet', () => {
  const quiz = [{ type: 'choice' }, { type: 'truefalse' }, { type: 'short' }, { type: 'multi' }, { type: 'order' }, { type: 'match' }, { type: 'voice' }];
  // a pupil who taps Next through every question: order and match were shown, so they hold their starting values
  const tapped = [null, null, null, null, ['a', 'b', 'c'], ['', '', ''], null];
  assert.deepEqual(unanswered(quiz, tapped), [0, 1, 2, 3, 5, 6], 'only "put in order" has an answer: the order on the screen');
  assert.deepEqual(unanswered(quiz, tapped, { canRecord: false }), [0, 1, 2, 3, 5], 'recordings switched off: the spoken question cannot be answered');

  const done = [0, false, ' cat ', [1], ['c', 'a', 'b'], ['x', 'y', 'z'], null];
  assert.deepEqual(unanswered(quiz, done, { recorded: (i) => i === 6 }), [], 'option 0 and "false" are answers');
  assert.deepEqual(unanswered(quiz, done), [6]);

  assert.deepEqual(unanswered([{ type: 'short' }], ['   ']), [0], 'only spaces');
  assert.deepEqual(unanswered([{ type: 'multi' }], [[]]), [0], 'everything unticked again');
  assert.deepEqual(unanswered([{ type: 'match' }], [['x', '', 'z']]), [0], 'one line still without a partner');
  assert.deepEqual(unanswered([{ type: 'order' }], [null]), [0], 'never shown');
  assert.deepEqual(unanswered([], []), []);
  assert.deepEqual(unanswered(null, null), []);

  const common = read('web/js/views/common.js');
  assert.match(common, /const open = unanswered\(quiz\.questions, answers, \{ canRecord, recorded: \(k\) => !!voice\[k\]\?\.hasRecording\(\) \}\);/);
  assert.match(common, /if \(open\.length && !\(await confirmBox\(t\('Questions without an answer yet: \{list\}\. Finish anyway\?'/);
  assert.match(common, /\{ i = open\[0\]; show\(\); return; \}/, '"Back to the questions" opens the first one without an answer');
  assert.match(common, /voice\[i\] = voice\[i\] \|\| audioRecorder\(/, 'coming back to a spoken question keeps its recording');
  assert.match(read('web/js/media.js'), /hasRecording: \(\) => started > 0/);
  // closing the question with ✕ or Esc answers "no" – before, the Finish button stayed greyed out
  assert.match(read('web/js/core.js'), /\], \{ onClose: \(\) => resolve\(answer\) \}\);/);
  // pupils are addressed with tu and du – these sentences avoid both
  for (const lang of ['fr', 'de', 'lb', 'pt', 'it']) {
    const d = JSON.parse(read(`web/i18n/${lang}.json`));
    for (const k of ['Questions without an answer yet: {list}. Finish anyway?', 'Finish anyway', 'Back to the questions']) {
      assert.ok(d[k] && d[k] !== k, `${lang}: ${k}`);
      assert.doesNotMatch(d[k], /\b(Sie|Ihre?n?|vous|votre|vos|Dir|Är)\b/, `${lang}: ${k} must not use the formal address`);
    }
  }
});

test('1.35.1: S-05 – every section of the class page is in exactly one group', () => {
  // the sections the class page knows, read from its source
  const teacher = read('web/js/views/teacher.js');
  const line = /const TABS = \(hasApps\) => \[(.*)\]\.filter\(Boolean\)/.exec(teacher)[1];
  const keys = [...line.matchAll(/\['([a-z]+)', '/g)].map((m) => m[1]);
  assert.ok(keys.length >= 20, `found ${keys.length} sections`);
  const grouped = CLASS_GROUPS.flatMap(([, list]) => list);
  assert.deepEqual([...grouped].sort(), [...keys].sort(), 'CLASS_GROUPS in checks.js lists the same sections as TABS in teacher.js');
  assert.equal(new Set(grouped).size, grouped.length, 'no section twice');
  assert.ok(CLASS_GROUPS.length <= 6, 'a few groups');
  for (const [id, list] of CLASS_GROUPS) {
    assert.ok(list.length >= 2 && list.length <= 7, `${id}: ${list.length} sections`);
    assert.notEqual(list[0], 'forms', `${id}: "forms" opens another page, so the group's own link must not lead there`);
    assert.ok(teacher.includes(`${id}: t('`), `the group "${id}" has a name on the page`);
  }

  const all = groupSections(keys, 'quizzes');
  assert.deepEqual(all.map((g) => g.id), ['work', 'class', 'activities', 'reading', 'families']);
  assert.deepEqual(all.filter((g) => g.on).map((g) => g.id), ['activities'], 'the group of the open section is open');
  assert.equal(all[0].keys[0], 'approvals', 'Work opens on "To approve", as the class page always has');
  assert.equal(groupSections(keys, 'approvals')[0].on, true);
  assert.equal(groupSections(keys, 'no-such-section')[0].on, true, 'an unknown section: the first group');

  // a school that switched features off: empty groups go, a group's link leads to its first section that is left
  const small = groupSections(['approvals', 'nest', 'pupils', 'tasks', 'markbook', 'times', 'consent', 'settings'], 'times');
  assert.deepEqual(small.map((g) => [g.id, g.keys]), [['work', ['approvals', 'nest', 'tasks', 'markbook']], ['class', ['pupils', 'settings']], ['activities', ['times']], ['families', ['consent']]]);
  // a section added later and forgotten in CLASS_GROUPS still shows (in the last group)
  const later = groupSections([...keys, 'somethingnew'], 'somethingnew');
  assert.ok(later[later.length - 1].keys.includes('somethingnew'));
  assert.equal(later[later.length - 1].on, true);

  assert.match(teacher, /classNav\(id, tab, TABS\(apps\.length > 0\), d\.pending\)/);
  assert.match(teacher, /'aria-current': k === tab \? 'page' : null/);
  for (const k of ['Work', 'Class', 'Activities', 'Reading', 'Families']) {
    for (const lang of ['fr', 'de', 'lb', 'pt', 'it']) assert.ok(JSON.parse(read(`web/i18n/${lang}.json`))[k], `${lang}: ${k}`);
  }
});

test('1.35.1: the new module is cached for offline use with the rest of the app', () => {
  assert.match(read('web/sw.js'), /'\/js\/checks\.js'/);
  assert.match(read('web/js/core.js'), /^import \{ toastHost, invalidKind \} from '\.\/checks\.js';$/m);
});
