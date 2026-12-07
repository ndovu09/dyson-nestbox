# HTTPS on a school network with no public domain

Browsers only allow camera, microphone, offline mode and app installation on **HTTPS** pages. Inside a school network with no public domain, you can still have HTTPS.

## Option A – a real domain with a DNS challenge (recommended)

Even if the server is not reachable from the internet, it can get a normal Let’s Encrypt certificate using a **DNS challenge**:

1. Use a sub-domain of a domain the school owns, e.g. `nestbox.myschool.lu`.
2. In the school’s internal DNS, point it to the server’s internal IP (e.g. `10.0.0.20`).
3. Use Caddy with a DNS provider plugin (or `certbot --preferred-challenges dns`) so the certificate is obtained by creating a TXT record at your DNS provider.

Devices then trust the certificate automatically. Nothing needs installing on tablets.

## Option B – Caddy’s internal certificate authority

1. Choose an internal name, e.g. `nestbox.school.lan`, and point it to the server in the school DNS or router.
2. Use `deploy/Caddyfile.local` (contains `tls internal`).
3. Caddy creates its own root certificate at `/data/caddy/pki/authorities/local/root.crt` (Docker volume `caddy-data`) or `/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt`.
4. Install that root certificate on every school device as a trusted authority, ideally through your device management (Google Admin for Chromebooks, Apple School Manager/MDM for iPads, Intune for Windows).

Option B works well for school-owned devices but not for families’ own phones.

## Limiting class QR codes to the school network

In **School settings**, set *Class QR codes only work on these networks* to your school’s address ranges, e.g. `10.0.0.0/8, 192.168.10.0/24`, or the school’s public IP if the server is on the internet. Pupils then can only use the class code in school; at home they use their personal home card. If a reverse proxy is in front, `TRUST_PROXY=true` must be set so the server sees the real address.

## Reading books and the library without internet access

A server inside the school network may have no internet access at all. Everything works, except:

- **Starter books:** download the starter-books file on any computer (from the project's releases on Codeberg) and upload it at **📚 Books → Starter list → Upload the file** (admin). Or staff upload one book's "HTML (zip)" from gutenberg.org with **Upload the file instead**. **Admin → Health → Reading books** shows whether the starter books are there.
- **School library:** ISBNs cannot be looked up, so librarians type books in (or import the whole library from a file).
