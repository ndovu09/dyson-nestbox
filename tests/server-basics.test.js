// The server's building blocks (1.33.0): reading requests, files in parts, static files, client addresses, settings
// from the environment, outgoing requests to named hosts, and the built-in documentation pages.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { matchParts, readJson, readBody, parseCookies, setCookie, securityHeaders, serveStatic, sendFileRange, clientIp, shortIp, ipInNetworks, HttpError } from '../server/http.js';
import { loadConfig } from '../server/config.js';
import { fetchOut } from '../server/fetchout.js';
import { resolveDoc, docUrl, serveDocs, REPO_ROOT } from '../server/docs.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-basics-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

/** A throw-away server around one handler; returns a function that asks it. */
async function serve(handler) {
  const server = http.createServer((req, res) => Promise.resolve(handler(req, res)).catch((e) => {
    res.writeHead(e instanceof HttpError ? e.status : 500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: e.code || e.message }));
  }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  after(() => server.close());
  return (p, opts) => fetch(base + p, opts);
}

test('1.33.0: http – route parts, one trailing slash, empty parts refused', () => {
  assert.deepEqual(matchParts(['', 'api', 'books', ':id'], '/api/books/7/'), { id: '7' });
  assert.equal(matchParts(['', 'api', 'books', ':id'], '/api/books/'), null);
  assert.equal(matchParts(['', 'api', 'books'], '/api/films'), null);
  assert.equal(matchParts(['', 'api'], '/api/a/b'), null);
});

test('1.33.0: http – request bodies: size limits (declared and real), empty bodies, broken JSON', async () => {
  const ask = await serve(async (req, res) => {
    const limit = Number(new URL(req.url, 'http://x').searchParams.get('limit') || 1000);
    const body = req.url.startsWith('/raw') ? (await readBody(req, limit)).toString() : await readJson(req, limit);
    res.end(JSON.stringify({ body }));
  });
  assert.deepEqual(await (await ask('/json', { method: 'POST', body: '{"a":1}' })).json(), { body: { a: 1 } });
  assert.deepEqual(await (await ask('/json', { method: 'POST' })).json(), { body: {} });
  assert.equal((await ask('/json', { method: 'POST', body: '{not json' })).status, 400);
  assert.equal((await ask('/json?limit=5', { method: 'POST', body: '{"a":"too long"}' })).status, 413, 'declared length too big');
  const chunked = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('x'.repeat(30))); c.close(); } });
  const r = await ask('/raw?limit=10', { method: 'POST', body: chunked, duplex: 'half' }).catch((e) => e);
  assert.ok(r instanceof Error || r.status === 413, 'a stream longer than the limit is cut off');
});

test('1.33.0: http – cookies and security headers', () => {
  assert.deepEqual(parseCookies('a=1; b = hello%20world; =x;  =y; c'), { a: '1', b: 'hello world' }, 'nameless cookies are ignored');
  assert.deepEqual(parseCookies('nb_session=abc; other=%E0%A4%A'), { nb_session: 'abc', other: '%E0%A4%A' }, 'a broken escape never fails the request');
  const set = []; const res = { getHeader: () => set.length ? set : undefined, setHeader: (k, v) => { set.length = 0; set.push(...[].concat(v)); } };
  setCookie(res, 's', 'v 1', { secure: true, maxAge: 59.9 });
  setCookie(res, 't', 'w', { httpOnly: false, sameSite: 'Strict', path: '/x' });
  assert.deepEqual(set, ['s=v%201; Path=/; SameSite=Lax; HttpOnly; Secure; Max-Age=59', 't=w; Path=/x; SameSite=Strict']);
  const h = {}; const r2 = { setHeader: (k, v) => { h[k] = v; } };
  securityHeaders(r2, { secureCookies: true });
  assert.match(h['Strict-Transport-Security'], /max-age=31536000/);
  assert.match(h['Content-Security-Policy'], /frame-ancestors 'none'/);
  const h2 = {}; securityHeaders({ setHeader: (k, v) => { h2[k] = v; } }, { secureCookies: false }, { sameOriginFrame: true });
  assert.equal(h2['Strict-Transport-Security'], undefined);
  assert.match(h2['Content-Security-Policy'], /frame-ancestors 'self'/);
});

test('1.33.0: http – static files: inside the folder only, cache tags, HEAD, folders and bad escapes', async () => {
  const root = path.join(tmp, 'web');
  fs.mkdirSync(path.join(root, 'sub'), { recursive: true });
  fs.writeFileSync(path.join(root, 'app.js'), 'console.log(1);');
  fs.writeFileSync(path.join(root, 'sub', 'index.html'), '<p>hi</p>');
  fs.writeFileSync(path.join(root, 'data.unknownext'), 'x');
  fs.writeFileSync(path.join(root, 'clip.mp4'), Buffer.alloc(100, 1));
  fs.mkdirSync(path.join(tmp, 'web-secret'));
  fs.writeFileSync(path.join(tmp, 'web-secret', 'key.txt'), 'secret');
  const ask = await serve((req, res) => { if (!serveStatic(req, res, root, new URL(req.url, 'http://x').pathname)) { res.writeHead(404); res.end(); } });
  const js = await ask('/app.js');
  assert.equal(js.status, 200);
  assert.equal(js.headers.get('cache-control'), 'no-cache');
  assert.equal((await ask('/app.js', { headers: { 'If-None-Match': js.headers.get('etag') } })).status, 304);
  assert.equal(await (await ask('/sub/')).text(), '<p>hi</p>');
  assert.equal((await ask('/data.unknownext')).headers.get('content-type'), 'application/octet-stream');
  assert.equal((await ask('/app.js', { method: 'HEAD' })).headers.get('content-length'), '15');
  assert.equal((await ask('/clip.mp4', { headers: { Range: 'bytes=0-9' } })).status, 206, 'videos in parts');
  assert.equal((await ask('/sub')).status, 404, 'a folder is not a file');
  assert.equal((await ask('/%E0%A4%A')).status, 404, 'a broken escape');
  assert.equal((await ask('/..%2fweb-secret/key.txt')).status, 404, 'never outside the folder');
  assert.equal((await ask('/missing.js')).status, 404);
});

test('1.33.0: http – files in parts: ranges, the end of a file, impossible ranges, buffers and stored files', async () => {
  const file = path.join(tmp, 'f.bin');
  const data = Buffer.from('0123456789');
  fs.writeFileSync(file, data);
  const source = { size: data.length, stream: (s, e) => fs.createReadStream(file, { start: s, end: e }) };
  const empty = { size: 0, stream: () => fs.createReadStream(file) };
  const ask = await serve((req, res) => {
    const kind = new URL(req.url, 'http://x').pathname.slice(1);
    const opts = { mime: 'application/octet-stream', name: 'a b.bin', download: kind === 'download' };
    if (kind === 'buffer') opts.buffer = data; else if (kind === 'source') opts.source = source; else if (kind === 'empty') opts.source = empty; else opts.filePath = file;
    sendFileRange(req, res, opts);
  });
  for (const kind of ['file', 'buffer', 'source']) {
    assert.equal(await (await ask('/' + kind, { headers: { Range: 'bytes=2-4' } })).text(), '234', kind);
    assert.equal(await (await ask('/' + kind, { headers: { Range: 'bytes=-3' } })).text(), '789', kind + ': the last bytes');
    assert.equal(await (await ask('/' + kind, { headers: { Range: 'bytes=7-' } })).text(), '789', kind + ': to the end');
    assert.equal(await (await ask('/' + kind)).text(), '0123456789', kind + ': whole');
  }
  assert.equal(await (await ask('/buffer', { headers: { Range: 'bytes=-30' } })).text(), '0123456789', 'more than the file: all of it');
  assert.equal((await ask('/file', { headers: { Range: 'bytes=20-30' } })).status, 416);
  assert.equal((await ask('/file', { headers: { Range: 'bytes=5-2' } })).status, 416);
  assert.equal((await ask('/file', { method: 'HEAD', headers: { Range: 'bytes=0-1' } })).status, 206);
  assert.equal((await ask('/file', { method: 'HEAD' })).headers.get('content-length'), '10');
  assert.match((await ask('/download')).headers.get('content-disposition'), /^attachment; filename="a_b.bin"$/);
  assert.equal(await (await ask('/empty')).text(), '');
});

test('1.33.0: http – client address behind proxies, shortened addresses and school networks', () => {
  const req = (xff, remote = '10.0.0.1') => ({ headers: xff ? { 'x-forwarded-for': xff } : {}, socket: { remoteAddress: remote } });
  assert.equal(clientIp(req('1.2.3.4, 5.6.7.8'), { trustProxy: true }), '5.6.7.8', 'the right-most entry, added by our proxy');
  assert.equal(clientIp(req('1.2.3.4, 5.6.7.8'), { trustProxy: true, proxyHops: 2 }), '1.2.3.4');
  assert.equal(clientIp(req('1.2.3.4'), { trustProxy: false }), '10.0.0.1');
  assert.equal(clientIp(req(' , '), { trustProxy: true }), '10.0.0.1');
  assert.equal(clientIp({ headers: {}, socket: {} }, {}), '');
  assert.equal(shortIp('::ffff:192.168.1.77'), '192.168.1.0');
  assert.equal(shortIp('2001:db8:1:2:3::4'), '2001:db8:1::');
  assert.equal(shortIp(''), '');
  assert.equal(ipInNetworks('10.1.2.3', ''), true, 'no list: everywhere');
  assert.equal(ipInNetworks('10.1.2.3', '10.0.0.0/8, 192.168.0.0/16'), true);
  assert.equal(ipInNetworks('::ffff:192.168.5.5', '192.168.0.0/16'), true);
  assert.equal(ipInNetworks('11.0.0.1', '10.0.0.0/8'), false);
  assert.equal(ipInNetworks('8.8.8.8', '0.0.0.0/0'), true);
  assert.equal(ipInNetworks('10.0.0.1', 'not-a-network'), false);
  assert.equal(ipInNetworks('2001:db8::1', '2001:db8::1'), true, 'IPv6: exact addresses');
  assert.equal(ipInNetworks('2001:db8::2', '2001:db8::1'), false);
});

test('1.33.0: settings – read from the environment, with safe defaults for anything unusable', () => {
  const keys = ['LIBRETRANSLATE_URL', 'DONATE_URL', 'UPDATE_REPO', 'DOCS_URL', 'ANDROID_APP_LATEST_CODE', 'ANDROID_APP_LATEST_NAME', 'MEETING_RELAY_ONLY', 'MEETING_TURN', 'MEETING_TURN_SECRET',
    'CLAMAV_HOST', 'CLAMAV_PORT', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'MICROSOFT_CLIENT_ID', 'BACKUP_DAYS', 'FILE_ENCRYPTION'];
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  const warn = console.warn; console.warn = () => {};
  try {
    const set = (o) => { for (const k of keys) delete process.env[k]; Object.assign(process.env, o); };
    const load = () => loadConfig({ dataDir: path.join(tmp, 'cfg'), baseUrl: 'https://school.example/' });
    set({ LIBRETRANSLATE_URL: 'https://translate.example/', SMTP_HOST: 'mail.example', SMTP_PORT: '465', GOOGLE_CLIENT_ID: 'g', MICROSOFT_CLIENT_ID: 'm', MICROSOFT_CLIENT_SECRET: 's',
      CLAMAV_HOST: 'clam', ANDROID_APP_LATEST_CODE: '9', ANDROID_APP_LATEST_NAME: '1.4.0', MEETING_TURN: 'turn:x', MEETING_TURN_SECRET: 's', BACKUP_DAYS: '', FILE_ENCRYPTION: 'off' });
    let c = load();
    assert.equal(c.baseUrl, 'https://school.example');
    assert.equal(c.smtp.secure, 'tls', 'port 465: TLS from the start');
    assert.equal(c.smtp.from, 'Dyson Nestbox <no-reply@school.example>');
    assert.deepEqual(c.oidc.google, { clientId: 'g', clientSecret: '' });
    assert.deepEqual(c.oidc.microsoft, { clientId: 'm', clientSecret: 's' });
    assert.deepEqual(c.clamav, { host: 'clam', port: 3310 });
    assert.deepEqual(c.androidLatest, { versionCode: 9, versionName: '1.4.0' });
    assert.equal(c.backupDays, 30);
    assert.equal(c.fileEncryption, false);
    set({ LIBRETRANSLATE_URL: 'http://192.168.1.5:5000', SMTP_HOST: 'mail.example', SMTP_SECURE: 'starttls', MEETING_RELAY_ONLY: 'Off' });
    c = load();
    assert.equal(c.smtp.secure, 'starttls');
    set({ LIBRETRANSLATE_URL: 'http://translate.example.com', DONATE_URL: 'javascript:alert(1)', UPDATE_REPO: 'https://codeberg.org/YOUR-ORG/dyson-nestbox', DOCS_URL: 'ftp://x' });
    c = load();
    assert.equal(c.donateUrl, '', 'only https links');
    assert.equal(c.updateRepo, '', 'the placeholder is not an address');
    assert.equal(c.smtp, null);
    assert.equal(c.oidc.google, null);
    assert.ok(c.androidLatest === null || Number.isInteger(c.androidLatest.versionCode), 'from the Android build file');
    set({ LIBRETRANSLATE_URL: 'not a url' });
    load();
  } finally {
    console.warn = warn;
    for (const k of keys) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
  }
});

test('1.33.0: outgoing requests – named hosts and HTTPS only, redirects checked one by one, size limits', async () => {
  const real = globalThis.fetch;
  const routes = {
    'https://a.example/ok': () => new Response('hello', { status: 200 }),
    'https://a.example/hop': () => new Response(null, { status: 302, headers: { Location: 'https://b.sub.example/end' } }),
    'https://b.sub.example/end': () => new Response('arrived'),
    'https://a.example/away': () => new Response(null, { status: 301, headers: { Location: 'https://evil.example/' } }),
    'https://a.example/gone': () => new Response('', { status: 410 }),
    'https://a.example/err': () => new Response('', { status: 500 }),
    'https://a.example/big': () => new Response('x'.repeat(50), { headers: { 'Content-Length': '50' } }),
    'https://a.example/stream': () => new Response(new ReadableStream({ start(c) { for (let i = 0; i < 5; i++) c.enqueue(new Uint8Array(20)); c.close(); } })),
    'https://a.example/loop': () => new Response(null, { status: 302, headers: { Location: 'https://a.example/loop' } }),
    'https://a.example/down': () => { throw new Error('ECONNRESET'); },
  };
  globalThis.fetch = async (u) => (routes[String(u)] || (() => new Response('', { status: 404 })))();
  try {
    const hosts = ['a.example', '.sub.example'];
    assert.equal((await fetchOut('https://a.example/ok', { hosts })).toString(), 'hello');
    assert.equal((await fetchOut('https://a.example/hop', { hosts })).toString(), 'arrived', 'a redirect to an allowed host');
    for (const [url, code, opts] of [
      ['https://a.example/away', 'host_not_allowed'], ['http://a.example/ok', 'host_not_allowed'], ['https://a.example/ok', 'host_not_allowed', { hosts: undefined }],
      ['https://a.example/gone', 'not_found'], ['https://a.example/err', 'network'], ['https://a.example/big', 'too_large', { maxBytes: 10 }],
      ['https://a.example/stream', 'too_large', { maxBytes: 30 }], ['https://a.example/loop', 'network'], ['https://a.example/down', 'network'],
    ]) await assert.rejects(fetchOut(url, { hosts, ...opts }), (e) => e.code === code, url);
  } finally { globalThis.fetch = real; }
});

test('1.33.0: docs – addresses map to the right files and never leave the repository', async () => {
  assert.equal(resolveDoc('/docs/%E0%A4%A'), null);
  assert.equal(resolveDoc('/docs/../../etc/passwd'), null);
  assert.ok(resolveDoc('/docs/security/').endsWith(path.sep), 'a folder without README lists its documents');
  assert.equal(docUrl(path.join(REPO_ROOT, 'CHANGELOG.md')), '/docs/CHANGELOG.md');
  const cfg = loadConfig({ dataDir: path.join(tmp, 'docs'), baseUrl: 'http://localhost', updateRepo: 'https://github.com/someone/dyson-nestbox' });
  const app = { cfg };
  const ask = await serve((req, res) => { if (!serveDocs(app, req, res, new URL(req.url, 'http://x').pathname)) { res.writeHead(404); res.end(); } });
  assert.equal((await ask('/docs', { redirect: 'manual' })).status, 301);
  const page = await (await ask('/docs/security/fuzzing.md')).text();
  assert.match(page, /\/blob\/main\/docs\/security\/fuzzing\.md/, 'a GitHub source link');
  assert.equal((await ask('/docs/security/', { method: 'HEAD' })).status, 200);
  assert.equal((await ask('/docs/missing.md')).status, 404);
  assert.equal((await ask('/docs/CHANGELOG.md', { method: 'POST' })).status, 404, 'GET and HEAD only');
});
