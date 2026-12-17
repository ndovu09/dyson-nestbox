// Fuzz target: Markdown (server/markdown.js renderMarkdown, used for guides, notices and the school's own pages)
// never produces scripts, active elements, event handlers or javascript:/data: links.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { renderMarkdown, webLinksOnly } from '../../server/markdown.js';
import { must } from '../check.js';

/**
 * An address as a browser reads it out of an attribute: entities are decoded once (so "&amp;" is "&", "&#9;" a tab
 * and "&colon;" a colon), then tabs, newlines and control characters are ignored.
 * 1.35.2: before this the rule threw every entity away, so the harmless relative address "jav&amp;ascript:…" (a "&"
 * the author typed, which no browser takes for a script) was read as "javascript:…" and reported – a false alarm
 * that a random seed met in the test run of 17 December 2026 (FUZZ_SEED=770509152).
 */
export function browserReads(href) {
  const char = (n) => (n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '\ufffd');
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", colon: ':', Tab: '\t', NewLine: '\n' };
  return String(href)
    .replace(/&#x([0-9a-f]+);?|&#(\d+);?|&(amp|lt|gt|quot|apos|colon|Tab|NewLine);/gi, (m, hex, dec, name) => {
      if (hex) return char(parseInt(hex, 16));
      if (dec) return char(parseInt(dec, 10));
      return named[name] ?? named[Object.keys(named).find((k) => k.toLowerCase() === name.toLowerCase())] ?? m;
    })
    .replace(/[\s\0-\x1f\x7f]/g, '');
}

// The renderer's own link rule (the docs pages use the same first two checks before mapping relative links).
const link = webLinksOnly;

export function fuzz(data) {
  const { html } = renderMarkdown(data.toString('utf8'), link);
  must(typeof html === 'string', 'Markdown: returns HTML text');
  must(!/<(script|svg|iframe|img|object|embed|style|form|input|math|base|meta|link)\b/i.test(html), 'Markdown: no active or embedded elements');
  for (const tag of html.match(/<[a-z][^>]*>/gi) || []) must(!/\son[a-z]+\s*=/i.test(tag), `Markdown: no event handler in ${tag.slice(0, 80)}`);
  for (const [, href] of html.matchAll(/(?:href|src)="([^"]*)"/gi)) {
    must(!/^(javascript|data|vbscript):/i.test(browserReads(href)), `Markdown: no script link (${href.slice(0, 80)})`);
  }
}
