# Install on an EU-hosted VPS

If the school has no server room, a small virtual private server (VPS) from an EU provider is a good choice. Parents can then reach it from home.

## Choosing a provider

For pupil data, choose a provider that:

- is based in the EU and stores data only in EU data centres (Luxembourg or a neighbouring country is ideal);
- offers a GDPR **Article 28 data processing agreement** (usually part of the terms);
- is not required to hand data to authorities outside the EU (check the parent company’s country);
- offers ISO 27001-certified data centres and snapshots/backups.

Providers schools in Luxembourg commonly consider include Luxembourg-based hosts (for example POST Luxembourg/LuxCloud, LuxConnect partners, and smaller local hosting companies) and French or German providers with Luxembourg-adjacent data centres (for example Scaleway, OVHcloud, IONOS, Hetzner). Offers, locations and availability change often — check each provider’s current site. This list is not an endorsement.

The commune or the Ministry of Education’s IT services may already have a framework agreement; ask them first.

## Size

| School size | vCPU | RAM | Disk |
|---|---|---|---|
| Up to 300 pupils | 2 | 2–4 GB | 40–80 GB SSD |
| 300–1,000 pupils, or many videos | 4 | 8 GB | 160 GB+ (or attached block storage) |

Choose **Debian 12/13 or Ubuntu 24.04**. Enable the provider’s disk encryption if offered, and its automatic snapshots.

## Steps

1. Create the VPS with SSH-key login only. Note its IP address.
2. At your domain registrar, create an `A` record (and `AAAA` for IPv6) for `nestbox.myschool.lu` pointing to that address.
3. Connect: `ssh root@nestbox.myschool.lu`. Create a normal user, disable root and password login in `/etc/ssh/sshd_config`, and turn on automatic security updates:

   ```bash
   apt install -y unattended-upgrades && dpkg-reconfigure -plow unattended-upgrades
   ```

4. Install with the **[complete installation guide](complete-guide.md)** (systemd, step by step), or with [Docker](docker.md).
5. Set up [backups](backups.md) to a **different** provider or location, encrypted.

## Hosting for several schools

Set `MULTI_SCHOOL=true`. The setup page then creates a **platform owner** account, which adds schools and their first admin. Each school’s admins only see their own school.

If you host schools other than your own, you are their **data processor**: sign an [Article 28 agreement](../legal/processor-agreement.md) with each school before adding it.
