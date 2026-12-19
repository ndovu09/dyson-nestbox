// Admin → Updates: the Dyson-Roost badge for this server (1.37.0, server/roostsite.js).
// One switch: on publishes the consent file and tells Dyson-Roost this server's address; off takes the file away.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, toast, busy, confirmBox, fmtDate, errorText } from '../core.js';

export const roostLevels = () => ({ working: [t('working towards'), 'bp-progress'], bronze: [t('bronze'), 'bp-passing'], silver: [t('silver'), 'bp-silver'], gold: [t('gold'), 'bp-gold'], platinum: [t('platinum'), 'bp-gold'] });

const said = (outcome, d) => ({
  queued: [t('A check has started. Look again in a few minutes.'), 'ok'],
  no_file: [t('Dyson-Roost could not read the consent file on this server. Check that {url} opens from outside.', { url: `https://${d.host}/.well-known/dyson-roost.json` }), 'error'],
  unreachable: [t('Dyson-Roost could not reach this server from outside.'), 'error'],
  wait: [t('Dyson-Roost checks a server at most once an hour. Try again later.'), 'ok'],
  network: [t('Dyson-Roost did not answer. Try again later.'), 'error'],
  error: [t('Dyson-Roost did not answer. Try again later.'), 'error'],
}[outcome]);

/** A line of text with a Copy button; `rows` > 1 gives a box for code. */
function copyBox(label, value, rows = 1) {
  const input = rows > 1 ? h('textarea', { readonly: true, rows, 'aria-label': label }, value) : h('input', { readonly: true, value, 'aria-label': label });
  const copy = h('button', { class: 'btn small', type: 'button' }, t('Copy'));
  copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(value); toast(t('Copied.')); } catch { input.select(); } });
  return h('div', { class: 'row small-gap' }, input, copy);
}

/** The card, drawn again after every change. Returns an element that fills itself. */
export function roostCard() {
  const box = h('div', { class: 'card stack', 'aria-labelledby': 'roost-site-title' });
  const title = h('h2', { id: 'roost-site-title' }, '🏅 ', t('Dyson-Roost badge for this server'));
  const about = [
    h('p', null, t('Dyson-Roost checks this server from outside once a week: HTTPS and security settings, DNS, the privacy and legal notices, that nothing is loaded from other sites, and whether Dyson-Nestbox is up to date. It gives the server a level, from “working towards” to platinum.')),
    h('p', null, t('Dyson-Roost is made by the same people as Dyson-Nestbox, so it is not an independent check. Nothing is checked unless you switch it on here.')),
  ];
  const draw = (d, outcome) => {
    const msg = outcome ? said(outcome, d) : null;
    if (d.demo) return box.replaceChildren(title, ...about, h('p', { class: 'muted' }, t('Not available in the demo.')));
    if (!d.available) return box.replaceChildren(title, ...about, h('p', { class: 'notice' }, t('This needs a public address with HTTPS. This server’s address is {url}.', { url: d.host || location.origin })));
    const change = (body, ask) => async () => {
      if (ask && !(await confirmBox(ask))) return;
      try { const r = await post('/api/admin/roost', body); draw(r, r.outcome); } catch (e) { toast(errorText(e), 'error'); }
    };
    const listed = h('input', { type: 'checkbox', checked: d.listed });
    const listedRow = h('label', { class: 'row small-gap' }, listed, h('span', null, t('Show this server in Dyson-Roost’s public list')));
    const warn = [
      d.legalReady ? null : h('p', { class: 'notice' }, t('There is no legal notice yet, and Dyson-Roost needs one: Admin → School settings → Legal notice.')),
      d.schools > 1 ? h('p', { class: 'small muted' }, t('Several schools share this server, so they share this badge.')) : null,
    ];
    const pages = h('p', { class: 'small' }, t('The pages Dyson-Roost reads:'), ' ', h('a', { href: '/privacy', target: '_blank', rel: 'noopener' }, t('Privacy notice')), ' · ', h('a', { href: '/legal', target: '_blank', rel: 'noopener' }, t('Legal notice')));
    if (!d.on) {
      const on = h('button', { class: 'btn primary', type: 'button' }, t('Turn on'));
      on.addEventListener('click', busy(on, change({ on: true, listed: listed.checked })));
      return box.replaceChildren(title, ...about,
        h('p', null, t('What is sent: this server’s address, {host}. No names and nothing from the school’s data. Anyone can see the level. The details open only with your private link.', { host: d.host })),
        ...warn, pages, listedRow, h('div', { class: 'row wrap' }, on));
    }
    listed.addEventListener('change', change({ on: true, listed: listed.checked }));
    const L = roostLevels();
    const r = d.result;
    const level = r?.tier && L[r.tier]
      ? h('p', null, h('a', { class: 'oss-badge', href: d.page, target: '_blank', rel: 'noopener noreferrer' }, h('span', { class: 'oss-name' }, t('Dyson-Roost: this server')), h('span', { class: 'oss-value ' + L[r.tier][1] }, L[r.tier][0])),
        r.checkedAt ? h('span', { class: 'small muted' }, ' ', t('Checked {date}', { date: fmtDate(r.checkedAt) }), r.nextCheck ? ' · ' + t('Next check {date}', { date: fmtDate(r.nextCheck) }) : '') : null)
      : h('p', { class: 'muted' }, d.known === false ? t('Dyson-Roost does not know this server yet. Choose “Check again”.') : t('The first check is running. Look again in a few minutes.'));
    // 1.37.1: the project's result, which every school shares and the sign-in page shows beside the server's
    const pr = d.project;
    const code = pr && L[pr.tier] ? h('p', null, h('a', { class: 'oss-badge', href: pr.url, target: '_blank', rel: 'noopener noreferrer' }, h('span', { class: 'oss-name' }, t('Dyson-Roost: the code')), h('span', { class: 'oss-value ' + L[pr.tier][1] }, `${L[pr.tier][0]} · ${pr.score} / 100`)),
      h('span', { class: 'small muted' }, ' ', t('The same for every school. Your sign-in page shows both.'))) : null;
    const again = h('button', { class: 'btn ghost', type: 'button' }, '🔄 ', t('Check again'));
    again.addEventListener('click', busy(again, async () => { try { const x = await post('/api/admin/roost/check'); draw(x, x.outcome); } catch (e) { toast(errorText(e), 'error'); } }));
    const fresh = h('button', { class: 'btn ghost', type: 'button' }, t('New private link'));
    fresh.addEventListener('click', busy(fresh, async () => {
      if (!(await confirmBox(t('The old private link stops working. Make a new one?')))) return;
      try { draw(await post('/api/admin/roost/key')); toast(t('Done.')); } catch (e) { toast(errorText(e), 'error'); }
    }));
    const off = h('button', { class: 'btn ghost', type: 'button' }, t('Turn off'));
    off.addEventListener('click', busy(off, change({ on: false }, t('Dyson-Roost then removes this server and its results at its next check. Turn it off?'))));
    const snippet = `<a href="${d.page}"><img src="${d.badge}" alt="Dyson-Roost: ${d.host}"></a>`;
    box.replaceChildren(title, ...about, level, code,
      msg ? h('p', { class: 'notice' + (msg[1] === 'error' ? ' error' : '') }, msg[0]) : null,
      ...warn,
      h('h3', null, t('Your private link')),
      h('p', { class: 'small' }, t('It shows every result and what to improve. Keep it like a password: anyone who has it can see where this server is weak.')),
      d.privateLink ? copyBox(t('Your private link'), d.privateLink) : null,
      h('h3', null, t('Badge for your website')),
      h('p', { class: 'small' }, t('Paste this code where the badge should appear. It shows the level only. Visitors’ browsers then fetch the picture from Dyson-Roost.')),
      copyBox(t('Badge for your website'), snippet, 3),
      pages, listedRow,
      h('div', { class: 'row wrap' }, again, fresh, off));
  };
  get('/api/admin/roost?refresh=1').then((d) => draw(d)).catch(() => box.remove());
  box.append(title, h('p', { class: 'muted' }, '…'));
  return box;
}
