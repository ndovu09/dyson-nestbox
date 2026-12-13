# Parents’ choices (consent)

From version 1.2.0, parents choose what Dyson-Nestbox may do with their child’s work, and the app **enforces** those choices. This page explains the questions parents are asked, how the answers of two parents are combined, what the app blocks, and what the school still has to do itself.

> This page explains how the software behaves. It is not legal advice. Ask your data protection officer (DPO) to check the settings and the wording of your privacy notice before you start.

## The four questions

Parents answer each question with **Yes** or **No**. Nothing is ticked in advance, and there is no “accept all” button.

| Question | What it covers | Who sees it | If the answer is no |
|---|---|---|---|
| 🥚 **Using Dyson-Nestbox for school work** | Drawings, writing, quiz answers, spelling and times tables practice, practice apps | The child’s teachers and family | The child can sign in and look at tasks, but **nothing they do is saved** |
| 📷 **Photos and videos in which the child can be seen** | Photos and videos in the child’s own nest | The child’s teachers and family | Every photo or video **waits for the teacher**, who confirms the child cannot be seen (for example a photo of a model or a page) or deletes it |
| 🎤 **Recordings of the child’s voice** | Voice notes, reading aloud, spoken quiz answers, videos | The child’s teachers and family | The child **cannot record** (the buttons are hidden and the server refuses recordings) |
| 👥 **Photos of the child seen by other families in the class** | Group work copied into classmates’ nests | Families of the other children in the group | Group photos and videos **wait for the teacher** before classmates’ families can see them |

The first question can be switched off in **Admin → Parents’ choices** (see [The first question](#the-first-question) below). The other three are always asked.

Drawings made on the tablet’s drawing pad are not photos, so they never need a check. Files that are images (for example a photographed worksheet uploaded as a file) are treated as photos.

## How answers are combined

1. **No answer counts as no.** The Luxembourg data protection authority (CNPD) advises that, without a reply, a pupil may not be photographed or filmed.
2. **A no from any parent with parental responsibility wins.** If one parent says yes and the other says no, the parents disagree, and the answer is **no** until they agree or a court decides. Under the Luxembourg Civil Code (art. 372-1), when parents share parental authority, each act needs both of them; for everyday acts each parent is presumed to act with the other’s agreement, and in a disagreement the parents go to the family court.
3. **Everyday choices** — using Dyson-Nestbox, photos and voice in the child’s *own* nest, seen only by school staff and the family — need **one parent’s yes**, as long as no other parent says no.
4. **Photos seen by other families** are not an everyday act, so **every parent with parental responsibility** that the school has linked to the child must say yes, or the school records a paper form signed by all of them. Until then the answer shows as “½ Waiting for the other parent”.
5. **Parents without parental responsibility** (for example a step-parent, or a parent whose authority was withdrawn by a court) can be marked on the pupil’s page: **Admin → Pupils → the pupil → Parents → untick “holds parental responsibility”**. Their answers are then not counted and they are not asked. For separated parents – who gets the school's bills, and meetings kept apart – see [separated parents](separated-parents.md) (1.22.0).

Teachers and admins see the result for each question, and each parent’s own answers. Parents see the result and their own answers, but **not the other parent’s answers**, because those may be private (for example after a separation). If parents disagree, a parent is told that the parents gave different answers.

## Where parents answer

- When a parent signs in and has not answered every question for a child, Dyson-Nestbox shows **Choices for {child}** first. They can still open Settings, Help and the privacy page, but nothing else until they answer.
- Parents can change their answers at any time with **🛡️ Choices for {child}** on their child’s page. Saying no is as easy as saying yes (GDPR Art. 7(3)).
- Every answer is saved as a new record with the date. Nothing is overwritten, so the school can show who agreed to what and when (GDPR Art. 7(1)).

## Paper forms, letters and emails

Not every family will use the app. Teachers and admins can record a paper form, letter or email:

**Class → 🛡️ Parents’ choices → Details → Record a paper form, letter or email**, or the **🛡️ Parents’ choices** button on the pupil’s page.

Write who signed it (for example “mother”, “both parents”, “guardian”), tick **Signed by everyone with parental responsibility** if that is true, and answer each question. The record shows who entered it. **Keep the signed paper**: the school must be able to prove consent. A printable form in four languages is in [legal/image-consent.md](../legal/image-consent.md).

A paper form counts like a parent’s answer. If a parent later answers differently in the app, the two answers are combined using the rules above.

## What the app enforces

| Situation | What happens |
|---|---|
| No parent has agreed to using Dyson-Nestbox (first question on) | The pupil sees “Your grown-ups need to say yes first”. The server refuses to save posts, uploads, quiz answers, spelling, times tables and practice-app progress. |
| A pupil whose family has not agreed tries to join a group | Refused, with the child’s name, after their pictures are checked |
| No agreement for voice | Voice and video buttons are hidden; the server refuses voice uploads (also for anyone in a group) |
| No agreement for photos | Photos and videos go to *To approve*, even in classes where approval is off. The teacher must confirm the child cannot be seen. |
| A group includes a child without agreement for other families | The copies in the other children’s nests wait for the teacher |
| A teacher adds a photo for a child without agreement | The teacher is asked to confirm the child cannot be seen |
| A parent **withdraws** agreement | Work already shared is **hidden from families straight away** (and the files cannot be opened) until a teacher checks it. It is listed under *To check because of parents’ choices* on the class page. Reading recordings of a child without voice agreement are listed with a Delete button. |
| End of year (Hatch pack) | Group work showing a classmate whose family did not agree to sharing is left out of the other children’s packs. Each pack includes the child’s own consent history. |

“Approve all” skips work that needs a check, so it is never approved by accident. Every teacher confirmation is kept with the work and logged in the activity log (*consent_checked*).

## The first question

Under the GDPR, a public school uses pupils’ work mainly because it is needed for its educational task in the public interest (Art. 6(1)(e)), not because parents consented. Consent is then not always the right legal basis for ordinary school work, and the CNPD has noted that some processing in schools can rest on the public task. For photos, videos and voices — the child’s image — Luxembourg and CNPD guidance expect the agreement of the parents (and of the child from about age 13).

So the first question (“Using Dyson-Nestbox for school work”) is **on by default**, as the school asked for it, and works as the parents’ agreement to the school using this tool. If your DPO decides that ordinary school work rests on the public task, untick **Pupils can only add work after a parent has agreed to the use of Dyson-Nestbox** in **Admin → Parents’ choices**. The three questions about images and voice stay on.

## A new school year

**Admin → Parents’ choices → Ask all families again** starts a new round. Earlier answers are kept as history but stop counting, every family is asked again when they next sign in, and — if the first question is on — pupils cannot add work until a parent answers. CNPD guidance suggests a form at the start of each school year.

## Overview and export

**Admin → Parents’ choices** shows, for each class, how many pupils have no answer and how many are allowed for each question, with a CSV download (logged as *consent_exported*). Each class has a **🛡️ Parents’ choices** tab with a table for every pupil, and the class’s pupil list shows ⏳ (no answer), 📷✕, 🎤✕ or 👥✕ next to names.

## What the school still has to do

- Tell families how Dyson-Nestbox is used — the [privacy notice](../legal/privacy-notice.md) (Art. 13) — and link it in **Admin → School settings → Privacy notice link**; parents see the link on the choices screen.
- **Respect the child’s own wishes.** Parents decide, but children should be involved according to their age and maturity (Civil Code art. 372). The CNPD recommends also asking the child from about age 13. Teachers should not take or share a photo of a child who does not want it, whatever the parents said.
- Keep signed paper forms for as long as the data they cover is kept.
- Mark parents without parental responsibility, and correct parent links when families change.
- Ask families again at the start of each school year if your DPO recommends it.

## Sources

- GDPR Art. 6, 7, 8 and 13; Luxembourg Act of 1 August 2018 (age of digital consent 16).
- Luxembourg Civil Code art. 372 and 372-1 (parental authority), as reformed by the Act of 27 June 2018.
- CNPD, *Le droit à l’image* guidelines (2018) and *Fiche pratique: photos ou vidéos en milieu scolaire*.
- BEE SECURE, *Droit à l’image* fact sheet and consent form template.
