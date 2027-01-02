// Dyson-Nestbox web app: start-up, page frame and routes.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state, route, render, setRenderer, go, toast, errorText, setLang, savedLang, post, get, UI_LANGS, api, currentPath, inApp, openOutside, featureOn, confirmBox, guideUrl, setSentCounter } from './core.js';
import * as pub from './views/public.js';
import * as common from './views/common.js';
import * as pupil from './views/pupil.js';
import * as teacher from './views/teacher.js';
import * as parent from './views/parent.js';
import * as admin from './views/admin.js';
import * as spelling from './views/spelling.js';
import * as times from './views/times.js';
import * as markbook from './views/markbook.js';
import * as library from './views/library.js';
import * as exporter from './views/export.js';
import { icon } from './icons.js';
import * as updates from './views/updates.js';
import * as practice from './views/practice.js';
import { outboxBanner, refreshOutbox, flushOutbox, startOutbox } from './outbox.js';
import { keptBanner, keptReset } from './kept.js'; // 1.42.0: pages and books kept for reading offline
import { startUsage, countSent } from './lowdata.js'; // 1.42.0: low-data mode and the data counter
import * as keptbooks from './views/keptbooks.js';
import { applyTheme, isDefault } from './theme.js';
import * as reading from './views/reading.js';
import * as books from './views/books.js';
import * as phonics from './views/phonics.js';
import * as lending from './views/lending.js';
import * as forms from './views/forms.js';
import * as cover from './views/cover.js';
import * as homeReading from './views/homereading.js';
import * as rooms from './views/rooms.js';
import * as clubs from './views/clubs.js';
import * as plans from './views/plans.js';
import * as seating from './views/seating.js';
import * as training from './views/training.js';
import * as risks from './views/risks.js';
import * as qrmaker from './views/qrmaker.js';
import * as kiosk from './views/kiosk.js';
import * as live from './views/live.js';
import * as lessons from './views/lessons.js'; // 1.29.0: home learning – live lessons
import * as status from './views/status.js'; // 1.29.0: server status
import * as showcase from './views/showcase.js';
import * as consent from './views/consent.js';
import { installAppSpeech } from './app-speech.js';

if (inApp) installAppSpeech(); // device voices for read-aloud inside the Android app
import * as guide from './views/guide.js';
import * as android from './views/android.js';
import * as letter from './views/letter.js';
import * as signInLetter from './views/signinletter.js';
import * as toolkit from './views/toolkit.js';
import * as calendar from './views/calendar.js';
import * as meet from './views/meet.js';
import { capturedPage, capturedBanner, refreshCaptured } from './views/captured.js';
import * as health from './views/health.js';
import * as devicecheck from './views/devicecheck.js';
import { applyAccess, startBreakReminder, stopBreakReminder } from './access.js';
import { stopSpeaking } from './speak.js';

const isStaff = () => common.isStaffRole(state.me?.user?.role);
const role = () => state.me?.user?.role;

// Routes. Each handler gets (main, params).
const byRole = (map) => (main, p) => {
  const r = role() || 'public';
  const fn = map[r] || (isStaff() ? map.staff : null) || map.public;
  if (!fn) return go('/');
  return fn(main, p);
};
route('/', byRole({ public: pub.landing, pupil: pupil.home, staff: teacher.dashboard, parent: parent.feed, platform: admin.platform, it: health.healthPage })); // 1.30.0: IT admins start on Health
route('/login', pub.landing);
route('/setup', pub.setup);
route('/privacy', pub.privacy);
route('/legal', pub.legalNotice);
route('/accessibility', pub.accessibilityStatement); // 1.28.2
// 1.35.2: the two links at the foot of the page that open a form are real addresses too. Opened in a new tab, from
// a bookmark or from a link in a message they said "Page not found"; now the home page is shown with the form on top.
const homeWith = (open) => () => {
  window.addEventListener('hashchange', () => setTimeout(open, 60), { once: true });
  location.replace('#/');
};
route('/feedback', homeWith(() => health.sendFeedback()));
route('/report', homeWith(() => { const r = state.me?.user?.role; if (r && r !== 'pupil' && !state.me?.demo) health.reportProblem(); }));
route('/guide/:kind', guide.guidePage);
route('/android', android.androidPage);
route('/task-overview/:id', byRole({ staff: teacher.taskOverview }));
route('/yearbook/:classId', byRole({ staff: teacher.yearbookPage }));
route('/wall', byRole({ pupil: common.wallPage, admin: common.wallPage, teacher: common.wallPage, support: common.wallPage, specialist: common.wallPage }));
route('/shared', byRole({ admin: common.sharedWithMe, teacher: common.sharedWithMe, support: common.sharedWithMe, specialist: common.sharedWithMe }));
route('/c/:token', pub.classCode);
route('/h/:code', pub.homeCode);
route('/magic/:token', pub.magic);
route('/invite/:token', pub.invite);
route('/letter', pub.letterCode); // 1.39.0: the code from a printed sign-in letter
route('/reset/:token', pub.resetPassword);
route('/settings', (m) => (state.me ? common.settings(m) : go('/')));
route('/two-step', (m) => common.twoStepPage(m)); // 1.28.2
// Pupils
route('/tasks', byRole({ pupil: pupil.tasks }));
route('/task/:id', byRole({ pupil: pupil.task }));
route('/add', byRole({ pupil: pupil.add }));
route('/nest', byRole({ pupil: pupil.nest }));
route('/quizzes', byRole({ pupil: pupil.quizzes }));
route('/quiz/:id', byRole({ pupil: pupil.quiz }));
route('/videos', byRole({ pupil: pupil.videos }));
route('/video/:id', byRole({ pupil: pupil.video }));
route('/spelling', byRole({ pupil: spelling.pupilLists }));
route('/spelling/:id', byRole({ pupil: spelling.pupilList }));
route('/spelling/:id/:game', byRole({ pupil: spelling.pupilGame }));
route('/times', byRole({ pupil: times.pupilHome }));
route('/times-map', byRole({ pupil: times.pupilMap }));
route('/times/:id', byRole({ pupil: times.pupilSet }));
route('/times/:id/:game', byRole({ pupil: times.pupilGame }));
route('/practice/:app', byRole({ pupil: practice.appPage }));
route('/reading', byRole({ pupil: reading.pupilList }));
route('/reading/:id', byRole({ pupil: reading.pupilRead }));
route('/books', byRole({ pupil: books.pupilShelf })); // 1.19.0: reading books
route('/phonics', byRole({ pupil: phonics.pupilPage, staff: phonics.staffPage })); // 1.23.0
route('/phonics-print', byRole({ staff: phonics.printPage })); // 1.24.0: sound mats, cards and stories to print
route('/reading-record', byRole({ pupil: homeReading.recordPage, parent: homeReading.recordPage })); // 1.24.0: home reading
route('/forms', byRole({ staff: forms.staffList, parent: forms.parentList })); // 1.24.0: trip and activity forms
route('/forms/new', byRole({ staff: forms.formEdit }));
route('/forms/:id/edit', byRole({ staff: forms.formEdit })); // 1.25.0
route('/forms/:id', byRole({ staff: forms.formView }));
route('/cover', byRole({ staff: cover.coverPage })); // 1.24.0: cover teachers
route('/rooms', byRole({ staff: rooms.roomsDay })); // 1.26.0: rooms and equipment
route('/rooms/mine', byRole({ staff: rooms.roomsMine }));
route('/rooms/requests', byRole({ staff: rooms.roomsRequests }));
route('/rooms/usage', byRole({ staff: rooms.roomsUsage }));
route('/rooms/manage', byRole({ staff: rooms.roomsManage }));
route('/rooms/room/:id', byRole({ staff: rooms.roomWeek }));
route('/rooms/faults', byRole({ staff: rooms.roomsFaults })); // 1.27.0
route('/clubs', byRole({ staff: clubs.staffList, parent: clubs.parentClubs }));
route('/clubs/:id', byRole({ staff: clubs.clubPage }));
route('/clubs/:id/register/:sid', byRole({ staff: clubs.registerPage }));
route('/my-clubs', byRole({ pupil: clubs.pupilClubs }));
route('/plan/:pupilId', byRole({ staff: plans.planPage }));
route('/my-targets', byRole({ pupil: plans.pupilTargets }));
route('/my-praise', byRole({ pupil: seating.myPraise }));
route('/my-privacy', byRole({ pupil: pupil.myPrivacy })); // 1.28.2
route('/training', byRole({ staff: training.myTraining }));
route('/training/everyone', byRole({ staff: training.everyone }));
route('/training/manage', byRole({ staff: training.manage }));
// 1.40.0: risk assessments – staff write them, everyone reads the approved ones (a QR label on a machine opens one)
route('/risks', byRole({ staff: risks.list, pupil: risks.list, parent: risks.list }));
route('/risks/settings', byRole({ admin: risks.settings }));
route('/risks/new', byRole({ staff: risks.edit }));
route('/risks/:id', byRole({ staff: risks.view, pupil: risks.view, parent: risks.view, public: risks.view }));
route('/risks/:id/edit', byRole({ staff: risks.edit }));
route('/qr', byRole({ staff: qrmaker.qrMaker })); // 1.41.0: the QR code maker
route('/books/:id', byRole({ pupil: books.pupilReader }));
// 1.42.0: books kept on this device open without a connection and without signing in (public collections only)
route('/kept-books', keptbooks.keptShelf);
route('/kept-books/:id', keptbooks.keptReader);
route('/words', byRole({ pupil: books.pupilWords })); // 1.19.2: my words
route('/show', byRole({ pupil: showcase.showcase }));
route('/show/:pupilId', byRole({ staff: showcase.showcase, parent: showcase.showcase }));
// Staff
route('/class/:id/cards', byRole({ staff: teacher.cards }));
route('/class/:id/:tab', byRole({ staff: teacher.classPage }));
route('/class/:id', byRole({ staff: teacher.classPage }));
route('/pupil/:id', byRole({ staff: teacher.pupilPage }));
route('/task-edit/:id', byRole({ staff: teacher.taskEdit }));
route('/quiz-edit/:id', byRole({ staff: teacher.quizEdit }));
route('/quiz-results/:id', byRole({ staff: teacher.quizResults }));
route('/spelling-edit/:id', byRole({ staff: spelling.spellingEdit }));
route('/spelling-results/:id', byRole({ staff: spelling.spellingResults }));
route('/times-edit/:id', byRole({ staff: times.timesEdit }));
route('/times-results/:id', byRole({ staff: times.timesResults }));
route('/times-class/:classId', byRole({ staff: times.timesClass }));
route('/task-marks/:id', byRole({ staff: markbook.taskMarks }));
route('/library', byRole({ staff: library.libraryPage }));
route('/books-library', byRole({ staff: books.libraryPage }));
route('/lending', byRole({ staff: lending.lendingPage })); // 1.20.0: the school library
route('/lending/title/:id', byRole({ staff: lending.titlePage, pupil: lending.titlePage, parent: lending.titlePage }));
route('/lending/labels', byRole({ staff: lending.labelsPage }));
route('/lending/cards', byRole({ staff: lending.cardsPage }));
route('/lending/reader/:id', byRole({ staff: lending.readerPage })); // 1.21.0
route('/kiosk', () => {}); // 1.21.0: drawn by the renderer itself
route('/my-library', byRole({ pupil: lending.myLibrary }));
route('/book-edit/:id', byRole({ staff: books.bookEdit }));
route('/book-read/:id', byRole({ staff: books.staffReader }));
route('/export', byRole({ staff: exporter.exportPage }));
route('/report/:pupilId', byRole({ staff: markbook.reportPage }));
route('/concerns', byRole({ staff: teacher.concerns }));
route('/reading-review/:id', byRole({ staff: reading.review }));
route('/live/:classId', byRole({ staff: live.livePage }));
route('/live-lessons/:id', byRole({ staff: lessons.classLessons })); // 1.29.0: a class's live lessons
route('/lesson/:id', byRole({ pupil: lessons.lessonPage, staff: lessons.lessonPage })); // 1.29.0
route('/admin/status', byRole({ admin: status.statusPage, platform: status.statusPage, it: status.statusPage })); // 1.29.0
// Parents and staff
route('/messages', byRole({ staff: common.messagesList, parent: common.messagesList }));
route('/messages/:id', byRole({ staff: common.messageThread, parent: common.messageThread }));
route('/news', byRole({ staff: common.announcements, parent: common.announcements, pupil: common.announcements }));
route('/child/:id', byRole({ parent: parent.feed }));
route('/home-learning/:id', byRole({ parent: parent.homeLearning }));
route('/packs', byRole({ parent: parent.packs }));
route('/toolkit', byRole({ staff: (main, p) => (featureOn('toolkit') ? toolkit.toolkitPage(main, p) : go('/')) }));
route('/calendar', byRole({ staff: calendar.calendarPage, parent: calendar.calendarPage }));
route('/calendar/:id', byRole({ staff: calendar.eventPage, parent: calendar.eventPage }));
route('/meetings/evening/:id', byRole({ staff: calendar.eveningPage })); // 1.14.0: parents' evenings
route('/meet/:id', byRole({ staff: meet.meetPage, parent: meet.meetPage })); // 1.14.0: video meetings
route('/captured', byRole({ staff: capturedPage, parent: capturedPage, pupil: capturedPage })); // 1.15.0: captured in the app
route('/consent/:id', byRole({ parent: consent.parentChoices }));
// Admin
route('/admin', byRole({ admin: admin.overview }));
route('/admin/people/:role', byRole({ admin: admin.people }));
route('/admin/classes', byRole({ admin: admin.classes }));
route('/admin/move-up', byRole({ admin: (m, p) => cover.moveUpPage(m, { ...p, nav: admin.adminNav }) })); // 1.24.0
route('/admin/import', byRole({ admin: admin.importPage }));
route('/admin/settings', byRole({ admin: admin.settingsPage }));
route('/admin/features', byRole({ admin: admin.featuresPage }));
route('/admin/yearbook', byRole({ admin: admin.yearbookAdmin }));
route('/admin/updates', byRole({ admin: (m, p) => updates.updatesPage(m, { ...p, nav: admin.adminNav, needs2fa: admin.needs2fa }), platform: (m, p) => updates.updatesPage(m, p) }));
route('/admin/curriculum', byRole({ admin: (m, p) => markbook.adminCurriculum(m, { ...p, nav: admin.adminNav, needs2fa: admin.needs2fa }) }));
route('/admin/competences', byRole({ admin: admin.competences }));
route('/admin/consent', byRole({ admin: (m, p) => consent.adminConsent(m, { ...p, nav: admin.adminNav, needs2fa: admin.needs2fa }) }));
route('/admin/data', byRole({ admin: admin.dataPage }));
route('/admin/audit', byRole({ admin: admin.audit }));
route('/admin/letter', byRole({ admin: letter.letterPage }));
route('/admin/sign-in-letter', byRole({ admin: signInLetter.signInLetterPage })); // 1.39.0
route('/admin/health', byRole({ admin: health.healthPage, it: health.healthPage }));
route('/device-check', devicecheck.deviceCheckPage);
route('/a11y-check', (main, params) => import('./views/a11ycheck.js').then((m) => m.a11yCheckPage(main, params))); // 1.12.0
route('/platform', byRole({ platform: admin.platform }));

function navLinks() {
  const r = role();
  const here = ('#' + currentPath()).split('?')[0];
  const L = (href, ico, label) => {
    const on = href === '#/' ? here === '#/' || here.startsWith('#/class') : here === href || here.startsWith(href + '/');
    return h('a', { href, class: 'nav-link' + (on ? ' on' : ''), 'aria-current': on ? 'page' : null }, icon(ico), h('span', null, label));
  };
  if (!r) return [];
  if (r === 'platform') return [L('#/platform', 'schools', t('Schools')), L('#/admin/updates', 'updates', t('Updates')), L('#/settings', 'settings', t('Settings'))];
  // 1.30.0: IT admins see only the technical pages
  if (r === 'it') return [L('#/admin/health', 'admin', t('Health')), L('#/admin/status', 'updates', t('Server status')), L('#/settings', 'settings', t('Settings'))];
  // 1.16.2: features switched off by the school's admin are left out
  const cal = featureOn('calendar') || featureOn('meetings');
  if (r === 'parent') return [L('#/', 'home', t('Nest')), featureOn('news') ? L('#/news', 'news', t('News')) : null, cal ? L('#/calendar', 'calendar', t('Calendar')) : null, featureOn('messages') ? L('#/messages', 'messages', t('Messages')) : null, featureOn('forms') ? L('#/forms', 'forms', t('Forms')) : null, featureOn('clubs') ? L('#/clubs', 'clubs', t('Clubs')) : null, L('#/packs', 'packs', t('Hatch packs')), L('#/settings', 'settings', t('Settings'))].filter(Boolean);
  const out = [L('#/', 'classes', t('Classes')), featureOn('library') ? L('#/library', 'library', t('Task library')) : null, featureOn('books') ? L('#/books-library', 'books', t('Books')) : null, featureOn('phonics') ? L('#/phonics', 'phonics', t('Phonics')) : null, featureOn('lending') ? L('#/lending', 'lending', t('School library')) : null, featureOn('news') ? L('#/news', 'news', t('News')) : null, cal ? L('#/calendar', 'calendar', t('Calendar')) : null, featureOn('forms') ? L('#/forms', 'forms', t('Forms')) : null, featureOn('clubs') ? L('#/clubs', 'clubs', t('Clubs')) : null, featureOn('rooms') ? L('#/rooms', 'rooms', t('Rooms')) : null, featureOn('training') ? L('#/training', 'training', t('Training')) : null, featureOn('risks') ? L('#/risks', 'risks', t('Risk assessments')) : null, featureOn('qr') ? L('#/qr', 'qr', t('QR codes')) : null, featureOn('toolkit') ? L('#/toolkit', 'toolkit', t('Toolkit')) : null].filter(Boolean);
  if (r === 'admin' || r === 'teacher' || state.me.cover?.length) out.push(L('#/cover', 'cover', t('Class cover'))); // 1.24.0
  if ((state.me.user.canMessageParents || r === 'admin') && featureOn('messages')) out.push(L('#/messages', 'messages', t('Messages')));
  if (r === 'admin' || state.me.user.isSafeguarding) out.push(L('#/concerns', 'concerns', t('Concerns')));
  if (r === 'admin') out.push(L('#/admin', 'admin', t('Admin')));
  out.push(L('#/settings', 'settings', t('Settings')));
  return out;
}

function bottomBar(r) {
  const here = ('#' + currentPath()).split('?')[0];
  const want = r === 'parent' ? ['#/', '#/news', '#/calendar', '#/messages'] : r === 'platform' ? ['#/platform', '#/admin/updates'] : r === 'it' ? ['#/admin/health', '#/admin/status', '#/settings'] : ['#/', '#/calendar', state.me.user.canMessageParents || r === 'admin' ? '#/messages' : '#/news', r === 'admin' ? '#/admin' : '#/toolkit'];
  const all = navLinks();
  const items = want.map((href) => all.find((a) => a.getAttribute('href') === href)).filter(Boolean).map((a) => {
    const b = a.cloneNode(true);
    b.className = 'bottom-link' + (a.classList.contains('on') ? ' on' : '');
    return b;
  });
  const shown = new Set(want);
  const rest = all.filter((a) => !shown.has(a.getAttribute('href')));
  const more = h('button', { class: 'bottom-link', type: 'button', 'aria-expanded': 'false', 'aria-haspopup': 'true' }, icon('more'), h('span', null, t('More')));
  const sheet = h('div', { class: 'bottom-sheet hidden', role: 'menu' }, rest.map((a) => { const c = a.cloneNode(true); c.className = 'sheet-link' + (a.classList.contains('on') ? ' on' : ''); c.setAttribute('role', 'menuitem'); return c; }));
  more.addEventListener('click', () => { const open = sheet.classList.toggle('hidden') === false; more.setAttribute('aria-expanded', String(open)); });
  sheet.addEventListener('click', () => { sheet.classList.add('hidden'); more.setAttribute('aria-expanded', 'false'); });
  if (rest.some((a) => a.classList.contains('on'))) more.classList.add('on');
  return h('nav', { class: 'bottom-bar', 'aria-label': t('Quick menu') }, sheet, ...items, rest.length ? more : null);
}

// 1.28.6: one "View as" menu for staff – Staff, Parent (staff with their own children here, 1.7.0) and
// Pupil (the sample pupil of a class, 1.16.5) – in place of separate buttons. The family view of a class stays
// in the pupil view's purple bar and on the class page.
const VIEW_LABELS = () => ({ staff: '🏫 ' + t('Staff'), parent: '👪 ' + t('Parent'), pupil: '🧒 ' + t('Pupil'), family: '🏡 ' + t('Family') });
function viewSwitch() {
  const va = state.me?.viewAs;
  if (!va) return null;
  const labels = VIEW_LABELS();
  const btn = h('button', { class: 'btn small view-switch', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', title: t('Switch between your staff view, your own children as a parent, and a class as a pupil sees it') },
    h('span', { class: 'view-as-label' }, t('View as:'), ' '), labels[va.current] || labels.staff, ' ▾');
  const hints = { staff: t('Your own account, with everything you can do as staff'), parent: t('Your own children, as other parents see them'), pupil: t('A class as its pupils see it, with a sample pupil'), family: t('The same class as its families see it, with a sample family') };
  // In the pupil or family view of a class (shown in its purple bar), the family view of that class is offered too.
  const preview = va.current === 'pupil' || va.current === 'family';
  const options = preview ? [...va.options, 'family'] : va.options;
  const items = options.map((o) => {
    const on = o === va.current;
    const b = h('button', { class: 'view-as-item' + (on ? ' on' : ''), type: 'button', role: 'menuitemradio', 'aria-checked': String(on) },
      h('span', { class: 'view-as-tick', 'aria-hidden': 'true' }, on ? '✓' : ''), h('span', null, h('strong', null, labels[o]), h('span', { class: 'small muted' }, hints[o])));
    b.addEventListener('click', async () => {
      close();
      if (o === va.current) return;
      btn.disabled = true;
      try { await switchViewTo(o, va); } catch (e) { toast(errorText(e), 'error'); btn.disabled = false; }
    });
    return b;
  });
  const menu = h('div', { class: 'view-as-menu hidden', role: 'menu', 'aria-label': t('View as') }, items);
  const wrap = h('div', { class: 'view-as' }, btn, menu);
  const outside = (e) => { if (!wrap.contains(e.target)) close(); };
  const onKey = (e) => {
    if (e.key === 'Escape') { close(); btn.focus(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const i = items.indexOf(document.activeElement);
      items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
    }
  };
  function close() {
    menu.classList.add('hidden'); btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', outside, true); document.removeEventListener('keydown', onKey);
  }
  btn.addEventListener('click', () => {
    if (!menu.classList.contains('hidden')) return close();
    menu.classList.remove('hidden'); btn.setAttribute('aria-expanded', 'true');
    document.addEventListener('click', outside, true); document.addEventListener('keydown', onKey);
    (items.find((b) => b.classList.contains('on')) || items[0])?.focus();
  });
  return wrap;
}
async function switchViewTo(to, va) {
  const inPreview = va.current === 'pupil' || va.current === 'family';
  if (to === 'staff') {
    if (inPreview) return common.leavePupilView();
    await post('/api/me/view', { as: 'staff' });
    await pub.refreshMe(); go('/'); render();
    return;
  }
  if (to === 'parent') {
    if (inPreview) { try { if (document.fullscreenElement) await document.exitFullscreen(); sessionStorage.removeItem('nestbox.board'); } catch {} }
    await post('/api/me/view', { as: 'parent' });
    await pub.refreshMe(); go('/'); render();
    return;
  }
  // Pupil or family: in the pupil or family view, the same class; from the parent view, back to staff first to pick a class.
  if (to === 'family' && state.me?.preview?.classId) return common.enterPupilView(state.me.preview.classId, { as: 'family' });
  if (va.current === 'family' && state.me?.preview?.classId) return common.enterPupilView(state.me.preview.classId);
  if (va.current === 'parent') { await post('/api/me/view', { as: 'staff' }); await pub.refreshMe(); go('/'); render(); }
  return common.pupilViewDialog();
}

// 1.16.5: shown while a member of staff looks at a class through its sample pupil (1.18.0: or its sample family).
function pupilViewBanner() {
  const p = state.me?.preview;
  if (!p) return null;
  const act = (label, fn, cls = 'btn small') => {
    const b = h('button', { class: cls, type: 'button' }, label);
    b.addEventListener('click', async () => { b.disabled = true; try { await fn(); } catch (e) { toast(errorText(e), 'error'); b.disabled = false; } });
    return b;
  };
  const back = act('🏫 ' + t('Back to staff view'), () => common.leavePupilView(), 'btn small primary');
  let board = false;
  try { board = sessionStorage.getItem('nestbox.board') === '1'; } catch {}
  // On the board only a small way back stays on screen.
  if (board && p.as === 'pupil') return h('div', { class: 'pupil-preview board', role: 'status' }, back);
  // 1.28.6: the "View as" menu switches between the pupil and family views (and the parent view, if any).
  const other = state.me?.viewAs ? viewSwitch() : p.as === 'family'
    ? act('🧒 ' + t('Pupil view'), () => common.enterPupilView(p.classId))
    : act('👪 ' + t('Family view'), () => common.enterPupilView(p.classId, { as: 'family' }));
  const settings = act('⚙️ ' + t('Settings'), async () => common.sampleSettings());
  const fresh = act('🧹 ' + t('Start again'), async () => {
    if (!(await confirmBox(t('Delete everything the sample pupil has done and start with an empty one?'), { danger: true, ok: t('Start again') }))) return;
    await common.enterPupilView(p.classId, { reset: true, as: p.as });
    toast(t('The sample pupil is empty again.'));
  });
  const text = p.as === 'family'
    ? t('Family view of {class}: you are the sample pupil’s sample family and see what families see. You can look around, but not send messages or book meetings.', { class: p.className })
    : t('Pupil view of {class}: you are the sample pupil and see what pupils see. Its work goes to the class’s approval list; families never see it.', { class: p.className });
  return h('div', { class: 'notice view-banner pupil-preview', role: 'status' },
    h('span', null, p.as === 'family' ? '👪 ' : '🧪 ', text),
    h('span', { class: 'row wrap' }, back, other, settings, fresh));
}

function demoBanner() {
  if (!state.me?.demo) return null;
  const sw = (r, label) => {
    const b = h('button', { class: 'chip' + (role() === r ? ' on' : ''), type: 'button' }, label);
    b.addEventListener('click', async () => { await post('/api/demo/switch', { role: r }); await pub.refreshMe(); go('/'); });
    return b;
  };
  return h('div', { class: 'demo-banner', role: 'note' }, h('strong', null, t('Demo – nothing you do here is saved.')), ' ', t('Try it as:'), ' ',
    sw('teacher', t('Teacher')), sw('pupil', t('Pupil')), sw('parent', t('Parent')), sw('admin', t('Admin ##role')), sw('support', t('Support staff')));
}

const school = () => state.me?.school || state.publicInfo?.school || null;

// Link to the guide for this person's role, in the documentation built into this server
// (always the version that is running here).
function helpUrl(r) {
  const guide = { admin: 'admin', teacher: 'teacher', specialist: 'teacher', support: 'teacher', parent: 'parent', platform: 'admin' }[r];
  if (!guide) return '/docs/';
  return guideUrl(`guides/${guide}.md`);
}

function brandLogo() {
  const s = school();
  return s?.logoUrl
    ? h('img', { src: s.logoUrl, alt: s.name, class: 'school-logo', height: 36 })
    : h('img', { src: '/icons/logo.svg', alt: '', width: 36, height: 36 });
}

function frame() {
  const app = document.getElementById('app');
  const r = role();
  applyTheme(school()?.theme || null);
  const main = h('main', { id: 'main', tabindex: '-1', class: r === 'pupil' ? 'pupil-main' : '' });
  // The calmer, more formal look is for staff, parents and the sign-in page; pupils keep the playful one.
  document.body.classList.toggle('ui-pro', r !== 'pupil' && !currentPath().startsWith('/c/'));
  document.body.classList.toggle('theme-custom', !!school()?.theme && !isDefault(school().theme));
  let header;
  if (r === 'pupil') {
    header = h('header', { class: 'pupil-top' },
      h('a', { href: '#/', class: 'pupil-home', 'aria-label': t('Home') }, '🏠'),
      h('span', { class: 'pupil-me' }, state.me.user.avatar, ' ', state.me.user.firstName,
        (state.me.partners || []).map((x) => [' & ', x.avatar, ' ', x.firstName])),
      h('button', { class: 'btn finish', type: 'button', onclick: () => common.signOut() }, '👋 ', t('I’m finished')));
  } else {
    const langSel = h('select', { class: 'lang-select', 'aria-label': t('Language') }, Object.entries(UI_LANGS).map(([c, n]) => h('option', { value: c, selected: c === state.lang }, n)));
    langSel.addEventListener('change', async () => { await setLang(langSel.value); if (state.me) await api('PUT', '/api/me', { lang: langSel.value }).catch(() => {}); render(); });
    const links = state.me?.mustSetupTotp ? [] : navLinks(); // 1.28.2: nothing else to reach until two-step sign-in is on
    const menuBtn = links.length ? h('button', { class: 'icon-btn menu-btn', type: 'button', 'aria-label': t('Menu'), 'aria-expanded': 'false' }, '☰') : null;
    const nav = h('nav', { class: 'main-nav', 'aria-label': t('Main') }, links);
    menuBtn?.addEventListener('click', () => { const o = nav.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
    // 1.35.1 (an outside tester's suggestion): the sign-in page has its own row with the six languages by name,
    // so the top bar does not offer the same choice a second time there. (If that page cannot be shown, the
    // renderer below brings the top bar's choice back.)
    langSel.hidden = !state.me && /^\/(login)?$/.test(currentPath().split('?')[0]);
    header = h('header', { class: 'top' },
      h('a', { href: '#/', class: 'brand' }, brandLogo(), h('span', null, 'Dyson-Nestbox')),
      state.me?.school ? h('span', { class: 'school-name' }, state.me.school.name) : null,
      h('div', { class: 'top-right' }, viewSwitch(), langSel, menuBtn), nav);
  }
  const skip = h('a', { href: '#main', class: 'skip', onclick: (e) => { e.preventDefault(); main.focus(); } }, t('Skip to content'));
  const banners = [demoBanner(), pupilViewBanner(), state.me?.switchView?.to === 'staff' && !state.me?.preview ? h('div', { class: 'notice view-banner' }, '👪 ', t('You are in the parent view: you see what other parents see, without your staff access.')) : null, state.me ? keptBanner() : null, state.me ? outboxBanner() : null, state.me ? capturedBanner() : null, state.me && r !== 'pupil' ? health.appUpdateBanner() : null, null];
  const help = helpUrl(r);
  const version = state.me?.version || state.publicInfo?.version;
  const source = state.me?.sourceUrl || state.publicInfo?.sourceUrl;
  const footer = r === 'pupil' ? null : h('footer', { class: 'foot' }, '🐔 Dyson-Nestbox', version ? ' ' + version : '', ' · ',
    h('a', { href: help, target: '_blank', rel: 'noopener' }, t('Help')), ' · ',
    !r && /^\/(c|h)\//.test(currentPath()) ? [h('a', { href: '#/guide/pupil' }, t('Pip’s guide for pupils')), ' · ']
      : r === 'parent' || !r ? [h('a', { href: '#/guide/parent' }, t('Pip’s guide for parents')), ' · '] : null,
    h('a', { href: '/docs/', target: '_blank', rel: 'noopener' }, t('How Dyson-Nestbox works')), ' · ',
    r && !['pupil', 'parent', 'platform'].includes(r) ? [h('a', { href: guideUrl('guides/printable.md'), target: '_blank', rel: 'noopener' }, '📄 ', t('Printable guides')), ' · '] : null, // 1.20.1
    android.androidLinks() && !/^\/(c|h)\//.test(currentPath()) ? [h('a', { href: '#/android' }, '📱 ', t('Android app')), ' · '] : null,
    h('a', { href: '#/privacy' }, t('What Dyson-Nestbox stores')), ' · ',
    state.me?.legal || state.publicInfo?.legal ? [h('a', { href: '#/legal' }, '⚖️ ', t('Legal notice')), ' · '] : null,
    state.me?.school?.accessibility || state.publicInfo?.school?.accessibility ? [h('a', { href: '#/accessibility' }, '♿ ', t('Accessibility statement')), ' · '] : null,
    r && r !== 'pupil' && !state.me?.demo ? [h('a', { href: '#/report', onclick: (e) => { e.preventDefault(); health.reportProblem(); } }, '🐞 ', t('Report a problem')), ' · '] : null,
    health.feedbackEmail() || health.feedbackBox() ? [h('a', { href: '#/feedback', onclick: (e) => { e.preventDefault(); health.sendFeedback(); } }, '💡 ', t('Ideas and feedback')), ' · '] : null,
    source ? [h('a', { href: source, target: '_blank', rel: 'noopener noreferrer' }, t('Source code')), ' · '] : null, 'EUPL-1.2',
    // A quiet link to support the project, only on the public pages (never for pupils or inside the app).
    !r && !inApp && state.publicInfo?.donateUrl && !/^\/(c|h)\//.test(currentPath()) ? [' · ', h('a', { href: state.publicInfo.donateUrl, target: '_blank', rel: 'noopener noreferrer', class: 'donate-link' }, '♥ ', t('Support this project'))] : null);
  // 1.12.0: on phones, the most used places sit in a bar at the bottom of the screen, with "More" for
  // the rest (idea from the Trellis phone layout by Aleksandar Gjorgjiev).
  const bottom = r && r !== 'pupil' && !state.me?.mustSetupTotp ? bottomBar(r) : null;
  document.body.classList.toggle('has-bottom-bar', !!bottom);
  app.replaceChildren(skip, header, ...banners.filter(Boolean), main, footer || '', bottom || '');
  return main;
}

const WEB_FIRST = [/^\/admin(\/|$)/, /^\/platform/, /^\/setup/, /^\/(task|quiz|spelling|times)-edit\//, /^\/library/, /^\/export/, /^\/report\//, /^\/class\/\d+\/cards/];
const appStayHere = new Set();
let outboxUser = null;

setRenderer(async (handler, params) => {
  stopSpeaking();
  keptReset(); // 1.42.0: the "this page was kept on this device" bar belongs to one page only
  // 1.21.0: the library's self-service station takes the whole window and leads nowhere else.
  const appEl = document.getElementById('app');
  if (state.kioskMode || currentPath().startsWith('/kiosk')) {
    if (!currentPath().startsWith('/kiosk')) { location.hash = '#/kiosk'; return; }
    appEl.stopKiosk?.();
    document.body.classList.add('kiosk-body');
    return kiosk.kioskScreen(appEl);
  }
  if (appEl.stopKiosk) { appEl.stopKiosk(); appEl.stopKiosk = null; }
  document.body.classList.remove('kiosk-body');
  applyAccess();
  if (state.me?.user?.role === 'pupil') startBreakReminder(state.me.school?.breakMinutes || 0); else stopBreakReminder();
  const main = frame();
  // Someone new signed in: show and send the work they saved on this device while offline.
  if ((state.me?.user?.id || null) !== outboxUser) {
    outboxUser = state.me?.user?.id || null;
    if (outboxUser) refreshOutbox().then(() => flushOutbox()).catch(() => {});
    // 1.15.0: the phone app keeps photos captured offline for the person signed in now, and shows what arrived.
    try { if (window.NestboxApp?.setUser) window.NestboxApp.setUser(outboxUser && !state.me?.demo ? String(outboxUser) : ''); } catch {}
    if (outboxUser) refreshCaptured().catch(() => {});
  }
  if (!handler) { main.append(h('div', { class: 'empty' }, t('Page not found.'), ' ', h('a', { href: '#/' }, t('Home')))); return; }
  // 1.28.2: an account that must use two-step sign-in sees only the page to set it up (and the public pages).
  if (state.me?.mustSetupTotp && !/^\/(two-step|privacy|legal|accessibility|guide)/.test(currentPath())) return go('/two-step');
  // Parents answer the school's questions first (1.2.0); settings, help and the privacy page stay open.
  const todo = state.me?.user?.role === 'parent' ? state.me.consentNeeded || [] : [];
  if (todo.length && !/^\/(consent|settings|privacy|legal|accessibility|guide|android)/.test(currentPath())) return go(`/consent/${todo[0]}`);
  // In the Android app, pages built for a big screen and a keyboard (building tasks and quizzes, the library,
  // exports, report notes, sign-in cards to print, school admin) offer to open in the browser instead (1.3.0).
  if (inApp && WEB_FIRST.some((re) => re.test(currentPath())) && !appStayHere.has(currentPath().split('?')[0])) {
    const here = currentPath();
    main.append(h('div', { class: 'card stack center web-first' },
      h('div', { class: 'big-icon' }, '💻'),
      h('h1', null, t('This works best on a computer')),
      h('p', null, t('This page has big tables and long forms. It is easier in a web browser on a computer or a tablet with a keyboard.')),
      h('div', { class: 'row wrap center' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => openOutside('/#' + here) }, '🌐 ', t('Open in the browser')),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { appStayHere.add(here.split('?')[0]); go(here); } }, t('Continue in the app')))));
    return;
  }
  main.append(h('div', { class: 'loading', 'aria-live': 'polite' }, t('Loading…')));
  const holder = h('div', { class: 'page' });
  try {
    await handler(holder, params);
    main.replaceChildren(holder);
  } catch (e) {
    console.error(e);
    main.replaceChildren(h('div', { class: 'card stack center' }, h('h2', null, '🐣 ', errorText(e)), h('a', { class: 'btn primary', href: '#/' }, t('Home'))));
  }
  // 1.35.1: a page without its own row of languages (an error instead of the sign-in page) gets the top bar's choice back
  const hiddenLang = document.querySelector('header.top .lang-select[hidden]');
  if (hiddenLang && !main.querySelector('.lang-row')) hiddenLang.hidden = false;
  document.title = (holder.querySelector('h1')?.textContent || 'Dyson-Nestbox') + ' · Dyson-Nestbox';
  window.scrollTo(0, 0);
});

async function boot() {
  applyAccess();
  const browserLang = (navigator.language || 'en').slice(0, 2);
  await setLang(savedLang() || (UI_LANGS[browserLang] ? browserLang : 'en'));
  try { await pub.refreshMe(); } catch {}
  if (!state.me) { try { state.publicInfo = await pub.publicInfo(); } catch {} }
  // 1.21.0: a computer started as the library's self-service station shows only that.
  if (!state.me) { try { state.kioskMode = !!(await get('/api/kiosk/status')).running; } catch {} }
  window.addEventListener('hashchange', () => render());
  startOutbox();
  setSentCounter(countSent); startUsage(); // 1.42.0: the data counter on the Settings page
  await render();
  if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') {
    navigator.serviceWorker?.register('/sw.js').catch(() => {});
  }
}
boot();
