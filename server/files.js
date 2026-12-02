// Uploaded files: type checking by content, metadata stripping, optional virus scan,
// video and audio clean-up with ffmpeg, and storage on disk (or in memory for demos).
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { randomToken, subKey } from './security.js';
import { writeEncrypted, encryptFileInPlace, openStored, decryptToFile, isEncryptedFile } from './filecrypt.js';
import { HttpError } from './http.js';

// Recognise a file by its first bytes, never by its name or the browser's claim.
export function sniff(buf) {
  const b = buf.subarray(0, 16);
  const s = (o, str) => b.subarray(o, o + str.length).toString('latin1') === str;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (s(0, '\x89PNG')) return 'image/png';
  if (s(0, 'RIFF') && s(8, 'WEBP')) return 'image/webp';
  if (s(0, '%PDF-')) return 'application/pdf';
  if (s(0, 'OggS')) return 'audio/ogg';
  if (s(0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm';
  if (s(4, 'ftyp')) {
    const brand = b.subarray(8, 12).toString('latin1');
    if (/^(M4A |M4B )/.test(brand)) return 'audio/mp4';
    if (brand === 'qt  ') return 'video/quicktime';
    return 'video/mp4';
  }
  if (s(0, 'RIFF') && s(8, 'WAVE')) return 'audio/wav';
  return null;
}

const ALLOWED = {
  photo: ['image/jpeg', 'image/png', 'image/webp'],
  drawing: ['image/png', 'image/jpeg'],
  audio: ['audio/webm', 'video/webm', 'audio/ogg', 'audio/mp4', 'video/mp4', 'audio/mpeg', 'audio/wav'],
  video: ['video/mp4', 'video/webm', 'video/quicktime'],
  file: ['application/pdf', 'image/jpeg', 'image/png'],
};
export const kindForPurpose = (p) => ({ post_photo: 'photo', post_drawing: 'drawing', post_audio: 'audio', post_video: 'video', post_file: 'file', feedback_audio: 'audio', instruction_audio: 'audio', instruction_image: 'photo', template_audio: 'audio', template_image: 'photo', library_video: 'video', quiz_voice: 'audio', spelling_audio: 'audio', annotation_image: 'drawing', reading_audio: 'audio', story_photo: 'photo', story_video: 'video', vocab_audio: 'audio', vocab_image: 'photo', vocab_speak: 'audio' }[p]);

// Remove EXIF/XMP/comments from JPEG (APP1, APP12-15, COM segments). Keeps the picture itself.
export function stripJpeg(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return buf;
  const out = [buf.subarray(0, 2)];
  let i = 2;
  while (i < buf.length - 4) {
    if (buf[i] !== 0xff) return buf; // malformed; keep original rather than corrupt it
    const marker = buf[i + 1];
    if (marker === 0xda) { out.push(buf.subarray(i)); return Buffer.concat(out); }
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { out.push(buf.subarray(i, i + 2)); i += 2; continue; }
    const len = buf.readUInt16BE(i + 2);
    const drop = marker === 0xe1 || (marker >= 0xec && marker <= 0xef) || marker === 0xfe;
    if (!drop) out.push(buf.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return Buffer.concat(out);
}

// Remove text, time and EXIF chunks from PNG.
export function stripPng(buf) {
  const out = [buf.subarray(0, 8)];
  let i = 8;
  while (i + 8 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.subarray(i + 4, i + 8).toString('latin1');
    const end = i + 12 + len;
    if (!['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME'].includes(type)) out.push(buf.subarray(i, end));
    i = end;
    if (type === 'IEND') break;
  }
  return Buffer.concat(out);
}

// Optional ClamAV scan through clamd's INSTREAM command.
export function clamScan(cfg, buf) {
  if (!cfg.clamav) return Promise.resolve('skipped');
  return new Promise((resolve) => {
    const sock = net.connect(cfg.clamav.port, cfg.clamav.host);
    let reply = '';
    sock.setTimeout(30000, () => { sock.destroy(); resolve('error'); });
    sock.on('connect', () => {
      sock.write('zINSTREAM\0');
      for (let o = 0; o < buf.length; o += 65536) {
        const chunk = buf.subarray(o, o + 65536);
        const len = Buffer.alloc(4); len.writeUInt32BE(chunk.length);
        sock.write(len); sock.write(chunk);
      }
      sock.write(Buffer.alloc(4));
    });
    sock.on('data', (d) => { reply += d.toString(); });
    sock.on('end', () => resolve(/FOUND/.test(reply) ? 'infected' : /OK/.test(reply) ? 'clean' : 'error'));
    sock.on('error', () => resolve('error'));
  });
}

export function runFfmpeg(cfg, args, timeoutMs = 10 * 60 * 1000) {
  return new Promise((resolve) => {
    let p;
    try { p = spawn(cfg.ffmpeg, args, { stdio: ['ignore', 'ignore', 'pipe'] }); } catch { return resolve(false); }
    let err = '';
    const t = setTimeout(() => p.kill('SIGKILL'), timeoutMs);
    p.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
    p.on('error', () => { clearTimeout(t); resolve(false); });
    p.on('close', (code) => { clearTimeout(t); resolve(code === 0); });
  });
}

let ffmpegAvailable;
export async function hasFfmpeg(cfg) {
  if (ffmpegAvailable === undefined) ffmpegAvailable = await runFfmpeg(cfg, ['-version'], 10000);
  return ffmpegAvailable;
}

export class FileStore {
  constructor(app) {
    this.app = app; this.root = path.join(app.cfg.dataDir, 'files'); fs.mkdirSync(this.root, { recursive: true, mode: 0o700 });
    // 1.9.0: files are kept encrypted on disk (FILE_ENCRYPTION=off turns this off for new files).
    this.key = subKey(app.cfg.secret, 'files');
    this.encrypt = app.cfg.fileEncryption !== false;
  }
  /** Opens a stored file (encrypted or plain) for reading: { size, read, stream, readAll }. */
  open(filePath) { return openStored(this.key, filePath); }
  /** Encrypts a plain file on disk (new packs, files written before 1.9.0). */
  seal(filePath) { return this.encrypt ? encryptFileInPlace(this.key, filePath) : false; }
  /** The whole content of a stored file, or null. */
  readAll(file, demoFiles) {
    if (file.path.startsWith('mem:')) return demoFiles?.get(file.id) ?? null;
    try { return fs.existsSync(file.path) ? this.open(file.path).readAll() : null; } catch { return null; }
  }
  /** Background job: encrypt files written before 1.9.0, a few at a time. */
  sealOld(db, limit = 300) {
    if (!this.encrypt) return 0;
    let n = 0;
    for (const f of db.all("SELECT id, path FROM files WHERE path NOT LIKE 'mem:%' AND processing = 0 ORDER BY created_at LIMIT 100000")) {
      if (n >= limit) break;
      try { if (fs.existsSync(f.path) && !isEncryptedFile(f.path)) { encryptFileInPlace(this.key, f.path); n++; } } catch {}
    }
    return n;
  }

  async save(ctx, { buffer, purpose, name = '' }) {
    const kind = kindForPurpose(purpose);
    if (!kind) throw new HttpError(400, 'bad_purpose');
    const limitMb = kind === 'video' ? this.app.cfg.maxVideoMb : this.app.cfg.maxUploadMb;
    if (buffer.length > limitMb * 1024 * 1024) throw new HttpError(413, 'too_large');
    // Without ffmpeg, a video's metadata (which can include location) cannot be removed, so refuse it.
    if (kind === 'video' && !ctx.demo && !(await hasFfmpeg(this.app.cfg))) throw new HttpError(503, 'video_unavailable');
    let mime = sniff(buffer);
    if (mime === 'video/webm' && kind === 'audio') mime = 'audio/webm';
    if (mime === 'video/mp4' && kind === 'audio') mime = 'audio/mp4';
    if (!mime || !ALLOWED[kind].includes(mime)) throw new HttpError(415, 'file_type_not_allowed');
    if (mime === 'image/jpeg') buffer = stripJpeg(buffer);
    if (mime === 'image/png') buffer = stripPng(buffer);
    const scan = await clamScan(this.app.cfg, buffer);
    if (scan === 'infected') throw new HttpError(422, 'file_rejected_virus');

    const id = randomToken(18);
    const schoolId = ctx.user.school_id;
    let filePath;
    if (ctx.demo) {
      if (ctx.demo.bytes + buffer.length > 25 * 1024 * 1024) throw new HttpError(413, 'demo_storage_full');
      ctx.demo.files.set(id, buffer);
      ctx.demo.bytes += buffer.length;
      filePath = 'mem:' + id;
    } else {
      const dir = path.join(this.root, String(schoolId));
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      filePath = path.join(dir, id);
      if (this.encrypt) writeEncrypted(this.key, filePath, buffer);
      else fs.writeFileSync(filePath, buffer, { mode: 0o600 });
    }
    const needsProcessing = !ctx.demo && (kind === 'video' || kind === 'audio') && (await hasFfmpeg(this.app.cfg));
    ctx.db.run('INSERT INTO files(id, school_id, owner_id, purpose, mime, size, name, path, processing) VALUES (?,?,?,?,?,?,?,?,?)',
      id, schoolId, ctx.user.id, purpose, mime, buffer.length, String(name).slice(0, 120), filePath, needsProcessing ? 1 : 0);
    if (needsProcessing) this.process(ctx.db, id, kind).catch(() => {});
    return { id, mime, size: buffer.length };
  }

  // Re-encode audio and video: removes metadata (including location), limits length and size.
  async process(db, id, kind) {
    const f = db.get('SELECT * FROM files WHERE id = ?', id);
    if (!f) return;
    const out = f.path + (kind === 'video' ? '.mp4' : '.m4a');
    // ffmpeg needs the plain file: decrypt to a private temporary file, deleted straight after.
    const input = f.path + '.in';
    try { decryptToFile(this.key, f.path, input); } catch { db.run('UPDATE files SET processing = 0 WHERE id = ?', id); return; }
    const max = String(kind === 'video' && f.purpose === 'library_video' ? 3600 : this.app.cfg.videoMaxSeconds * (kind === 'audio' ? 5 : 1));
    const args = kind === 'video'
      ? ['-y', '-i', input, '-map_metadata', '-1', '-map_chapters', '-1', '-t', max, '-vf', "scale='min(1280,iw)':-2", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', out]
      : ['-y', '-i', input, '-map_metadata', '-1', '-vn', '-t', max, '-c:a', 'aac', '-b:a', '96k', out];
    const ok = await runFfmpeg(this.app.cfg, args);
    try { fs.unlinkSync(input); } catch {}
    try {
      if (ok && fs.existsSync(out)) {
        const plainSize = fs.statSync(out).size;
        this.seal(out);
        fs.renameSync(out, f.path);
        db.run('UPDATE files SET processing = 0, mime = ?, size = ? WHERE id = ?', kind === 'video' ? 'video/mp4' : 'audio/mp4', plainSize, id);
      } else {
        try { fs.unlinkSync(out); } catch {}
        db.run('UPDATE files SET processing = 0 WHERE id = ?', id);
      }
    } catch { /* file was deleted meanwhile */ }
  }

  read(ctx, file) {
    if (file.path.startsWith('mem:')) {
      const buf = ctx.demo?.files.get(file.id) ?? ctx.demo?.seedFiles?.get(file.id);
      return buf ? { buffer: buf } : null;
    }
    if (!fs.existsSync(file.path)) return null;
    try { return { source: this.open(file.path) }; } catch { return null; }
  }

  /** Copies a stored file under a new id and purpose (used by the task library). */
  copy(ctx, fileId, purpose, ownerId = null) {
    const f = fileId && ctx.db.get('SELECT * FROM files WHERE id = ? AND school_id = ?', fileId, ctx.user.school_id);
    if (!f) return null;
    const id = randomToken(18);
    let filePath;
    if (f.path.startsWith('mem:')) {
      const buf = ctx.demo?.files.get(f.id) ?? ctx.demo?.seedFiles?.get(f.id);
      if (!buf || !ctx.demo) return null;
      ctx.demo.files.set(id, buf);
      filePath = 'mem:' + id;
    } else {
      if (!fs.existsSync(f.path)) return null;
      const dir = path.join(this.root, String(f.school_id));
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      filePath = path.join(dir, id);
      fs.copyFileSync(f.path, filePath);
      fs.chmodSync(filePath, 0o600);
    }
    ctx.db.run('INSERT INTO files(id, school_id, owner_id, purpose, mime, size, name, path) VALUES (?,?,?,?,?,?,?,?)', id, f.school_id, ownerId, purpose, f.mime, f.size, f.name, filePath);
    return id;
  }

  // Delete files from disk. Call before deleting the database rows.
  removePaths(paths) {
    let n = 0;
    for (const p of paths) {
      if (!p || p.startsWith('mem:')) continue;
      try { fs.unlinkSync(p); n++; } catch {}
    }
    return n;
  }
}
