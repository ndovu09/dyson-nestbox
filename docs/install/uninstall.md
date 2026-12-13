# Uninstalling Dyson-Nestbox

This undoes the installation guides step by step. **Deleting the data is final.** The school is the data controller, so decide first what happens to pupils' work and to the backups.

## 1. Before you remove anything

1. **Give families their children's work.** If the school stops using Dyson-Nestbox, use **Leaving: send Hatch pack** on each pupil's page, so every family gets its child's Hatch pack before the data is deleted ([how leaving works](../admin/import.md)).
2. **Decide about the backups.** Backups are encrypted with a key derived from `SECRET_KEY`. Keep a backup only if your retention rules need it, and then keep the settings file (`/etc/dyson-nestbox.env`) somewhere safe and separate: without it the backup cannot be opened. Otherwise delete every copy, including copies on other servers or disks ([backups](backups.md)).
3. **Tell people.** Staff and families lose access when the service stops; the apps on their phones then show that the school's address cannot be reached.

## 2. Installed with systemd (Linux, Raspberry Pi, VPS, YunoHost)

The paths are the ones in the [systemd guide](systemd.md) and the [complete guide](complete-guide.md). If you chose other folders, use yours.

```bash
# Stop the service and the web-update helper, and remove their units
sudo systemctl disable --now nestbox
sudo systemctl disable --now nestbox-update.path 2>/dev/null || true
sudo rm -f /etc/systemd/system/nestbox.service /etc/systemd/system/nestbox-update.path /etc/systemd/system/nestbox-update.service
sudo systemctl daemon-reload

# The code, the trusted release keys and the update log
sudo rm -rf /opt/dyson-nestbox /etc/dyson-nestbox /var/lib/dyson-nestbox-update

# The data: database, uploaded files and the backups kept beside them (BACKUP_DIR, if you moved it, separately)
sudo rm -rf /var/lib/dyson-nestbox

# The settings file with SECRET_KEY and the mail password – last, and only if you keep no backup (step 1)
sudo rm -f /etc/dyson-nestbox.env

# The service account
sudo userdel nestbox
```

Then:

- **Caddy:** remove the school's site block from `/etc/caddy/Caddyfile` and run `sudo systemctl reload caddy`, or uninstall Caddy if nothing else uses it.
- **Video meetings:** if `deploy/setup-turn.sh` installed coturn only for Dyson-Nestbox, remove it (`sudo apt purge coturn`) and close its ports in the firewall (`sudo ufw delete allow 3478` and `sudo ufw delete allow 49160:49200/udp`).
- **Node.js, ffmpeg and the font** can stay, or be removed with your package manager if nothing else needs them.
- **DNS:** remove or repoint the school's address once the server is gone.

## 3. Installed with Docker

In the folder with `compose.yml` and `.env`:

```bash
docker compose down --volumes        # stops the containers and deletes the data volume and Caddy's certificates
docker image rm dyson-nestbox:latest
```

`docker compose down` without `--volumes` keeps the data volume, if you want to stop the service first and delete the data later (`docker volume ls`, then `docker volume rm <name>`). Finally delete the folder with the code and `.env` (it holds `SECRET_KEY`; see step 1 about backups).

A [Synology](synology.md) install uses Docker (this section); a [YunoHost](yunohost.md) install uses systemd (section 2).

## 4. The phone and tablet apps

Uninstall them as any app. They keep only the school's address and the sign-in on the device; uninstalling removes both.
