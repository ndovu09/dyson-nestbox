# Install with Docker

This is the easiest way to run Dyson Nestbox on a Linux server, a VPS or a NAS that supports Docker.

## What you need

- A computer with Docker Engine and the Compose plugin (`docker compose version` should work).
- For access from outside the school: a domain name (for example `nestbox.myschool.lu`) pointing at the server’s public IP address, and ports 80 and 443 open.
- About 1 GB of RAM and 10 GB of disk for a primary school to start with. Videos use most of the space.

## Steps

```bash
git clone https://codeberg.org/ndovu09/dyson-nestbox.git
cd dyson-nestbox
cp .env.example .env
nano .env
```

In `.env`, set at least:

```ini
BASE_URL=https://nestbox.myschool.lu
NESTBOX_DOMAIN=nestbox.myschool.lu
DATA_DIR=/data
```

(`DATA_DIR` must be `/data` inside the container — that is where the volume is mounted.)

Start it:

```bash
docker compose up -d
docker compose logs nestbox
```

The log shows:

```
  🐔 Dyson Nestbox is not set up yet.
  Open https://nestbox.myschool.lu/#/setup and enter this setup code: 7Gk2…
```

Open that address, enter the code, and create the school and the first admin. Then continue with steps 8–16 of the [complete installation guide](complete-guide.md) (email, video meetings, legal notice, backups, the school's set-up and the final checklist); with Docker, settings go in `.env` and you restart with `docker compose up -d`.

Caddy (included in `compose.yml`) gets and renews a free HTTPS certificate from Let’s Encrypt automatically.

## Email

Without SMTP settings, emails are saved in the data volume under `outbox/` instead of being sent — fine for trying it out, but invitations and Hatch pack links will not arrive. Add your school’s mail server to `.env`:

```ini
SMTP_HOST=smtp.myschool.lu
SMTP_PORT=587
SMTP_USER=nestbox@myschool.lu
SMTP_PASS=...
MAIL_FROM=Dyson Nestbox <nestbox@myschool.lu>
```

Then `docker compose up -d` again. For best delivery, add the server to your domain’s SPF record and enable DKIM signing on the mail server.

## Useful commands

```bash
docker compose logs -f nestbox                         # follow the log
docker compose exec nestbox node server/cli.js stats   # counts of users, classes, files
docker compose exec nestbox node server/cli.js backup  # backup now
docker compose exec nestbox node server/cli.js setup-code       # new setup code (before setup only)
docker compose exec nestbox node server/cli.js reset-admin-2fa you@school.lu
docker compose exec nestbox node server/cli.js schools          # number, name, web address
docker compose exec nestbox node server/cli.js school-address chicken-school   # change the web address (admins can't)
```

## Reading books and the school library: outgoing connections

Since 1.20.0 the starter books come as one file the container downloads once from `codeberg.org`, when the admin presses **📚 Books → Starter list → Download the starter books** (it is kept in the data volume). The school library looks ISBNs up at `openlibrary.org`, `catalogue.bnf.fr`, `services.dnb.de` and `www.googleapis.com` (only the ISBN is sent). Docker lets containers make outgoing connections by default; check it with

```bash
docker compose exec nestbox node -e "fetch('https://codeberg.org').then(r => console.log(r.status))"
```

It should print `200`. **Admin → Health → Reading books** shows whether the starter books are there. If outgoing traffic is blocked, upload the starter-books file instead (download it on any computer from the project's releases on Codeberg).

## Inside the school network only

If the server should not be reachable from the internet, replace `deploy/Caddyfile` with `deploy/Caddyfile.local` and read [HTTPS on a school network](https-on-a-school-network.md). Note that parents then cannot use Dyson Nestbox from home.

## Without Caddy

If you already have a reverse proxy (nginx, Traefik, HAProxy), remove the `caddy` service, publish port 8080 of `nestbox` to localhost only (`ports: ["127.0.0.1:8080:8080"]`), set `TRUST_PROXY=true`, and allow request bodies of at least 320 MB for video uploads. Example for nginx:

```nginx
server {
    listen 443 ssl http2;
    server_name nestbox.myschool.lu;
    # ssl_certificate ...;
    client_max_body_size 320m;
    proxy_request_buffering off;
    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;   # never pass on what the client sent
        proxy_set_header X-Forwarded-Proto https;
        proxy_read_timeout 900s;
    }
}
```

## Next

- [Backups](backups.md) — set these up before real pupils use it.
- [Updating](updating.md)
- [All settings](configuration.md)
