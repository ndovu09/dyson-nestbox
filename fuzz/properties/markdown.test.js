// Property-based test (fast-check, 1.34.0): whatever a teacher or pupil types, the Markdown shown to others never
// contains active or embedded elements, event handlers or script links. The same rules as the Jazzer.js target
// fuzz/targets/markdown.js, here with text built from the pieces an attacker would combine.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { renderMarkdown, webLinksOnly } from '../../server/markdown.js';

const piece = fc.oneof(
  fc.string({ maxLength: 8 }),
  fc.constantFrom('<script>', '</script>', '<img src=x onerror=alert(1)>', '<svg onload=x>', '<iframe>', '<a href="',
    '[', ']', '(', ')', '](', '![', 'javascript:', 'JaVaScRiPt:', 'data:text/html,', 'vbscript:', '&#106;', '&colon;',
    '\t', '\n', '\n\n', '\0', '\x1f', '"', "'", '`', '**', '_', '# ', '> ', '- ', '1. ', '|', '---', 'https://example.org',
    'onmouseover=', ' on', '=', '<', '>', '&', '\\'),
);

test('rendered Markdown never carries scripts, embeds, handlers or script links', () => {
  fc.assert(fc.property(fc.array(piece, { maxLength: 40 }), (parts) => {
    const { html } = renderMarkdown(parts.join(''), webLinksOnly);
    assert.equal(typeof html, 'string');
    assert.doesNotMatch(html, /<(script|svg|iframe|img|object|embed|style|form|input|math|base|meta|link)\b/i);
    for (const tag of html.match(/<[a-z][^>]*>/gi) || []) assert.doesNotMatch(tag, /\son[a-z]+\s*=/i);
    for (const [, href] of html.matchAll(/(?:href|src)="([^"]*)"/gi)) {
      const plain = href.replace(/&#x?[0-9a-f]+;|&[a-z]+;|[\s\0-\x1f\x7f]/gi, '');
      assert.doesNotMatch(plain, /^(javascript|data|vbscript):/i);
    }
  }), { numRuns: 1000 });
});
