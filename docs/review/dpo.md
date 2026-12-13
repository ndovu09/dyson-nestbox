# Review pack: data protection officer (DPO)

**Ask for:** a written opinion on whether Dyson-Nestbox may be used with pupils, and on what conditions.

## Send the DPO
1. [Record of processing](../legal/record-of-processing.md) and the [DPIA](../legal/dpia.md).
2. The [privacy notice](../legal/privacy-notice.md) (also in [French](../legal/privacy-notice.fr.md), [German](../legal/privacy-notice.de.md), [Luxembourgish](../legal/privacy-notice.lb.md)) and the printed letter to parents (Admin → Letter to parents).
3. [Retention](../legal/retention.md) and the live page **What Dyson-Nestbox stores** (link at the bottom of every page): it lists every kind of data, why it is kept and for how long, and is generated from the program itself.
4. [Parents' choices](../admin/consent.md) and the [image consent form](../legal/image-consent.md).
5. [Processor agreement](../legal/processor-agreement.md) (hosting) and the [breach procedure](../legal/breach-procedure.md).
6. [Transparency](../transparency.md): who can see what.

## Questions to ask
- **Legal basis:** is the use for teaching a task in the public interest (GDPR art. 6(1)(e)), with parents' consent only for photos, voice and sharing? Or is consent needed for the account too (Dyson-Nestbox's first choice)?
- **Children's own say:** from what age should pupils agree themselves (Luxembourg: 16 for online services; the school may want to ask from 13)?
- **Hosting:** server in France (Scaleway, Paris), email via Scaleway in France. Is a processor agreement with the hosting company enough?
- **New since 1.8.0, please check each:**
  - *Class story* – photos of class life; only children whose families allowed photos **and** "other families may see"; hidden at once if a choice changes.
  - *Family comments and classmates' comments* – a teacher reads every comment before the child sees it.
  - *Calendar and parent meetings* – replies and bookings; families never see who booked other times; private calendar links stored as a hash.
  - *Video meetings (1.14.0–1.16.0)* – peer-to-peer WebRTC with the school's own TURN relay, at most 4 people (teacher, the child's parents, up to two invited colleagues), never recorded; set-up messages in memory only. Please decide whether video meetings need a line in the school's record of processing (template updated) and whether the school's rules should say that participants may not record.
  - *Meeting notes and summaries (1.15.0)* – private notes for staff who teach the child, an optional summary sent to the family; kept 365 days.
  - *Booking confirmations (1.16.0)* – an e-mail with a calendar file (time, teacher, child's first name and initial) to the child's responsible parents.
  - *Offline capture in the phone apps (1.15.0)* – photos and sound kept inside the app until sent to the same signed-in person; unattached captures deleted on the server after 7 days.
  - *Push notifications (1.13.0)* – empty pushes through the browser or phone maker's push service; the device then asks the school's server.
  - *Weekly summary email* – counts only; a **picture** of the best work only if the family turns it on, with a warning that it then leaves Dyson-Nestbox.
  - *Problem reports* – technical details shown to the person before sending; kept 90 days after they are solved.
  - *Encryption* – uploaded files, Hatch packs and backups are stored encrypted (AES-256-GCM).
- **Retention:** are the periods in [retention.md](../legal/retention.md) right for the school?
- **Information:** is the letter to parents clear enough? Does it need the DPO's contact details?

## Practical
Show the DPO the demo (front page → **Try the demo**) as a parent and as a teacher: the choices screen, what a parent sees, the class story, the "What Dyson-Nestbox stores" page.
