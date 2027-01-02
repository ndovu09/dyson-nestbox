# Complete installation guide (new server, start to finish)

This guide takes you from an empty server to a school that is ready for its first class, including email, HTTPS, video meetings, signed updates, backups and the school's own settings. It is written for a **Debian 12/13 or Ubuntu 24.04** server (a VPS from an EU provider, or a machine at school) and takes about an hour.

Other ways to install: [Docker](docker.md) (also on a NAS), [Raspberry Pi](raspberry-pi.md), [Synology](synology.md), [YunoHost](yunohost.md), or [a server only inside the school network](https-on-a-school-network.md). The steps after the installation itself (email, video, backups, school set-up) are the same.

> **Commands are shown as root.** Many VPS images log you in as root and have no `sudo` (Scaleway's Debian, for example). If you sign in as a normal user, put `sudo` in front of each command, or run `sudo -i` first.

---

## 0. Before you start – what you need

| What | Example | Notes |
|---|---|---|
| A server | 2 vCPU, 2 GB RAM, 40 GB disk, Debian 12/13 | 1 GB RAM works for a small school with swap (step 2). Videos use most of the disk. See [choosing a provider](vps.md). |
| A domain name | `nestbox.myschool.lu` | You must be able to add DNS records. |
| An email account for sending | `nestbox@myschool.lu` at Microsoft 365, Google Workspace, Scaleway TEM, etc. | Needed for invitations, password resets and notifications. |
| Who publishes the service | the school, or you | For the legal notice page (step 10). |
| A password manager | | For the secret key, the admin password and the two-step code. |

Gather these first; every step below uses them.

---

## 1. Create the server and point the domain at it

1. Create the server with **SSH-key login only** and note its public IP address (IPv4, and IPv6 if it has one).
2. At your domain's DNS, add:

   | Type | Name | Value |
   |---|---|---|
   | `A` | `nestbox` | the server's IPv4 address |
   | `AAAA` | `nestbox` | the server's IPv6 address (only if it has one) |

3. If your provider has its own firewall or "security group", allow **TCP 22, 80, 443** – and for video meetings also **TCP+UDP 3478** and **UDP 49160–49200**.
4. Connect: `ssh root@nestbox.myschool.lu` (or the IP address until DNS has spread – usually minutes).

---

## 2. Prepare the system

```bash
apt update && apt full-upgrade -y
timedatectl set-timezone Europe/Luxembourg
hostnamectl set-hostname nestbox

# Automatic security updates
apt install -y unattended-upgrades
dpkg-reconfigure -plow unattended-upgrades       # answer "Yes"
```

**Small servers (1 GB RAM or less):** add 2 GB of swap, so preparing videos cannot run out of memory:

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
free -h                                            # "Swap: 2.0Gi"
```

**SSH:** make sure your key works, then turn off password logins. In `/etc/ssh/sshd_config` set `PasswordAuthentication no` (and `PermitRootLogin prohibit-password` if you stay with root), then `systemctl restart ssh`. Keep your current session open until a new login has worked.

---

## 3. Install Node.js 24, ffmpeg, a font, git and the firewall

```bash
apt install -y ffmpeg fonts-dejavu-core git curl ca-certificates gnupg openssl ufw
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt install -y nodejs
node --version                                     # v24 (22.13 or newer also works until Node.js 22 ends on 30 April 2027)
```

- **ffmpeg** prepares videos and voice recordings (removes location data, makes them smaller). Without it, videos are refused.
- **fonts-dejavu-core** draws the titles pupils add to their videos.

---

## 4. Get the code – a signed release

```bash
useradd --system --home /var/lib/dyson-nestbox --shell /usr/sbin/nologin nestbox
mkdir -p /var/lib/dyson-nestbox && chown nestbox:nestbox /var/lib/dyson-nestbox && chmod 700 /var/lib/dyson-nestbox
git clone https://codeberg.org/ndovu09/dyson-nestbox.git /opt/dyson-nestbox
```

The code stays owned by root, so the service cannot change its own code.

**Trust the project's release key**, then check and install the newest release:

```bash
mkdir -p /etc/dyson-nestbox
cp /opt/dyson-nestbox/deploy/allowed_signers /etc/dyson-nestbox/allowed_signers
chmod 644 /etc/dyson-nestbox/allowed_signers
grep -o 'ssh-ed25519 [A-Za-z0-9+/=]*' /etc/dyson-nestbox/allowed_signers | ssh-keygen -lf /dev/stdin
```

The fingerprint must start with:

```
256 SHA256:croTeZdqPXD4BZXp3QPnVWmMwqOVg1Zrv4HNWqZvHLM
```

(It is also in `SECURITY.md` and on the project's Codeberg profile. If it is different, stop and ask on the project's issue tracker.)

```bash
cd /opt/dyson-nestbox
TAG=$(git tag -l 'v*' --sort=-v:refname | head -n 1); echo "$TAG"
git -c gpg.format=ssh -c gpg.ssh.allowedSignersFile=/etc/dyson-nestbox/allowed_signers verify-tag "$TAG"
git checkout -q "$TAG"
grep '"version"' package.json
```

`verify-tag` must say **Good "git" signature**. From now on, updates only install releases signed with this key.

---

## 5. Settings

Make the secret key and the settings file:

```bash
KEY=$(openssl rand -hex 32)
cat > /etc/dyson-nestbox.env <<EOF
# Dyson-Nestbox settings – all options: docs/install/configuration.md
BASE_URL=https://nestbox.myschool.lu
DATA_DIR=/var/lib/dyson-nestbox
HOST=127.0.0.1
PORT=8080
TRUST_PROXY=true
TZ=Europe/Luxembourg
SCHOOL_TIMEZONE=Europe/Luxembourg

# Encrypts stored files and backups. KEEP A COPY in the school's password manager:
# without it, backups cannot be restored.
SECRET_KEY=$KEY

# Email (step 8)
SMTP_HOST=smtp.example.lu
SMTP_PORT=587
SMTP_SECURE=starttls
SMTP_USER=nestbox@myschool.lu
SMTP_PASS=change-me
MAIL_FROM="Dyson-Nestbox <nestbox@myschool.lu>"

# Contacts
SECURITY_CONTACT=mailto:it@myschool.lu
# Ideas and feedback go to the project's developer by default; set your own address or leave empty to hide
# FEEDBACK_EMAIL=
# FEEDBACK_EXPORT_TOKEN is only for the server of the people who develop Dyson-Nestbox: leave it out

# Legal notice page (step 10)
# LEGAL_HOST_NAME=
# LEGAL_HOST_ADDRESS=
# LEGAL_HOST_PHONE=
# LEGAL_PUBLISHER_NAME=
# LEGAL_PUBLISHER_ADDRESS=
# LEGAL_PUBLISHER_PHONE=
# LEGAL_CONTACT_EMAIL=

# The demo on the sign-in page stores nothing; switch it off if you prefer
DEMO_ENABLED=true
# Several schools on this server (a commune, a school group): see "Several schools" below
MULTI_SCHOOL=false
EOF
unset KEY
chmod 600 /etc/dyson-nestbox.env
nano /etc/dyson-nestbox.env
```

In nano, replace `nestbox.myschool.lu`, the email settings and the contact with your own (Ctrl+O, Enter, Ctrl+X to save). Then **copy the `SECRET_KEY` line into your password manager** – show it with `grep SECRET_KEY /etc/dyson-nestbox.env` on your own screen only, and never paste it into a chat, email or ticket.

---

## 6. Start the service

```bash
cp /opt/dyson-nestbox/deploy/nestbox.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now nestbox
sleep 3; curl -s http://127.0.0.1:8080/api/health; echo
journalctl -u nestbox -n 30 --no-pager            # shows the setup code
```

`/api/health` shows `"ok":true` and the version. Note the **setup code** from the log (if you lose it: `/opt/dyson-nestbox/deploy/nestbox-cli.sh setup-code`).

---

## 7. HTTPS with Caddy, and the firewall

Install Caddy (official package, [caddyserver.com/docs/install](https://caddyserver.com/docs/install)):

```bash
apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
apt update && apt install -y caddy
```

Replace `/etc/caddy/Caddyfile` with (your domain on the first line):

```
nestbox.myschool.lu {
	encode zstd gzip
	request_body {
		max_size 320MB
	}
	reverse_proxy 127.0.0.1:8080
	header {
		Strict-Transport-Security "max-age=31536000"
		-Server
	}
	log {
		output stderr
		format console
		level ERROR
	}
}
```

```bash
systemctl reload caddy
ufw allow OpenSSH
ufw allow 80,443/tcp
ufw enable                                         # answer "y"
```

Open `https://nestbox.myschool.lu` – you should see the sign-in page with a valid certificate. Port 8080 stays closed to the outside.

**Outgoing connections.** The server also makes a few outgoing HTTPS connections. ufw allows outgoing traffic by default, so there is nothing to open here:

- update checks on Codeberg;
- **reading books** (1.20.0): once, when the admin presses **📚 Books → Starter list → Download the starter books**, the server downloads the starter-books file (a few hundred MB) from `codeberg.org`. Since 1.20.0 the server never contacts `www.gutenberg.org`;
- **school library** (1.20.0): when a librarian adds a book by its ISBN, the server looks the ISBN up at `openlibrary.org` (covers from `covers.openlibrary.org` and `archive.org`), `catalogue.bnf.fr`, `services.dnb.de` and `www.googleapis.com` (covers from `books.google.com`) – only the ISBN is sent, never a name. Each can be switched off in the library's settings.

Check that it works:

```bash
curl -sI https://codeberg.org | head -1
curl -s 'https://openlibrary.org/api/books?bibkeys=ISBN:9782070612758&format=json' | head -c 80; echo
```

The first should print `HTTP/2 200`, the second the start of the book's details. If they time out, the school's or the provider's firewall blocks outgoing traffic: allow those hosts on port 443. If that is not possible, everything else still works – the admin uploads the starter-books file instead (download it on any computer), staff can upload one book's "HTML (zip)" file, and librarians type books in.

---

## 8. Email

1. Use your provider's SMTP settings in `/etc/dyson-nestbox.env`. Examples:

   | Provider | `SMTP_HOST` | `SMTP_PORT` | `SMTP_SECURE` | Notes |
   |---|---|---|---|---|
   | Microsoft 365 | `smtp.office365.com` | `587` | `starttls` | Turn on *Authenticated SMTP* for the mailbox. |
   | Google Workspace | `smtp.gmail.com` | `587` | `starttls` | An app password (two-step verification on). |
   | Scaleway Transactional Email | `smtp.tem.scaleway.com` | `2587` | `starttls` | User = project ID, password = an API secret key. |

   Many VPS providers block outgoing port 25; use 587, 2587 or 465 (`SMTP_SECURE=tls`).
2. At your DNS, add the records your mail provider gives for the sending domain: **SPF**, **DKIM** and a **DMARC** record, for example `_dmarc` TXT `v=DMARC1; p=quarantine; rua=mailto:it@myschool.lu`. Without them, emails land in spam.
3. `chmod 600 /etc/dyson-nestbox.env && systemctl restart nestbox`
4. After step 11: **Admin → School settings → Email → Send a test email to me**.

---

## 9. Video meetings (optional)

Parents' evenings and meetings by video need a STUN/TURN relay. Your own server provides it – no outside company is involved, and calls are never recorded.

```bash
sh /opt/dyson-nestbox/deploy/setup-turn.sh nestbox.myschool.lu --tls   # --tls (1.20.0): also TURN over TLS on port 5349, for strict school networks
```

It installs coturn and prints three lines (`MEETING_STUN=…`, `MEETING_TURN=…`, `MEETING_TURN_SECRET=…`). Add them to `/etc/dyson-nestbox.env` with nano (do not paste the secret anywhere else), then:

```bash
ufw allow 3478
ufw allow 49160:49200/udp
ufw allow 5349/tcp        # only with --tls
systemctl restart nestbox
```

Check that your provider's firewall (step 1) allows the same ports (and TCP 5349 with `--tls`). With `--tls`, coturn uses the certificate Caddy got for this name in step 7, copied again every week. If you already ran the script without `--tls`, run it again with `--tls`: the secret stays, and it prints the new `MEETING_TURN=` line to put in the settings file. Calls go through the relay by default, so nobody sees another person's IP address (`MEETING_RELAY_ONLY`, see [configuration](configuration.md)). Test with a laptop on school Wi-Fi and a phone on mobile data.

**Very strict school networks (only port 443 open).** Some school firewalls let nothing out but HTTPS on port 443, so TURN on 3478 or 5349 cannot get through. Caddy already uses 443 on this server, so run coturn on a **second small server** (its own address and name, for example `turn.myschool.lu`): copy `deploy/setup-turn.sh` to it, get a certificate for that name there (for example `certbot certonly --standalone -d turn.myschool.lu`, while port 80 is open), then run `CERT=/etc/letsencrypt/live/turn.myschool.lu/fullchain.pem KEY=/etc/letsencrypt/live/turn.myschool.lu/privkey.pem sh setup-turn.sh turn.myschool.lu --tls --tls-port 443`. Open TCP 443 (and 3478) on that server, and put the `MEETING_TURN=` line it prints into **this** server's settings file. Video calls then reach the relay through port 443 like a web page.

---

## 10. Legal notice and contacts

In France and Luxembourg a public website must say who publishes it and who hosts it. Fill in the `LEGAL_…` lines in `/etc/dyson-nestbox.env`:

- `LEGAL_HOST_NAME`, `LEGAL_HOST_ADDRESS`, `LEGAL_HOST_PHONE`: your hosting company (from its own legal notice). If the host's legal notice gives no phone number, put what it does give in `LEGAL_HOST_PHONE` – for example its company registration number and contact page (60 characters at most); the page then shows it without the ☎ sign (1.49.0). Do not copy a number from another website.
- A **school** or organisation: its name, registered address, phone, `LEGAL_PUBLICATION_DIRECTOR` and `LEGAL_CONTACT_EMAIL`.
- A **person**: name, home address and phone – or leave the publisher lines empty to publish anonymously (allowed for non-professional publishers whose identity the host knows).

Write values on one line, without quotes inside them (use the typographic ’ instead of '). Then `systemctl restart nestbox`. The **⚖️ Legal notice** link appears in the footer.

1.28.2: in Luxembourg the duty to publish this comes from the e-commerce Directive as applied by the amended law of 14 August 2000 (in France, the LCEN). A State school also needs an **accessibility statement** (law of 28 May 2019): its admin publishes it under **Admin → School settings → ♿ Accessibility statement**.

Since 1.28.1 these lines are the default for every school on the server. A school's admin can give the school's own host and/or publisher in Dyson-Nestbox under **Admin → School settings → Legal notice** – no server access needed – for example when the hosting changes, or when one server runs several schools.

---

## 11. Create the school and the first admin

1. Open `https://nestbox.myschool.lu/#/setup`, enter the setup code from step 6, the school's name and your admin account.
2. **Turn on two-step sign-in** (Settings → Two-step sign-in, with an authenticator app). Admin pages stay locked until you do. Store the backup of your authenticator safely.
3. Open **Admin → Health**. Everything should be green or explained:
   - *Secret key*: "Kept in the server settings" (from step 5).
   - *Email*: send the test email (step 8).
   - *Videos*: "Videos are prepared on this server, with titles."
   - *Backups* and *Restore test*: see step 13.
   - *Updates*: "Only releases signed by the project are installed."
   - *Reading books*: "The starter books are on this server" after you downloaded them (step 7).

---

## 12. Updates from the admin page

```bash
/opt/dyson-nestbox/deploy/enable-web-updates.sh
```

Admins with two-step sign-in can now install new releases in **Admin → Updates**; only releases signed with the key from step 4 are accepted, with a backup first and an automatic roll-back if the new version does not start. Over SSH: `/opt/dyson-nestbox/deploy/update.sh`. See [updating](updating.md).

---

## 13. Backups – and a copy somewhere else

Every night the server writes encrypted backups of the database and all files to `/var/lib/dyson-nestbox/backups/`. **They are on the same disk**, so also copy them to another place every night – another server, a disk at school or EU object storage. With restic:

```bash
apt install -y restic
openssl rand -hex 24 > /root/.restic-pass && chmod 600 /root/.restic-pass      # keep a copy in the password manager
export RESTIC_REPOSITORY=sftp:backup@other-server:/srv/nestbox                  # or a USB disk path, or s3:…
export RESTIC_PASSWORD_FILE=/root/.restic-pass
restic init
```

Run it every night after 02:00 (`crontab -e`):

```
30 2 * * * RESTIC_REPOSITORY=sftp:backup@other-server:/srv/nestbox RESTIC_PASSWORD_FILE=/root/.restic-pass restic backup -q /var/lib/dyson-nestbox/backups && RESTIC_REPOSITORY=sftp:backup@other-server:/srv/nestbox RESTIC_PASSWORD_FILE=/root/.restic-pass restic forget -q --keep-daily 30 --prune
```

Then run the restore test once now (and every term):

```bash
/opt/dyson-nestbox/deploy/nestbox-cli.sh backup
/opt/dyson-nestbox/deploy/nestbox-cli.sh restore-test
```

Keep three things safe and separate from the server: the `SECRET_KEY`, the restic password, and your admin's two-step backup. More in [backups](backups.md).

---

## 14. Set up the school

In the app, as admin:

1. **Admin → School settings:** school name and "Run by", privacy notice link, contact email for data questions, default language, last day of the school year, quiet hours, approval of work, retention periods, allowed websites for tasks, class QR codes only on the school network, logo and colours.
2. **Admin → Features:** switch off what your school does not use (for example the yearbook, video calls or the Friday email). Switched-off features are not shown and families are not asked about them.
3. **Admin → Parents' choices:** decide whether the first question (using Dyson-Nestbox at all) is asked; check the wording with your data protection officer.
4. **Admin → Curriculum:** the frameworks your teachers mark against.
5. **Admin → Import and iSAMS** (or *Staff*, *Pupils*, *Parents*, *Classes* one by one): add people and classes. Invitations go out by email.
6. **Admin → Letter to parents:** print or send it with the class sign-in information.
7. **Legal documents:** adapt the templates in `docs/legal/` – privacy notice (EN, FR, DE, LB), record of processing, DPIA, retention, paper form for parents' choices – and publish the privacy notice at the link from point 1. Ask your DPO to review them.
8. **Teachers:** each opens their class → **Class QR and sign-in cards**, prints the poster and the cards, and can try everything with **🧒 Pupil view** and **👪 Family view** first.

See the [admin guide](../guides/admin.md) for each page.

---

## 15. Phones and tablets

- **Android:** families and staff install the official app from the **📱 Android app** page (Google Play, or Obtainium/Codeberg for automatic updates without Google). To let links to your server open in the app, add the official app's fingerprint to `/etc/dyson-nestbox.env`:
  `ANDROID_CERT_SHA256=D0:2E:D6:6A:22:D3:D5:F1:BE:40:DA:FA:C9:9F:67:EF:86:30:41:7C:64:90:DA:7B:3C:20:FF:9B:9A:16:C5:A4` and restart.
- **iPhone and iPad:** open the site in Safari → Share → **Add to Home Screen**, then turn on notifications in Settings inside the app.
- **School tablets:** open the class QR code once and add it to the home screen; set **Sign pupils out after inactivity** in School settings.

---

## 16. Final checklist

| | Check |
|---|---|
| ☐ | `https://nestbox.myschool.lu` opens with a valid certificate |
| ☐ | **Admin → Health** is all green (or each warning understood) |
| ☐ | The test email arrived, not in spam |
| ☐ | A video call works between school Wi-Fi and a phone on mobile data (if used) |
| ☐ | `SECRET_KEY`, restic password and admin two-step backup are in the password manager |
| ☐ | Backups are copied off the server every night, and the restore test passed |
| ☐ | **Admin → Updates** says releases are signed |
| ☐ | **📚 Books → Starter list**: one book (e.g. *The Tale of Peter Rabbit*) comes in with its pictures |
| ☐ | Privacy notice published and linked; legal notice filled in; DPO informed |
| ☐ | Parents' choices recorded before pupils add photos or recordings |

---

## Several schools on one server

Set `MULTI_SCHOOL=true` before step 11. The setup page then creates a **platform owner**, who adds each school and its first admin; each school's admins only see their own school. If you host schools other than your own you are their data processor: sign an [Article 28 agreement](../legal/processor-agreement.md) with each. To change a school's web address later: `nestbox-cli.sh school-address` ([systemd guide](systemd.md#changing-a-schools-web-address-1163)).

## When something goes wrong

| Problem | What to do |
|---|---|
| The setup code is lost | `/opt/dyson-nestbox/deploy/nestbox-cli.sh setup-code` |
| The site does not open | `systemctl status nestbox caddy`, `journalctl -u nestbox -n 50`; check DNS (`dig nestbox.myschool.lu`) and that ports 80/443 are open at the provider |
| No certificate | DNS must point to this server and port 80 must be open before Caddy can get one: `journalctl -u caddy -n 50` |
| Emails do not arrive | **Admin → School settings → Email** shows the server's answer; check port (587/2587/465), SPF/DKIM/DMARC |
| Video calls stay on "Connecting…" | Ports 3478 TCP/UDP and 49160–49200 UDP at the provider and in ufw; `systemctl status coturn` |
| Videos are refused or have no title | **Admin → Health → Videos**: `apt install -y ffmpeg fonts-dejavu-core` |
| Starter-list books cannot be added | **Admin → Health → Reading books**. Download the starter books (Books → Starter list) – the server needs `codeberg.org:443`, see step 7 – or upload the file, or use **Upload the file instead** for one book |
| The library finds no book for an ISBN | The server cannot reach the catalogues (step 7), or none knows the book: type it in. **School library → Settings** shows which catalogues are asked |
| An admin lost their phone | `/opt/dyson-nestbox/deploy/nestbox-cli.sh reset-admin-2fa admin@myschool.lu` |
| A new version does not start | `update.sh` rolls back by itself; the log is on **Admin → Updates** or in `/var/lib/dyson-nestbox-update/` |
