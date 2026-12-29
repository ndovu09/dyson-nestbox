// Encryption of stored files (1.9.0). Every uploaded file and every Hatch pack is kept on disk encrypted
// with AES-256-GCM, in chunks of 64 KiB, so that a video can still be played from the middle (only the
// chunks that are needed are decrypted). The key comes from the server's secret key (SECRET_KEY, or
// secret.key in the data folder), never from the files themselves.
//
// Format: "NBF1" · 8-byte random nonce prefix · chunks. Chunk i is encrypted with the IV
// prefix ‖ uint32(i), carries a 16-byte tag, and has "last"/"more" as additional data, so chunks
// cannot be reordered, swapped between files or cut off without the change being noticed.
// Files written before 1.9.0 are plain; they are still read, and encrypted in the background.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';

const MAGIC = Buffer.from('NBF1');
const CHUNK = 64 * 1024;
const TAG = 16;
const HEAD = MAGIC.length + 8;
const AAD_LAST = Buffer.from('last');
const AAD_MORE = Buffer.from('more');

const iv = (prefix, i) => { const b = Buffer.alloc(12); prefix.copy(b, 0); b.writeUInt32BE(i, 8); return b; };

function sealChunk(key, prefix, i, plain, last) {
  const c = crypto.createCipheriv('aes-256-gcm', key, iv(prefix, i), { authTagLength: TAG });
  c.setAAD(last ? AAD_LAST : AAD_MORE);
  return Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);
}
function openChunk(key, prefix, i, sealed, last) {
  // 1.30.2: a chunk too short to hold the whole 16-byte tag is refused, and the tag length is fixed, so a cut-short
  // chunk can never be checked against a shorter (weaker) tag.
  if (sealed.length < TAG) throw new Error('bad_ciphertext');
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv(prefix, i), { authTagLength: TAG });
  d.setAAD(last ? AAD_LAST : AAD_MORE);
  d.setAuthTag(sealed.subarray(sealed.length - TAG));
  return Buffer.concat([d.update(sealed.subarray(0, sealed.length - TAG)), d.final()]);
}

/** Encrypts a whole buffer. */
export function encryptBuffer(key, plain) {
  const prefix = crypto.randomBytes(8);
  const n = Math.max(1, Math.ceil(plain.length / CHUNK));
  const parts = [MAGIC, prefix];
  for (let i = 0; i < n; i++) parts.push(sealChunk(key, prefix, i, plain.subarray(i * CHUNK, (i + 1) * CHUNK), i === n - 1));
  return Buffer.concat(parts);
}

/** Is this file in the encrypted format? */
export function isEncryptedFile(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const b = Buffer.alloc(4);
    return fs.readSync(fd, b, 0, 4, 0) === 4 && b.equals(MAGIC);
  } catch { return false; } finally { if (fd !== undefined) fs.closeSync(fd); }
}

/** Writes a buffer encrypted (atomically: temporary file, then rename). */
export function writeEncrypted(key, filePath, plain) {
  const tmp = filePath + '.tmp-' + crypto.randomBytes(4).toString('hex');
  fs.writeFileSync(tmp, encryptBuffer(key, plain), { mode: 0o600 });
  fs.renameSync(tmp, filePath);
}

/** Encrypts a plain file where it is, chunk by chunk (large videos and packs never sit in memory). */
export function encryptFileInPlace(key, filePath) {
  if (isEncryptedFile(filePath)) return false;
  const size = fs.statSync(filePath).size;
  const n = Math.max(1, Math.ceil(size / CHUNK));
  const prefix = crypto.randomBytes(8);
  const tmp = filePath + '.enc-' + crypto.randomBytes(4).toString('hex');
  const src = fs.openSync(filePath, 'r');
  const dst = fs.openSync(tmp, 'w', 0o600);
  try {
    fs.writeSync(dst, Buffer.concat([MAGIC, prefix]));
    const buf = Buffer.alloc(CHUNK);
    for (let i = 0; i < n; i++) {
      const got = fs.readSync(src, buf, 0, CHUNK, i * CHUNK);
      fs.writeSync(dst, sealChunk(key, prefix, i, buf.subarray(0, got), i === n - 1));
    }
  } finally { fs.closeSync(src); fs.closeSync(dst); }
  fs.renameSync(tmp, filePath);
  return true;
}

/**
 * Opens a stored file for reading, encrypted or not.
 * Returns { size, read(start, end) → Buffer, stream(start, end) → Readable, readAll() → Buffer }.
 */
export function openStored(key, filePath) {
  const total = fs.statSync(filePath).size;
  if (!isEncryptedFile(filePath)) {
    return {
      encrypted: false, size: total,
      read: (start = 0, end = total - 1) => { const fd = fs.openSync(filePath, 'r'); try { const b = Buffer.alloc(Math.max(0, end - start + 1)); fs.readSync(fd, b, 0, b.length, start); return b; } finally { fs.closeSync(fd); } },
      stream: (start = 0, end = total - 1) => fs.createReadStream(filePath, { start, end }),
      readAll: () => fs.readFileSync(filePath),
    };
  }
  const n = Math.max(1, Math.ceil((total - HEAD) / (CHUNK + TAG)));
  const size = total - HEAD - TAG * n;
  if (size < 0) throw new Error('damaged_file');
  // 1.49.1 (found by the nightly fuzz run): a file is never written with an empty last chunk after a full one. One
  // that looks like that was cut 1 to 16 bytes into a chunk: the bytes left are too few to hold that chunk's tag, the
  // size worked out above ends inside the chunk before, and reading the whole file would never look at them. Refuse
  // it here, whatever part is asked for.
  if (n > 1 && size <= (n - 1) * CHUNK) throw new Error('damaged_file');
  const prefix = Buffer.alloc(8);
  { const fd = fs.openSync(filePath, 'r'); try { fs.readSync(fd, prefix, 0, 8, MAGIC.length); } finally { fs.closeSync(fd); } }
  const chunkAt = (fd, i) => {
    const plainLen = i === n - 1 ? size - i * CHUNK : CHUNK;
    const sealed = Buffer.alloc(plainLen + TAG);
    fs.readSync(fd, sealed, 0, sealed.length, HEAD + i * (CHUNK + TAG));
    return openChunk(key, prefix, i, sealed, i === n - 1);
  };
  // An empty file has no data to read, but its single chunk still carries a tag: check it, so that a file
  // cut down to an empty-looking one, or a changed nonce, is noticed.
  if (size === 0) { const fd = fs.openSync(filePath, 'r'); try { chunkAt(fd, 0); } finally { fs.closeSync(fd); } }
  const read = (start = 0, end = size - 1) => {
    if (size === 0 || end < start) return Buffer.alloc(0);
    const fd = fs.openSync(filePath, 'r');
    try {
      const parts = [];
      for (let i = Math.floor(start / CHUNK); i <= Math.floor(end / CHUNK); i++) parts.push(chunkAt(fd, i));
      const all = Buffer.concat(parts);
      const off = start - Math.floor(start / CHUNK) * CHUNK;
      return all.subarray(off, off + (end - start + 1));
    } finally { fs.closeSync(fd); }
  };
  const stream = (start = 0, end = size - 1) => Readable.from((function* gen() {
    if (size === 0 || end < start) return;
    const fd = fs.openSync(filePath, 'r');
    try {
      for (let i = Math.floor(start / CHUNK); i <= Math.floor(end / CHUNK); i++) {
        const plain = chunkAt(fd, i);
        const from = i === Math.floor(start / CHUNK) ? start - i * CHUNK : 0;
        const to = i === Math.floor(end / CHUNK) ? end - i * CHUNK + 1 : plain.length;
        yield plain.subarray(from, to);
      }
    } finally { fs.closeSync(fd); }
  })());
  return { encrypted: true, size, read, stream, readAll: () => read(0, size - 1) };
}

/** Decrypts a stored file into a plain temporary file (for ffmpeg). */
export function decryptToFile(key, filePath, outPath) {
  const src = openStored(key, filePath);
  const fd = fs.openSync(outPath, 'w', 0o600);
  try {
    for (let s = 0; s < src.size; s += CHUNK * 16) fs.writeSync(fd, src.read(s, Math.min(src.size, s + CHUNK * 16) - 1));
  } finally { fs.closeSync(fd); }
}

/** Reads every chunk to prove the file is complete and unchanged; returns its SHA-256 (of the plain content). */
export function verifyStored(key, filePath) {
  const src = openStored(key, filePath);
  const h = crypto.createHash('sha256');
  for (let s = 0; s < src.size; s += CHUNK * 16) h.update(src.read(s, Math.min(src.size, s + CHUNK * 16) - 1));
  return h.digest('hex');
}
