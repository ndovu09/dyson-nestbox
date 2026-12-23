// Admin → Updates: check for new releases and install them without SSH.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, toast, busy, confirmBox, fmtTime, errorText } from '../core.js';
import { roostCard } from './roost.js'; // 1.37.0

const STATE = () => ({
  queued: ['⏳', t('Waiting to start…')], running: ['⚙️', t('Installing… the site restarts in a moment.')],
  done: ['✅', t('Installed.')], failed: ['⚠️', t('The update did not work. The previous version was put back.')], refused: ['⛔', t('The server refused this update.')],
    current: ['✅', t('This version is already installed.')], // 1.48.0: asked twice – not an error
});

// 1.37.1: why the releases could not be checked, in words an admin can act on.
// 1.45.0: withAgain = false when the mirror answered instead, so there is nothing to try again.
function why(d, withAgain = true) {
  const host = d.host || t('the code host');
  const again = !withAgain ? '' : d.retryAt ? t('Try again after {time}.', { time: fmtTime(d.retryAt) }) : t('Try again in an hour.');
  return ({
    rate_limited: (t('{host} is answering “too many requests” to this server (error 429).', { host }) + ' ' + again).trim(),
    host_error: t('{host} has a problem at the moment (error {code}). Try again later.', { host, code: d.code }),
    not_found: t('The project was not found on {host} (error 404). Check UPDATE_REPO.', { host }),
    refused: t('{host} refused the question (error {code}).', { host, code: d.code }),
    timeout: t('{host} did not answer within 8 seconds. Try again later.', { host }),
    unreachable: t('This server could not connect to {host}. Check its internet connection.', { host }),
    bad_answer: t('{host} sent an answer this page could not read. Try again later.', { host }),
  })[d.reason] || t('Could not reach the project’s releases. Try again later.');
}

const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };

export async function updatesPage(main, { nav, needs2fa }) {
  if (nav) main.append(h('h1', null, t('School admin')), nav('updates'));
  else main.append(h('h1', null, t('Updates')));
  let d;
  try { d = await get('/api/admin/updates'); } catch (e) { return needs2fa ? needs2fa(main, e) : main.append(h('p', { class: 'notice error' }, errorText(e))); }
  const box = h('div', { class: 'stack' });
  main.append(box, roostCard()); // 1.37.0: the Dyson-Roost badge for this server, under the updates
  const draw = () => {
    const st = d.status;
    const S = STATE();
    const busyNow = st && ['queued', 'running'].includes(st.state);
    const install = d.newer[0] && d.mode === 'web' ? h('button', { class: 'btn primary big', type: 'button', disabled: busyNow }, '⬇️ ', t('Install {v}', { v: d.newer[0] })) : null;
    install?.addEventListener('click', async () => {
      if (!(await confirmBox(t('Install {v} now? A backup is made first. The site restarts and is unavailable for about a minute. If the new version does not start, the previous one comes back by itself.', { v: d.newer[0] }), { ok: t('Install') }))) return;
      try { await post('/api/admin/updates/install', { tag: d.newer[0] }); toast(t('Update started.')); watch(d.newer[0]); } catch (e) { toast(errorText(e), 'error'); }
    });
    const check = h('button', { class: 'btn ghost', type: 'button' }, '🔄 ', t('Check again'));
    check.addEventListener('click', busy(check, async () => { d = await get('/api/admin/updates?refresh=1'); draw(); }));
    box.replaceChildren(
      h('div', { class: 'card stack' }, h('h2', null, '🔄 ', t('Updates')),
        h('p', null, t('Installed version: {v}', { v: 'v' + d.current })),
        d.error ? h('p', { class: 'notice error' }, d.error === 'no_update_repo' ? t('No project address is set, so updates cannot be checked. Set UPDATE_REPO (or homepage in package.json).') : why(d)) : null,
        // 1.45.0: the project's host could not be asked, its mirror could
        d.mirror && d.primary ? h('p', { class: 'notice' }, why(d.primary, false), ' ', t('The releases below come from the project’s mirror, {host}.', { host: d.source }), ' ',
          t('Before anything is installed, the server checks that the release is signed by the project, as always.')) : null,
        d.error && d.mirrorFailed ? h('p', { class: 'small' }, t('The mirror ({host}) could not be asked either.', { host: d.mirrorFailed.host }), ' ', why(d.mirrorFailed, false)) : null,
        d.error && d.lastSeen ? h('p', { class: 'small' }, t('Last time it answered ({time}), the newest release was {v}.', { time: fmtTime(d.lastSeen.at), v: d.lastSeen.latest }), ' ', t('Updating on the server itself still works: see the update guide.')) : null,
        !d.error && !d.newer.length ? h('p', { class: 'good' }, '✅ ', t('You have the newest version.')) : null,
        d.newer.length ? h('p', null, h('strong', null, t('New version available: {v}', { v: d.newer[0] }))) : null,
        h('p', { class: 'small muted' }, t('Checked {time}', { time: fmtTime(d.checkedAt) }), d.repo ? [' · ', h('a', { href: d.repo + '/releases', target: '_blank', rel: 'noopener' }, t('All releases'))] : null,
          d.fallbackRepo ? [' · ', t('Mirror: {host}', { host: hostOf(d.fallbackRepo) })] : null),
        h('div', { class: 'row wrap' }, install, check)),
      st ? h('div', { class: 'card stack' }, h('h2', null, S[st.state]?.[0] || 'ℹ️', ' ', t('Last update')),
        h('p', null, S[st.state]?.[1] || st.state, st.tag ? ` (${st.from ? st.from + ' → ' : ''}${st.tag})` : '', st.at ? ' · ' + fmtTime(st.at) : '',
          st.via ? ' · ' + t('from {host}', { host: st.via }) + (st.mirror ? ' ' + t('(mirror)') : '') : ''), // 1.45.0
        st.log ? h('details', null, h('summary', { class: 'small' }, t('Details')), h('pre', { class: 'update-log' }, st.log)) : null) : null,
      d.changes ? h('div', { class: 'card stack' }, h('h2', null, t('What’s new')), h('pre', { class: 'changelog' }, d.changes)) : null,
      d.mode !== 'web' ? h('div', { class: 'card stack' }, h('h2', null, t('Turn on updates from this page')),
        h('p', null, t('For safety the website cannot change its own code. On a systemd install, run this once as root on the server; after that, updates can be installed here:')),
        h('pre', { class: 'update-log' }, '/opt/dyson-nestbox/deploy/enable-web-updates.sh'),
        h('p', null, t('Until then, update over SSH:')), h('pre', { class: 'update-log' }, '/opt/dyson-nestbox/deploy/update.sh'),
        h('p', { class: 'small muted' }, t('Docker installs are updated with docker compose; see the documentation.'))) : null);
  };
  // Poll while the update runs; the site is briefly offline during the restart.
  const watch = (tag) => {
    const started = Date.now();
    const tick = async () => {
      if (!box.isConnected || Date.now() - started > 15 * 60000) return;
      try {
        const health = await fetch('/api/health', { cache: 'no-store' }).then((r) => r.json());
        if ('v' + health.version === tag) { toast(t('Updated to {v}. Reloading…', { v: tag })); setTimeout(() => location.reload(), 1500); return; }
        d = await api('GET', '/api/admin/updates');
        draw();
        if (d.status && ['failed', 'refused'].includes(d.status.state)) return;
      } catch { /* restarting */ }
      setTimeout(tick, 3000);
    };
    setTimeout(tick, 2000);
  };
  draw();
  if (d.status && ['queued', 'running'].includes(d.status.state)) watch(d.status.tag);
}
