// Backups of uploaded files, restoring, and the restore test (1.9.0).
//
// The nightly backup (lifecycle.js) writes an encrypted copy of the database. Since 1.9.0 it also keeps
// an encrypted copy of every uploaded file in BACKUP_DIR/files/<school>/<id>. Only new or changed files
// are copied. Files that are deleted from Dyson Nestbox move to BACKUP_DIR/files-removed/<day>/ and are
// deleted for good after BACKUP_DAYS, like the database backups, so a deleted file does not live on.
// Copy BACKUP_DIR to another place (another server, a disk at school) so a broken server can be rebuilt.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { decrypt, shuffled } from './security.js';
import { encryptBuffer, isEncryptedFile, verifyStored } from './filecrypt.js';
import { Db } from './db.js';

const day = () => new Date().toISOString().slice(0, 10);

export function backupFiles(app) {
  const { db, cfg } = app;
  const mirror = path.join(cfg.backupDir, 'files');
  const removedRoot = path.join(cfg.backupDir, 'files-removed');
  fs.mkdirSync(mirror, { recursive: true, mode: 0o700 });
  let copied = 0, total = 0, bytes = 0, removed = 0, failed = 0;
  const known = new Set();
  for (const f of db.all("SELECT id, school_id, path, size FROM files WHERE path NOT LIKE 'mem:%' AND processing = 0 AND failed = 0")) {
    known.add(`${f.school_id}/${f.id}`);
    if (!fs.existsSync(f.path)) continue;
    total++;
    const dir = path.join(mirror, String(f.school_id));
    const dest = path.join(dir, f.id);
    try {
      const st = fs.statSync(f.path);
      if (fs.existsSync(dest) && fs.statSync(dest).size === st.size && fs.statSync(dest).mtimeMs >= st.mtimeMs) continue;
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      const tmp = dest + '.tmp';
      // Stored files are already encrypted; a plain one (written before 1.9.0) is encrypted for the copy.
      if (isEncryptedFile(f.path)) fs.copyFileSync(f.path, tmp);
      else fs.writeFileSync(tmp, encryptBuffer(app.files.key, fs.readFileSync(f.path)), { mode: 0o600 });
      fs.chmodSync(tmp, 0o600);
      fs.renameSync(tmp, dest);
      copied++; bytes += st.size;
    } catch { failed++; }
  }
  // Files deleted from Dyson Nestbox: keep their copy for BACKUP_DAYS (a database backup may still need them).
  for (const school of fs.readdirSync(mirror)) {
    const dir = path.join(mirror, school);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const id of fs.readdirSync(dir)) {
      if (id.endsWith('.tmp') || known.has(`${school}/${id}`)) continue;
      const to = path.join(removedRoot, day(), school);
      fs.mkdirSync(to, { recursive: true, mode: 0o700 });
      try { fs.renameSync(path.join(dir, id), path.join(to, id)); removed++; } catch {}
    }
  }
  const cutoff = Date.now() - cfg.backupDays * 86400000;
  if (fs.existsSync(removedRoot)) {
    for (const d of fs.readdirSync(removedRoot)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Date.parse(d + 'T00:00:00Z') < cutoff) fs.rmSync(path.join(removedRoot, d), { recursive: true, force: true });
    }
  }
  return { total, copied, bytes, removed, failed };
}

/** The newest database backup, or null. */
export function latestDbBackup(cfg) {
  if (!fs.existsSync(cfg.backupDir)) return null;
  const list = fs.readdirSync(cfg.backupDir).filter((f) => /^nestbox-.*\.sqlite\.enc$/.test(f)).sort();
  if (!list.length) return null;
  const file = path.join(cfg.backupDir, list[list.length - 1]);
  const st = fs.statSync(file);
  return { file, name: list[list.length - 1], at: st.mtime.toISOString(), size: st.size, count: list.length };
}

/** Where a file's backup copy is (current copy, or one kept after deletion). */
function findCopy(cfg, schoolId, id) {
  const cur = path.join(cfg.backupDir, 'files', String(schoolId), id);
  if (fs.existsSync(cur)) return cur;
  const removedRoot = path.join(cfg.backupDir, 'files-removed');
  if (!fs.existsSync(removedRoot)) return null;
  for (const d of fs.readdirSync(removedRoot).sort().reverse()) {
    const p = path.join(removedRoot, d, String(schoolId), id);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/**
 * Restore test: opens the newest database backup in a temporary folder, checks it, and checks that the
 * backup copies of the files are complete and can be decrypted. Changes nothing; the result is kept.
 */
export function restoreTest(app, { sample = 50 } = {}) {
  const { cfg } = app;
  const started = Date.now();
  const result = { at: new Date().toISOString(), ok: false, backup: null, errors: [] };
  const latest = latestDbBackup(cfg);
  if (!latest) { result.errors.push('no_database_backup'); return save(app, result); }
  result.backup = latest.name;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-restore-test-'));
  try {
    const dbFile = path.join(tmpDir, 'nestbox.sqlite');
    fs.writeFileSync(dbFile, decrypt(cfg.secret, 'backup', fs.readFileSync(latest.file)), { mode: 0o600 });
    const db = new Db(dbFile);
    try {
      const integrity = db.get('PRAGMA integrity_check')?.integrity_check;
      if (integrity !== 'ok') result.errors.push('database_damaged');
      result.counts = {
        schools: db.get('SELECT COUNT(*) AS n FROM schools').n,
        users: db.get('SELECT COUNT(*) AS n FROM users').n,
        posts: db.get('SELECT COUNT(*) AS n FROM posts').n,
        files: db.get("SELECT COUNT(*) AS n FROM files WHERE path NOT LIKE 'mem:%'").n,
      };
      const files = db.all("SELECT id, school_id FROM files WHERE path NOT LIKE 'mem:%' AND processing = 0 AND failed = 0");
      const missing = files.filter((f) => !findCopy(cfg, f.school_id, f.id));
      result.missingFiles = missing.length;
      if (missing.length) result.errors.push('files_missing_from_backup');
      // Decrypt a sample completely (every chunk is checked) and compare it with the live file.
      const pick = shuffled(files.filter((f) => !missing.includes(f))).slice(0, sample); // 1.30.2: a fair shuffle
      let checked = 0, different = 0;
      for (const f of pick) {
        try {
          const copyHash = verifyStored(app.files.key, findCopy(cfg, f.school_id, f.id));
          const live = app.db.get('SELECT path FROM files WHERE id = ?', f.id)?.path;
          if (live && fs.existsSync(live) && verifyStored(app.files.key, live) !== copyHash) different++;
          checked++;
        } catch { result.errors.push('file_cannot_be_decrypted'); break; }
      }
      result.checkedFiles = checked;
      // A file can legitimately change after the nightly backup (videos finish processing); report, do not fail.
      result.changedSinceBackup = different;
    } finally { db.close?.(); }
  } catch (e) {
    result.errors.push(/bad_ciphertext|unable to authenticate|Unsupported state/i.test(String(e.message)) ? 'backup_cannot_be_decrypted' : 'restore_failed');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  result.ok = result.errors.length === 0;
  result.seconds = Math.round((Date.now() - started) / 100) / 10;
  return save(app, result);
}
function save(app, result) { app.db.meta('restore_test:last', JSON.stringify(result)); return result; }

/**
 * Restores a database backup and the files it needs (command line only, with the service stopped):
 *   node server/cli.js restore <backup.sqlite.enc>
 * The current database is kept next to it as nestbox.sqlite.before-restore-<time>.
 */
export function restore(cfg, backupFile, fileKey) {
  const dbFile = path.join(cfg.dataDir, 'nestbox.sqlite');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const plain = decrypt(cfg.secret, 'backup', fs.readFileSync(backupFile)); // fails before anything changes if the key is wrong
  if (fs.existsSync(dbFile)) fs.renameSync(dbFile, `${dbFile}.before-restore-${stamp}`);
  for (const ext of ['-wal', '-shm']) if (fs.existsSync(dbFile + ext)) fs.renameSync(dbFile + ext, `${dbFile}${ext}.before-restore-${stamp}`);
  fs.writeFileSync(dbFile, plain, { mode: 0o600 });
  const db = new Db(dbFile);
  const root = path.join(cfg.dataDir, 'files');
  let restored = 0, present = 0, missing = 0, moved = 0;
  try {
    for (const f of db.all("SELECT id, school_id, path FROM files WHERE path NOT LIKE 'mem:%' AND failed = 0")) {
      const want = path.join(root, String(f.school_id), f.id); // the data folder may be different on a new server
      if (f.path !== want) { db.run('UPDATE files SET path = ? WHERE id = ?', want, f.id); moved++; }
      if (fs.existsSync(want)) { present++; continue; }
      const copy = findCopy(cfg, f.school_id, f.id);
      if (!copy) { missing++; continue; }
      fs.mkdirSync(path.dirname(want), { recursive: true, mode: 0o700 });
      fs.copyFileSync(copy, want); fs.chmodSync(want, 0o600);
      if (fileKey) verifyStored(fileKey, want);
      restored++;
    }
    db.run("UPDATE files SET processing = 0 WHERE processing = 1");
  } finally { db.close?.(); }
  return { database: dbFile, previous: `${dbFile}.before-restore-${stamp}`, filesRestored: restored, filesPresent: present, filesMissing: missing, pathsUpdated: moved };
}
