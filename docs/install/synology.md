# Install on a Synology NAS

Requires a model that supports **Container Manager** (DSM 7.2 or newer, usually “plus” models with an Intel or AMD processor; ARM models also work with the `node:24-alpine` image).

## Steps

1. In DSM, install **Container Manager** from the Package Center.
2. Create a shared folder, for example `docker/dyson-nestbox`, on an **encrypted** volume or as an encrypted shared folder.
3. Copy the Dyson Nestbox code into that folder (download the release ZIP and unpack it with File Station, or use `git clone` over SSH).
4. Create a file `.env` there from `.env.example`. Set `BASE_URL`, and `DATA_DIR=/data`.
5. In Container Manager → **Project** → **Create**:
   - Path: the `docker/dyson-nestbox` folder.
   - Source: *Use existing docker-compose.yml* — but Synology already has a reverse proxy, so replace the contents with:

   ```yaml
   services:
     nestbox:
       build: .
       restart: unless-stopped
       env_file: .env
       environment:
         TRUST_PROXY: "true"
       volumes:
         - ./data:/data
       ports:
         - "127.0.0.1:8080:8080"
   ```

6. Build and start the project. Open the container’s log to read the setup code.
7. HTTPS: **Control Panel → Login Portal → Advanced → Reverse Proxy → Create**. Source: HTTPS, your host name, port 443. Destination: HTTP, `localhost`, port 8080. Under *Custom header*, add the WebSocket headers (not required, but harmless). Get a certificate under **Control Panel → Security → Certificate** (Let’s Encrypt).
8. Open `https://your-host/#/setup`.

## Upload size

Synology’s reverse proxy limits uploads. If video uploads fail, raise the limit over SSH by adding `client_max_body_size 320m;` in a custom nginx file under `/usr/local/etc/nginx/sites-enabled/`, or keep `MAX_VIDEO_MB` small.

## Backups

Use **Hyper Backup** to back up the whole `docker/dyson-nestbox/data` folder (database, `files`, `backups`) to another NAS or an EU cloud, with client-side encryption turned on. See [backups](backups.md).
