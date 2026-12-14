# Practice apps

Practice apps are small learning games that run **inside Dyson-Nestbox from the school's own server**: no outside site is opened, and pupils' progress is saved to their Dyson-Nestbox account. These come with Dyson-Nestbox:

| Folder | App | Origin |
|---|---|---|
| `web/apps/type/` | **Dyson-Fereday Typing** — 250 touch-typing levels, boss battles, trophies, six keyboard layouts | `ndovu.org.uk/type/` v6.2 (10 December 2026) |
| `web/apps/french/` | **Bonjour, Pip !** (1.10.0) — French words in pictures: listen and tap, picture cards with spaced repetition, falling-words typing with accent keys | written for Dyson-Nestbox |
| `web/apps/luxembourgish/` | **Moien, Hong!** — Luxembourgish for 7–10-year-olds: games, culture cards, certificates | `ndovu.org.uk/luxembourgish/` v1 |
| `web/apps/data/` | **Dyson-Mills Data** (1.14.0) — bar, line and pie charts, tally charts, pictograms and branching databases; *📥 Add to my nest* turns a chart into work for the teacher to approve | `ndovu.org.uk/data/` v2.4 |
| `web/apps/maths/` | **Number Nest** (1.13.0) — maths manipulatives (place value blocks and counters, ten frames, bead string, number line, bar model, fraction wall, hundred square, rods, euro coins, clock) and one-minute number-fact challenges | written for Dyson-Nestbox; ideas from MathsBot and White Rose Maths (see [credits](../credits.md)) |

Pupils see a tile for each app on their home screen. Teachers see each pupil's progress under **Class → 🎮 Practice**, and can open any app themselves with **Open on the board** (1.13.0) – useful for Number Nest on the interactive whiteboard (⛶ full screen, A+ larger). An app can open straight at one tool with `?tool=` and in a language with `?lang=`, for example `/apps/maths/index.html?tool=pv&lang=fr`. Progress goes into the end-of-year Hatch pack and is deleted with the pupil's other data.

## How an app is put together

```
web/apps/<id>/
  app.json        ← describes the app to Dyson-Nestbox
  index.html      ← the app (any static files: JS, CSS, images, audio, video)
  nestbox.js      ← small connector: loads and saves the pupil's progress (optional but recommended)
```

`<id>` is the folder name: lower-case letters, digits and hyphens. Operators can keep apps outside the code folder with `APPS_DIR=/var/lib/dyson-nestbox/apps`, so updating Dyson-Nestbox never touches them.

### app.json

```json
{
  "name": { "en": "Typing", "fr": "Dactylo", "de": "Tippen", "lb": "Tippen" },
  "description": { "en": "Touch-typing levels and trophies." },
  "icon": "⌨️",
  "iconImage": "cemani.svg",
  "entry": "index.html",
  "storageKeys": ["df_stars", "df_history"],
  "summaryLabels": { "wpm": { "en": "Best speed (WPM)", "fr": "Meilleure vitesse" } },
  "allowMedia": []
}
```

| Field | Meaning |
|---|---|
| `name`, `description` | Shown to pupils and teachers; a string or one entry per language |
| `icon` / `iconImage` | Emoji, or a picture file inside the folder, for the pupil's tile |
| `entry` | The page to open (default `index.html`) |
| `storageKeys` | Browser-storage keys (prefixes) the app uses. Dyson-Nestbox **deletes them when the pupil taps “I’m finished”**, so the next child on a shared tablet starts clean |
| `summaryLabels` | Names for the summary values shown to teachers |
| `markbook` | (1.10.0) Which `summaryLabels` keys appear as columns in the class mark book (default: the first three) |
| `maxStateKb` | (1.14.0) Room for progress, 64–512 KB (default 64). For apps that keep small pictures, like Dyson-Mills Data |
| `allowMedia` | Other sites (https origins) the app may play sound or video from. Leave empty unless essential: pupils' devices contact these sites directly. Listed on the public “What Dyson-Nestbox stores” page |

## Security rules for apps

Apps are served under `/apps/` with their own Content Security Policy:

- inline scripts and styles are allowed (many small apps use them), but
- `connect-src 'self'`: an app can only talk to this server;
- no scripts, styles, fonts or images from other sites; media only from `allowMedia`;
- `frame-ancestors 'self'`: only Dyson-Nestbox may show the app in a frame.

An app runs with the same browser permissions as Dyson-Nestbox (it can call the Dyson-Nestbox API as the signed-in user), so **only install apps whose code you have read**. Never install an app from an unknown source.

## Saving progress: the bridge

Include the bridge, then use it from your app:

```html
<script src="/js/nestbox-bridge.js"></script>
```

```js
const nb = await Nestbox.connect('my-app');   // the folder name
if (nb.pupil) {
  const state = (await nb.load()) || {};      // whatever you saved last time, or null
  nb.saveSoon(state, { level: 3, stars: 12 }); // saves after 3 s of quiet; summary is shown to teachers
  await nb.save(state, summary);              // save now
  nb.finish();                                // back to the pupil's Dyson-Nestbox home
} else {
  // Not inside Dyson-Nestbox, or not a pupil: keep working as a normal stand-alone app.
}
```

Limits: `state` is any JSON up to 64 KB; `summary` keeps up to 20 simple values (numbers, short text, true/false).

Keep the app working **outside** Dyson-Nestbox too: `Nestbox.connect()` returns `{ pupil: false }` there, so the same files can stay on your public site.

## How the two bundled apps were connected

Both apps were changed as little as possible, so updating them stays easy.

**Typing (`type/`)**
- `index.html`: two script tags added at the end (`/js/nestbox-bridge.js`, `nestbox.js`).
- `/dyson-fereday.png` (not part of the upload) replaced by `cemani.svg` in the pages and the manifest; service-worker cache name (`df-typing-v6.2-nestbox1`) and file list updated; SPDX copyright lines added to each file.
- 1.34.1: updated to 6.2 – the passage shows three or four lines and scrolls as you type, and the header shrinks while typing, so the passage, typing box and keyboard fit on short laptop screens. Same changes as above; `UPSTREAM-README.md` is the 6.2 upload notes.
- `nestbox.js` copies the pupil's saved `df_*` progress into browser storage when the game opens, watches the game's own saves, and sends them to Dyson-Nestbox (keeping the newest 300 history rows). It hides “Save/Load Progress” (progress codes are not needed in Dyson-Nestbox), adds “🐔 Back to Dyson-Nestbox”, and adjusts the privacy lines.

**Moien, Hong! (`luxembourgish/`)**
- The app's script, which ran as one block, now starts as a function once `window.NestboxReady` has finished, so the pupil's progress is in place first. Outside Dyson-Nestbox it starts straight away as before.
- Google Fonts removed (the device's own fonts are used) and the hen picture from `dyson-fereday.ovh` replaced by the app's built-in drawing, so nothing is loaded from other companies.
- One hook line lets the connector replace the privacy text inside Dyson-Nestbox.
- Native-speaker recordings still stream from **lod.lu** (Lëtzebuerger Online Dictionnaire, CC0) — allowed for this app only via `allowMedia`. A school that does not want this can remove `"https://lod.lu"` from `app.json`; the games still work, without sound.
- `nestbox.js` gives the pupil one profile with their first name (no nickname screen, and never other children's profiles on the device) and saves it as they play.

### Updating a bundled app from a new release

1. Copy the new files over the folder, keeping `app.json` and `nestbox.js`.
2. Re-apply the small changes listed above (search for `Nestbox` in the old files to find them).
3. Run `npm test` and open the app as the demo pupil.

## Teacher view

Class → **🎮 Practice** shows one table per app: each pupil's summary values and when they last practised. Spelling lists have their own tab (🐝 Spelling).
