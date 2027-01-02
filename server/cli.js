// Command-line tools for server administrators.
//   npm run cli -- help
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { backup, decryptBackup, sweep } from './lifecycle.js';
import { randomToken, sha256, subKey, PURPOSE } from './security.js';
import { restore, restoreTest, latestDbBackup } from './backup.js';

const [cmd, ...args] = process.argv.slice(2);
const cfg = loadConfig({ jobsEnabled: false });

const help = `Dyson-Nestbox command-line tools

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
  ideas                      List the saved "Ideas and feedback" (only on a server with FEEDBACK_EXPORT_TOKEN)
  ideas delete N             Delete idea number N, for example one that names a person
  schools                    List the schools on this server: number, name, web address, run by
  school-address ADDRESS [N] Change a school's web address (only the server operator can; admins
                             change the name in Admin → School settings). N = the school's number
                             from "schools"; not needed when the server has only one school
`;

if (cmd === 'restore') {
  // Runs before the database is opened, because it replaces it.
  const file = args[0] || latestDbBackup(cfg)?.file;
  if (!file) { console.error('No backup found in', cfg.backupDir); process.exit(1); }
  console.log('Restoring', file);
  console.log(restore(cfg, file, subKey(cfg.secret, PURPOSE.files)));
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
  case 'ideas': { // 1.50.0
    if (args[0] === 'delete') {
      const r = app.db.run('DELETE FROM ideas WHERE id = ?', Number(args[1]));
      console.log(r.changes ? 'Deleted idea ' + Number(args[1]) + '.' : 'No idea with that number.');
      break;
    }
    const rows = app.db.all('SELECT id, created_at, kind, role, lang, page, version, body FROM ideas ORDER BY id');
    for (const x of rows) console.log(`#${x.id}  ${x.created_at.slice(0, 10)}  ${x.kind}  ${x.role}  ${x.lang || '-'}  ${x.page || '-'}  ${x.version}\n    ${x.body.replace(/\n/g, '\n    ')}\n`);
    console.log(rows.length + ' saved.' + (cfg.feedbackToken ? '' : ' This server has no FEEDBACK_EXPORT_TOKEN: the form opens the email program and saves nothing.'));
    break;
  }
  case 'stats': {
    const n = (sql) => app.db.get(sql).n;
    console.log({
      schools: n('SELECT COUNT(*) AS n FROM schools'), pupils: n("SELECT COUNT(*) AS n FROM users WHERE role = 'pupil' AND is_sample = 0"),
      staff: n("SELECT COUNT(*) AS n FROM users WHERE role IN ('admin','teacher','support','specialist')"), parents: n("SELECT COUNT(*) AS n FROM users WHERE role = 'parent'"),
      files: n('SELECT COUNT(*) AS n FROM files'), bytes: n('SELECT COALESCE(SUM(size),0) AS n FROM files'),
    });
    break;
  }
  case 'schools': {
    for (const s of app.db.all('SELECT id, name, slug, operator FROM schools ORDER BY id')) console.log(`${s.id}  ${s.name}  (address: ${s.slug}, run by: ${s.operator})`);
    break;
  }
  case 'school-address': {
    // 1.16.3: the web address (slug) picks the school at sign-in and in Google/Microsoft sign-in links.
    // Admins cannot change it, because old links would stop working; the server operator can.
    const slug = String(args[0] || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    if (!slug) { console.error('Give the new address, e.g. school-address chicken-school'); process.exitCode = 1; break; }
    const schools = app.db.all('SELECT id, name, slug FROM schools ORDER BY id');
    const id = args[1] ? Number(args[1]) : (schools.length === 1 ? schools[0].id : 0);
    const school = schools.find((s) => s.id === id);
    if (!school) { console.error(schools.length > 1 ? 'This server has several schools: add the number from "schools".' : 'No such school.'); process.exitCode = 1; break; }
    if (schools.some((s) => s.slug === slug && s.id !== id)) { console.error('Another school already uses', slug); process.exitCode = 1; break; }
    app.db.run('UPDATE schools SET slug = ? WHERE id = ?', slug, id);
    app.db.run('INSERT INTO audit(school_id, action, target) VALUES (?,?,?)', id, 'cli_school_address', `${school.slug} → ${slug}`);
    console.log(`${school.name}: web address changed from "${school.slug}" to "${slug}".`);
    console.log('Google or Microsoft sign-in buttons on other websites that use the old address must be updated.');
    break;
  }
  default: console.log(help);
}
process.exit(process.exitCode || 0);
