// The starter books (1.20.0). Schools no longer fetch books from gutenberg.org, whose robot policy asks
// automated programs not to use the website. Instead the 80 books of the starter list – their HTML and
// pictures, exactly as Project Gutenberg publishes them – come as one file, built once by the maintainer
// with pauses between requests (tools/books/build-starter-pack.mjs) and published with the releases on
// Codeberg. A school's server downloads that file once from Codeberg, or the admin uploads it.
// The file is a ZIP: manifest.json, and books/<ebook>/pg<ebook>-images.html with the pictures next to it.
// Entries are read one at a time from disk, so the whole file is never in memory.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const inflateRaw = promisify(zlib.inflateRaw);

const here = path.dirname(fileURLToPath(import.meta.url));
/** Where the published file is (and its SHA-256 once the maintainer has filled it in). */
export const PUBLISHED = JSON.parse(fs.readFileSync(path.join(here, 'starter-pack.json'), 'utf8'));
export const packPath = (cfg) => path.join(cfg.dataDir, 'books', 'starter-books.zip');

/** A ZIP file on disk, read entry by entry. `get(name)` → Buffer or undefined (like a Map). */
export class ZipOnDisk {
  constructor(file, { maxFiles = 30000, maxEntry = 30 * 1024 * 1024 } = {}) {
    this.fd = fs.openSync(file, 'r');
    this.maxEntry = maxEntry;
    const size = fs.fstatSync(this.fd).size;
    const tailLen = Math.min(size, 65557);
    const tail = Buffer.alloc(tailLen);
    fs.readSync(this.fd, tail, 0, tailLen, size - tailLen);
    let eocd = -1;
    for (let i = tail.length - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) { this.close(); throw new Error('not_zip'); }
    const count = tail.readUInt16LE(eocd + 10);
    const cdSize = tail.readUInt32LE(eocd + 12);
    const cdOff = tail.readUInt32LE(eocd + 16);
    if (count > maxFiles || cdOff + cdSize > size) { this.close(); throw new Error('bad_zip'); }
    const cd = Buffer.alloc(cdSize);
    fs.readSync(this.fd, cd, 0, cdSize, cdOff);
    this.entries = new Map();
    let p = 0;
    for (let n = 0; n < count; n++) {
      if (p + 46 > cd.length || cd.readUInt32LE(p) !== 0x02014b50) { this.close(); throw new Error('bad_zip'); }
      const method = cd.readUInt16LE(p + 10), csize = cd.readUInt32LE(p + 20), usize = cd.readUInt32LE(p + 24);
      const nlen = cd.readUInt16LE(p + 28), xlen = cd.readUInt16LE(p + 30), clen = cd.readUInt16LE(p + 32), off = cd.readUInt32LE(p + 42);
      const name = cd.toString('utf8', p + 46, p + 46 + nlen);
      p += 46 + nlen + xlen + clen;
      if (!name.endsWith('/')) this.entries.set(name, { method, csize, usize, off });
    }
  }
  has(name) { return this.entries.has(name); }
  keys() { return this.entries.keys(); }
  /** The packed bytes of an entry and how it is packed, or undefined. */
  raw(name) {
    const e = this.entries.get(name);
    if (!e || e.usize > this.maxEntry || e.csize > this.maxEntry) return undefined;
    const head = Buffer.alloc(30);
    fs.readSync(this.fd, head, 0, 30, e.off);
    if (head.readUInt32LE(0) !== 0x04034b50) return undefined;
    const data = Buffer.alloc(e.csize);
    fs.readSync(this.fd, data, 0, e.csize, e.off + 30 + head.readUInt16LE(26) + head.readUInt16LE(28));
    return { data, method: e.method, max: Math.max(e.usize, 1) + 1024 };
  }
  get(name) {
    const r = this.raw(name);
    if (!r) return undefined;
    if (r.method === 0) return r.data;
    if (r.method === 8) return zlib.inflateRawSync(r.data, { maxOutputLength: r.max });
    return undefined;
  }
  /** 1.47.0: the same, unpacking off the main thread, so importing a book does not hold up other requests
   *  (the small manifest is still read with get). */
  async getAsync(name) {
    const r = this.raw(name);
    if (!r) return undefined;
    if (r.method === 0) return r.data;
    if (r.method === 8) return inflateRaw(r.data, { maxOutputLength: r.max });
    return undefined;
  }
  close() { try { fs.closeSync(this.fd); } catch {} }
}

/** What is installed: { installed, version, books, bytes, built } (manifest read once per file change). */
let cache = null;
export function packInfo(cfg) {
  const file = packPath(cfg);
  let st;
  try { st = fs.statSync(file); } catch { return { installed: false }; }
  if (cache && cache.file === file && cache.mtime === st.mtimeMs) return cache.info;
  let info;
  try {
    const z = new ZipOnDisk(file);
    try {
      const m = JSON.parse(z.get('manifest.json')?.toString('utf8') || '{}');
      info = { installed: true, version: String(m.version || ''), built: m.built || null, books: (m.books || []).map((b) => Number(b.ebook)).filter(Boolean), bytes: st.size };
    } finally { z.close(); }
  } catch { info = { installed: false, broken: true }; }
  cache = { file, mtime: st.mtimeMs, info };
  return info;
}

/** One book from the pack, as the importer wants it: { files, html: { name, dir } } – or null. The caller closes it. */
export function bookFromPack(cfg, ebook) {
  const info = packInfo(cfg);
  if (!info.installed || !info.books.includes(Number(ebook))) return null;
  const z = new ZipOnDisk(packPath(cfg));
  const name = `books/${Number(ebook)}/pg${Number(ebook)}-images.html`;
  if (!z.has(name)) { z.close(); return null; }
  return { files: z, html: { name, dir: `books/${Number(ebook)}/` }, close: () => z.close() };
}

/**
 * 1.21.0: the SHA-256 the starter-books file must have: STARTER_BOOKS_SHA256 if set (empty = no check, for a copy of
 * your own), otherwise the one published with the release in starter-pack.json (none = no check).
 */
export const expectedSha256 = (cfg) => String((cfg && cfg.starterBooksSha256 != null) ? cfg.starterBooksSha256 : (PUBLISHED.sha256 || '')).toLowerCase();

/** Checks a downloaded or uploaded file and puts it in place. Throws with a code. */
export function installPack(cfg, tmpFile, { sha256 } = {}) {
  const expected = expectedSha256(cfg);
  if (expected && sha256 && sha256 !== expected) throw Object.assign(new Error('pack_wrong_file'), { code: 'pack_wrong_file' });
  let z;
  try { z = new ZipOnDisk(tmpFile); } catch { throw Object.assign(new Error('pack_bad_file'), { code: 'pack_bad_file' }); }
  try {
    const m = JSON.parse(z.get('manifest.json')?.toString('utf8') || 'null');
    if (!m || m.format !== 1 || !Array.isArray(m.books) || !m.books.length) throw Object.assign(new Error('pack_bad_file'), { code: 'pack_bad_file' });
  } finally { z.close(); }
  const dest = packPath(cfg);
  fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
  fs.renameSync(tmpFile, dest);
  cache = null;
  return packInfo(cfg);
}

/** Streams a request body (an admin's upload) to a file, with a size limit, hashing it on the way. */
export function bodyToFile(req, file, maxBytes) {
  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(file, { mode: 0o600 });
    const hash = crypto.createHash('sha256');
    let size = 0; let failed = false;
    const stop = (code) => { if (failed) return; failed = true; req.unpipe?.(out); out.destroy(); try { fs.unlinkSync(file); } catch {} req.resume(); reject(Object.assign(new Error(code), { code })); };
    req.on('data', (c) => { size += c.length; if (size > maxBytes) return stop('too_large'); hash.update(c); out.write(c); });
    req.on('end', () => { if (failed) return; out.end(() => resolve({ size, sha256: hash.digest('hex') })); });
    req.on('error', () => stop('upload_failed'));
  });
}

/** Downloads the published file to disk (only from the hosts given), hashing it on the way. */
export async function downloadToFile(url, file, { hosts, maxBytes, fetchImpl = fetch }) {
  let u = new URL(url);
  for (let hop = 0; hop < 5; hop++) {
    if (u.protocol !== 'https:' || !hosts.includes(u.hostname)) throw Object.assign(new Error('host'), { code: 'pack_download_failed' });
    const res = await fetchImpl(u, { redirect: 'manual', headers: { 'User-Agent': 'DysonNestbox (starter books)' }, signal: AbortSignal.timeout(30 * 60000) });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) { u = new URL(res.headers.get('location'), u); continue; }
    if (!res.ok) throw Object.assign(new Error('http_' + res.status), { code: res.status === 404 ? 'pack_not_published' : 'pack_download_failed' });
    const out = fs.createWriteStream(file, { mode: 0o600 });
    const hash = crypto.createHash('sha256');
    let size = 0;
    try {
      for await (const chunk of res.body) {
        size += chunk.length;
        if (size > maxBytes) throw Object.assign(new Error('too_large'), { code: 'pack_bad_file' });
        hash.update(chunk);
        if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
      }
      await new Promise((r) => out.end(r));
    } catch (e) { out.destroy(); try { fs.unlinkSync(file); } catch {} throw e.code ? e : Object.assign(e, { code: 'pack_download_failed' }); }
    return { size, sha256: hash.digest('hex') };
  }
  throw Object.assign(new Error('redirects'), { code: 'pack_download_failed' });
}
