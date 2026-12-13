// Fuzz target: Markdown (server/markdown.js renderMarkdown, used for guides, notices and the school's own pages)
// never produces scripts, active elements, event handlers or javascript:/data: links.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { renderMarkdown, webLinksOnly } from '../../server/markdown.js';
import { must } from '../check.js';

// The renderer's own link rule (the docs pages use the same first two checks before mapping relative links).
const link = webLinksOnly;

export function fuzz(data) {
  const { html } = renderMarkdown(data.toString('utf8'), link);
  must(typeof html === 'string', 'Markdown: returns HTML text');
  must(!/<(script|svg|iframe|img|object|embed|style|form|input|math|base|meta|link)\b/i.test(html), 'Markdown: no active or embedded elements');
  for (const tag of html.match(/<[a-z][^>]*>/gi) || []) must(!/\son[a-z]+\s*=/i.test(tag), `Markdown: no event handler in ${tag.slice(0, 80)}`);
  for (const [, href] of html.matchAll(/(?:href|src)="([^"]*)"/gi)) {
    // What a browser ignores in an address: entities decoded away, tabs, newlines and control characters.
    const plain = href.replace(/&#x?[0-9a-f]+;|&[a-z]+;|[\s\0-\x1f\x7f]/gi, '');
    must(!/^(javascript|data|vbscript):/i.test(plain), `Markdown: no script link (${href.slice(0, 80)})`);
  }
}
