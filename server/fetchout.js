// Requests this server makes to other websites (1.20.0). Only to hosts named by the caller; redirects are
// followed one at a time, and each new address is checked before it is asked (fetch's own "follow" would
// ask first and check afterwards). Answers are read up to a size limit, so a huge answer cannot fill memory.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

// 1.30.2: how the server names itself to book catalogues (the HTTP User-Agent header) – not a user name.
export const CLIENT_NAME = 'DysonNestbox (school library; https://codeberg.org/ndovu09/dyson-nestbox)';

const err = (code, msg = code) => Object.assign(new Error(msg), { code });

/**
 * fetchOut(url, { hosts, maxBytes, timeoutMs, accept }) → Buffer.
 * `hosts`: the host names this request (and any redirect) may go to. Errors carry a `code`:
 * not_found (404), network (anything else), too_large, host_not_allowed.
 */
export async function fetchOut(url, { hosts, maxBytes = 5 * 1024 * 1024, timeoutMs = 30000, accept = '*/*' } = {}) {
  const list = hosts || [];
  const ok = (h) => list.some((x) => (x.startsWith('.') ? h.endsWith(x) : h === x)); // '.archive.org' = any host under it
  let u = new URL(url);
  const deadline = AbortSignal.timeout(timeoutMs);
  for (let hop = 0; hop < 4; hop++) {
    if (u.protocol !== 'https:' || !ok(u.hostname)) throw err('host_not_allowed', u.hostname);
    let res;
    try {
      res = await fetch(u, { headers: { 'User-Agent': CLIENT_NAME, Accept: accept }, redirect: 'manual', signal: deadline });
    } catch (e) { throw err('network', e.message); }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      u = new URL(res.headers.get('location'), u);
      try { await res.body?.cancel(); } catch {}
      continue;
    }
    if (res.status === 404 || res.status === 410) throw err('not_found');
    if (!res.ok) throw err('network', 'http_' + res.status);
    const len = Number(res.headers.get('content-length') || 0);
    if (len > maxBytes) { try { await res.body?.cancel(); } catch {} throw err('too_large'); }
    const parts = []; let size = 0;
    for await (const chunk of res.body) {
      size += chunk.length;
      if (size > maxBytes) throw err('too_large');
      parts.push(Buffer.from(chunk));
    }
    return Buffer.concat(parts);
  }
  throw err('network', 'too_many_redirects');
}
