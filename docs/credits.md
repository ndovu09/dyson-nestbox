# Thanks and credits

Dyson-Nestbox is free software (EUPL-1.2) made by James Dyson ([Codeberg: ndovu09](https://codeberg.org/ndovu09/dyson-nestbox)). It stands on the shoulders of other people's generous work.

## Trellis – Aleksandar Gjorgjiev

**Trellis** by **Aleksandar Gjorgjiev** is an independent, privacy-first class portfolio ("learning, made visible") built to a very high standard of design, accessibility and testing. Version 1.12.0 of Dyson-Nestbox takes these ideas from it – each written again in Dyson-Nestbox's own code (no code was copied):

| Idea from Trellis | In Dyson-Nestbox |
|---|---|
| A teacher dashboard: four numbers, a "needs your review" list you can act on, tasks due soon with progress | The staff home page, **Today** |
| A tab bar at the bottom of phone screens, with "More" | The phone bottom bar for staff and parents |
| A calm design system: serif display titles, small labels above titles, number tiles, status pills, dark mode | The formal look, and **Settings → Accessibility → Colours** (light, dark or same as the device) |
| Automated WCAG 2.2 checks of every page and role, including reflow at 320 px | **Admin → Health → ♿ Accessibility check** (our own small checker, no extra software) |
| Drawing descriptions and transcripts for recordings | **♿ Describe for screen readers** on pupils' work |
| A written UX standard: errors that say what to do, never shaming a child, naming the person not the role | [Writing style](developers/writing-style.md) |

Thank you, Aleksandar. (His project was published at github.com/Pen-Tester-ORG/SafeTrellis; in December 2026 that page could not be reached, so it is no longer linked here. We will link it again when it is back.)

## Maths tools – MathsBot and White Rose Maths

The choice of tools in **Number Nest** (1.13.0, `web/apps/maths/`) follows two collections that many primary teachers use every day:

- **[MathsBot](https://mathsbot.com/manipulativeMenu)** by **Jonathan Hall** – free virtual manipulatives such as Dienes blocks, place value counters, ten frames, the rekenrek, Cuisenaire rods, the fraction wall, coins and the hundred square.
- **[White Rose Maths](https://whiteroseeducation.com)** digital tools and **1-Minute Maths** – bar models, number lines and short timed number-fact practice with a hint that shows the calculation in a picture.

Both are proprietary, so **no code, pictures, questions or text were copied**: Number Nest was written for Dyson-Nestbox from scratch, in six languages, with euro coins and results that go to the class mark book. Thank you to both for showing what works in classrooms.

## Phonics – Read Write Inc. and Reading Eggs

**🔤 Phonics** (1.23.0, `server/phonics/content.js`, `web/js/views/phonics.js`) follows ideas shown by two programmes many schools use:

- **[Read Write Inc. Phonics](https://www.ruthmiskin.com)** by **Ruth Miskin** – teaching sounds in sets, sound buttons under words, reading made-up words to check decoding, a short sound check for each child every few weeks, and teaching in groups by stage.
- **[Reading Eggs](https://readingeggs.com)** – short, self-paced games that children can play on their own, in class or at home, with progress the teacher and the family can see.

Both are proprietary, so **no pictures, rhymes, mnemonic phrases, cards, word lists, order of sounds or text were copied**: the sounds, their order and the words in English, French, German and Luxembourgish were written for Dyson-Nestbox, and the sounds are recorded by each school's own teachers. Thank you to both for showing what works. *Read Write Inc.* and *Reading Eggs* are trademarks of their owners; their names are used only to say where ideas came from. Dyson-Nestbox has no affiliation with them and is not endorsed by them. The decodable stories (1.24.0) are our own texts too.

## Other free software and content

- **XcodeGen** by Yonas Kolb (MIT) – makes the iOS Xcode project from `ios/project.yml` during the build on GitHub; nothing of it is in the app.

- **OpenDyslexic** by Abbie Gonzalez and **Comic Relief** – fonts under the SIL Open Font License 1.1 (see `web/fonts/README.md`).
- **GCompris**, **Tux Typing** and **Anki** – the ideas behind the three games in "Bonjour, Pip !" (listen and tap, falling words, spaced repetition). No code is used from them.
- **lod.lu** – recordings of Luxembourgish words in the Luxembourgish practice app.
- **Obtainium** and **F-Droid** – ways to install the Android app without Google.
- **Project Gutenberg** and its volunteer proofreaders (Distributed Proofreaders) – the digital editions of the public-domain books on the reading starter list (1.19.0). Books are downloaded by each school's server when staff add them; none are in this repository. Choices of books were checked against **The Online Books Page** (University of Pennsylvania).
- **Captain Sharko's Motley Flock** – story © James Dyson; also published as a printed book. The pictures (`web/books/captain-sharko/*.webp`, since 1.48.0) are those of the printed book: generated by AI (Claude and Gemini) from the drawings and sketches of **Henry Dyson-Fereday**, who is the author of those drawings, and cut from the book's pages without their text boxes. Text and pictures are **all rights reserved** (the pictures since 1.48.0, the text since 1.49.0), to the extent the law protects them, and are included with the authors' permission for reading in Dyson-Nestbox only – they are not under the EUPL (`LICENSES/LicenseRef-CaptainSharko.txt`). The versions of the text in 1.19.0 to 1.48.0 were shared under the EUPL-1.2 and stay under it. The photo page is the author's own photos of the real flock, without location data. (Before 1.48.0 the pictures were drawn in code by `tools/books/draw_sharko.py`, now removed.)

## Fonts for the styles (1.28.0)

Inter (The Inter Project Authors), Nunito (The Nunito Project Authors), Fraunces (The Fraunces Project Authors), Source Sans 3 (Adobe) and Atkinson Hyperlegible (Braille Institute of America), all under the SIL Open Font License 1.1 – licence texts in `web/fonts/styles/`. The latin subsets were taken from the Fontsource packages.
