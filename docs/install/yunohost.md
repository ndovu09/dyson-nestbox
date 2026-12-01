# Install on YunoHost

[YunoHost](https://yunohost.org) is a free server system popular with schools and associations. There is **no official YunoHost package for Dyson Nestbox yet** (contributions welcome). Until there is, you can run it next to YunoHost:

1. Follow the [systemd guide](systemd.md) steps 1–4 on the YunoHost server, with `HOST=127.0.0.1` and `PORT=8095` (any free port) in `/etc/dyson-nestbox.env`.
2. In the YunoHost admin panel, add a domain or sub-domain, for example `nestbox.myschool.lu`, and install a Let’s Encrypt certificate for it.
3. Install the **Redirect** app with type *reverse proxy* to `http://127.0.0.1:8095`, on that domain at path `/`, and make it **public** (Dyson Nestbox does its own sign-in; YunoHost single sign-on is not used).
4. Raise nginx’s upload limit for that domain: create `/etc/nginx/conf.d/nestbox.myschool.lu.d/nestbox.conf` with `client_max_body_size 320m;` and run `sudo systemctl reload nginx`.
5. Set `BASE_URL=https://nestbox.myschool.lu` and `TRUST_PROXY=true`, restart (`sudo systemctl restart nestbox`), and open `/#/setup`.

YunoHost’s own backup tool does not know about Dyson Nestbox, so add `/var/lib/dyson-nestbox` to your [backups](backups.md).
