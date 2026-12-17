// Server status for admins (1.29.0): is the server keeping up, and does it have room left? Measured by
// server/monitor.js every 10 seconds; this page refreshes every 15 seconds while it is open.
// Charts are drawn here as plain SVG (no outside libraries): one chart per measure, each with its own axis,
// a hover line that shows the values, and a table view of the same numbers for screen readers.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, fmtBytes, fmtTime, state } from '../core.js';
import { adminNav, needs2fa } from './admin.js';

const SVG = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, ...kids) => { const el = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v); el.append(...kids); return el; };
const ICON = { ok: '✅', warn: '⚠️', bad: '⛔', unknown: '❔' };
const mbit = (bytesPerSec) => (bytesPerSec == null ? null : (bytesPerSec * 8) / 1e6);
const pct = (x) => (x == null ? '—' : `${Math.round(x)} %`);
const two = (n) => String(n).padStart(2, '0');
const clock = (ms) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}`; };

let timer = null;

export async function statusPage(main) {
  clearInterval(timer);
  main.append(h('h1', null, state.me?.user?.role === 'it' ? t('IT admin') : t('School admin')), adminNav('status'));
  let d;
  try { d = await get('/api/admin/status'); } catch (e) { return needs2fa(main, e); }
  let range = 60; // minutes shown: 60 or 24 × 60
  const top = h('div');
  const cards = h('div', { class: 'health-grid' });
  const charts = h('div', { class: 'status-charts' });
  const rangeBtns = [[60, t('Last hour')], [1440, t('Last 24 hours')]].map(([m, label]) => {
    const b = h('button', { class: 'tab' + (m === range ? ' on' : ''), type: 'button', 'aria-pressed': String(m === range) }, label);
    b.addEventListener('click', () => { range = m; rangeBtns.forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); draw(); });
    return b;
  });
  const foot = h('p', { class: 'small muted' });
  main.append(
    h('p', { class: 'muted' }, t('How busy the server is and how much room it has left. Watch it during parents’ evenings and live lessons, when many people use Dyson-Nestbox at once. Numbers only – nothing about any person.')),
    top, cards,
    h('div', { class: 'row between wrap' }, h('h2', null, t('Over time')), h('nav', { class: 'tabs', 'aria-label': t('Time range') }, rangeBtns)),
    charts, advice(), foot);

  function draw() {
    const st = d.status, n = d.now || {};
    const worst = ['bad', 'warn'].find((l) => Object.values(st).some((x) => x.level === l)) || 'ok';
    top.replaceChildren(h('p', { class: `notice ${worst === 'ok' ? '' : worst}` }, ICON[worst], ' ',
      worst === 'ok' ? t('The server is keeping up well.') : worst === 'warn' ? t('The server is busy or getting full (marked ⚠️). Keep an eye on it.') : t('The server needs attention now (marked ⛔). See the advice below.')));
    const card = (icon, title, value, line, level = 'ok') => h('div', { class: `card health ${level}` }, h('h2', { class: 'h3' }, ICON[level] || '', ' ', icon, ' ', title), h('p', { class: 'status-big' }, value), line ? h('p', { class: 'small muted' }, line) : null);
    const free = n.diskFree != null ? fmtBytes(n.diskFree) : '—';
    const liveNow = d.school?.liveLessons || [];
    const signed = d.school?.signedIn || {};
    cards.replaceChildren(
      card('⚙️', t('Processor'), pct(st.cpu.value), t('Average of the last 10 minutes, all {n} cores. Dyson-Nestbox itself: {p}.', { n: d.cores, p: pct(n.proc) }), st.cpu.level),
      card('🧠', t('Memory'), pct(st.memory.value), t('Of {total} in use. Dyson-Nestbox itself: {p}.', { total: fmtBytes(n.memTotal || 0), p: fmtBytes(n.procMem || 0) }), st.memory.level),
      card('💾', t('Disk space'), free, n.diskTotal ? t('{p} free of {total}.', { p: pct(st.disk.value), total: fmtBytes(n.diskTotal) }) + (d.sizes ? ' ' + t('Database {db}, files {files}, backups {backups}.', { db: fmtBytes(d.sizes.database), files: fmtBytes(d.sizes.files), backups: fmtBytes(d.sizes.backups) }) : '') : t('Not available on this system.'), st.disk.level),
      card('⏱', t('Response'), st.loop.value == null ? '—' : `${Math.round(st.loop.value)} ms`, t('How late Dyson-Nestbox answers because it is busy (the slowest moments of the last 10 minutes). Under 200 ms is fine.'), st.loop.level),
      card('🌐', t('Network'), n.rx == null ? '—' : `↓ ${mbit(n.rx).toFixed(1)} · ↑ ${mbit(n.tx).toFixed(1)}`, n.rx == null ? t('Not available on this system.') : t('Mbit/s in and out of the whole server now. Video through the school’s TURN server shows here.')),
      card('👥', t('People now'), String(n.people ?? '—'), t('Signed in on this server in the last 5 minutes. In this school: {list}.', { list: Object.entries(signed).map(([r, k]) => `${roleName(r)} ${k}`).join(', ') || '0' }) + ' ' + t('In live lessons: {a}. In video meetings: {b}.', { a: n.live?.people ?? 0, b: n.calls?.people ?? 0 }) + (liveNow.length ? ' ' + t('Live now: {classes}.', { classes: liveNow.join(', ') }) : '')));
    const from = Date.now() - range * 60000;
    const pts = d.minutes.filter((m) => m.t >= from);
    charts.replaceChildren(
      chartBox(t('Processor (%)'), pts, [{ key: 'cpu', name: t('Whole server') }, { key: 'proc', name: t('Dyson-Nestbox') }], { max: 100, warn: d.limits.cpu.warn, unit: ' %' }),
      chartBox(t('Memory in use (%)'), pts, [{ key: 'mem', name: t('Whole server') }], { max: 100, warn: d.limits.memory.warn, unit: ' %' }),
      chartBox(t('Network (Mbit/s)'), pts.map((m) => ({ ...m, rxM: mbit(m.rx), txM: mbit(m.tx) })), [{ key: 'rxM', name: t('In') }, { key: 'txM', name: t('Out') }], { unit: ' Mbit/s', digits: 1 }),
      chartBox(t('People'), pts, [{ key: 'people', name: t('Signed in') }, { key: 'live', name: t('In live lessons') }, { key: 'calls', name: t('In video meetings') }], { unit: '' }),
      chartBox(t('Requests a minute'), pts, [{ key: 'req', name: t('Requests') }], { unit: '' }),
      chartBox(t('Response delay (ms)'), pts, [{ key: 'loop', name: t('Delay') }], { warn: d.limits.loopDelay.warn, unit: ' ms' }));
    foot.textContent = t('Updated {time}. Server running since {since} · Node {node} · {platform}.', { time: fmtTime(new Date().toISOString()), since: fmtTime(d.startedAt), node: d.node, platform: d.platform });
  }
  draw();
  // Refresh every 15 seconds: only the new minutes are fetched.
  timer = setInterval(async () => {
    if (!main.isConnected) return clearInterval(timer);
    try {
      const last = d.minutes.at(-1)?.t || 0;
      const fresh = await get(`/api/admin/status?since=${last}`);
      fresh.minutes = [...d.minutes, ...fresh.minutes].slice(-1440);
      d = fresh;
      draw();
    } catch { /* keep the last numbers; try again */ }
  }, 15000);
}

const roleName = (r) => ({ pupil: t('pupils'), parent: t('parents'), teacher: t('teachers'), admin: t('admins'), support: t('support staff'), specialist: t('specialists') }[r] || r);

function advice() {
  return h('details', { class: 'card stack small-gap' }, h('summary', null, h('strong', null, '💡 ', t('What to do when the server is busy or full'))),
    h('ul', { class: 'stack small-gap' },
      h('li', null, h('strong', null, t('Disk nearly full:')), ' ', t('check that backups are copied off the server and old ones are deleted (BACKUP_DAYS), then make the disk bigger with your hosting provider. Dyson-Nestbox stops accepting uploads when the disk is full.')),
      h('li', null, h('strong', null, t('Processor or response high during live lessons:')), ' ', t('the server only passes on set-up messages, so it is rarely the cause – unless the TURN server runs on the same machine and relays the video. Then the network figures are high too: give the server more bandwidth and processors, or run TURN on its own machine.')),
      h('li', null, h('strong', null, t('High during parents’ evenings:')), ' ', t('many families booking and joining at the same time. It passes; if the response stays above 1 second, choose a larger server.')),
      h('li', null, h('strong', null, t('Memory high:')), ' ', t('restart Dyson-Nestbox at a quiet time (sudo systemctl restart nestbox). If it fills up again, choose a server with more memory.'))),
    h('p', { class: 'small muted' }, t('Admins get an email when the disk is nearly full or the processor or memory stays very high for 10 minutes – at most once every 6 hours.')));
}

/**
 * One line chart: time along the bottom, one value axis, a dashed line at the "warn" level, a legend for two or more
 * series, a hover line with the values, and the same numbers as a table for screen readers.
 */
function chartBox(title, pts, series, { max = null, warn = null, unit = '', digits = 0 } = {}) {
  const xs = pts.map((p) => p.t);
  const all = series.flatMap((sr) => pts.map((p) => p[sr.key]).filter((v) => v != null));
  const { top, step } = niceScale(max ?? Math.max(1, ...all, warn ?? 0));
  const tickDigits = Number.isInteger(step) ? 0 : 1;
  const ticks = [0, 1, 2, 3, 4].map((i) => fmt(step * i, tickDigits));
  // drawn about 300–500 px wide, so 12 units ≈ 11–17 px text; the left margin fits the longest tick label
  const W = 340, H = 170, L = 12 + 7 * Math.max(...ticks.map((x) => x.length)), R = 8, T = 8, B = 22;
  const x = (tm) => (xs.length > 1 ? L + ((tm - xs[0]) / (xs.at(-1) - xs[0])) * (W - L - R) : L);
  const y = (v) => T + (1 - v / top) * (H - T - B);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'status-chart', role: 'img', 'aria-label': title });
  // Grid and axis labels (recessive)
  for (let i = 0; i <= 4; i++) {
    const v = step * i;
    svg.append(s('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }), s('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }, ticks[i]));
  }
  if (xs.length > 1) for (const f of [0, 0.5, 1]) { const tm = xs[0] + f * (xs.at(-1) - xs[0]); svg.append(s('text', { x: x(tm), y: H - 6, 'text-anchor': f === 0 ? 'start' : f === 1 ? 'end' : 'middle', class: 'axis' }, clock(tm))); }
  if (warn != null && warn < top) svg.append(s('line', { x1: L, x2: W - R, y1: y(warn), y2: y(warn), class: 'warn-line' }));
  series.forEach((sr, i) => {
    let d = '', pen = false;
    for (const p of pts) { const v = p[sr.key]; if (v == null) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(v).toFixed(1)}`; pen = true; }
    if (d) svg.append(s('path', { d, class: `series s${i + 1}` }));
  });
  if (pts.length < 2) svg.append(s('text', { x: (W + L) / 2, y: H / 2, 'text-anchor': 'middle', class: 'axis' }, t('Collecting the first minutes…')));
  // Hover: a vertical line and the values at that minute
  const hover = s('line', { y1: T, y2: H - B, class: 'hover-line', visibility: 'hidden' });
  svg.append(hover);
  const tip = h('div', { class: 'status-tip hidden', role: 'presentation' });
  const box = h('figure', { class: 'card status-chart-box' },
    h('figcaption', null, h('strong', null, title),
      series.length > 1 ? h('div', { class: 'status-legend small' }, series.map((sr, i) => h('span', null, h('i', { class: `dot s${i + 1}`, 'aria-hidden': 'true' }), ' ', sr.name))) : null),
    h('div', { class: 'status-plot' }, svg, tip),
    h('details', { class: 'small' }, h('summary', null, t('Show as a table')), table(pts, series, digits, unit)));
  svg.addEventListener('pointermove', (e) => {
    if (!pts.length) return;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const p = pts.reduce((a, b) => (Math.abs(x(b.t) - px) < Math.abs(x(a.t) - px) ? b : a));
    hover.setAttribute('x1', x(p.t)); hover.setAttribute('x2', x(p.t)); hover.setAttribute('visibility', 'visible');
    tip.replaceChildren(h('strong', null, clock(p.t)), ...series.map((sr, i) => h('div', null, h('i', { class: `dot s${i + 1}`, 'aria-hidden': 'true' }), ' ', sr.name, ': ', p[sr.key] == null ? '—' : fmt(p[sr.key], digits) + unit)));
    tip.classList.remove('hidden');
    tip.style.left = `${Math.min(r.width - 150, Math.max(0, (x(p.t) / W) * r.width + 10))}px`;
  });
  svg.addEventListener('pointerleave', () => { hover.setAttribute('visibility', 'hidden'); tip.classList.add('hidden'); });
  return box;
}
function table(pts, series, digits, unit) {
  const rows = pts.slice(-60).reverse(); // the last hour is enough to read
  return h('table', { class: 'table small' }, h('thead', null, h('tr', null, h('th', null, t('Time ##clock')), series.map((sr) => h('th', null, sr.name)))),
    h('tbody', null, rows.map((p) => h('tr', null, h('td', null, clock(p.t)), series.map((sr) => h('td', null, p[sr.key] == null ? '—' : fmt(p[sr.key], digits) + unit))))));
}
const fmt = (v, digits) => Number(v).toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
/** Four even steps from 0 that cover v, each step a round number (1, 2, 2.5 or 5 × a power of ten). */
function niceScale(v) {
  const raw = v / 4, p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= raw);
  return { top: step * 4, step };
}
