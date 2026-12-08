// Translating messages (1.24.0) with a translation engine the school runs itself (LibreTranslate, set with
// LIBRETRANSLATE_URL). A parent or teacher taps "Translate" under a message, a news item or a form; the text goes from
// this server to the school's own engine and back – never to an outside service. Nothing is translated unless someone
// asks, and the original is always one tap away. Translations are kept 30 days so the same text is not sent twice.
// Machine translation makes mistakes: every translation is marked as one.
// SPDX-License-Identifier: EUPL-1.2
import { createHash } from 'node:crypto';
import { fail, readJson } from '../http.js';
import { requireUser } from '../perms.js';

const MAX_CHARS = 5000;
const sha = (s) => createHash('sha256').update(s).digest('hex');

/** One request to the engine: JSON in and out, a time limit, no redirects, at most 1 MB back. */
async function ask(cfg, path, body) {
  const res = await fetch(cfg.translateUrl + path, {
    method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
    body: body ? JSON.stringify(cfg.translateKey ? { ...body, api_key: cfg.translateKey } : body) : undefined,
  });
  const text = await res.text();
  if (text.length > 1024 * 1024) throw new Error('too_large');
  if (!res.ok) throw new Error('http_' + res.status);
  return JSON.parse(text);
}

export function register(r, app) {
  const { cfg } = app;
  const call = (path, body) => (app.translateFetch ? app.translateFetch(path, body) : ask(cfg, path, body)); // tests replace the engine
  let langs = null, langsAt = 0;
  async function languages() {
    if (!cfg.translateUrl && !app.translateFetch) return [];
    if (langs && Date.now() - langsAt < 3600000) return langs;
    try {
      const list = await call('/languages');
      langs = [...new Set((Array.isArray(list) ? list : []).map((x) => String(x.code || '').toLowerCase()).filter((x) => /^[a-z]{2,3}(-[a-z]+)?$/i.test(x)))];
    } catch (e) {
      console.error('translate: /languages failed', e.message);
      langs = langs || [];
    }
    langsAt = Date.now();
    return langs;
  }
  app.translateLanguages = languages;

  r.get('/api/translate/languages', async (ctx) => {
    requireUser(ctx);
    const l = ctx.demo ? [] : await languages();
    return { on: l.length > 0, langs: l };
  });
  r.post('/api/translate', async (ctx) => {
    const u = requireUser(ctx);
    if (ctx.demo) fail(403, 'not_available_in_demo');
    const b = await readJson(ctx.req);
    const text = String(b.text || '').trim();
    if (!text) fail(400, 'text_needed');
    if (text.length > MAX_CHARS) fail(400, 'text_too_long', { max: MAX_CHARS });
    const l = await languages();
    if (!l.length) fail(503, 'translate_off');
    const to = String(b.to || '').toLowerCase();
    if (!l.includes(to)) fail(400, 'language_not_available', { langs: l });
    const key = sha(`${to}\n${text}`);
    const hit = ctx.db.get('SELECT text FROM translations WHERE hash = ?', key);
    if (hit) { try { return { ...JSON.parse(hit.text), cached: true }; } catch { /* fetch again */ } }
    if (!app.limiter.hit('translate:' + u.id, 300, 24 * 3600000)) fail(429, 'too_many_requests');
    let out;
    try {
      const res = await call('/translate', { q: text, source: 'auto', target: to, format: 'text' });
      out = { text: String(res.translatedText ?? ''), from: res.detectedLanguage?.language || null };
    } catch (e) {
      console.error('translate failed', e.message);
      fail(502, 'translate_failed');
    }
    if (!out.text) fail(502, 'translate_failed');
    ctx.db.run('INSERT OR REPLACE INTO translations(hash, text) VALUES (?,?)', key, JSON.stringify(out));
    return out;
  });
}

/** Sweep: translations kept 30 days. */
export function sweepTranslations(db) {
  return Number(db.run('DELETE FROM translations WHERE created_at <= ?', new Date(Date.now() - 30 * 86400000).toISOString()).changes);
}
