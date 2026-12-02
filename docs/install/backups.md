# Backups and restore

## What to back up

Everything lives in `DATA_DIR` (default `./data`, `/data` in Docker):

| Path | What | Backed up by Dyson Nestbox? |
|---|---|---|
| `nestbox.sqlite` (+ `-wal`, `-shm`) | The database: people, classes, posts, messages, settings | **Yes**, nightly, encrypted, into `backups/` |
| `files/` | Uploaded photos, recordings, videos, documents (stored **encrypted** since 1.9.0) | **Yes** (1.9.0), nightly, encrypted, into `backups/files/` |
| `packs/` | End-of-year Hatch packs waiting for download (stored encrypted since 1.9.0) | No — include it in your file backup during the download weeks |
| `secret.key` | The key that encrypts backups and stored integration secrets | **Keep a separate copy somewhere safe** |
| `outbox/` | Emails saved when no SMTP is configured | No |

> **Without `secret.key` (or `SECRET_KEY`), encrypted backups – and since 1.9.0 the stored files themselves – cannot be read.** Print it or store it in the school’s password manager, separately from the backups. Better still, put it in `SECRET_KEY` in `/etc/dyson-nestbox.env` instead of the data folder, so a copy of the data folder alone cannot be read (Admin → Health shows where it is).

Hatch packs are only kept until their links expire. If you lose them, the pupils’ data has normally already been deleted, so they cannot be rebuilt — include `packs/` in your file backup during the download weeks.

## Encryption of stored files (1.9.0)

Uploaded files and Hatch packs are stored encrypted (AES-256-GCM, in 64 KiB chunks so videos can still be played from any point). Files stored before 1.9.0 are encrypted in the background, a few hundred an hour; to do it at once run `deploy/nestbox-cli.sh encrypt-files`. `FILE_ENCRYPTION=off` stores new files unencrypted (not recommended).

## Built-in backups (database and files)

After 01:00 every night, the server writes `backups/nestbox-YYYY-MM-DDTHH-MM-SS.sqlite.enc` (AES-256-GCM) and deletes backups older than `BACKUP_DAYS` (default 30). Admins can see them under **Data and year end**, and run one with *Back up now* (single-school servers).

Since 1.9.0 the same nightly run also copies every new or changed uploaded file to `backups/files/<school>/<id>` (still encrypted). Files deleted from Dyson Nestbox move to `backups/files-removed/<day>/` and are deleted after `BACKUP_DAYS`, so a database backup can still find its files, and erased data does not live on.

**The backups are on the same disk as the data.** Copy `BACKUP_DIR` to another place every night (another server, a disk at school, EU object storage), for example with restic below, or with `rsync -a /var/lib/dyson-nestbox/backups/ backup@otherhost:nestbox/`.

Because old backups are deleted, data erased from Dyson Nestbox is also gone from these backups after `BACKUP_DAYS`. Your own file backups should use a similar retention period — say so in your privacy notice.

## Backing up files with restic (recommended)

[restic](https://restic.net) makes encrypted, de-duplicated backups to a USB disk, another server or EU object storage.

```bash
sudo apt install restic
export RESTIC_REPOSITORY=/mnt/backupdisk/nestbox     # or sftp:user@host:/path, s3:...
export RESTIC_PASSWORD_FILE=/root/.restic-pass        # keep a copy of this password elsewhere
restic init
restic backup /var/lib/dyson-nestbox --exclude /var/lib/dyson-nestbox/outbox
restic forget --keep-daily 30 --prune
```

Put the last two lines in a nightly cron job or systemd timer, after 02:00. The SQLite database is safe to back up while running thanks to the built-in encrypted copy in `backups/`; restore from that file rather than from the live `nestbox.sqlite`.

## Restore test (1.9.0) – practise once, then every term

**Admin → Health → Run a restore test now** (or `deploy/nestbox-cli.sh restore-test`) opens the newest backup in a temporary folder, checks the database, checks that every file has a backup copy, and fully decrypts a sample of 50 files and compares them with the live ones. It changes nothing. The result is shown on the Health page.

## Restore (1.9.0: one command)

On the same server or a new one (install Dyson Nestbox first, then copy `backups/` and the secret key):

```bash
systemctl stop nestbox
/opt/dyson-nestbox/deploy/nestbox-cli.sh restore            # the newest backup
# or: /opt/dyson-nestbox/deploy/nestbox-cli.sh restore /var/lib/dyson-nestbox/backups/nestbox-2026-11-29T01-00-03.sqlite.enc
systemctl start nestbox
/opt/dyson-nestbox/deploy/nestbox-cli.sh sweep              # delete again what was deleted since the backup
```

`restore` keeps the current database as `nestbox.sqlite.before-restore-<time>`, puts back every file the backup needs from `backups/files/` (and `files-removed/`), and fixes file paths when the data folder is different on the new server. It stops before changing anything if the key is wrong.

## Restore by hand (before 1.9.0)

1. Stop the service (`systemctl stop nestbox` or `docker compose stop nestbox`).
2. Restore the `files/` folder and `secret.key` (restic: `restic restore latest --target /`).
3. Decrypt the chosen database backup:

   ```bash
   node --no-warnings=ExperimentalWarning server/cli.js decrypt-backup \
     /var/lib/dyson-nestbox/backups/nestbox-2026-11-29T01-00-03.sqlite.enc /tmp/restored.sqlite
   ```

4. Replace the database: `mv /tmp/restored.sqlite /var/lib/dyson-nestbox/nestbox.sqlite`, remove any `nestbox.sqlite-wal` and `-shm`, and fix ownership (`chown nestbox:nestbox …`).
5. Start the service. Run `server/cli.js sweep` once, so anything that should have been deleted since the backup is deleted again.

Test a restore on a spare machine at least once a year. Note it in your record of processing.
