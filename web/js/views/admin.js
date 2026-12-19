// School admin and platform owner screens.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, state, go, toast, field, formData, busy, modal, confirmBox, fmtDate, fmtTime, fmtBytes, LANGS, UI_LANGS, errorText, ApiError, render, inApp, featureOn } from '../core.js';
import { PRESETS, DEFAULT_THEME, checkTheme, themeVars, applyTheme, normHex } from '../theme.js';
import { refreshMe, publicInfo, linkifiedText } from './public.js';
import { howLink, yearbookConfirm } from './common.js';
import { countryNames } from '../country.js';
import { openSignInLetter } from './signinletter.js';
import { qrSvg } from '../qr.js';
import { pupilConsentModal } from './consent.js';
import { adminAppCard } from './android.js';
import { STYLES, cleanStyles } from '../styles.js';
import { styleName, styleAbout, setPreviewStyle } from '../access.js';

const ROLES = () => ({ admin: t('Admin ##role'), it: t('IT admin'), teacher: t('Class teacher'), support: t('Support staff'), specialist: t('Specialist teacher'), parent: t('Parent'), pupil: t('Pupil') });
const PICS = ['🐔', '🐮', '🐶', '🐱', '🐸', '🐝', '🦊', '🐟', '🍎'];

export function adminNav(active) {
  // 1.30.0: IT admins only have the technical pages
  if (state.me?.user?.role === 'it') return h('nav', { class: 'tabs', 'aria-label': t('Admin sections') }, [['health', t('Health')], ['status', t('Server status')]].map(([k, l]) => h('a', { class: 'tab' + (k === active ? ' on' : ''), href: '#/admin/' + k }, l)));
  const items = [['', t('Overview')], ['people/staff', t('Staff')], ['people/pupil', t('Pupils')], ['people/parent', t('Parents')], ['classes', t('Classes')], ['import', t('Import and iSAMS')], ['settings', t('School settings')], ['features', t('Features')], ['curriculum', t('Curriculum')], ['competences', t('Competence overview')], ['consent', t('Parents’ choices')], ...(featureOn('yearbook') ? [['yearbook', t('Yearbook')]] : []), ['letter', t('Letter to parents')], ['updates', t('Updates')], ['health', t('Health')], ['status', t('Server status')], ['data', t('Data and year end')], ['audit', t('Activity log')]];
  return h('nav', { class: 'tabs', 'aria-label': t('Admin sections') }, items.map(([k, l]) => h('a', { class: 'tab' + (k === active ? ' on' : ''), href: '#/admin' + (k ? '/' + k : '') }, l)));
}
/** 1.30.0: show only the options that fit the chosen role – IT admins have no classes or staff rights, and only
 *  admins can be ticked as IT team. Fields marked data-only="admin" or data-not="it". */
function fitToRole(f) {
  const sel = f.querySelector('select[name=role]');
  if (!sel) return;
  const paint = () => {
    for (const el of f.querySelectorAll('[data-only]')) el.hidden = sel.value !== el.dataset.only;
    for (const el of f.querySelectorAll('[data-not]')) el.hidden = sel.value === el.dataset.not;
  };
  sel.addEventListener('change', paint);
  paint();
}
/** 1.30.0: what an IT admin is, under the role list. */
function itRoleHint() {
  return t('IT admin: sees only Health, Server status and problem reports – no classes, pupils, families or messages. Problem reports and server alerts go only to IT admins (and admins ticked as IT team); if there are none, to all admins.');
}
export function needs2fa(main, e) {
  if (e.code !== 'two_factor_required') throw e;
  main.append(h('div', { class: 'card stack' }, h('h2', null, '🔐 ', t('Turn on two-step sign-in first')),
    h('p', null, t('Admins can see everyone’s data, so their accounts must be protected with a code from an authenticator app.')),
    h('a', { class: 'btn primary', href: '#/settings' }, t('Go to Settings'))));
}

export async function overview(main) {
  main.append(h('h1', null, t('School admin')), adminNav(''));
  let d;
  try { d = await get('/api/admin/overview'); } catch (e) { return needs2fa(main, e); }
  const stat = (n, l, href) => h('a', { class: 'card stat', href }, h('strong', null, n), h('span', null, l));
  main.append(h('div', { class: 'stat-grid' },
    stat(d.pupils, t('Pupils'), '#/admin/people/pupil'), stat(d.staff, t('Staff'), '#/admin/people/staff'), stat(d.parents, t('Parents'), '#/admin/people/parent'),
    stat(d.classes, t('Classes'), '#/admin/classes'), stat(d.pending, t('Waiting for approval'), '#/'), stat(d.openConcerns, t('Open concerns'), '#/concerns'),
    stat(d.leaving, t('Pupils leaving'), '#/admin/data'), stat(fmtBytes(d.storageBytes), t('Storage used'), '#/admin/data'),
    d.urgent ? h('a', { class: 'card stat urgent', href: '#/messages?all=1' }, h('strong', null, d.urgent), h('span', null, '❗ ', t('Urgent messages waiting'))) : null),
  // No donate card inside the Android app (app-store payment rules); it stays on the website.
  state.me.donateUrl && !inApp ? h('div', { class: 'card donate-card row wrap between' },
    h('div', { class: 'grow' }, h('h2', null, '♥ ', t('Support Dyson-Nestbox')),
      h('p', null, t('Dyson-Nestbox is free, open source and has no adverts. If it is useful to your school, a donation helps pay for hosting, translations and new features.')),
      h('p', { class: 'small muted' }, t('The button opens PayPal in a new tab. Nothing is sent to PayPal unless you click it.'))),
    h('a', { class: 'btn primary', href: state.me.donateUrl, target: '_blank', rel: 'noopener noreferrer' }, '♥ ', t('Donate'))) : null,
  adminAppCard(),
  h('div', { class: 'card stack' }, h('h2', null, t('Getting started')),
    h('ol', null,
      h('li', null, h('a', { href: '#/admin/settings' }, t('Check the school settings')), ' – ', t('year-end date, quiet hours, languages.')),
      h('li', null, h('a', { href: '#/admin/import' }, t('Import pupils, staff and parents')), ' – ', t('from a CSV file or iSAMS.')),
      h('li', null, h('a', { href: '#/admin/classes' }, t('Check classes and teachers'))),
      h('li', null, t('Teachers print their class QR code and sign-in cards.')),
      h('li', null, h('a', { href: '#/admin/letter' }, t('Print the letter to parents')), ' – ', t('how their data is looked after, their choices and how to get the app.')))));
}

// ---- People --------------------------------------------------------------------
export async function people(main, { role }) {
  const navKey = 'people/' + role;
  main.append(h('h1', null, t('School admin')), adminNav(navKey));
  let users, classes;
  try { [{ users }, { classes }] = await Promise.all([get('/api/admin/users?role=' + role), get('/api/admin/classes')]); } catch (e) { return needs2fa(main, e); }
  const reload = () => go(`/admin/people/${role}?t=${Date.now()}`);
  const search = h('input', { type: 'search', placeholder: t('Search'), 'aria-label': t('Search') });
  const list = h('div', { class: 'list' });
  const className = (id) => classes.find((c) => c.id === id)?.name || '';
  const paint = () => {
    const q = search.value.toLowerCase();
    list.replaceChildren(...users.filter((u) => `${u.firstName} ${u.lastName} ${u.email || u.loginName || ''}`.toLowerCase().includes(q)).map((u) => h('button', { class: 'list-item', type: 'button', onclick: () => editUser(u, classes, reload) },
      h('span', { class: 'avatar' }, u.role === 'pupil' ? u.avatar : u.role === 'parent' ? '👪' : '🧑‍🏫'),
      h('div', { class: 'grow' }, h('strong', null, `${u.firstName} ${u.lastName}`),
        h('div', { class: 'small muted' }, u.role !== 'pupil' && u.role !== 'parent' ? ROLES()[u.role] + ' · ' : '', u.email || u.loginName || '', u.classIds ? ' ' + u.classIds.map(className).join(', ') : '', u.children ? ' ' + u.children.map((c) => c.name).join(', ') : '')),
      h('div', { class: 'row small-gap' },
        u.status !== 'active' ? h('span', { class: 'tag' }, { invited: t('Invited'), leaving: t('Leaving'), left: t('Left') }[u.status]) : null,
        u.fromRoster ? h('span', { class: 'tag', title: t('From iSAMS or import') }, '⇅') : null,
        u.locked ? h('span', { class: 'tag' }, '🔒') : null,
        u.paused ? h('span', { class: 'tag', title: t('Account paused.') }, '⏸') : null))));
  };
  search.addEventListener('input', paint);
  paint();
  main.append(h('div', { class: 'row between wrap' }, search, h('button', { class: 'btn primary', type: 'button', onclick: () => addUser(role, classes, users, reload) }, '＋ ', role === 'staff' ? t('Add staff') : role === 'pupil' ? t('Add pupil') : t('Add parent'))), list);
}

function classPicker(classes, selected = []) {
  return h('div', { class: 'row wrap' }, classes.filter((c) => !c.archived).map((c) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', name: 'classIds', value: c.id, checked: selected.includes(c.id) }), ' ', c.name)));
}
const pickedClasses = (form) => [...form.querySelectorAll('input[name=classIds]:checked')].map((x) => Number(x.value));

async function addUser(group, classes, users, reload) {
  const f = h('form', { class: 'stack' });
  const btn = h('button', { class: 'btn primary', type: 'submit' }, t('Add'));
  const langSel = h('select', { name: 'lang' }, Object.entries(UI_LANGS).map(([c, n]) => h('option', { value: c, selected: c === state.me.school?.defaultLang }, n)));
  f.append(field(t('First name'), h('input', { name: 'firstName', required: true, maxlength: 60 })), field(t('Last name'), h('input', { name: 'lastName', maxlength: 60 })));
  if (group === 'staff') {
    f.append(field(t('Email'), h('input', { name: 'email', type: 'email', required: true })),
      field(t('Role'), h('select', { name: 'role' }, ['teacher', 'support', 'specialist', 'admin', 'it'].map((r) => h('option', { value: r }, ROLES()[r]))), itRoleHint()),
      h('label', { class: 'check', 'data-only': 'admin' }, h('input', { type: 'checkbox', name: 'itContact' }), ' ', t('Also gets problem reports and server alerts (IT team)')),
      h('label', { class: 'check', 'data-not': 'it' }, h('input', { type: 'checkbox', name: 'allClasses' }), ' ', t('Can see all classes')),
      h('label', { class: 'check', 'data-not': 'it' }, h('input', { type: 'checkbox', name: 'canMessageParents', checked: true }), ' ', t('Can message parents')),
      h('label', { class: 'check', 'data-not': 'it' }, h('input', { type: 'checkbox', name: 'isSafeguarding' }), ' ', t('Safeguarding lead (receives concerns)')),
      h('label', { class: 'check', 'data-not': 'it' }, h('input', { type: 'checkbox', name: 'isLibrarian' }), ' ', t('Librarian (runs the school library)')),
      h('div', { class: 'field', 'data-not': 'it' }, h('label', null, t('Classes')), classPicker(classes)), field(t('Language'), langSel));
    fitToRole(f);
  } else if (group === 'pupil') {
    f.append(field(t('Year group'), h('input', { name: 'yearGroup', maxlength: 20 })), h('div', { class: 'field' }, h('label', null, t('Classes')), classPicker(classes)));
  } else {
    const kids = (await get('/api/admin/users?role=pupil')).users;
    // 1.39.0: a parent may have no e-mail address – they get a sign-in name and a printed letter instead of an invitation
    f.append(field(t('Email'), h('input', { name: 'email', type: 'email' }), t('Leave empty if the parent has no email address. You then print a sign-in letter for them.')), field(t('Language'), langSel),
      h('div', { class: 'field' }, h('label', null, t('Children')), h('div', { class: 'row wrap scroll-box' }, kids.map((k) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', name: 'childIds', value: k.id }), ' ', k.avatar, ' ', k.firstName, ' ', k.lastName.slice(0, 1), '.')))));
  }
  f.append(group === 'staff' ? h('p', { class: 'small muted' }, t('They will get an email invitation in their language.')) : group === 'parent' ? h('p', { class: 'small muted' }, t('With an email address, they get an invitation in their language.')) : null, btn);
  const close = modal(group === 'staff' ? t('Add staff') : group === 'pupil' ? t('Add pupil') : t('Add parent'), f);
  f.addEventListener('submit', busy(btn, async () => {
    const d = formData(f);
    const body = { ...d, role: group === 'staff' ? d.role : group, classIds: pickedClasses(f), childIds: [...f.querySelectorAll('input[name=childIds]:checked')].map((x) => Number(x.value)) };
    const r = await post('/api/admin/users', body);
    close();
    if (r.letter) return openSignInLetter(r.letter); // 1.39.0: no e-mail address → straight to the letter to print (the list is reloaded when the admin comes back)
    if (r.secrets?.pictures) toast(t('Pupil added. Their pictures are {p}', { p: r.secrets.pictures.map((i) => PICS[i]).join(' ') }));
    else if (r.inviteLink) showLink(t('Account created'), t('Email is not set up, so no invitation was sent. Give this link to {name} (it works for 7 days):', { name: body.firstName }), r.inviteLink);
    else toast(r.emailed ? t('Added. An invitation email has been sent.') : t('Added.'));
    reload();
  }));
}

// Email: whether SMTP is set up, a test button, and what happened to recent emails.
function emailCard() {
  const box = h('div', { class: 'card stack' }, h('h2', null, '✉️ ', t('Email')), h('p', { class: 'muted' }, t('Loading…')));
  const STATUS = () => ({ sent: ['✅', t('Sent')], outbox: ['📁', t('Saved to the outbox folder (email not set up)')], failed: ['⚠️', t('Failed')], sending: ['⏳', t('Sending')] });
  const draw = async () => {
    const d = await get('/api/admin/email-log').catch(() => null);
    if (!d) return box.remove();
    const test = h('button', { class: 'btn ghost', type: 'button' }, '📨 ', t('Send a test email to me'));
    const result = h('div');
    test.addEventListener('click', busy(test, async () => {
      const r = await post('/api/admin/email-test');
      result.replaceChildren(r.ok
        ? h('p', { class: 'notice' }, r.result === 'sent' ? t('Sent to {to}. Check that it arrives (and is not in spam).', { to: r.to }) : t('Email is not set up, so the test email was saved in the outbox folder on the server instead.'))
        : h('p', { class: 'notice error' }, t('Sending failed: {error}', { error: r.error })));
      draw();
    }));
    const S = STATUS();
    box.replaceChildren(h('h2', null, '✉️ ', t('Email')),
      d.smtp ? h('p', null, '✅ ', t('Sending through {host}:{port} ({secure}) as {from}.', { host: d.smtp.host, port: d.smtp.port, secure: d.smtp.secure, from: d.smtp.from }))
        : h('p', { class: 'notice' }, t('Email is not set up yet. Invitations and password links are saved on the server instead, and you are shown the link to pass on. Add the SMTP settings to the server’s settings file to send real emails (see the configuration guide).')),
      h('div', null, test), result,
      d.recent.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, [t('When'), t('To'), t('Subject'), t('Result')].map((x) => h('th', null, x)))),
        h('tbody', null, d.recent.map((m) => h('tr', null, h('td', null, fmtTime(m.at)), h('td', null, m.to), h('td', null, m.subject),
          h('td', null, (S[m.status] || ['', m.status])[0], ' ', (S[m.status] || ['', m.status])[1], m.error ? h('div', { class: 'small danger-text' }, m.error) : null))))))
        : h('p', { class: 'small muted' }, t('No emails since the server last started.')));
  };
  draw();
  return box;
}

function showLink(title, text, link) {
  const input = h('input', { readonly: true, value: link, onfocus: (e) => e.target.select() });
  const copy = h('button', { class: 'btn primary', type: 'button' }, '📋 ', t('Copy link'));
  copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(link); toast(t('Copied.')); } catch { input.select(); } });
  modal(title, [h('p', null, text), input, h('div', { class: 'row end' }, copy), h('p', { class: 'small muted' }, t('Send it privately, for example by your school email. Anyone with the link can use it.'))]);
}

function editUser(u, classes, reload) {
  const f = h('form', { class: 'stack' });
  // Staff who are also parents at the school (1.7.0): link their own children, and they get a
  // "Parent view" button to switch between the two without signing out.
  let childIds = (u.children || []).map((c) => c.id);
  let childNames = new Map((u.children || []).map((c) => [c.id, c.name]));
  const chips = h('div', { class: 'row wrap small-gap' });
  const drawChips = () => chips.replaceChildren(...(childIds.length ? childIds.map((id) => h('span', { class: 'chip on' }, childNames.get(id) || '?', ' ',
    h('button', { class: 'linklike', type: 'button', 'aria-label': t('Remove'), onclick: () => { childIds = childIds.filter((x) => x !== id); drawChips(); } }, '✕'))) : [h('span', { class: 'small muted' }, '–')]));
  drawChips();
  const addChild = h('button', { class: 'btn small ghost', type: 'button' }, '＋ ', t('Add a child'));
  addChild.addEventListener('click', busy(addChild, async () => {
    const { users } = await get('/api/admin/users?role=pupil');
    const search = h('input', { type: 'search', placeholder: t('Search for a name'), 'aria-label': t('Search for a name') });
    const list = h('div', { class: 'share-list' }, users.filter((p) => p.status === 'active' && !childIds.includes(p.id)).map((p) => h('button', { class: 'linklike pick-row', type: 'button', onclick: () => { childIds.push(p.id); childNames.set(p.id, `${p.firstName} ${p.lastName}`.trim()); drawChips(); close(); } }, `${p.firstName} ${p.lastName}`)));
    search.addEventListener('input', () => { const q = search.value.toLowerCase(); [...list.children].forEach((b) => b.classList.toggle('hidden', !b.textContent.toLowerCase().includes(q))); });
    const close = modal(t('Add a child'), [search, list]);
  }));
  const ownChildren = h('div', { class: 'field' }, h('label', null, '👪 ', t('Own children at this school')),
    h('p', { class: 'small muted' }, t('If this member of staff is also a parent here, link their children. They then get a “Parent view” button and see exactly what other parents see, with the same choices to make – no second account needed.')),
    chips, addChild);
  const save = h('button', { class: 'btn primary', type: 'submit' }, t('Save'));
  f.append(field(t('First name'), h('input', { name: 'firstName', value: u.firstName, required: true })), field(t('Last name'), h('input', { name: 'lastName', value: u.lastName })));
  if (u.role !== 'pupil') f.append(field(t('Email'), h('input', { name: 'email', type: 'email', value: u.email || '' }), u.role === 'parent' ? t('Leave empty if the parent has no email address. You then print a sign-in letter for them.') : undefined));
  if (u.loginName) f.append(h('p', { class: 'small' }, t('Sign-in name:'), ' ', h('strong', { class: 'sign-in-name' }, u.loginName), u.email ? null : [' · ', t('No email address: this parent gets no emails. They see messages when they sign in.')])); // 1.39.0
  if (u.role === 'it') {
    // 1.30.0: an IT admin has no classes and none of the staff rights
    f.append(field(t('Role'), h('select', { name: 'role' }, ['it', 'teacher', 'support', 'specialist', 'admin'].map((r) => h('option', { value: r, selected: u.role === r }, ROLES()[r]))), itRoleHint()), ownChildren);
  }
  if (['admin', 'teacher', 'support', 'specialist'].includes(u.role)) {
    f.append(field(t('Role'), h('select', { name: 'role' }, ['teacher', 'support', 'specialist', 'admin', 'it'].map((r) => h('option', { value: r, selected: u.role === r }, ROLES()[r]))), itRoleHint()),
      h('label', { class: 'check', 'data-only': 'admin' }, h('input', { type: 'checkbox', name: 'itContact', checked: u.itContact }), ' ', t('Also gets problem reports and server alerts (IT team)')),
      h('label', { class: 'check', 'data-not': 'it' }, h('input', { type: 'checkbox', name: 'allClasses', checked: u.allClasses }), ' ', t('Can see all classes')),
      h('label', { class: 'check', 'data-not': 'it' }, h('input', { type: 'checkbox', name: 'canMessageParents', checked: u.canMessageParents }), ' ', t('Can message parents')),
      h('label', { class: 'check', 'data-not': 'it' }, h('input', { type: 'checkbox', name: 'isSafeguarding', checked: u.isSafeguarding }), ' ', t('Safeguarding lead (receives concerns)')),
      h('label', { class: 'check', 'data-not': 'it' }, h('input', { type: 'checkbox', name: 'isLibrarian', checked: u.isLibrarian }), ' ', t('Librarian (runs the school library)')),
      h('div', { class: 'field', 'data-not': 'it' }, h('label', null, t('Classes')), classPicker(classes, u.classIds)),
      ownChildren);
    fitToRole(f);
  }
  if (u.role === 'pupil') {
    f.append(field(t('Year group'), h('input', { name: 'yearGroup', value: u.yearGroup })), h('div', { class: 'field' }, h('label', null, t('Classes')), classPicker(classes, u.classIds)),
      h('div', { class: 'field' }, h('label', null, t('Parents')), u.parents.length ? u.parents.map((p) => {
        // Only parents with parental responsibility count for the parents' choices (1.2.0). 1.22.0: separated parents –
        // who gets the school's bills, and whether this parent's meetings are kept apart from the other parent's.
        const tick = (key, label, hint) => {
          const box = h('input', { type: 'checkbox', checked: p[key] });
          box.addEventListener('change', async () => { await api('PUT', `/api/admin/parent-links/${u.id}/${p.id}`, { [key]: box.checked }); toast(t('Saved.')); });
          return h('label', { class: 'check', title: hint || '' }, box, ' ', label);
        };
        return h('div', { class: 'parent-link' }, h('strong', null, p.name), p.email ? h('span', { class: 'small muted' }, ' · ', p.email) : null,
          h('div', { class: 'row wrap small' },
            tick('responsible', t('holds parental responsibility')),
            tick('bills', t('gets the school’s bills'), t('If you tick nobody, every parent with parental responsibility gets them.')),
            tick('apart', t('separated – keep meetings apart'), t('This parent books their own meetings with teachers. Neither parent sees or is told about the other’s bookings and summaries.'))));
      }) : h('p', { class: 'small muted' }, '–'),
        u.parents.length > 1 ? h('p', { class: 'small muted' }, t('Separated parents: each parent has their own account and sees only their own answers and messages. See the guide “Separated parents”.')) : null),
      h('button', { class: 'btn small ghost', type: 'button', onclick: () => pupilConsentModal(u.id) }, '🛡️ ', t('Parents’ choices')));
  }
  if (u.role === 'parent') f.append(h('p', { class: 'small' }, t('Children: {list}', { list: u.children.map((c) => c.name).join(', ') || '–' })));
  f.append(save);
  const actions = h('div', { class: 'row wrap' });
  const act = (label, fn, cls = 'ghost') => { const b = h('button', { class: 'btn small ' + cls, type: 'button' }, label); b.addEventListener('click', busy(b, fn)); actions.append(b); };
  const linkResult = (r) => {
    if (r.letter) { close(); return openSignInLetter(r.letter); } // 1.39.0
    if (r.emailed) toast(r.kind === 'reset' ? t('Password reset email sent.') : t('Invitation sent.'));
    else showLink(r.kind === 'reset' ? t('Password reset link') : t('Invitation link'), r.kind === 'reset'
      ? t('Email is not set up or this account has no address, so nothing was sent. Give this link to {name} (it works once, for 60 minutes):', { name: u.firstName })
      : t('Email is not set up or this account has no address, so nothing was sent. Give this link to {name} (it works for 7 days):', { name: u.firstName }), r.link);
  };
  // 1.39.0: an account without e-mail gets a printed letter for both: a first sign-in, and a forgotten password
  if (u.role === 'parent' && !u.email && ['invited', 'active', 'leaving'].includes(u.status)) act('✉️ ' + t('Sign-in letter'), async () => {
    if (u.status === 'invited' || await confirmBox(t('Make a letter with a code that lets {name} choose a new password? Their current password keeps working until they change it. A code from an earlier letter stops working.', { name: u.firstName }), { ok: t('Make the letter') })) linkResult(await post(`/api/admin/users/${u.id}/invite`));
  });
  else if (u.role !== 'pupil' && u.status === 'invited') act('✉️ ' + t('Send invitation again'), async () => linkResult(await post(`/api/admin/users/${u.id}/invite`)));
  if (u.role !== 'pupil' && u.email && ['active', 'leaving'].includes(u.status)) act('🔑 ' + t('Send password reset link'), async () => {
    if (await confirmBox(t('Send {name} an email with a link to choose a new password? Their current password keeps working until they change it.', { name: u.firstName }), { ok: t('Send') })) linkResult(await post(`/api/admin/users/${u.id}/invite`));
  });
  if (u.role !== 'pupil' && u.totpEnabled) act('🔐 ' + t('Reset two-step sign-in'), async () => { if (await confirmBox(t('They will need to set up two-step sign-in again.'))) { await post(`/api/admin/users/${u.id}/reset-2fa`); toast(t('Done.')); } });
  if (u.locked) act('🔓 ' + t('Unlock'), async () => { await post(`/api/admin/users/${u.id}/unlock`); toast(t('Unlocked.')); reload(); });
  if (u.paused) act('▶️ ' + t('Open the paused account again'), async () => { await post(`/api/cover/resume/${u.id}`); toast(t('Done.')); close(); reload(); }); // 1.24.0; 1.35.3: closes the card
  // 1.35.3: pause any account – signed out now, nothing deleted (see the content and safeguarding policy).
  else if (['active', 'leaving'].includes(u.status) && u.id !== state.me?.user?.id) act('⏸ ' + t('Pause this account'), async () => {
    if (await confirmBox(t('{name} is signed out now and cannot sign in until you open the account again. Nothing is deleted.', { name: u.firstName }), { ok: t('Pause this account') })) {
      await post(`/api/admin/users/${u.id}/pause`); toast(t('Account paused.')); close(); reload();
    }
  });
  if (u.role === 'pupil' && u.status === 'active') {
    act('⬇ ' + t('Download a copy (access request)'), async () => { location.href = `/api/admin/export/${u.id}`; });
    act('🐣 ' + t('Leaving: send Hatch pack'), async () => {
      if (!(await confirmBox(t('{name} will be signed out. Parents get a download link, and everything is deleted when it expires.', { name: u.firstName }), { ok: t('Start') }))) return;
      const r = await post(`/api/admin/users/${u.id}/leave`); toast(t('Hatch pack sent to {n} parent(s). Deletion on {date}.', { n: r.parents, date: fmtDate(r.expires) })); close(); reload();
    });
  }
  if (['admin', 'teacher', 'support', 'specialist'].includes(u.role) && u.status !== 'left') act('👋 ' + t('Has left the school'), async () => { if (await confirmBox(t('Their account will be closed now and deleted after the grace period.'))) { await post(`/api/admin/users/${u.id}/leave`); close(); reload(); } });
  act('🗑 ' + t('Delete now'), async () => {
    if (!(await confirmBox(t('Delete {name} and all their data now? This cannot be undone.', { name: u.firstName }), { danger: true, ok: t('Delete now') }))) return;
    await api('DELETE', `/api/admin/users/${u.id}`); close(); toast(t('Deleted.')); reload();
  }, 'danger');
  const close = modal(`${u.firstName} ${u.lastName}`, [f, h('hr'), actions]);
  f.addEventListener('submit', busy(save, async () => {
    const d = formData(f);
    if (d.email === '') delete d.email;
    if (d.role && u.role === 'pupil') delete d.role;
    const body = { ...d };
    if (f.querySelector('input[name=classIds]')) body.classIds = pickedClasses(f);
    if (['admin', 'teacher', 'support', 'specialist', 'it'].includes(u.role)) body.childIds = childIds;
    await api('PATCH', `/api/admin/users/${u.id}`, body);
    close(); toast(t('Saved.')); reload();
  }));
}

// ---- Classes -------------------------------------------------------------------
export async function classes(main) {
  main.append(h('h1', null, t('School admin')), adminNav('classes'));
  let list, staff;
  try { [{ classes: list }, { users: staff }] = await Promise.all([get('/api/admin/classes'), get('/api/admin/users?role=staff')]); } catch (e) { return needs2fa(main, e); }
  const reload = () => go('/admin/classes?t=' + Date.now());
  const add = h('button', { class: 'btn primary', type: 'button' }, '＋ ', t('New class'));
  add.addEventListener('click', () => {
    const f = h('form', { class: 'stack' }, field(t('Class name'), h('input', { name: 'name', required: true })), field(t('Year group'), h('input', { name: 'yearGroup' })),
      h('div', { class: 'field' }, h('label', null, t('Staff')), h('div', { class: 'row wrap' }, staff.map((s) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', name: 'staffIds', value: s.id }), ' ', s.firstName, ' ', s.lastName)))));
    const b = h('button', { class: 'btn primary', type: 'submit' }, t('Create'));
    f.append(b);
    const close = modal(t('New class'), f);
    f.addEventListener('submit', busy(b, async () => { const d = formData(f); await post('/api/admin/classes', { ...d, staffIds: [...f.querySelectorAll('input[name=staffIds]:checked')].map((x) => Number(x.value)) }); close(); reload(); }));
  });
  main.append(h('div', { class: 'row end wrap' }, h('a', { class: 'btn ghost', href: '#/admin/move-up' }, '⬆️ ', t('Move classes up for the new year')), h('a', { class: 'btn ghost', href: '#/cover' }, '🧑‍🏫 ', t('Class cover')), add), h('div', { class: 'list' }, list.map((c) => h('div', { class: 'list-item' + (c.archived ? ' muted' : '') },
    h('span', { class: 'avatar' }, '🪺'),
    h('div', { class: 'grow' }, h('strong', null, c.name), c.fromRoster ? ' ⇅' : '', h('div', { class: 'small muted' }, t('{n} pupils', { n: c.pupils }), ' · ', c.staff.map((s) => (s.cover ? `${s.name} (${t('cover')})` : s.name)).join(', ') || t('No staff'))),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost small', type: 'button', onclick: () => editClass(c, staff, reload) }, t('Edit')),
      h('a', { class: 'btn ghost small', href: `#/class/${c.id}` }, t('Open')))))));
}
function editClass(c, staff, reload) {
  const f = h('form', { class: 'stack' }, field(t('Class name'), h('input', { name: 'name', value: c.name, required: true })), field(t('Year group'), h('input', { name: 'yearGroup', value: c.yearGroup })),
    h('div', { class: 'field' }, h('label', null, t('Staff')), h('div', { class: 'row wrap' }, staff.map((s) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', name: 'staffIds', value: s.id, checked: c.staff.some((x) => x.id === s.id && !x.cover) }), ' ', s.firstName, ' ', s.lastName)))),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'archived', checked: c.archived }), ' ', t('Archived (hidden)')));
  const b = h('button', { class: 'btn primary', type: 'submit' }, t('Save'));
  const del = h('button', { class: 'btn ghost danger-text', type: 'button' }, t('Delete class'));
  del.addEventListener('click', busy(del, async () => { if (await confirmBox(t('Delete this class? It must have no pupils.'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/admin/classes/${c.id}`); close(); reload(); } }));
  f.append(h('div', { class: 'row between' }, del, b));
  const close = modal(c.name, f);
  f.addEventListener('submit', busy(b, async () => { const d = formData(f); await api('PATCH', `/api/admin/classes/${c.id}`, { ...d, staffIds: [...f.querySelectorAll('input[name=staffIds]:checked')].map((x) => Number(x.value)) }); close(); reload(); }));
}

// ---- Import and iSAMS ------------------------------------------------------------
export async function importPage(main) {
  main.append(h('h1', null, t('School admin')), adminNav('import'));
  let roster;
  try { roster = await get('/api/admin/roster'); } catch (e) { return needs2fa(main, e); }
  const preview = h('div', { class: 'stack' });
  const showPlan = (plan, applyBody) => {
    const c = plan.counts;
    const sect = (title, arr) => arr && arr.length ? h('details', null, h('summary', null, `${title} (${arr.length})`), h('p', { class: 'small' }, arr.join(', '))) : null;
    const apply = h('button', { class: 'btn primary', type: 'button' }, t('Apply these changes'));
    const invites = h('input', { type: 'checkbox', checked: true });
    apply.addEventListener('click', busy(apply, async () => {
      if (c.pupilsLeaving && !(await confirmBox(t('{n} pupils will start the leaving process (Hatch pack, then deletion). Continue?', { n: c.pupilsLeaving }), { danger: true, ok: t('Continue') }))) return;
      const r = await post('/api/admin/import/apply', { ...applyBody, sendInvites: invites.checked });
      toast(t('Done: {a} pupils added, {b} staff added, {c} parents added.', { a: r.result.pupilsAdded, b: r.result.staffAdded, c: r.result.parentsAdded }));
      go('/admin/import?t=' + Date.now());
    }));
    preview.replaceChildren(h('div', { class: 'card stack' }, h('h2', null, t('Preview – nothing has changed yet')),
      h('ul', null, h('li', null, t('Classes: {a} new, {b} changed', { a: c.classesAdded, b: c.classesChanged })), h('li', null, t('Pupils: {a} new, {b} changed, {c} leaving', { a: c.pupilsAdded, b: c.pupilsChanged, c: c.pupilsLeaving })),
        h('li', null, t('Staff: {a} new, {b} leaving', { a: c.staffAdded, b: c.staffLeaving })), h('li', null, t('Parents: {a} new', { a: c.parentsAdded }))),
      sect(t('New classes'), plan.classes.add), sect(t('New pupils'), plan.pupils.add), sect(t('Pupils leaving'), plan.pupils.leave), sect(t('New staff'), plan.staff.add), sect(t('Staff leaving'), plan.staff.leave), sect(t('New parents'), plan.parents.add),
      h('label', { class: 'check' }, invites, ' ', t('Email invitations to new staff and parents')), apply));
    preview.scrollIntoView({ behavior: 'smooth' });
  };

  // CSV
  const pupilsCsv = h('textarea', { rows: 5, placeholder: 'first_name,last_name,class,year_group,pupil_id,parent1_name,parent1_email,parent2_name,parent2_email,parent_lang' });
  const staffCsv = h('textarea', { rows: 4, placeholder: 'first_name,last_name,email,role,classes' });
  const loadFile = (ta) => h('input', { type: 'file', accept: '.csv,text/csv', 'aria-label': t('Choose a file'), onchange: async (e) => { ta.value = await e.target.files[0].text(); } });
  const csvBtn = h('button', { class: 'btn primary', type: 'button' }, t('Preview CSV import'));
  csvBtn.addEventListener('click', busy(csvBtn, async () => {
    const body = { kind: 'csv', pupilsCsv: pupilsCsv.value, staffCsv: staffCsv.value };
    const r = await post('/api/admin/import/preview', body);
    showPlan(r.plan, body);
  }));
  main.append(h('div', { class: 'card stack' }, h('h2', null, t('Import from CSV')),
    h('p', { class: 'small muted' }, t('Paste or choose CSV files exported from your school system. Excel files saved as CSV with ; or , both work. A CSV never marks anyone as leaving.')),
    field(t('Pupils (with parent emails)'), pupilsCsv), loadFile(pupilsCsv), field(t('Staff'), staffCsv), loadFile(staffCsv), csvBtn));

  // iSAMS / OneRoster
  const s = roster.source;
  const kind = h('select', null, [['none', t('Not connected')], ['isams', 'iSAMS (Batch API)'], ['oneroster', 'OneRoster 1.1']].map(([v, l]) => h('option', { value: v, selected: (s?.kind || 'none') === v }, l)));
  const url = h('input', { type: 'url', placeholder: 'https://yourschool.isams.cloud', value: s?.config?.url || '' });
  const apiKey = h('input', { value: s?.config?.apiKey || '', autocomplete: 'off' });
  const tokenUrl = h('input', { type: 'url', value: s?.config?.tokenUrl || '' });
  const clientId = h('input', { value: s?.config?.clientId || '', autocomplete: 'off' });
  const clientSecret = h('input', { value: s?.config?.clientSecret || '', autocomplete: 'off' });
  const classSource = h('select', null, [['forms', t('Forms (tutor groups)')], ['sets', t('Teaching sets')], ['both', t('Both')]].map(([v, l]) => h('option', { value: v, selected: (s?.mapping?.classSource || 'forms') === v }, l)));
  const years = h('input', { value: (s?.mapping?.yearGroups || []).join(', '), placeholder: '1, 2, 3' });
  const auto = h('input', { type: 'checkbox', checked: !!s?.autoSync });
  const isamsSecret = h('input', { value: s?.kind === 'isams' ? s?.config?.clientSecret || '' : '', autocomplete: 'off' });
  const isamsBox = h('div', { class: 'stack small-gap' }, field(t('iSAMS address'), url), field(t('Batch API key'), apiKey),
    field(t('Batch API key’s client secret'), isamsSecret, t('Since November 2026 iSAMS needs it: API Services Manager → Manage Batch API Keys shows the Client Secret of each key.')));
  const orBox = h('div', { class: 'stack small-gap' }, field(t('OneRoster base URL'), Object.assign(url.cloneNode(), { id: '' })), field(t('Token URL'), tokenUrl), field(t('Client ID'), clientId), field(t('Client secret'), clientSecret));
  const orUrl = orBox.querySelector('input'); orUrl.value = url.value;
  const showKind = () => { isamsBox.classList.toggle('hidden', kind.value !== 'isams'); orBox.classList.toggle('hidden', kind.value !== 'oneroster'); };
  kind.addEventListener('change', showKind); showKind();
  const saveBtn = h('button', { class: 'btn primary', type: 'button' }, t('Save connection'));
  saveBtn.addEventListener('click', busy(saveBtn, async () => {
    await api('PUT', '/api/admin/roster', {
      kind: kind.value, autoSync: auto.checked,
      config: kind.value === 'isams' ? { url: url.value, apiKey: apiKey.value, clientSecret: isamsSecret.value } : { url: orUrl.value, tokenUrl: tokenUrl.value, clientId: clientId.value, clientSecret: clientSecret.value },
      mapping: { classSource: classSource.value, yearGroups: years.value },
    });
    toast(t('Saved.')); go('/admin/import?t=' + Date.now());
  }));
  const prevBtn = h('button', { class: 'btn ghost', type: 'button' }, t('Preview sync now'));
  prevBtn.addEventListener('click', busy(prevBtn, async () => { const r = await post('/api/admin/import/preview', {}); showPlan(r.plan, {}); }));
  main.append(h('div', { class: 'card stack' }, h('h2', null, t('Connect iSAMS or OneRoster')),
    h('p', { class: 'small muted' }, t('Read-only and one-way: Dyson-Nestbox only reads names, classes and parent emails, and never writes back. In iSAMS, create a Batch API key with only: Current Pupils, Contacts (Filtered), Current Staff, Forms, Sets and Set Lists.')),
    field(t('Source'), kind), isamsBox, orBox, field(t('Make classes from'), classSource), field(t('Only these year groups (optional)'), years),
    h('label', { class: 'check' }, auto, ' ', t('Sync automatically every night (stops if more than a quarter of pupils would leave)')),
    s?.lastRun ? h('p', { class: 'small' }, t('Last sync: {when}', { when: fmtTime(s.lastRun) }), ' – ', s.lastResult?.error ? h('span', { class: 'danger-text' }, s.lastResult.error) : JSON.stringify(s.lastResult)) : null,
    h('div', { class: 'row' }, saveBtn, s ? prevBtn : null)));
  main.append(preview);
}

// ---- Settings ------------------------------------------------------------------
export async function settingsPage(main) {
  main.append(h('h1', null, t('School admin')), adminNav('settings'));
  let d;
  try { d = await get('/api/admin/settings'); } catch (e) { return needs2fa(main, e); }
  const s = d.settings;
  const f = h('form', { class: 'stack' });
  const inp = (name, attrs = {}) => h('input', { name, value: s[name] ?? '', ...attrs });
  const chk = (name, label) => h('label', { class: 'check' }, h('input', { type: 'checkbox', name, checked: !!s[name] }), ' ', label);
  const save = h('button', { class: 'btn primary big', type: 'submit' }, t('Save settings'));
  f.append(
    h('div', { class: 'card stack' }, h('h2', null, t('School')),
      field(t('School name'), inp('name', { required: true })), field(t('Run by (shown to families before they connect)'), inp('operator')),
      field(t('Privacy notice link'), inp('privacyUrl', { type: 'url' })), field(t('Contact email for data questions'), inp('contactEmail', { type: 'email' })),
      field(t('Default language'), h('select', { name: 'defaultLang' }, Object.entries(LANGS).map(([c, n]) => h('option', { value: c, selected: s.defaultLang === c }, n)))),
      // 1.38.0: which country's law, authority and emergency numbers the pages name
      field(t('Country'), h('select', { name: 'country' }, (d.countries || ['LU']).map((c) => h('option', { value: c, selected: s.country === c }, countryNames()[c] || c))),
        t('The privacy pages, the letter to parents and “Report a concern” name this country’s data protection law, its authority and its emergency numbers. Choose “Another country” if yours is not listed: no law or number is then named.')),
      // 1.44.0: the languages of the school's own content
      h('fieldset', { class: 'stack small-gap' }, h('legend', null, t('Languages of the school’s content')),
        h('p', { class: 'small muted' }, t('The languages teachers can write tasks, “I can” lines, spelling lists, reading passages and books in. The menus and buttons stay in English, French, German, Luxembourgish, Portuguese and Italian.')),
        h('div', { class: 'row wrap' }, Object.entries(d.contentLangChoices || {}).map(([c, n]) => h('label', { class: 'chip', lang: c },
          h('input', { type: 'checkbox', name: 'contentLangs', value: c, checked: (s.contentLangs || []).includes(c) || null }), ' ', n))),
        h('p', { class: 'small muted' }, t('Most devices cannot read Jola, Mandinka, Manjak, Pulaar, Serer, Soninke or Wolof aloud: record the words or the instructions yourself.'))),
      // 1.42.0: for schools where data is slow or dear
      chk('lowData', t('Low-data mode on every device, unless a person chooses otherwise')),
      h('p', { class: 'small muted' }, t('Pictures and videos then load only when they are tapped, photos are sent smaller, and pages refresh less often. Each person can change it for their own device under Settings.'))),
    h('div', { class: 'card stack' }, h('h2', null, t('End of year and deletion')),
      field(t('Last day of the school year'), inp('yearEnd', { type: 'date' }), t('On this day, Hatch packs are sent to parents.')),
      field(t('Days parents have to download'), inp('downloadDays', { type: 'number', min: 7, max: 90 })),
      field(t('Downloads allowed per link'), inp('maxDownloads', { type: 'number', min: 1, max: 50 })),
      chk('carryOver', t('Keep each pupil’s nest into the next school year (deleted only when they leave)')),
      chk('archiveCopy', t('Keep a school archive copy of each pack until the link expires')),
      field(t('Delete messages and announcements after (days)'), inp('messageRetentionDays', { type: 'number', min: 30, max: 730 })),
      field(t('Delete accounts of staff who left after (days)'), inp('staffGraceDays', { type: 'number', min: 0, max: 90 }))),
    h('div', { class: 'card stack' }, h('h2', null, t('Safety')),
      chk('approvalDefault', t('New classes: teachers approve work before families see it')),
      field(t('Sign pupils out after inactivity (minutes)'), inp('pupilIdleMinutes', { type: 'number', min: 5, max: 120 })),
      field(t('Screen-break reminder for pupils after (minutes, 0 = off)'), inp('breakMinutes', { type: 'number', min: 0, max: 90 }),
        h('span', null, t('Pupils see a calm “time for a screen break” message for one minute. Nothing is recorded.'), ' ', howLink('guides/admin.md#screen-break-reminder'))),
      field(t('Class QR codes only work on these networks (optional)'), inp('classCodeNetworks', { placeholder: '192.168.0.0/16, 10.0.0.0/8' }), t('Comma-separated IP ranges. Leave empty to allow anywhere.')),
      // 1.28.2: a photographed QR poster then works from anywhere – and shows pupils' first names to anyone who has it
      s.classCodeNetworks ? null : h('div', { class: 'notice small' }, '⚠️ ', t('Class QR codes now work anywhere. Anyone with a photo of a class QR code can see the pupils’ first names and try their pictures. We recommend limiting them to the school’s network.')),
      field(t('Allowed websites for task links (optional)'), inp('linkDomains', { placeholder: 'ndovu.org.uk, lod.lu' }))),
    h('div', { class: 'card stack' }, h('h2', null, t('Quiet hours for staff')),
      h('div', { class: 'row' }, field(t('From'), inp('quietStart', { type: 'time' })), field(t('Until'), inp('quietEnd', { type: 'time' }))), chk('quietWeekends', t('Also at weekends'))),
    h('div', { class: 'card stack' }, h('h2', null, t('Staff sign-in with Google or Microsoft')),
      field(t('Google Workspace domain'), inp('googleDomain', { placeholder: 'myschool.lu' })),
      field(t('Microsoft Entra tenant ID'), inp('microsoftTenant', { placeholder: '00000000-0000-0000-0000-000000000000' }), t('The server administrator must also add the app keys. See the documentation.'))),
    save);
  f.addEventListener('submit', busy(save, async () => {
    const v = formData(f);
    v.contentLangs = [...f.querySelectorAll('input[name=contentLangs]:checked')].map((x) => x.value); // 1.44.0
    if (!v.contentLangs.length) return toast(t('Choose at least one language for the school’s content.'), 'error');
    await api('PUT', '/api/admin/settings', v);
    await refreshMe().catch(() => {}); // 1.38.0: the country applies at once
    toast(t('Saved.'));
  }));
  main.append(twoStepCard(d.twoStep), staffSignInCard(d.staffSignIn), brandingCard(d), stylesCard(d), frontInfoCard(d.frontInfo), legalCard(d.legal), accessibilityCard(d.accessibility), f, emailCard());
}

// ---- Optional text on the front page (1.0.0) -------------------------------------------
// Plain text in up to four languages, shown on the sign-in page to everyone. Web addresses and
// email addresses become links; no other formatting, so nothing can be hidden in it.
function frontInfoCard(info = { enabled: false, title: {}, text: {} }) {
  const on = h('input', { type: 'checkbox', checked: info.enabled });
  let tab = LANGS[state.lang] ? state.lang : 'en'; // 1.30.0: Portuguese and Italian are interface languages only
  const titles = Object.fromEntries(Object.keys(LANGS).map((l) => [l, h('input', { maxlength: 120, lang: l, value: info.title?.[l] || '', placeholder: t('About this installation') })]));
  const texts = Object.fromEntries(Object.keys(LANGS).map((l) => [l, h('textarea', { rows: 6, maxlength: 3000, lang: l, value: info.text?.[l] || '' })]));
  const tabs = h('div', { class: 'row wrap' });
  const holder = h('div', { class: 'stack small-gap' });
  const preview = h('div', { class: 'front-info preview' });
  const paint = () => {
    tabs.replaceChildren(...Object.entries(LANGS).map(([l, n]) => h('button', { type: 'button', class: 'chip' + (l === tab ? ' on' : ''), onclick: () => { tab = l; paint(); } }, n, texts[l].value.trim() ? ' ✓' : '')));
    holder.replaceChildren(field(t('Heading'), titles[tab]), field(t('Text'), texts[tab]));
    preview.replaceChildren(h('h2', null, titles[tab].value || t('About this installation')), linkifiedText(texts[tab].value));
  };
  for (const l of Object.keys(LANGS)) { titles[l].addEventListener('input', paint); texts[l].addEventListener('input', () => { preview.replaceChildren(h('h2', null, titles[tab].value || t('About this installation')), linkifiedText(texts[tab].value)); }); }
  paint();
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  save.addEventListener('click', busy(save, async () => {
    const pick = (o) => Object.fromEntries(Object.entries(o).map(([l, x]) => [l, x.value]));
    await api('PUT', '/api/admin/settings', { frontInfo: { enabled: on.checked, title: pick(titles), text: pick(texts) } });
    await publicInfo(true).catch(() => {});
    toast(t('Saved.'));
  }));
  return h('div', { class: 'card stack' }, h('h2', null, t('Information on the front page')),
    h('p', { class: 'small muted' }, t('Optional. Tell families and staff more about this Dyson-Nestbox installation: who runs it, where it is hosted, who to contact, links to your own policies. Shown on the sign-in page in each person’s language (or the first language you filled in).'), ' ', howLink('guides/admin.md#information-on-the-front-page')),
    h('label', { class: 'check' }, on, ' ', t('Show this on the front page')),
    tabs, holder, h('p', { class: 'small muted' }, t('Plain text. Web and email addresses become links. Leave a blank line between paragraphs.')),
    h('details', null, h('summary', null, t('Preview')), preview), save);
}

// ---- Competence overview for school leaders (1.0.0) ------------------------------------
export async function competences(main) {
  main.append(h('h1', null, t('School admin')), adminNav('competences'));
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  let d;
  try { d = await get('/api/admin/competences' + (q.get('framework') ? `?framework=${encodeURIComponent(q.get('framework'))}` : '')); } catch (e) { return needs2fa(main, e); }
  const txt = (v) => (v && typeof v === 'object' ? v[state.lang] || v.en : v || '');
  const fw = h('select', { 'aria-label': t('Framework') }, d.frameworks.map((f) => h('option', { value: f.key, selected: f.key === d.framework }, txt(f.name))));
  fw.addEventListener('change', () => go(`/admin/competences?framework=${encodeURIComponent(fw.value)}`));
  const band = h('select', { 'aria-label': t('Cycle or level') }, h('option', { value: '' }, t('All')), [...new Set(d.rows.map((r) => r.band))].map((b) => h('option', { value: b }, txt(d.bands[b]) || b)));
  const classIds = d.classes.filter((c) => d.rows.some((r) => r.byClass[c.id])).map((c) => c.id);
  const table = h('div', { class: 'table-wrap' });
  const cell = (counts, pupils) => {
    if (!counts) return h('td', { class: 'muted center' }, '–');
    const n = counts.reduce((a, b) => a + b, 0);
    const pct = Math.round(((counts[2] + counts[3]) / n) * 100);
    const td = h('td', { class: 'heat center', title: `${t('Not yet')} ${counts[0]} · ${t('Working towards')} ${counts[1]} · ${t('Met')} ${counts[2]} · ${t('Exceeding')} ${counts[3]}` },
      h('strong', null, pct + ' %'), h('div', { class: 'small muted' }, t('{n} of {m} marked', { n, m: pupils })));
    td.style.setProperty('--heat', String(pct / 100));
    return td;
  };
  const paint = () => {
    const rows = d.rows.filter((r) => !band.value || r.band === band.value);
    table.replaceChildren(rows.length ? h('table', { class: 'table heat-table' },
      h('thead', null, h('tr', null, h('th', null, t('Standard')), classIds.map((id) => h('th', null, d.classes.find((c) => c.id === id).name)))),
      h('tbody', null, rows.map((r) => h('tr', null, h('td', null, h('strong', null, r.code), ' ', h('span', { class: 'small' }, txt(r.text)), h('div', { class: 'small muted' }, txt(d.strands[r.strand]) || '')),
        classIds.map((id) => cell(r.byClass[id], d.classes.find((c) => c.id === id).pupils)))))) : h('div', { class: 'empty' }, t('No marks for this framework yet.')));
  };
  band.addEventListener('change', paint);
  paint();
  main.append(h('div', { class: 'card stack' },
    h('p', { class: 'small muted' }, t('For each standard: the share of pupils whose latest mark is “Met” or “Exceeding”, per class. Counts only – no pupil names.'), ' ', howLink('guides/admin.md#competence-overview')),
    h('div', { class: 'row wrap' }, fw, band)), table);
}

// ---- Logo and colours ---------------------------------------------------------------
// The logo is redrawn as a PNG in the browser (at most 512 px), which removes any hidden
// data such as location, before it is uploaded. Colours are checked for readability.

/**
 * 1.28.0: styles. The school chooses which styles people may pick for themselves (Settings → Style), and the default
 * for staff and families and for pupils. Nothing chosen = Classic everywhere, as before.
 */
const SAMPLE = {
  classic: { top: ['var(--paper)', 'var(--ink)', '3px solid var(--wood)'], ground: '#F6F4F1', card: ['#FFF', '1px solid #E3DCD2', '8px'], btn: ['var(--wood)', '6px'] },
  calm: { top: ['#FAFAF9', '#1F2328', '0'], ground: '#FAFAF9', card: ['#FFF', '1px solid #E6E8EB', '5px'], btn: ['var(--wood)', '5px'] },
  compact: { top: ['var(--wood)', 'var(--on-wood)', '0'], ground: '#F3F4F6', card: ['#FFF', '1px solid #D1D5DB', '3px'], btn: ['var(--wood)', '3px'] },
  playful: { top: ['#FFF', '#3B2414', '3px solid var(--wood)'], ground: '#FFF4DE', card: ['#FFF', '3px solid #E7D6B5', '14px'], btn: ['var(--wood)', '999px'] },
  notebook: { top: ['#FFFDF8', '#26221D', '0'], ground: '#FBF8F1', card: ['#FFFDF8', '1px solid #26221D', '2px'], btn: ['#26221D', '2px'] },
  clear: { top: ['#000', '#FFF', '0'], ground: '#FFF', card: ['#FFF', '2px solid #000', '6px'], btn: ['#000', '6px'] },
  night: { top: ['#1C1713', '#F1E9DF', '0'], ground: '#15110E', card: ['#1C1713', '1px solid #3A3028', '8px'], btn: ['#9A5A2C', '6px'] },
};
function styleSample(id) {
  const v = SAMPLE[id];
  const top = h('div', { class: 'ss-top' }, 'Dyson-Nestbox'), body = h('div', { class: 'ss-body' }), card = h('div', { class: 'ss-card' }), btn = h('div', { class: 'ss-btn' });
  body.append(card, btn);
  const box = h('div', { class: 'style-sample', 'aria-hidden': 'true' }, top, body);
  top.style.background = v.top[0]; top.style.color = v.top[1]; top.style.borderTop = v.top[2];
  body.style.background = v.ground;
  card.style.background = v.card[0]; card.style.border = v.card[1]; card.style.borderRadius = v.card[2];
  btn.style.background = v.btn[0]; btn.style.borderRadius = v.btn[1];
  return box;
}
function stylesCard(d) {
  const cur = cleanStyles(d.styles);
  const offer = new Set(cur.offer);
  const adultsSel = h('select'), pupilsSel = h('select');
  const sideNote = (s) => (!s.pupils ? t('Staff and families only') : !s.adults ? t('Pupils only') : t('Everyone'));
  const fill = () => {
    for (const [sel, side, val] of [[adultsSel, 'adults', adultsSel.value || cur.adults], [pupilsSel, 'pupils', pupilsSel.value || cur.pupils]]) {
      const ids = ['classic', ...[...offer]].filter((id) => STYLES.find((s) => s.id === id)?.[side]);
      sel.replaceChildren(...ids.map((id) => h('option', { value: id, selected: id === val }, styleName(id))));
      if (!ids.includes(val)) sel.value = 'classic';
    }
  };
  const cards = STYLES.map((s) => {
    const box = h('input', { type: 'checkbox', checked: s.id === 'classic' || offer.has(s.id), disabled: s.id === 'classic' });
    const tryBtn = h('button', { class: 'btn ghost small', type: 'button' }, t('Try it here'));
    tryBtn.addEventListener('click', () => { setPreviewStyle(s.id); toast(t('Showing {name} on this page only. Leave the page or press Stop trying to go back.', { name: styleName(s.id) })); stop.hidden = false; });
    const card = h('div', { class: 'style-card' + (box.checked ? ' on' : '') }, styleSample(s.id),
      h('label', { class: 'check' }, box, h('strong', null, styleName(s.id))),
      h('span', { class: 'small muted' }, styleAbout(s.id), ' · ', sideNote(s)), h('div', null, tryBtn));
    box.addEventListener('change', () => { if (box.checked) offer.add(s.id); else offer.delete(s.id); card.classList.toggle('on', box.checked); fill(); });
    return card;
  });
  const stop = h('button', { class: 'btn ghost', type: 'button', hidden: true, onclick: () => { setPreviewStyle(null); stop.hidden = true; } }, t('Stop trying'));
  window.addEventListener('hashchange', () => setPreviewStyle(null), { once: true });
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save styles'));
  save.addEventListener('click', busy(save, async () => {
    await api('PUT', '/api/admin/branding/styles', { offer: [...offer], adults: adultsSel.value, pupils: pupilsSel.value });
    setPreviewStyle(null);
    await refreshLook();
    render();
    toast(t('Saved.'));
  }));
  fill();
  return h('div', { class: 'card stack' }, h('h2', null, '🖌️ ', t('Styles')),
    h('p', { class: 'small muted' }, t('Styles change shapes, type and spacing; your colours stay the same. Tick the styles people may choose for themselves under Settings → Style, and choose the default. Classic is the look Dyson-Nestbox has always had.')),
    h('div', { class: 'style-grid' }, cards),
    h('div', { class: 'row wrap' }, field(t('Default for staff and families'), adultsSel), field(t('Default for pupils'), pupilsSel)),
    h('div', { class: 'row wrap' }, save, stop));
}

/** 1.28.2: the accessibility statement (Luxembourg law of 28 May 2019; required of State schools). */
function accessibilityCard(A = {}) {
  const v = { enabled: false, status: 'partial', prepared: '', reviewed: '', method: 'self', auditor: '', contact: '', issues: {}, ...A };
  const on = h('input', { type: 'checkbox', checked: !!v.enabled });
  const status = h('select', null, [['full', t('Fully compliant')], ['partial', t('Partially compliant')], ['none', t('Not compliant')]].map(([k, l]) => h('option', { value: k, selected: v.status === k }, l)));
  const prepared = h('input', { type: 'date', value: v.prepared }), reviewed = h('input', { type: 'date', value: v.reviewed });
  const method = h('select', null, [['self', t('A self-assessment by the school')], ['third', t('An assessment by a third party')]].map(([k, l]) => h('option', { value: k, selected: v.method === k }, l)));
  const auditor = h('input', { value: v.auditor, maxlength: 200 });
  const contact = h('input', { type: 'email', value: v.contact, maxlength: 200 });
  const texts = Object.fromEntries(Object.keys(LANGS).map((l) => [l, h('textarea', { rows: 6, maxlength: 4000, lang: l, value: v.issues?.[l] || '' })]));
  let tab = LANGS[state.lang] ? state.lang : 'en';
  const tabs = h('div', { class: 'row wrap' }), holder = h('div');
  const paint = () => {
    tabs.replaceChildren(...Object.entries(LANGS).map(([l, n]) => h('button', { type: 'button', class: 'chip' + (l === tab ? ' on' : ''), onclick: () => { tab = l; paint(); } }, n, texts[l].value.trim() ? ' ✓' : '')));
    holder.replaceChildren(field(t('Content that is not accessible, and any accessible alternative'), texts[tab]));
  };
  paint();
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save the accessibility statement'));
  save.addEventListener('click', busy(save, async () => {
    await api('PUT', '/api/admin/accessibility', { enabled: on.checked, status: status.value, prepared: prepared.value, reviewed: reviewed.value, method: method.value, auditor: auditor.value, contact: contact.value,
      issues: Object.fromEntries(Object.entries(texts).map(([l, x]) => [l, x.value])) });
    await publicInfo(true).catch(() => {});
    await refreshMe().catch(() => {});
    toast(t('Saved.'));
  }));
  return h('div', { class: 'card stack' }, h('h2', null, '♿ ', t('Accessibility statement')),
    h('p', { class: 'small muted' }, t('State schools in Luxembourg must publish an accessibility statement (law of 28 May 2019). Dyson-Nestbox writes the standard parts in every language; you give the status, how you checked, a contact, and the problems you found – in as many languages as you can.'), ' ',
      h('a', { href: 'https://accessibilite.public.lu/en/obligations.html', target: '_blank', rel: 'noopener noreferrer' }, 'accessibilite.public.lu'), ' · ', h('a', { href: '#/accessibility', target: '_blank', rel: 'noopener' }, t('See the statement'))),
    h('label', { class: 'check' }, on, ' ', t('Publish the accessibility statement (link at the bottom of every page)')),
    h('div', { class: 'row wrap' }, field(t('Compliance status'), status), field(t('Prepared on'), prepared), field(t('Last reviewed on'), reviewed)),
    h('div', { class: 'row wrap' }, field(t('Based on'), method), field(t('Who assessed it (third party)'), auditor)),
    field(t('Contact e-mail for accessibility problems'), contact), tabs, holder, h('div', null, save));
}

/** 1.28.2: two-step sign-in – who must use it, and who has not turned it on yet. */
// 1.30.0: staff sign in only with the school's Microsoft or Google account, or may also use a password.
function staffSignInCard(si) {
  if (!si) return null;
  const providers = [si.microsoft ? 'Microsoft' : null, si.google ? 'Google' : null].filter(Boolean).join(t(' or '));
  const mk = (val, label, hint) => h('label', { class: 'check' }, h('input', { type: 'radio', name: 'staff-sign-in', value: val, checked: si.mode === val, disabled: val === 'school' && !providers }), ' ', h('span', null, h('strong', null, label), h('br'), h('span', { class: 'small muted' }, hint)));
  const options = h('div', { class: 'stack small-gap' },
    mk('any', t('Staff may use the school’s account or an email and password'), t('As now.')),
    mk('school', providers ? t('Staff must use the school’s {providers} account', { providers }) : t('Staff must use the school’s Microsoft or Google account'),
      t('Staff, including IT admins, can no longer sign in with a password, and staff signed in with one are signed out once. Admins who use two-step sign-in keep their password as a way in, in case Microsoft or Google is down.')));
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  save.addEventListener('click', busy(save, async () => {
    const mode = options.querySelector('input:checked')?.value || 'any';
    if (mode === 'school' && si.mode !== 'school' && !(await confirmBox(t('Staff will sign in only with the school’s {providers} account, and {n} members of staff signed in with a password are signed out now. Go ahead?', { providers, n: si.passwordStaff }), { ok: t('Go ahead') }))) return;
    si = (await api('PUT', '/api/admin/staff-sign-in', { mode })).staffSignIn;
    toast(t('Saved.'));
  }));
  return h('div', { class: 'card stack' }, h('h2', null, '🏫 ', t('How staff sign in')),
    h('p', { class: 'small muted' }, t('Parents always sign in with their email and password, and pupils with their pictures or PIN. This only changes how staff sign in.')),
    providers ? null : h('p', { class: 'notice' }, t('To require the school’s account, first enter the school’s Google domain or Microsoft tenant below.') + (si.serverGoogle || si.serverMicrosoft ? '' : ' ' + t('Microsoft or Google sign-in also has to be set up on the server (OIDC settings – ask whoever runs it).'))),
    options, h('div', null, save));
}

function twoStepCard(ts = { mode: '', missing: [], on: 0, staff: 0 }) {
  const box = h('div', { class: 'stack small-gap' });
  const mk = (val, label) => { const r = h('input', { type: 'radio', name: 'two-step-mode', value: val, checked: (ts.mode || '') === val }); return h('label', { class: 'check' }, r, label); };
  const reasons = { admin: t('admin'), role: t('sensitive records'), school: t('school rule') };
  function status() {
    box.replaceChildren(h('p', null, t('{on} of {staff} staff use two-step sign-in.', { on: ts.on, staff: ts.staff })),
      ts.missing.length ? h('div', { class: 'notice' }, h('strong', null, t('Still to turn it on (they can only do that until they have):')),
        h('ul', null, ts.missing.map((x) => h('li', null, `${x.name} – ${reasons[x.reason] || ''}`)))) : h('p', null, '✅ ', t('Everyone who needs two-step sign-in uses it.')));
  }
  const options = h('div', { class: 'stack small-gap' },
    mk('', t('Admins and staff with sensitive access only (safeguarding leads, learning-plan leads, staff who see every class)')),
    mk('all_staff', t('All staff')));
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  save.addEventListener('click', busy(save, async () => {
    const mode = options.querySelector('input:checked')?.value || '';
    ts = (await api('PUT', '/api/admin/two-step', { mode })).twoStep;
    status();
    toast(t('Saved.'));
  }));
  status();
  return h('div', { class: 'card stack' }, h('h2', null, '🔐 ', t('Two-step sign-in')),
    h('p', { class: 'small muted' }, t('Admins, safeguarding leads, learning-plan leads and staff who see every class must always use two-step sign-in: until they turn it on, they can only set it up. You can ask every member of staff to use it too.')),
    options, h('div', null, save), box);
}

/**
 * 1.28.1: the legal notice ("mentions légales"). The server's LEGAL_* settings are the default; the school can give
 * its own host and/or its own publisher here.
 */
function legalCard(L) {
  const own = { ...(L?.own || {}) }, srv = L?.server || {};
  const inp = (key, label, attrs = {}) => { const i = h('input', { value: own[key] || '', maxlength: attrs.max || 200, type: attrs.type || 'text' }); i.addEventListener('input', () => { own[key] = i.value; }); return field(label, i, attrs.hint); };
  const serverLine = (...xs) => xs.filter(Boolean).join(' · ') || t('Not set on the server');
  const choice = (key, a, b) => {
    const wrap = h('div', { class: 'stack small-gap' });
    const mk = (val, label) => { const r = h('input', { type: 'radio', name: 'legal-' + key, checked: !!own[key] === val }); r.addEventListener('change', () => { own[key] = val; sync(); }); return h('label', { class: 'check' }, r, label); };
    wrap.append(mk(false, a), mk(true, b));
    return wrap;
  };
  const hostFields = h('div', { class: 'stack small-gap' }, inp('hostName', t('Host (company name)')), inp('hostAddress', t('Address'), { max: 300 }), inp('hostPhone', t('Phone'), { max: 60 }));
  const pubFields = h('div', { class: 'stack small-gap' }, inp('publisher', t('Publisher (the school, organisation or person)')), inp('address', t('Address'), { max: 300 }), inp('phone', t('Phone'), { max: 60 }),
    inp('director', t('Director of publication'), { hint: t('For a school or organisation: the person responsible, for example the head teacher.') }));
  const emailField = inp('email', t('Contact e-mail'), { type: 'email' });
  // 1.28.2: a school always names itself as publisher (publishing anonymously is only for private people).
  const pubWrap = h('div', { class: 'stack small-gap' }, pubFields, emailField);
  function sync() { hostFields.hidden = !own.ownHost; pubWrap.hidden = !own.ownPublisher; }
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Save the legal notice'));
  save.addEventListener('click', busy(save, async () => {
    await api('PUT', '/api/admin/legal', { ...own, anonymous: false });
    await publicInfo(true).catch(() => {});
    toast(t('Saved.'));
  }));
  sync();
  return h('div', { class: 'card stack' }, h('h2', null, '⚖️ ', t('Legal notice')),
    h('p', { class: 'small muted' }, t('A public website must say who publishes it and who hosts it. By default the details come from the server settings; give your own here if they are different for your school. The notice is shown at the Legal notice link at the bottom of every page.'), ' ',
      h('a', { href: '#/legal', target: '_blank', rel: 'noopener' }, t('See the notice'))),
    h('h3', null, t('Host')), choice('ownHost', t('As on the server: {details}', { details: serverLine(srv.hostName, srv.hostAddress, srv.hostPhone) }), t('Our own host')), hostFields,
    h('h3', null, t('Publisher')), choice('ownPublisher', t('As on the server: {details}', { details: srv.hostName && !srv.publisher ? t('published anonymously') : serverLine(srv.publisher, srv.address) }), t('Our own publisher')), pubWrap,
    h('div', null, save));
}

async function refreshLook() {
  await refreshMe().catch(() => {});
  await publicInfo(true).catch(() => {});
  applyTheme(state.me?.school?.theme || null);
}

function logoToPng(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? resolve(b) : reject(new ApiError(0, 'logo_bad_type'))), 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new ApiError(0, 'logo_bad_type')); };
    img.src = url;
  });
}

// Written out so the translation check can find these names.
function presetName(id) {
  return { nestbox: t('Dyson-Nestbox (default)'), ocean: t('Ocean'), forest: t('Forest'), plum: t('Plum'), slate: t('Slate'), berry: t('Berry') }[id] || id;
}

function brandingCard(d) {
  // Logo
  let logoUrl = d.logoUrl;
  const preview = h('div', { class: 'logo-preview' });
  const showLogo = () => preview.replaceChildren(logoUrl
    ? h('img', { src: logoUrl, alt: t('School logo') })
    : h('img', { src: '/icons/logo.svg', alt: '', width: 96, height: 96 }));
  showLogo();
  const fileIn = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', class: 'hidden' });
  const upBtn = h('button', { class: 'btn', type: 'button' }, '🖼️ ', t('Upload logo'));
  const rmBtn = h('button', { class: 'btn ghost', type: 'button' }, t('Remove logo'));
  rmBtn.classList.toggle('hidden', !logoUrl);
  upBtn.addEventListener('click', () => fileIn.click());
  fileIn.addEventListener('change', busy(upBtn, async () => {
    const file = fileIn.files[0];
    fileIn.value = '';
    if (!file) return;
    const png = await logoToPng(file);
    let res;
    try { res = await fetch('/api/admin/branding/logo', { method: 'POST', headers: { 'X-Nestbox': '1', 'Content-Type': 'application/octet-stream' }, body: png, credentials: 'same-origin' }); }
    catch { throw new ApiError(0, 'offline'); }
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, out.error || 'error');
    logoUrl = out.logoUrl;
    showLogo();
    rmBtn.classList.remove('hidden');
    await refreshLook();
    render();
    toast(t('Logo saved.'));
  }));
  rmBtn.addEventListener('click', busy(rmBtn, async () => {
    await api('DELETE', '/api/admin/branding/logo');
    logoUrl = null;
    showLogo();
    rmBtn.classList.add('hidden');
    await refreshLook();
    render();
    toast(t('Logo removed.'));
  }));

  // Colours
  let cur = { ...(d.theme || DEFAULT_THEME) };
  const inputs = {};
  const colourField = (key, label, hint) => {
    const inp = h('input', { type: 'color', value: cur[key].toLowerCase(), 'aria-label': label });
    inp.addEventListener('input', () => { cur[key] = normHex(inp.value); update(); });
    inputs[key] = inp;
    return field(label, inp, hint);
  };
  const presetBtns = PRESETS.map((p) => {
    const dots = h('span', { class: 'preset-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
    [p.primary, p.background, p.accent].forEach((c, i) => dots.children[i].style.setProperty('background', c));
    const b = h('button', { class: 'preset', type: 'button', 'aria-pressed': 'false' }, dots, presetName(p.id));
    b.addEventListener('click', () => {
      cur = { primary: p.primary, background: p.background, accent: p.accent };
      for (const k of Object.keys(inputs)) inputs[k].value = cur[k].toLowerCase();
      update();
    });
    b.dataset.preset = p.id;
    return b;
  });
  const pTop = h('div', { class: 'tp-top' }, '🐔 ', state.me?.school?.name || 'Dyson-Nestbox');
  const pBtn = h('span', { class: 'tp-btn' }, t('Save'));
  const pLink = h('span', { class: 'tp-link' }, t('What Dyson-Nestbox stores'));
  const pHl = h('span', { class: 'tp-hl' }, t('Demo – nothing you do here is saved.'));
  const pBody = h('div', { class: 'tp-body' }, pBtn, pLink, pHl);
  const previewBox = h('div', { class: 'theme-preview', 'aria-label': t('Preview') }, pTop, pBody);
  const msg = h('p', { class: 'small', role: 'status' });
  const saveBtn = h('button', { class: 'btn primary', type: 'button' }, t('Save colours'));
  const resetBtn = h('button', { class: 'btn ghost', type: 'button' }, t('Reset to default'));

  function update() {
    for (const b of presetBtns) {
      const p = PRESETS.find((x) => x.id === b.dataset.preset);
      const on = p.primary === cur.primary && p.background === cur.background && p.accent === cur.accent;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    const { theme, error } = checkTheme(cur);
    saveBtn.disabled = !!error;
    if (error) {
      msg.className = 'small danger-text';
      msg.textContent = errorText({ code: error });
      return;
    }
    msg.className = 'small muted';
    msg.textContent = t('Text colours are adjusted automatically so everything stays easy to read.');
    const v = themeVars(theme);
    const set = (el, props) => { for (const [k, val] of Object.entries(props)) el.style.setProperty(k, val); };
    set(pTop, { background: v['--wood'], color: v['--on-wood'] });
    set(pBody, { background: v['--cream'] });
    set(pBtn, { background: v['--wood'], color: v['--on-wood'] });
    set(pLink, { color: v['--wood-dark'], 'text-decoration': 'underline' });
    set(pHl, { background: v['--straw'], color: '#3B2414' });
    set(previewBox, { 'border-color': v['--line'] });
  }

  saveBtn.addEventListener('click', busy(saveBtn, async () => {
    await api('PUT', '/api/admin/branding/theme', { theme: cur });
    await refreshLook();
    render();
    toast(t('Saved.'));
  }));
  resetBtn.addEventListener('click', busy(resetBtn, async () => {
    await api('PUT', '/api/admin/branding/theme', { theme: null });
    await refreshLook();
    render();
    toast(t('Saved.'));
  }));
  update();

  return h('div', { class: 'card stack' }, h('h2', null, '🎨 ', t('Logo and colours')),
    h('div', { class: 'grid two' },
      h('div', { class: 'stack small-gap' }, h('h3', null, t('School logo')), preview,
        h('p', { class: 'small muted' }, t('Shown in the top bar and on the sign-in page. PNG, JPEG or WebP. A square or wide logo on a transparent background works best. It is visible to anyone, so do not use photos of children.')),
        h('div', { class: 'row wrap' }, upBtn, rmBtn, fileIn)),
      h('div', { class: 'stack small-gap' }, h('h3', null, t('Colour scheme')), h('div', { class: 'preset-row' }, presetBtns))),
    h('div', { class: 'colour-row' },
      colourField('primary', t('Main colour'), t('Top bar and buttons')),
      colourField('background', t('Background colour'), t('Must be light')),
      colourField('accent', t('Highlight colour'), t('Notices and banners'))),
    previewBox, msg, h('div', { class: 'row wrap' }, saveBtn, resetBtn));
}

// ---- Data and year end -------------------------------------------------------------
export async function dataPage(main) {
  main.append(h('h1', null, t('School admin')), adminNav('data'));
  let d;
  try { d = await get('/api/admin/data'); } catch (e) { return needs2fa(main, e); }
  const run = h('button', { class: 'btn danger', type: 'button' }, t('Run year end now'));
  run.addEventListener('click', () => {
    const inp = h('input', { placeholder: 'YEAR END', autocomplete: 'off' });
    const b = h('button', { class: 'btn danger', type: 'button' }, t('Run year end'));
    const close = modal(t('Run year end now?'), [h('p', null, d.carryOver ? t('Carry-over is on, so pupils keep their nests. Announcements will be cleared.') : t('Every pupil gets a Hatch pack and is signed out. Parents get a download link, and everything is deleted when it expires.')), field(t('Type YEAR END to confirm'), inp), b]);
    b.addEventListener('click', busy(b, async () => { const r = await post('/api/admin/year-end/run', { confirm: inp.value }); close(); toast(t('{n} Hatch packs created.', { n: r.packs })); go('/admin/data?t=' + Date.now()); }));
  });
  const bk = h('button', { class: 'btn ghost', type: 'button' }, t('Back up now'));
  bk.addEventListener('click', busy(bk, async () => { const r = await post('/api/admin/backup'); toast(t('Backup saved: {f}', { f: r.file })); }));
  main.append(
    h('div', { class: 'card stack' }, h('h2', null, '📤 ', t('Export assessment')), h('p', { class: 'small muted' }, t('Teachers’ marks against curriculum standards and practice results, for iSAMS or a spreadsheet. Choose classes, subjects, tasks and pupils.')), h('div', null, h('a', { class: 'btn', href: '#/export' }, t('Open the export')))),
    h('div', { class: 'card stack' }, h('h2', null, '🐣 ', t('Year end')),
      h('p', null, d.yearEnd ? t('The school year ends on {date}.', { date: fmtDate(d.yearEnd) }) : t('No year-end date set.'), ' ', h('a', { href: '#/admin/settings' }, t('Change'))),
      h('p', { class: 'small muted' }, t('On that day each pupil’s work is packed into a Hatch pack. Parents get a private link for {n} days. Then everything is deleted automatically.', { n: d.downloadDays })),
      d.yearState !== 'open' ? h('p', { class: 'notice' }, t('Hatch packs have been sent for this year. Set next year’s date to start again.')) : null, run),
    d.leaving.length ? h('div', { class: 'card stack' }, h('h2', null, t('Pupils leaving')), h('ul', null, d.leaving.map((p) => h('li', null, p.avatar, ' ', p.name, ' – ', t('deleted on {date}', { date: fmtDate(p.deleteAfter) }))))) : null,
    d.packs.length ? h('div', { class: 'card stack' }, h('h2', null, t('Hatch pack links')), h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', null, h('tr', null, h('th', null, t('Pupil')), h('th', null, t('Parent')), h('th', null, t('Expires')), h('th', null, t('Downloads')), h('th'))),
      h('tbody', null, d.packs.map((k) => h('tr', null, h('td', null, k.label), h('td', null, k.parent || t('School copy')), h('td', null, fmtDate(k.expiresAt)), h('td', null, `${k.downloads} / ${k.maxDownloads}`),
        h('td', null, !k.parent ? h('a', { href: `/api/admin/packs/${k.id}/download` }, t('Download')) : null))))))) : null,
    h('div', { class: 'card stack' }, h('h2', null, t('Deletion log')), h('p', { class: 'small muted' }, t('Counts only, never names.')),
      d.deletions.length ? h('ul', null, d.deletions.map((x) => h('li', null, fmtTime(x.created_at), ' – ', x.summary))) : h('p', { class: 'muted' }, t('Nothing deleted yet.'))),
    h('div', { class: 'card stack' }, h('h2', null, t('Backups')),
      h('p', { class: 'small muted' }, t('An encrypted database backup is made every night and kept for {n} days. Copy backups to a second place, and back up the files folder too (see the documentation).', { n: d.backupDays })),
      d.backups.length ? h('ul', null, d.backups.map((b) => h('li', null, b.name, ' (', fmtBytes(b.size), ')'))) : null, d.manageBackups ? bk : null));
}

export async function audit(main) {
  main.append(h('h1', null, t('School admin')), adminNav('audit'));
  let d;
  try { d = await get('/api/admin/audit'); } catch (e) { return needs2fa(main, e); }
  main.append(h('p', { class: 'small muted' }, t('Who did what, kept for 12 months.')), h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('thead', null, h('tr', null, h('th', null, t('When')), h('th', null, t('Who')), h('th', null, t('What')), h('th', null, t('Item')))),
    h('tbody', null, d.entries.map((e) => h('tr', null, h('td', null, fmtTime(e.at)), h('td', null, e.actor), h('td', null, e.action.replace(/_/g, ' ')), h('td', { class: 'small' }, e.target)))))));
}

// ---- Platform owner (online multi-school version) ----------------------------------
export async function platform(main) {
  main.append(h('h1', null, t('Schools on this server')));
  let d;
  try { d = await get('/api/platform/schools'); } catch (e) { return needs2fa(main, e); }
  const add = h('button', { class: 'btn primary', type: 'button' }, '＋ ', t('Add a school'));
  add.addEventListener('click', () => {
    const f = h('form', { class: 'stack' }, field(t('School name'), h('input', { name: 'name', required: true })), field(t('Run by'), h('input', { name: 'operator' })),
      field(t('Admin first name'), h('input', { name: 'adminFirstName', required: true })), field(t('Admin last name'), h('input', { name: 'adminLastName' })),
      field(t('Admin email'), h('input', { name: 'adminEmail', type: 'email', required: true })),
      field(t('Language'), h('select', { name: 'lang' }, Object.entries(UI_LANGS).map(([c, n]) => h('option', { value: c }, n)))));
    const b = h('button', { class: 'btn primary', type: 'submit' }, t('Create school and invite admin'));
    f.append(h('p', { class: 'small muted' }, t('Remember: hosting a school makes you its data processor. Sign a GDPR Article 28 agreement first (template in the documentation).')), b);
    const close = modal(t('Add a school'), f);
    f.addEventListener('submit', busy(b, async () => { await post('/api/platform/schools', formData(f)); close(); go('/platform?t=' + Date.now()); }));
  });
  main.append(h('div', { class: 'row end' }, add), h('div', { class: 'list' }, d.schools.map((s) => h('div', { class: 'list-item' },
    h('span', { class: 'avatar' }, '🏫'), h('div', { class: 'grow' }, h('strong', null, s.name), h('div', { class: 'small muted' }, s.slug, ' · ', t('{p} pupils, {s} staff, {b}', { p: s.pupils, s: s.staff, b: fmtBytes(s.storageBytes) }))),
    h('button', { class: 'btn ghost small danger-text', type: 'button', onclick: () => {
      const inp = h('input', { placeholder: s.name });
      const b = h('button', { class: 'btn danger', type: 'button' }, t('Delete school and all its data'));
      const close = modal(t('Delete {name}?', { name: s.name }), [h('p', null, t('Everything for this school is deleted now, including files. Type the school name to confirm.')), inp, b]);
      b.addEventListener('click', busy(b, async () => { await api('DELETE', `/api/platform/schools/${s.id}`, { confirmName: inp.value }); close(); go('/platform?t=' + Date.now()); }));
    } }, '🗑')))));
}

// ---- Features (1.16.2): switch whole parts of Dyson-Nestbox on and off for this school ------------------
const FEATURE_TEXT = () => ({
  news: ['📰 ' + t('News and class story'), t('Announcements and the class story for families.')],
  messages: ['💬 ' + t('Messages'), t('Families and staff write to each other.')],
  calendar: ['📅 ' + t('Calendar events'), t('School and class events, replies and helpers’ sign-ups.')],
  meetings: ['🤝 ' + t('Parent meetings and parents’ evenings'), t('Families book times with teachers.')],
  video: ['📹 ' + t('Video calls for meetings'), t('Needs a STUN/TURN server on this installation as well.')],
  family_posts: ['🏠 ' + t('Learning from home'), t('Families add work their child did at home (teachers approve it first).')],
  family_comments: ['❤️ ' + t('Hearts and comments from families'), t('On their own child’s work and on the class story. Teachers approve comments first.')],
  web_push: ['🔔 ' + t('Notifications in the browser'), t('Empty pushes; the device then asks this server what is new.')],
  weekly_summary: ['📬 ' + t('Friday summary email'), t('A short weekly summary for families who chose it.')],
  live: ['📡 ' + t('Live lessons (home learning)'), t('Teach a class online, for example on a snow day or during a lockdown. Needs a TURN relay server on this installation as well, so pupils’ home internet addresses stay hidden.')],
  quizzes: ['❓ ' + t('Quizzes'), ''],
  spelling: ['🐝 ' + t('Weekly spelling'), ''],
  times: ['✖️ ' + t('Times tables'), ''],
  reading: ['📖 ' + t('Reading aloud'), t('Pupils record themselves reading; teachers listen and mark.')],
  home_reading: ['🏡 ' + t('Home reading'), t('A reading record for families ("we read together tonight"), class reading challenges and books each child might like.')],
  forms: ['📝 ' + t('Trip and activity forms'), t('Ask families about trips, activities and clubs: they answer on their child’s page; you see who has answered, remind the others and print the list.')],
  translate: ['🌐 ' + t('Translate messages'), t('A “Translate” button on messages, news and forms, using a translation engine your school runs itself (set up by your IT support).')],
  phonics: ['🔤 ' + t('Phonics'), t('Sounds and words in English, French, German and Luxembourgish: sound cards and a sound check in class, short games at home, results in the mark book.')],
  lending: ['🏫 ' + t('School library'), t('Lend the school’s printed books: a library desk with barcode scanning, reviews the librarian approves, and the books each child has and has read for families.')],
  books: ['📚 ' + t('Reading books'), t('A bookshelf for each class: books from the starter list, the school’s own books, and how far each pupil has read.')],
  vocab: ['🗣️ ' + t('Vocabulary'), ''],
  videos: ['🎬 ' + t('Videos'), t('Teacher-chosen videos for pupils.')],
  video_links: ['▶️ ' + t('YouTube and Vimeo links in Videos'), t('Off: your school’s own video files only. Pressing play on a YouTube or Vimeo video connects the child’s device to that site, which may store data there and show adverts; for the youngest classes, files are the safer choice.')],
  practice: ['🎮 ' + t('Practice apps'), t('All practice apps. Single apps can be switched off below.')],
  class_wall: ['🧱 ' + t('Class wall'), t('Work the teacher puts up for the whole class.')],
  group_work: ['👥 ' + t('Working together on one tablet'), ''],
  library: ['📚 ' + t('Shared task library'), ''],
  journal: ['📖 ' + t('Printable journal'), ''],
  toolkit: ['🧰 ' + t('Classroom toolkit'), t('Timer, noise meter, name picker, groups, maths and data tools.')],
  capture: ['📷 ' + t('Photos and recordings from the phone apps'), t('“Capture now, add later” in the Android and iPhone apps.')],
  clubs: ['⚽ ' + t('Clubs'), t('Clubs with places, a waiting list and a register for each session. Families ask for a place; the first child waiting gets one when it comes free. No payments.')],
  plans: ['🧩 ' + t('Learning plans'), t('Individual plans for children who need extra support. Encrypted, seen only by the child’s staff, plan leads and admins, shared with the family only on purpose.')],
  praise: ['⭐ ' + t('Praise'), t('Staff praise children in the school’s own words. Children see their own; families see what is shared. No points totals or league tables.')],
  seating: ['🪑 ' + t('Seating plans'), t('Seating plans for each class, to print or to praise from.')],
  offline_reading: ['📴 ' + t('Reading without a connection'), t('Parents and staff may keep the pages they open on their own device, and readers may keep books from public collections, to read them without a connection. Each person switches it on themselves; pages are removed at sign-out.')],
  qr: ['🔳 ' + t('QR codes'), t('Staff make QR codes for links, Wi-Fi, contacts and e-mail, many at once from a list, and print them on sticker sheets. Made on the device: nothing is sent anywhere.')],
  risks: ['⚠️ ' + t('Risk assessments'), t('Staff write risk assessments for equipment and activities; they go through your approval chain, and everyone reads the approved ones.')],
  training: ['🎓 ' + t('Training and policies'), t('Which staff have read which policy and done which training, when it runs out, and weekly reminders.')],
  rooms: ['🚪 ' + t('Rooms and equipment'), t('Staff book rooms and equipment (with photos, repeats, approvals and limits). Room managers see a usage map of the busiest times. Children and families never see it.')],
  yearbook: ['📚 ' + t('School yearbook'), t('Full-quality photos and videos for the yearbook, only for children whose families agreed. When this is off, families are not asked.')],
});
export async function featuresPage(main) {
  main.append(h('h1', null, t('School admin')), adminNav('features'));
  let d;
  try { d = await get('/api/admin/settings'); } catch (e) { return needs2fa(main, e); }
  const off = new Set(d.features.off);
  const text = FEATURE_TEXT();
  const boxes = new Map();
  const row = (key, label, note) => {
    const cb = h('input', { type: 'checkbox', checked: !off.has(key) ? true : null });
    boxes.set(key, cb);
    return h('label', { class: 'check feature-row' }, cb, ' ', h('span', null, h('strong', null, label), note ? h('span', { class: 'small muted block' }, note) : null));
  };
  const group = (title, keys) => h('div', { class: 'card stack small-gap' }, h('h2', null, title), keys.map((k) => row(k, ...(text[k] || [k, '']))));
  const byGroup = (g) => d.features.list.filter((f) => f.group === g).map((f) => f.key);
  const save = h('button', { class: 'btn primary big', type: 'button' }, t('Save'));
  save.addEventListener('click', busy(save, async () => {
    const featuresOff = [...boxes].filter(([, cb]) => !cb.checked).map(([k]) => k);
    await api('PUT', '/api/admin/settings', { featuresOff });
    await refreshMe().catch(() => {});
    toast(t('Saved.'));
    render();
  }));
  main.append(
    h('p', { class: 'muted' }, t('Untick what your school does not use. It disappears from menus and pages for everyone, and the server refuses it. Nothing is deleted: tick it again and everything is back.')),
    group(t('Families and communication'), byGroup('families')),
    group(t('Learning'), byGroup('learning')),
    d.features.apps.length ? h('div', { class: 'card stack small-gap' }, h('h2', null, t('Practice apps')), d.features.apps.map((a) => row(a.key, `${a.icon || '🎮'} ${typeof a.name === 'object' ? a.name[state.lang] || a.name.en : a.name}`, ''))) : null,
    group(t('Tools for staff'), byGroup('staff')),
    h('p', { class: 'small muted' }, t('Other switches are in School settings (approval, parents’ choices, sign-in) and Curriculum (frameworks).')),
    save);
}

// ---- Admin → Yearbook (1.18.1) ------------------------------------------------------------
// Every class, with the photos and videos its teachers chose "for the yearbook". The admin ticks the ones to use
// (the ticks are kept on the server, so this can be done over several days) and exports them as a ZIP: one class
// (the ZIP is named after it) or all ticked classes (a folder per class). Only children whose families agreed.
export async function yearbookAdmin(main) {
  main.append(h('h1', null, t('School admin')), adminNav('yearbook'));
  let d;
  try { d = await get('/api/admin/yearbook'); } catch (e) { return needs2fa(main, e); }
  const allFiles = (c) => c.items.filter((i) => i.allowed).flatMap((i) => i.files);
  const pickedIn = (c) => allFiles(c).filter((f) => f.picked);
  const total = h('strong');
  const exportAll = h('button', { class: 'btn primary', type: 'button' });
  const paintTotals = () => {
    const n = d.classes.reduce((s, c) => s + pickedIn(c).length, 0);
    const k = d.classes.filter((c) => pickedIn(c).length).length;
    total.textContent = t('{n} selected in {k} classes', { n, k });
    exportAll.replaceChildren('⬇️ ', t('Export everything selected ({n})', { n }));
    exportAll.disabled = !n;
  };
  const doExport = async (classIds, btn) => {
    const ok = await yearbookConfirm();
    if (!ok) return;
    btn.disabled = true;
    try { const r = await post('/api/yearbook/export', { classIds, picked: true, confirmed: true, neutralNames: ok.neutral }); location.href = r.url; toast(t('Your ZIP file is being prepared. Large ones can take a minute.')); }
    catch (e) { toast(errorText(e), 'error'); }
    finally { setTimeout(() => { btn.disabled = false; }, 3000); }
  };
  exportAll.addEventListener('click', () => doExport(d.classes.filter((c) => pickedIn(c).length).map((c) => c.id), exportAll));
  const setPicks = async (files, on) => {
    await api('PUT', '/api/yearbook/picks', { fileIds: files.map((f) => f.id), on });
    for (const f of files) f.picked = on;
  };
  const mb = (n) => `${Math.max(0.1, n / 1048576).toFixed(1)} MB`;

  const classBlock = (c) => {
    const body = h('div', { class: 'stack' });
    const count = h('span', { class: 'small muted' });
    const exp = h('button', { class: 'btn small primary', type: 'button' });
    const paint = () => {
      const chosen = allFiles(c).length, picked = pickedIn(c).length;
      count.textContent = chosen ? t('{n} chosen by teachers · {m} selected', { n: chosen, m: picked }) : t('Nothing chosen for the yearbook yet.');
      exp.replaceChildren('⬇️ ', t('Export {class} ({n})', { class: c.name, n: picked }));
      exp.disabled = !picked;
      paintTotals();
    };
    exp.addEventListener('click', () => doExport([c.id], exp));
    const tiles = c.items.flatMap((i) => i.files.map((f) => {
      const box = h('input', { type: 'checkbox', checked: !!f.picked, disabled: !i.allowed, 'aria-label': `${i.pupil} – ${i.title || fmtDate(i.at)}` });
      const tile = h('label', { class: 'yb-tile' + (f.picked ? ' on' : '') + (i.allowed ? '' : ' sample-row') },
        f.mime.startsWith('image/') ? h('img', { src: f.url, alt: '', loading: 'lazy' }) : h('video', { src: f.url, preload: 'metadata', muted: true, playsinline: true }),
        h('span', { class: 'yb-check' }, box),
        h('span', { class: 'yb-cap' }, h('strong', null, i.avatar, ' ', i.pupil), i.title ? h('span', null, i.title) : null,
          h('span', { class: 'small muted' }, f.mime.startsWith('video/') ? '🎬 ' : '📷 ', f.full ? t('Full quality') : t('Normal quality'), ` · ${mb(f.size)}`),
          i.allowed ? null : h('span', { class: 'small' }, '⚠️ ', t('The family has not (or no longer) agreed to the yearbook. This is not downloaded.'))));
      box.addEventListener('change', async () => {
        try { await setPicks([f], box.checked); tile.classList.toggle('on', box.checked); paint(); }
        catch (e) { box.checked = !box.checked; toast(errorText(e), 'error'); }
      });
      return tile;
    }));
    const all = h('button', { class: 'btn small', type: 'button' }, t('Select all'));
    const none = h('button', { class: 'btn small', type: 'button' }, t('Select none'));
    all.addEventListener('click', busy(all, async () => { await setPicks(allFiles(c), true); body.querySelectorAll('.yb-tile:not(.sample-row) input').forEach((x) => { x.checked = true; x.closest('.yb-tile').classList.add('on'); }); paint(); }));
    none.addEventListener('click', busy(none, async () => { await setPicks(allFiles(c), false); body.querySelectorAll('.yb-tile input').forEach((x) => { x.checked = false; x.closest('.yb-tile').classList.remove('on'); }); paint(); }));
    if (tiles.length) body.append(h('div', { class: 'row wrap' }, all, none, exp), h('div', { class: 'yb-grid' }, tiles));
    else body.append(h('p', { class: 'small muted' }, t('Teachers choose work with “📚 For the yearbook” on approved photos and videos.')));
    paint();
    return h('details', { class: 'card yb-class', open: tiles.length > 0 }, h('summary', null, h('span', { class: 'yb-folder' }, '📁 '), h('strong', null, c.name), ' ', count), body);
  };

  main.append(
    h('p', { class: 'small muted' }, t('Tick the photos and videos you want for the yearbook, then export one class or everything you ticked. Each class is a folder in the ZIP file, and every file name starts with the class name. Only children whose families agreed to the yearbook are included; your ticks are kept until you change them.')),
    h('div', { class: 'row between wrap card' }, total, exportAll),
    d.classes.length ? h('div', { class: 'stack' }, d.classes.map(classBlock)) : h('div', { class: 'empty' }, t('No classes yet.')));
  paintTotals();
}
