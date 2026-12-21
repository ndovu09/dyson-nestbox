# Risk assessments

*New in 1.40.0.* Staff write a risk assessment for a piece of equipment or an activity. It goes through your school's **approval chain**, for example Safety officer → Head teacher. Everyone reads the approved version, from a QR label on the machine for example, and confirms they have read it. Before an assessment runs out, its author and the safety officer are told, so that they can change and renew it.

## Writing one

**⚠️ Risk assessments → New risk assessment.** Any member of staff can write one.

- **Equipment and responsibility:** the name, the room, the responsible member of staff, and what staff must be able to do before they use it.
- **Who may use it:** adults only, pupils with direct supervision, or pupils on their own from a set age.
- **Hazards and control measures:** add each hazard and what is done about it, one measure per line. **Add a common hazard…** gives nine usual workshop hazards with measures to start from.
- **Rating:** Severity (A, 1 to 5) × Likelihood (B, 1 to 5) = Risk rating (C), with the control measures in place.

| Rating | Meaning |
|---|---|
| 16–25 | **Stop!** Do not start until the risk is controlled. The page shows STOP – do not use. |
| 10–15 | High risk: act straight away. |
| 6–9 | Medium risk: tighten the controls. |
| 3–5 | Low risk. |
| 1–2 | Minimal risk. |

- **Emergency arrangements, notes and review:** the shut-off, spills and burns, first aid, and how often it is reviewed (every 6 months, every year or every 2 years).

**Save as a draft** keeps it for you. **Save and send for approval** sends it round the chain. If something is missing, the page lists it.

## Approval

At each step one of the named people opens the assessment and presses **✅ Approve** or **↩ Send back with a comment**. They get an e-mail when it is their turn, and the list shows **Waiting for your approval**.

- Sent back: the author sees the comment, changes the text and sends it again.
- The author can **take it back** while it is waiting, to change it.
- After the last step it is **Approved** and in force. The author is told.
- **A change after approval** makes a working copy. The approved version stays in force until the working copy has been round the chain.
- An author does not approve their own assessment when someone else is named for the step.

## Reading and confirming

Pupils, parents and staff see approved assessments only. **I have read and understood this risk assessment and will follow the control measures** records the person and the date for that version. A new version is confirmed again. The people who look after an assessment see **Who has read it** and can download the list.

**🏷 QR label** prints a label for the equipment. Scanning it opens the assessment. People sign in first, unless the admin has allowed reading without signing in.

## Before it runs out

The author and the safety officers get a notice **30 days before, 7 days before and on the day** the review is due. The list shows **Running out: check and renew**.

- **🔁 Nothing has changed: renew** gives the same text today's date and a new review date, and sends it round the chain again.
- **✏️ Edit** changes it first.
- Until the new version is approved, the old one stays in force and the page says the review is overdue.

## For admins: the approval chain

**Risk assessments → ⚙ Approval chain.**

- A new school starts with **Safety officer → Head teacher**, with nobody named. Until you name people, an admin approves each step.
- For each step: its name, the people who may approve (any one of them), and whether they are **safety officers**. Safety officers are told when an assessment is about to run out, and can change and renew every assessment.
- Add, remove and reorder steps. With no steps, an assessment is in force as soon as its author sends it.
- Assessments already sent keep the chain they were sent with.
- **Reading without signing in** is off at first. Switched on, anyone who scans a label reads the approved text. Drafts, the history and the list of readers are never shown. The approved text includes the **responsible member of staff** as you wrote it, so a role (“Head of Science”) is enough there; since 1.47.0 that box is no longer filled in with your name.
- **Import** takes the saved files (.json) of the earlier risk assessment tool. Each keeps its link, dates and ratings. The earlier sign-off lists are not imported.
- **Admin → Features** switches risk assessments off. Nothing is deleted.

## What is kept

The assessments, who approved each step and when, and who confirmed reading which version. No IP address is recorded. An admin can delete an assessment with its history; an archived assessment is kept but no longer shown.
