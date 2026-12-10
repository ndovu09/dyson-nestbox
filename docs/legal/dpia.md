# Data protection impact assessment (DPIA) — template

> GDPR Art. 35. A DPIA is strongly recommended because Dyson Nestbox processes data about **children**, who are vulnerable data subjects, using new technology. Several criteria of the EDPB/CNPD lists apply (vulnerable subjects, systematic processing at scale within the school). This template is pre-filled for a typical primary school; review every answer.

## 1. Description

| | |
|---|---|
| Controller | [School] |
| Project | Introduction of Dyson Nestbox [version] for classes [list] |
| People involved | Head teacher, DPO, IT lead, [teacher representative], [parent representative] |
| Hosting | [On premises / provider, location] |
| Scale | About [n] pupils, [n] parents, [n] staff |

**Data flows:** pupils sign in via a class QR code + picture password → upload work → teacher approves → parents see their own child’s approved work and receive email notices (no content) → year end: ZIP pack emailed as a private link → automatic deletion.

## 2. Necessity and proportionality

| Question | Answer |
|---|---|
| Is each data item needed? | Yes — see the “What Dyson Nestbox stores” page. Dates of birth, addresses, phones, gender, nationality, photos as profiles and analytics are not collected. |
| Could the purpose be achieved with less? | Pupils are shown as first name + initial; emails contain no content; work is deleted after the year. |
| Retention justified? | One school year plus a download period of [30] days. |
| Information to data subjects | Privacy notice in 4 languages (template), live transparency page, letter to parents. |
| Rights | Export, correction, deletion available to admins. |
| Processors | Art. 28 agreement; EU hosting. |

## 3. Risks

Likelihood and severity: low / medium / high. “Residual” is after the measures.

| # | Risk to people | Likelihood | Severity | Measures in Dyson Nestbox and the school | Residual |
|---|---|---|---|---|---|
| 1 | A child’s work or image is seen by people outside the family (wrong parent link, shared screen, leaked link) | Medium | High | Parents see only linked children; teacher approval before sharing; emails without content; pack links private, limited downloads and expiry; staff check parent links on import | Low |
| 2 | Pupil signs in as another pupil (pictures observed) | Medium | Low–Medium | Pictures hashed, lock-out after wrong tries, new pictures in one click, class codes limited to school network, idle sign-out on shared devices | Low |
| 3 | Account takeover of an admin | Low | High | Mandatory TOTP, enforced on every page since 1.28.2 (an admin without it can only set it up); changing it needs the password and a current code; each code works once; admin sessions end after 2 hours idle (12 hours at most); rate limiting, audit log, strong passwords | Low |
| 4 | Server compromise / data breach | Low | High | No external dependencies, CSP, hardened service, updates, disk encryption, encrypted backups, breach procedure | Low–Medium |
| 5 | Location revealed through photo metadata | Medium | High | EXIF/metadata removed from JPEG, PNG and (1.28.2) WebP photos; 1.28.4: JPEGs with fill bytes handled, anything appended after the picture (motion-photo videos, trailers) cut off, unreadable JPEGs refused, all checked by fuzz tests; videos/audio re-encoded without metadata; 1.28.2: a video is shown only once processed, and an upload whose processing fails is deleted, never kept with its metadata | Low |
| 6 | Children share personal details in work or messages | Medium | Medium | Pupils cannot message each other; warnings for phone numbers, emails and addresses; teacher approval | Low |
| 7 | Inappropriate or harmful content (incl. from outside videos) | Low | High | Only teacher-uploaded videos; no recommendations or links out; allowed-websites list; concern reporting to safeguarding lead | Low |
| 8 | Data kept longer than necessary | Medium | Medium | Automatic deletion, deletion log, backup rotation | Low |
| 9 | Loss of data (no backup) | Medium | Medium | Nightly encrypted backups of the database and the files (since 1.9.0), restore test on the Health page | Low |
| 10 | Over-monitoring of staff or families | Low | Medium | Audit log limited to 12 months and to accountability; admin reading of messages logged and visible | Low |
| 12 | Pupils' devices contact lod.lu when the Luxembourgish app plays native-speaker audio | Medium | Low | Luxembourg State service; only the IP address is visible; listed on the transparency page; can be switched off in `app.json` | Low |
| 13 | Recordings of children's voices reading aloud | Medium | Medium | Only with the parents’ agreement to voice recordings (refused by the server otherwise); recorded only when the pupil chooses to; stored on the school server; heard only by the pupil's staff (not by other families); no speech recognition or automatic scoring (no AI, EU AI Act not engaged); deleted with the pupil's work | Low |
| 14 | A competence overview used to judge individual teachers or pupils | Low | Medium | Overview shows counts per class only, never names; admin-only with two-step sign-in | Low |
| 15 | Photos, videos or voices of a child are kept or shown to other families without the parents’ agreement, or after one parent has said no | Medium | High | Parents’ choices asked separately for use of Nestbox, photos, voice and sharing, nothing pre-ticked, no answer = no; any parent’s no wins (Civil Code art. 372-1) and sharing needs every parent with parental responsibility; enforced on the server: no saving without agreement, voice uploads refused, photos of children without agreement wait for a teacher's confirmation, withdrawn agreement hides shared work from families at once; every answer and every teacher confirmation is recorded | Low |
| 16 | A parent without parental responsibility, or a separated parent, learns the other parent's choices, meetings or what they were asked to pay | Low | Medium | Parents see only their own answers and the combined result; admins mark parents without parental responsibility, whose answers are not counted; (1.22.0) separated parents' meetings and summaries are kept apart, and library amounts go only to the parents marked as getting the school's bills | Low |
| 11 | Transfers to non-EU providers (staff sign-in, push notifications) | Low | Low–Medium | Google/Microsoft sign-in optional, staff only, no pupil data sent; push notifications optional and empty (no names or content; the device then asks the school's server); providers certified under the EU–US Data Privacy Framework (adequacy decision of 10 July 2023) | Low |
| 17 | A video meeting is joined by someone who should not be there, or is recorded | Low | High | Only the teacher, the child's parents and colleagues the teacher invites can join, only in the booked time window, at most 4 people; the server names every participant; no recording feature, and the guides ask everyone not to record; calls encrypted device to device; the school's own TURN relay (no outside company) | Low |
| 21 | Participants in a video call learn each other's IP address (and so roughly where they are) | Medium | Low–Medium | Since 1.16.1 calls go through the school's own TURN relay when one is set (`MEETING_RELAY_ONLY=all`, the default), so each device only sees the school server's address; the relay cannot see or hear the call (encrypted end to end) | Low |
| 22 | Full-quality photos and videos kept for the yearbook are copied or kept after a family says no | Medium | Medium | 1.18.0: full-quality copies only with the yearbook choice of every parent with parental responsibility; checked at upload, when posted, at every download, and hourly (copies deleted within the hour of a no); downloads are staff-only and logged; the downloaded ZIP says to delete the files once the yearbook is printed | Low |
| 23 | Yearbook photos sent to a printer show children whose families said no (for example classmates in the background), or are kept by the printer | Medium | Medium | 1.20.0: before any export, staff confirm that only children whose families agreed can be recognised (and leave out or crop other photos); neutral file names (`class-0001.jpg`) can replace children's names; the ZIP says to delete the files after printing; the school signs an Art. 28 agreement with the printer (template: processor agreement, “Printers”); every export is logged | Low |
| 24 | The school library shows what a child reads, or a review, to people who should not see it | Low | Low–Medium | 1.20.0: loans visible only to librarians, the child and the child's family; reviews visible to others only after a librarian approves them, with the first name and year only when the family agreed to share work (otherwise “A reader in year …”); ISBN look-ups send only the ISBN, from the server; covers stored on the school server; reviews deleted and the name removed from open loans when the child leaves | Low |
| 25 | A child is embarrassed or blamed because their family was asked to pay for a lost book, or the wrong parent is asked | Low | Low | 1.22.0: off until the school turns it on; amounts are shown only to librarians and the parents marked as getting the school's bills, never to the child or other families; the school can waive or correct an amount; an unpaid amount is cancelled when the book is found; deleted with the child's account | Low |
| 26 | Phonics practice results make a child feel judged, or a teacher's recorded voice is used beyond the school | Low | Low | 1.23.0: no timers, rankings or scores shown to other children; families see a short summary of their own child only; children's voices are never recorded; teachers' recordings are heard only by staff and pupils of the school and deleted with the teacher's account | Low |
| 27 | Families write health details (allergies, medicines) into a trip form, which more staff see than the school's medical form allows | Medium | Medium | 1.24.0: staff are warned not to ask about health when they write a form, and asked again if a question looks like one; families see the same advice; forms and answers are deleted 90 days after the day | Low |
| 28 | A cover teacher keeps access to a class after the cover, or sees more than needed | Low | Medium | 1.24.0: access starts on the first day and ends after the last day by itself (checked every minute and at each sign-in); a cover can last at most 120 days; admins can pause the account afterwards; everything the cover teacher does is in the activity log under their own name | Low |
| 29 | Messages sent for translation reach an outside company | Low | Medium | 1.24.0: only a translation service set up by the school itself (LIBRETRANSLATE_URL; http only on the school's own network); only text someone asks to translate; kept 30 days; nothing is translated automatically | Low |
| 30 | A home reading record or reading challenge makes a child feel judged or compared | Low | Low | 1.24.0: no rankings – children and families see the class total and their own books only; teachers see each child | Low |
| 31 | Someone at the library self-service station types another child's card number, sees their books and borrows in their name (the family could be asked to pay for a lost book) | Medium | Medium | 1.25.0: card numbers are random (8 digits and a check digit); old ones were renumbered; the station keeps the reader on the server, never from the browser; it slows down after 10 unknown codes a minute | Low |
| 32 | A family's yes to a trip is counted although the trip changed after they answered | Medium | Medium | 1.25.0: each answer keeps the version and a copy of what was agreed; a change to the facts makes earlier answers stop counting and e-mails the families to confirm again | Low |
| 33 | A YouTube or Vimeo video shows children something unsuitable: adverts, suggested videos, comments, or a part the teacher did not check; the child's device is seen by Google or Vimeo | Medium | Medium | 1.26.0: links are checked by the server (oEmbed); children see a copied picture until they press play; the privacy-enhanced player plays only the chosen part and Dyson Nestbox closes it as soon as it ends, then shows the teacher's questions; comments and other videos are never shown; nothing is sent about the child; a member of staff must tick that they watched the whole part (name and time kept), and a new clip needs a new tick; the page may frame only youtube-nocookie.com and player.vimeo.com. Adverts chosen by the owner cannot be blocked (YouTube's terms forbid it): guides tell staff so and recommend files on the school's server for the youngest children | Low–Medium |
| 34 | The room usage map is used to monitor individual staff | Low | Low | 1.26.0: only room managers and admins see it; it shows rooms, weekdays and periods, never who was turned away; bookings and demand are deleted a year after the day | Low |
| 35 | A learning plan reveals a child's special educational needs, disability or health to people who should not see it (other staff, other families, a stolen database) | Medium | High | 1.27.0: text encrypted at rest; only the staff who teach the child, plan leads chosen by admins and admins can open it, and every opening is logged; families see it only when the school shares it, and never staff-only notes; the child sees only the child-friendly target lines; deleted with the pupil; guides say not to copy medical reports into plans. Schools confirm the art. 9 legal basis with their DPO before use | Low–Medium |
| 36 | Praise is used to compare or rank children, or a child is never praised | Low | Medium | 1.27.0: no totals, points, rankings or league tables are shown to children, families or other staff; teachers privately see who has not been praised this week | Low |
| 37 | A club register shows a child absent but nobody notices (safeguarding) | Medium | High | 1.27.0: when today's register marks a child absent, their families get an e-mail at once; cancelled sessions are e-mailed to families | Low–Medium |
| 38 | Staff training records are used for performance management beyond their purpose | Low | Low | 1.27.0: only training leads and admins see everyone's records; each person sees their own; deleted with the staff account | Low |
| 39 | Someone with an email account or a stolen password reads safeguarding concerns, learning plans or every class | Medium | High | 1.28.2: two-step sign-in required for admins, safeguarding leads, plan leads and staff who see every class (and for all staff if the school chooses); email sign-in links never replace it; until it is set up, the account can only set it up | Low |
| 40 | A safeguarding concern is read by the wrong person, from the database or a backup, or lost before the school records it | Medium | High | 1.28.2: concerns and meeting notes are encrypted at rest; only admins and safeguarding leads open concerns, and every opening and download is logged; closing reminds the lead to copy the concern into the school's child-protection record (download offered); deletion counts 90 days from closing | Low |
| 41 | A disabled pupil, parent or member of staff cannot use the service, or does not know how to report it | Medium | Medium | Accessibility features (keyboard, screen readers, dyslexia font, sizes, contrast, read aloud); 1.28.2: the school publishes an accessibility statement with a contact and the enforcement procedure (law of 28 May 2019) | Low |
| 18 | Meeting notes contain sensitive details about a child or family | Medium | Medium | Private notes only for staff who teach the child; the family summary is written separately and sent only when the teacher chooses; deleted after 365 days or with the child's account; the teacher guide asks for short, factual notes | Low |
| 19 | Photos taken offline stay on a lost or shared phone | Medium | Medium | Kept inside the app (not the gallery, not backups), no names stored, sent only to the same signed-in person and then deleted; on shared Android tablets closing the app forgets whose they are | Low |
| 20 | Notification services learn who uses the school's service | Low | Low | Optional, turned on by each person; pushes are empty (no content, no names); the device then asks the school's server | Low |

> Updated for Dyson Nestbox 1.28.2 (December 2026): risks 3, 5, 39, 40 and 41.

## 4. Decision

| | |
|---|---|
| DPO advice | [text, date] |
| Residual risk acceptable? | [Yes / No] |
| Prior consultation with CNPD needed (Art. 36)? | [Normally no, if residual risks are low] |
| Approved by | [name, role, date] |
| Next review | [date — at least yearly, and after major updates] |
