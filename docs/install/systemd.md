# Install on Linux without Docker (systemd)

Works on Debian 12/13, Ubuntu 24.04, Raspberry Pi OS (64-bit) and most other distributions.

> This page is the short version. For a new server, follow the **[complete installation guide](complete-guide.md)**: it adds the signed release, the secret key, email DNS, video meetings, the legal notice, updates from the admin page, off-site backups and the school's set-up.

## 1. Install Node.js 24, ffmpeg and a font

```bash
sudo apt update
sudo apt install -y ffmpeg fonts-dejavu-core git curl   # the font is for titles on pupils' videos
# Node.js 24 from NodeSource (or your distribution, if it ships 24, or 22.13+ until 30 April 2027):
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
node --version   # v24 (22.13 or newer also works for now)
```

## 2. Get the code and create a user

```bash
sudo useradd --system --home /var/lib/dyson-nestbox --shell /usr/sbin/nologin nestbox
sudo git clone https://codeberg.org/ndovu09/dyson-nestbox.git /opt/dyson-nestbox
sudo mkdir -p /var/lib/dyson-nestbox
sudo chown nestbox:nestbox /var/lib/dyson-nestbox
sudo chmod 700 /var/lib/dyson-nestbox
```

The code in `/opt/dyson-nestbox` stays owned by root, so the service cannot change its own code.

## 3. Settings

```bash
sudo cp /opt/dyson-nestbox/.env.example /etc/dyson-nestbox.env
sudo chmod 600 /etc/dyson-nestbox.env
sudo nano /etc/dyson-nestbox.env
```

Set `BASE_URL`, `DATA_DIR=/var/lib/dyson-nestbox`, `HOST=127.0.0.1` (if a reverse proxy runs on the same machine), `TRUST_PROXY=true`, and your SMTP settings. Lines starting with `#` are ignored.

## 4. Start the service

```bash
sudo cp /opt/dyson-nestbox/deploy/nestbox.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now nestbox
sudo journalctl -u nestbox -n 20     # shows the setup code
```

The unit file is hardened: the service can only write to `/var/lib/dyson-nestbox`, has no capabilities and a private `/tmp`. If you set `BACKUP_DIR` elsewhere, add that folder to `ReadWritePaths=`.

## 5. HTTPS

Install Caddy (<https://caddyserver.com/docs/install>) and put this in `/etc/caddy/Caddyfile`:

```
nestbox.myschool.lu {
	encode zstd gzip
	request_body {
		max_size 320MB
	}
	reverse_proxy 127.0.0.1:8080
}
```

`sudo systemctl reload caddy`, then open `https://nestbox.myschool.lu/#/setup`.

For a server only reachable inside the school, see [HTTPS on a school network](https-on-a-school-network.md).

## 6. Firewall

```bash
sudo apt install -y ufw
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw enable
```

Port 8080 should not be open to the network.

## Command-line tools

```bash
/opt/dyson-nestbox/deploy/nestbox-cli.sh stats
```

`nestbox-cli.sh` (1.9.0) reads `/etc/dyson-nestbox.env` safely and runs as the `nestbox` user. Commands: `stats`, `backup`, `restore-test`, `restore [file]` (stop the service first), `encrypt-files`, `decrypt-backup <in> <out>`, `sweep`, `setup-code`, `reset-admin-2fa <email>`, `schools`, `school-address <address> [number]`.

### Changing a school's web address (1.16.3)

A school's web address (its *slug*, e.g. `chicken-school`) picks the school at sign-in on a server with several schools and appears in Google/Microsoft sign-in links. It is made from the school's name at setup. School admins can rename the school in **Admin → School settings**, but they cannot change the web address – only the server operator can:

```bash
/opt/dyson-nestbox/deploy/nestbox-cli.sh schools                         # number, name, address, run by
/opt/dyson-nestbox/deploy/nestbox-cli.sh school-address chicken-school   # one school on the server
/opt/dyson-nestbox/deploy/nestbox-cli.sh school-address new-name 2       # several schools: add the number
```

Letters, spaces and accents are tidied up (`École Pöhl` → `ecole-pohl`); an address already used by another school is refused. The change is written to the school's activity log. There is no need to stop the service. If the school uses Google or Microsoft sign-in buttons on other websites (an intranet, say), update those links.

Next: [backups](backups.md), [updating](updating.md), [hardening](../security/hardening.md).
