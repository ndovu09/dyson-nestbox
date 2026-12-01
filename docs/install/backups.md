# Backups and restore

## What to back up

Everything lives in `DATA_DIR` (default `./data`, `/data` in Docker):

| Path | What | Backed up by Dyson Nestbox? |
|---|---|---|
| `nestbox.sqlite` (+ `-wal`, `-shm`) | The database: people, classes, posts, messages, settings | **Yes**, nightly, encrypted, into `backups/` |
| `files/` | Uploaded photos, recordings, videos, documents | **No** — back it up yourself |
| `packs/` | End-of-year Hatch packs waiting for download | No — include it in your file backup during the download weeks |
| `secret.key` | The key that encrypts backups and stored integration secrets | **Keep a separate copy somewhere safe** |
| `outbox/` | Emails saved when no SMTP is configured | No |

> **Without `secret.key` (or `SECRET_KEY`), encrypted backups cannot be restored.** Print it or store it in the school’s password manager, separately from the backups.

Hatch packs are only kept until their links expire. If you lose them, the pupils’ data has normally already been deleted, so they cannot be rebuilt — include `packs/` in your file backup during the download weeks.

## Built-in database backups

After 01:00 every night, the server writes `backups/nestbox-YYYY-MM-DDTHH-MM-SS.sqlite.enc` (AES-256-GCM) and deletes backups older than `BACKUP_DAYS` (default 30). Admins can see them under **Data and year end**, and run one with *Back up now* (single-school servers).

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

## Restore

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
