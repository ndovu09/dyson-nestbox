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
| Information to data subjects | Privacy notice in 4 languages, live transparency page, letter to parents. |
| Rights | Export, correction, deletion available to admins. |
| Processors | Art. 28 agreement; EU hosting. |

## 3. Risks

Likelihood and severity: low / medium / high. “Residual” is after the measures.

| # | Risk to people | Likelihood | Severity | Measures in Dyson Nestbox and the school | Residual |
|---|---|---|---|---|---|
| 1 | A child’s work or image is seen by people outside the family (wrong parent link, shared screen, leaked link) | Medium | High | Parents see only linked children; teacher approval before sharing; emails without content; pack links private, limited downloads and expiry; staff check parent links on import | Low |
| 2 | Pupil signs in as another pupil (pictures observed) | Medium | Low–Medium | Pictures hashed, lock-out after wrong tries, new pictures in one click, class codes limited to school network, idle sign-out on shared devices | Low |
| 3 | Account takeover of an admin | Low | High | Mandatory TOTP, rate limiting, audit log, strong passwords | Low |
| 4 | Server compromise / data breach | Low | High | No external dependencies, CSP, hardened service, updates, disk encryption, encrypted backups, breach procedure | Low–Medium |
| 5 | Location revealed through photo metadata | Medium | High | EXIF/metadata removed from photos; videos/audio re-encoded without metadata | Low |
| 6 | Children share personal details in work or messages | Medium | Medium | Pupils cannot message each other; warnings for phone numbers, emails and addresses; teacher approval | Low |
| 7 | Inappropriate or harmful content (incl. from outside videos) | Low | High | Only teacher-uploaded videos; no recommendations or links out; allowed-websites list; concern reporting to safeguarding lead | Low |
| 8 | Data kept longer than necessary | Medium | Medium | Automatic deletion, deletion log, backup rotation | Low |
| 9 | Loss of data (no backup) | Medium | Medium | Nightly encrypted DB backups; documented file backups; restore test | Low |
| 10 | Over-monitoring of staff or families | Low | Medium | Audit log limited to 12 months and to accountability; admin reading of messages logged and visible | Low |
| 12 | Pupils' devices contact lod.lu when the Luxembourgish app plays native-speaker audio | Medium | Low | Luxembourg State service; only the IP address is visible; listed on the transparency page; can be switched off in `app.json` | Low |
| 11 | Transfers to non-EU providers via sign-in | Low | Low–Medium | Google/Microsoft sign-in optional; only staff; no pupil data sent | Low |

## 4. Decision

| | |
|---|---|
| DPO advice | [text, date] |
| Residual risk acceptable? | [Yes / No] |
| Prior consultation with CNPD needed (Art. 36)? | [Normally no, if residual risks are low] |
| Approved by | [name, role, date] |
| Next review | [date — at least yearly, and after major updates] |
