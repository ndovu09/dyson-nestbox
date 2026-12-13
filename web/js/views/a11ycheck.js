// Accessibility check (1.12.0): opens the main pages for your role in a hidden frame, on a phone-sized
// screen (320 px wide) and a computer-sized one, and checks them against the most important WCAG 2.2
// rules that a script can test: nothing scrolls sideways (1.4.10), pictures have a text alternative
// (1.1.1), buttons, links and fields have names (4.1.2, 1.3.1), text has enough contrast (1.4.3),
// things to tap are big enough (2.5.8), headings are in order (1.3.1), the page language is set (3.1.1)
// and ids are unique.
// It needs no extra software and sends nothing anywhere. A person still has to check the rest
// (keyboard use, screen readers, meaning) – see docs/review/accessibility.md.
// Inspired by the automated accessibility checks of every page in Trellis by Aleksandar Gjorgjiev
// (https://github.com/Pen-Tester-ORG/SafeTrellis), which uses axe-core; this is our own smaller checker.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, state, toast } from '../core.js';

const RULES = () => ({
  reflow: ['↔️', t('Scrolls sideways on a narrow screen')],
  alt: ['🖼️', t('Picture without a text alternative')],
  name: ['🏷️', t('Button or link without a name')],
  label: ['✏️', t('Field without a label')],
  contrast: ['🌗', t('Text with too little contrast')],
  target: ['👆', t('Too small to tap (under 24 × 24 px)')],
  headings: ['🔢', t('Headings missing or out of order')],
  lang: ['🌐', t('Page language not set')],
  ids: ['🆔', t('The same id used twice')],
});

function pagesFor(role) {
  const c = state.me?.classes?.[0]?.id;
  if (role === 'parent') return ['/', '/news', '/calendar', '/messages', '/settings', '/privacy', '/packs'];
  const staff = ['/', c && `/class/${c}/approvals`, c && `/class/${c}/tasks`, c && `/class/${c}/pupils`, c && `/class/${c}/markbook`, c && `/class/${c}/vocab`, '/library', '/news', '/calendar', '/toolkit', '/settings', '/privacy'];
  if (role === 'admin') staff.push('/admin', '/admin/health', '/admin/settings', '/admin/consent');
  return staff.filter(Boolean);
}

// ---- Colour helpers ---------------------------------------------------------------------------
function parseColor(s) {
  let m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+%?))?\)/.exec(s);
  if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]];
  m = /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/.exec(s);
  if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] === undefined ? 1 : +m[4]];
  return null;
}
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const blend = (top, under) => { const a = top[3]; return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1]; };
function backgroundOf(el, win) {
  const layers = [];
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
    const cs = win.getComputedStyle(e);
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; // a picture or gradient: cannot judge
    const c = parseColor(cs.backgroundColor);
    if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
  }
  let bg = [255, 255, 255, 1];
  for (const c of layers.reverse()) bg = c[3] >= 1 ? c : blend(c, bg);
  return bg;
}

// ---- The checks, run inside one page --------------------------------------------------------------
export function checkDocument(doc, win) {
  const issues = [];
  const add = (rule, el, detail = '') => issues.push({ rule, what: describe(el), detail });
  const visible = (el) => { const r = el.getBoundingClientRect(); const cs = win.getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[hidden], .hidden, [aria-hidden="true"]'); };
  const nameOf = (el) => {
    const by = el.getAttribute('aria-labelledby');
    const parts = [el.getAttribute('aria-label'), by && by.split(/\s+/).map((id) => doc.getElementById(id)?.textContent).join(' '), el.textContent,
      ...[...el.querySelectorAll('img[alt]')].map((i) => i.alt), el.getAttribute('title'), el.querySelector('svg title')?.textContent, el.value && el.type === 'submit' ? el.value : ''];
    return parts.filter(Boolean).join(' ').trim();
  };
  if (!doc.documentElement.getAttribute('lang')) issues.push({ rule: 'lang', what: '<html>', detail: '' });
  // 1.4.10 Reflow: nothing wider than the screen, except tables and code inside their own scroll box.
  if (doc.documentElement.scrollWidth > win.innerWidth + 1) {
    const wide = [...doc.body.querySelectorAll('*')].filter((e) => visible(e) && e.getBoundingClientRect().right > win.innerWidth + 1 && !e.closest('.table-wrap, pre, .tabs, [data-scroll]'));
    const worst = wide.find((e) => ![...e.children].some((c) => wide.includes(c))) || wide[0];
    if (worst) add('reflow', worst, `${Math.round(doc.documentElement.scrollWidth)} px > ${win.innerWidth} px`);
  }
  for (const img of doc.querySelectorAll('img')) if (!img.hasAttribute('alt') && visible(img)) add('alt', img);
  for (const el of doc.querySelectorAll('button, a[href], [role="button"], [role="tab"], [role="menuitem"]')) if (visible(el) && !nameOf(el)) add('name', el);
  for (const el of doc.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea')) {
    if (!visible(el) && el.type !== 'file') continue;
    if (el.type === 'file') continue; // file pickers are labelled by the button that opens them
    const labelled = el.closest('label') || (el.id && doc.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title');
    if (!labelled) add('label', el, el.getAttribute('placeholder') ? t('only a placeholder') : '');
  }
  // 1.4.3 Contrast of text
  let n = 0;
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, { acceptNode: (node) => (node.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
  const seen = new Set();
  for (let node = walker.nextNode(); node && n < 4000; node = walker.nextNode(), n++) {
    const el = node.parentElement;
    if (!el || seen.has(el) || !visible(el) || el.closest('svg, .qr-box, .sw, [disabled], .toast')) continue;
    seen.add(el);
    const cs = win.getComputedStyle(el);
    if (+cs.opacity < 0.95) continue;
    const fg = parseColor(cs.color), bg = backgroundOf(el, win);
    if (!fg || !bg) continue;
    const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    const r = ratio(fg[3] < 1 ? blend(fg, bg) : fg, bg);
    if (r < need - 0.05) add('contrast', el, `${r.toFixed(2)} : 1 (${t('needs')} ${need})`);
  }
  // 2.5.8 Target size (minimum 24 × 24), except links inside running text
  for (const el of doc.querySelectorAll('button, a[href], input[type=checkbox], input[type=radio], select, [role="button"]')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width >= 24 && r.height >= 24) continue;
    if (el.tagName === 'A' && el.closest('p, li, dd, td, .small, footer, .notice, .hint, label, summary')) continue;
    if (el.closest('label') && (el.type === 'checkbox' || el.type === 'radio')) continue; // the whole label can be tapped
    add('target', el, `${Math.round(r.width)} × ${Math.round(r.height)} px`);
  }
  // 1.3.1 Headings: an h1, and no level skipped
  const hs = [...doc.querySelectorAll('main h1, main h2, main h3, main h4')].filter(visible);
  if (!hs.some((x) => x.tagName === 'H1')) issues.push({ rule: 'headings', what: 'main', detail: t('no h1') });
  let last = 0;
  for (const x of hs) { const lv = +x.tagName[1]; if (last && lv > last + 1) add('headings', x, `h${last} → h${lv}`); last = lv; }
  const ids = {};
  for (const el of doc.querySelectorAll('[id]')) ids[el.id] = (ids[el.id] || 0) + 1;
  for (const [id, c] of Object.entries(ids)) if (c > 1) issues.push({ rule: 'ids', what: '#' + id, detail: `× ${c}` });
  return issues;
}
function describe(el) {
  const cls = [...el.classList].slice(0, 2).map((c) => '.' + c).join('');
  const text = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.getAttribute('src') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  return `<${el.tagName.toLowerCase()}${cls}>${text ? ' “' + text + '”' : ''}`;
}

// ---- Running it over the pages -------------------------------------------------------------------
function loadInFrame(path, width) {
  return new Promise((resolve) => {
    const f = h('iframe', { class: 'a11y-frame', title: t('Page being checked'), 'aria-hidden': 'true', tabindex: '-1' });
    f.style.width = width + 'px'; f.style.height = '800px';
    document.body.append(f);
    let tries = 0;
    f.addEventListener('load', () => {
      const poll = () => {
        const d = f.contentDocument;
        const main = d?.getElementById('main');
        const ready = main && main.children.length && !d.querySelector('.boot');
        if ((ready && tries > 6) || tries > 40) {
          let issues = [];
          try { issues = checkDocument(d, f.contentWindow); } catch (e) { issues = [{ rule: 'name', what: 'error', detail: String(e) }]; }
          f.remove(); resolve(issues);
        } else { tries++; setTimeout(poll, 150); }
      };
      poll();
    });
    f.src = '/?a11ycheck=1#' + path;
  });
}

export async function a11yCheckPage(main) {
  const role = state.me?.user?.role || '';
  const pages = pagesFor(role);
  const status = h('p', { class: 'small muted', role: 'status' });
  const out = h('div', { class: 'stack' });
  const start = h('button', { class: 'btn primary', type: 'button' }, t('Check the pages'));
  main.append(h('p', { class: 'eyebrow' }, t('Accessibility')), h('h1', null, t('Accessibility check')),
    h('p', null, t('Opens the main pages for your role on a phone-sized and a computer-sized screen and checks them against the WCAG 2.2 rules a computer can test. Nothing is sent anywhere.')),
    h('p', { class: 'small muted' }, t('A person still needs to check the rest: using only a keyboard, a screen reader, and whether everything makes sense. See the accessibility review checklist in the documentation.')),
    h('div', { class: 'row wrap' }, start), status, out);
  const run = async () => {
    start.disabled = true; out.replaceChildren();
    const all = [];
    for (const [i, path] of pages.entries()) {
      for (const width of [320, 1280]) {
        status.textContent = t('Checking {page} ({w} px)… {i} of {n}', { page: path, w: width, i: i + 1, n: pages.length });
        for (const x of await loadInFrame(path, width)) all.push({ ...x, path, width });
      }
    }
    // The same problem on both widths is shown once.
    const uniq = [];
    for (const x of all) if (!uniq.some((u) => u.path === x.path && u.rule === x.rule && u.what === x.what)) uniq.push(x);
    status.textContent = uniq.length ? t('{n} things to look at on {p} pages.', { n: uniq.length, p: pages.length }) : t('No problems found on {p} pages. 🎉', { p: pages.length });
    window.__a11y = { done: true, issues: uniq, pages };
    const R = RULES();
    const byRule = Object.keys(R).map((k) => [k, uniq.filter((x) => x.rule === k)]).filter(([, xs]) => xs.length);
    out.replaceChildren(...byRule.map(([k, xs]) => h('details', { class: 'card', open: xs.length < 8 },
      h('summary', null, h('strong', null, R[k][0], ' ', R[k][1]), ' ', h('span', { class: 'pill' }, xs.length)),
      h('ul', { class: 'small' }, xs.slice(0, 60).map((x) => h('li', null, h('code', null, '#' + x.path), ` (${x.width} px) `, x.what, x.detail ? ' – ' + x.detail : ''))))),
    uniq.length ? h('button', { class: 'btn ghost', type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(uniq.map((x) => `${x.rule}\t#${x.path}\t${x.width}px\t${x.what}\t${x.detail}`).join('\n')); toast(t('Copied.')); } catch { toast(t('Could not copy on this device.'), 'error'); }
    } }, '📋 ', t('Copy the results')) : '');
    start.disabled = false;
  };
  start.addEventListener('click', run);
  if (new URLSearchParams(location.hash.split('?')[1] || '').get('run') === '1') run();
}
