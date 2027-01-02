// School health (admin) and "Report a problem" (everyone except pupils) – 1.9.0.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, state, toast, fieldError, errorText, modal, field, busy, confirmBox, fmtTime, inApp, appCan, recentErrors, upload } from '../core.js';
import { screenshotPart } from '../screenshot.js';
import { adminNav, needs2fa } from './admin.js';

const GB = (b) => (b / 1e9).toFixed(1).replace('.0', '') + ' GB';
const MB = (b) => (b >= 1e9 ? GB(b) : Math.round(b / 1e6) + ' MB');
const ICON = { ok: '✅', warn: '⚠️', bad: '⛔', unknown: '❔' };

function describe(c) {
  const v = c.value || {};
  switch (c.key) {
    case 'disk': return [t('Free space'), v.free != null ? t('{free} free of {total}', { free: GB(v.free), total: GB(v.total) }) : '–',
      c.status !== 'ok' ? t('Free some space or make the disk bigger: uploads and backups stop working when it is full.') : ''];
    case 'data': return [t('Stored data'), t('{files} files ({size}), database {db}', { files: v.files, size: MB(v.fileBytes), db: MB(v.databaseBytes) }), ''];
    case 'encryption': return [t('Encryption of stored files'), v.on ? (v.plainInSample ? t('On. {n} older files are still being encrypted in the background.', { n: v.plainInSample }) : t('On: photos, recordings, videos and Hatch packs are stored encrypted.')) : t('Off (FILE_ENCRYPTION=off).'), ''];
    case 'key': return [t('Secret key'), v.fromEnvironment ? t('Kept in the server settings, apart from the data.') : t('Kept in the data folder (secret.key).'),
      v.fromEnvironment ? '' : t('Better: move it to SECRET_KEY in /etc/dyson-nestbox.env, so a copy of the data folder alone cannot be read. Keep a copy of the key somewhere safe: without it, backups cannot be restored.')];
    case 'backup': return [t('Backups'), v.at ? t('Last backup {when} · {n} kept ({days} days)', { when: fmtTime(v.at), n: v.count, days: v.days }) + (v.files ? ' · ' + t('{n} files, {copied} copied last night', { n: v.files.total, copied: v.files.copied }) : '') : t('No backup yet.'),
      [v.insideDataFolder ? t('Backups are on the same server. Copy the backup folder to another place regularly (another server or a disk at school), or a broken server takes the backups with it.') : '', v.files?.failed ? t('{n} files could not be copied.', { n: v.files.failed }) : ''].filter(Boolean).join(' ')];
    case 'restoreTest': return [t('Restore test'), c.value ? (c.value.ok ? t('Passed {when}: {users} people, {posts} pieces of work, {files} files; {checked} files fully checked.', { when: fmtTime(c.value.at), users: c.value.counts?.users ?? 0, posts: c.value.counts?.posts ?? 0, files: c.value.counts?.files ?? 0, checked: c.value.checkedFiles ?? 0 })
      : t('Failed {when}: {errors}', { when: fmtTime(c.value.at), errors: (c.value.errors || []).join(', ') })) : t('Never run.'), t('Run it once now and then every term: a backup only helps if it can be restored.')];
    case 'email': return [t('Email'), !v.configured ? t('No mail server set up: emails are saved in the data folder instead of being sent.') : v.lastSent ? t('Last email sent {when}', { when: fmtTime(v.lastSent) }) : t('No email sent yet.'),
      [v.lastError ? t('Last error {when}: {msg}', { when: fmtTime(v.lastError.at), msg: v.lastError.message }) : '', v.stuck ? t('{n} notifications have been waiting for more than two days.', { n: v.stuck }) : ''].filter(Boolean).join(' ')];
    case 'jobs': return [t('Background jobs'), v.enabled ? (v.lastRun ? t('Last run {when}', { when: fmtTime(v.lastRun) }) : t('Not run yet.')) : t('Turned off (JOBS_ENABLED=false): no emails, clean-up or backups.'), ''];
    case 'updates': return [t('Updates'), v.signed ? t('Only releases signed by the project are installed.') : t('Releases are not checked for a signature.'),
      v.signed ? '' : v.web ? t('Updates from the admin page stay off until /etc/dyson-nestbox/allowed_signers exists. See “Signed releases” in the guide to updating.') : t('Recommended: add /etc/dyson-nestbox/allowed_signers so only signed releases are installed (see “Signed releases” in the guide to updating).')];
    case 'securityContact': return [t('Security contact'), v.usable ? t('Shown to security researchers: {contact}', { contact: v.contact }) : t('The SECURITY_CONTACT setting cannot be used, so {contact} is shown instead.', { contact: v.contact }),
      !v.usable ? t('In /etc/dyson-nestbox.env, put SECURITY_CONTACT on a line of its own, as mailto: and one address (or an https: link), then restart.') : v.given ? '' : t('Recommended: set SECURITY_CONTACT in /etc/dyson-nestbox.env to an address someone reads.')];
    case 'version': return [t('Version'), `Dyson-Nestbox ${v.version} · Node.js ${v.node}` + (v.androidApp ? ` · ${t('Android app')} ${v.androidApp.versionName}` : ''), t('Running since {when}', { when: fmtTime(v.startedAt) })];
    case 'video': return [t('Videos'), !v.ffmpeg ? t('ffmpeg is not installed: video uploads are refused.') : v.font ? t('Videos are prepared on this server, with titles.') : t('Videos work, but titles cannot be drawn on them: no font found.'),
      !v.ffmpeg ? t('On the server: apt install -y ffmpeg fonts-dejavu-core') : v.font ? '' : t('On the server: apt install -y fonts-dejavu-core')];
    case 'books': return [t('Reading books'), v.demo ? t('Not checked in the demo.') : v.pack ? t('The starter books are on this server ({n} books, version {v}).', { n: v.count, v: v.version || '?' }) : t('The starter books are not on this server yet. Staff can still upload a book’s file.'),
      v.pack || v.demo ? '' : t('Books → Starter list → “Download the starter books” (from codeberg.org), or upload the file.')];
    case 'library': return [t('School library'), t('{n} books in the catalogue.', { n: v.titles }), t('ISBN look-up: {list}', { list: (v.sources || []).join(', ') || '—' })];
    case 'problems': return [t('Problem reports'), v.open ? t('{n} open', { n: v.open }) : t('None open'), ''];
    default: return [c.key, JSON.stringify(v), ''];
  }
}

export async function healthPage(main) {
  main.append(h('h1', null, state.me?.user?.role === 'it' ? t('IT admin') : t('School admin')), adminNav('health'));
  let d;
  try { d = await get('/api/admin/health'); } catch (e) { return needs2fa(main, e); }
  // 1.30.0: who is told about problem reports and server alerts
  if (d.techTeam) main.append(h('p', { class: 'small' }, '📬 ', d.techTeam.allAdmins
    ? t('Problem reports and server alerts go to all admins, because no IT admin has been chosen. To send them to fewer people, add an IT admin or tick “IT team” on an admin under Admin → Staff.')
    : t('Problem reports and server alerts go only to the IT team: {names}.', { names: d.techTeam.people.map((p) => p.name).join(', ') })));
  const worst = d.checks.some((c) => c.status === 'bad') ? 'bad' : d.checks.some((c) => c.status === 'warn') ? 'warn' : 'ok';
  main.append(h('p', { class: 'notice' }, ICON[worst], ' ', worst === 'ok' ? t('Everything looks fine.') : worst === 'warn' ? t('Some things need a look (marked ⚠️).') : t('Something needs attention now (marked ⛔).')));
  const grid = h('div', { class: 'health-grid' });
  for (const c of d.checks) {
    const [title, line, hint] = describe(c);
    const card = h('div', { class: `card health ${c.status}` }, h('h2', { class: 'h3' }, ICON[c.status] || '', ' ', title), h('p', null, line), hint ? h('p', { class: 'small muted' }, hint) : null);
    if (c.key === 'restoreTest' && !state.me.demo) {
      const run = h('button', { class: 'btn small', type: 'button' }, '🧪 ', t('Run a restore test now'));
      run.addEventListener('click', busy(run, async () => {
        const r = await post('/api/admin/health/restore-test', {});
        toast(r.result.ok ? t('The backup can be restored.') : t('The restore test found problems.'), r.result.ok ? undefined : 'error');
        location.hash = '#/admin/health?t=' + Date.now();
      }));
      card.append(run);
    }
    grid.append(card);
  }
  main.append(grid, h('p', { class: 'row wrap' }, h('a', { class: 'btn ghost', href: '#/device-check' }, '🩺 ', t('Check this device')), h('a', { class: 'btn ghost', href: '#/a11y-check' }, '♿ ', t('Accessibility check'))), h('p', { class: 'small muted' }, t('How to restore a backup on a new server: see “Backups” in the documentation.'), ' ', h('a', { href: '/docs/install/backups.md', target: '_blank', rel: 'noopener' }, t('Backups'))));
  // Problem reports
  const { problems } = await get('/api/admin/problems');
  main.append(h('h2', null, '🐞 ', t('Problem reports')));
  if (!problems.length) { main.append(h('div', { class: 'empty' }, t('No problems reported.'))); return; }
  main.append(h('div', { class: 'stack' }, problems.map((p) => h('div', { class: 'card stack small-gap' + (p.status === 'closed' ? ' faded' : '') },
    h('div', { class: 'row between wrap' }, h('strong', null, p.from), h('span', { class: 'small muted' }, fmtTime(p.at), p.status === 'closed' ? ' · ' + t('Closed') : '')),
    h('p', { class: 'pre' }, p.body),
    p.shot ? h('a', { href: p.shot, target: '_blank', rel: 'noopener', class: 'shot-thumb', title: t('Open the screenshot') }, h('img', { src: p.shot, alt: t('Screenshot sent with the report'), loading: 'lazy' })) : null,
    h('details', null, h('summary', { class: 'small' }, t('Technical details')), h('dl', { class: 'details-list small' }, Object.entries(p.details).map(([k, v]) => [h('dt', null, k), h('dd', null, Array.isArray(v) ? v.join(' | ') || '–' : String(v))]))),
    h('div', { class: 'row wrap' },
      p.email ? h('a', { class: 'btn small ghost', href: `mailto:${p.email}` }, '✉️ ', t('Reply by email')) : null,
      h('button', { class: 'btn small', type: 'button', onclick: async () => { await post(`/api/admin/problems/${p.id}/close`, { open: p.status === 'closed' }); location.hash = '#/admin/health?t=' + Date.now(); } }, p.status === 'open' ? '✓ ' + t('Mark as solved') : t('Open again')),
      h('button', { class: 'btn small ghost danger-text', type: 'button', onclick: async () => { if (await confirmBox(t('Delete this report?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/admin/problems/${p.id}`); location.hash = '#/admin/health?t=' + Date.now(); } } }, t('Delete')))))));
}

/** What is sent with a problem report: shown to the person before they send it. */
export function problemDetails() {
  const vv = window.visualViewport;
  return {
    version: state.me?.version || state.publicInfo?.version || '',
    appVersion: appCan('appVersion') ? String(window.NestboxApp.appVersion()) : inApp ? 'app' : '',
    page: location.hash.split('?')[0] || '#/',
    screen: `${screen.width}×${screen.height}`,
    viewport: `${Math.round(vv?.width || innerWidth)}×${Math.round(vv?.height || innerHeight)}`,
    pixelRatio: String(window.devicePixelRatio || 1),
    browser: navigator.userAgent,
    language: `${state.lang} (${navigator.language})`,
    online: navigator.onLine ? 'yes' : 'no',
    standalone: matchMedia('(display-mode: standalone)').matches ? 'yes' : 'no',
    errors: recentErrors(),
    time: new Date().toISOString(),
  };
}

export function reportProblem() {
  const details = problemDetails();
  const text = h('textarea', { rows: 5, maxlength: 3000, placeholder: t('What did you do, what happened, and what did you expect?') });
  const send = h('button', { class: 'btn primary', type: 'button' }, t('Send to the IT team'));
  let shot = null; // 1.29.1: an optional screenshot with the person's marks (web/js/screenshot.js)
  const shotSlot = h('div');
  const close = modal(t('Report a problem'), [
    h('p', null, t('Your report goes only to the school’s IT team – the people who look after Dyson-Nestbox. Please do not include anything about a child here.')),
    h('p', { class: 'small' }, h('a', { href: '#/device-check', onclick: () => close() }, '🩺 ', t('Check this device')), ' – ', t('see whether this device can do everything Dyson-Nestbox needs.')),
    field(t('What went wrong?'), text),
    shotSlot,
    h('details', null, h('summary', { class: 'small' }, t('These technical details are sent with it')),
      h('dl', { class: 'details-list small' }, Object.entries(details).map(([k, v]) => [h('dt', null, k), h('dd', null, Array.isArray(v) ? v.join(' | ') || '–' : v)]))),
    h('div', { class: 'row end' }, send)]);
  shot = screenshotPart(shotSlot.closest('dialog'));
  shotSlot.append(shot.el);
  send.addEventListener('click', busy(send, async () => {
    if (!text.value.trim()) { fieldError(text, t('Please describe the problem.')); return; }
    if (!shot.ready()) { toast(t('Please hide anything private in the screenshot and tick the box, or remove the screenshot.'), 'error'); return; }
    let shotId = null;
    const blob = await shot.blob();
    if (blob) shotId = (await upload('problem_shot', blob, 'screenshot.jpg')).id;
    await post('/api/problems', { body: text.value, details, shotId });
    close(); toast(t('Thank you – the school has your report.'));
  }));
}

/** Android app older than the newest one this server knows about: a quiet hint (once per version). */
export function appUpdateBanner() {
  const latest = state.me?.androidLatest;
  if (!latest?.versionCode || !appCan('appVersion')) return null;
  let have = 0;
  try { have = Number(window.NestboxApp.appVersion()) || 0; } catch { return null; }
  if (!have || have >= latest.versionCode) return null;
  const key = 'nb_app_hint_' + latest.versionCode;
  try { if (localStorage.getItem(key)) return null; } catch {}
  const bar = h('div', { class: 'notice row between wrap app-update' },
    h('span', null, '📲 ', t('A newer version of the Dyson-Nestbox app ({version}) is available.', { version: latest.versionName })),
    h('span', { class: 'row' }, h('a', { class: 'btn small', href: '#/android' }, t('How to update')),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Close'), onclick: () => { try { localStorage.setItem(key, '1'); } catch {} bar.remove(); } }, '✕')));
  return bar;
}

// ---- Ideas and feedback for the developer (1.10.0) --------------------------------------
// Opens the person's own email program, addressed to FEEDBACK_EMAIL (the project's developer by
// default). Nothing is sent by Dyson-Nestbox itself: the person sees the whole message, with the
// technical details, and decides whether to send it. Never shown to pupils.
export const feedbackEmail = () => (state.me?.user?.role === 'pupil' ? '' : state.me?.feedbackEmail || state.publicInfo?.feedbackEmail || '');

export function feedbackDetails() {
  const d = problemDetails();
  const a = state.me?.user?.access || {};
  return {
    'Dyson-Nestbox': d.version || '?',
    'Android app': d.appVersion || '–',
    server: location.host,
    role: state.me?.user?.role || 'signed out',
    demo: state.me?.demo ? 'yes' : 'no',
    language: d.language,
    page: d.page.replace(/\/\d+/g, '/:id').replace(/\/[A-Za-z0-9_-]{16,}/g, '/:code'), // no numbers or codes that point to a person
    screen: `${d.screen} · ${d.viewport} · ×${d.pixelRatio}`,
    browser: d.browser.slice(0, 220),
    online: d.online, installed: d.standalone,
    reading: [a.font, a.size, a.contrast ? 'contrast' : '', a.motion].filter(Boolean).join(', ') || '–',
    errors: d.errors.slice(-3).map((x) => String(x).slice(0, 160)).join(' | ') || '–',
    time: d.time,
  };
}

// 1.50.0: on a server that saves ideas (FEEDBACK_EXPORT_TOKEN, the developers' own server) a signed-in adult gets a
// form instead: the words are saved on the server without a name, an address or a school.
export const feedbackBox = () => !!state.me?.feedbackBox && !!state.me?.user && state.me.user.role !== 'pupil' && state.me.user.role !== 'platform';

function sendIdea() {
  const kinds = [['idea', '💡 ' + t('An idea or suggestion')], ['problem', '🐞 ' + t('Something does not work')], ['like', '❤️ ' + t('Something I like')], ['other', '✉️ ' + t('Something else')]];
  const kind = h('select', null, kinds.map(([v, l]) => h('option', { value: v }, l)));
  const text = h('textarea', { rows: 6, maxlength: 1200, required: true, placeholder: t('What would make Dyson-Nestbox better for you, your class or your family?') });
  const d = feedbackDetails();
  const send = h('button', { class: 'btn primary', type: 'submit' }, '💡 ', t('Send'));
  const form = h('form', { class: 'stack' },
    h('p', null, t('Help make Dyson-Nestbox better. Your message goes to the people who develop it, not to your school.')),
    field(t('What is it about?'), kind), field(t('Your message'), text),
    h('p', { class: 'small muted' }, t('Please do not write names or anything private. For a problem at your school, use “Report a problem”.')),
    h('details', null, h('summary', { class: 'small' }, t('What is saved, and who reads it')),
      h('ul', { class: 'small' },
        h('li', null, t('Saved on this server: your words, what they are about, your role ({role}), the language, the page you were on ({page}) and the version. Not your name, your email address or your school.', { role: d.role, page: d.page || '/' })),
        h('li', null, t('Once a week an AI assistant (Claude, by Anthropic) reads the new messages and sorts them into a list for the developer, who decides what is done. Nothing is decided by the AI.')),
        h('li', null, t('Messages are deleted after 12 months. Because no name is saved, a message cannot be found again to answer it or to take it back.')))),
    h('div', { class: 'row end wrap' }, send));
  const close = modal(t('Ideas and feedback'), [form]);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = text.value.trim();
    if (body.length < 3) return fieldError(text, t('Write your message first.'));
    send.disabled = true;
    try {
      await api('POST', '/api/ideas', { kind: kind.value, body, page: d.page, lang: state.lang });
      close();
      toast(t('Thank you! Your message was saved.'));
    } catch (err) { send.disabled = false; toast(errorText(err), 'error'); }
  });
}

export function sendFeedback() {
  if (feedbackBox()) return sendIdea();
  const to = feedbackEmail();
  if (!to) return;
  const kinds = [['idea', '💡 ' + t('An idea or suggestion')], ['problem', '🐞 ' + t('Something does not work')], ['like', '❤️ ' + t('Something I like')], ['other', '✉️ ' + t('Something else')]];
  const kind = h('select', null, kinds.map(([v, l]) => h('option', { value: v }, l)));
  const text = h('textarea', { rows: 5, maxlength: 1200, placeholder: t('What would make Dyson-Nestbox better for you, your class or your family?') });
  const details = feedbackDetails();
  const body = () => [text.value.trim(), '', '———', t('Technical details (to help the developer):'),
    ...Object.entries(details).map(([k, v]) => `${k}: ${v}`)].join('\n');
  const subject = () => `Dyson-Nestbox ${details['Dyson-Nestbox']} – ${kinds.find((k) => k[0] === kind.value)[1].replace(/^\S+\s/, '')}`;
  const mail = h('a', { class: 'btn primary', href: '#', target: '_blank', rel: 'noopener' }, '✉️ ', t('Open my email program'));
  const refresh = () => { mail.href = `mailto:${to}?subject=${encodeURIComponent(subject())}&body=${encodeURIComponent(body())}`; };
  kind.addEventListener('change', refresh); text.addEventListener('input', refresh); refresh();
  mail.addEventListener('click', () => setTimeout(() => toast(t('Thank you! Press Send in your email program.')), 300));
  const copy = h('button', { class: 'btn ghost', type: 'button' }, '📋 ', t('Copy the message'));
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(`${to}\n${subject()}\n\n${body()}`); toast(t('Copied. Paste it into an email to {email}.', { email: to })); }
    catch { toast(t('Could not copy on this device.'), 'error'); }
  });
  modal(t('Ideas and feedback'), [
    h('p', null, t('Help make Dyson-Nestbox better. Your message goes to the people who develop it ({email}), not to your school.', { email: to })),
    h('p', { class: 'small muted' }, t('It opens in your own email program, so you see everything before you send it. Please do not write children’s names or anything private. For a problem at your school, use “Report a problem”.')),
    field(t('What is it about?'), kind), field(t('Your message'), text),
    h('details', null, h('summary', { class: 'small' }, t('These technical details are added to the email')),
      h('dl', { class: 'details-list small' }, Object.entries(details).map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))),
    h('div', { class: 'row end wrap' }, copy, mail),
    h('p', { class: 'small muted' }, t('No email program on this device? Copy the message and send it to {email} from any email account.', { email: to }))]);
}
