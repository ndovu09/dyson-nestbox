# Legal and data protection (EU / Luxembourg)

> **These are templates, not legal advice.** They are written to fit how Dyson-Nestbox actually works, to save schools time. Have them checked by your data protection officer (DPO) or legal adviser, and adapt them to your school.

## Who is responsible for what

| Role | Who | GDPR |
|---|---|---|
| **Controller** | The school (or its organising body — commune, ministry, school group) | Decides why and how pupil data is used. Art. 4(7), 24 |
| **Processor** | Whoever hosts the server for the school, if not the school itself (an IT provider, the commune’s IT service, a hosting company) | Acts only on the school’s instructions, under an Art. 28 agreement |
| **Sub-processors** | The hosting provider’s data centre, the email provider, optionally Google/Microsoft for staff sign-in | Listed in the Art. 28 agreement |
| **Software authors** | The Dyson-Nestbox project | **Not** a controller or processor — they never receive any data from installations |

## The documents

| Document | Purpose | GDPR |
|---|---|---|
| **[GDPR compliance](compliance.md)** ([FR](compliance.fr.md), [DE](compliance.de.md), [LB](compliance.lb.md)) | **Start here.** How Dyson-Nestbox meets each GDPR duty, article by article, and checklists of what each school and each host must do | Art. 5–49 |
| [Privacy notice](privacy-notice.md) ([FR](privacy-notice.fr.md), [DE](privacy-notice.de.md), [LB](privacy-notice.lb.md), [PT](privacy-notice.pt.md)) | Tell families and staff what happens to their data | Art. 12–14 |
| **[The country of your school](countries.md)** | (1.38.0, EN, FR, DE, LB) Which law, authority and telephone numbers Dyson-Nestbox names for Luxembourg, France, Germany, the United Kingdom and The Gambia, the source of each fact, and a checklist for a school in The Gambia | – |
| **[Content and safeguarding policy](content-policy.md)** | What must never be on a Dyson-Nestbox server, what the software does before anyone sees something, and what the school, the host and the project do when illegal or inappropriate content appears (EN, FR, DE, LB), with the hotlines and helplines for Luxembourg, France, Germany and the United Kingdom | – |
| [Terms of use](terms.md) | Short terms for the app and website (EN, FR, DE, LB): school rules first, kind and lawful use, no warranty (EUPL). Linked from Google Play | – |
| [Deleting your account and data](delete-your-data.md) | For families and staff (EN, FR, DE, LB): how to ask for deletion, what is deleted and what is kept for how long. Linked from Google Play | Art. 17 |
| [Android app privacy policy](android-app-privacy.md) | The app's own policy for Google Play and other app stores (EN, FR, DE, LB): the app sends data only to the school's server | Art. 12–13 |
| [Record of processing](record-of-processing.md) | The school’s internal record | Art. 30 |
| [DPIA](dpia.md) | Data protection impact assessment — recommended because the data concerns children | Art. 35 |
| [Processor agreement](processor-agreement.md) | Contract between the school and whoever hosts it | Art. 28 |
| [Retention schedule](retention.md) | How long each kind of data is kept, matching the software | Art. 5(1)(e) |
| [Breach procedure](breach-procedure.md) | What to do if something goes wrong | Art. 33–34 |
| Legal notice and accessibility statement | Published from **Admin → School settings** (1.28.1, 1.28.2): who publishes and hosts the site (Directive 2000/31/EC art. 5; Luxembourg law of 14 August 2000), and – for State schools – the accessibility statement required by the Luxembourg law of 28 May 2019 | – |
| [Parents’ choices form](image-consent.md) | Paper version of the choices parents make in the app (use of Dyson-Nestbox, photos, voice, the yearbook, sharing with other families); see [Parents’ choices](../admin/consent.md) | Art. 6(1)(a), 7; Civil Code art. 372-1 |

## Luxembourg specifics

- Supervisory authority: **Commission nationale pour la protection des données (CNPD)**, 15, Boulevard du Jazz, L-4370 Belvaux — <https://cnpd.public.lu>.
- National law: *Loi du 1er août 2018 portant organisation de la CNPD et mise en œuvre du RGPD*.
- Public schools in Luxembourg generally process pupil data to carry out a task in the public interest (Art. 6(1)(e)), based on the education laws. Private and international schools usually rely on the enrolment contract (Art. 6(1)(b)) and/or legitimate interests (Art. 6(1)(f)). Check with your DPO which applies.
- Consent is only used where the school offers a genuine choice — in Dyson-Nestbox, letting **other families** see photos in which a child appears.
- Offer the privacy notice in the languages families use. Templates are provided in English, French, German, Luxembourgish and (1.28.2) Portuguese.
- Safeguarding concerns in Dyson-Nestbox are a reporting channel: copy each one into the school's own child-protection record before closing it (it is deleted 90 days later).
- State schools publish an accessibility statement (law of 28 May 2019; template at <https://accessibilite.public.lu>); Dyson-Nestbox has a card for it in School settings.
- Transfers to the US (only optional features) rely on the EU–US Data Privacy Framework; an appeal against it is pending at the Court of Justice (case C-703/25 P). If it falls, switch off push notifications, YouTube/Vimeo videos and Google/Microsoft sign-in.
- If you plan to enable Google or Microsoft sign-in for staff, consider the transfers this involves and document them.

## How Dyson-Nestbox supports compliance (privacy by design, Art. 25)

- **Data minimisation:** no date of birth, address, phone, gender, nationality, photos of faces as profiles, location, device fingerprints or analytics. Pupils are shown as first name + initial.
- **Storage limitation:** every item has an automatic deletion date (see [retention](retention.md)); a count-only deletion log proves it.
- **Transparency:** the live page `/#/privacy` (“What Dyson-Nestbox stores”) is generated from the code, and `/.well-known/dyson-nestbox.json` publishes the same in machine-readable form.
- **Rights:** access-request export (Art. 15/20), editing (Art. 16), deletion (Art. 17), all for admins in a few clicks.
- **Security (Art. 32):** see [docs/security](../security/).
- **No transfers outside the EU** by the software itself. Your hosting, email and optional sign-in providers determine the rest.
