// Small HTTP toolkit: router, body reading, cookies, security headers, static files.
//
// DEBUGGING: routes are matched in the order they are registered (app.js), with :name parts as ctx.params.
// readJson() refuses bodies over its limit (413 too_large) and bad JSON (400 bad_json). fail(status, code, extra)
// is the only way a route should refuse something: the code is what the browser shows (web/js/core.js errorText).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export class HttpError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}
export const fail = (status, code, extra) => { throw new HttpError(status, code, extra); };

/** The route's parts against an address's parts: the :named parts it captured, or null when it does not fit. */
export function matchParts(parts, pathname) {
  let segs = pathname.split('/');
  if (segs.length === parts.length + 1 && segs[segs.length - 1] === '') segs = segs.slice(0, -1); // one trailing slash
  if (segs.length !== parts.length) return null;
  const out = {};
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].startsWith(':')) {
      if (!segs[i]) return null;
      out[parts[i].slice(1)] = segs[i];
    } else if (parts[i] !== segs[i]) return null;
  }
  return out;
}

export class Router {
  constructor() { this.routes = []; }
  // 1.30.2: a route is matched part by part ('/api/classes/:id' = "api", "classes", then any one part, called id),
  // not with a regular expression built from the pattern. One trailing slash is allowed, as before.
  add(method, pattern, handler, opts = {}) {
    this.routes.push({ method, pattern, parts: pattern.split('/'), handler, opts });
  }
  get(p, h, o) { this.add('GET', p, h, o); }
  post(p, h, o) { this.add('POST', p, h, o); }
  put(p, h, o) { this.add('PUT', p, h, o); }
  patch(p, h, o) { this.add('PATCH', p, h, o); }
  del(p, h, o) { this.add('DELETE', p, h, o); }
  match(method, pathname) {
    for (const r of this.routes) {
      if (r.method !== method && !(method === 'HEAD' && r.method === 'GET')) continue;
      const raw = matchParts(r.parts, pathname);
      if (raw) {
        const params = {};
        // 1.28.2: a broken %-escape is the caller's mistake (400), not a server error
        try { for (const k in raw) params[k] = decodeURIComponent(raw[k]); } catch { throw new HttpError(400, 'bad_url'); }
        return { ...r, params };
      }
    }
    return null;
  }
}

export function readBody(req, limitBytes) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] || 0);
    if (declared > limitBytes) { reject(new HttpError(413, 'too_large')); req.resume(); return; }
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limitBytes) { reject(new HttpError(413, 'too_large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export async function readJson(req, limit = 1_000_000) {
  const buf = await readBody(req, limit);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString('utf8')); } catch { throw new HttpError(400, 'bad_json'); }
}

export function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    const name = i > 0 ? part.slice(0, i).trim() : '';
    if (!name) continue;
    // 1.33.0: a cookie with a broken %-escape (set by another site on the same domain, or by hand) is kept as written;
    // decodeURIComponent threw, which failed every request from that browser with a server error.
    const raw = part.slice(i + 1).trim();
    try { out[name] = decodeURIComponent(raw); } catch { out[name] = raw; }
  }
  return out;
}

export function setCookie(res, name, value, { maxAge, secure, httpOnly = true, sameSite = 'Lax', path: p = '/' } = {}) {
  let c = `${name}=${encodeURIComponent(value)}; Path=${p}; SameSite=${sameSite}`;
  if (httpOnly) c += '; HttpOnly';
  if (secure) c += '; Secure';
  if (maxAge !== undefined) c += `; Max-Age=${Math.floor(maxAge)}`;
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, c) : c);
}

export function securityHeaders(res, cfg, { sameOriginFrame = false } = {}) {
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    // 1.26.0: safe videos – only the privacy-enhanced YouTube player and Vimeo's player, and only after "play"
    "frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com",
    "img-src 'self' blob: data:",
    "media-src 'self' blob:",
    "connect-src 'self'",
    "style-src 'self'",
    "script-src 'self'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    // 1.12.0: the accessibility check opens pages of this same site in a frame; nothing else may frame them.
    sameOriginFrame ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
    "form-action 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
  ].join('; '));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(), interest-cohort=(), browsing-topics=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', sameOriginFrame ? 'SAMEORIGIN' : 'DENY');
  if (cfg.secureCookies) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}

export function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

export function redirect(res, location) {
  res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mjs': 'text/javascript; charset=utf-8', '.map': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.vtt': 'text/vtt; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.pdf': 'application/pdf',
};

export function serveStatic(req, res, root, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname); } catch { return false; }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(root, rel));
  // Must stay inside root (and not in a sibling folder whose name starts the same way).
  if (!file.startsWith(path.resolve(root) + path.sep)) return false;
  let stat;
  try { stat = fs.statSync(file); } catch { return false; }
  if (!stat.isFile()) return false;
  const ext = path.extname(file);
  // Videos (Pip's guides) can be large: serve them in parts, so they start quickly and can seek.
  if (ext === '.mp4' || ext === '.webm') { sendFileRange(req, res, { filePath: file, mime: MIME[ext], name: path.basename(file), cache: 'public, max-age=86400' }); return true; }
  const etag = '"' + crypto.createHash('sha256').update(`${stat.size}-${stat.mtimeMs}`).digest('hex').slice(0, 16) + '"';
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    ETag: etag,
    // The app's own code and texts are checked on every visit (a quick "not changed" answer when nothing
    // changed), so an update reaches every phone at once; pictures may be kept for an hour.
    'Cache-Control': ['.html', '.js', '.mjs', '.css', '.json', '.webmanifest'].includes(ext) ? 'no-cache' : 'public, max-age=3600',
  };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); res.end(); return true; }
  headers['Content-Length'] = stat.size;
  res.writeHead(200, headers);
  if (req.method === 'HEAD') res.end();
  else fs.createReadStream(file).pipe(res);
  return true;
}

// Serve a stored file with HTTP Range support, so videos can seek.
export function sendFileRange(req, res, { filePath, buffer, source, mime, name, download, cache = 'private, no-store' }) {
  // source (1.9.0): an opened stored file that may be encrypted – { size, stream(start, end) }
  const size = buffer ? buffer.length : source ? source.size : fs.statSync(filePath).size;
  const headers = {
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': cache,
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${String(name || 'file').replace(/[^\w.\-]/g, '_')}"`,
  };
  const range = req.headers.range && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
  if (range) {
    let start = range[1] === '' ? size - Number(range[2]) : Number(range[1]);
    let end = range[1] !== '' && range[2] !== '' ? Number(range[2]) : size - 1;
    if (start < 0) start = 0;
    if (start >= size || end >= size || start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') return res.end();
    if (buffer) return res.end(buffer.subarray(start, end + 1));
    if (source) return source.stream(start, end).on('error', () => res.destroy()).pipe(res);
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...headers, 'Content-Length': size });
  if (req.method === 'HEAD') return res.end();
  if (buffer) return res.end(buffer);
  if (source) { if (!source.size) return res.end(); return source.stream(0, size - 1).on('error', () => res.destroy()).pipe(res); }
  fs.createReadStream(filePath).pipe(res);
}

export function clientIp(req, cfg) {
  if (cfg.trustProxy && req.headers['x-forwarded-for']) {
    // 1.16.1: the right-most entries were added by our own proxies; anything to their left came from the client.
    const list = String(req.headers['x-forwarded-for']).split(',').map((x) => x.trim()).filter(Boolean);
    const ip = list[Math.max(0, list.length - (cfg.proxyHops || 1))];
    if (ip) return ip;
  }
  return req.socket.remoteAddress || '';
}

// Shorten an IP address before it is ever written to a log (privacy by default).
export function shortIp(ip) {
  if (!ip) return '';
  const v4 = ip.replace(/^::ffff:/, '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(v4)) return v4.split('.').slice(0, 3).join('.') + '.0';
  return ip.split(':').slice(0, 3).join(':') + '::';
}

// Is an IP address inside one of the comma-separated CIDR ranges?
export function ipInNetworks(ip, networks) {
  const list = String(networks || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!list.length) return true;
  const v4 = (ip || '').replace(/^::ffff:/, '');
  const toInt = (a) => a.split('.').reduce((n, o) => (n << 8) + Number(o), 0) >>> 0;
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(v4)) return list.some((n) => n === ip);
  return list.some((n) => {
    const [base, bits = '32'] = n.split('/');
    if (!/^\d+\.\d+\.\d+\.\d+$/.test(base)) return false;
    const mask = Number(bits) === 0 ? 0 : (~0 << (32 - Number(bits))) >>> 0;
    return (toInt(v4) & mask) === (toInt(base) & mask);
  });
}
