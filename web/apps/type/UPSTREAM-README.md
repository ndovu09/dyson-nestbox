# Dyson-Fereday Typing v6.2 - upload notes

Last updated: 10 December 2026

## Install

1. Back up the current `/type/` folder on the server.
2. Upload every file in this zip into `/type/`, replacing the old ones. The address stays `ndovu.org.uk/type/` (and `dyson-fereday.ovh/type/`).
3. Upload the `video` folder too (how-to video, poster and four subtitle files).
4. Open the site once, press Ctrl+F5, and check the footer says "Last updated: 10 December 2026".

The logo now loads from `/dyson-fereday.png` on the same server, so nothing is fetched from another address.

## New in 6.2

- While a level is played, the passage shows 3 lines at a time (4 on tall screens) and scrolls on line by line as the pupil types. Every level keeps its full text.
- The header shrinks during a level, and sizes follow the screen height, so the passage, typing box and keyboard fit on screen together (checked on 7 screen sizes from 1024x560 to 1920x1080).
- Changed files: `script.js`, `style.css`, `i18n.js` (version and date) and the `?v=6.2` references.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Game page (rebuilt; same address) |
| `script.js` | Game logic |
| `i18n.js` | All interface text in EN / FR / DE / LB, version number and last-updated date |
| `passages.js` | All 250 level texts (real Gutenberg excerpts, no repeats) and the placement-test text |
| `how-to.html`, `video/` | How-to video with Cemi the Cemani chicken; subtitles in EN / FR / DE / LB |
| `cemani.svg` | Cemi, the chicken mascot and default runner |
| `style.css` | Original styles plus v6 additions at the end |
| `dashboard.html` | Teacher dashboard (no Chart.js / CDN any more) plus teacher settings |
| `privacy.html` | Typing-only privacy notice, four languages |
| `accessibility.html` | Accessibility statement, four languages |
| `manifest.json` | Web-app manifest (same start address; `id` pinned) |
| `sw.js` | Offline support limited to `/type/`; only deletes its own caches |

## With every future release

- Change `LAST_UPDATED` (and `APP_VERSION`) at the top of `i18n.js`.
- Change `?v=6.2` in `index.html`, `dashboard.html`, `privacy.html`, `accessibility.html`, `how-to.html` and the cache name in `sw.js`, so browsers and the Store app pick up new files.
- Add new levels only at the end of the list in `script.js`, so saved stars stay attached to the right level.
- In the browser console on the game page, run `checkPassages()` and `checkI18n()`. Both should report no problems.

## Upgrading pupils

Pupils who used version 5 in the same browser keep their stars, trophies, history, language and keyboard choice. Best times are reset once, because the level texts changed. Progress is separate for `ndovu.org.uk/type/`, `dyson-fereday.ovh/type/` and the Store app: browsers keep each address's storage apart. Use a progress code to move between them.

## What still needs a person

- Confirm with OVHcloud how long your plan keeps server logs; the privacy notice says "no longer than 12 months".

- Native-speaker check of the French, German and Luxembourgish text (especially Luxembourgish).
- Update the Microsoft Store listing text and its privacy-policy link (point it to `https://ndovu.org.uk/type/privacy.html`).
- Teacher settings are on the dashboard page, which pupils can also open. If that is a problem, ask for a teacher PIN.
