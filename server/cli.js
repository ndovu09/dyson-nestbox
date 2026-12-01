// Command-line tools for server administrators.
//   npm run cli -- help
// SPDX-License-Identifier: EUPL-1.2
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { backup, decryptBackup, sweep } from './lifecycle.js';
import { randomToken, sha256 } from './security.js';

const [cmd, ...args] = process.argv.slice(2);
const cfg = loadConfig({ jobsEnabled: false });

const help = `Dyson Nestbox command-line tools

  setup-code                 Print a new one-time setup code (only before first setup)
  backup                     Make an encrypted database backup now
  decrypt-backup IN OUT      Decrypt a backup file (uses the server's secret key)
  sweep                      Run the deletion clean-up now
  reset-admin-2fa EMAIL      Turn off two-factor sign-in for an admin who lost their phone
  stats                      Show counts of schools, people and files
`;

const app = createApp(cfg, { db: openDb(cfg) });
switch (cmd) {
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
