# Hardening checklist for operators

Dyson Nestbox is secure by default at the application level. The server around it matters just as much.

## Must do

- [ ] **HTTPS only**, with a valid certificate (Caddy does this automatically). `BASE_URL` starts with `https://`.
- [ ] **Two-step sign-in** on every admin, safeguarding lead, learning-plan lead and all-classes account (enforced since 1.28.2: until it is on, they can only set it up) — and consider **Admin → School settings → Two-step sign-in → All staff**.
- [ ] **Disk encryption** for the data folder and all backups (LUKS, BitLocker, encrypted NAS volume or provider-encrypted disks).
- [ ] **Backups** of the database *and* `files/`, stored elsewhere, encrypted, and a restore tested. Keep `secret.key` safe and separate.
- [ ] **Updates**: Dyson Nestbox releases within a week (security releases within 48 hours); the OS automatically (`unattended-upgrades`).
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

Dyson Nestbox already sends `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (camera/microphone only for self, no geolocation), `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, and `Strict-Transport-Security` when `BASE_URL` is https. Your proxy does not need to add anything.

## Shared devices in class

- Use device management (Google Admin, Apple School Manager, Intune) to install the app (PWA) and keep devices updated.
- Pupils tap **I’m finished** after each turn; idle sign-out covers forgotten sessions.
- Do not save staff passwords in the browser on pupil devices.
