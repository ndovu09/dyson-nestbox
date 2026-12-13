// Uploaded files: type checking by content, metadata stripping, optional virus scan,
// video and audio clean-up with ffmpeg, and storage on disk (or in memory for demos).
//
// THE LIFE OF AN UPLOAD: the browser sends the bytes → the type is recognised from the first bytes (never the name)
// → photos lose their metadata (location, camera; stripJpeg / stripPng / stripWebp) → sound and video are cleaned up
// with ffmpeg in the background (files.processing = 1 meanwhile) → the file is encrypted on disk under
// DATA_DIR/files (filecrypt.js). DEBUGGING: a file that stays "processing" means ffmpeg is missing or failed
// (Admin → Health); a failed one is deleted and marked files.failed = 1, and the browser gets 410 processing_failed.
// 415 unsupported_type = the bytes are not a type Dyson-Nestbox accepts (or a JPEG that cannot be read cleanly).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { randomToken, subKey, PURPOSE } from './security.js';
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
export const kindForPurpose = (p) => ({ post_photo: 'photo', post_drawing: 'drawing', post_audio: 'audio', post_video: 'video', post_file: 'file', feedback_audio: 'audio', instruction_audio: 'audio', instruction_image: 'photo', template_audio: 'audio', template_image: 'photo', library_video: 'video', quiz_voice: 'audio', spelling_audio: 'audio', annotation_image: 'drawing', reading_audio: 'audio', story_photo: 'photo', story_video: 'video', vocab_audio: 'audio', vocab_image: 'photo', vocab_speak: 'audio', book_image: 'photo', library_cover: 'photo', phonics_audio: 'audio', room_photo: 'photo', video_picture: 'photo', fault_photo: 'photo', policy_file: 'file', training_file: 'file', problem_shot: 'photo' }[p]); // problem_shot (1.29.1): a screenshot added to a problem report

// Remove EXIF/XMP/comments from JPEG (APP1, APP12-15, COM segments). Keeps the picture itself.
// Fill bytes (0xFF before a marker, ITU-T T.81 B.1.1.2) are allowed. Anything that does not parse is
// refused (null) rather than stored with its metadata.
// 1.28.4: the file ends at the end-of-image marker. Whatever phones append after it – the video of a "motion
// photo", a depth or gain map, a maker's trailer – is not the picture and can carry a location, so it is cut off
// (with the APP2 "MPF" index that points to it). Segments between the scans of a progressive JPEG are checked too.
export function stripJpeg(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  const out = [buf.subarray(0, 2)];
  let i = 2;
  while (i < buf.length - 1) {
    if (buf[i] !== 0xff) return null;
    while (buf[i + 1] === 0xff && i < buf.length - 2) i++; // skip fill bytes
    const marker = buf[i + 1];
    if (marker === 0xd9) { out.push(buf.subarray(i, i + 2)); return Buffer.concat(out); } // end of image: nothing after it is kept
    if ((marker >= 0xd0 && marker <= 0xd8) || marker === 0x01) { out.push(buf.subarray(i, i + 2)); i += 2; continue; }
    if (marker < 0xc0 || i + 4 > buf.length) return null;
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) return null;
    const drop = marker === 0xe1 || (marker >= 0xec && marker <= 0xef) || marker === 0xfe
      || (marker === 0xe2 && buf.toString('latin1', i + 4, i + 8) === 'MPF\0');
    if (!drop) out.push(buf.subarray(i, i + 2 + len));
    i += 2 + len;
    if (marker === 0xda) {
      // Entropy-coded data runs to the next real marker: 0xFF00 (a stuffed byte) and restart markers belong to it.
      let j = i;
      while (j < buf.length - 1 && !(buf[j] === 0xff && buf[j + 1] !== 0x00 && !(buf[j + 1] >= 0xd0 && buf[j + 1] <= 0xd7))) j++;
      if (j >= buf.length - 1) { out.push(buf.subarray(i)); return Buffer.concat(out); } // no end marker: the picture is cut short, nothing follows it
      out.push(buf.subarray(i, j));
      i = j;
    }
  }
  return null;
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

// 1.28.2: remove EXIF and XMP from WebP (RIFF chunks "EXIF" and "XMP "), and clear their flags in the VP8X header.
// Anything that does not parse as WebP is refused rather than kept with its metadata.
export function stripWebp(buf) {
  if (buf.length < 12 || buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') return null;
  const parts = [];
  let i = 12;
  while (i + 8 <= buf.length) {
    const type = buf.toString('latin1', i, i + 4);
    const len = buf.readUInt32LE(i + 4);
    const end = i + 8 + len + (len & 1);
    if (end > buf.length + (len & 1)) return null;
    if (type !== 'EXIF' && type !== 'XMP ') {
      const chunk = Buffer.from(buf.subarray(i, Math.min(end, buf.length)));
      if (type === 'VP8X' && chunk.length > 8) chunk[8] &= ~0x0c; // EXIF (0x08) and XMP (0x04) flags
      parts.push(chunk);
    }
    i = end;
  }
  const body = Buffer.concat(parts);
  const head = Buffer.alloc(12);
  head.write('RIFF', 0, 'latin1'); head.writeUInt32LE(body.length + 4, 4); head.write('WEBP', 8, 'latin1');
  return Buffer.concat([head, body]);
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

// 1.18.0: a video's title, drawn over its first four seconds. The text is read from a file, so nothing in it
// is interpreted by ffmpeg. A system font is used when one is found.
const FONTS = ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf'];
/** The font used for video titles, or null (Admin → Health says to install fonts-dejavu-core). */
export const titleFont = () => FONTS.find((p) => { try { return fs.existsSync(p); } catch { return false; } }) || null;
function titleFilter(textFile) {
  // Inside '…' everything is literal for ffmpeg; a path with a quote in it gets no title rather than a broken command.
  const font = titleFont();
  if (textFile.includes("'") || font?.includes("'")) return 'null';
  return `drawtext=${font ? `fontfile='${font}':` : ''}textfile='${textFile}':expansion=none:fontcolor=white:fontsize=h/12:box=1:boxcolor=black@0.55:boxborderw=24:x=(w-text_w)/2:y=h-text_h-h/8:enable='lt(t,4)'`;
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
    this.key = subKey(app.cfg.secret, PURPOSE.files);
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

  async save(ctx, { buffer, purpose, name = '', edit = null, keepFull = false }) {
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
    if (mime === 'image/jpeg') { buffer = stripJpeg(buffer); if (!buffer) throw new HttpError(415, 'file_type_not_allowed'); }
    if (mime === 'image/png') buffer = stripPng(buffer);
    if (mime === 'image/webp') { buffer = stripWebp(buffer); if (!buffer) throw new HttpError(415, 'file_type_not_allowed'); }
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
    if (needsProcessing) this.process(ctx.db, id, kind, { edit: kind === 'video' ? edit : null, keepFull: kind === 'video' && keepFull }).catch(() => {});
    return { id, mime, size: buffer.length, processing: needsProcessing };
  }

  /**
   * 1.28.2: uploads still waiting to be processed when the server stopped are processed now – or, without ffmpeg,
   * deleted, because their metadata could not be removed.
   */
  async resumeProcessing(db) {
    const ready = await hasFfmpeg(this.app.cfg);
    for (const f of db.all("SELECT * FROM files WHERE processing = 1 AND path NOT LIKE 'mem:%'")) {
      const kind = kindForPurpose(f.purpose);
      if (ready && (kind === 'video' || kind === 'audio')) { await this.process(db, f.id, kind).catch(() => {}); continue; }
      try { fs.unlinkSync(f.path); } catch {}
      db.run('UPDATE files SET processing = 0, failed = 1, size = 0 WHERE id = ?', f.id);
    }
  }

  /** 1.18.0: stores a full-quality picture next to a file (for the yearbook), without its metadata. */
  saveFull(ctx, file, buffer) {
    let mime = sniff(buffer);
    if (!['image/jpeg', 'image/png'].includes(mime)) throw new HttpError(415, 'file_type_not_allowed');
    if (mime === 'image/jpeg') { buffer = stripJpeg(buffer); if (!buffer) throw new HttpError(415, 'file_type_not_allowed'); }
    if (mime === 'image/png') buffer = stripPng(buffer);
    if (file.path.startsWith('mem:')) return { ok: true, demo: true }; // the demo keeps nothing
    const full = file.path + '.full';
    if (this.encrypt) writeEncrypted(this.key, full, buffer);
    else fs.writeFileSync(full, buffer, { mode: 0o600 });
    ctx.db.run('UPDATE files SET full_size = ?, full_mime = ? WHERE id = ?', buffer.length, mime, file.id);
    return { ok: true, size: buffer.length };
  }

  /** Removes a file's full-quality copy (for example when a family says no to the yearbook). */
  dropFull(db, file) {
    try { fs.unlinkSync(file.path + '.full'); } catch {}
    db.run('UPDATE files SET full_size = NULL, full_mime = NULL WHERE id = ?', file.id);
  }

  /** Opens the full-quality copy if there is one, otherwise the file itself. */
  openBest(file) {
    if (file.full_size && fs.existsSync(file.path + '.full')) return { source: this.open(file.path + '.full'), mime: file.full_mime || file.mime, full: true };
    if (fs.existsSync(file.path)) return { source: this.open(file.path), mime: file.mime, full: false };
    return null;
  }

  // Re-encode audio and video: removes metadata (including location), limits length and size.
  // 1.18.0: videos can be trimmed and get a title for their first seconds; a full-quality copy can be kept
  // next to the file (<path>.full) for the yearbook.
  async process(db, id, kind, { edit = null, keepFull = false } = {}) {
    const f = db.get('SELECT * FROM files WHERE id = ?', id);
    if (!f) return;
    const out = f.path + (kind === 'video' ? '.mp4' : '.m4a');
    // ffmpeg needs the plain file: decrypt to a private temporary file, deleted straight after.
    const input = f.path + '.in';
    try { decryptToFile(this.key, f.path, input); } catch { db.run('UPDATE files SET processing = 0 WHERE id = ?', id); return; }
    const maxSec = kind === 'video' && f.purpose === 'library_video' ? 3600 : this.app.cfg.videoMaxSeconds * (kind === 'audio' ? 5 : 1);
    const start = edit?.start > 0 ? edit.start : 0;
    const len = Math.min(maxSec, edit?.end > start ? edit.end - start : maxSec);
    const cut = [...(start ? ['-ss', start.toFixed(2)] : []), '-i', input, '-t', len.toFixed(2)];
    const titleFile = edit?.title ? f.path + '.title.txt' : null;
    if (titleFile) fs.writeFileSync(titleFile, edit.title, { mode: 0o600 });
    const videoArgs = (scale, crf, abr, dest, withTitle) => ['-y', ...cut, '-map_metadata', '-1', '-map_chapters', '-1',
      '-vf', [scale ? "scale='min(1280,iw)':-2" : 'scale=trunc(iw/2)*2:trunc(ih/2)*2', ...(withTitle ? [titleFilter(titleFile)] : [])].join(','),
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', crf, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', abr, '-movflags', '+faststart', dest];
    // A title needs ffmpeg's text drawing; if this ffmpeg cannot, the video is made without it.
    const encode = async (scale, crf, abr, dest) => (titleFile && (await runFfmpeg(this.app.cfg, videoArgs(scale, crf, abr, dest, true)))) || runFfmpeg(this.app.cfg, videoArgs(scale, crf, abr, dest, false));
    let ok;
    if (kind === 'video') {
      ok = await encode(true, '26', '96k', out);
      if (ok && keepFull) {
        const full = f.path + '.full.mp4';
        if (await encode(false, '18', '192k', full)) {
          try {
            const size = fs.statSync(full).size;
            this.seal(full);
            fs.renameSync(full, f.path + '.full');
            db.run('UPDATE files SET full_size = ?, full_mime = ? WHERE id = ?', size, 'video/mp4', id);
          } catch { try { fs.unlinkSync(full); } catch {} }
        } else { try { fs.unlinkSync(full); } catch {} }
      }
    } else ok = await runFfmpeg(this.app.cfg, ['-y', '-i', input, '-map_metadata', '-1', '-vn', '-t', String(maxSec), '-c:a', 'aac', '-b:a', '96k', out]);
    try { fs.unlinkSync(input); } catch {}
    if (titleFile) try { fs.unlinkSync(titleFile); } catch {}
    try {
      if (ok && fs.existsSync(out)) {
        const plainSize = fs.statSync(out).size;
        this.seal(out);
        fs.renameSync(out, f.path);
        db.run('UPDATE files SET processing = 0, mime = ?, size = ? WHERE id = ?', kind === 'video' ? 'video/mp4' : 'audio/mp4', plainSize, id);
      } else {
        // 1.28.2: the original may carry metadata (even a location), so it is never kept: the upload is deleted
        // and the person is asked to add it again.
        try { fs.unlinkSync(out); } catch {}
        try { fs.unlinkSync(f.path); } catch {}
        try { fs.unlinkSync(f.path + '.full'); } catch {}
        db.run('UPDATE files SET processing = 0, failed = 1, size = 0, full_size = NULL WHERE id = ?', id);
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
      if (f.full_size && fs.existsSync(f.path + '.full')) { fs.copyFileSync(f.path + '.full', filePath + '.full'); fs.chmodSync(filePath + '.full', 0o600); }
    }
    ctx.db.run('INSERT INTO files(id, school_id, owner_id, purpose, mime, size, name, path, full_size, full_mime) VALUES (?,?,?,?,?,?,?,?,?,?)', id, f.school_id, ownerId, purpose, f.mime, f.size, f.name, filePath,
      filePath.startsWith('mem:') ? null : f.full_size ?? null, filePath.startsWith('mem:') ? null : f.full_mime ?? null);
    return id;
  }

  // Delete files from disk. Call before deleting the database rows. A full-quality copy (1.18.0) goes too.
  removePaths(paths) {
    let n = 0;
    for (const p of paths) {
      if (!p || p.startsWith('mem:')) continue;
      try { fs.unlinkSync(p); n++; } catch {}
      try { fs.unlinkSync(p + '.full'); } catch {}
    }
    return n;
  }
}
