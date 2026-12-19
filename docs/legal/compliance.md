# Dyson-Nestbox – GDPR compliance

[English](compliance.md) · [Français](compliance.fr.md) · [Deutsch](compliance.de.md) · [Lëtzebuergesch](compliance.lb.md)

*Dyson-Nestbox 1.30.0 · December 2026*

## Summary

> **A school outside the European Union** (1.38.0): this page is about the GDPR. Choose your country under **Admin → School settings → Country** and read [the country of your school](countries.md), which has a checklist for The Gambia.

Dyson-Nestbox is built to let a school meet the General Data Protection Regulation (GDPR) and Luxembourg law, but the software cannot make a school compliant on its own. The school is the controller: it decides which features to use, why, and for how long, and it must complete and publish its own documents.

This document explains, article by article, how Dyson-Nestbox supports each duty, and lists exactly what each school and each host must do. It is written for head teachers, data protection officers (DPOs), school admins and whoever runs the server.

- **What the software does for you:** collects little, keeps data apart by school, encrypts files, backups and sensitive records, asks families for consent where consent is needed, deletes data on time by itself, logs access, and keeps outside services optional.
- **What the school must still do:** choose the legal basis, complete the record of processing and the impact assessment (DPIA), publish the privacy notice, sign a processor agreement with its host, answer people's requests, and report breaches.
- **Not legal advice.** This document describes the software. The school's DPO should confirm the legal basis and sign off the DPIA and the privacy notice before real pupils use Dyson-Nestbox.

## Who is responsible

Each school is the controller of its own data; whoever runs its server is a processor; the software supplies the tools.

| Party | GDPR role | Responsible for |
| --- | --- | --- |
| The school (or its organising body) | Controller (Art. 4(7), 24) | Choosing features and the legal basis; the privacy notice, record of processing, DPIA and retention schedule; answering requests; reporting breaches; training staff; naming a DPO |
| Whoever runs the server (the school itself, an IT provider, or a person hosting for the school) | Processor (Art. 28), unless it is the school itself | Running the server securely, under a signed processor agreement; only acting on the school's instructions; helping with requests and breaches; deleting data at the end |
| Hosting company, e-mail provider | Sub-processors | Named in the processor agreement and approved by the school |
| Dyson-Nestbox (the open-source software) | Not a processor when a school runs its own server | Privacy by design: what is collected, how it is protected and deleted; security releases; templates for the paperwork |
| Optional outside services (push services, Google/Microsoft sign-in, YouTube/Vimeo players, lod.lu) | Independent controllers | Used only if the school switches them on; named in the privacy notice |

One server can hold several schools. Each stays a separate controller: every query is limited to the school of the person asking, and each school has its own settings, legal notice and accessibility statement.

## The principles (Art. 5)

The software is built around the six GDPR principles; the school applies them through its choices.

| Principle | How Dyson-Nestbox meets it | The school |
| --- | --- | --- |
| Lawfulness, fairness, transparency (5(1)(a)) | Consent questions where consent is the right basis; a live page, *What Dyson-Nestbox stores*, lists every kind of data, why and for how long; a letter to parents in six languages | Chooses and states the legal basis; publishes the privacy notice |
| Purpose limitation (5(1)(b)) | Each feature has one stated purpose; nothing is used for advertising, analytics or profiling | Uses features only for teaching, communication and school organisation |
| Data minimisation (5(1)(c)) | No dates of birth, home addresses, phone numbers, gender, nationality, profile photos, location, device fingerprints or analytics; pupils shown by first name and initial; photo location data removed; e-mails carry no pupil work | Switches off features it does not use (**Admin → Features**); does not add such data in free text |
| Accuracy (5(1)(d)) | Names and links editable by staff; roster import from iSAMS, OneRoster or CSV keeps classes and families up to date | Keeps its records current |
| Storage limitation (5(1)(e)) | Automatic deletion: pupils' work after the year-end download period; messages after the school's chosen days; audit log after 12 months; backups after 30 days; praise, meeting notes, room bookings after a year; and more (see the retention schedule) | Sets the periods in School settings; adopts the retention schedule |
| Integrity and confidentiality (5(1)(f)) | Encryption, two-step sign-in, permissions on every request, audit log – see *Privacy by design and security* | Runs the server checklist; trains staff |
| Accountability (5(2)) | Activity log, consent records with dates, deletion log, templates for every required document | Completes and keeps the documents; can show them to the CNPD |

## Lawful basis, consent and special categories (Art. 6–9)

Most processing rests on the school's task or contract; consent is asked only where families have a real choice.

- **Public task (Art. 6(1)(e))** – State schools, for teaching and school communication under the Luxembourg education laws.
- **Contract and legitimate interest (Art. 6(1)(b), (f))** – private and international schools, under the enrolment contract.
- **Consent (Art. 6(1)(a), 7)** – for photos and videos in which a child can be seen, voice recordings, letting other families see a child's photos, the school yearbook, and (if the school asks) using Dyson-Nestbox at all. Parents answer each question separately in **Choices for {child}** or on a paper form. No answer counts as no. Each answer is stored with its date, who gave it and the wording shown. Withdrawal takes two taps; work already shared is hidden again until a teacher checks it.
- **Children's own consent (Art. 8)** – not used: parents answer. Luxembourg kept the age of 16 for information-society services.
- **Special categories (Art. 9)** – learning plans can reveal special educational needs, disability or health, and safeguarding concerns can too. Both are encrypted, open only to the staff who need them, and every opening is logged. The school's DPO chooses the Art. 9 basis (for example Art. 9(2)(g) with the education and inclusion laws, or explicit parental consent, Art. 9(2)(a)).
  - *Example for a Luxembourg school (1.34.1), to be confirmed by the school's DPO:* Art. 9(2)(g) GDPR (substantial public interest), on the basis of the amended law of 6 February 2009 on the organisation of basic education (*enseignement fondamental*) and the law of 20 July 2018 creating the Competence Centres for specialised psycho-pedagogy in favour of school inclusion, which give schools the task of supporting pupils with special educational needs; with the safeguards above (encryption, limited and logged access, deletion with the pupil). Where a plan goes beyond that task, ask for the parents' explicit consent instead (Art. 9(2)(a)).
- **Joint parental authority (Luxembourg Civil Code art. 372-1)** – if parents answer differently, the answer is no; sharing photos with other families and the yearbook need every parent with parental authority.

## Transparency and people's rights (Art. 12–22)

Every right can be exercised with the tools already in Dyson-Nestbox; the school answers within one month (Art. 12(3)).

| Right | How it works in Dyson-Nestbox |
| --- | --- |
| Information (Art. 12–14) | Privacy notice templates in English, French, German, Luxembourgish and Portuguese; the live page *What Dyson-Nestbox stores* at the bottom of every page; a letter to parents in six languages (**Admin → Letter to parents**); for children, **🔒 My privacy** in short sentences that can be read aloud |
| Access (Art. 15) | Families see all of their child's approved work, feedback and records at any time; admins download a full export of one pupil (**Admin → Data**); learning plans and meeting summaries are shared with the family when the school decides |
| Rectification (Art. 16) | Staff and admins correct names, classes and links; people change their own name, language and settings |
| Erasure (Art. 17) | Admins delete a pupil or an account with all their work and files; the deletion log keeps only counts; encrypted backups expire after 30 days, so deleted data leaves them too |
| Restriction (Art. 18) | A family's choice hides a child's photos and recordings from others at once; an admin can mark a pupil as leaving, which stops their sign-in and starts the family's download period before deletion |
| Portability (Art. 20) | The **Hatch pack**: a zip of a child's whole nest, in open formats, sent to families at year end or when a child leaves |
| Objection (Art. 21) | Handled by the school; the consent questions and the feature switches let it stop a processing for one child or for everyone |
| Withdrawing consent (Art. 7(3)) | In **Choices for {child}**, as easily as it was given |
| Automated decisions (Art. 22) | None: Dyson-Nestbox does not grade, rank or profile children automatically, and has no league tables |
| Complaint (Art. 77) | The privacy notice and the privacy page name the CNPD (cnpd.public.lu) |

## Privacy by design and security (Art. 25, 32)

The safe choice is the default everywhere, and the security measures below are built in rather than optional.

### By default (Art. 25)

- Teachers approve work before families see it; other families see a child's photos only with every parent's agreement.
- Pupils cannot message each other; they are warned when they type something that looks like a phone number, e-mail or address.
- Optional features (video calls, YouTube/Vimeo links, push notifications, outside sign-in, translation and others) can each be switched off by the school.
- YouTube and Vimeo load only when a child presses play, through YouTube's privacy-enhanced player, after a teacher has watched the clip and ticked it.
- No advertising, analytics, tracking, outside fonts or outside scripts; only two essential cookies.

### Security (Art. 32)

| Area | Measure |
| --- | --- |
| Sign-in | Passwords hashed with scrypt; pupils' pictures and PINs hashed and rate-limited with lock-outs; the same answer for unknown, wrong and locked accounts |
| Two-step sign-in | Required, on every page, for admins, safeguarding leads, learning-plan leads and staff who see every class – and all staff if the school chooses; each code works once; changing it needs the password and a current code |
| Sessions | Random tokens stored only as hashes, in HttpOnly cookies; admin sessions end after 2 hours idle; a password change signs out every other session |
| IT admins (1.30.0) | An *IT admin* account sees only Health, Server status and problem reports – no classes, pupils, families or messages – and must use two-step sign-in. Problem reports and server alerts go only to the IT team, so fewer people receive them (Art. 5(1)(c), 25(2)) |
| School accounts for staff (1.30.0) | The school can require staff to sign in only with the school's Microsoft or Google account, so someone who leaves loses access when their school account is closed; parents keep their email and password, pupils their pictures or PIN |
| Permissions | Checked on the server for every request: staff see their classes, parents their own children, pupils their own nest |
| Encryption at rest | Every uploaded file, every backup, learning plans, safeguarding concerns and meeting notes: AES-256-GCM |
| Encryption in transit | HTTPS with HSTS; video calls encrypted from device to device |
| Metadata | Location and other metadata removed from JPEG, PNG and WebP photos, and anything a phone appends after the picture (such as a motion-photo video) cut off; a photo that cannot be read cleanly is refused rather than stored; videos and recordings re-encoded without metadata, and deleted if that fails |
| Checks | Automated tests on every change, including fuzz tests that feed the photo metadata removers, imports and encryption with random and damaged files; code, secret and container scans on the GitHub mirror |
| Live lessons | Picture and sound go between the browsers, encrypted (WebRTC), never through or onto the server; each pupil connects only to the teacher, so pupils see only whoever the teacher lets present, never each other; microphones off until the teacher allows; the camera is the pupil's choice each time; nothing recorded; the register is kept 90 days; an optional relay hides pupils' IP addresses |
| Availability | **Admin → Server status** shows processor, memory, disk, network and response time (numbers only, no personal data) and e-mails the admins before the disk fills or when the server stays overloaded (Art. 32(1)(b)) |
| Web protections | Strict Content-Security-Policy, no framing, no referrer, cross-site request protection |
| Accountability | Activity log for a year: sign-ins with outside accounts, settings changes, every opening of a learning plan or the concerns list, admin reading of messages |
| Resilience | Nightly encrypted backups of the database and files, a restore test in **Admin → Health**, signed releases checked before each update |

## Processors, outside services and transfers (Art. 28, 44–49)

Personal data leaves the school's server only to its host and its e-mail provider; every other outside connection is optional, disclosed, or carries no personal data.

| Service | When | What it receives | Where | Basis |
| --- | --- | --- | --- | --- |
| Hosting (for example Scaleway) | Always, if the school does not host itself | Everything on the server, files encrypted | EU | Processor agreement (Art. 28) |
| E-mail provider (SMTP) | Notices, sign-in links, invitations | Name, e-mail address, a short notice and a link – never pupil work | Choose an EU provider | Processor agreement |
| Push services (Apple, Google, Mozilla, Microsoft) | Only if a person turns on notifications | An empty signal and a device address | US/EU | EU–US Data Privacy Framework (Art. 45) |
| Google or Microsoft staff sign-in | Only if the school switches it on | A staff sign-in, no pupil data | US/EU | EU–US Data Privacy Framework |
| YouTube and Vimeo players | Only when a child presses play on a checked video | The device's IP address | US | EU–US Data Privacy Framework |
| lod.lu | When the Luxembourgish practice app plays a recording | The device's IP address | Luxembourg | – |
| Book catalogues (Open Library, BnF, DNB, Google Books) | When a librarian looks up an ISBN | Only the ISBN, from the server | EU/US | No personal data |
| GitHub (files of the African Storybook, 1.43.0) | When a teacher adds an African Storybook book | Nothing but the request for a story’s files, from the server | US | No personal data |
| Codeberg | Update check by the server | The server's IP address | EU | No personal data |

The EU–US Data Privacy Framework is valid: the EU General Court upheld it on 3 September 2025 (case T-553/23), and an appeal is pending at the Court of Justice (case C-703/25 P). If it falls, a school switches off push notifications and YouTube/Vimeo videos in **Admin → Features** and removes Google/Microsoft sign-in in School settings, and no data goes to the US.

## Records, DPIA, breaches and the DPO (Art. 30, 33–35, 37)

Templates exist for each document; they become valid only when the school completes them and its DPO signs them off.

- **Record of processing (Art. 30):** [record-of-processing.md](record-of-processing.md) lists every category of data, purpose, recipient, retention period and security measure, matching the software.
- **DPIA (Art. 35):** required, because the data concerns children and can include special categories. [dpia.md](dpia.md) assesses 41 risks with their safeguards and remaining risk; the school adds its own context, the DPO's opinion and a yearly review. Prior consultation of the CNPD (Art. 36) is normally not needed if the remaining risks stay low.
- **Breaches (Art. 33–34):** [breach-procedure.md](breach-procedure.md) sets the 72-hour report to the CNPD and when to tell families. The activity log, the sign-in alerts and the health page help find out what happened.
- **Data protection officer (Art. 37):** public bodies must have one; a private school should, because it processes children's data and support plans. The DPO's contact goes into the privacy notice.
- **Retention schedule (Art. 5(1)(e)):** [retention.md](retention.md) gives every period the software applies, and the ones the school sets.

## Luxembourg specifics

Six Luxembourg rules apply on top of GDPR, and Dyson-Nestbox has a feature or template for each.

| Rule | What it asks | In Dyson-Nestbox |
| --- | --- | --- |
| Law of 1 August 2018 (CNPD law) | The CNPD supervises; complaints and breach reports go to it | Named in the privacy notice, the breach procedure and the privacy page |
| Education and school-inclusion laws | The legal basis for State schools' teaching and for support plans | Left for the DPO to name in the templates |
| Civil Code art. 372-1 | Both parents for choices that are not everyday ones | Different answers count as no; sharing with other families and the yearbook need every parent |
| ePrivacy (law of 30 May 2005) | Consent for non-essential cookies and storage | Only two essential cookies; no tracking |
| Law of 28 May 2019 on accessibility | State schools publish an accessibility statement (EN 301 549) with a contact and the enforcement procedure | **Admin → School settings → ♿ Accessibility statement**, in six languages |
| Amended law of 14 August 2000 on electronic commerce (Directive 2000/31/EC, art. 5) | Say who publishes and hosts the site | **Admin → School settings → ⚖️ Legal notice**; a school always names itself |

Families in Luxembourg speak many languages: the interface is in English, French, German, Luxembourgish, Portuguese and Italian, and the privacy notice template in all of these but Italian.

## What each school must do

Complete these before real pupils use Dyson-Nestbox, with the school's DPO, and review them each school year.

### Documents

- [ ] **Legal basis** chosen and written down (public task, or contract and legitimate interest; Art. 9 basis for learning plans).
- [ ] **Privacy notice** filled in from [privacy-notice.md](privacy-notice.md) (every bracket), published in the families' languages, and linked in **Admin → School settings → Privacy notice link**.
- [ ] **Record of processing** completed and kept up to date.
- [ ] **DPIA** completed, with the DPO's opinion and signature.
- [ ] **Processor agreement** signed with whoever runs the server, naming its hosting company and e-mail provider.
- [ ] **Retention schedule** adopted, with the periods chosen in School settings.
- [ ] **Breach procedure** with names and phone numbers of who decides and who reports to the CNPD.
- [ ] **Terms of use** and, for families without the app, the **paper consent form**.

### In Dyson-Nestbox

- [ ] **Two-step sign-in** on for every admin, safeguarding lead and learning-plan lead (**Admin → School settings → 🔐 Two-step sign-in** lists who is missing); consider **All staff**.
- [ ] [Optional] **IT admin** accounts for whoever looks after the platform (**Admin → Staff**), so problem reports and server alerts reach only them; and, if the school uses Microsoft 365 or Google Workspace, **Admin → School settings → 🏫 How staff sign in** set to the school's account.
- [ ] **School settings:** name, *Run by*, contact e-mail for data questions, retention periods, idle sign-out for pupils, class QR codes limited to the school's network.
- [ ] **Features:** switch off everything the school does not use, especially those with outside services.
- [ ] **Live lessons** [if used]: privacy notice and record of processing updated; families told that the camera is optional and nothing is recorded; staff told to sit where nothing private shows and to follow the safeguarding procedure for anything seen or heard in a pupil's home.
- [ ] **Safeguarding lead(s)** named; every concern copied into the school's child-protection file before it is closed.
- [ ] **Content and safeguarding policy** ([content-policy.md](content-policy.md)) read by every admin and safeguarding lead: what to do when illegal content appears – call the police, pause the account, delete nothing, and never copy or forward it.
- [ ] **Legal notice** checked, and (State schools) **accessibility statement** published.
- [ ] **Parents' choices** reviewed with the DPO; **letter to parents** sent in the families' languages.
- [ ] **Staff told** how to handle data: approve work before families see it, no medical reports in plans or forms, short factual meeting notes, no personal data in task titles.

### Every year

- [ ] Review the DPIA, the privacy notice and the accessibility statement.
- [ ] Check the activity log and who has admin, safeguarding or plan-lead rights.
- [ ] Run the year end: families get their Hatch packs, and leavers' data is deleted automatically.

## What the host must do

Whoever runs the server is responsible for everything around the software; [hardening.md](../security/hardening.md) has the full checklist.

- [ ] **Processor agreement** signed with each school before real data goes in; sub-processors listed and approved.
- [ ] **EU hosting** with encrypted disks for the data folder and the backups.
- [ ] **EU e-mail provider** with signed data processing terms; SPF, DKIM and DMARC on the sending domain.
- [ ] **HTTPS only**; firewall open on 80 and 443 only; SSH by key only, no root login.
- [ ] **Settings file** `/etc/dyson-nestbox.env` readable only by root (`chmod 600`); `TRUST_PROXY=true` behind Caddy; the legal notice lines filled in.
- [ ] **ffmpeg** installed (Admin → Health checks it), so photo and video metadata is always removed.
- [ ] **Backups** copied off the server, and a **restore test** run each term.
- [ ] **Updates**: Dyson-Nestbox releases within a week, security releases within 48 hours; the operating system automatically. Releases are signed and checked before installing.
- [ ] **Demo** turned off on school servers (`DEMO_ENABLED=false`).
- [ ] **Logs** kept no longer than 14 days; IP addresses are already shortened.
- [ ] **Help the school** with requests and breaches, and delete everything at the end of the contract, backups included within 30 days.
- [ ] **Keep what may be evidence** when the school or the police ask, and look into pupils' files only on their written request ([content-policy.md](content-policy.md), section 6).
- [ ] [Luxembourg] The free, anonymous **Light Cybercheck** of the Luxembourg House of Cybersecurity (<https://cybercheck.lu/assessments/light>) done once a year for your own organisation, and its list of actions followed.

## Documents and where to find them

All documents are in the `docs/legal/` and `docs/security/` folders of the source code, and every server shows them under **How Dyson-Nestbox works** (`/docs/`).

| Document | File | Languages |
| --- | --- | --- |
| This compliance document | [compliance.md](compliance.md) | EN, FR, DE, LB |
| Privacy notice template | [privacy-notice.md](privacy-notice.md) | EN, FR, DE, LB, PT |
| Record of processing | [record-of-processing.md](record-of-processing.md) | EN |
| DPIA | [dpia.md](dpia.md) | EN |
| Processor agreement | [processor-agreement.md](processor-agreement.md) | EN |
| Retention schedule | [retention.md](retention.md) | EN |
| Breach procedure | [breach-procedure.md](breach-procedure.md) | EN |
| Content and safeguarding policy | [content-policy.md](content-policy.md) | EN, FR, DE, LB |
| Parents' choices (paper form) | [image-consent.md](image-consent.md) | EN, FR, DE, LB |
| Terms of use; deleting your data; app privacy policy | [terms.md](terms.md), [delete-your-data.md](delete-your-data.md), [android-app-privacy.md](android-app-privacy.md) | EN, FR, DE, LB |
| Threat model; hardening checklist | [threat-model.md](../security/threat-model.md), [hardening.md](../security/hardening.md) | EN |
| What Dyson-Nestbox stores | The *What Dyson-Nestbox stores* page on every server | Six languages |

The internal documents (record of processing, DPIA, processor agreement, retention schedule, breach procedure) are kept in English for the school's DPO and host; schools can translate them as needed. Everything families and pupils read is available in English, French, German and Luxembourgish.
