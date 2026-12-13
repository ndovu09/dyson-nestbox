// A small, safe Markdown renderer for the built-in documentation (/docs). All text is
// escaped; only the Markdown below becomes HTML, so a document can never inject scripts.
// Supports headings, paragraphs, lists (nested), code blocks, tables, quotes, rules,
// links, images (shown as links), **bold**, *italic*, `code`; comment lines are hidden and "## Heading {#anchor}"
// fixes a heading's anchor (1.33.0).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const slugify = (s) => String(s).toLowerCase().replace(/<[^>]+>/g, '').normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-');

function inline(text, link) {
  // Protect code spans first so nothing inside them is formatted.
  const codes = [];
  let s = String(text).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  // A few HTML tags used for layout on code-hosting sites (README files) are dropped, keeping
  // their text. Everything else is escaped and shown as text.
  s = s.replace(/<\/?(p|h[1-6]|img|a|b|i|br|div|span|sub|sup|details|summary|center)(\s[^>]*)?\/?>/gi, ' ').replace(/ {2,}/g, ' ');
  s = esc(s);
  // 1.31.1: a link target holding a control character is never a link (found by fuzzing: "j", NUL bytes, then
  // "avascript:" got past the "no javascript:" check, and browsers ignore some control characters in addresses).
  const target = (url) => (/[\u0000-\u001f\u007f]/.test(url) ? null : link(url.replace(/&amp;/g, '&')));
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, alt, url) => {
    const href = target(url);
    return href ? `<a href="${esc(href)}">🖼 ${alt || 'image'}</a>` : alt;
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, label, url) => {
    const href = target(url);
    if (!href) return label;
    const ext = /^https?:/.test(href);
    return `<a href="${esc(href)}"${ext ? ' rel="noopener noreferrer"' : ''}>${label}</a>`;
  });
  s = s.replace(/(^|[\s(])(https:\/\/[^\s<)]+[^\s<).,;:!?])/g, (_, pre, url) => `${pre}<a href="${url}" rel="noopener noreferrer">${url}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^\w*])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>').replace(/(^|[^\w])_([^_\s][^_]*?)_(?!\w)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[Number(i)])}</code>`);
}

/** The default link rule (1.31.1): web, mail, in-page and same-site links; any other scheme is dropped. */
export function webLinksOnly(url) {
  if (/^(https?:|mailto:)/i.test(url) || url.startsWith('#') || url.startsWith('/')) return url;
  return /^[a-z][a-z0-9+.-]*:/i.test(url) ? null : url;
}

/**
 * @param {string} md       Markdown text
 * @param {(url: string) => string|null} link  maps a link target to an href (or null to drop it)
 * @returns {{ html: string, title: string, headings: {level:number,id:string,text:string}[] }}
 */
export function renderMarkdown(md, link = webLinksOnly) {
  // 1.31.1: NUL becomes U+FFFD, as CommonMark and browsers do; it also marks code spans inside inline().
  const lines = String(md).replace(/\u0000/g, '\ufffd').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  const headings = [];
  let title = '';
  let i = 0;
  const isTableSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
  const listRe = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;

  function list(start) {
    // Collect lines that belong to the list (items, their continuations, nested lists).
    const base = listRe.exec(lines[start])[1].length;
    const ordered = /\d/.test(listRe.exec(lines[start])[2]);
    const items = [];
    let j = start;
    while (j < lines.length) {
      const l = lines[j];
      const m = listRe.exec(l);
      if (m && m[1].length === base) { items.push([m[3]]); j++; continue; }
      if (!l.trim()) {
        const next = lines[j + 1];
        if (next !== undefined && (listRe.exec(next)?.[1].length >= base || /^\s{2,}\S/.test(next)) && items.length) { items.at(-1).push(''); j++; continue; }
        break;
      }
      if (/^\s+\S/.test(l) && items.length && (l.length - l.trimStart().length) > base) { items.at(-1).push(l.slice(Math.min(base + 2, l.length - l.trimStart().length))); j++; continue; }
      if (!m && items.length && !/^(#|```|>|\|)/.test(l.trim())) { items.at(-1).push(l.trim()); j++; continue; }
      break;
    }
    const tag = ordered ? 'ol' : 'ul';
    const html = items.map((it) => {
      const first = [];
      let k = 0;
      while (k < it.length && it[k].trim() && !listRe.test(it[k])) { first.push(it[k].trim()); k++; }
      const rest = it.slice(k).join('\n').trim();
      let text = first.join(' ');
      let check = '';
      const cm = /^\[( |x|X)\]\s+(.*)$/.exec(text);
      if (cm) { check = cm[1] === ' ' ? '☐ ' : '☑ '; text = cm[2]; }
      return `<li>${check}${inline(text, link)}${rest ? renderMarkdown(rest, link).html : ''}</li>`;
    }).join('');
    out.push(`<${tag}>${html}</${tag}>`);
    return j;
  }

  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    // 1.33.0: a line that is only an HTML comment is a note for writers and translators (e.g. which English text a
    // translation was made from), never shown.
    if (/^\s*<!--.*-->\s*$/.test(l)) { i++; continue; }
    const fence = /^\s*```\s*([\w+-]*)/.exec(l);
    if (fence) {
      const buf = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code${fence[1] ? ` class="lang-${esc(fence[1])}"` : ''}>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }
    const hm = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l);
    if (hm) {
      const level = hm[1].length;
      // 1.33.0: "## Titre {#english-anchor}" keeps a fixed anchor, so a link into a guide (from the app) works in every
      // language. Only lower-case letters, digits and dashes are accepted as an anchor.
      const fixed = /^(.*?)\s*\{#([a-z0-9][a-z0-9-]{0,80})\}$/.exec(hm[2]);
      const head = fixed ? fixed[1] : hm[2];
      const html = inline(head, link);
      const id = fixed ? fixed[2] : slugify(head);
      if (level === 1 && !title) title = head.replace(/[*_`]/g, '');
      headings.push({ level, id, text: head.replace(/[*_`]/g, '') });
      out.push(`<h${level} id="${esc(id)}">${html}</h${level}>`);
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (/^\s*>/.test(l)) {
      const buf = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote>${renderMarkdown(buf.join('\n'), link).html}</blockquote>`);
      continue;
    }
    if (l.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = cells(l);
      const align = cells(lines[i + 1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : ''));
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]));
      const td = (tag, c, k) => `<${tag}${align[k] ? ` style="text-align:${align[k]}"` : ''}>${inline(c, link)}</${tag}>`;
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c, k) => td('th', c, k)).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, k) => td('td', c, k)).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (listRe.test(l)) { i = list(i); continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(\s*```|#{1,6}\s|\s*>)/.test(lines[i]) && !listRe.test(lines[i]) && !(lines[i].includes('|') && isTableSep(lines[i + 1] || ''))) buf.push(lines[i++].trim());
    out.push(`<p>${inline(buf.join(' '), link)}</p>`);
  }
  return { html: out.join('\n'), title, headings };
}
