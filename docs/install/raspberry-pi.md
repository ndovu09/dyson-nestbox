# Install on a Raspberry Pi

A Raspberry Pi 4 or 5 with 4 GB of RAM comfortably runs Dyson Nestbox for a primary school. It uses about 5 watts.

## Shopping list

- Raspberry Pi 5 (4 GB or 8 GB) or Pi 4 (4 GB), official power supply and a case with cooling.
- **An SSD**, not only a microSD card: SD cards wear out and are slow. A USB 3 SSD (Pi 4) or an NVMe HAT (Pi 5) of 250 GB or more.
- A second USB drive for backups.
- A network cable to the school network.

## Steps

1. With **Raspberry Pi Imager**, write **Raspberry Pi OS Lite (64-bit)** to the SSD. In the imager’s settings, set a host name (for example `nestbox`), a user with a strong password, and enable SSH.
2. Boot the Pi from the SSD and connect: `ssh youruser@nestbox.local`.
3. Update: `sudo apt update && sudo apt full-upgrade -y && sudo reboot`.
4. Turn on disk encryption if you can (see below), then follow the [systemd guide](systemd.md) — every command is the same on a Pi. Docker also works: [Docker guide](docker.md).

## Make the files safe

Pupil work is personal data, so a stolen Pi must not reveal it:

- Keep the Pi in a locked room or cupboard.
- **Encrypt the data disk.** The simplest way on a Pi is to put `/var/lib/dyson-nestbox` on a separate LUKS-encrypted partition or USB drive that is unlocked at boot with a key file stored on a different device, or with `clevis`/Tang on the school network. If that is too complex, at least encrypt the **backup** drive (`cryptsetup luksFormat /dev/sdX`), and keep it away from the Pi.
- Set up [backups](backups.md) to the second drive and ideally to an off-site place.

## Reaching it

- **Inside school only:** use [HTTPS on a school network](https-on-a-school-network.md), e.g. `https://nestbox.school.lan`.
- **From home too:** you need a public address. Ask your commune’s IT service or your internet provider for a fixed IP and port forwarding of 80/443 to the Pi, and a domain name. Alternatively, run Dyson Nestbox on an EU-hosted [VPS](vps.md) instead.

## Performance tips

- Video re-encoding with ffmpeg is the heaviest task; keep `VIDEO_MAX_SECONDS=120` (the default) and `MAX_VIDEO_MB=300` or lower.
- On a Pi 4, set `VIDEO_MAX_SECONDS=60` if teachers upload many videos at once.
