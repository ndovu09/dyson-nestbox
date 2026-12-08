# Translating messages with your own translation service

*New in 1.24.0.* Dyson Nestbox can show a **🌐 Translate** button under messages, news and trip forms, so families (and staff) can read them in their own language. It only uses a translation service **your school runs itself** – [LibreTranslate](https://github.com/LibreTranslate/LibreTranslate) (AGPL-3.0, offline models). Nothing is sent to an outside company, nothing is translated unless someone taps the button, and every translation is marked as a machine translation.

## Set up LibreTranslate

On the same server (or another machine on the school network), with Docker:

```sh
docker run -d --name libretranslate --restart unless-stopped -p 127.0.0.1:5000:5000 \
  -e LT_LOAD_ONLY=en,fr,de,pt,it -e LT_DISABLE_WEB_UI=true \
  libretranslate/libretranslate
```

`LT_LOAD_ONLY` keeps memory use down (about 2 GB for five languages); add the languages your families speak. The first start downloads the language models; after that it works without the internet.

> **Luxembourgish** is not offered by LibreTranslate's models. Families reading in Luxembourgish can choose French or German in the Translate list.

## Tell Dyson Nestbox where it is

In `/etc/dyson-nestbox.env` (keep the file `chmod 600`):

```sh
LIBRETRANSLATE_URL=http://127.0.0.1:5000
# LIBRETRANSLATE_KEY=…   only if you started LibreTranslate with API keys
```

`http://` is accepted only for this machine or a private network address; anything else must be `https://`. Restart Dyson Nestbox. The admin can switch the button off under **Admin → Features → Translate messages**.

## Privacy

A text and its translation are kept 30 days so the same text is not translated twice, then deleted. Mention the translation service in your privacy notice (the template already has a line for it).
