# How to check what Dyson-Nestbox does

Dyson-Nestbox is meant to be fully open about what it does with children's data. You do not have to take anyone's word for it: everything below can be checked.

## What you can check without signing in

| Where | What it shows |
|---|---|
| **What Dyson-Nestbox stores** (link at the bottom of every page, `/#/privacy`) | Every kind of data the app keeps, why, and when it is deleted. The list is generated from the program itself, so it cannot drift from what the program does. It also lists data that is never collected and any outside website a pupil's device may contact. |
| **This documentation** (`/docs/`) | The guides, the data-protection templates and the security documents for the exact version running on this server. |
| **Version** (front page and footer) | The version number. [What changed in each version](../CHANGELOG.md) is listed here too. |
| `/.well-known/dyson-nestbox.json` | A machine-readable summary of the same information. |
| `/.well-known/security.txt` | How to report a security problem. |
| **Source code** (link on the front page) | The complete program, published under the EUPL-1.2 licence. Anyone can read it, run it or have it audited. |
| **Information on the front page** | If the school turned it on: who runs this installation, where it is hosted and who to contact. |

## What the app never does

- No adverts, analytics, tracking pixels, third-party scripts, outside fonts or social-media buttons. The browser's security policy (Content Security Policy) only allows code from this server; you can check the response headers in any browser's developer tools.
- No artificial intelligence. Nothing is marked or scored automatically from children's work or voices. Reading-aloud recordings are listened to by a teacher.
- No speech recognition. "Read it to me" uses the voices built into the device, so the text never leaves the tablet.
- No data is sold or shared. Emails never contain pupils' work, only a link to sign in.
- Pupils cannot message each other. They only see a classmate's work when a teacher puts it on the class wall and that child's family allowed it (1.9.0); comments there are read by a teacher first.

- The optional **Security checks** card on the sign-in page (`PROJECT_BADGES`, 1.32.0) shows the project's OpenSSF results (1.35.0: and its REUSE compliance; 1.36.0: and the result of Dyson-Roost, the project's own weekly check, named as such) without loading anything from those websites: the school's server fetches them once a day, and only a click on a badge opens the website it comes from.
- The optional **Dyson-Roost badge for this server** (1.37.0, off until an admin turns it on at **Admin → Updates**) publishes `/.well-known/dyson-roost.json` and tells Dyson-Roost the server's address, nothing else. Open that address on any server to see whether it is on and exactly what it says. The pages `/privacy` and `/legal` are the two it points to. See [a Dyson-Roost badge for your server](admin/server-badge.md).

## Pip’s video guides

The walkthrough videos for pupils and parents (`/#/guide/pupil`, `/#/guide/parent`) are files in the program itself (`web/guides/`), played from the school’s server. No video website is used, nothing is tracked, and the words of each video are written out on the page.

## Work saved on a device

If there is no connection when work is added, it is saved in that browser or app (on that device only), sent as soon as the connection is back, and then deleted from the device. Work that is never sent is deleted after 14 days. Each person only sees and sends their own saved work.

## Phone notifications

In the Android app, parents and staff can turn on notifications. The phone keeps a random key that can only ask the school's server how many new things there are. The server stores a hash of the key and when it was last used, and deletes it when notifications are turned off, on sign-out, or after 90 days unused. The notification shows a number and the school's name, never names, pictures or messages, and no push service (Google or other) is involved.

## Support link

The sign-in page has a small **♥ Support this project** link and the admin overview has a **Donate** button. They are plain links to the project’s PayPal donation page: no PayPal code is loaded and nothing is sent to PayPal unless someone clicks. Pupils never see them. The server operator can hide them with `DONATE_URL=` in the settings file.

## Where the data lives

All data stays on the school's own server: a database file and a folder of uploaded files. Since 1.9.0 uploaded files are encrypted on disk (AES-256-GCM, with a key made from the server's secret key), and the nightly backups of the database and the files are encrypted too. **Admin → Health** shows whether every file is encrypted and when the last backup and restore test were. Nothing is copied to the developers or to any cloud service. The only exceptions are listed on the *What Dyson-Nestbox stores* page (for example, the Luxembourgish practice app plays native-speaker recordings from lod.lu, a Luxembourg State website).

## Who can see what

| Person | Can see |
|---|---|
| Pupil | Their own work, feedback and practice. |
| Parent or guardian | Their own children's work after a teacher has approved it, and only what every family's [choices](admin/consent.md) allow. Their own answers to the choices, not the other parent's. |
| Teacher and support staff | The classes they are given. |
| School admin | Everything in the school; reading other people's messages is recorded in the activity log. Admins must use two-step sign-in. |
| A colleague tagged on one piece of work (1.7.0) | That piece of work only, read-only, until the tag is removed or the work is deleted. Tagging is recorded in the activity log. |
| Staff added to a parent conversation (1.7.0) | That conversation, including earlier messages. The parent sees who joined, who it was passed to and who left. |
| Staff who passed a parent conversation on (1.28.5) | A read-only copy of that conversation up to the moment they passed it on – never later messages. It goes with the usual message retention, or earlier if they delete it; deleting it is recorded in the activity log. |
| Teacher running a live lesson (1.29.0) | The pupils of the class who joined with their camera on, live, and anyone they let speak; the register (who joined, first and last seen). Never recorded. |
| Pupils in a live lesson (1.29.0) | Only whoever the teacher lets present – the teacher, or one pupil – never the other pupils, and only those the teacher lets speak. |
| Admins (1.29.0) | **Server status**: numbers only – load, free space, how many people are signed in (no names). |
| School leaders' competence overview | Numbers only, never pupil names. |
| Other families in the class (1.8.0) | Class story photos only of children whose families allowed it; hidden at once if a family changes its mind. Never another child's work, hearts, comments, replies or meeting times. |
| The child's family (1.8.0) | Their hearts and comments on the child's own work; a teacher reads each comment before the child sees it. |
| Whoever has a private calendar link (1.8.0) | The events and booked meetings of that one person, nothing else. Only a hash of the link is stored; its owner can stop it. |
| Classmates (1.9.0) | Work a teacher put on the class wall, only if that child's family allowed *other families may see*; not the teacher's feedback, the child's self-rating or the family's hearts. Their own kind comments after a teacher approved them. |
| Staff, for news (1.9.0) | How many families have opened a news item ("seen by 12 of 20 families"), never which ones. |
| The school's IT team, for problem reports (1.9.0; 1.30.0: IT admins and admins ticked as IT team – all admins if there are none) | What the person wrote and the technical details shown to them before sending (version, page, screen size, browser, language, recent error messages), and a screenshot with their marks if they chose to add one (1.29.1). Nothing is sent outside the school's server. IT admins see only this, the server's health and status – never classes, children, families or messages. |
| A family's mailbox (1.9.0) | The Friday summary: numbers, the title of the best work, and a picture of it only if that family turned this on in Settings (a picture in an email leaves Dyson-Nestbox). Families can turn the summary off. |
| The Dyson-Nestbox developers (1.10.0) | Only what a person chooses to send with **💡 Ideas and feedback**: it opens their own email program with their message and technical details they can read first (versions, page without numbers, screen, browser, language, recent error messages). Nothing is sent automatically, and pupils do not have the link. The school can change or hide the address (`FEEDBACK_EMAIL`). |
| The Dyson-Nestbox developers, on their own server only (1.50.0) | On a server where the operator has set `FEEDBACK_EXPORT_TOKEN` – meant for the project's own site, dyson-nestbox.fr – **💡 Ideas and feedback** is a form that is saved on that server: the words, what they are about, the sender's role, the language, the page as a pattern without numbers, and the version. No name, no email address, no school. Once a week the developer's review reads the new messages with an AI assistant (Claude, by Anthropic), which sorts them into a list; the developer decides what is done. The form says so before anything is sent. Deleted after 12 months. Pupils do not have the link. See [Ideas and feedback](developers/feedback.md). |
| Teachers, for vocabulary practice (1.11.0) | Each answer in “Bonjour, Pip !” (word, skill, right or wrong, kind of mistake) and spoken answers, only for teachers who can see the pupil. Spoken answers are recorded only with the parents’ agreement to voice recordings and are never scored automatically. Families see one line in the Friday summary. |
| Browser push services (1.13.0) | When someone turns on *Notifications in this browser*: Apple, Google, Mozilla or Microsoft (whichever runs that browser's push) receives an **empty** message for that browser – no names, text, pictures or counts – and learns only that something happened at that time. The device then asks the school's server what to show. Never for pupils; turned off at sign-out. |
| Number Nest (1.13.0) | A pupil's one-minute results (best score per set, right and wrong totals, facts to work on, minutes) go to their own teachers in *Practice* and the mark book. Using the tools themselves (blocks, frames, coins…) stores nothing. |
| Teachers, for parent meetings (1.14.0) | The language a family would like to speak and what they would like to talk about, if they choose to say; only the teacher of that meeting and admins. Waiting lists show the child's and parent's names to that teacher. |
| Video meetings (1.14.0) | Picture and sound go straight between the teacher's and the family's devices, encrypted (WebRTC). The school's server passes on only the short set-up messages, keeps them in memory during the call and never stores them; nothing is recorded. If the school runs a TURN server, it may relay the encrypted call but cannot see or hear it. |
| Meeting notes (1.15.0) | The teacher's private notes: only staff who teach the child and admins. The summary: also the child's parents, once the teacher sends it. Deleted 365 days after the meeting. |
| Group video calls (1.16.0) | Up to 4 people: the teacher, the child's parents and up to two colleagues the teacher invites (who is invited is stored with the meeting time and deleted with it). Each device sends its picture and sound straight to the others; nothing is recorded, and the set-up messages stay in the server's memory only. The confirmation e-mail after booking carries a calendar file with the time, the teacher and the child's first name. |
| Capture now, add later (1.15.0) | Photos and recordings wait in the app's private storage on that phone, with only the school's address and the signed-in person's number (no names). They are sent only to that same person's account, then deleted from the phone. On the server, captures not added to a nest are deleted after 7 days. |
| Dyson-Mills Data (1.14.0) | A pupil's charts, pictograms and branching database (with small copies of any pictures added) are saved to their account; teachers see counts (questions, levels, pictures added to the nest). Pictures the pupil adds to their nest are ordinary work, approved by the teacher. |
| The noise meter (1.8.0) | Nothing: it only measures loudness in the browser; no sound is recorded or sent. |

## At the end of the year

Every family gets a **Hatch pack**: a file with all their child's work that opens in any web browser, a printable *book of the year*, and the same data in a machine-readable format. After the download period, everything is deleted automatically. The deletion log (counts only, no names) shows that it happened.

## Checking a running server yourself

1. Open `/#/privacy` and compare it with [the retention schedule](legal/retention.md).
2. Open your browser's developer tools → Network, and use the app: every request goes to this server only.
3. Compare the version in the footer with the [source code](../README.md) of the same version.
4. Ask the school for an *access request export* (GDPR article 15): admins can download everything stored about a person.
