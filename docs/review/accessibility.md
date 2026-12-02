# Review pack: accessibility

**Goal:** WCAG 2.2 level AA for staff and parents; pupils' screens must work for young children, including those who cannot read yet, use a switch or need large text.

## What to test
Use the demo (front page → **Try the demo**) as a pupil, a parent and a teacher, on:
- a phone with **TalkBack** (Android, in the browser and in the Dyson Nestbox app) and **VoiceOver** (iPhone, iPad);
- a computer with **NVDA** or **JAWS** (Firefox or Chrome) and keyboard only;
- 200% zoom and the device's largest text size.

## Pages that matter most
1. Pupil sign-in by QR code and picture password; adding work (photo, drawing, voice, worksheet with labels); "I can…" rating; class wall.
2. Parents: the choices screen (consent), the nest feed, hearts and comments, the calendar (replying, booking a meeting), settings.
3. Teachers: approving work, feedback (stickers, comment bank, voice), the task overview, the classroom toolkit (timer and noise meter on a board).
4. Pop-up windows everywhere: focus moves into them, Escape closes them, focus comes back.

## Already built in (please check they work)
- *Reading and seeing* settings (Settings): bigger text, dyslexia-friendly font, more spacing, less motion, high contrast, read-aloud.
- Skip link, visible focus, labels on icon buttons, `aria-live` messages.
- Colours: brown and cream with contrast checked for normal text.

## Known gaps
- The drawing pad and pen marks on a picture cannot be used without pointing; a typed description is the alternative (caption).
- The noise meter shows loudness as colour and a face; the text below says the same.

Please report each problem with: page (the address after `#`), device and screen reader, what you did, what happened, what you expected. **Report a problem** at the bottom of each page sends the technical details too.
