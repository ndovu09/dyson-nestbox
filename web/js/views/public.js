// Public screens: sign in, pupil class code and picture password, home code,
// email links, invitations, first-run setup, demo and "What Dyson-Nestbox stores".
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, state, go, toast, errorText, field, fieldError, passwordField, formData, busy, UI_LANGS, setLang, query, fmtDate } from '../core.js';
import { guideLink } from './guide.js';
import { rightsText } from '../country.js';
import { androidCard } from './android.js';
import { keptBooks } from '../kept.js';

export async function refreshMe() {
  const r = await get('/api/me');
  state.me = r.user ? r : null;
  if (state.me && state.me.user.lang !== state.lang) await setLang(state.me.user.lang);
  return state.me;
}

export async function publicInfo(fresh = false) {
  if (!state.publicInfo || fresh) state.publicInfo = await get('/api/public/school').catch(() => ({}));
  return state.publicInfo;
}

/** Plain text with paragraphs, where web and email addresses become links (no other markup). */
export function linkifiedText(text) {
  const paras = String(text || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return h('div', { class: 'stack small-gap' }, paras.map((p) => {
    const el = h('p', { class: 'pre' });
    const re = /(https:\/\/[^\s<>"]+[^\s<>".,;:!?)]|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;
    let last = 0, m;
    while ((m = re.exec(p))) {
      el.append(p.slice(last, m.index));
      const url = m[0].includes('@') && !m[0].startsWith('https://') ? 'mailto:' + m[0] : m[0];
      el.append(h('a', { href: url, rel: 'noopener noreferrer', target: url.startsWith('mailto:') ? null : '_blank' }, m[0]));
      last = m.index + m[0].length;
    }
    el.append(p.slice(last));
    return el;
  }));
}

/** The school's own text about this installation, in the reader's language if written. */
function frontInfo(fi) {
  if (!fi) return null;
  const lang = fi.text[state.lang] ? state.lang : Object.keys(fi.text)[0];
  return h('section', { class: 'card stack front-info', lang },
    h('h2', null, fi.title?.[lang] || fi.title?.[Object.keys(fi.title || {})[0]] || t('About this installation')),
    linkifiedText(fi.text[lang]));
}

function transparencyStrip(info) {
  return h('nav', { class: 'transparency', 'aria-label': t('Transparency') },
    h('a', { href: '/docs/', target: '_blank', rel: 'noopener' }, '📘 ', t('How Dyson-Nestbox works')),
    h('a', { href: '#/privacy' }, '🔍 ', t('What Dyson-Nestbox stores')),
    info.legal ? h('a', { href: '#/legal' }, '⚖️ ', t('Legal notice')) : null,
    info.school?.accessibility ? h('a', { href: '#/accessibility' }, '♿ ', t('Accessibility statement')) : null,
    info.sourceUrl ? h('a', { href: info.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, '🧩 ', t('Source code')) : null,
    h('a', { href: '/docs/CHANGELOG.md', target: '_blank', rel: 'noopener' }, '🏷 ', t('Version {v}', { v: info.version || '' })));
}

// 1.32.0: the project's OpenSSF results (1.35.0: and REUSE), when the server has PROJECT_BADGES=true. The server fetches them once a day
// (server/badges.js), so this page loads nothing from another website; the links open the full results there.
const BP_LEVEL = { in_progress: 'bp-progress', passing: 'bp-passing', silver: 'bp-silver', gold: 'bp-gold' };
function bestPracticesLevel(b) {
  if (b.level === 'passing') return t('passing');
  if (b.level === 'silver') return t('silver');
  if (b.level === 'gold') return t('gold');
  return t('in progress ({p} %)', { p: b.passing ?? 0 });
}
// 1.35.0: the OpenSSF Baseline level (1–3) and REUSE (FSFE: the copyright and licence of every file are recorded).
function baselineLevel(b) {
  return b.level >= 1 ? t('level {n}', { n: b.level }) : t('in progress ({p} %)', { p: b.next ?? 0 });
}
function securityChecksCard(badges) {
  if (!badges) return null;
  const pill = (href, name, value, cls) => h('a', { class: 'oss-badge', href, target: '_blank', rel: 'noopener noreferrer' },
    h('span', { class: 'oss-name' }, name), h('span', { class: 'oss-value ' + cls }, value));
  const bp = badges.bestPractices;
  const bl = badges.baseline;
  const sc = badges.scorecard;
  const re = badges.reuse;
  const ro = badges.roost; // 1.36.0: Dyson-Roost, the project's own check – shown apart and named as such
  const st = badges.site; // 1.37.0: this server's own Dyson-Roost level, when its admin switched that on
  const ROOST = { working: [t('working towards'), 'bp-progress'], bronze: [t('bronze'), 'bp-passing'], silver: [t('silver'), 'bp-silver'], gold: [t('gold'), 'bp-gold'], platinum: [t('platinum'), 'bp-gold'] };
  const score = sc ? Number(sc.score).toLocaleString(state.lang, { maximumFractionDigits: 1 }) : '';
  const scoreCls = !sc ? '' : sc.score >= 7 ? 'sc-good' : sc.score >= 4 ? 'sc-mid' : 'sc-low';
  const checked = [bp?.checked, sc?.checked, re?.checked, ro?.checked, st?.checked].filter(Boolean).sort().pop();
  const outside = bp || bl || sc || re;
  return h('section', { class: 'card stack security-checks', 'aria-labelledby': 'security-checks-title' },
    h('h2', { id: 'security-checks-title' }, '🛡️ ', t('Security checks')),
    outside ? h('p', null, t('Independent checks of how Dyson-Nestbox is built and looked after: by the Open Source Security Foundation (OpenSSF), and by REUSE (Free Software Foundation Europe) for the copyright and licence of every file.')) : null,
    h('div', { class: 'row wrap' },
      bp ? pill(bp.url, 'OpenSSF Best Practices', bestPracticesLevel(bp), BP_LEVEL[bp.level] || 'bp-progress') : null,
      bl ? pill(bl.url, 'OpenSSF Baseline', baselineLevel(bl), bl.level >= 1 ? 'bp-passing' : 'bp-progress') : null,
      sc ? pill(sc.url, 'OpenSSF Scorecard', `${score} / 10`, scoreCls) : null,
      re ? pill(re.url, 'REUSE', re.compliant ? t('compliant') : t('not yet compliant'), re.compliant ? 'bp-passing' : 'bp-progress') : null),
    // On a school's own server the result is about the project, not about that server: say so (everywhere but the project's own site).
    ro && ROOST[ro.tier] ? h('p', null, t('Dyson-Roost is the project’s own weekly check of the Dyson-Nestbox code and of the project’s website, dyson-nestbox.fr. The same people make both, so it is not an independent check.'), st || location.hostname === 'dyson-nestbox.fr' ? '' : ' ' + t('It does not test this school’s server.')) : null,
    st && ROOST[st.tier] ? h('p', null, t('This server is checked by Dyson-Roost too, from outside, every week: its HTTPS and security settings, its privacy and legal notices, and whether Dyson-Nestbox is up to date.')) : null,
    // 1.37.1: both Dyson-Roost results side by side: the project's (the code every school shares) and this server's own
    (ro && ROOST[ro.tier]) || (st && ROOST[st.tier]) ? h('div', { class: 'row wrap' },
      ro && ROOST[ro.tier] ? pill(ro.url, t('Dyson-Roost: the code'), `${ROOST[ro.tier][0]} · ${ro.score} / 100`, ROOST[ro.tier][1]) : null,
      st && ROOST[st.tier] ? pill(st.url, t('Dyson-Roost: this server'), ROOST[st.tier][0], ROOST[st.tier][1]) : null) : null,
    h('p', { class: 'muted small' }, checked ? t('Checked {date}', { date: fmtDate(checked) }) + (outside ? ' · ' : '') : '', outside ? t('The results open on the OpenSSF and REUSE websites.') : ''));
}

function langPicker() {
  return h('div', { class: 'lang-row', role: 'group', 'aria-label': t('Language') },
    Object.entries(UI_LANGS).map(([code, name]) => h('button', {
      class: 'chip' + (state.lang === code ? ' on' : ''), lang: code, type: 'button',
      onclick: async () => { await setLang(code); if (state.me) await api('PUT', '/api/me', { lang: code }).catch(() => {}); go(location.hash.slice(1) || '/'); },
    }, name)));
}

export async function landing(main) {
  const info = await publicInfo();
  const setup = await get('/api/setup').catch(() => ({}));
  if (setup.needsSetup) return go('/setup');
  const err = query().error;
  // 1.28.2: after "Sign in with Google/Microsoft", people who use two-step sign-in type their code here.
  const step = query().step;
  if (step) {
    const code = h('input', { name: 'totp', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9 ]*', maxlength: 7, required: true });
    const ok = h('button', { class: 'btn primary big', type: 'submit' }, t('Sign in'));
    const f = h('form', { class: 'card stack narrow' }, h('h1', null, '🔐 ', t('Two-step sign-in')),
      h('p', null, t('Type the 6-digit code from your authenticator app.')), field(t('6-digit code'), code), ok,
      h('a', { href: '#/login' }, t('Back')));
    f.addEventListener('submit', busy(ok, async () => { await post('/api/login/code', { step, totp: code.value }); await refreshMe(); go('/'); }));
    main.append(langPicker(), f);
    code.focus();
    return;
  }
  const form = h('form', { class: 'card stack', autocomplete: 'on' });
  // 1.39.0: a parent without e-mail types the sign-in name from their letter here, so this is no longer an e-mail-only field
  const email = h('input', { name: 'email', type: 'text', required: true, autocomplete: 'username', inputmode: 'email', autocapitalize: 'none', spellcheck: false, maxlength: 200 });
  const pw = h('input', { name: 'password', type: 'password', required: true, autocomplete: 'current-password' });
  const totp = h('input', { name: 'totp', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9 ]*', maxlength: 7 });
  const totpField = field(t('6-digit code'), totp);
  totpField.classList.add('hidden');
  const schoolSel = h('select', { name: 'school' });
  const schoolField = field(t('School'), schoolSel);
  schoolField.classList.add('hidden');
  const btn = h('button', { class: 'btn primary big', type: 'submit' }, t('Sign in'));
  form.append(h('h2', null, t('Staff and parents')), field(t('Email or sign-in name'), email), passwordField(t('Password'), pw), totpField, schoolField, btn,
    h('div', { class: 'row wrap between login-links' },
      h('button', { class: 'linklike', type: 'button', onclick: () => resetDialog(asEmail(email.value)) }, t('Forgot your password?')),
      h('button', { class: 'linklike', type: 'button', onclick: () => magicLinkDialog(asEmail(email.value)) }, t('Email me a sign-in link instead')),
      h('a', { href: '#/letter' }, t('I have a sign-in letter')))); // 1.39.0
  if (info.oidc?.google || info.oidc?.microsoft) {
    const slug = info.school?.slug ? `?school=${encodeURIComponent(info.school.slug)}` : '';
    // 1.30.0: at a school where staff must use the school's account, say so plainly
    if (info.staffSignIn === 'school') form.append(h('p', { class: 'notice small' }, '🏫 ', t('Staff: sign in with the school’s account below. Email and password are for parents.')));
    form.append(h('div', { class: 'or' }, t('or, for staff')),
      info.oidc.google ? h('a', { class: 'btn ghost big', href: `/auth/oidc/google/start${slug}` }, t('Sign in with Google')) : null,
      info.oidc.microsoft ? h('a', { class: 'btn ghost big', href: `/auth/oidc/microsoft/start${slug}` }, t('Sign in with Microsoft')) : null);
  }
  form.addEventListener('submit', busy(btn, async () => {
    const d = formData(form);
    try {
      await post('/api/login', { email: d.email, password: d.password, totp: d.totp || undefined, school: d.school || undefined });
      await refreshMe();
      go('/');
    } catch (e) {
      if (e.code === 'totp_required') { totpField.classList.remove('hidden'); totp.focus(); toast(errorText(e)); return; }
      if (e.code === 'choose_school') {
        schoolSel.replaceChildren(...e.data.schools.map((s) => h('option', { value: s.slug }, s.name)));
        schoolField.classList.remove('hidden'); toast(t('Choose your school.')); return;
      }
      throw e;
    }
  }));

  // 1.42.0: books kept on this device can be read without signing in and without a connection
  const keptLink = h('p', { class: 'center kept-link hidden' });
  keptBooks().then((list) => { if (list.length) { keptLink.append(h('a', { class: 'btn ghost', href: '#/kept-books' }, '📥 ', t('Books on this device'), ` (${list.length})`)); keptLink.classList.remove('hidden'); } });
  main.append(
    h('section', { class: 'hero' },
      info.school?.logoUrl
        ? h('img', { src: info.school.logoUrl, alt: info.school.name, class: 'hero-logo school-logo' })
        : h('img', { src: '/icons/logo.svg', alt: '', class: 'hero-logo', width: 120, height: 120 }),
      h('div', null, h('h1', null, info.school?.name || 'Dyson-Nestbox'),
        h('p', { class: 'lead' }, t('A safe, private place for pupils to share their learning with their teachers and families.')))),
    langPicker(),
    err ? h('div', { class: 'notice error' }, errorText({ code: err })) : null,
    keptLink,
    h('div', { class: 'grid two' },
      form,
      h('div', { class: 'stack' },
        h('div', { class: 'card stack pupil-card' },
          h('h2', null, '🐣 ', t('Pupils')),
          h('p', null, t('Scan your class QR code with the camera, then tap your name and your pictures.')),
          h('p', { class: 'muted' }, t('Your teacher has the class QR code.'))),
        h('div', { class: 'card stack' },
          h('h2', null, h('img', { src: '/guides/pip.svg', alt: '', class: 'pip-icon big', width: 44, height: 51 }), ' ', t('Watch Pip’s guide')),
          h('p', null, t('Pip the quail shows you how Dyson-Nestbox works and how it keeps children’s data safe – in English, French, German and Luxembourgish.')),
          h('div', { class: 'row wrap' }, guideLink('pupil'), guideLink('parent'))),
        androidCard(),
        info.demo ? h('div', { class: 'card stack' },
          h('h2', null, t('Try the demo')),
          h('p', null, t('See Dyson-Nestbox as a teacher, parent, pupil or admin. Nothing you do in the demo is saved.')),
          h('div', { class: 'row wrap' }, ['teacher', 'parent', 'pupil', 'admin'].map((role) => demoButton(role)))) : null,
        securityChecksCard(info.badges))),
    frontInfo(info.school?.frontInfo),
    transparencyStrip(info),
    info.school?.privacyUrl ? h('p', { class: 'center muted small' }, h('a', { href: info.school.privacyUrl, rel: 'noopener', target: '_blank' }, t('Privacy notice'))) : null);
}

const ROLE_LABEL = () => ({ teacher: t('Teacher'), parent: t('Parent'), pupil: t('Pupil'), admin: t('Admin ##role'), support: t('Support staff') });
function demoButton(role) {
  const b = h('button', { class: 'btn ghost', type: 'button' }, ROLE_LABEL()[role]);
  b.addEventListener('click', busy(b, async () => {
    await post('/api/demo/start', { role, lang: state.lang });
    await refreshMe();
    go('/');
  }));
  return b;
}

// 1.39.0: what was typed is passed on to the e-mail dialogs only when it is an address, not a sign-in name
const asEmail = (v) => (String(v || '').includes('@') ? v : '');
const noEmailNote = () => h('p', { class: 'small muted' }, t('No email address? Ask the school office for a new sign-in letter.'));

function magicLinkDialog(prefill) {
  import('../core.js').then(({ modal }) => {
    const email = h('input', { type: 'email', required: true, value: prefill || '', autocomplete: 'email' });
    const btn = h('button', { class: 'btn primary', type: 'submit' }, t('Send link'));
    const f = h('form', { class: 'stack' }, h('p', null, t('We will email you a link that signs you in. It works once, for 15 minutes.')), field(t('Email'), email), btn, noEmailNote());
    const close = modal(t('Sign in by email'), f);
    f.addEventListener('submit', busy(btn, async () => {
      await post('/api/magic-link', { email: email.value });
      close();
      toast(t('If that address has an account, a sign-in link is on its way.'));
    }));
  });
}

function resetDialog(prefill) {
  import('../core.js').then(({ modal }) => {
    const email = h('input', { type: 'email', required: true, value: prefill || '', autocomplete: 'email' });
    const btn = h('button', { class: 'btn primary', type: 'submit' }, t('Send reset link'));
    const f = h('form', { class: 'stack' }, h('p', null, t('We will email you a link to choose a new password. It works once, for 60 minutes.')), field(t('Email'), email), btn, noEmailNote());
    const close = modal(t('Reset your password'), f);
    f.addEventListener('submit', busy(btn, async () => {
      await post('/api/password-reset', { email: email.value });
      close();
      toast(t('If that address has an account, a reset link is on its way. Check your spam folder too.'));
    }));
  });
}

export async function resetPassword(main, { token }) {
  let info;
  try { info = await get(`/api/password-reset/${token}`); } catch (e) {
    return main.append(h('div', { class: 'card stack center narrow' }, h('h2', null, t('This link has expired or was already used.')), h('p', null, t('You can ask for a new one on the sign-in page.')), h('a', { class: 'btn primary', href: '#/' }, t('Back to sign in'))));
  }
  if (info.lang && info.lang !== state.lang) await setLang(info.lang);
  const pw = h('input', { type: 'password', minlength: 10, required: true, autocomplete: 'new-password' });
  const pw2 = h('input', { type: 'password', minlength: 10, required: true, autocomplete: 'new-password' });
  const btn = h('button', { class: 'btn primary big', type: 'submit' }, t('Save new password'));
  const f = h('form', { class: 'card stack narrow' },
    h('h1', null, t('Choose a new password')), info.email ? h('p', { class: 'muted' }, info.email) : signInName(info.loginName),
    passwordField(t('New password'), pw, t('At least 10 characters. A short sentence is easy to remember.')), passwordField(t('Type it again'), pw2), btn);
  f.addEventListener('submit', busy(btn, async () => {
    if (pw.value !== pw2.value) { fieldError(pw2, t('The two passwords are different.')); return; }
    const r = await post(`/api/password-reset/${token}`, { password: pw.value });
    toast(t('Your password has been changed.'));
    if (r.signIn) return go('/');
    await refreshMe();
    go('/');
  }));
  main.append(f);
}

/** 1.39.0: shown to a parent without e-mail while they choose their password: the name they will sign in with. */
function signInName(name) {
  return h('div', { class: 'notice stack' },
    h('p', null, t('Your sign-in name is:'), ' ', h('strong', { class: 'sign-in-name' }, name)),
    h('p', { class: 'small' }, t('You type it, with your password, each time you sign in. It is also on your letter.')));
}

/** 1.39.0: "I have a sign-in letter" – the code from the letter, typed by hand instead of scanning the QR code.
 *  The same code opens a new account (an invitation) or lets an existing one choose a new password. */
export async function letterCode(main) {
  const code = h('input', { name: 'code', required: true, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxlength: 24, placeholder: 'XXXX-XXXX-XXXX-XXXX', class: 'letter-code-input' });
  const btn = h('button', { class: 'btn primary big', type: 'submit' }, t('Continue'));
  const f = h('form', { class: 'card stack narrow' },
    h('h1', null, t('I have a sign-in letter')),
    h('p', null, t('Type the code from your letter. Capital or small letters and the dashes do not matter.')),
    field(t('Code from the letter'), code), btn,
    h('p', { class: 'small muted' }, t('No letter, or the code no longer works? Ask the school office for a new one.')),
    h('a', { href: '#/login' }, t('Back to sign in')));
  f.addEventListener('submit', busy(btn, async () => {
    const c = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (c.length !== 16) { fieldError(code, t('The code has 16 letters and numbers.')); return; }
    try { await get(`/api/invite/${c}`); return go(`/invite/${c}`); } catch (e) { if (e.code === 'too_many_attempts') throw e; }
    try { await get(`/api/password-reset/${c}`); return go(`/reset/${c}`); } catch (e) { if (e.code === 'too_many_attempts') throw e; }
    fieldError(code, t('That code is not right, or it has already been used. Check it, or ask the school office for a new letter.'));
  }));
  main.append(langPicker(), f);
  code.focus();
}

export async function magic(main, { token }) {
  main.append(h('div', { class: 'card center' }, h('p', null, t('Signing you in…'))));
  try {
    await post('/api/magic-link/redeem', { token });
    await refreshMe();
    go('/');
  } catch (e) {
    main.replaceChildren(h('div', { class: 'card stack center' }, h('h2', null, errorText(e)), h('a', { class: 'btn primary', href: '#/' }, t('Back to sign in'))));
  }
}

export async function invite(main, { token }) {
  let info;
  try { info = await get(`/api/invite/${token}`); } catch (e) {
    return main.append(h('div', { class: 'card stack center' }, h('h2', null, errorText(e)), h('a', { class: 'btn primary', href: '#/' }, t('Back to sign in'))));
  }
  if (info.lang && info.lang !== state.lang) await setLang(info.lang);
  // 1.30.0: staff of a school that uses Microsoft or Google sign-in start there – no password to choose
  if (info.schoolSignIn) {
    const slug = `?school=${encodeURIComponent(info.schoolSignIn.slug || '')}`;
    return main.append(h('div', { class: 'card stack narrow' },
      h('h1', null, t('Welcome, {name}!', { name: info.firstName })),
      h('p', null, t('You have been invited to Dyson-Nestbox at {school}.', { school: info.school })),
      h('p', null, t('Sign in with your school account ({email}). There is no separate password for Dyson-Nestbox.', { email: info.email })),
      info.schoolSignIn.microsoft ? h('a', { class: 'btn primary big', href: `/auth/oidc/microsoft/start${slug}` }, t('Sign in with Microsoft')) : null,
      info.schoolSignIn.google ? h('a', { class: 'btn primary big', href: `/auth/oidc/google/start${slug}` }, t('Sign in with Google')) : null,
      h('p', { class: 'small muted' }, h('a', { href: '#/privacy' }, t('What Dyson-Nestbox stores')))));
  }
  const pw = h('input', { type: 'password', name: 'password', minlength: 10, required: true, autocomplete: 'new-password' });
  const pw2 = h('input', { type: 'password', minlength: 10, required: true, autocomplete: 'new-password' });
  const lang = h('select', { name: 'lang' }, Object.entries(UI_LANGS).map(([c, n]) => h('option', { value: c, selected: c === state.lang }, n)));
  const btn = h('button', { class: 'btn primary big', type: 'submit' }, t('Create my account'));
  const f = h('form', { class: 'card stack narrow' },
    h('h1', null, t('Welcome, {name}!', { name: info.firstName })),
    h('p', null, t('You have been invited to Dyson-Nestbox at {school}.', { school: info.school })),
    info.email || !info.loginName ? h('p', { class: 'muted' }, info.email) : signInName(info.loginName),
    field(t('Language'), lang), passwordField(t('Choose a password'), pw, t('At least 10 characters. A short sentence is easy to remember.')), passwordField(t('Type it again'), pw2), btn,
    h('p', { class: 'small muted' }, h('a', { href: '#/privacy' }, t('What Dyson-Nestbox stores'))));
  f.addEventListener('submit', busy(btn, async () => {
    if (pw.value !== pw2.value) { fieldError(pw2, t('The two passwords are different.')); return; }
    await post(`/api/invite/${token}`, { password: pw.value, lang: lang.value });
    await setLang(lang.value);
    await refreshMe();
    go('/');
  }));
  main.append(f);
}

// 1.24.0: class QR posters let a class sign in with one scan. Asked here so a photo of a poster does not work from home.
function networkStep(net) {
  const nets = h('input', { name: 'classCodeNetworks', value: net?.range || '', placeholder: '192.168.1.0/24', disabled: true });
  const pick = (v) => { nets.disabled = v !== 'school'; nets.required = v === 'school'; };
  const radio = (v, label, hint, checked) => {
    const r = h('input', { type: 'radio', name: 'networkChoice', value: v, required: true, checked });
    r.addEventListener('change', () => pick(v));
    return h('label', { class: 'check' }, r, ' ', h('span', null, h('strong', null, label), h('br'), h('span', { class: 'small muted' }, hint)));
  };
  return h('fieldset', { class: 'stack small-gap' }, h('legend', null, '📶 ', t('Where may class QR codes be used?')),
    h('p', { class: 'small' }, t('A class QR poster signs a whole class in with one scan. If someone takes a photo of it, it would also work from home – unless you limit it to the school’s network.')),
    radio('school', t('Only on the school’s network (recommended)'), net ? t('This computer is on {ip}. If you are at school now, the suggested range is probably right; your IT support can tell you for sure.', { ip: net.ip }) : t('Ask your IT support for the school’s network ranges.'), false),
    nets,
    radio('anywhere', t('Anywhere – skip this for now'), t('You can set it later under Admin → Settings.'), false));
}

export async function setup(main) {
  const s = await get('/api/setup');
  if (!s.needsSetup) return go('/');
  const f = h('form', { class: 'card stack narrow' });
  const btn = h('button', { class: 'btn primary big', type: 'submit' }, t('Set up Dyson-Nestbox'));
  f.append(
    h('h1', null, '🐔 ', t('Welcome to Dyson-Nestbox')),
    h('p', null, t('Enter the setup code shown in the server log, then create the first account.')),
    field(t('Setup code'), h('input', { name: 'setupToken', required: true, autocomplete: 'off' })),
    s.multiSchool ? h('p', { class: 'notice' }, t('This server hosts several schools. You are creating the platform owner account.'))
      : field(t('School name'), h('input', { name: 'schoolName', required: true })),
    field(t('First name'), h('input', { name: 'firstName', required: true, autocomplete: 'given-name' })),
    field(t('Last name'), h('input', { name: 'lastName', autocomplete: 'family-name' })),
    field(t('Email'), h('input', { name: 'email', type: 'email', required: true, autocomplete: 'email' })),
    passwordField(t('Password'), h('input', { name: 'password', type: 'password', minlength: 10, required: true, autocomplete: 'new-password' }), t('At least 10 characters.')),
    field(t('Language'), h('select', { name: 'lang' }, Object.entries(UI_LANGS).map(([c, n]) => h('option', { value: c, selected: c === state.lang }, n)))),
    s.multiSchool ? null : networkStep(s.network),
    btn);
  f.addEventListener('submit', busy(btn, async () => {
    await post('/api/setup', formData(f));
    await refreshMe();
    toast(t('All set! Next, turn on two-step sign-in.'));
    go('/settings');
  }));
  main.append(f);
}

// ---- Pupil sign-in -----------------------------------------------------------
export function pictureGrid(pictures, onDone, { count = 3 } = {}) {
  const chosen = [];
  const dots = h('div', { class: 'pic-dots', 'aria-live': 'polite' });
  const paint = () => { dots.replaceChildren(...Array.from({ length: count }, (_, i) => h('span', { class: 'pic-dot' + (i < chosen.length ? ' on' : '') }, i < chosen.length ? pictures[chosen[i]] : ''))); };
  const grid = h('div', { class: 'pic-grid' }, pictures.map((p, i) => h('button', {
    class: 'pic', type: 'button', 'aria-label': p,
    onclick: () => { if (chosen.length >= count) return; chosen.push(i); paint(); if (chosen.length === count) onDone([...chosen], () => { chosen.length = 0; paint(); }); },
  }, p)));
  paint();
  return h('div', { class: 'pic-wrap' }, dots, grid,
    h('button', { class: 'btn ghost', type: 'button', onclick: () => { chosen.pop(); paint(); } }, '⌫ ' + t('Back')));
}
export function pinPad(onDone) {
  let pin = '';
  const show = h('div', { class: 'pin-show', 'aria-live': 'polite' });
  const paint = () => { show.textContent = '●'.repeat(pin.length) + '○'.repeat(4 - pin.length); };
  const press = (d) => { if (pin.length < 4) { pin += d; paint(); if (pin.length === 4) onDone(pin, () => { pin = ''; paint(); }); } };
  paint();
  return h('div', { class: 'pin-wrap' }, show, h('div', { class: 'pin-grid' },
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((d) => d ? h('button', { class: 'pin-key', type: 'button', onclick: () => (d === '⌫' ? (pin = pin.slice(0, -1), paint()) : press(d)) }, d) : h('span'))));
}

async function finishPupilLogin() {
  await refreshMe();
  go('/');
}

export async function classCode(main, { token }) {
  let info;
  try { info = await get(`/api/class-code/${token}`); } catch (e) {
    return main.append(h('div', { class: 'card stack center' }, h('h2', null, '🐣 ', errorText(e))));
  }
  const area = h('div', { class: 'stack' });
  const MAX = 4;
  let together = false;
  let picked = [];
  // One child, or several working together (each taps their own name, then their own pictures).
  const showNames = () => {
    const go2 = h('button', { class: 'btn primary big', type: 'button', disabled: picked.length < 2 }, t('Next'), ' →');
    go2.addEventListener('click', () => signInEach(0));
    area.replaceChildren(
      h('h1', { class: 'center' }, info.className),
      h('p', { class: 'center big-text' }, together ? t('Tap the names of everyone working together') : t('Tap your name')),
      h('div', { class: 'name-grid' }, info.pupils.map((p) => {
        const on = picked.some((x) => x.id === p.id);
        const b = h('button', { class: 'name-btn' + (on ? ' picked' : ''), type: 'button', 'aria-pressed': together ? String(on) : null },
          h('span', { class: 'avatar' }, p.avatar), h('span', null, p.name), on ? h('span', { class: 'badge' }, String(picked.findIndex((x) => x.id === p.id) + 1)) : null);
        b.addEventListener('click', () => {
          if (!together) { picked = [p]; signInEach(0); return; }
          if (on) picked = picked.filter((x) => x.id !== p.id);
          else if (picked.length < MAX) picked.push(p);
          else toast(t('Up to {n} pupils can work together.', { n: MAX }), 'error');
          showNames();
        });
        return b;
      })),
      together ? h('div', { class: 'row center wrap' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => { together = false; picked = []; showNames(); } }, t('Cancel')), go2)
        : h('div', { class: 'center' }, h('button', { class: 'btn ghost big together-btn', type: 'button', onclick: () => { together = true; picked = []; showNames(); } }, '👫 ', t('Working together?'))));
  };
  // Each child in turn taps their own pictures (or PIN). The first one signs in; the others join.
  const signInEach = (i) => {
    const p = picked[i];
    if (!p) return finishPupilLogin();
    const tryLogin = async (body, reset) => {
      try {
        if (i === 0) await post(`/api/class-code/${token}/login`, { pupilId: p.id, ...body });
        else await post(`/api/class-code/${token}/partner`, { pupilId: p.id, ...body });
        signInEach(i + 1);
      } catch (e) { toast(errorText(e), 'error'); reset(); }
    };
    if (info.mode === 'none') return tryLogin({}, () => {});
    area.replaceChildren(
      i === 0 ? h('button', { class: 'btn ghost', type: 'button', onclick: () => { picked = together ? picked : []; showNames(); } }, '← ', t('Not me'))
        : h('button', { class: 'btn ghost', type: 'button', onclick: () => signInEach(i + 1) }, t('Skip {name}', { name: p.name }), ' →'),
      picked.length > 1 ? h('p', { class: 'center muted' }, t('{n} of {m}', { n: i + 1, m: picked.length }), ' · ', picked.map((x, k) => h('span', { class: k < i ? 'done-name' : '' }, x.avatar, ' ', x.name, k < i ? ' ✓' : '', k < picked.length - 1 ? ', ' : ''))) : null,
      h('h1', { class: 'center' }, h('span', { class: 'avatar big' }, p.avatar), ' ', p.name),
      h('p', { class: 'center big-text' }, info.mode === 'pin' ? t('Type your 4 numbers') : t('Tap your 3 pictures')),
      info.mode === 'pin' ? pinPad((pin, reset) => tryLogin({ pin }, reset)) : pictureGrid(info.pictures, (pictures, reset) => tryLogin({ pictures }, reset)),
      state.me?.demo ? h('p', { class: 'notice center' }, t('Demo: the pictures are {a} {b} {c}', { a: info.pictures[0], b: info.pictures[1], c: info.pictures[2] })) : null);
  };
  showNames();
  main.append(area);
}

export async function homeCode(main, { code }) {
  let info;
  try { info = await get(`/api/home-code/${code}`); } catch (e) {
    return main.append(h('div', { class: 'card stack center' }, h('h2', null, '🐣 ', errorText(e))));
  }
  const tryLogin = async (body, reset) => {
    try { await post(`/api/home-code/${code}/login`, body); await finishPupilLogin(); } catch (e) { toast(errorText(e), 'error'); reset(); }
  };
  main.append(h('div', { class: 'stack' },
    h('h1', { class: 'center' }, h('span', { class: 'avatar big' }, info.avatar), ' ', t('Hello {name}!', { name: info.name })),
    h('p', { class: 'center big-text' }, info.mode === 'pin' ? t('Type your 4 numbers') : t('Tap your 3 pictures')),
    info.mode === 'pin' ? pinPad((pin, reset) => tryLogin({ pin }, reset)) : pictureGrid(info.pictures, (pictures, reset) => tryLogin({ pictures }, reset))));
}

// ---- Transparency page -------------------------------------------------------
const STORE_TEXT = () => ({
  pupil_name: t('Pupil name and class'), pupil_name_why: t('So teachers and families know whose work is whose.'),
  pupil_work: t('Pupil work'), pupil_work_why: t('This is the learning itself.'),
  feedback: t('Teacher feedback'), feedback_why: t('So pupils and families can see comments on the work.'),
  quiz_results: t('Quiz answers and scores'), quiz_why: t('So teachers can see what pupils have learned.'),
  spelling_results: t('Spelling practice and tests'), spelling_why: t('So pupils can practise their weekly words and teachers can see who needs help.'),
  practice_progress: t('Progress in practice apps'), practice_why: t('So pupils keep their levels and badges on any device, and teachers can follow progress.'),
  learning_goals: t('Curriculum standards marked by teachers'), goals_why: t('So teachers can follow each pupil’s progress against the curriculum and write reports.'),
  times_results: t('Times tables practice'), times_why: t('So pupils can see which facts they know and beat their own best, and teachers can see which tables need more work.'),
  pupil_sign_in: t('Pupil sign-in'), sign_in_why: t('So pupils can sign in without an email address.'),
  reading: t('Reading aloud recordings'), reading_why: t('So the teacher can listen to each pupil reading and follow their progress. A person listens; nothing is scored automatically.'),
  app_news: t('Notifications on a phone'), app_news_why: t('So the Android app can show “new things at your school” without any push service.'), app_news_kept: t('Until notifications are turned off, or 90 days unused'),
  web_push: t('Notifications in a browser'), web_push_why: t('So a browser or iPhone Home Screen app can show “new things at your school”. The push message itself is empty: the push service never sees names or content.'), web_push_kept: t('Until notifications are turned off or the browser stops accepting them'),
  consent: t('Parents’ choices'), consent_why: t('So the school can show which parent agreed to what, and when, and only does what families allowed.'),
  reading_settings: t('Reading and seeing settings'), reading_settings_why: t('So text size, font, contrast and read-aloud work the same on every tablet.'),
  kept_with_account: t('Deleted with the account'),
  parents: t('Parents and guardians'), parents_why: t('To show families their own child’s work and send updates.'),
  staff: t('Staff'), staff_why: t('To give staff access to their classes.'),
  messages: t('Messages and announcements'), messages_why: t('Communication between home and school.'),
  live_lessons: t('Home learning: live lessons'), live_why: t('So a class can be taught online, for example on a snow day, and the school knows who took part. The picture and sound go straight between the devices and are never recorded or stored.'), live_kept: t('Deleted 90 days after the lesson'),
  class_story: t('Class story'), class_story_why: t('So families can see class life. Only children whose families agreed can be shown; if a family changes its mind, the photos are hidden.'),
  family_comments: t('Family hearts and comments'), family_comments_why: t('So families can encourage their own child. A teacher reads each comment before the child sees it; other families never see it.'),
  calendar: t('Calendar'), calendar_why: t('So families know what is happening, can reply, help out and book parent meetings.'), calendar_kept: t('Deleted 60 days after the event (meetings: 30 days)'),
  comment_bank: t('Comment bank'), comment_bank_why: t('So teachers can use their own feedback comments again. Each teacher decides whether colleagues may use a comment too.'), comment_bank_kept: t('Deleted with the teacher’s account'),
  seen_by: t('“Seen by” on news'), seen_by_why: t('So teachers know how many families have read a news item. Teachers see only a number, never names.'),
  ideas: t('Ideas and feedback'), ideas_why: t('So the people who develop Dyson-Nestbox learn what to improve. Saved without a name; read by the developer, with an AI assistant (Claude, by Anthropic) that sorts the new messages once a week.'), ideas_kept: t('Deleted after 12 months'),
  problem_reports: t('Problem reports'), problem_reports_why: t('So the school can fix what goes wrong. Only the school’s IT team reads them (the admins, if there is no IT team); nothing is sent to anyone else.'), problem_reports_kept: t('Deleted 90 days after the problem is solved, and after 12 months at the latest'),
  vocab: t('Vocabulary practice'), vocab_why: t('So pupils can practise words with pictures and real voices, and teachers can see which words and skills need more work. Spoken answers are only kept until the teacher has listened, at the latest until the end of the year.'),
  home_reading: t('Home reading'), home_reading_why: t('So families can note reading at home, children see their progress and the teacher can encourage them.'), home_reading_kept: t('One year, and deleted when the pupil leaves.'),
  forms: t('Trip and activity forms'), forms_why: t('So the school knows which children may take part and what families answered.'), forms_kept: t('90 days after the day of the trip or activity.'),
  cover: t('Class cover'), cover_why: t('So a cover teacher can teach a class for a few days and loses access by itself afterwards.'), cover_kept: t('Until 90 days after the cover ended.'),
  clubs: t('Clubs'), clubs_why: t('So the school knows who goes to which club, who is waiting for a place, and who came each time.'), clubs_kept: t('Until a year after the club’s last day; deleted with the pupil.'),
  learning_plans: t('Learning plans'), learning_plans_why: t('So the staff who teach a child who needs extra support can plan and review it together, and share it with the family. Encrypted; every time staff open it is logged.'), learning_plans_kept: t('Until the pupil leaves (deleted with the pupil), or a member of staff deletes it.'),
  concerns: t('Safeguarding concerns'), concerns_why: t('So that a worry about a child reaches the school’s safeguarding leads at once. Encrypted; only they and the admins can open it, and every opening is logged.'), concerns_kept: t('90 days after it was dealt with (the school keeps its own child-protection record).'),
  praise: t('Praise'), praise_why: t('So children (and, if the teacher shares it, families) see what they did well. There are no totals or rankings.'), praise_kept: t('One year.'),
  seating: t('Seating plans'), seating_why: t('So teachers can plan where children sit.'), seating_kept: t('Until a teacher deletes it, or the class is deleted.'),
  faults: t('Fault reports'), faults_why: t('So broken rooms and equipment get fixed, and are not booked meanwhile.'), faults_kept: t('One year after the fault was closed.'),
  risks: t('Risk assessments'), risks_why: t('So that equipment and activities are used safely: what the hazards are, what is done about them, who approved the assessment and who has read it.'), risks_kept: t('Until the school deletes the assessment. Who has read it is deleted with the assessment or with the person’s account.'),
  training: t('Staff training and policies'), training_why: t('So the school knows which staff have read its policies and done their training (for example child protection and first aid).'), training_kept: t('While the member of staff works at the school; deleted with their account.'),
  rooms: t('Rooms and equipment'), rooms_why: t('So staff can share rooms and equipment fairly and the school can see which are needed most. Children and families never see it.'), rooms_kept: t('One year after the day of the booking.'),
  class_videos: t('Class videos'), class_videos_why: t('So teachers can show children a video without other videos, comments or anything a teacher has not watched. When a child plays a YouTube or Vimeo video, their device connects to that site.'), class_videos_kept: t('Until a member of staff deletes the video.'),
  translations: t('Translations'), translations_why: t('So the same message is not sent to the translation service twice. Texts only go to the translation service the school runs itself.'), translations_kept: t('30 days.'),
  library: t('School library'), library_why: t('So the librarian knows who has which book, families see what their child has at home and has read, and approved reviews help others choose. To look a book up, only its ISBN is sent – never who borrows it.'), library_kept: t('While the pupil is at the school. When they leave, their reviews are deleted and their name is removed from books not yet brought back.'),
  calendar_feed: t('Calendar link for a phone'), calendar_feed_why: t('So a phone’s calendar can show school events. Nothing else can be read with it.'), calendar_feed_kept: t('Until the link is stopped, or 180 days unused'),
  audit: t('Activity log'), audit_why: t('So the school can check who changed what (GDPR accountability).'),
  server_logs: t('Server logs'), logs_why: t('To keep the service secure.'),
  kept_until_pack_expiry: t('Until the end-of-year download link expires, then deleted'),
  kept_with_pupil: t('Deleted with the pupil’s record'),
  kept_with_last_child: t('Deleted when the last linked child’s record is deleted'),
  kept_staff_grace: t('Deleted {n} days after leaving', { n: '{staff}' }),
  kept_message_retention: t('Deleted after {n} days', { n: '{msg}' }),
  kept_12_months: t('Deleted after 12 months'), kept_14_days: t('Deleted after 14 days'),
  date_of_birth: t('date of birth'), home_address: t('home address'), phone_number: t('phone numbers'), gender: t('gender'), nationality: t('nationality'),
  profile_photo: t('profile photos'), location: t('location'), device_fingerprint: t('device fingerprints'), analytics: t('usage analytics or tracking'),
});
export async function privacy(main) {
  const d = await get('/api/public/stores');
  const T = STORE_TEXT();
  const fill = (s) => s.replace('{staff}', d.school?.staffGraceDays ?? 30).replace('{msg}', d.school?.messageDays ?? 365);
  main.append(
    h('h1', null, t('What Dyson-Nestbox stores')),
    h('p', { class: 'lead' }, t('Dyson-Nestbox keeps as little as possible, and every item has a deletion date.')),
    // 1.28.3: the detailed compliance document, in the reader's language where it exists
    h('p', null, '📋 ', h('a', { href: `/docs/legal/compliance${['fr', 'de', 'lb'].includes(state.lang) ? '.' + state.lang : ''}.md`, target: '_blank', rel: 'noopener' }, t('How Dyson-Nestbox meets the GDPR, and what each school must do'))),
    d.school ? h('p', null, t('This service is run by {op} for {school}.', { op: d.school.operator || d.school.name, school: d.school.name }), ' ',
      d.school.contact ? [t('Questions:'), ' ', h('a', { href: 'mailto:' + d.school.contact }, d.school.contact)] : null) : null,
    h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', null, h('tr', null, h('th', null, t('What')), h('th', null, t('Why')), h('th', null, t('How long')))),
      h('tbody', null, d.stores.map((s) => h('tr', null, h('td', null, h('strong', null, T[s.item]), h('div', { class: 'small muted' }, s.fields.join(', '))), h('td', null, T[s.why]), h('td', null, fill(T[s.kept]))))))),
    d.externalMedia?.length ? [h('h2', null, t('Sound from other sites')),
      h('ul', null, d.externalMedia.map((x) => h('li', null, t('{app} plays native-speaker recordings straight from {sites}. When a recording plays, that site can see the device’s internet address, but no names or other details are sent.', { app: x.name[state.lang] || x.name.en, sites: x.sites.join(', ') }))))] : null,
    h('h2', null, t('Never collected')),
    h('p', null, d.never.map((k) => T[k]).join(', ') + '.'),
    h('h2', null, t('No tracking')),
    h('p', null, t('No adverts, no analytics, no third-party scripts, fonts or trackers. Only one cookie is used, to keep you signed in.')),
    h('h2', null, t('Backups')),
    h('p', null, t('Encrypted backups are kept for {n} days, so deleted data is gone from backups after that time.', { n: d.backupDays })),
    h('h2', null, t('How it works, in full')),
    h('p', null, t('All documentation for the version running here is built in, including the documents the school uses for data protection.')),
    h('ul', null,
      h('li', null, h('a', { href: '/docs/', target: '_blank', rel: 'noopener' }, t('All documentation'))),
      h('li', null, h('a', { href: `/docs/legal/privacy-notice${['fr', 'de', 'lb'].includes(state.lang) ? '.' + state.lang : ''}.md`, target: '_blank', rel: 'noopener' }, t('Privacy notice template'))),
      h('li', null, h('a', { href: '/docs/legal/record-of-processing.md', target: '_blank', rel: 'noopener' }, t('Record of processing (GDPR article 30)'))),
      h('li', null, h('a', { href: '/docs/legal/dpia.md', target: '_blank', rel: 'noopener' }, t('Data protection impact assessment'))),
      h('li', null, h('a', { href: '/docs/legal/retention.md', target: '_blank', rel: 'noopener' }, t('How long data is kept'))),
      h('li', null, h('a', { href: '/docs/legal/delete-your-data.md', target: '_blank', rel: 'noopener' }, t('How to delete your account and data'))),
      h('li', null, h('a', { href: '/docs/legal/terms.md', target: '_blank', rel: 'noopener' }, t('Terms of use'))),
      h('li', null, h('a', { href: '/docs/legal/android-app-privacy.md', target: '_blank', rel: 'noopener' }, t('Android app privacy policy'))),
      h('li', null, h('a', { href: '/docs/security/threat-model.md', target: '_blank', rel: 'noopener' }, t('Security: threat model'))),
      h('li', null, h('a', { href: '/docs/transparency.md', target: '_blank', rel: 'noopener' }, t('How to check all of this yourself'))),
      d.sourceUrl ? h('li', null, h('a', { href: d.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, t('Source code (EUPL-1.2)')), d.version ? ' · ' + t('Version {v}', { v: d.version }) : '') : null),
    h('h2', null, t('Your rights')),
    h('p', null, rightsText(d.country))); // 1.38.0: the law and the authority of the school's country
}

/** 1.16.1: the legal notice of this installation (Directive 2000/31/EC art. 5: Luxembourg law of 14 August 2000, French LCEN art. 1-1); 1.28.1: the school's own details where its admin gave them. */
export async function legalNotice(main) {
  let L;
  const slug = state.publicInfo?.school?.slug || state.me?.school?.slug;
  try { L = await get('/api/public/legal' + (slug ? '?slug=' + encodeURIComponent(slug) : '')); } catch { main.append(h('h1', null, '⚖️ ', t('Legal notice')), h('div', { class: 'empty' }, t('This installation has no legal notice.'))); return; }
  const row = (label, ...v) => (v.some(Boolean) ? h('div', { class: 'stack small-gap' }, h('strong', null, label), ...v.filter(Boolean).map((x) => h('span', null, x))) : null);
  main.append(h('div', { class: 'card stack' },
    h('h1', null, '⚖️ ', t('Legal notice')),
    h('p', { class: 'muted small' }, L.baseUrl),
    L.anonymous
      ? h('p', null, t('This service is published on a non-professional basis. As the law allows, the publisher’s identity has been given to the host and is not shown here.'))
      : row(t('Publisher'), L.publisher, L.address, L.phone ? '☎ ' + L.phone : ''),
    L.anonymous ? null : row(t('Director of publication'), L.director),
    L.contact ? row(t('Contact'), h('a', { href: 'mailto:' + L.contact }, L.contact)) : null,
    row(t('Host'), L.hostName, L.hostAddress, L.hostPhone ? (/^[+(\d][\d\s().\/-]*$/.test(L.hostPhone) ? '☎ ' + L.hostPhone : L.hostPhone) : ''),
    L.operator ? row(t('School and data controller'), L.school, L.operator !== L.school ? L.operator : '') : null,
    h('p', { class: 'small' }, t('Software: Dyson-Nestbox, free software under the European Union Public Licence (EUPL-1.2).'), ' ',
      h('a', { href: '#/privacy' }, t('What Dyson-Nestbox stores')), ' · ', h('a', { href: '/docs/legal/terms.md', target: '_blank', rel: 'noopener' }, t('Terms of use')))));
}

/**
 * 1.28.2: the school's accessibility statement, following the official Luxembourg template (law of 28 May 2019,
 * Directive (EU) 2016/2102). The standard sentences are translated here; the list of problems is the school's own.
 */
export async function accessibilityStatement(main) {
  let A;
  const slug = state.publicInfo?.school?.slug || state.me?.school?.slug;
  try { A = await get('/api/public/accessibility' + (slug ? '?slug=' + encodeURIComponent(slug) : '')); } catch { main.append(h('h1', null, '♿ ', t('Accessibility statement')), h('div', { class: 'empty' }, t('This school has not published an accessibility statement yet.'))); return; }
  const status = {
    full: t('This website is fully compliant with the European standard EN 301 549 V3.2.1.'),
    partial: t('This website is partially compliant with the European standard EN 301 549 V3.2.1, because of the problems listed below.'),
    none: t('This website is not yet compliant with the European standard EN 301 549 V3.2.1. The problems are listed below.'),
  }[A.status];
  const langs = Object.keys(A.issues || {});
  const lu = (A.country || 'LU') === 'LU';
  const lang = A.issues?.[state.lang] ? state.lang : langs[0];
  main.append(h('div', { class: 'card stack' },
    h('h1', null, '♿ ', t('Accessibility statement')),
    // 1.38.0: Luxembourg's law and its enforcement procedure are named only for schools in Luxembourg
    h('p', null, lu ? t('{school} is committed to making its Dyson-Nestbox website and app accessible, in accordance with the Luxembourg law of 28 May 2019 on the accessibility of websites and mobile applications of public sector bodies.', { school: A.school })
      : t('{school} is committed to making its Dyson-Nestbox website and app accessible.', { school: A.school })),
    h('p', { class: 'small muted' }, t('This statement applies to {url}.', { url: A.baseUrl })),
    h('h2', null, t('Compliance status')), h('p', null, status),
    A.status !== 'full' ? [h('h2', null, t('Content that is not accessible')),
      lang ? h('div', { lang }, linkifiedText(A.issues[lang])) : h('p', null, t('The school is listing the problems found.'))] : null,
    h('h2', null, t('What Dyson-Nestbox does to help')),
    h('ul', null, [t('Everything can be used with a keyboard, and works with screen readers.'), t('A dyslexia-friendly font, larger text, higher contrast, a dark mode and less movement, saved with each account.'),
      t('Texts can be read aloud; pupils can have them read aloud automatically.'), t('The whole interface is available in English, French, German, Luxembourgish, Portuguese and Italian.')].map((x) => h('li', null, x))),
    h('h2', null, t('Preparation of this statement')),
    h('p', null, t('This statement was prepared on {date}.', { date: fmtDate(A.prepared, { day: 'numeric', month: 'long', year: 'numeric' }) }), ' ',
      A.method === 'third' ? t('It is based on an assessment by a third party: {who}.', { who: A.auditor || '–' }) : t('It is based on a self-assessment by the school.'),
      A.reviewed ? ' ' + t('It was last reviewed on {date}.', { date: fmtDate(A.reviewed, { day: 'numeric', month: 'long', year: 'numeric' }) }) : ''),
    h('h2', null, t('Feedback and contact')),
    h('p', null, t('If you find an accessibility problem, or need information in another format, write to us:'), ' ', h('a', { href: 'mailto:' + A.contact }, A.contact)),
    lu ? h('h2', null, t('Enforcement procedure')) : null,
    !lu ? null : h('p', null, t('If you have not had a satisfactory answer, you can contact the Service information et presse (SIP), which monitors digital accessibility in Luxembourg, or the Ombudsman of the Grand Duchy of Luxembourg.'), ' ',
      h('a', { href: 'https://accessibilite.public.lu/', target: '_blank', rel: 'noopener noreferrer' }, 'accessibilite.public.lu'), ' · ',
      h('a', { href: 'https://www.ombudsman.lu/', target: '_blank', rel: 'noopener noreferrer' }, 'ombudsman.lu'))));
}
