# Updating

New versions are published as **releases** (git tags such as `v0.2.0`) on the project’s Codeberg page. Database changes are applied automatically when the new version starts. Your data, settings, logo and colours are kept, because they live in `DATA_DIR`, not in the code folder.

## systemd install (recommended): one command

```bash
sudo /opt/dyson-nestbox/deploy/update.sh
```

The script backs up the database, fetches the newest release, restarts Dyson-Nestbox and checks that it started. If the new version does not start, it **goes back to the previous version by itself** and shows the error.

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

### Updating to 1.18 or later: one extra package

Pupils' videos can have a title (1.18.0), drawn by ffmpeg with a font. Install it once on the server:

```bash
sudo apt install -y fonts-dejavu-core
```

Without it everything works, but videos are made without their title. **Admin → Health → Videos** shows whether ffmpeg and the font are there.

## Updating from the admin page (no SSH)

On a systemd install from git, run this **once** on the server as root (`sudo` in front if you are not root):

```sh
/opt/dyson-nestbox/deploy/enable-web-updates.sh
```

After that, **Admin → Updates** shows the installed version, any newer release on Codeberg and what's new in it. Press **Install** to update.

**How it stays safe:**
- The website itself never runs as root and cannot change its own code. It only writes the chosen release name (for example `v0.6.0`) to `DATA_DIR/update-request`.
- A small systemd unit running as root (`nestbox-update.path` → `nestbox-update.service` → `deploy/web-update.sh`) notices the request. It accepts only a release tag newer than the installed version that exists in the project's repository **and is signed by a key in `/etc/dyson-nestbox/allowed_signers`** (1.16.1 – see *Signed releases* below; without that file, updates from the admin page are refused).
- Progress and the log are written to `/var/lib/dyson-nestbox-update/`, which only root can change (1.16.1), so the website's account cannot use them to reach root-owned files.
- It then runs `deploy/update.sh` as usual: backup, install, restart, health check, and automatic rollback if the new version does not start.
- Progress and the log appear on the Updates page. Only admins with two-step sign-in can start an update; with `MULTI_SCHOOL=true`, only the platform owner can.

Settings:
- `UPDATE_REPO` (default: `homepage` in package.json) is the project checked for releases.
- `WEB_UPDATES=true` is set by the script. To turn the feature off, run `systemctl disable --now nestbox-update.path` and set `WEB_UPDATES=false`.

**When the Updates page cannot check for releases (1.37.1).** To fill the page, the server asks the code host (Codeberg, unless `UPDATE_REPO` says otherwise) for the list of release tags and waits 8 seconds. When that fails, the page says why:

| The page says | What it means | What to do |
| --- | --- | --- |
| … is answering "too many requests" to this server (error 429) | The code host limits how often one address may ask. Another program on the same server that asks the same host counts too. | Wait until the time shown, or an hour. Do not press **Check again** repeatedly. |
| … has a problem at the moment (error 5xx) | The code host itself is in trouble. | Try again later. |
| … did not answer within 8 seconds | The code host is slow, or the way to it is. | Try again later. |
| This server could not connect to … | No internet connection from the server, or its DNS does not work. | On the server: `curl -I https://codeberg.org`. |
| The project was not found … (error 404) | `UPDATE_REPO` points to a project that does not exist. | Correct `UPDATE_REPO` and restart. |

The page also names the newest release it saw the last time the host answered. Updating on the server itself, with `deploy/update.sh`, does not use this page.

## Signed releases (1.16.1)

Every server release tag (`v1.16.1` and later) is signed with a maintainer's SSH signing key (1.30.1: each maintainer has their own), and a published release tag is never changed. Your server can check this before installing anything, so even someone who took over the project's Codeberg account could not push code onto your server.

**1.20.0: this is now automatic.** If `/etc/dyson-nestbox/allowed_signers` is missing when `deploy/update.sh` runs, it checks the key in the installed copy of `deploy/allowed_signers` against the fingerprint published in `SECURITY.md` (written into `update.sh`), installs it there and says so – then every update must be signed. If the fingerprint does not match, or `ssh-keygen` is missing (`apt install -y openssh-client`), the update stops. For your own fork without signed tags: `ALLOW_UNSIGNED=1 deploy/update.sh`. You can still do it by hand:

**By hand, once, on the server (as root):**

1. Compare the key in the project's [`deploy/allowed_signers`](../../deploy/allowed_signers) with the fingerprint published in `SECURITY.md` and on the project's Codeberg profile (two places, so a single compromised page is noticed).
2. Install it where only root can change it:

   ```sh
   mkdir -p /etc/dyson-nestbox
   cp /opt/dyson-nestbox/deploy/allowed_signers /etc/dyson-nestbox/allowed_signers
   chmod 644 /etc/dyson-nestbox/allowed_signers
   grep -o 'ssh-ed25519 [A-Za-z0-9+/=]*' /etc/dyson-nestbox/allowed_signers | ssh-keygen -lf /dev/stdin   # the fingerprint to compare
   ```

From then on, `deploy/update.sh` checks the signature of the release it installs and stops if it is missing or wrong (1.20.0: always, unless `ALLOW_UNSIGNED=1`) (`git verify-tag` with that file). Updates from the admin page **require** this file. **Admin → Health → Updates** shows whether releases are checked. If the project ever changes its key, it announces the new key in a release signed with the old one; replace the file by hand.

### More than one maintainer (1.30.1)

The project has more than one maintainer, and each signs releases with their own key (listed in `SECURITY.md`). A new server trusts all the published maintainer keys from the start: `update.sh` installs only the lines of `deploy/allowed_signers` whose fingerprint is one of those written into it (`RELEASE_KEY_FPS`), and ignores any other line.

A server that already trusts keys is never changed by an update. When a new maintainer's key is announced, update to the release that adds it (signed by a key you already trust), check the fingerprint in `SECURITY.md` and on that maintainer's Codeberg profile, then:

```sh
sudo /opt/dyson-nestbox/deploy/trust-signer.sh --list                 # what this server trusts, and what the project publishes
sudo /opt/dyson-nestbox/deploy/trust-signer.sh SHA256:<fingerprint>   # trust that maintainer's releases too
sudo /opt/dyson-nestbox/deploy/trust-signer.sh --remove SHA256:<fingerprint>   # for a maintainer who left
```

If an update stops with *not signed by a key in /etc/dyson-nestbox/allowed_signers*, it was probably signed by a maintainer this server does not trust yet: check `--list` and the fingerprints, then trust the key and run the update again.

If a release tag is moved on the code host after it was published, `update.sh` stops with *a release tag was changed*. That should never happen; tell the project. (If you moved a tag yourself on your own fork, run `git fetch --force origin 'refs/tags/v*:refs/tags/v*'` once.)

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
