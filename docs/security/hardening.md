# Hardening checklist for operators

Dyson-Nestbox is secure by default at the application level. The server around it matters just as much.

## Must do

- [ ] **HTTPS only**, with a valid certificate (Caddy does this automatically). `BASE_URL` starts with `https://`.
- [ ] **Two-step sign-in** on every admin, safeguarding lead, learning-plan lead and all-classes account (enforced since 1.28.2: until it is on, they can only set it up) — and consider **Admin → School settings → Two-step sign-in → All staff**.
- [ ] **Disk encryption** for the data folder and all backups (LUKS, BitLocker, encrypted NAS volume or provider-encrypted disks).
- [ ] **Backups** of the database *and* `files/`, stored elsewhere, encrypted, and a restore tested. Keep `secret.key` safe and separate.
- [ ] **Updates**: Dyson-Nestbox releases within a week (security releases within 48 hours); the OS automatically (`unattended-upgrades`).
- [ ] **Firewall**: only 80/443 (and SSH from known addresses) open. Port 8080 never public.
- [ ] **SSH**: keys only, no root login, no passwords.
- [ ] `DATA_DIR` owned by the service user, mode `700`; `.env` mode `600`.

## Should do

- [ ] Run as an unprivileged user with the provided systemd unit or the provided Compose file (read-only root, no capabilities, `no-new-privileges`).
- [ ] Set `TRUST_PROXY=true` only when behind your own reverse proxy.
- [ ] Limit class QR codes to the school’s IP ranges (School settings; 1.28.2 shows a warning while they work anywhere).
- [ ] Set *Sign pupils out after inactivity* for shared tablets.
- [ ] Configure SPF, DKIM and DMARC for the sending domain so notification emails are trusted and harder to spoof.
- [ ] Enable ClamAV (`CLAMAV_HOST`) if staff upload documents from outside.
- [ ] Install ffmpeg (Admin → Health checks it): without it, videos are refused, and since 1.28.2 a video or recording whose processing fails is deleted rather than kept with its metadata.
- [ ] Send mail through an **EU email provider** with signed data processing terms, and name it in the processor agreement and the privacy notice.
- [ ] Rotate logs after 14 days (`journald`: `MaxRetentionSec=14day`; Docker: `--log-opt max-size`).
- [ ] Set `SECURITY_CONTACT` so researchers can reach you.
- [ ] Turn off the demo (`DEMO_ENABLED=false`) on a school’s production server if you don’t need it — it is harmless but adds surface.
- [ ] Monitor `/api/health` and disk space.

## Reverse proxy headers

Dyson-Nestbox already sends `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (camera/microphone only for self, no geolocation), `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, and `Strict-Transport-Security` when `BASE_URL` is https. Your proxy does not need to add anything.

## Checking from outside (1.34.3)

Free tests that look at your server the way a visitor does. Run them after setting up and after big changes; the
results are public links you can show a school or an auditor.

| Test | What it checks |
|---|---|
| [Internet.nl](https://internet.nl/) – website test | IPv6, DNSSEC, HTTPS and TLS settings, security headers, `security.txt`, route authorisation (RPKI). 100 % puts the domain in its Hall of Fame. |
| [Webbkoll](https://webbkoll.5july.net/) | What a browser sees: cookies, third-party requests, Content-Security-Policy, Referrer-Policy. Dyson-Nestbox should show **0 cookies and 0 third-party requests** on the sign-in page. |
| [MDN HTTP Observatory](https://developer.mozilla.org/en-US/observatory) | Security headers, as a grade. |
| [SSL Labs](https://www.ssllabs.com/ssltest/) | The HTTPS certificate and TLS settings in detail. |

What the first check of the demo server (`dyson-nestbox.fr`, 15 December 2026) found, and what to do on yours:

- [ ] **IPv6** – the web server had no IPv6 address. Ask your provider for one (most give it free), add an `AAAA` record next to the `A` record, and open ports 80/443 for IPv6 in the provider's firewall too. Caddy listens on IPv6 by itself.
- [ ] **DNSSEC** – turn it on where the domain is registered (for a domain at Scaleway: *Domains and DNS → your domain → DNSSEC*). It protects families from being sent to a fake address.
- [ ] **Keep Caddy current** – an old Caddy still accepted the outdated SHA-1 hash in the TLS 1.2 key exchange and offered no quantum-safe key exchange. Caddy built with Go 1.25 or later refuses SHA-1 there, and Go 1.24 or later adds the hybrid quantum-safe exchange by default. Check with `caddy version`; install Caddy from its official package repository (see the install guide), not from the distribution's older copy, and let `unattended-upgrades` or `apt upgrade` keep it current.
- [ ] **CAA record** – says which certificate authorities may issue certificates for your domain. Caddy uses Let's Encrypt and falls back to ZeroSSL, so allow both: `CAA 0 issue "letsencrypt.org"` and `CAA 0 issue "sectigo.com"`.
- [ ] `security.txt` – passes. Internet.nl suggests an `Encryption:` line (a link to your public key) when the contact is an e-mail address, and a signed file; both are optional.
- [ ] *HTTP compression* is shown as information only and does not change the score; leave it on (it makes pages much faster on school Wi-Fi).
- [ ] *HSTS preload* (Webbkoll) is optional and hard to undo: it tells browsers never to use plain HTTP for the domain and every subdomain. Only add `preload` and submit the domain at [hstspreload.org](https://hstspreload.org/) if every subdomain will always have HTTPS.

## Shared devices in class

- Use device management (Google Admin, Apple School Manager, Intune) to install the app (PWA) and keep devices updated.
- Pupils tap **I’m finished** after each turn; idle sign-out covers forgotten sessions.
- Do not save staff passwords in the browser on pupil devices.
