# Updating

New versions are published as **releases** (git tags such as `v0.2.0`) on the project’s Codeberg page. Database changes are applied automatically when the new version starts. Your data, settings, logo and colours are kept, because they live in `DATA_DIR`, not in the code folder.

## systemd install (recommended): one command

```bash
sudo /opt/dyson-nestbox/deploy/update.sh
```

The script backs up the database, fetches the newest release, restarts Dyson Nestbox and checks that it started. If the new version does not start, it **goes back to the previous version by itself** and shows the error.

To install a particular release: `sudo /opt/dyson-nestbox/deploy/update.sh v0.2.0`.

### Switching from a zip install to git (once)

If you installed from a zip file, `/opt/dyson-nestbox` is not a git copy yet. Switch it over once — your data is not touched:

```bash
sudo apt install -y git
cd /opt
sudo mv dyson-nestbox dyson-nestbox-old
sudo git clone https://codeberg.org/ndovu09/dyson-nestbox.git
sudo cp /opt/dyson-nestbox/deploy/nestbox.service /etc/systemd/system/ && sudo systemctl daemon-reload
sudo systemctl restart nestbox                 # the old version keeps running until you restart
curl -s http://127.0.0.1:8080/api/health       # shows the version now running (use your PORT)
# when everything works:
sudo rm -rf /opt/dyson-nestbox-old
```

## Updating from the admin page (no SSH)

On a systemd install from git, run this **once** on the server as root (`sudo` in front if you are not root):

```sh
/opt/dyson-nestbox/deploy/enable-web-updates.sh
```

After that, **Admin → Updates** shows the installed version, any newer release on Codeberg and what's new in it. Press **Install** to update.

**How it stays safe:**
- The website itself never runs as root and cannot change its own code. It only writes the chosen release name (for example `v0.6.0`) to `DATA_DIR/update-request`.
- A small systemd unit running as root (`nestbox-update.path` → `nestbox-update.service` → `deploy/web-update.sh`) notices the request. It accepts only a release tag newer than the installed version that exists in the project's repository.
- It then runs `deploy/update.sh` as usual: backup, install, restart, health check, and automatic rollback if the new version does not start.
- Progress and the log appear on the Updates page. Only admins with two-step sign-in can start an update; with `MULTI_SCHOOL=true`, only the platform owner can.

Settings:
- `UPDATE_REPO` (default: `homepage` in package.json) is the project checked for releases.
- `WEB_UPDATES=true` is set by the script. To turn the feature off, run `systemctl disable --now nestbox-update.path` and set `WEB_UPDATES=false`.

## Docker

```bash
cd dyson-nestbox
docker compose exec nestbox node server/cli.js backup
git fetch --tags && git checkout "$(git describe --tags --abbrev=0 origin/main)"
docker compose up -d --build
docker compose logs --tail 20 nestbox
```

## Good practice

- Read the [CHANGELOG](../../CHANGELOG.md) before updating, especially the data-protection notes.
- Update outside school hours.
- People get the new version the next time they open or reload the app.
- Follow the project’s releases on Codeberg (*Watch* the repository) to hear about security fixes.
- Keep the operating system updated too (`unattended-upgrades`).
