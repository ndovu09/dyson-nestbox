# Reading and seeing settings

Every account can choose how Dyson Nestbox looks and reads. The settings are saved with the account, not on the device, so a pupil gets the same settings on any shared tablet as soon as they sign in.

## Dark mode and descriptions (1.12.0)

- **Colours:** *Settings → Accessibility → Colours* – light, dark, or the same as your device. (Staff and parents; pupils keep the bright look.)
- **♿ Describe for screen readers:** teachers (and the pupil who made it) can add what a picture shows and the words of a recording. Screen readers read the description instead of "image".
- **♿ Accessibility check:** admins find it in *Admin → Health*. It checks the main pages automatically; a person still checks keyboard use and screen readers ([review checklist](../review/accessibility.md)).

These ideas come from Trellis by Aleksandar Gjorgjiev ([credits](../credits.md)).

## The settings

| Setting | What it does |
|---|---|
| **Letters: easier to read** | A clear font with wider spacing between letters and words, taller lines and no italics. Helps many readers, including pupils with dyslexia. |
| **Letters: dyslexia font** (1.10.0) | The same spacing with **OpenDyslexic**, a font with heavier letter bottoms that some readers with dyslexia find easier. The font comes from the school's own server. (If the server operator has not added OpenDyslexic yet – `scripts/get-fonts.sh` – a similar rounded font, Comic Relief, is used.) Try both: readers differ in what helps them. |
| **Text size: large / very large** | Makes all text bigger. |
| **Higher contrast** | Darker text and borders. |
| **Less movement** | Turns off animations (also follows the device's own "reduce motion" setting). |
| **Read task instructions aloud automatically** (pupils) | When a pupil opens a task, the instructions are read aloud straight away, with each word highlighted. |

## Who changes them

- **Staff and parents**: *Settings → Accessibility: reading and seeing*.
- **Pupils**: their teacher sets them on the pupil's page (class → Pupils → the pupil → *Reading and seeing settings*). Young pupils do not need to find a settings page.

## Read it to me

Task instructions and quiz questions have a 🔊 button that reads the text aloud and highlights each word as it is spoken, so pupils can follow along.

- It uses the voices built into the tablet or computer. The text is not sent anywhere.
- Many devices have **no Luxembourgish voice**. The button then says so. For Luxembourgish (and for the youngest pupils in any language) the teacher's own **spoken instructions** are best: record them when you create the task. They are always shown first.
- To add voices: on iPad, *Settings → Accessibility → Spoken Content → Voices*; on Chromebooks and Windows, in the system's language settings.

## Screen breaks

If the school turns on the *screen-break reminder*, pupils see a calm full-screen message after the chosen number of minutes, suggesting they stand up, stretch and look out of the window. It lasts one minute. Nothing is recorded.

## What we chose not to include

**Speech to text** (dictation) is not built in: browsers send the recording to Google or Apple to turn it into text, which is not acceptable for children's voices. Pupils can record their voice instead, which stays on the school's server.

## Styles (1.28.0)

If your school offers them, **Settings → Style** changes the look: for example **Clear** (high contrast, thick borders and the Atkinson Hyperlegible font, made for readers with low vision) or **Night** (always dark). The reading settings above still work with every style. See [styles](styles.md).
