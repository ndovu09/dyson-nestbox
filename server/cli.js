// Command-line tools for server administrators.
//   npm run cli -- help
// SPDX-License-Identifier: EUPL-1.2
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { backup, decryptBackup, sweep } from './lifecycle.js';
import { randomToken, sha256, subKey } from './security.js';
import { restore, restoreTest, latestDbBackup } from './backup.js';

const [cmd, ...args] = process.argv.slice(2);
const cfg = loadConfig({ jobsEnabled: false });

const help = `Dyson Nestbox command-line tools

  setup-code                 Print a new one-time setup code (only before first setup)
  backup                     Make an encrypted backup now (database and files)
  restore-test               Check that the newest backup can be restored (changes nothing)
  restore [FILE]             Restore a database backup and its files (stop the service first!)
                             Without FILE: the newest backup in BACKUP_DIR
  encrypt-files              Encrypt files stored before 1.9.0 now (otherwise done in the background)
  decrypt-backup IN OUT      Decrypt a backup file (uses the server's secret key)
  sweep                      Run the deletion clean-up now
  reset-admin-2fa EMAIL      Turn off two-factor sign-in for an admin who lost their phone
  stats                      Show counts of schools, people and files
`;

if (cmd === 'restore') {
  // Runs before the database is opened, because it replaces it.
  const file = args[0] || latestDbBackup(cfg)?.file;
  if (!file) { console.error('No backup found in', cfg.backupDir); process.exit(1); }
  console.log('Restoring', file);
  console.log(restore(cfg, file, subKey(cfg.secret, 'files')));
  console.log('Done. Start the service again (systemctl start nestbox), then sign in and check.');
  process.exit(0);
}

const app = createApp(cfg, { db: openDb(cfg) });
switch (cmd) {
  case 'restore-test': {
    const r = restoreTest(app);
    console.log(JSON.stringify(r, null, 2));
    console.log(r.ok ? '✓ The backup can be restored.' : '✗ Problems found – see "errors" above.');
    process.exitCode = r.ok ? 0 : 1;
    break;
  }
  case 'encrypt-files': { let n = 0, k; while ((k = app.files.sealOld(app.db, 1000))) n += k; console.log('Encrypted', n, 'files.'); break; }
  case 'setup-code': {
    if (app.db.get('SELECT 1 AS x FROM users LIMIT 1')) { console.log('Already set up.'); break; }
    const t = randomToken(9); app.db.meta('setup_token_hash', sha256(t)); console.log('Setup code:', t); break;
  }
  case 'backup': console.log('Backup written to', backup(app)); break;
  case 'decrypt-backup': decryptBackup(cfg, args[0], args[1]); console.log('Decrypted to', args[1]); break;
  case 'sweep': console.log(sweep(app)); break;
  case 'reset-admin-2fa': {
    const r = app.db.run("UPDATE users SET totp_enabled = 0, totp_secret = NULL WHERE email = ? AND role IN ('admin','platform')", String(args[0] || '').toLowerCase());
    console.log(r.changes ? 'Two-factor sign-in turned off. The user must set it up again at next sign-in.' : 'No admin with that email.');
    app.db.run('INSERT INTO audit(action, target) VALUES (?,?)', 'cli_reset_2fa', args[0] || '');
    break;
  }
  case 'stats': {
    const n = (sql) => app.db.get(sql).n;
    console.log({
      schools: n('SELECT COUNT(*) AS n FROM schools'), pupils: n("SELECT COUNT(*) AS n FROM users WHERE role = 'pupil'"),
      staff: n("SELECT COUNT(*) AS n FROM users WHERE role IN ('admin','teacher','support','specialist')"), parents: n("SELECT COUNT(*) AS n FROM users WHERE role = 'parent'"),
      files: n('SELECT COUNT(*) AS n FROM files'), bytes: n('SELECT COALESCE(SUM(size),0) AS n FROM files'),
    });
    break;
  }
  default: console.log(help);
}
process.exit(0);
